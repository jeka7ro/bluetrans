import React, { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Eye,
  FileCheck2,
  FileCode2,
  Landmark,
  Link2,
  Loader2,
  Plus,
  Printer,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import {
  apiDeleteBankStatement,
  apiDeleteCashEntry,
  apiExportSepaXml,
  apiImportBankStatement,
  apiParseBankStatement,
  apiReconcileBankTransactions,
  apiUpsertCashEntry,
  apiUpsertExternalInvoice,
  type BankStatementRecord,
  type BankTransactionRecord,
  type CashReceiptRecord,
  type ExternalInvoiceRecord,
  type FinanceOverviewPayload,
  type TmsWorkspacePayload,
} from '../data/tmsSyncClient';
import { readFinanceDocumentForImport, triggerXmlDownload } from '../utils/financeFileParserClient';
import { DynamicBrandLogo } from './DynamicBrandLogo';

export type BankModuleMode = 'statements' | 'ledger' | 'missing' | 'cash' | 'sepa';

interface FinanceBankStatementsViewProps {
  mode: BankModuleMode;
  authToken: string;
  tenantId: string;
  overview: FinanceOverviewPayload;
  canManageMoney: boolean;
  companyProfile?: {
    companyName?: string;
    companyCif?: string;
    companyIban?: string;
    bankName?: string;
  };
  onOverviewUpdated: (ov: FinanceOverviewPayload, ws?: TmsWorkspacePayload) => void;
  onSwitchMode?: (m: BankModuleMode) => void;
  onNotify: (msg: string) => void;
}

const RO_MONTHS: Record<string, string> = {
  '01': 'Ianuarie',
  '02': 'Februarie',
  '03': 'Martie',
  '04': 'Aprilie',
  '05': 'Mai',
  '06': 'Iunie',
  '07': 'Iulie',
  '08': 'August',
  '09': 'Septembrie',
  '10': 'Octombrie',
  '11': 'Noiembrie',
  '12': 'Decembrie',
};

function formatMonthLabel(monthKey?: string): string {
  if (!monthKey) return 'Fără lună';
  const m = monthKey.match(/^(\d{4})-(\d{2})$/);
  if (!m) return monthKey;
  return `${RO_MONTHS[m[2]] || m[2]} ${m[1]}`;
}

function formatDateRo(raw?: string): string {
  if (!raw) return '—';
  const m = String(raw).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : raw;
}

function isValidIbanFormat(iban?: string | null): boolean {
  const clean = String(iban || '').replace(/\s+/g, '').toUpperCase();
  if (clean.length < 15 || clean.length > 34) return false;
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(clean)) return false;
  const rearranged = clean.slice(4) + clean.slice(0, 4);
  let remainder = 0;
  for (let i = 0; i < rearranged.length; i++) {
    const ch = rearranged.charCodeAt(i);
    const expanded = ch >= 65 && ch <= 90 ? String(ch - 55) : rearranged[i];
    for (let j = 0; j < expanded.length; j++) {
      remainder = (remainder * 10 + Number(expanded[j])) % 97;
    }
  }
  return remainder === 1;
}

export const FinanceBankStatementsView: React.FC<FinanceBankStatementsViewProps> = ({
  mode,
  authToken,
  tenantId,
  overview,
  canManageMoney,
  companyProfile,
  onOverviewUpdated,
  onSwitchMode,
  onNotify,
}) => {
  const statements = overview.bankStatements || [];
  const transactions = overview.bankTransactions || [];
  const balancesStrip = overview.bankBalancesStrip || [];
  const externalInvoices = overview.externalInvoices || [];
  const emittedInvoices = overview.enrichedInvoices || [];
  const missingBankDocs = overview.missingBankDocs;
  const cashReceipts = overview.cashReceipts || [];
  const cashRegisterEntries = overview.cashRegisterEntries || [];

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Shared UI states
  const [search, setSearch] = useState('');
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [dirFilter, setDirFilter] = useState<'all' | 'credit' | 'debit'>('all');
  const [stmtFilter, setStmtFilter] = useState<string>('all');
  const [missingOnlyFilter, setMissingOnlyFilter] = useState<boolean>(true);
  const [collapsedMonths, setCollapsedMonths] = useState<Record<string, boolean>>({});
  const [busyAction, setBusyAction] = useState<string>('');
  const [errorBanner, setErrorBanner] = useState<string>('');

  // Statement import modal
  const [showImportModal, setShowImportModal] = useState(false);
  const [importDragging, setImportDragging] = useState(false);
  const [importFileName, setImportFileName] = useState('');
  const [importRawContent, setImportRawContent] = useState('');
  const [importExtractedText, setImportExtractedText] = useState('');
  const [importBase64, setImportBase64] = useState<string | undefined>(undefined);
  const [importBankName, setImportBankName] = useState('Banca Transilvania');
  const [importIban, setImportIban] = useState(companyProfile?.companyIban || '');
  const [importCurrency, setImportCurrency] = useState<'RON' | 'EUR' | 'USD'>('RON');
  const [importNumber, setImportNumber] = useState('');
  const [importMonth, setImportMonth] = useState(new Date().toISOString().slice(0, 7));
  const [importOpening, setImportOpening] = useState('0');
  const [importClosing, setImportClosing] = useState('0');
  const [importPreviewTxs, setImportPreviewTxs] = useState<Array<Partial<BankTransactionRecord>>>([]);

  // View statement details modal
  const [viewingStmt, setViewingStmt] = useState<BankStatementRecord | null>(null);
  const [deleteConfirmStmt, setDeleteConfirmStmt] = useState<BankStatementRecord | null>(null);

  // Manual link / reconcile transaction modal
  const [linkingTx, setLinkingTx] = useState<BankTransactionRecord | null>(null);
  const [linkMatchType, setLinkMatchType] = useState<'emitted' | 'external' | 'exempt'>('external');
  const [linkMatchId, setLinkMatchId] = useState<string>('');
  const [linkNote, setLinkNote] = useState<string>('');

  // Quick create external invoice from Missing Bank Docs
  const [quickExtTx, setQuickExtTx] = useState<BankTransactionRecord | null>(null);
  const [quickExtVendor, setQuickExtVendor] = useState('');
  const [quickExtCui, setQuickExtCui] = useState('');
  const [quickExtNo, setQuickExtNo] = useState('');
  const [quickExtCat, setQuickExtCat] = useState('Combustibil');
  const [quickExtVatRate, setQuickExtVatRate] = useState('21');

  // Cash & Receipts state
  const [showCashModal, setShowCashModal] = useState(false);
  const [cashKind, setCashKind] = useState<'receipt' | 'register'>('receipt');
  const [cashDirection, setCashDirection] = useState<'in' | 'out'>('in');
  const [cashDocType, setCashDocType] = useState('dispozitie_plata');
  const [cashDocNo, setCashDocNo] = useState('');
  const [cashSeries, setCashSeries] = useState('CH');
  const [cashInvoiceNo, setCashInvoiceNo] = useState('');
  const [cashPartner, setCashPartner] = useState('');
  const [cashCui, setCashCui] = useState('');
  const [cashDate, setCashDate] = useState(new Date().toISOString().slice(0, 10));
  const [cashAmount, setCashAmount] = useState('');
  const [cashCurrency, setCashCurrency] = useState<'RON' | 'EUR' | 'USD'>('RON');
  const [cashDesc, setCashDesc] = useState('');
  const [previewReceipt, setPreviewReceipt] = useState<CashReceiptRecord | null>(null);
  const [deleteCashId, setDeleteCashId] = useState<string | null>(null);

  // SEPA Batch state
  const [sepaSelectedIds, setSepaSelectedIds] = useState<string[]>([]);
  const [sepaDebtorIban, setSepaDebtorIban] = useState(companyProfile?.companyIban || '');
  const [editingIbanExt, setEditingIbanExt] = useState<ExternalInvoiceRecord | null>(null);
  const [editingIbanValue, setEditingIbanValue] = useState('');

  // Available months across statements
  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    for (const s of statements) {
      if (s.statementMonth) set.add(s.statementMonth);
    }
    for (const t of transactions) {
      if (t.statementMonth) set.add(t.statementMonth);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [statements, transactions]);

  const groupedStatements = useMemo(() => {
    const filtered = statements.filter((s) => {
      if (monthFilter !== 'all' && s.statementMonth !== monthFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          s.bankName.toLowerCase().includes(q) ||
          s.iban.toLowerCase().includes(q) ||
          s.fileName.toLowerCase().includes(q) ||
          s.statementNumber.toLowerCase().includes(q)
        );
      }
      return true;
    });
    const map = new Map<string, BankStatementRecord[]>();
    for (const s of filtered) {
      const m = s.statementMonth || 'Necunoscut';
      const arr = map.get(m) || [];
      arr.push(s);
      map.set(m, arr);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [statements, monthFilter, search]);

  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (monthFilter !== 'all' && tx.statementMonth !== monthFilter) return false;
      if (stmtFilter !== 'all' && tx.statementId !== stmtFilter) return false;
      if (dirFilter !== 'all' && tx.direction !== dirFilter) return false;
      if (q) {
        return (
          (tx.counterparty || '').toLowerCase().includes(q) ||
          (tx.rawDescription || '').toLowerCase().includes(q) ||
          (tx.reference || '').toLowerCase().includes(q) ||
          (tx.counterpartyCui || '').toLowerCase().includes(q) ||
          String(tx.amount).includes(q)
        );
      }
      return true;
    });
  }, [transactions, monthFilter, stmtFilter, dirFilter, search]);

  const viewingStmtTransactions = useMemo(() => {
    if (!viewingStmt) return [];
    return transactions.filter((t) => t.statementId === viewingStmt.id);
  }, [viewingStmt, transactions]);

  const unpaidExternalForSepa = useMemo(() => {
    const q = search.trim().toLowerCase();
    return externalInvoices.filter((inv) => {
      if (inv.isPaid) return false;
      if (q) {
        return (
          inv.supplierName.toLowerCase().includes(q) ||
          inv.invoiceNumber.toLowerCase().includes(q) ||
          (inv.supplierCUI || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [externalInvoices, search]);

  const cashTotalsByCurrency = useMemo(() => {
    const map: Record<string, { in: number; out: number; balance: number }> = {
      RON: { in: 0, out: 0, balance: 0 },
      EUR: { in: 0, out: 0, balance: 0 },
    };
    for (const row of cashRegisterEntries) {
      const cur = row.currency || 'RON';
      if (!map[cur]) map[cur] = { in: 0, out: 0, balance: 0 };
      if (row.direction === 'in') {
        map[cur].in += Number(row.amount || 0);
        map[cur].balance += Number(row.amount || 0);
      } else {
        map[cur].out += Number(row.amount || 0);
        map[cur].balance -= Number(row.amount || 0);
      }
    }
    return map;
  }, [cashRegisterEntries]);

  async function handleParseStatementFile(file: File) {
    setErrorBanner('');
    setBusyAction('parse-stmt');
    try {
      const doc = await readFinanceDocumentForImport(file);
      setImportFileName(doc.fileName);
      setImportRawContent(doc.rawContent);
      setImportExtractedText(doc.extractedText);
      setImportBase64(doc.base64);

      const res = await apiParseBankStatement(authToken, tenantId, {
        fileName: doc.fileName,
        rawContent: doc.rawContent,
        extractedText: doc.extractedText,
        base64: doc.base64,
      });

      if (!res.ok || !res.parsed) {
        setErrorBanner(res.error || 'Nu s-au putut detecta automat tranzacțiile din extras.');
        setImportPreviewTxs([]);
      } else {
        const hdr = res.parsed.header || {};
        if (hdr.bankName) setImportBankName(hdr.bankName);
        if (hdr.iban) setImportIban(hdr.iban);
        if (hdr.currency === 'EUR' || hdr.currency === 'USD' || hdr.currency === 'RON') {
          setImportCurrency(hdr.currency);
        }
        if (hdr.statementNumber) setImportNumber(hdr.statementNumber);
        if (hdr.statementMonth) setImportMonth(hdr.statementMonth);
        if (hdr.openingBalance !== undefined) setImportOpening(String(hdr.openingBalance));
        if (hdr.closingBalance !== undefined) setImportClosing(String(hdr.closingBalance));
        setImportPreviewTxs(res.parsed.transactions || []);
        onNotify(`Extras parsat: ${(res.parsed.transactions || []).length} tranzacții detectate.`);
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Eroare la citirea fișierului.');
    } finally {
      setBusyAction('');
    }
  }

  async function handleReparseRawText() {
    if (!importRawContent.trim() && !importExtractedText.trim()) return;
    setBusyAction('parse-stmt');
    setErrorBanner('');
    try {
      const res = await apiParseBankStatement(authToken, tenantId, {
        fileName: importFileName || 'extras_manual.csv',
        rawContent: importRawContent || importExtractedText,
        extractedText: importExtractedText || importRawContent,
        currency: importCurrency,
      });
      if (res.ok && res.parsed) {
        const hdr = res.parsed.header || {};
        if (hdr.bankName) setImportBankName(hdr.bankName);
        if (hdr.iban) setImportIban(hdr.iban);
        if (hdr.openingBalance !== undefined) setImportOpening(String(hdr.openingBalance));
        if (hdr.closingBalance !== undefined) setImportClosing(String(hdr.closingBalance));
        setImportPreviewTxs(res.parsed.transactions || []);
      } else {
        setErrorBanner(res.error || 'Nu am detectat rânduri valide.');
      }
    } finally {
      setBusyAction('');
    }
  }

  async function handleConfirmImportStatement() {
    if (!importFileName && !importRawContent.trim()) {
      setErrorBanner('Selectați un fișier (PDF/CSV/MT940/CAMT.053) sau lipiți conținutul extrasului.');
      return;
    }
    setBusyAction('import-stmt');
    setErrorBanner('');
    try {
      const res = await apiImportBankStatement(authToken, tenantId, {
        fileName: importFileName || `extras_${importMonth}.csv`,
        rawContent: importRawContent,
        extractedText: importExtractedText,
        base64: importBase64,
        bankName: importBankName,
        iban: importIban,
        currency: importCurrency,
        statementNumber: importNumber || `EX-${importMonth}`,
        statementMonth: importMonth,
        openingBalance: Number(importOpening.replace(',', '.')) || 0,
        closingBalance: Number(importClosing.replace(',', '.')) || 0,
        transactionsOverride: importPreviewTxs.length > 0 ? importPreviewTxs : undefined,
      });
      if (!res.ok) {
        setErrorBanner(res.error || 'Eroare import extras bancar.');
        return;
      }
      if (res.overview) onOverviewUpdated(res.overview, res.workspace);
      onNotify(`Extras importat cu succes (${res.transactionsImported || 0} tranzacții).`);
      setShowImportModal(false);
      setImportPreviewTxs([]);
      setImportFileName('');
      setImportRawContent('');
      setImportExtractedText('');
      setImportBase64(undefined);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Eroare import extras.');
    } finally {
      setBusyAction('');
    }
  }

  async function handleAutoReconcile() {
    setBusyAction('auto-reconcile');
    setErrorBanner('');
    try {
      const res = await apiReconcileBankTransactions(authToken, tenantId, { mode: 'auto' });
      if (!res.ok) {
        setErrorBanner(res.error || 'Eroare auto-reconciliere.');
        return;
      }
      if (res.overview) onOverviewUpdated(res.overview, res.workspace);
      onNotify(
        res.appliedCount && res.appliedCount > 0
          ? `Reconciliere automată finalizată: ${res.appliedCount} tranzacții asociate.`
          : 'Nu există sugestii automate noi de reconciliat.'
      );
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Eroare auto-reconciliere.');
    } finally {
      setBusyAction('');
    }
  }

  async function handleApplySuggestion(tx: BankTransactionRecord) {
    if (!tx.suggestedMatch) return;
    setBusyAction(`link-${tx.id}`);
    try {
      const res = await apiReconcileBankTransactions(authToken, tenantId, {
        mode: 'manual',
        txId: tx.id,
        matchType: tx.suggestedMatch.type,
        matchId: tx.suggestedMatch.id,
        resolutionNote: `Sugestie acceptată (${tx.suggestedMatch.label})`,
      });
      if (res.ok && res.overview) {
        onOverviewUpdated(res.overview, res.workspace);
        onNotify(`Tranzacție reconciliată cu ${tx.suggestedMatch.label}.`);
      } else {
        setErrorBanner(res.error || 'Eroare aplicare sugestie.');
      }
    } finally {
      setBusyAction('');
    }
  }

  async function handleConfirmManualLink() {
    if (!linkingTx) return;
    setBusyAction('manual-link');
    try {
      const res = await apiReconcileBankTransactions(authToken, tenantId, {
        mode: 'manual',
        txId: linkingTx.id,
        matchType: linkMatchType,
        matchId: linkMatchType === 'exempt' ? 'EXEMPT' : linkMatchId || null,
        resolutionNote: linkNote || undefined,
      });
      if (res.ok && res.overview) {
        onOverviewUpdated(res.overview, res.workspace);
        onNotify('Tranzacție actualizată în registrul bancar.');
        setLinkingTx(null);
      } else {
        setErrorBanner(res.error || 'Eroare asociere manuală.');
      }
    } finally {
      setBusyAction('');
    }
  }

  async function handleExemptMissingTx(tx: BankTransactionRecord) {
    setBusyAction(`exempt-${tx.id}`);
    try {
      const res = await apiReconcileBankTransactions(authToken, tenantId, {
        mode: 'manual',
        txId: tx.id,
        matchType: 'exempt',
        matchId: 'EXEMPT',
        resolutionNote: 'Scutit · cheltuială bancară fără factură',
      });
      if (res.ok && res.overview) {
        onOverviewUpdated(res.overview, res.workspace);
        onNotify('Tranzacția a fost marcată ca scutită de document.');
      }
    } finally {
      setBusyAction('');
    }
  }

  async function handleQuickCreateExternalForTx() {
    if (!quickExtTx) return;
    setBusyAction('quick-ext');
    try {
      const ratePct = Number(quickExtVatRate) || 0;
      const gross = Number(quickExtTx.amount || 0);
      const net = ratePct > 0 ? Number((gross / (1 + ratePct / 100)).toFixed(2)) : gross;
      const vat = Number((gross - net).toFixed(2));
      const resUp = await apiUpsertExternalInvoice(authToken, tenantId, {
        supplierName: quickExtVendor.trim() || quickExtTx.counterparty || 'Furnizor extras bancar',
        supplierCUI: quickExtCui.trim() || quickExtTx.counterpartyCui || '',
        supplierIban: quickExtTx.counterpartyIban || '',
        invoiceNumber: quickExtNo.trim() || quickExtTx.reference || `EXT-${quickExtTx.txDate}`,
        issueDate: quickExtTx.txDate,
        dueDate: quickExtTx.txDate,
        currency: quickExtTx.currency || 'RON',
        netAmount: net,
        vatAmount: vat,
        total: gross,
        category: quickExtCat,
        isPaid: true,
        source: 'pdf_manual',
      });
      if (!resUp.ok || !resUp.externalInvoice) {
        setErrorBanner(resUp.error || 'Nu s-a putut crea factura externă.');
        return;
      }
      const resRec = await apiReconcileBankTransactions(authToken, tenantId, {
        mode: 'manual',
        txId: quickExtTx.id,
        matchType: 'external',
        matchId: resUp.externalInvoice.id,
        resolutionNote: `Factura ${resUp.externalInvoice.invoiceNumber} creată și asociată`,
      });
      if (resRec.ok && resRec.overview) {
        onOverviewUpdated(resRec.overview, resRec.workspace);
      } else if (resUp.overview) {
        onOverviewUpdated(resUp.overview, resUp.workspace);
      }
      onNotify(`Factura externă ${resUp.externalInvoice.invoiceNumber} a fost înregistrată și asociată.`);
      setQuickExtTx(null);
    } finally {
      setBusyAction('');
    }
  }

  async function handleSaveCashEntry() {
    const amt = Number(cashAmount.replace(',', '.'));
    if (!Number.isFinite(amt) || amt <= 0) {
      setErrorBanner('Introduceți o sumă validă (> 0).');
      return;
    }
    setBusyAction('save-cash');
    setErrorBanner('');
    try {
      const res = await apiUpsertCashEntry(authToken, tenantId, {
        kind: cashKind,
        direction: cashDirection,
        docType: cashDocType,
        docNumber: cashDocNo || undefined,
        series: cashSeries || 'CH',
        invoiceNo: cashInvoiceNo || undefined,
        clientName: cashPartner || 'Client Numerar',
        partnerName: cashPartner || 'Partener Casă',
        clientCui: cashCui || '',
        partnerCui: cashCui || '',
        entryDate: cashDate,
        amount: amt,
        currency: cashCurrency,
        description: cashDesc || (cashKind === 'receipt' ? 'Încasare numerar chitanță' : 'Mișcare casă'),
      });
      if (!res.ok) {
        setErrorBanner(res.error || 'Eroare salvare înregistrare casă.');
        return;
      }
      if (res.overview) onOverviewUpdated(res.overview);
      onNotify(cashKind === 'receipt' ? 'Chitanța a fost emisă și înregistrată.' : 'Mișcarea de casă a fost înregistrată.');
      setShowCashModal(false);
      setCashAmount('');
      setCashDesc('');
      setCashPartner('');
      setCashInvoiceNo('');
    } finally {
      setBusyAction('');
    }
  }

  async function handleExportSepaBatch() {
    setBusyAction('sepa-export');
    setErrorBanner('');
    try {
      const res = await apiExportSepaXml(authToken, tenantId, sepaSelectedIds, sepaDebtorIban.trim());
      if (!res.ok || !res.xml) {
        setErrorBanner(res.error || 'Eroare generare lot plăți SEPA pain.001.');
        return;
      }
      triggerXmlDownload(res.xml, res.fileName || 'SEPA_LOT.xml');
      onNotify(`Fișier SEPA pain.001 descărcat (${sepaSelectedIds.length || unpaidExternalForSepa.length} facturi).`);
    } finally {
      setBusyAction('');
    }
  }

  async function handleSaveVendorIban() {
    if (!editingIbanExt) return;
    setBusyAction('save-iban');
    try {
      const cleanIban = editingIbanValue.replace(/\s+/g, '').toUpperCase();
      const res = await apiUpsertExternalInvoice(authToken, tenantId, {
        id: editingIbanExt.id,
        supplierName: editingIbanExt.supplierName,
        supplierCUI: editingIbanExt.supplierCUI,
        supplierIban: cleanIban,
        invoiceNumber: editingIbanExt.invoiceNumber,
        issueDate: editingIbanExt.issueDate,
        dueDate: editingIbanExt.dueDate,
        currency: editingIbanExt.currency,
        netAmount: editingIbanExt.netAmount,
        vatAmount: editingIbanExt.vatAmount,
        total: editingIbanExt.total,
        category: editingIbanExt.category,
        isPaid: editingIbanExt.isPaid,
      });
      if (res.ok && res.overview) {
        onOverviewUpdated(res.overview, res.workspace);
        onNotify(`IBAN actualizat pentru ${editingIbanExt.supplierName}.`);
        setEditingIbanExt(null);
      } else {
        setErrorBanner(res.error || 'Eroare actualizare IBAN.');
      }
    } finally {
      setBusyAction('');
    }
  }

  return (
    <div className="space-y-4">
      {errorBanner && (
        <div className="apple-surface rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{errorBanner}</span>
          </div>
          <button type="button" onClick={() => setErrorBanner('')} className="p-1 rounded-lg hover:bg-white/10">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Smart Invoice Canvas Header per mode (matching BankStatements.tsx & sibling pages 1:1) */}
      <div className="flex items-center justify-between gap-3 flex-wrap px-0.5">
        <div className="flex items-center gap-3 flex-wrap min-w-0">
          <h1 className="text-[22px] sm:text-[26px] font-bold tracking-[-0.026em] text-white leading-tight">
            {mode === 'statements'
              ? 'Extrase de Cont'
              : mode === 'ledger'
                ? 'Evidență Bancă'
                : mode === 'missing'
                  ? 'Documente Lipsă Bancă'
                  : mode === 'cash'
                    ? 'Casă & Chitanțe'
                    : 'Lot Plăți & Scut IBAN'}
          </h1>

          {(mode === 'statements' || mode === 'ledger') && onSwitchMode && (
            <div className="apple-segmented shrink-0">
              <button
                type="button"
                data-active={mode === 'statements' ? 'true' : 'false'}
                onClick={() => onSwitchMode('statements')}
                className="apple-segmented-item px-3.5"
              >
                Extrase
              </button>
              <button
                type="button"
                data-active={mode === 'ledger' ? 'true' : 'false'}
                onClick={() => onSwitchMode('ledger')}
                className="apple-segmented-item px-3.5"
              >
                Evidență Bancă
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {(mode === 'statements' || mode === 'ledger') && canManageMoney && (
            <>
              <button
                type="button"
                disabled={busyAction === 'auto-reconcile' || transactions.length === 0}
                onClick={handleAutoReconcile}
                title="Auto-Reconciliere Bancară"
                aria-label="Auto-Reconciliere"
                className="relative apple-btn-glass w-9 h-9 rounded-full inline-flex items-center justify-center cursor-pointer disabled:opacity-45"
              >
                {busyAction === 'auto-reconcile' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                {(overview.bankSuggestionsCount || 0) > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold leading-none tabular-nums inline-flex items-center justify-center shadow-sm">
                    {overview.bankSuggestionsCount}
                  </span>
                )}
              </button>

              {mode === 'statements' && (
                <button
                  type="button"
                  onClick={() => setShowImportModal(true)}
                  title="Importă Extras (PDF / CSV / MT940)"
                  aria-label="Importă Extras"
                  className="apple-btn-prominent w-9 h-9 rounded-full inline-flex items-center justify-center text-white cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              )}
            </>
          )}

          {mode === 'cash' && canManageMoney && (
            <button
              type="button"
              onClick={() => {
                setCashKind('receipt');
                setCashDirection('in');
                setShowCashModal(true);
              }}
              className="apple-btn-prominent h-9 px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Chitanță Nouă</span>
            </button>
          )}
        </div>
      </div>

      {/* IBAN BALANCES STRIP — Compact Smart Invoice BankBalancesStrip */}
      {(mode === 'statements' || mode === 'ledger') && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5 tabular-nums">
          <div className="apple-surface px-3.5 py-2.5 flex flex-col justify-center gap-0.5">
            <div className="text-[11px] font-medium text-white/55 truncate">Sold Total Bancă (echiv. RON)</div>
            <div className="text-[18px] sm:text-[20px] font-bold text-white leading-tight">
              {Number(overview.totalBankRon || 0).toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} RON
            </div>
            <div className="text-[11px] text-white/50">
              {balancesStrip.length} {balancesStrip.length === 1 ? 'cont IBAN' : 'conturi IBAN'} · Reconciliate: {overview.bankMatchedCount || 0}
            </div>
          </div>

          {balancesStrip.slice(0, 3).map((card) => (
            <div key={`${card.iban}_${card.currency}`} className="apple-surface px-3.5 py-2.5 flex flex-col justify-center gap-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-white truncate">{card.bankName}</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#0A84FF]/15 text-[#64D2FF]">
                  {card.currency}
                </span>
              </div>
              <div className="text-[10.5px] text-white/50 truncate">{card.iban}</div>
              <div className="text-[17px] font-bold text-white leading-tight">
                {Number(card.closingBalance).toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {card.currency}
              </div>
              <div className="flex items-center justify-between text-[10.5px] text-white/50">
                <span className="text-emerald-400">+{Number(card.totalCredit).toLocaleString('ro-RO', { maximumFractionDigits: 0 })}</span>
                <span className="text-rose-400">-{Number(card.totalDebit).toLocaleString('ro-RO', { maximumFractionDigits: 0 })}</span>
                <span>{formatMonthLabel(card.statementMonth)}</span>
              </div>
            </div>
          ))}

          {balancesStrip.length === 0 && (
            <div className="md:col-span-3 apple-surface px-4 py-3 flex items-center justify-between gap-4 border border-dashed border-white/15">
              <span className="text-xs text-white/65">Niciun extras bancar importat încă (PDF, CSV, MT940, CAMT.053 XML).</span>
              {canManageMoney && (
                <button
                  type="button"
                  onClick={() => setShowImportModal(true)}
                  className="apple-btn-prominent h-8 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Importă Extras
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* MODE 1: EXTRASE DE CONT */}
      {mode === 'statements' && (
        <div className="space-y-3.5">
          {/* Single-Row Toolbar matching BankStatements.tsx */}
          <div className="apple-surface px-3 py-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[200px]">
              <div className="relative flex-1 min-w-[160px] max-w-xs">
                <Search className="w-3.5 h-3.5 text-white/45 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Caută bancă, IBAN, fișier..."
                  className="apple-pill-control w-full h-[34px] pl-8 pr-3 rounded-full text-[16px] md:text-[13px] text-white"
                />
              </div>
              <select
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                className="apple-pill-control h-[34px] px-3 rounded-full text-[16px] md:text-[12.5px] text-white"
              >
                <option value="all">Toate lunile ({statements.length})</option>
                {availableMonths.map((m) => (
                  <option key={m} value={m}>
                    {formatMonthLabel(m)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {groupedStatements.length === 0 ? (
            <div className="apple-surface p-10 text-center space-y-2">
              <Landmark className="w-8 h-8 text-[#0A84FF] mx-auto" />
              <div className="text-sm font-semibold text-white">Nu există extrase de cont</div>
              {canManageMoney && (
                <button
                  type="button"
                  onClick={() => setShowImportModal(true)}
                  className="apple-btn-prominent h-8 px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Importă Extras
                </button>
              )}
            </div>
          ) : (
            groupedStatements.map(([monthKey, items]) => {
              const isCollapsed = Boolean(collapsedMonths[monthKey]);
              return (
                <div key={monthKey} className="apple-surface overflow-hidden">
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setCollapsedMonths((p) => ({ ...p, [monthKey]: !p[monthKey] }))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setCollapsedMonths((p) => ({ ...p, [monthKey]: !p[monthKey] }));
                      }
                    }}
                    className="apple-subtle-band px-4 py-3 border-b border-white/10 flex items-center justify-between gap-3 flex-wrap cursor-pointer select-none"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-[9px] bg-[#0A84FF]/15 flex items-center justify-center shrink-0">
                        <Calendar className="w-3.5 h-3.5 text-[#64D2FF]" />
                      </span>
                      <span className="text-[14.5px] font-bold text-white tracking-[-0.015em]">
                        {formatMonthLabel(monthKey)}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-white/10 text-white/80 tabular-nums">
                        {items.length} {items.length === 1 ? 'extras' : 'extrase'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap ml-auto tabular-nums">
                      {items.slice(0, 2).map((st) => (
                        <span key={st.id} className="apple-pill-control px-2.5 py-0.5 text-[11px]">
                          {st.bankName} ({st.currency}): Inițial {Number(st.openingBalance).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} →{' '}
                          <strong className="text-emerald-400">
                            {Number(st.closingBalance).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} {st.currency}
                          </strong>
                        </span>
                      ))}
                      <ChevronDown
                        className={`w-4 h-4 text-white/60 transition-transform duration-200 ${
                          isCollapsed ? '-rotate-90' : 'rotate-0'
                        }`}
                      />
                    </div>
                  </div>

                  {!isCollapsed && (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs tabular-nums">
                        <thead>
                          <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-white/55 apple-subtle-band">
                            <th className="py-2.5 px-3">Bancă &amp; IBAN</th>
                            <th className="py-2.5 px-3">Nr. Extras &amp; Fișier</th>
                            <th className="py-2.5 px-3 text-right">Încasat / Plătit</th>
                            <th className="py-2.5 px-3 text-right">Sold Inițial → Final</th>
                            <th className="py-2.5 px-3 text-right">Acțiuni</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/10">
                          {items.map((stmt) => (
                            <tr key={stmt.id} className="apple-row-hover">
                              <td className="py-2.5 px-3">
                                <div className="font-semibold text-white">
                                  {stmt.bankName}{' '}
                                  <span className="ml-1 px-1.5 py-0.5 rounded bg-[#0A84FF]/15 text-[#64D2FF] text-[10px] font-bold">
                                    {stmt.currency}
                                  </span>
                                </div>
                                <div className="text-[11px] text-white/50">{stmt.iban || '—'}</div>
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="font-semibold text-white">
                                  {stmt.statementNumber} · {stmt.transactionsCount} tranzacții
                                </div>
                                <div className="text-[11px] text-white/50 truncate max-w-[240px]">
                                  {stmt.fileName} ({formatDateRo(stmt.periodStart)} → {formatDateRo(stmt.periodEnd)})
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                <div className="text-emerald-400">
                                  +{Number(stmt.totalCredit).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} {stmt.currency}
                                </div>
                                <div className="text-rose-400">
                                  -{Number(stmt.totalDebit).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} {stmt.currency}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                <span className="text-white/60">
                                  {Number(stmt.openingBalance).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} →{' '}
                                </span>
                                <strong className="text-white">
                                  {Number(stmt.closingBalance).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} {stmt.currency}
                                </strong>
                              </td>
                              <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => setViewingStmt(stmt)}
                                    title="Vezi tranzacțiile"
                                    aria-label={`Tranzacții ${stmt.statementNumber}`}
                                    className="apple-btn-glass w-8 h-8 rounded-full inline-flex items-center justify-center cursor-pointer"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                  </button>
                                  {canManageMoney && (
                                    <button
                                      type="button"
                                      onClick={() => setDeleteConfirmStmt(stmt)}
                                      title="Șterge extras"
                                      aria-label={`Șterge extras ${stmt.statementNumber}`}
                                      className="apple-btn-glass w-8 h-8 rounded-full inline-flex items-center justify-center text-rose-400 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* MODE 2: EVIDENȚĂ BANCĂ (TRANSACTIONS LEDGER) */}
      {mode === 'ledger' && (
        <div className="space-y-3.5">
          <div className="apple-surface px-3 py-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
              <div className="relative flex-1 min-w-[160px] max-w-xs">
                <Search className="w-3.5 h-3.5 text-white/45 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Caută contrapartidă, referință, sumă..."
                  className="apple-pill-control w-full h-[34px] pl-8 pr-3 rounded-full text-[16px] md:text-[13px] text-white"
                />
              </div>

              <select
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                className="apple-pill-control h-[34px] px-3 rounded-full text-[16px] md:text-[12.5px] text-white"
              >
                <option value="all">Toate lunile</option>
                {availableMonths.map((m) => (
                  <option key={m} value={m}>
                    {formatMonthLabel(m)}
                  </option>
                ))}
              </select>

              <select
                value={stmtFilter}
                onChange={(e) => setStmtFilter(e.target.value)}
                className="apple-pill-control h-[34px] px-3 rounded-full text-[16px] md:text-[12.5px] text-white max-w-[190px]"
              >
                <option value="all">Toate extrasele ({statements.length})</option>
                {statements.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.bankName} · {s.statementNumber}
                  </option>
                ))}
              </select>

              <div className="apple-segmented">
                {(['all', 'credit', 'debit'] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    data-active={dirFilter === d ? 'true' : 'false'}
                    onClick={() => setDirFilter(d)}
                    className="apple-segmented-item px-2.5"
                  >
                    {d === 'all' ? 'Toate' : d === 'credit' ? 'Încasări (+)' : 'Plăți (-)'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="apple-surface rounded-2xl border border-white/10 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="apple-subtle-band border-b border-white/10 text-[11px] uppercase tracking-wider text-white/55">
                    <th className="py-2.5 px-3">Data</th>
                    <th className="py-2.5 px-3">Cont / Bancă</th>
                    <th className="py-2.5 px-3">Contrapartidă & Descriere</th>
                    <th className="py-2.5 px-3 text-right">Sumă</th>
                    <th className="py-2.5 px-3">Reconciliere</th>
                    <th className="py-2.5 px-3 text-right">Acțiuni</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 text-xs">
                  {filteredTransactions.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-white/55">
                        Nicio tranzacție bancară găsită pentru filtrele active.
                      </td>
                    </tr>
                  ) : (
                    filteredTransactions.map((tx) => (
                      <tr key={tx.id} className="apple-row-hover">
                        <td className="py-2.5 px-3 whitespace-nowrap text-white/80">
                          {formatDateRo(tx.txDate)}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="font-semibold text-white">{tx.bankName}</div>
                          <div className="text-[10px] text-white/50">{tx.accountIban || '—'}</div>
                        </td>
                        <td className="py-2.5 px-3 max-w-md">
                          <div className="font-semibold text-white truncate">
                            {tx.counterparty || (tx.direction === 'credit' ? 'Încasare' : 'Plată')}
                          </div>
                          <div className="text-[11px] text-white/55 truncate" title={tx.rawDescription}>
                            {tx.rawDescription || tx.reference || '—'}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap text-right font-bold tabular-nums">
                          <span className={tx.direction === 'credit' ? 'text-emerald-400 inline-flex items-center gap-1' : 'text-rose-400 inline-flex items-center gap-1'}>
                            {tx.direction === 'credit' ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                            {tx.direction === 'credit' ? '+' : '-'}
                            {Number(tx.amount).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} {tx.currency}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {tx.matchedInvoiceId ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                              <CheckCircle2 className="w-3 h-3" />
                              {tx.matchedInvoiceType === 'exempt' ? 'Scutit' : `${tx.matchedInvoiceType === 'emitted' ? 'Emisă' : 'Externă'} · ${tx.matchedInvoiceId}`}
                            </span>
                          ) : tx.suggestedMatch ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/15 text-amber-300 border border-amber-500/25">
                              <Sparkles className="w-3 h-3" />
                              Sugestie: {tx.suggestedMatch.label}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-white/10 text-white/60">
                              Nereconciliat
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {canManageMoney && !tx.matchedInvoiceId && tx.suggestedMatch && (
                              <button
                                type="button"
                                disabled={busyAction === `link-${tx.id}`}
                                onClick={() => handleApplySuggestion(tx)}
                                className="apple-btn-prominent px-2.5 py-1 rounded-lg text-[11px] font-semibold"
                              >
                                Aplică
                              </button>
                            )}
                            {canManageMoney && (
                              <button
                                type="button"
                                onClick={() => {
                                  setLinkingTx(tx);
                                  setLinkMatchType(tx.direction === 'credit' ? 'emitted' : 'external');
                                  setLinkMatchId(tx.matchedInvoiceId || '');
                                  setLinkNote(tx.resolutionNote || '');
                                }}
                                className="apple-btn-glass px-2.5 py-1 rounded-lg text-[11px] font-medium inline-flex items-center gap-1"
                              >
                                <Link2 className="w-3 h-3" />
                                Asociază
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODE 3: DOCUMENTE LIPSĂ BANCĂ */}
      {mode === 'missing' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="apple-surface rounded-2xl p-4 border border-white/10">
              <div className="text-[11px] uppercase tracking-wider text-white/55">Acoperire Documente</div>
              <div className="mt-1 text-2xl font-bold text-white tabular-nums">
                {missingBankDocs?.summary?.coveragePercent ?? 100}%
              </div>
              <div className="mt-2 h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full transition-all"
                  style={{ width: `${missingBankDocs?.summary?.coveragePercent ?? 100}%` }}
                />
              </div>
            </div>
            <div className="apple-surface rounded-2xl p-4 border border-white/10">
              <div className="text-[11px] uppercase tracking-wider text-white/55">Plăți Fără Document</div>
              <div className="mt-1 text-2xl font-bold text-rose-400 tabular-nums">
                {missingBankDocs?.summary?.missingCount ?? 0}
              </div>
              <div className="mt-1 text-[11px] text-white/55">
                Total: {Number(missingBankDocs?.summary?.missingTotalRonApprox || 0).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} RON
              </div>
            </div>
            <div className="apple-surface rounded-2xl p-4 border border-white/10">
              <div className="text-[11px] uppercase tracking-wider text-white/55">Asociate cu Facturi</div>
              <div className="mt-1 text-2xl font-bold text-emerald-400 tabular-nums">
                {missingBankDocs?.summary?.matchedCount ?? 0}
              </div>
            </div>
            <div className="apple-surface rounded-2xl p-4 border border-white/10">
              <div className="text-[11px] uppercase tracking-wider text-white/55">Scutite (Bancă / Taxe)</div>
              <div className="mt-1 text-2xl font-bold text-sky-400 tabular-nums">
                {missingBankDocs?.summary?.exemptCount ?? 0}
              </div>
            </div>
          </div>

          <div className="apple-surface rounded-2xl p-3.5 border border-white/10 flex flex-wrap items-center justify-end gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-white cursor-pointer">
              <input
                type="checkbox"
                checked={missingOnlyFilter}
                onChange={(e) => setMissingOnlyFilter(e.target.checked)}
                className="rounded border-white/30"
              />
              Afișează doar documentele lipsă
            </label>
          </div>

          <div className="apple-surface rounded-2xl border border-white/10 overflow-hidden">
            <div className="divide-y divide-white/10">
              {(missingBankDocs?.items || [])
                .filter((item) => !missingOnlyFilter || item.status === 'missing')
                .map((item) => (
                  <div
                    key={item.id}
                    className="apple-row-hover px-4 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs text-white/60">{formatDateRo(item.txDate)}</span>
                        <span className="text-sm font-semibold text-white">
                          {item.counterparty || 'Plată bancară'}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            item.status === 'missing'
                              ? 'bg-rose-500/15 text-rose-400 border border-rose-500/25'
                              : item.status === 'matched'
                                ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/25'
                                : 'bg-sky-500/15 text-sky-400 border border-sky-500/25'
                          }`}
                        >
                          {item.status === 'missing' ? 'Lipsește factură / bon' : item.status === 'matched' ? 'Document atașat' : 'Scutit'}
                        </span>
                      </div>
                      <div className="text-xs text-white/55 truncate max-w-2xl">
                        {item.rawDescription || item.reference || item.bankName}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <div className="text-sm font-bold text-rose-400 tabular-nums mr-2">
                        -{Number(item.amount).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} {item.currency}
                      </div>

                      {canManageMoney && item.status === 'missing' && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setQuickExtTx(item);
                              setQuickExtVendor(item.counterparty || '');
                              setQuickExtCui(item.counterpartyCui || '');
                              setQuickExtNo(item.reference || `EXT-${item.txDate}`);
                            }}
                            className="apple-btn-prominent px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Crează Factură Externă
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setLinkingTx(item);
                              setLinkMatchType('external');
                              setLinkMatchId('');
                              setLinkNote('');
                            }}
                            className="apple-btn-glass px-3 py-1.5 rounded-xl text-xs font-medium"
                          >
                            Leagă existentă
                          </button>

                          <button
                            type="button"
                            disabled={busyAction === `exempt-${item.id}`}
                            onClick={() => handleExemptMissingTx(item)}
                            className="apple-btn-glass px-3 py-1.5 rounded-xl text-xs font-medium text-white/75"
                          >
                            Scutește
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}

              {(missingBankDocs?.items || []).filter((item) => !missingOnlyFilter || item.status === 'missing').length === 0 && (
                <div className="p-10 text-center">
                  <FileCheck2 className="w-10 h-10 text-emerald-400 mx-auto mb-2" />
                  <div className="text-sm font-semibold text-white">100% Acoperire Documente!</div>
                  <div className="text-xs text-white/55 mt-1">
                    Toate plățile comerciale din extrasele importate au documente justificative atașate sau sunt scutite.
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODE 4: CASĂ & CHITANȚE */}
      {mode === 'cash' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {Object.entries(cashTotalsByCurrency).map(([cur, stats]) => (
              <div key={cur} className="apple-surface rounded-2xl p-4 border border-white/10">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] uppercase tracking-wider text-white/55">Sold Registru Casă ({cur})</span>
                  <Wallet className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="mt-1.5 text-2xl font-bold text-white tabular-nums">
                  {stats.balance.toLocaleString('ro-RO', { minimumFractionDigits: 2 })} {cur}
                </div>
                <div className="mt-1 flex items-center gap-4 text-[11px]">
                  <span className="text-emerald-400">Încasări: +{stats.in.toLocaleString('ro-RO', { minimumFractionDigits: 2 })}</span>
                  <span className="text-rose-400">Plăți: -{stats.out.toLocaleString('ro-RO', { minimumFractionDigits: 2 })}</span>
                </div>
              </div>
            ))}

            <div className="md:col-span-3" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Chitanțe emise */}
            <div className="apple-surface rounded-2xl border border-white/10 overflow-hidden">
              <div className="apple-subtle-band px-4 py-3 border-b border-white/10 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-white/80">
                  Chitanțe Numerar ({cashReceipts.length})
                </span>
              </div>
              <div className="divide-y divide-white/10">
                {cashReceipts.length === 0 ? (
                  <div className="p-8 text-center text-xs text-white/55">Nicio chitanță emisă încă.</div>
                ) : (
                  cashReceipts.map((rcp) => (
                    <div key={rcp.id} className="apple-row-hover px-4 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-sky-400">
                            {rcp.series}-{rcp.number}
                          </span>
                          <span className="text-xs font-semibold text-white truncate">{rcp.clientName}</span>
                          {rcp.invoiceNo && (
                            <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] text-white/70">
                              Fact. {rcp.invoiceNo}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-white/55 mt-0.5">
                          {formatDateRo(rcp.receiptDate)} · {rcp.description}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-bold text-emerald-400 tabular-nums">
                          +{Number(rcp.amount).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} {rcp.currency}
                        </span>
                        <button
                          type="button"
                          onClick={() => setPreviewReceipt(rcp)}
                          title="Printează chitanță"
                          className="apple-btn-glass p-1.5 rounded-lg"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                        {canManageMoney && (
                          <button
                            type="button"
                            onClick={() => setDeleteCashId(rcp.id)}
                            className="apple-btn-destructive-soft p-1.5 rounded-lg"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Registru Casă */}
            <div className="apple-surface rounded-2xl border border-white/10 overflow-hidden">
              <div className="apple-subtle-band px-4 py-3 border-b border-white/10 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-white/80">
                  Jurnal Registru Casă ({cashRegisterEntries.length})
                </span>
              </div>
              <div className="divide-y divide-white/10">
                {cashRegisterEntries.length === 0 ? (
                  <div className="p-8 text-center text-xs text-white/55">Nicio operațiune în registrul de casă.</div>
                ) : (
                  cashRegisterEntries.map((entry) => (
                    <div key={entry.id} className="apple-row-hover px-4 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-white/60">{formatDateRo(entry.entryDate)}</span>
                          <span className="text-xs font-semibold text-white">{entry.docNumber}</span>
                          <span className="text-xs text-white/75 truncate">{entry.partnerName || entry.docType}</span>
                        </div>
                        <div className="text-[11px] text-white/55 truncate">{entry.description}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`text-xs font-bold tabular-nums ${
                            entry.direction === 'in' ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {entry.direction === 'in' ? '+' : '-'}
                          {Number(entry.amount).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} {entry.currency}
                        </span>
                        {canManageMoney && (
                          <button
                            type="button"
                            onClick={() => setDeleteCashId(entry.id)}
                            className="apple-btn-destructive-soft p-1.5 rounded-lg"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODE 5: LOT PLĂȚI SEPA & SCUT IBAN */}
      {mode === 'sepa' && (
        <div className="space-y-4">
          <div className="apple-surface px-3 py-2 flex flex-wrap items-center justify-between gap-2">
            <input
              type="text"
              value={sepaDebtorIban}
              onChange={(e) => setSepaDebtorIban(e.target.value)}
              placeholder="IBAN Plătitor (ex: RO49BTRL...)"
              className="apple-pill-control px-3 h-[34px] rounded-full text-[16px] md:text-[13px] text-white w-full sm:w-72"
            />
            <button
              type="button"
              disabled={busyAction === 'sepa-export' || unpaidExternalForSepa.length === 0}
              onClick={handleExportSepaBatch}
              className="apple-btn-prominent h-[34px] px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
            >
              {busyAction === 'sepa-export' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileCode2 className="w-3.5 h-3.5" />
              )}
              <span>Descarcă XML SEPA ({sepaSelectedIds.length > 0 ? sepaSelectedIds.length : unpaidExternalForSepa.length})</span>
            </button>
          </div>

          <div className="apple-surface rounded-2xl border border-white/10 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="apple-subtle-band border-b border-white/10 text-[11px] uppercase tracking-wider text-white/55">
                    <th className="py-2.5 px-3 w-10">
                      <input
                        type="checkbox"
                        checked={
                          unpaidExternalForSepa.length > 0 &&
                          sepaSelectedIds.length === unpaidExternalForSepa.length
                        }
                        onChange={(e) =>
                          setSepaSelectedIds(
                            e.target.checked ? unpaidExternalForSepa.map((i) => i.id) : []
                          )
                        }
                      />
                    </th>
                    <th className="py-2.5 px-3">Furnizor</th>
                    <th className="py-2.5 px-3">Nr. Factură & Scadență</th>
                    <th className="py-2.5 px-3">Scut IBAN Furnizor</th>
                    <th className="py-2.5 px-3 text-right">Sumă de Plată</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 text-xs">
                  {unpaidExternalForSepa.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-white/55">
                        Nu există facturi externe neachitate în așteptarea plății.
                      </td>
                    </tr>
                  ) : (
                    unpaidExternalForSepa.map((inv) => {
                      const ibanOk = isValidIbanFormat(inv.supplierIban);
                      return (
                        <tr key={inv.id} className="apple-row-hover">
                          <td className="py-2.5 px-3">
                            <input
                              type="checkbox"
                              checked={sepaSelectedIds.includes(inv.id)}
                              onChange={(e) =>
                                setSepaSelectedIds((prev) =>
                                  e.target.checked
                                    ? [...prev, inv.id]
                                    : prev.filter((id) => id !== inv.id)
                                )
                              }
                            />
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-white">{inv.supplierName}</div>
                            <div className="text-[11px] text-white/50">{inv.supplierCUI || '—'}</div>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <div className="font-semibold text-white">{inv.invoiceNumber}</div>
                            <div className="text-[11px] text-white/55">Scadență: {formatDateRo(inv.dueDate)}</div>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2">
                              {ibanOk ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                                  <ShieldCheck className="w-3 h-3" />
                                  {inv.supplierIban}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-amber-500/15 text-amber-300 border border-amber-500/25">
                                  <AlertTriangle className="w-3 h-3" />
                                  {inv.supplierIban ? `IBAN invalid (${inv.supplierIban})` : 'IBAN lipsă'}
                                </span>
                              )}
                              {canManageMoney && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingIbanExt(inv);
                                    setEditingIbanValue(inv.supplierIban || '');
                                  }}
                                  className="text-[11px] text-sky-400 hover:underline"
                                >
                                  Editează IBAN
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap text-right font-bold text-white tabular-nums">
                            {Number(inv.total).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} {inv.currency}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: IMPORT EXTRAS BANCAR */}
      {showImportModal &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Importă Extras Bancar"
              className="apple-glass w-full max-w-3xl max-h-[90vh] rounded-3xl border border-white/15 flex flex-col overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-white">Importă Extras Bancar</h3>
                  <p className="text-xs text-white/60">Suportă PDF nativ, CSV, MT940 (.sta) și ISO 20022 CAMT.053 XML</p>
                </div>
                <button type="button" onClick={() => setShowImportModal(false)} className="p-2 rounded-xl hover:bg-white/10 text-white/70">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-4">
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setImportDragging(true);
                  }}
                  onDragLeave={() => setImportDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setImportDragging(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) void handleParseStatementFile(file);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  className={`rounded-2xl border-2 border-dashed p-6 text-center cursor-pointer transition-colors ${
                    importDragging ? 'border-sky-400 bg-sky-500/10' : 'border-white/20 hover:border-white/35 bg-white/[0.02]'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.csv,.txt,.mt940,.sta,.xml"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handleParseStatementFile(file);
                    }}
                  />
                  {busyAction === 'parse-stmt' ? (
                    <div className="flex flex-col items-center gap-2">
                      <Loader2 className="w-7 h-7 animate-spin text-sky-400" />
                      <span className="text-xs text-white/80">Se analizează tranzacțiile extrasului...</span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-1.5">
                      <Upload className="w-7 h-7 text-sky-400" />
                      <span className="text-xs font-semibold text-white">
                        {importFileName ? `Fișier încărcat: ${importFileName}` : 'Trage extrasul aici sau click pentru a selecta fișierul'}
                      </span>
                      <span className="text-[11px] text-white/55">
                        Detectare automată BT, ING, BCR, Raiffeisen, UniCredit, Revolut Business
                      </span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-white/60 mb-1">Bancă</label>
                    <input
                      type="text"
                      value={importBankName}
                      onChange={(e) => setImportBankName(e.target.value)}
                      className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-white/60 mb-1">IBAN Cont</label>
                    <input
                      type="text"
                      value={importIban}
                      onChange={(e) => setImportIban(e.target.value.toUpperCase())}
                      placeholder="RO..."
                      className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-white/60 mb-1">Monedă & Luna</label>
                    <div className="flex gap-2">
                      <select
                        value={importCurrency}
                        onChange={(e) => setImportCurrency(e.target.value as 'RON' | 'EUR' | 'USD')}
                        className="apple-pill-control px-2.5 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                      >
                        <option value="RON">RON</option>
                        <option value="EUR">EUR</option>
                        <option value="USD">USD</option>
                      </select>
                      <input
                        type="month"
                        value={importMonth}
                        onChange={(e) => setImportMonth(e.target.value)}
                        className="apple-pill-control flex-1 px-2.5 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-white/60 mb-1">Nr. Extras</label>
                    <input
                      type="text"
                      value={importNumber}
                      onChange={(e) => setImportNumber(e.target.value)}
                      placeholder={`EX-${importMonth}`}
                      className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-white/60 mb-1">Sold Inițial</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={importOpening}
                      onChange={(e) => setImportOpening(e.target.value)}
                      className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-white/60 mb-1">Sold Final</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={importClosing}
                      onChange={(e) => setImportClosing(e.target.value)}
                      className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white tabular-nums"
                    />
                  </div>
                </div>

                {importPreviewTxs.length === 0 && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] text-white/60">Sau lipește conținut CSV / linii extras</label>
                      <button
                        type="button"
                        onClick={handleReparseRawText}
                        className="text-[11px] text-sky-400 hover:underline inline-flex items-center gap-1"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Analizează text
                      </button>
                    </div>
                    <textarea
                      rows={4}
                      value={importRawContent}
                      onChange={(e) => setImportRawContent(e.target.value)}
                      placeholder="Data;Descriere;Debit;Credit"
                      className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[12px] text-white"
                    />
                  </div>
                )}

                {importPreviewTxs.length > 0 && (
                  <div className="apple-surface rounded-2xl border border-white/10 overflow-hidden">
                    <div className="apple-subtle-band px-3.5 py-2 border-b border-white/10 text-xs font-semibold text-white">
                      Previzualizare Tranzacții ({importPreviewTxs.length})
                    </div>
                    <div className="max-h-52 overflow-y-auto divide-y divide-white/10 text-xs">
                      {importPreviewTxs.slice(0, 40).map((t, idx) => (
                        <div key={idx} className="px-3.5 py-2 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <span className="text-[11px] text-white/55 mr-2">{t.txDate}</span>
                            <span className="font-medium text-white truncate">
                              {t.counterparty || t.rawDescription || 'Operațiune'}
                            </span>
                          </div>
                          <span
                            className={`font-bold tabular-nums shrink-0 ${
                              t.direction === 'credit' ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {t.direction === 'credit' ? '+' : '-'}
                            {Number(t.amount || 0).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} {importCurrency}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="px-5 py-3.5 border-t border-white/10 flex items-center justify-end gap-2">
                <button type="button" onClick={() => setShowImportModal(false)} className="apple-btn-glass px-4 py-2 rounded-xl text-xs font-medium">
                  Anulează
                </button>
                <button
                  type="button"
                  disabled={busyAction === 'import-stmt'}
                  onClick={handleConfirmImportStatement}
                  className="apple-btn-prominent px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-45"
                >
                  {busyAction === 'import-stmt' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Salvează Extras & Tranzacții
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* MODAL 2: VIEW STATEMENT TRANSACTIONS */}
      {viewingStmt &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Tranzacții ${viewingStmt.bankName}`}
              className="apple-glass w-full max-w-4xl max-h-[88vh] rounded-3xl border border-white/15 flex flex-col overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-white">
                    {viewingStmt.bankName} · {viewingStmt.statementNumber}
                  </h3>
                  <p className="text-xs text-white/60">
                    {viewingStmt.iban || 'Fără IBAN'} · {formatDateRo(viewingStmt.periodStart)} → {formatDateRo(viewingStmt.periodEnd)} · Sold final:{' '}
                    {Number(viewingStmt.closingBalance).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} {viewingStmt.currency}
                  </p>
                </div>
                <button type="button" onClick={() => setViewingStmt(null)} className="p-2 rounded-xl hover:bg-white/10 text-white/70">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-white/10 text-xs">
                {viewingStmtTransactions.length === 0 ? (
                  <div className="p-10 text-center text-white/55">Acest extras nu conține tranzacții detaliate.</div>
                ) : (
                  viewingStmtTransactions.map((tx) => (
                    <div key={tx.id} className="px-5 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-white/60">{formatDateRo(tx.txDate)}</span>
                          <span className="font-semibold text-white">{tx.counterparty || 'Operațiune bancară'}</span>
                          {tx.matchedInvoiceId && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[10px]">
                              Reconciliat: {tx.matchedInvoiceId}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-white/55 truncate max-w-xl">{tx.rawDescription || tx.reference || '—'}</div>
                      </div>
                      <span className={`font-bold tabular-nums shrink-0 ${tx.direction === 'credit' ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {tx.direction === 'credit' ? '+' : '-'}
                        {Number(tx.amount).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} {tx.currency}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* MODAL 3: DELETE STATEMENT CONFIRM */}
      {deleteConfirmStmt &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div role="dialog" aria-modal="true" aria-label="Confirmare ștergere extras" className="apple-glass w-full max-w-md rounded-3xl border border-white/15 p-5 space-y-4">
              <div className="text-base font-bold text-white">Ștergi extrasul {deleteConfirmStmt.statementNumber}?</div>
              <p className="text-xs text-white/70">
                Extrasul <strong>{deleteConfirmStmt.bankName}</strong> ({deleteConfirmStmt.fileName}) și cele{' '}
                <strong>{deleteConfirmStmt.transactionsCount} tranzacții</strong> asociate vor fi eliminate din jurnalul bancar.
              </p>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setDeleteConfirmStmt(null)} className="apple-btn-glass px-4 py-2 rounded-xl text-xs">
                  Anulează
                </button>
                <button
                  type="button"
                  disabled={busyAction === 'delete-stmt'}
                  onClick={async () => {
                    setBusyAction('delete-stmt');
                    try {
                      const res = await apiDeleteBankStatement(authToken, tenantId, deleteConfirmStmt.id);
                      if (res.ok && res.overview) {
                        onOverviewUpdated(res.overview);
                        onNotify(`Extrasul ${deleteConfirmStmt.statementNumber} a fost șters.`);
                        setDeleteConfirmStmt(null);
                      } else {
                        setErrorBanner(res.error || 'Eroare ștergere extras.');
                      }
                    } finally {
                      setBusyAction('');
                    }
                  }}
                  className="apple-btn-destructive-soft px-4 py-2 rounded-xl text-xs font-semibold"
                >
                  Confirmă ștergerea
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* MODAL 4: MANUAL RECONCILE LINK */}
      {linkingTx &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div role="dialog" aria-modal="true" aria-label="Asociază tranzacție bancară" className="apple-glass w-full max-w-lg rounded-3xl border border-white/15 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white">Asociază Tranzacție Bancară</h3>
                <button type="button" onClick={() => setLinkingTx(null)} className="p-1.5 rounded-lg hover:bg-white/10 text-white/70">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="apple-surface rounded-xl p-3 text-xs space-y-1 border border-white/10">
                <div className="font-semibold text-white">{linkingTx.counterparty || 'Operațiune bancară'}</div>
                <div className="text-white/60">{linkingTx.rawDescription || linkingTx.reference}</div>
                <div className="font-bold text-sky-400">
                  {formatDateRo(linkingTx.txDate)} · {Number(linkingTx.amount).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} {linkingTx.currency}
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] text-white/60 mb-1">Tip Asociere</label>
                  <select
                    value={linkMatchType}
                    onChange={(e) => {
                      setLinkMatchType(e.target.value as 'emitted' | 'external' | 'exempt');
                      setLinkMatchId('');
                    }}
                    className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                  >
                    <option value="emitted">Factură Emisă (Încasare Client)</option>
                    <option value="external">Factură Externă (Plată Furnizor)</option>
                    <option value="exempt">Scutit (Comision bancar / Taxă fără factură)</option>
                  </select>
                </div>

                {linkMatchType === 'emitted' && (
                  <div>
                    <label className="block text-[11px] text-white/60 mb-1">Selectează Factură Emisă</label>
                    <select
                      value={linkMatchId}
                      onChange={(e) => setLinkMatchId(e.target.value)}
                      className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                    >
                      <option value="">-- Alege factura --</option>
                      {emittedInvoices.map((i) => (
                        <option key={i.invoiceNo} value={i.invoiceNo}>
                          {i.invoiceNo} · {i.client} · {i.grossTotal} {i.currency}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {linkMatchType === 'external' && (
                  <div>
                    <label className="block text-[11px] text-white/60 mb-1">Selectează Factură Externă</label>
                    <select
                      value={linkMatchId}
                      onChange={(e) => setLinkMatchId(e.target.value)}
                      className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                    >
                      <option value="">-- Alege factura externă --</option>
                      {externalInvoices.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.invoiceNumber} · {e.supplierName} · {e.total} {e.currency}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] text-white/60 mb-1">Notă / Explicație contabilă</label>
                  <input
                    type="text"
                    value={linkNote}
                    onChange={(e) => setLinkNote(e.target.value)}
                    placeholder="Ex: Asociat cu OP bancar"
                    className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setLinkingTx(null)} className="apple-btn-glass px-4 py-2 rounded-xl text-xs">
                  Anulează
                </button>
                <button
                  type="button"
                  disabled={busyAction === 'manual-link' || (linkMatchType !== 'exempt' && !linkMatchId)}
                  onClick={handleConfirmManualLink}
                  className="apple-btn-prominent px-4 py-2 rounded-xl text-xs font-semibold disabled:opacity-45"
                >
                  Salvează Asocierea
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* MODAL 5: QUICK CREATE EXTERNAL INVOICE FROM MISSING BANK DOCS */}
      {quickExtTx &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div role="dialog" aria-modal="true" aria-label="Crează Factură Externă din Plată Bancară" className="apple-glass w-full max-w-lg rounded-3xl border border-white/15 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white">Crează Factură Externă pentru Plată</h3>
                <button type="button" onClick={() => setQuickExtTx(null)} className="p-1.5 rounded-lg hover:bg-white/10 text-white/70">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-white/60 mb-1">Furnizor</label>
                  <input
                    type="text"
                    value={quickExtVendor}
                    onChange={(e) => setQuickExtVendor(e.target.value)}
                    className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-white/60 mb-1">CUI Furnizor</label>
                  <input
                    type="text"
                    value={quickExtCui}
                    onChange={(e) => setQuickExtCui(e.target.value)}
                    className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-white/60 mb-1">Nr. Factură</label>
                  <input
                    type="text"
                    value={quickExtNo}
                    onChange={(e) => setQuickExtNo(e.target.value)}
                    className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-white/60 mb-1">Cotă TVA (%)</label>
                  <select
                    value={quickExtVatRate}
                    onChange={(e) => setQuickExtVatRate(e.target.value)}
                    className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                  >
                    <option value="21">21% Standard RO</option>
                    <option value="11">11% Redusă</option>
                    <option value="0">0% Scutit / UE</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] text-white/60 mb-1">Categorie</label>
                  <select
                    value={quickExtCat}
                    onChange={(e) => setQuickExtCat(e.target.value)}
                    className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                  >
                    <option value="Combustibil">Combustibil</option>
                    <option value="Taxe Drum / Vignete">Taxe Drum / Vignete</option>
                    <option value="Service Flotă">Service Flotă</option>
                    <option value="Asigurări / RCA / CMR">Asigurări / RCA / CMR</option>
                    <option value="Cloud & Software">Cloud & Software</option>
                    <option value="General">General</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setQuickExtTx(null)} className="apple-btn-glass px-4 py-2 rounded-xl text-xs">
                  Anulează
                </button>
                <button
                  type="button"
                  disabled={busyAction === 'quick-ext'}
                  onClick={handleQuickCreateExternalForTx}
                  className="apple-btn-prominent px-4 py-2 rounded-xl text-xs font-semibold"
                >
                  Crează & Leagă ({quickExtTx.amount} {quickExtTx.currency})
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* MODAL 6: CASH / RECEIPT CREATE */}
      {showCashModal &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div role="dialog" aria-modal="true" aria-label="Înregistrare Casă și Chitanțe" className="apple-glass w-full max-w-lg rounded-3xl border border-white/15 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white">Operațiune Casierie & Chitanțier</h3>
                <button type="button" onClick={() => setShowCashModal(false)} className="p-1.5 rounded-lg hover:bg-white/10 text-white/70">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="apple-segmented grid grid-cols-2 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setCashKind('receipt');
                    setCashDirection('in');
                  }}
                  className={`apple-segmented-item py-1.5 rounded-lg text-xs font-semibold ${cashKind === 'receipt' ? 'is-active' : ''}`}
                >
                  Emite Chitanță Încasare
                </button>
                <button
                  type="button"
                  onClick={() => setCashKind('register')}
                  className={`apple-segmented-item py-1.5 rounded-lg text-xs font-semibold ${cashKind === 'register' ? 'is-active' : ''}`}
                >
                  Mișcare Registru Casă
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {cashKind === 'register' && (
                  <>
                    <div>
                      <label className="block text-[11px] text-white/60 mb-1">Direcție</label>
                      <select
                        value={cashDirection}
                        onChange={(e) => setCashDirection(e.target.value as 'in' | 'out')}
                        className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                      >
                        <option value="in">Încasare Casă (+)</option>
                        <option value="out">Plată Casă (-)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-white/60 mb-1">Tip Document</label>
                      <select
                        value={cashDocType}
                        onChange={(e) => setCashDocType(e.target.value)}
                        className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                      >
                        <option value="dispozitie_plata">Dispoziție de Plată / Încasare</option>
                        <option value="decont_sofer">Decont Cursă Șofer</option>
                        <option value="bon_fiscal">Bon Fiscal Numerar</option>
                      </select>
                    </div>
                  </>
                )}

                {cashKind === 'receipt' && (
                  <>
                    <div>
                      <label className="block text-[11px] text-white/60 mb-1">Serie Chitanță</label>
                      <input
                        type="text"
                        value={cashSeries}
                        onChange={(e) => setCashSeries(e.target.value.toUpperCase())}
                        className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-white/60 mb-1">Factură Asociată (opțional)</label>
                      <select
                        value={cashInvoiceNo}
                        onChange={(e) => {
                          const invNo = e.target.value;
                          setCashInvoiceNo(invNo);
                          const match = emittedInvoices.find((i) => i.invoiceNo === invNo);
                          if (match) {
                            setCashPartner(match.client);
                            setCashCui(match.clientVat || '');
                            setCashAmount(String(match.remainingAmount || match.grossTotal));
                            setCashCurrency(match.currency === 'EUR' ? 'EUR' : 'RON');
                          }
                        }}
                        className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                      >
                        <option value="">-- Fără factură --</option>
                        {emittedInvoices
                          .filter((i) => i.paymentState !== 'paid')
                          .map((i) => (
                            <option key={i.invoiceNo} value={i.invoiceNo}>
                              {i.invoiceNo} · {i.client} ({i.remainingAmount} {i.currency})
                            </option>
                          ))}
                      </select>
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-[11px] text-white/60 mb-1">Partener / Client</label>
                  <input
                    type="text"
                    value={cashPartner}
                    onChange={(e) => setCashPartner(e.target.value)}
                    placeholder="Nume firmă sau persoană"
                    className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-white/60 mb-1">Data</label>
                  <input
                    type="date"
                    value={cashDate}
                    onChange={(e) => setCashDate(e.target.value)}
                    className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-white/60 mb-1">Sumă & Monedă</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={cashAmount}
                      onChange={(e) => setCashAmount(e.target.value)}
                      placeholder="0.00"
                      className="apple-pill-control flex-1 px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white tabular-nums"
                    />
                    <select
                      value={cashCurrency}
                      onChange={(e) => setCashCurrency(e.target.value as 'RON' | 'EUR' | 'USD')}
                      className="apple-pill-control px-2.5 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                    >
                      <option value="RON">RON</option>
                      <option value="EUR">EUR</option>
                      <option value="USD">USD</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-white/60 mb-1">Nr. Document (auto dacă gol)</label>
                  <input
                    type="text"
                    value={cashDocNo}
                    onChange={(e) => setCashDocNo(e.target.value)}
                    placeholder="Ex: 0001"
                    className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] text-white/60 mb-1">Explicație</label>
                  <input
                    type="text"
                    value={cashDesc}
                    onChange={(e) => setCashDesc(e.target.value)}
                    placeholder="Reprezentând contravaloare transport / avans cursă"
                    className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowCashModal(false)} className="apple-btn-glass px-4 py-2 rounded-xl text-xs">
                  Anulează
                </button>
                <button
                  type="button"
                  disabled={busyAction === 'save-cash'}
                  onClick={handleSaveCashEntry}
                  className="apple-btn-prominent px-4 py-2 rounded-xl text-xs font-semibold"
                >
                  Salvează în Casierie
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* MODAL 7: PRINT RECEIPT PREVIEW */}
      {previewReceipt &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <div role="dialog" aria-modal="true" aria-label="Previzualizare Chitanță" className="bg-white text-slate-900 w-full max-w-lg rounded-2xl p-6 space-y-4 shadow-2xl">
              <div className="flex items-start justify-between border-b border-slate-200 pb-3">
                <div className="space-y-1">
                  <DynamicBrandLogo
                    height={36}
                    variant="horizontal"
                    tone="print"
                    companyName={companyProfile?.companyName || 'BLUE TRANS SPEDITION SRL'}
                    isWhiteLabel={Boolean(
                      companyProfile?.companyName && !/blue\s*trans/i.test(companyProfile.companyName)
                    )}
                  />
                  <div className="text-sm font-bold">{companyProfile?.companyName || 'BLUE TRANS SPEDITION SRL'}</div>
                  <div className="text-xs text-slate-600">CIF: {companyProfile?.companyCif || 'RO31894510'}</div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-extrabold text-sky-700">CHITANȚĂ</div>
                  <div className="text-xs font-bold">
                    Seria {previewReceipt.series} Nr. {previewReceipt.number}
                  </div>
                  <div className="text-xs text-slate-600">Data: {formatDateRo(previewReceipt.receiptDate)}</div>
                </div>
              </div>

              <div className="space-y-2 text-xs leading-relaxed">
                <div>
                  Am primit de la: <strong>{previewReceipt.clientName}</strong>{' '}
                  {previewReceipt.clientCui ? `(CIF: ${previewReceipt.clientCui})` : ''}
                </div>
                <div>
                  Suma de:{' '}
                  <strong className="text-base text-emerald-700">
                    {Number(previewReceipt.amount).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} {previewReceipt.currency}
                  </strong>
                </div>
                <div>Reprezentând: {previewReceipt.description}</div>
                {previewReceipt.invoiceNo && <div>Factură asociată: <strong>{previewReceipt.invoiceNo}</strong></div>}
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
                <span>Casier: Blue Trans Spedition</span>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setPreviewReceipt(null)} className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 font-medium">
                    Închide
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-3.5 py-1.5 rounded-lg bg-sky-600 text-white font-semibold inline-flex items-center gap-1"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Tipărește
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* MODAL 8: DELETE CASH ENTRY CONFIRM */}
      {deleteCashId &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div role="dialog" aria-modal="true" aria-label="Confirmare ștergere casă" className="apple-glass w-full max-w-sm rounded-3xl border border-white/15 p-5 space-y-4">
              <div className="text-sm font-bold text-white">Ștergi înregistrarea de casă?</div>
              <p className="text-xs text-white/70">Operațiunea selectată va fi eliminată definitiv din registrul de casă.</p>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setDeleteCashId(null)} className="apple-btn-glass px-3.5 py-1.5 rounded-xl text-xs">
                  Anulează
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await apiDeleteCashEntry(authToken, tenantId, deleteCashId);
                    if (res.ok && res.overview) {
                      onOverviewUpdated(res.overview);
                      onNotify('Înregistrare ștearsă din casierie.');
                    }
                    setDeleteCashId(null);
                  }}
                  className="apple-btn-destructive-soft px-3.5 py-1.5 rounded-xl text-xs font-semibold"
                >
                  Șterge
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* MODAL 9: EDIT VENDOR IBAN */}
      {editingIbanExt &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div role="dialog" aria-modal="true" aria-label="Actualizează IBAN furnizor" className="apple-glass w-full max-w-md rounded-3xl border border-white/15 p-5 space-y-4">
              <div className="text-sm font-bold text-white">Actualizează IBAN · {editingIbanExt.supplierName}</div>
              <input
                type="text"
                value={editingIbanValue}
                onChange={(e) => setEditingIbanValue(e.target.value.toUpperCase())}
                placeholder="RO49AAAA1B31007593840000"
                className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setEditingIbanExt(null)} className="apple-btn-glass px-3.5 py-1.5 rounded-xl text-xs">
                  Anulează
                </button>
                <button
                  type="button"
                  disabled={busyAction === 'save-iban'}
                  onClick={handleSaveVendorIban}
                  className="apple-btn-prominent px-3.5 py-1.5 rounded-xl text-xs font-semibold"
                >
                  Salvează IBAN
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

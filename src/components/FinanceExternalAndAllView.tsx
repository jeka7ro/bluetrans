import React, { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  Download,
  Edit3,
  FileArchive,
  FileCode2,
  FileText,
  Loader2,
  Mail,
  MailOpen,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  apiDeleteExternalInvoice,
  apiImportSpvFiles,
  apiParseExternalInvoice,
  apiSyncSpv,
  apiUpsertExternalInvoice,
  type EnrichedFinanceInvoice,
  type ExternalInvoiceRecord,
  type FinanceOverviewPayload,
  type TmsWorkspacePayload,
} from '../data/tmsSyncClient';
import { readFinanceDocumentForImport } from '../utils/financeFileParserClient';
import { SpvConnectAndImportModal, SpvStatusPill } from './FinanceSpvRadarAndClosingView';

export interface FinanceDriverExpenseItem {
  id: string;
  trailerId: string;
  driverName: string;
  category: string;
  vendorName: string;
  amount: number;
  currency: string;
  status: string;
  createdAt?: string;
}

interface FinanceExternalAndAllViewProps {
  mode: 'all_invoices' | 'external' | 'receipts';
  authToken: string;
  tenantId: string;
  overview: FinanceOverviewPayload;
  canManageMoney: boolean;
  driverExpenses?: FinanceDriverExpenseItem[];
  driverExpensesSlot?: React.ReactNode;
  onOverviewUpdated: (ov: FinanceOverviewPayload, ws?: TmsWorkspacePayload) => void;
  onOpenEmittedDetail: (invoiceNo: string) => void;
  onDownloadEmittedXml: (inv: EnrichedFinanceInvoice) => void;
  onExportExternalExcel?: (rows: ExternalInvoiceRecord[]) => void;
  onNotify: (msg: string) => void;
}

const VENDOR_PRESETS = [
  { label: 'OMV Petrom', name: 'OMV PETROM MARKETING SRL', cui: 'RO1590082', currency: 'RON', category: 'Combustibil' },
  { label: 'DKV', name: 'DKV EURO SERVICE GmbH', cui: 'DE119363242', currency: 'EUR', category: 'Combustibil' },
  { label: 'AS 24', name: 'AS 24 SAS', cui: 'FR33339006687', currency: 'EUR', category: 'Combustibil' },
  { label: 'Rompetrol', name: 'ROMPETROL DOWNSTREAM SRL', cui: 'RO12751583', currency: 'RON', category: 'Combustibil' },
  { label: 'Toll / CNAIR', name: 'CNAIR SA · Taxe Drum', cui: 'RO16054368', currency: 'RON', category: 'Taxe Drum / Vignete' },
  { label: 'AWS EMEA', name: 'Amazon Web Services EMEA SARL', cui: 'LU26888617', currency: 'EUR', category: 'Cloud & Software' },
  { label: 'Google Cloud', name: 'Google Ireland Limited', cui: 'IE6388047V', currency: 'EUR', category: 'Cloud & Software' },
];

const CATEGORIES = [
  'Combustibil',
  'Taxe Drum / Vignete',
  'Service Flotă',
  'Asigurări / RCA / CMR',
  'Cloud & Software',
  'Utilități & Sediu',
  'General',
];

function formatDateRo(raw?: string): string {
  if (!raw) return '—';
  const m = String(raw).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : raw;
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
  if (!monthKey) return 'Alte documente';
  const m = monthKey.match(/^(\d{4})-(\d{2})$/);
  return m ? `${RO_MONTHS[m[2]] || m[2]} ${m[1]}` : monthKey;
}

export const FinanceExternalAndAllView: React.FC<FinanceExternalAndAllViewProps> = ({
  mode,
  authToken,
  tenantId,
  overview,
  canManageMoney,
  driverExpenses = [],
  driverExpensesSlot,
  onOverviewUpdated,
  onOpenEmittedDetail,
  onDownloadEmittedXml,
  onNotify,
}) => {
  const bnr = overview.bnrRateEur || 5.05;
  const externalInvoices = overview.externalInvoices || [];
  const emittedInvoices = overview.enrichedInvoices || [];

  // Shared Search + Filters
  const [search, setSearch] = useState('');
  const [allTypeFilter, setAllTypeFilter] = useState<'all' | 'emis' | 'primit'>('all');
  const [allReadFilter, setAllReadFilter] = useState<'all' | 'unread' | 'read'>('all');

  const [extMonthFilter, setExtMonthFilter] = useState<string>('all');
  const [extCurrencyFilter, setExtCurrencyFilter] = useState<string>('all');
  const [extPayFilter, setExtPayFilter] = useState<'all' | 'unpaid' | 'paid'>('all');
  const [extCatFilter, setExtCatFilter] = useState<string>('all');
  const [collapsedExtMonths, setCollapsedExtMonths] = useState<Record<string, boolean>>({});

  // External Import / Add / Edit Modal
  const [showImportModal, setShowImportModal] = useState(false);
  const [editingExt, setEditingExt] = useState<ExternalInvoiceRecord | null>(null);
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [isSavingExt, setIsSavingExt] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const allInvoicesSpvFileRef = useRef<HTMLInputElement>(null);
  const [showSpvModal, setShowSpvModal] = useState(false);
  const [isSyncingSpv, setIsSyncingSpv] = useState(false);

  const [fSupplier, setFSupplier] = useState('');
  const [fCui, setFCui] = useState('');
  const [fIban, setFIban] = useState('');
  const [fNumber, setFNumber] = useState('');
  const [fIssueDate, setFIssueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [fDueDate, setFDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [fCurrency, setFCurrency] = useState('EUR');
  const [fTotal, setFTotal] = useState('');
  const [fVat, setFVat] = useState('0');
  const [fCategory, setFCategory] = useState('Combustibil');
  const [fNotes, setFNotes] = useState('');
  const [fFileName, setFFileName] = useState('');
  const [fFileType, setFFileType] = useState('pdf');
  const [fSource, setFSource] = useState('pdf_manual');
  const [fIsPaid, setFIsPaid] = useState(false);

  const [confirmDeleteExt, setConfirmDeleteExt] = useState<ExternalInvoiceRecord | null>(null);

  const resetForm = () => {
    setEditingExt(null);
    setFSupplier('');
    setFCui('');
    setFIban('');
    setFNumber('');
    const today = new Date().toISOString().slice(0, 10);
    setFIssueDate(today);
    setFDueDate(today);
    setFCurrency('EUR');
    setFTotal('');
    setFVat('0');
    setFCategory('Combustibil');
    setFNotes('');
    setFFileName('');
    setFFileType('pdf');
    setFSource('manual');
    setFIsPaid(false);
  };

  const openEditExt = (item: ExternalInvoiceRecord) => {
    setEditingExt(item);
    setFSupplier(item.supplierName);
    setFCui(item.supplierCUI || '');
    setFIban(item.supplierIban || '');
    setFNumber(item.invoiceNumber);
    setFIssueDate(item.issueDate);
    setFDueDate(item.dueDate || item.issueDate);
    setFCurrency(item.currency || 'EUR');
    setFTotal(String(item.total));
    setFVat(String(item.vatAmount ?? 0));
    setFCategory(item.category || 'General');
    setFNotes(item.notes || '');
    setFFileName(item.fileName || '');
    setFFileType(item.fileType || 'pdf');
    setFSource(item.source || 'pdf_manual');
    setFIsPaid(Boolean(item.isPaid));
    setShowImportModal(true);
  };

  const handleSpvBulkImport = async (files: FileList | File[]) => {
    const arr = Array.from(files).filter((f) => /\.(xml|zip)$/i.test(f.name));
    if (arr.length === 0) {
      onNotify('Selectează fișiere .xml sau arhive .zip descărcate din portalul SPV ANAF.');
      return;
    }
    setIsParsingFile(true);
    try {
      const prepared = await Promise.all(
        arr.map(async (f) => {
          const doc = await readFinanceDocumentForImport(f);
          return {
            fileName: doc.fileName,
            rawContent: doc.rawContent,
            extractedText: doc.extractedText,
            base64: doc.base64,
          };
        })
      );
      const res = await apiImportSpvFiles(authToken, tenantId, prepared);
      if (res.ok && res.overview) {
        onOverviewUpdated(res.overview, res.workspace);
        const parts: string[] = [];
        if ((res.importedCount || 0) > 0) parts.push(`${res.importedCount} facturi importate`);
        if ((res.updatedEmittedCount || 0) > 0) parts.push(`${res.updatedEmittedCount} emise confirmate SPV`);
        if ((res.duplicateCount || 0) > 0) parts.push(`${res.duplicateCount} duplicate ignorate`);
        onNotify(parts.join(' · ') || 'Fișierele SPV au fost procesate.');
      } else {
        onNotify(res.error || 'Nu s-au putut procesa fișierele XML / ZIP din SPV.');
      }
    } catch {
      onNotify('Eroare la citirea fișierelor SPV.');
    } finally {
      setIsParsingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (allInvoicesSpvFileRef.current) allInvoicesSpvFileRef.current.value = '';
    }
  };

  const handleSyncSpvNow = async () => {
    if (isSyncingSpv) return;
    setIsSyncingSpv(true);
    try {
      const res = await apiSyncSpv(authToken, tenantId, 60);
      if (res.ok && res.overview) {
        onOverviewUpdated(res.overview, res.workspace);
        onNotify(
          `SPV sincronizat: ${res.imported || 0} facturi noi importate, ${res.updatedEmitted || 0} emise actualizate${res.limitHit ? ' (limită zilnică ANAF atinsă)' : ''}.`
        );
      } else if (res.needsAuth) {
        setShowSpvModal(true);
        onNotify(res.error || 'Conectează ANAF SPV sau încarcă arhiva XML / ZIP.');
      } else {
        onNotify(res.error || 'Sincronizarea cu ANAF SPV nu a reușit.');
      }
    } catch {
      onNotify('Eroare conexiune la sincronizarea SPV ANAF.');
    } finally {
      setIsSyncingSpv(false);
    }
  };

  const handleFilesSelected = async (files: FileList | File[]) => {
    const arr = Array.from(files);
    if (arr.length === 0) return;
    const hasZip = arr.some((f) => /\.zip$/i.test(f.name));
    const allXmlMulti = arr.length > 1 && arr.every((f) => /\.xml$/i.test(f.name));
    if (hasZip || allXmlMulti) {
      await handleSpvBulkImport(arr);
      return;
    }
    setIsParsingFile(true);
    try {
      const f = arr[0];
      const docData = await readFinanceDocumentForImport(f);
      const parsedRes = await apiParseExternalInvoice(authToken, tenantId, {
        fileName: docData.fileName,
        rawContent: docData.rawContent,
        extractedText: docData.extractedText,
      });
      const ext = parsedRes.extracted || {};
      setFSupplier(ext.supplierName || fSupplier);
      setFCui(ext.supplierCUI || fCui);
      setFIban(ext.supplierIban || fIban);
      setFNumber(ext.invoiceNumber || `EXT-${Date.now().toString().slice(-5)}`);
      if (ext.issueDate) setFIssueDate(ext.issueDate);
      if (ext.dueDate || ext.issueDate) setFDueDate(ext.dueDate || ext.issueDate || fDueDate);
      if (ext.currency) setFCurrency(ext.currency);
      if (ext.total !== undefined && ext.total > 0) setFTotal(String(ext.total));
      if (ext.vatAmount !== undefined) setFVat(String(ext.vatAmount));
      setFFileName(f.name);
      setFFileType(f.name.toLowerCase().endsWith('.xml') ? 'xml' : 'pdf');
      setFSource(f.name.toLowerCase().endsWith('.xml') ? 'xml_manual' : 'pdf_manual');
      setShowImportModal(true);
      onNotify(`Fișier analizat: ${f.name}. Verificați câmpurile și salvați.`);
    } catch {
      onNotify('Nu s-a putut extrage automat conținutul; completați manual.');
      setShowImportModal(true);
    } finally {
      setIsParsingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const applyVatPreset = (pct: number) => {
    const gross = Number(String(fTotal).replace(',', '.'));
    if (!Number.isFinite(gross) || gross <= 0 || pct === 0) {
      setFVat('0.00');
      return;
    }
    const vat = gross - gross / (1 + pct / 100);
    setFVat((Math.round(vat * 100) / 100).toFixed(2));
  };

  const handleSaveExternal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fSupplier.trim() || !fTotal.trim()) {
      onNotify('Completați furnizorul și suma totală.');
      return;
    }
    setIsSavingExt(true);
    try {
      const res = await apiUpsertExternalInvoice(authToken, tenantId, {
        id: editingExt?.id,
        supplierName: fSupplier.trim(),
        supplierCUI: fCui.trim(),
        supplierIban: fIban.trim(),
        invoiceNumber: fNumber.trim() || `EXT-${Date.now().toString().slice(-6)}`,
        issueDate: fIssueDate,
        dueDate: fDueDate || fIssueDate,
        currency: fCurrency,
        total: Number(String(fTotal).replace(',', '.')),
        vatAmount: Number(String(fVat || '0').replace(',', '.')),
        category: fCategory,
        notes: fNotes,
        fileName: fFileName,
        fileType: fFileType,
        source: fSource,
        isPaid: fIsPaid,
      });
      if (res.ok && res.overview) {
        onOverviewUpdated(res.overview, res.workspace);
        setShowImportModal(false);
        resetForm();
        onNotify(editingExt ? 'Factură externă actualizată.' : 'Factură externă salvată în evidență!');
      } else {
        onNotify(res.error || 'Eroare la salvarea facturii externe.');
      }
    } finally {
      setIsSavingExt(false);
    }
  };

  const handleTogglePaidExt = async (item: ExternalInvoiceRecord) => {
    const res = await apiUpsertExternalInvoice(authToken, tenantId, {
      id: item.id,
      isPaid: !item.isPaid,
    });
    if (res.ok && res.overview) {
      onOverviewUpdated(res.overview, res.workspace);
      onNotify(!item.isPaid ? `${item.invoiceNumber} marcată ca plătită.` : `${item.invoiceNumber} redeschisă.`);
    }
  };

  const handleToggleReadExt = async (item: ExternalInvoiceRecord) => {
    const res = await apiUpsertExternalInvoice(authToken, tenantId, {
      id: item.id,
      isRead: item.isRead === false,
    });
    if (res.ok && res.overview) {
      onOverviewUpdated(res.overview, res.workspace);
    }
  };

  const handleDeleteExtConfirmed = async () => {
    if (!confirmDeleteExt) return;
    const res = await apiDeleteExternalInvoice(authToken, tenantId, confirmDeleteExt.id);
    if (res.ok && res.overview) {
      onOverviewUpdated(res.overview, res.workspace);
      onNotify(`Factura externă ${confirmDeleteExt.invoiceNumber} a fost ștearsă.`);
      setConfirmDeleteExt(null);
    } else {
      onNotify(res.error || 'Nu s-a putut șterge factura.');
    }
  };

  // Unified list for `all_invoices` (Evidență Facturi Smart Invoice AllInvoices parity)
  const unifiedRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const out = [
      ...emittedInvoices.map((i) => ({
        uid: `em-${i.invoiceNo}`,
        type: 'emis' as const,
        number: i.invoiceNo,
        partnerName: i.client,
        partnerCui: i.clientVat || '',
        date: i.issueDate,
        dueDate: i.dueDate,
        total: i.grossTotal,
        currency: i.currency,
        totalRon: Number(i.grossTotalRon || i.grossTotal * (i.currency === 'RON' ? 1 : bnr)),
        source: i.spvStatus === 'validat' ? 'SPV' : i.docType === 'reinvoice' ? 'Re-Fact' : 'Emis',
        isPaid: i.paymentState === 'paid',
        isRead: true,
        rawEmitted: i,
        rawExternal: null as ExternalInvoiceRecord | null,
      })),
      ...externalInvoices.map((e) => ({
        uid: `ex-${e.id}`,
        type: 'primit' as const,
        number: e.invoiceNumber,
        partnerName: e.supplierName,
        partnerCui: e.supplierCUI || '',
        date: e.issueDate,
        dueDate: e.dueDate || e.issueDate,
        total: Number(e.total || 0),
        currency: e.currency || 'EUR',
        totalRon: Number(e.totalRonApprox || Number(e.total || 0) * (e.currency === 'RON' ? 1 : bnr)),
        source: e.source === 'spv_anaf' ? 'SPV' : e.fileType === 'xml' ? 'Extern XML' : 'Extern',
        isPaid: Boolean(e.isPaid),
        isRead: e.isRead !== false,
        rawEmitted: null as EnrichedFinanceInvoice | null,
        rawExternal: e,
      })),
    ]
      .filter((r) => {
        if (allTypeFilter !== 'all' && r.type !== allTypeFilter) return false;
        if (allReadFilter === 'unread' && r.isRead) return false;
        if (allReadFilter === 'read' && !r.isRead) return false;
        if (q && !`${r.number} ${r.partnerName} ${r.partnerCui} ${r.source}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    return out;
  }, [emittedInvoices, externalInvoices, search, allTypeFilter, allReadFilter, bnr]);

  // External Invoices month groups & totals
  const extMonths = useMemo(() => {
    const s = new Set<string>();
    externalInvoices.forEach((e) => {
      if (e.issueDate) s.add(e.issueDate.slice(0, 7));
    });
    return Array.from(s).sort((a, b) => b.localeCompare(a));
  }, [externalInvoices]);

  const filteredExternal = useMemo(() => {
    const q = search.trim().toLowerCase();
    return externalInvoices.filter((e) => {
      if (extMonthFilter !== 'all' && !String(e.issueDate || '').startsWith(extMonthFilter)) return false;
      if (extCurrencyFilter !== 'all' && String(e.currency || 'RON').toUpperCase() !== extCurrencyFilter) return false;
      if (extPayFilter === 'paid' && !e.isPaid) return false;
      if (extPayFilter === 'unpaid' && e.isPaid) return false;
      if (extCatFilter !== 'all' && e.category !== extCatFilter) return false;
      if (q && !`${e.invoiceNumber} ${e.supplierName} ${e.supplierCUI} ${e.category}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [externalInvoices, extMonthFilter, extCurrencyFilter, extPayFilter, extCatFilter, search]);

  const externalMonthGroups = useMemo(() => {
    const map = new Map<string, ExternalInvoiceRecord[]>();
    for (const item of filteredExternal) {
      const mk = String(item.issueDate || '').slice(0, 7) || 'Fără lună';
      const arr = map.get(mk) || [];
      arr.push(item);
      map.set(mk, arr);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([monthKey, items]) => {
        const byCur = new Map<string, number>();
        for (const it of items) {
          const cur = (it.currency || 'RON').toUpperCase();
          byCur.set(cur, (byCur.get(cur) || 0) + Number(it.total || 0));
        }
        return {
          monthKey,
          monthLabel: formatMonthLabel(monthKey),
          items,
          byCurrency: Array.from(byCur.entries()).map(([currency, total]) => ({ currency, total })),
        };
      });
  }, [filteredExternal]);

  const extSummary = useMemo(() => {
    const totalRon = filteredExternal.reduce((s, e) => s + Number(e.totalRonApprox || 0), 0);
    const unpaidRon = filteredExternal.filter((e) => !e.isPaid).reduce((s, e) => s + Number(e.totalRonApprox || 0), 0);
    const vatRon = filteredExternal.reduce(
      (s, e) => s + Number(e.vatAmount || 0) * (e.currency === 'RON' ? 1 : bnr),
      0
    );
    const suppliersCount = new Set(filteredExternal.map((e) => e.supplierName.trim().toUpperCase())).size;
    return {
      count: filteredExternal.length,
      suppliersCount,
      unpaidCount: filteredExternal.filter((e) => !e.isPaid).length,
      totalRon,
      unpaidRon,
      vatRon,
    };
  }, [filteredExternal, bnr]);

  // =========================================================================
  // RENDER MODE 1: EVIDENȚĂ FACTURI (PRIMITE + EMISE — Smart Invoice AllInvoices)
  // =========================================================================
  if (mode === 'all_invoices') {
    return (
      <div className="space-y-3.5">
        <div className="flex items-center justify-between gap-3 flex-wrap px-0.5">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-[22px] sm:text-[26px] font-bold tracking-[-0.026em] text-white leading-tight">
              Evidență Facturi
            </h1>
            <SpvStatusPill spvStatus={overview.spvStatus} onClick={() => setShowSpvModal(true)} />
          </div>
          {canManageMoney && (
            <div className="flex items-center gap-2 flex-wrap">
              <input
                ref={allInvoicesSpvFileRef}
                type="file"
                multiple
                accept=".xml,.zip"
                className="hidden"
                onChange={(e) => e.target.files && void handleSpvBulkImport(e.target.files)}
              />
              <button
                type="button"
                disabled={isParsingFile}
                onClick={() => allInvoicesSpvFileRef.current?.click()}
                className="apple-btn-glass h-9 px-3.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isParsingFile ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileArchive className="w-3.5 h-3.5 text-[#64D2FF]" />
                )}
                <span>Încarcă XML / ZIP SPV</span>
              </button>
              <button
                type="button"
                disabled={isSyncingSpv}
                onClick={() => void handleSyncSpvNow()}
                className="apple-btn-prominent h-9 px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isSyncingSpv ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>Sincronizează SPV</span>
              </button>
            </div>
          )}
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 tabular-nums">
          <div className="apple-surface px-3.5 py-2 flex flex-col justify-center gap-0.5">
            <div className="text-[11px] font-medium text-white/55">Total Evidență</div>
            <div className="text-[17px] sm:text-[18px] font-bold text-white">{unifiedRows.length}</div>
          </div>
          <div className="apple-surface px-3.5 py-2 flex flex-col justify-center gap-0.5">
            <div className="text-[11px] font-medium text-white/55">Facturi Emise</div>
            <div className="text-[17px] sm:text-[18px] font-bold text-emerald-400">{emittedInvoices.length}</div>
          </div>
          <div className="apple-surface px-3.5 py-2 flex flex-col justify-center gap-0.5">
            <div className="text-[11px] font-medium text-white/55">Facturi Externe</div>
            <div className="text-[17px] sm:text-[18px] font-bold text-amber-400">{externalInvoices.length}</div>
          </div>
          <div className="apple-surface px-3.5 py-2 flex flex-col justify-center gap-0.5">
            <div className="text-[11px] font-medium text-white/55">Neachitate</div>
            <div className="text-[17px] sm:text-[18px] font-bold text-[#64D2FF]">
              {unifiedRows.filter((r) => !r.isPaid).length}
            </div>
          </div>
        </div>

        <div className="apple-surface p-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="apple-segmented">
              {(
                [
                  { id: 'all', label: 'Toate' },
                  { id: 'emis', label: 'Emise' },
                  { id: 'primit', label: 'Primite / Externe' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  data-active={allTypeFilter === f.id ? 'true' : 'false'}
                  onClick={() => setAllTypeFilter(f.id)}
                  className="apple-segmented-item px-3"
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="apple-segmented">
              {(
                [
                  { id: 'all', label: 'Toate' },
                  { id: 'unread', label: 'Necitite' },
                  { id: 'read', label: 'Citite' },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  data-active={allReadFilter === r.id ? 'true' : 'false'}
                  onClick={() => setAllReadFilter(r.id)}
                  className="apple-segmented-item px-2.5"
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          <div className="relative flex-1 sm:flex-initial min-w-[210px] sm:w-64">
            <Search className="w-3.5 h-3.5 text-white/45 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Caută nr. factură, partener, CUI..."
              className="apple-pill-control w-full h-8 pl-8 pr-3 text-[16px] md:text-[12.5px] placeholder:text-white/45 focus:outline-none focus:border-[#007AFF]"
            />
          </div>
        </div>

        <div className="apple-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-white/55 apple-subtle-band">
                  <th className="py-2.5 px-3 w-10">Nr.</th>
                  <th className="py-2.5 px-3">Tip &amp; Sursă</th>
                  <th className="py-2.5 px-3">Număr Factură</th>
                  <th className="py-2.5 px-3">Partener (CUI)</th>
                  <th className="py-2.5 px-3">Data / Scadența</th>
                  <th className="py-2.5 px-3 text-right">Total</th>
                  <th className="py-2.5 px-3">Status Plată</th>
                  <th className="py-2.5 px-3 text-right">Acțiuni</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {unifiedRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-white/55">
                      Nicio factură găsită în evidență.
                    </td>
                  </tr>
                ) : (
                  unifiedRows.map((row, idx) => (
                    <tr key={row.uid} className="apple-row-hover">
                      <td className="py-2.5 px-3 text-white/50">{idx + 1}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold mr-1 ${
                            row.type === 'emis'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          {row.type === 'emis' ? 'Emis' : 'Primit'}
                        </span>
                        <span className="text-[10.5px] text-white/60">{row.source}</span>
                      </td>
                      <td className="py-2.5 px-3 font-bold text-[#64D2FF]">
                        {row.rawEmitted ? (
                          <button
                            type="button"
                            onClick={() => onOpenEmittedDetail(row.number)}
                            className="hover:underline cursor-pointer"
                          >
                            {row.number}
                          </button>
                        ) : (
                          <span>{row.number}</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-white truncate max-w-[230px]">{row.partnerName}</div>
                        <div className="text-[11px] text-white/50">{row.partnerCui || 'Fără CUI'}</div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="text-white">{formatDateRo(row.date)}</div>
                        <div className="text-[11px] text-white/55">Scad: {formatDateRo(row.dueDate)}</div>
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="font-bold text-white">
                          {row.total.toFixed(2)} {row.currency}
                        </div>
                        {row.currency !== 'RON' && (
                          <div className="text-[10.5px] text-white/55">≈ {row.totalRon.toFixed(0)} RON</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        {row.isPaid ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-emerald-500/15 text-emerald-300">
                            <CheckCircle2 className="w-3 h-3" /> {row.type === 'emis' ? 'Încasată' : 'Plătită'}
                          </span>
                        ) : (
                          <span className="inline-flex px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-white/10 text-white/75">
                            Deschisă
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center justify-end gap-1">
                          {row.rawEmitted ? (
                            <>
                              <button
                                type="button"
                                onClick={() => onOpenEmittedDetail(row.number)}
                                className="apple-btn-glass w-7 h-7 inline-flex items-center justify-center cursor-pointer"
                                title="Deschide detalii factură"
                              >
                                <FileText className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDownloadEmittedXml(row.rawEmitted!)}
                                className="apple-btn-glass w-7 h-7 inline-flex items-center justify-center cursor-pointer"
                                title="Descarcă XML UBL"
                              >
                                <FileCode2 className="w-3.5 h-3.5 text-[#64D2FF]" />
                              </button>
                            </>
                          ) : (
                            row.rawExternal &&
                            canManageMoney && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void handleToggleReadExt(row.rawExternal!)}
                                  className="apple-btn-glass w-7 h-7 inline-flex items-center justify-center cursor-pointer"
                                  title={row.isRead ? 'Marchează necitită' : 'Marchează citită'}
                                >
                                  {row.isRead ? <MailOpen className="w-3.5 h-3.5" /> : <Mail className="w-3.5 h-3.5 text-amber-300" />}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditExt(row.rawExternal!)}
                                  className="apple-btn-glass w-7 h-7 inline-flex items-center justify-center cursor-pointer"
                                  title="Editează"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )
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
        <SpvConnectAndImportModal
          open={showSpvModal}
          onClose={() => setShowSpvModal(false)}
          authToken={authToken}
          tenantId={tenantId}
          spvStatus={overview.spvStatus}
          canManageMoney={canManageMoney}
          onOverviewUpdated={onOverviewUpdated}
          onNotify={onNotify}
        />
      </div>
    );
  }

  // =========================================================================
  // RENDER MODE 3: BONURI & DECONTURI ȘOFERI (Smart Invoice BonuriDeconturiPage)
  // =========================================================================
  if (mode === 'receipts') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap px-0.5">
          <h1 className="text-[22px] sm:text-[26px] font-bold tracking-[-0.026em] text-white leading-tight">
            Bonuri &amp; Deconturi
          </h1>
          <span className="apple-pill-control h-8 px-3 text-xs font-semibold inline-flex items-center tabular-nums">
            <Receipt className="w-3.5 h-3.5 mr-1.5 text-amber-400" />
            {driverExpenses.length} documente cabină
          </span>
        </div>
        {driverExpensesSlot ? (
          driverExpensesSlot
        ) : (
          <div className="apple-surface overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-white/55 apple-subtle-band">
                    <th className="py-2.5 px-4">Furnizor / Categorie</th>
                    <th className="py-2.5 px-3">Ansamblu / Șofer</th>
                    <th className="py-2.5 px-3 text-right">Sumă</th>
                    <th className="py-2.5 px-4 text-right">Status Aprobare</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {driverExpenses.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-white/55">
                        Nu există bonuri de cabină înregistrate încă.
                      </td>
                    </tr>
                  ) : (
                    driverExpenses.map((d) => (
                      <tr key={d.id} className="apple-row-hover">
                        <td className="py-2.5 px-4">
                          <div className="font-semibold text-white">{d.vendorName}</div>
                          <div className="text-[11px] text-white/55">{d.category}</div>
                        </td>
                        <td className="py-2.5 px-3 text-white/80">
                          {d.trailerId} · {d.driverName}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-white">
                          {Number(d.amount).toFixed(2)} {d.currency}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-amber-500/15 text-amber-300">
                            {d.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // RENDER MODE 2: FACTURI EXTERNE (FURNIZORI PDF / XML — Smart Invoice ExternalInvoices 1:1)
  // =========================================================================
  return (
    <div
      className={`space-y-4 transition-colors ${isDragging ? 'ring-2 ring-[#007AFF] rounded-2xl' : ''}`}
      onDragOver={(e) => {
        if (!canManageMoney) return;
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        if (!canManageMoney) return;
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files?.length) void handleFilesSelected(e.dataTransfer.files);
      }}
    >
      {/* Header — Direct on Canvas matching Smart Invoice ExternalInvoices.tsx */}
      <div className="flex items-center justify-between gap-3 flex-wrap px-0.5">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="text-[22px] sm:text-[26px] font-bold tracking-[-0.026em] text-white leading-tight">
            Facturi Externe
          </h1>
          <SpvStatusPill spvStatus={overview.spvStatus} onClick={() => setShowSpvModal(true)} />
        </div>

        {canManageMoney && (
          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.xml,.zip"
              className="hidden"
              onChange={(e) => e.target.files && void handleFilesSelected(e.target.files)}
            />
            <button
              type="button"
              disabled={isParsingFile}
              onClick={() => fileInputRef.current?.click()}
              title="Importă PDF / XML / ZIP SPV"
              aria-label="Importă PDF / XML / ZIP SPV"
              className="apple-btn-glass w-9 h-9 rounded-full inline-flex items-center justify-center cursor-pointer disabled:opacity-50"
            >
              {isParsingFile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            </button>
            <button
              type="button"
              disabled={isSyncingSpv}
              onClick={() => void handleSyncSpvNow()}
              className="apple-btn-glass h-9 px-3.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isSyncingSpv ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5 text-[#64D2FF]" />
              )}
              <span>Sync SPV</span>
            </button>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowImportModal(true);
              }}
              className="apple-btn-prominent h-9 px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Factură Externă</span>
            </button>
          </div>
        )}
      </div>

      {/* Compact 4 KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 tabular-nums">
        <div className="apple-surface px-3.5 py-2 flex flex-col justify-center gap-0.5">
          <span className="text-[11px] font-medium text-white/55 truncate">Total facturi</span>
          <span className="text-[17px] sm:text-[18px] font-bold text-white leading-tight">{extSummary.count}</span>
        </div>
        <div className="apple-surface px-3.5 py-2 flex flex-col justify-center gap-0.5">
          <span className="text-[11px] font-medium text-white/55 truncate">Furnizori</span>
          <span className="text-[17px] sm:text-[18px] font-bold text-white leading-tight">{extSummary.suppliersCount}</span>
        </div>
        <div className="apple-surface px-3.5 py-2 flex flex-col justify-center gap-0.5">
          <span className="text-[11px] font-medium text-white/55 truncate">Total Cheltuieli (BNR)</span>
          <span className="text-[16px] sm:text-[18px] font-bold text-white leading-tight truncate">
            {extSummary.totalRon.toLocaleString('ro-RO', { maximumFractionDigits: 0 })} RON
          </span>
        </div>
        <div className="apple-surface px-3.5 py-2 flex flex-col justify-center gap-0.5">
          <span className="text-[11px] font-medium text-white/55 truncate">TVA Deductibil</span>
          <span className="text-[16px] sm:text-[18px] font-bold text-emerald-400 leading-tight truncate">
            {extSummary.vatRon.toLocaleString('ro-RO', { maximumFractionDigits: 0 })} RON
          </span>
        </div>
      </div>

      {/* Single-Row Unified Toolbar */}
      <div className="apple-surface px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="apple-segmented">
            {(['all', 'EUR', 'RON', 'USD'] as const).map((cur) => (
              <button
                key={cur}
                type="button"
                data-active={extCurrencyFilter === cur ? 'true' : 'false'}
                onClick={() => setExtCurrencyFilter(cur)}
                className="apple-segmented-item px-3"
              >
                {cur === 'all' ? 'Toate' : cur}
              </button>
            ))}
          </div>

          <div className="apple-segmented">
            {(
              [
                { id: 'all', label: 'Toate' },
                { id: 'unpaid', label: 'De plată' },
                { id: 'paid', label: 'Plătite' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                data-active={extPayFilter === p.id ? 'true' : 'false'}
                onClick={() => setExtPayFilter(p.id)}
                className="apple-segmented-item px-2.5"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-initial justify-end">
          <select
            aria-label="Filtru lună facturi externe"
            value={extMonthFilter}
            onChange={(e) => setExtMonthFilter(e.target.value)}
            className="apple-pill-control h-[34px] px-3 text-[16px] md:text-[12px]"
          >
            <option value="all">Toate lunile</option>
            {extMonths.map((m) => (
              <option key={m} value={m}>
                {formatMonthLabel(m)}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtru categorie"
            value={extCatFilter}
            onChange={(e) => setExtCatFilter(e.target.value)}
            className="apple-pill-control h-[34px] px-3 text-[16px] md:text-[12px]"
          >
            <option value="all">Toate categoriile</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <div className="relative flex-1 sm:flex-initial min-w-[160px] sm:w-52">
            <Search className="w-3.5 h-3.5 text-white/45 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Caută furnizor, nr., CUI..."
              className="apple-pill-control w-full h-[34px] pl-8 pr-3 text-[16px] md:text-[12.5px] placeholder:text-white/45 focus:outline-none focus:border-[#007AFF]"
            />
          </div>
        </div>
      </div>

      {/* Collapsible Monthly Groups Table (Smart Invoice ExternalInvoices.tsx 1:1) */}
      {externalMonthGroups.length === 0 ? (
        <div className="apple-surface p-10 text-center text-xs text-white/55">
          Nicio factură externă încărcată. Trage aici un fișier PDF / UBL XML sau apasă «+ Factură Externă».
        </div>
      ) : (
        <div className="space-y-3.5">
          {externalMonthGroups.map((group) => {
            const isCollapsed = Boolean(collapsedExtMonths[group.monthKey]);
            return (
              <div key={group.monthKey} className="apple-surface overflow-hidden">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    setCollapsedExtMonths((p) => ({ ...p, [group.monthKey]: !p[group.monthKey] }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setCollapsedExtMonths((p) => ({ ...p, [group.monthKey]: !p[group.monthKey] }));
                    }
                  }}
                  className="px-4 py-3 apple-subtle-band border-b border-white/10 flex items-center justify-between gap-3 flex-wrap cursor-pointer select-none"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-7 h-7 rounded-[9px] bg-[#0A84FF]/15 flex items-center justify-center shrink-0">
                      <Calendar className="w-3.5 h-3.5 text-[#64D2FF]" />
                    </span>
                    <span className="text-[14.5px] font-bold text-white tracking-[-0.015em]">
                      {group.monthLabel}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-white/10 text-white/80 tabular-nums">
                      {group.items.length}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 ml-auto tabular-nums">
                    {group.byCurrency.map((c) => (
                      <span
                        key={c.currency}
                        className="apple-pill-control px-2.5 py-0.5 text-[11.5px] font-semibold"
                      >
                        {c.total.toLocaleString('ro-RO', { minimumFractionDigits: 2 })} {c.currency}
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
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-white/55 apple-subtle-band">
                          <th className="py-2.5 px-3 w-10 text-center">Nr.</th>
                          <th className="py-2.5 px-3">Factură &amp; Categorie</th>
                          <th className="py-2.5 px-3">Furnizor &amp; CUI</th>
                          <th className="py-2.5 px-3">Dată</th>
                          <th className="py-2.5 px-3 text-right">Valoare (Net / TVA)</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3 text-right">Acțiuni</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/10">
                        {group.items.map((ext, idx) => (
                          <tr key={ext.id} className="apple-row-hover">
                            <td className="py-2.5 px-3 text-center text-white/50">{idx + 1}</td>
                            <td className="py-2.5 px-3">
                              <div className="font-bold text-[#64D2FF]">{ext.invoiceNumber}</div>
                              <div className="text-[11px] text-white/55">{ext.category}</div>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-white">{ext.supplierName}</div>
                              <div className="text-[11px] text-white/50">
                                {ext.supplierCUI || 'Fără CUI'} {ext.supplierIban ? `· ${ext.supplierIban}` : ''}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <div className="text-white">{formatDateRo(ext.issueDate)}</div>
                              <div className="text-[11px] text-white/55">Scad: {formatDateRo(ext.dueDate)}</div>
                            </td>
                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                              <div className="font-bold text-white">
                                {Number(ext.total).toFixed(2)} {ext.currency}
                              </div>
                              <div className="text-[10.5px] text-white/55">
                                Net {Number(ext.netAmount || 0).toFixed(2)} · TVA {Number(ext.vatAmount || 0).toFixed(2)}
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              {ext.isPaid ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-emerald-500/15 text-emerald-300">
                                  <CheckCircle2 className="w-3 h-3" />
                                  {ext.paidFromStatementTxId ? 'Plătită Bancă' : 'Plătită'}
                                </span>
                              ) : (
                                <span className="inline-flex px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-amber-500/15 text-amber-300">
                                  De plată
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3">
                              {canManageMoney && (
                                <div className="flex items-center justify-end gap-1">
                                  <button
                                    type="button"
                                    onClick={() => void handleTogglePaidExt(ext)}
                                    className="apple-btn-glass w-8 h-8 rounded-full inline-flex items-center justify-center cursor-pointer text-emerald-400"
                                    title={ext.isPaid ? 'Marchează neplătită' : 'Marchează plătită'}
                                    aria-label={ext.isPaid ? 'Marchează neplătită' : 'Marchează plătită'}
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openEditExt(ext)}
                                    className="apple-btn-glass w-8 h-8 rounded-full inline-flex items-center justify-center cursor-pointer"
                                    title="Editează"
                                    aria-label="Editează"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                  {ext.rawXml && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const blob = new Blob([ext.rawXml || ''], { type: 'application/xml' });
                                        const u = URL.createObjectURL(blob);
                                        const a = document.createElement('a');
                                        a.href = u;
                                        a.download = `${ext.invoiceNumber || 'factura'}.xml`;
                                        a.click();
                                        URL.revokeObjectURL(u);
                                      }}
                                      className="apple-btn-glass w-8 h-8 rounded-full inline-flex items-center justify-center cursor-pointer"
                                      title="Descarcă XML"
                                      aria-label="Descarcă XML"
                                    >
                                      <Download className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteExt(ext)}
                                    className="apple-btn-glass w-8 h-8 rounded-full inline-flex items-center justify-center cursor-pointer text-rose-400"
                                    title="Șterge"
                                    aria-label={`Șterge ${ext.invoiceNumber}`}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* IMPORT / ADD / EDIT EXTERNAL INVOICE MODAL */}
      {showImportModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setShowImportModal(false)}
            className="modal-backdrop-lock fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Import și editare factură externă"
              onClick={(e) => e.stopPropagation()}
              className="apple-surface max-w-2xl w-full p-5 sm:p-6 space-y-4 max-h-[92dvh] overflow-y-auto overscroll-contain shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#64D2FF]">
                    Factură Externă Furnizor
                  </div>
                  <h3 className="text-lg font-bold text-white">
                    {editingExt ? `Editează ${editingExt.invoiceNumber}` : 'Adaugă / Importă Factură Externă'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  aria-label="Închide"
                  className="apple-btn-glass w-8 h-8 inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Vendor Presets */}
              <div className="flex flex-wrap gap-1.5">
                {VENDOR_PRESETS.map((vp) => (
                  <button
                    key={vp.label}
                    type="button"
                    onClick={() => {
                      setFSupplier(vp.name);
                      setFCui(vp.cui);
                      setFCurrency(vp.currency);
                      setFCategory(vp.category);
                    }}
                    className="apple-pill-control h-7 px-2.5 text-[11px] font-medium cursor-pointer"
                  >
                    + {vp.label}
                  </button>
                ))}
              </div>

              <form onSubmit={(e) => void handleSaveExternal(e)} className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block font-medium text-white/75 mb-1">Denumire Furnizor *</label>
                    <input
                      type="text"
                      required
                      value={fSupplier}
                      onChange={(e) => setFSupplier(e.target.value)}
                      placeholder="ex: DKV EURO SERVICE / OMV PETROM"
                      className="w-full h-9 px-3 text-[16px] md:text-[13px] rounded-xl bg-black/25 border border-white/15 text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-white/75 mb-1">CUI / VAT Furnizor</label>
                    <input
                      type="text"
                      value={fCui}
                      onChange={(e) => setFCui(e.target.value)}
                      placeholder="RO1590082"
                      className="w-full h-9 px-3 text-[16px] md:text-[13px] rounded-xl bg-black/25 border border-white/15 text-white tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-medium text-white/75 mb-1">Nr. Factură *</label>
                    <input
                      type="text"
                      required
                      value={fNumber}
                      onChange={(e) => setFNumber(e.target.value)}
                      placeholder="INV-9901"
                      className="w-full h-9 px-3 text-[16px] md:text-[13px] rounded-xl bg-black/25 border border-white/15 text-white tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-white/75 mb-1">Dată Emitere</label>
                    <input
                      type="date"
                      value={fIssueDate}
                      onChange={(e) => setFIssueDate(e.target.value)}
                      className="w-full h-9 px-3 text-[16px] md:text-[13px] rounded-xl bg-black/25 border border-white/15 text-white tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-white/75 mb-1">Scadență Plată</label>
                    <input
                      type="date"
                      value={fDueDate}
                      onChange={(e) => setFDueDate(e.target.value)}
                      className="w-full h-9 px-3 text-[16px] md:text-[13px] rounded-xl bg-black/25 border border-white/15 text-white tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-medium text-white/75 mb-1">Monedă</label>
                    <select
                      aria-label="Monedă factură externă"
                      value={fCurrency}
                      onChange={(e) => setFCurrency(e.target.value)}
                      className="w-full h-9 px-3 text-[16px] md:text-[13px] rounded-xl bg-black/25 border border-white/15 text-white"
                    >
                      <option value="EUR">EUR</option>
                      <option value="RON">RON</option>
                      <option value="USD">USD</option>
                      <option value="GBP">GBP</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-white/75 mb-1">Total cu TVA *</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      required
                      value={fTotal}
                      onChange={(e) => setFTotal(e.target.value)}
                      placeholder="450.00"
                      className="w-full h-9 px-3 text-[16px] md:text-[13px] rounded-xl bg-black/25 border border-white/15 text-white font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-white/75 mb-1">TVA Inclus</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={fVat}
                      onChange={(e) => setFVat(e.target.value)}
                      placeholder="0.00"
                      className="w-full h-9 px-3 text-[16px] md:text-[13px] rounded-xl bg-black/25 border border-white/15 text-white tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-white/75 mb-1">Preset TVA Rapid</label>
                    <div className="flex gap-1 pt-1">
                      {[0, 19, 21].map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => applyVatPreset(p)}
                          className="apple-pill-control h-7 px-2 text-[11px] cursor-pointer"
                        >
                          {p}%
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-white/75 mb-1">Categorie Cheltuială</label>
                    <select
                      aria-label="Categorie cheltuială"
                      value={fCategory}
                      onChange={(e) => setFCategory(e.target.value)}
                      className="w-full h-9 px-3 text-[16px] md:text-[13px] rounded-xl bg-black/25 border border-white/15 text-white"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-white/75 mb-1">IBAN Furnizor (pentru Lot SEPA)</label>
                    <input
                      type="text"
                      value={fIban}
                      onChange={(e) => setFIban(e.target.value)}
                      placeholder="RO49BTRL..."
                      className="w-full h-9 px-3 text-[16px] md:text-[13px] rounded-xl bg-black/25 border border-white/15 text-white tabular-nums"
                    />
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={fIsPaid}
                    onChange={(e) => setFIsPaid(e.target.checked)}
                    className="w-4 h-4 accent-[#007AFF]"
                  />
                  <span className="font-medium text-white/85">Factura este deja achitată</span>
                </label>

                <div className="pt-2 flex justify-end gap-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => setShowImportModal(false)}
                    className="apple-btn-glass h-9 px-4 text-xs font-medium cursor-pointer"
                  >
                    Anulează
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingExt}
                    className="apple-btn-prominent h-9 px-5 text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {isSavingExt ? 'Se salvează...' : 'Salvează Factura Externă'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Confirm Delete External Invoice Dialog */}
      {confirmDeleteExt &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setConfirmDeleteExt(null)}
            className="modal-backdrop-lock fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Confirmare ștergere factură externă"
              onClick={(e) => e.stopPropagation()}
              className="apple-surface max-w-sm w-full p-5 space-y-4 shadow-2xl"
            >
              <div className="text-base font-bold text-white">
                Ștergi factura externă {confirmDeleteExt.invoiceNumber}?
              </div>
              <p className="text-xs text-white/70">
                Furnizor: {confirmDeleteExt.supplierName} · {Number(confirmDeleteExt.total).toFixed(2)}{' '}
                {confirmDeleteExt.currency}.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteExt(null)}
                  className="apple-btn-glass h-8 px-4 text-xs cursor-pointer"
                >
                  Anulează
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteExtConfirmed()}
                  className="apple-btn-destructive-soft h-8 px-4 text-xs font-semibold cursor-pointer"
                >
                  Confirmă ștergerea
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      <SpvConnectAndImportModal
        open={showSpvModal}
        onClose={() => setShowSpvModal(false)}
        authToken={authToken}
        tenantId={tenantId}
        spvStatus={overview.spvStatus}
        canManageMoney={canManageMoney}
        onOverviewUpdated={onOverviewUpdated}
        onNotify={onNotify}
      />
    </div>
  );
};

export default FinanceExternalAndAllView;

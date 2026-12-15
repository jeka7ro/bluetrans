import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  Banknote,
  BarChart3,
  BellRing,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Globe,
  Landmark,
  Layers,
  Link2,
  Lock,
  Mail,
  MessageCircle,
  Plus,
  Printer,
  QrCode,
  Receipt,
  RefreshCw,
  Repeat,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import {
  apiDeleteFinanceInvoice,
  apiDeleteFinancePayment,
  apiFetchFinanceOverview,
  apiManageClientPortalLink,
  apiRecordFinancePayment,
  apiSaveFinanceReminderConfig,
  apiSendFinanceEmail,
  apiSendFinanceInvoiceToSpv,
  apiUpdateFinanceInvoiceMeta,
  apiUpsertFinanceInvoice,
  buildPublicClientPortalUrl,
  type ClientPortalLinkRecord,
  type EnrichedFinanceInvoice,
  type FinanceDocType,
  type FinanceEmailLogRecord,
  type FinanceOverviewPayload,
  type FinancePaymentMethod,
  type FinanceReminderConfig,
  type IntegrationStatusPayload,
  type ReceivableClientSummary,
  type RecurringTemplateRecord,
  type TmsWorkspacePayload,
} from '../data/tmsSyncClient';
import { downloadRoEFacturaXml } from '../utils/eFacturaXml';
import { CountryFlagBadge } from './CountryFlagBadge';
import { DynamicBrandLogo } from './DynamicBrandLogo';
import {
  FinanceEmitInvoiceView,
  type EmitInvoiceClientOption,
} from './FinanceEmitInvoiceView';
import { FinanceInvoiceDetailView } from './FinanceInvoiceDetailView';
import { FinancePnlReceivablesView } from './FinancePnlReceivablesView';
import {
  FinanceExternalAndAllView,
  type FinanceDriverExpenseItem,
} from './FinanceExternalAndAllView';
import { FinanceBankStatementsView } from './FinanceBankStatementsView';
import { FinanceSpvRadarAndClosingView } from './FinanceSpvRadarAndClosingView';
import {
  FinancePrintablePreviewModal,
  type PrintableInvoiceSheetData,
} from './FinancePrintableInvoiceSheet';

export interface FinanceInvoicePrintInput {
  docType: 'CMR' | 'INVOICE';
  referenceNo: string;
  clientName: string;
  clientVat?: string;
  clientCountry?: string;
  fromCity: string;
  toCity: string;
  cargoDesc: string;
  ldm: number;
  weightTons: number;
  tempRegime: string;
  tractorPlate: string;
  trailerPlate: string;
  driverName: string;
  revenueEur: number;
  issueDate?: string;
  dueDate?: string;
}

export interface FinanceClientRef {
  id: string;
  name: string;
  countryCode: string;
  vatCode: string;
  regCom?: string;
  email?: string;
  phone?: string;
  address?: string;
  paymentTermDays?: number;
}

export interface FinanceTrailerRef {
  id: string;
  tractorId: string;
  occupiedLdm: number;
  currentWeightTons: number;
  zone1Temp: number;
  zone2Temp: number;
  driver1: { name: string };
}

interface FinanceAllInOnePanelProps {
  authToken: string;
  tenantId: string;
  userRole: 'ADMIN' | 'DISPECER' | 'FINANCIAR' | 'SOFER';
  trailers: FinanceTrailerRef[];
  clientsList: FinanceClientRef[];
  driverExpenses?: FinanceDriverExpenseItem[];
  driverExpensesSlot?: React.ReactNode;
  activeModuleTab?: ModuleTab;
  onModuleTabChange?: (tab: ModuleTab) => void;
  routeResetNonce?: number;
  onSidebarCountsChange?: (counts: Partial<Record<ModuleTab, number>>) => void;
  uitCodes: Record<string, string>;
  legalProfile?: IntegrationStatusPayload['legalProfile'];
  companyName?: string;
  companyVat?: string;
  companyCity?: string;
  externalVersionNonce?: number;
  onWorkspaceReplaced?: (ws: TmsWorkspacePayload) => void;
  onPrintTripDoc: (doc: FinanceInvoicePrintInput) => void;
  onOpenLegacyDetails?: (invoiceNo: string) => void;
  onExportExcel: (invoices: EnrichedFinanceInvoice[]) => void;
  onNotify: (msg: string) => void;
}

export type FinanceModuleTab =
  | 'all_invoices'
  | 'invoices'
  | 'external'
  | 'proformas'
  | 'receipts'
  | 'bank_statements'
  | 'bank_ledger'
  | 'bank_missing'
  | 'cash'
  | 'sepa'
  | 'spv_hub'
  | 'closing_watchdog'
  | 'pnl'
  | 'radar'
  | 'portals'
  | 'accountant_portal'
  | 'recurring'
  | 'reminders';

type ModuleTab = FinanceModuleTab;

export type FinanceSidebarCounts = Partial<Record<FinanceModuleTab, number>>;

export interface SmartInvoiceNavItem {
  id: FinanceModuleTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const SMART_INVOICE_NAV_CONFIG: {
  facturi: SmartInvoiceNavItem[];
  banca: SmartInvoiceNavItem[];
  standalone: SmartInvoiceNavItem[];
} = {
  facturi: [
    { id: 'all_invoices', label: 'Evidență Facturi', icon: Layers },
    { id: 'invoices', label: 'Facturi Emise', icon: Receipt },
    { id: 'proformas', label: 'Proforme & Avize', icon: FileText },
    { id: 'recurring', label: 'Recurente', icon: Repeat },
    { id: 'external', label: 'Facturi Externe', icon: FileCheck2 },
    { id: 'receipts', label: 'Bonuri & Deconturi', icon: Wallet },
  ],
  banca: [
    { id: 'bank_statements', label: 'Extrase de Cont', icon: Landmark },
    { id: 'bank_ledger', label: 'Evidență Bancă', icon: Building2 },
    { id: 'bank_missing', label: 'Documente Lipsă', icon: ShieldAlert },
    { id: 'cash', label: 'Casă & Chitanțe', icon: Wallet },
    { id: 'sepa', label: 'Lot Plăți & Scut IBAN', icon: ShieldCheck },
  ],
  standalone: [
    { id: 'spv_hub', label: 'SPV ANAF', icon: Send },
    { id: 'closing_watchdog', label: 'Închidere Lună & Dosar', icon: FileSpreadsheet },
    { id: 'pnl', label: 'P&L Live & Creanțe', icon: BarChart3 },
    { id: 'radar', label: 'Radar TVA & Cash-Flow', icon: TrendingUp },
    { id: 'portals', label: 'Portal Clienți', icon: Link2 },
    { id: 'accountant_portal', label: 'Portal Contabil', icon: Globe },
    { id: 'reminders', label: 'Evidență Emailuri', icon: Mail },
  ],
};

const MODULE_META: Record<ModuleTab, { title: string }> = {
  all_invoices: { title: 'Evidență Facturi' },
  invoices: { title: 'Facturi Emise' },
  external: { title: 'Facturi Externe' },
  proformas: { title: 'Proforme & Re-Facturi' },
  receipts: { title: 'Bonuri & Deconturi' },
  bank_statements: { title: 'Extrase Bancare & Solduri IBAN' },
  bank_ledger: { title: 'Evidență Bancă' },
  bank_missing: { title: 'Documente Lipsă Bancă' },
  cash: { title: 'Casă & Chitanțe' },
  sepa: { title: 'Lot Plăți SEPA & Scut IBAN' },
  spv_hub: { title: 'Hub SPV ANAF' },
  closing_watchdog: { title: 'Watchdog 5 Zile & Închidere Lună SAGA' },
  pnl: { title: 'P&L Live & Creanțe' },
  radar: { title: 'Radar TVA D300 & Cash-Flow' },
  portals: { title: 'Portal Clienți' },
  accountant_portal: { title: 'Portal Contabil & SAGA' },
  recurring: { title: 'Facturi Recurente' },
  reminders: { title: 'Email & Remindere Automate' },
};
type PeriodFilter = 'all' | 'today' | 'month' | 'prev_month' | 'year' | 'custom';
type StatusQuickFilter = 'ALL' | 'OPEN' | 'PAID' | 'OVERDUE' | 'DRAFT' | 'SENT';
type SpvFilter = 'all' | 'pending_ro' | 'validated' | 'exempt_eu';

type ViewRoute =
  | { kind: 'list' }
  | {
      kind: 'emit';
      initialDocType?: FinanceDocType;
      editingInvoice?: EnrichedFinanceInvoice | null;
      stornoSourceInvoice?: EnrichedFinanceInvoice | null;
    }
  | { kind: 'detail'; invoiceNo: string };

function formatDateRo(raw?: string): string {
  if (!raw) return '—';
  const m = String(raw).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : raw;
}

function formatMoney(val: number, curr: string): string {
  const safe = Number.isFinite(val) ? val : 0;
  return `${safe.toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${curr}`;
}

function buildEpcPayloadClient(opts: {
  iban: string;
  beneficiaryName: string;
  bic: string;
  currency: string;
  amount: number;
  remittance: string;
}) {
  const cleanIban = String(opts.iban || '')
    .replace(/\([^)]*\)/g, '')
    .replace(/[^A-Z0-9]/gi, '')
    .toUpperCase();
  if (cleanIban.length < 14 || opts.amount <= 0) return '';
  return [
    'BCD',
    '002',
    '1',
    'SCT',
    String(opts.bic || '').trim().toUpperCase().slice(0, 11),
    String(opts.beneficiaryName || 'BLUE TRANS SPEDITION SRL').trim().slice(0, 70),
    cleanIban,
    `${String(opts.currency || 'EUR').toUpperCase()}${Math.max(0, opts.amount).toFixed(2)}`,
    '',
    '',
    String(opts.remittance || '').slice(0, 140),
    '',
  ].join('\n');
}

export const FinanceAllInOnePanel: React.FC<FinanceAllInOnePanelProps> = ({
  authToken,
  tenantId,
  userRole,
  trailers,
  clientsList,
  driverExpenses = [],
  driverExpensesSlot,
  activeModuleTab,
  onModuleTabChange,
  routeResetNonce = 0,
  onSidebarCountsChange,
  legalProfile,
  companyName = 'BLUE TRANS SPEDITION SRL',
  companyVat = 'RO31894510',
  companyCity = 'ORADEA',
  externalVersionNonce = 0,
  onWorkspaceReplaced,
  onPrintTripDoc,
  onExportExcel,
  onNotify,
}) => {
  const [internalModuleTab, setInternalModuleTab] = useState<ModuleTab>('invoices');
  const moduleTab = activeModuleTab ?? internalModuleTab;
  const setModuleTab = useCallback(
    (next: ModuleTab) => {
      setInternalModuleTab(next);
      onModuleTabChange?.(next);
    },
    [onModuleTabChange]
  );
  const [viewRoute, setViewRoute] = useState<ViewRoute>({ kind: 'list' });
  useEffect(() => {
    if (routeResetNonce > 0) {
      setViewRoute({ kind: 'list' });
    }
  }, [routeResetNonce]);
  const [overview, setOverview] = useState<FinanceOverviewPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Smart Invoice Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusQuickFilter>('ALL');
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [spvFilter, setSpvFilter] = useState<SpvFilter>('all');
  const [pageSize, setPageSize] = useState<number>(25);
  const [page, setPage] = useState<number>(1);

  // Quick Preview Modal (PDF A4 sheet)
  const [pdfPreviewInvoice, setPdfPreviewInvoice] = useState<EnrichedFinanceInvoice | null>(null);

  // Payment Modal (Încasări + QR EPC)
  const [paymentModalInv, setPaymentModalInv] = useState<EnrichedFinanceInvoice | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<FinancePaymentMethod>('bank');
  const [payReference, setPayReference] = useState('');
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payNotes, setPayNotes] = useState('');
  const [payQrUrl, setPayQrUrl] = useState('');

  // Email Modal
  const [emailModal, setEmailModal] = useState<{
    kind: FinanceEmailLogRecord['kind'];
    invoiceNo?: string;
    clientId?: string;
    clientName: string;
    clientVat?: string;
    defaultTo: string;
    subject: string;
  } | null>(null);
  const [emailTo, setEmailTo] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailCustomMsg, setEmailCustomMsg] = useState('');
  const [emailAttachXml, setEmailAttachXml] = useState(true);

  // Statement PDF (Confirmare Sold / Somație)
  const [statementModal, setStatementModal] = useState<{
    mode: 'balance_confirm' | 'summons';
    clientRow: ReceivableClientSummary;
  } | null>(null);
  const [statementQrUrl, setStatementQrUrl] = useState<string>('');

  // Email HTML Log Preview Modal
  const [previewEmailLog, setPreviewEmailLog] = useState<FinanceEmailLogRecord | null>(null);

  // Confirm Delete Dialog (NO window.confirm)
  const [confirmDelete, setConfirmDelete] = useState<
    | { kind: 'invoice'; invoiceNo: string; label: string }
    | { kind: 'payment'; paymentId: string; label: string }
    | null
  >(null);

  // Reminder Config Draft
  const [remCfgDraft, setRemCfgDraft] = useState<FinanceReminderConfig>({
    enabled: false,
    remindBeforeDays: 2,
    overdueDaysCsv: '3,7,15,30',
    ccAccountant: false,
    accountantEmail: '',
    customFooter: '',
    ownerDigestEnabled: false,
    ownerDigestEmail: '',
  });

  const canManageMoney = userRole === 'ADMIN' || userRole === 'FINANCIAR';

  const loadOverview = useCallback(async () => {
    if (!authToken || !tenantId) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetchFinanceOverview(authToken, tenantId);
      if (res.ok && res.overview) {
        setOverview(res.overview);
        if (res.overview.reminderConfig) {
          setRemCfgDraft(res.overview.reminderConfig);
        }
      } else {
        setErrorMsg(res.error || 'Nu s-au putut încărca datele financiare.');
      }
    } catch {
      setErrorMsg('Eroare de conexiune cu modulul financiar.');
    } finally {
      setLoading(false);
    }
  }, [authToken, tenantId]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview, externalVersionNonce]);

  // EPC069-12 QR inside Payment Modal
  useEffect(() => {
    if (!paymentModalInv) {
      setPayQrUrl('');
      return;
    }
    const cleanIban = String(paymentModalInv.companyIban || legalProfile?.ibanEur || '').trim();
    const payload = buildEpcPayloadClient({
      iban: cleanIban,
      beneficiaryName: legalProfile?.companyName || companyName,
      bic: legalProfile?.swift || 'BTRLRO22',
      currency: paymentModalInv.currency === 'RON' ? 'EUR' : paymentModalInv.currency || 'EUR',
      amount: Number(payAmount) || paymentModalInv.remainingAmount || paymentModalInv.grossTotal,
      remittance: `Factura ${paymentModalInv.invoiceNo}`,
    });
    if (!payload) {
      setPayQrUrl('');
      return;
    }
    QRCode.toDataURL(payload, { errorCorrectionLevel: 'M', margin: 1, width: 160 })
      .then((url) => setPayQrUrl(url))
      .catch(() => setPayQrUrl(''));
  }, [paymentModalInv, payAmount, legalProfile, companyName]);

  // EPC069-12 QR inside Balance Confirmation / Summons Modal
  useEffect(() => {
    if (!statementModal) {
      setStatementQrUrl('');
      return;
    }
    const cleanIban = String(legalProfile?.ibanEur || '').trim();
    const payload = buildEpcPayloadClient({
      iban: cleanIban,
      beneficiaryName: legalProfile?.companyName || companyName,
      bic: legalProfile?.swift || 'BTRLRO22',
      currency: 'EUR',
      amount: statementModal.clientRow.totalOpenEur,
      remittance: `Sold restant ${statementModal.clientRow.clientName}`,
    });
    if (!payload) {
      setStatementQrUrl('');
      return;
    }
    QRCode.toDataURL(payload, { errorCorrectionLevel: 'M', margin: 1, width: 180 })
      .then((url) => setStatementQrUrl(url))
      .catch(() => setStatementQrUrl(''));
  }, [statementModal, legalProfile, companyName]);

  // Modal body lock + Escape closing
  useEffect(() => {
    const hasOpenModal = Boolean(
      paymentModalInv || emailModal || statementModal || previewEmailLog || confirmDelete
    );
    if (!hasOpenModal) return;
    document.body.classList.add('modal-scroll-locked');
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmDelete) setConfirmDelete(null);
        else if (previewEmailLog) setPreviewEmailLog(null);
        else if (statementModal) setStatementModal(null);
        else if (emailModal) setEmailModal(null);
        else if (paymentModalInv) setPaymentModalInv(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('modal-scroll-locked');
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [paymentModalInv, emailModal, statementModal, previewEmailLog, confirmDelete]);

  const emitClients: EmitInvoiceClientOption[] = useMemo(
    () =>
      clientsList.map((c) => ({
        id: c.id,
        name: c.name,
        countryCode: c.countryCode,
        vatCode: c.vatCode,
        regCom: c.regCom,
        email: c.email,
        phone: c.phone,
        address: c.address,
        paymentTermDays: c.paymentTermDays,
      })),
    [clientsList]
  );

  const enrichedInvoices = overview?.enrichedInvoices || [];
  const effectiveBnr = overview?.bnrRateEur || 5.05;

  // Subset by tab (`invoices` = Facturi + Storno, `proformas` = Proforme + Re-Facturi)
  const tabBaseInvoices = useMemo(() => {
    if (moduleTab === 'proformas') {
      return enrichedInvoices.filter((i) => i.docType === 'proforma' || i.docType === 'reinvoice');
    }
    return enrichedInvoices.filter((i) => i.docType !== 'proforma');
  }, [enrichedInvoices, moduleTab]);

  // Smart Invoice 5-card KPI metrics
  const smartKpis = useMemo(() => {
    const totalCount = tabBaseInvoices.length;
    const unpaidOrDraftCount = tabBaseInvoices.filter(
      (i) => i.isDraft || i.normalizedStatus === 'draft' || i.paymentState !== 'paid'
    ).length;
    const paidDocs = tabBaseInvoices.filter((i) => i.paymentState === 'paid' && !i.isDraft);
    const overdueDocs = tabBaseInvoices.filter((i) => i.isOverdue && i.paymentState !== 'paid' && !i.isDraft);

    const activeNonDraft = tabBaseInvoices.filter((i) => !i.isDraft && i.normalizedStatus !== 'draft');
    const totalEur = activeNonDraft
      .filter((i) => i.currency === 'EUR')
      .reduce((s, i) => s + Number(i.grossTotal || 0), 0);
    const unpaidEur = activeNonDraft
      .filter((i) => i.currency === 'EUR' && i.paymentState !== 'paid')
      .reduce((s, i) => s + Number(i.remainingAmount || 0), 0);

    const totalRonDocs = activeNonDraft
      .filter((i) => i.currency === 'RON')
      .reduce((s, i) => s + Number(i.grossTotal || 0), 0);
    const allRonEquiv = activeNonDraft.reduce(
      (s, i) => s + Number(i.grossTotalRon || i.grossTotal * (i.bnrRateUsed || effectiveBnr)),
      0
    );

    const collectedEurEquiv = paidDocs.reduce((s, i) => s + Number(i.grossTotalEur || 0), 0);
    const overdueEurEquiv = overdueDocs.reduce((s, i) => s + Number(i.remainingEur || 0), 0);

    return {
      totalCount,
      unpaidOrDraftCount,
      paidCount: paidDocs.length,
      collectedEurEquiv,
      overdueCount: overdueDocs.length,
      overdueEurEquiv,
      totalEur,
      unpaidEur,
      totalRonDocs,
      allRonEquiv,
    };
  }, [tabBaseInvoices, effectiveBnr]);

  // 5-day SPV Deadline Banner candidates
  const spvWatchdogDocs = useMemo(() => {
    const todayDate = new Date();
    return enrichedInvoices
      .filter((inv) => {
        if (inv.docType === 'proforma') return false;
        if (inv.isDraft || inv.normalizedStatus === 'draft') return false;
        if (!inv.isDomesticRo) return false;
        return inv.spvStatus !== 'validat';
      })
      .map((inv) => {
        const issued = new Date(inv.issueDate || '');
        const elapsed = Number.isNaN(issued.getTime())
          ? 0
          : Math.floor((todayDate.getTime() - issued.getTime()) / 86_400_000);
        const daysRemaining = 5 - elapsed;
        return { inv, daysRemaining };
      })
      .sort((a, b) => a.daysRemaining - b.daysRemaining);
  }, [enrichedInvoices]);

  // Period + Status + SPV + Search Filtering
  const filteredInvoices = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const curMonthPrefix = todayStr.slice(0, 7);
    const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevMonthPrefix = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
    const curYearPrefix = String(now.getFullYear());
    const q = search.trim().toLowerCase();

    return tabBaseInvoices.filter((inv) => {
      const issue = String(inv.issueDate || '').slice(0, 10);
      if (periodFilter === 'today' && issue !== todayStr) return false;
      if (periodFilter === 'month' && !issue.startsWith(curMonthPrefix)) return false;
      if (periodFilter === 'prev_month' && !issue.startsWith(prevMonthPrefix)) return false;
      if (periodFilter === 'year' && !issue.startsWith(curYearPrefix)) return false;
      if (periodFilter === 'custom') {
        if (customFrom && issue < customFrom) return false;
        if (customTo && issue > customTo) return false;
      }

      const invIsDraft = Boolean(inv.isDraft || inv.normalizedStatus === 'draft');
      if (statusFilter === 'DRAFT' && !invIsDraft) return false;
      if (statusFilter === 'SENT' && (invIsDraft || inv.paymentState === 'paid')) return false;
      if (statusFilter === 'OPEN' && (invIsDraft || inv.paymentState === 'paid')) return false;
      if (statusFilter === 'PAID' && (invIsDraft || inv.paymentState !== 'paid')) return false;
      if (statusFilter === 'OVERDUE' && (invIsDraft || !inv.isOverdue || inv.paymentState === 'paid')) {
        return false;
      }

      if (spvFilter === 'validated' && inv.spvStatus !== 'validat') return false;
      if (spvFilter === 'pending_ro' && (!inv.isDomesticRo || inv.spvStatus === 'validat')) return false;
      if (spvFilter === 'exempt_eu' && inv.isDomesticRo) return false;

      if (q) {
        const hay = `${inv.invoiceNo} ${inv.client} ${inv.clientVat || ''} ${inv.route || ''} ${inv.tripRef || ''} ${inv.uitCode || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tabBaseInvoices, periodFilter, customFrom, customTo, statusFilter, spvFilter, search]);

  useEffect(() => {
    setPage(1);
  }, [moduleTab, periodFilter, customFrom, customTo, statusFilter, spvFilter, search, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filteredInvoices.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedInvoices = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredInvoices.slice(start, start + pageSize);
  }, [filteredInvoices, safePage, pageSize]);

  // Footer totals for visible filtered rows
  const tableFooterTotals = useMemo(() => {
    return filteredInvoices.reduce(
      (acc, inv) => {
        const r = Number(inv.bnrRateUsed || effectiveBnr);
        const mult = inv.currency === 'RON' ? 1 : r;
        acc.grossRon += Number(inv.grossTotalRon || inv.grossTotal * mult);
        acc.remainingRon += Number(inv.remainingRon || inv.remainingAmount * mult);
        acc.eurTotal += inv.currency === 'EUR' ? Number(inv.grossTotal || 0) : 0;
        return acc;
      },
      { grossRon: 0, remainingRon: 0, eurTotal: 0 }
    );
  }, [filteredInvoices, effectiveBnr]);

  // Build PrintableInvoiceSheetData helper
  const buildSheetDataForInvoice = useCallback(
    (inv: EnrichedFinanceInvoice): PrintableInvoiceSheetData => {
      const lines =
        Array.isArray(inv.lines) && inv.lines.length > 0
          ? inv.lines
          : [
              {
                id: 'line-1',
                description: inv.route || `Servicii transport marfă (${inv.tripRef || inv.invoiceNo})`,
                unit: 'cursa',
                quantity: 1,
                unitPrice: Number(inv.revenueEur || 0),
                vatRate: Number(inv.vatPct ?? (inv.isReverseCharge ? 0 : 19)),
                total: Number(inv.grossTotal || inv.revenueEur || 0),
              },
            ];
      return {
        invoiceNo: inv.invoiceNo,
        series: inv.series,
        docType: inv.docType,
        issueDate: inv.issueDate,
        dueDate: inv.dueDate,
        currency: inv.currency || 'EUR',
        bnrRateUsed: inv.bnrRateUsed || effectiveBnr,
        supplierName: legalProfile?.companyName || companyName,
        supplierVat: legalProfile?.companyCif || companyVat,
        supplierRegCom: legalProfile?.regCom || 'J05/1245/2013',
        supplierAddress: legalProfile?.address || `${companyCity}, Jud. Bihor, România`,
        supplierCity: companyCity,
        supplierIban: inv.companyIban || legalProfile?.ibanEur || '',
        supplierBank: inv.companyBank || '',
        clientName: inv.client,
        clientVat: inv.clientVat,
        clientRegCom: inv.clientRegCom,
        clientCountry: inv.clientCountry,
        clientAddress: inv.clientAddress,
        clientCity: inv.clientCity,
        lines,
        subtotal: Number(inv.revenueEur || 0),
        vatAmount: Number(inv.vatAmount || 0),
        grossTotal: Number(inv.grossTotal || 0),
        isReverseCharge: Boolean(inv.isReverseCharge),
        notes: inv.notes,
        tripRef: inv.tripRef,
        uitCode: inv.uitCode,
      };
    },
    [effectiveBnr, legalProfile, companyName, companyVat, companyCity]
  );

  // Portal directory merging all clients + generated links
  const portalDirectory = useMemo(() => {
    const links = overview?.clientPortalLinks || [];
    const recs = overview?.receivablesByClient || [];
    const byKey = new Map<string, {
      clientId: string;
      clientName: string;
      clientVat: string;
      clientEmail: string;
      clientPhone: string;
      openEur: number;
      link: ClientPortalLinkRecord | null;
    }>();

    for (const c of clientsList) {
      const k = (c.vatCode || c.name || '').trim().toUpperCase();
      byKey.set(k, {
        clientId: c.id,
        clientName: c.name,
        clientVat: c.vatCode,
        clientEmail: c.email || '',
        clientPhone: c.phone || '',
        openEur: 0,
        link: null,
      });
    }
    for (const r of recs) {
      const k = (r.clientVat || r.clientName || '').trim().toUpperCase();
      const prev = byKey.get(k);
      byKey.set(k, {
        clientId: r.clientId || prev?.clientId || '',
        clientName: r.clientName || prev?.clientName || '',
        clientVat: r.clientVat || prev?.clientVat || '',
        clientEmail: r.clientEmail || prev?.clientEmail || '',
        clientPhone: r.clientPhone || prev?.clientPhone || '',
        openEur: r.totalOpenEur,
        link: prev?.link || null,
      });
    }
    for (const l of links) {
      const k = (l.clientVat || l.clientName || '').trim().toUpperCase();
      const prev = byKey.get(k);
      byKey.set(k, {
        clientId: l.clientId || prev?.clientId || '',
        clientName: l.clientName || prev?.clientName || '',
        clientVat: l.clientVat || prev?.clientVat || '',
        clientEmail: l.clientEmail || prev?.clientEmail || '',
        clientPhone: l.clientPhone || prev?.clientPhone || '',
        openEur: prev?.openEur || 0,
        link: l,
      });
    }
    return Array.from(byKey.values()).sort((a, b) => b.openEur - a.openEur || a.clientName.localeCompare(b.clientName));
  }, [overview, clientsList]);

  const sidebarCounts: FinanceSidebarCounts = useMemo(
    () => ({
      invoices: enrichedInvoices.filter((i) => i.docType !== 'proforma').length,
      proformas: enrichedInvoices.filter((i) => i.docType === 'proforma' || i.docType === 'reinvoice').length,
      recurring: overview?.recurringTemplates?.length || 0,
      external: overview?.externalInvoices?.length || 0,
      receipts: driverExpenses.length,
      bank_statements: overview?.bankStatements?.length || 0,
      bank_ledger: overview?.bankTransactions?.length || 0,
      bank_missing: overview?.missingBankDocs?.summary?.missingCount || 0,
      cash: overview?.cashRegisterEntries?.length || 0,
      spv_hub: overview?.spvMessages?.length || 0,
      portals: portalDirectory.filter((p) => p.link?.isEnabled).length,
      accountant_portal: overview?.accountantPortalLinks?.length || 0,
    }),
    [enrichedInvoices, overview, driverExpenses.length, portalDirectory]
  );

  useEffect(() => {
    onSidebarCountsChange?.(sidebarCounts);
  }, [sidebarCounts, onSidebarCountsChange]);

  // Actions
  const handleCopyText = (txt: string, keyId: string) => {
    navigator.clipboard?.writeText(txt);
    setCopiedKey(keyId);
    onNotify('Link copiat în clipboard!');
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handlePortalQuickShare = async (inv: EnrichedFinanceInvoice) => {
    setBusyAction(`portal-${inv.invoiceNo}`);
    try {
      const matchedClient = clientsList.find(
        (c) =>
          (inv.clientId && c.id === inv.clientId) ||
          (inv.clientVat && c.vatCode === inv.clientVat) ||
          c.name.toLowerCase() === inv.client.toLowerCase()
      );
      const res = await apiManageClientPortalLink(authToken, tenantId, {
        action: 'get-or-create',
        clientId: matchedClient?.id || inv.clientId,
        clientName: inv.client,
        clientVat: inv.clientVat,
        clientEmail: inv.clientEmail || matchedClient?.email,
        clientPhone: inv.clientPhone || matchedClient?.phone,
      });
      if (res.ok && res.overview) {
        setOverview(res.overview);
      }
      const url = res.portalUrl || (res.link?.token ? buildPublicClientPortalUrl(res.link.token) : '');
      if (url) {
        navigator.clipboard?.writeText(url);
        onNotify(`Link Portal Client copiat: ${url}`);
      } else {
        onNotify(res.error || 'Eroare generare portal client.');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleSendSpv = async (inv: EnrichedFinanceInvoice) => {
    setBusyAction(`spv-${inv.invoiceNo}`);
    try {
      const res = await apiSendFinanceInvoiceToSpv(authToken, tenantId, inv.invoiceNo);
      if (res.ok) {
        if (res.overview) setOverview(res.overview);
        if (res.workspace && onWorkspaceReplaced) onWorkspaceReplaced(res.workspace);
        onNotify(`Factura ${inv.invoiceNo} validată în ANAF SPV (#${res.spvIndex}).`);
      } else {
        onNotify(res.error || 'Eroare transmitere ANAF SPV.');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveUit = async (inv: EnrichedFinanceInvoice, uitCode: string) => {
    setBusyAction(`uit-${inv.invoiceNo}`);
    try {
      const res = await apiUpdateFinanceInvoiceMeta(authToken, tenantId, {
        invoiceNo: inv.invoiceNo,
        uitCode: uitCode.trim(),
      });
      if (res.ok) {
        if (res.overview) setOverview(res.overview);
        if (res.workspace && onWorkspaceReplaced) onWorkspaceReplaced(res.workspace);
        onNotify(`Cod UIT salvat pentru ${inv.invoiceNo}.`);
      } else {
        onNotify(res.error || 'Eroare salvare UIT.');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadXml = (inv: EnrichedFinanceInvoice) => {
    downloadRoEFacturaXml({
      invoiceNo: inv.invoiceNo,
      issueDateIso: inv.issueDate,
      dueDateIso: inv.dueDate,
      supplierName: legalProfile?.companyName || companyName,
      supplierVat: legalProfile?.companyCif || companyVat,
      supplierRegCom: legalProfile?.regCom || 'J05/1245/2013',
      supplierAddress: legalProfile?.address || `${companyCity}, Jud. Bihor, România`,
      supplierCity: companyCity,
      customerName: inv.client,
      customerVat: inv.clientVat,
      customerCountry: inv.clientCountry,
      route: inv.route,
      tripRef: inv.tripRef,
      trailerId: inv.trailerId,
      revenueEur: inv.revenueEur,
      groupageBonusEur: inv.groupageBonusEur,
      uitCode: inv.uitCode,
    });
    onNotify(`XML RO e-Factura (UBL 2.1) descărcat: ${inv.invoiceNo}`);
  };

  const handlePrintCmr = (inv: EnrichedFinanceInvoice) => {
    const parts = (inv.route || 'Oradea -> Rotterdam').split(/->|→|-/).map((s) => s.trim());
    onPrintTripDoc({
      docType: 'CMR',
      referenceNo: inv.tripRef || inv.invoiceNo,
      clientName: inv.client,
      clientVat: inv.clientVat,
      clientCountry: inv.clientCountry,
      fromCity: parts[0] || 'Oradea',
      toCity: parts[1] || 'Rotterdam',
      cargoDesc: `Transport marfă conform facturii ${inv.invoiceNo}`,
      ldm: 13.6,
      weightTons: 20,
      tempRegime: '+4°C / -18°C',
      tractorPlate: inv.autoPlate || 'BH 46 STS',
      trailerPlate: inv.trailerId || 'BH 67 STS',
      driverName: inv.delegat || 'Șofer titular',
      revenueEur: inv.revenueEur,
      issueDate: inv.issueDate,
      dueDate: inv.dueDate,
    });
  };

  const handleWhatsAppRow = (inv: EnrichedFinanceInvoice) => {
    const phone = String(inv.clientPhone || '').replace(/[^0-9]/g, '');
    const msg = encodeURIComponent(
      `Bună ziua! Vă transmitem factura ${inv.invoiceNo} (${formatMoney(inv.grossTotal, inv.currency)}, scadență ${formatDateRo(inv.dueDate)}) emisă de ${companyName}.`
    );
    window.open(phone ? `https://wa.me/${phone}?text=${msg}` : `https://wa.me/?text=${msg}`, '_blank', 'noopener,noreferrer');
  };

  const openPaymentModal = (inv: EnrichedFinanceInvoice) => {
    setPaymentModalInv(inv);
    setPayAmount(String(inv.remainingAmount > 0 ? inv.remainingAmount.toFixed(2) : inv.grossTotal.toFixed(2)));
    setPayMethod('bank');
    setPayReference('');
    setPayDate(new Date().toISOString().slice(0, 10));
    setPayNotes('');
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentModalInv) return;
    setBusyAction('record-pay');
    try {
      const amount = Number(String(payAmount).replace(',', '.'));
      const res = await apiRecordFinancePayment(authToken, tenantId, {
        invoiceNo: paymentModalInv.invoiceNo,
        amount,
        currency: paymentModalInv.currency === 'RON' ? 'RON' : 'EUR',
        method: payMethod,
        reference: payReference,
        paidAt: payDate,
        notes: payNotes,
      });
      if (res.ok && res.overview) {
        setOverview(res.overview);
        if (res.workspace && onWorkspaceReplaced) onWorkspaceReplaced(res.workspace);
        setPaymentModalInv(null);
        onNotify(`Încasare înregistrată pentru ${paymentModalInv.invoiceNo}!`);
      } else {
        onNotify(res.error || 'Eroare la salvarea încasării.');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleExecuteConfirmDelete = async () => {
    if (!confirmDelete) return;
    if (confirmDelete.kind === 'invoice') {
      setBusyAction(`del-${confirmDelete.invoiceNo}`);
      try {
        const res = await apiDeleteFinanceInvoice(authToken, tenantId, confirmDelete.invoiceNo);
        if (res.ok) {
          if (res.overview) setOverview(res.overview);
          if (res.workspace && onWorkspaceReplaced) onWorkspaceReplaced(res.workspace);
          if (viewRoute.kind === 'detail' && viewRoute.invoiceNo === confirmDelete.invoiceNo) {
            setViewRoute({ kind: 'list' });
          }
          onNotify(`Factura ${confirmDelete.invoiceNo} a fost ștearsă.`);
          setConfirmDelete(null);
        } else {
          onNotify(res.error || 'Factura nu a putut fi ștearsă.');
        }
      } finally {
        setBusyAction(null);
      }
    } else {
      setBusyAction(`delpay-${confirmDelete.paymentId}`);
      try {
        const res = await apiDeleteFinancePayment(authToken, tenantId, confirmDelete.paymentId);
        if (res.ok && res.overview) {
          setOverview(res.overview);
          if (res.workspace && onWorkspaceReplaced) onWorkspaceReplaced(res.workspace);
          onNotify('Încasarea a fost anulată.');
          setConfirmDelete(null);
        } else {
          onNotify(res.error || 'Nu s-a putut anula încasarea.');
        }
      } finally {
        setBusyAction(null);
      }
    }
  };

  const openEmailCompose = (opts: NonNullable<typeof emailModal>) => {
    setEmailModal(opts);
    setEmailTo(opts.defaultTo || '');
    setEmailSubject(opts.subject);
    setEmailCustomMsg('');
    setEmailAttachXml(opts.kind === 'invoice');
  };

  const handleSubmitEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailModal) return;
    setBusyAction('send-email');
    try {
      const res = await apiSendFinanceEmail(authToken, tenantId, {
        kind: emailModal.kind,
        invoiceNo: emailModal.invoiceNo,
        clientId: emailModal.clientId,
        clientName: emailModal.clientName,
        clientVat: emailModal.clientVat,
        toEmail: emailTo,
        subject: emailSubject,
        customMessage: emailCustomMsg,
        attachXml: emailAttachXml,
      });
      if (res.ok) {
        if (res.overview) setOverview(res.overview);
        setEmailModal(null);
        onNotify(`Email expediat către ${emailTo} (${res.entry?.deliveryMode || 'OK'}).`);
      } else {
        onNotify(res.error || 'Eroare la trimiterea emailului.');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handlePortalManage = async (
    payload: Parameters<typeof apiManageClientPortalLink>[2],
    copyAfter = false
  ) => {
    setBusyAction('portal');
    try {
      const res = await apiManageClientPortalLink(authToken, tenantId, payload);
      if (res.ok && res.overview) {
        setOverview(res.overview);
        if (copyAfter && res.portalUrl) {
          handleCopyText(res.portalUrl, res.link?.id || 'portal-url');
        } else {
          onNotify('Portal client actualizat.');
        }
      } else {
        onNotify(res.error || 'Eroare gestiune portal client.');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveReminderCfg = async (runNow = false) => {
    setBusyAction(runNow ? 'rem-run' : 'rem-save');
    try {
      const res = await apiSaveFinanceReminderConfig(authToken, tenantId, {
        ...remCfgDraft,
        runNow,
      });
      if (res.ok && res.overview) {
        setOverview(res.overview);
        onNotify(
          runNow
            ? 'Remindere automate verificate și expediate!'
            : 'Configurația de remindere automate a fost salvată!'
        );
      } else {
        onNotify(res.error || 'Eroare salvare configurare remindere.');
      }
    } finally {
      setBusyAction(null);
    }
  };

  // =========================================================================
  // SUB-VIEW 1: FULL-WORKSPACE EMIT / EDIT / STORNO VIEW (Smart Invoice EmitInvoice)
  // =========================================================================
  if (viewRoute.kind === 'emit') {
    return (
      <FinanceEmitInvoiceView
        authToken={authToken}
        tenantId={tenantId}
        clientsList={emitClients}
        trailers={trailers}
        legalProfile={legalProfile}
        companyName={companyName}
        companyVat={companyVat}
        companyCity={companyCity}
        bnrRateEur={effectiveBnr}
        initialDocType={viewRoute.initialDocType}
        editingInvoice={viewRoute.editingInvoice || null}
        stornoSourceInvoice={viewRoute.stornoSourceInvoice || null}
        defaultSeqPrefix={overview?.seq?.seriesPrefix || 'BTS-2026'}
        defaultNextNum={overview?.seq?.invoiceNextNum || 4422}
        onCancel={() => setViewRoute({ kind: 'list' })}
        onSaved={(res) => {
          if (res.overview) setOverview(res.overview);
          if (res.workspace && onWorkspaceReplaced) onWorkspaceReplaced(res.workspace);
          onNotify(res.message);
          if (res.invoice?.invoiceNo) {
            setViewRoute({ kind: 'detail', invoiceNo: res.invoice.invoiceNo });
          } else {
            setViewRoute({ kind: 'list' });
          }
        }}
        onNotify={onNotify}
      />
    );
  }

  // =========================================================================
  // SUB-VIEW 2: FULL-WORKSPACE INVOICE DETAIL VIEW (Smart Invoice EmittedInvoiceDetail)
  // =========================================================================
  if (viewRoute.kind === 'detail') {
    const activeInv = enrichedInvoices.find((x) => x.invoiceNo === viewRoute.invoiceNo);
    if (!activeInv) {
      return (
        <div className="apple-surface p-8 text-center space-y-3">
          <p className="text-sm text-white/70">Documentul {viewRoute.invoiceNo} nu a mai fost găsit.</p>
          <button
            type="button"
            onClick={() => setViewRoute({ kind: 'list' })}
            className="apple-btn-prominent px-4 h-9 text-xs font-semibold cursor-pointer"
          >
            Înapoi la Facturi Emise
          </button>
        </div>
      );
    }

    return (
      <>
        <FinanceInvoiceDetailView
          invoice={activeInv}
          payments={overview?.payments || []}
          emailLogs={overview?.emailLogs || []}
          legalProfile={legalProfile}
          companyName={companyName}
          companyVat={companyVat}
          companyCity={companyCity}
          bnrRateEur={effectiveBnr}
          canManage={canManageMoney}
          busyAction={busyAction}
          onBack={() => setViewRoute({ kind: 'list' })}
          onEdit={(inv) =>
            setViewRoute({ kind: 'emit', initialDocType: inv.docType, editingInvoice: inv })
          }
          onStorno={(inv) =>
            setViewRoute({ kind: 'emit', initialDocType: 'storno', stornoSourceInvoice: inv })
          }
          onSaveUit={handleSaveUit}
          onSendSpv={handleSendSpv}
          onOpenPaymentModal={openPaymentModal}
          onDeletePayment={(paymentId) =>
            setConfirmDelete({ kind: 'payment', paymentId, label: `încasarea #${paymentId}` })
          }
          onOpenEmailModal={(inv) =>
            openEmailCompose({
              kind: inv.docType === 'proforma' ? 'proforma' : 'invoice',
              invoiceNo: inv.invoiceNo,
              clientId: inv.clientId,
              clientName: inv.client,
              clientVat: inv.clientVat,
              defaultTo: inv.clientEmail || '',
              subject: `${inv.docType === 'proforma' ? 'Proformă' : 'Factură'} ${inv.invoiceNo} — ${companyName}`,
            })
          }
          onOpenPortalShare={(inv) => void handlePortalQuickShare(inv)}
          onDownloadXml={handleDownloadXml}
          onPrintCmr={handlePrintCmr}
          onNotify={onNotify}
        />
        {renderModals()}
      </>
    );
  }

  // Shared modals renderer so detail + list both work seamlessly
  function renderModals() {
    return (
      <>
        {/* Preview Print Modal from Row PDF icon */}
        {pdfPreviewInvoice && (
          <FinancePrintablePreviewModal
            open={true}
            data={buildSheetDataForInvoice(pdfPreviewInvoice)}
            badgeText={`${pdfPreviewInvoice.invoiceNo} · PDF A4`}
            onClose={() => setPdfPreviewInvoice(null)}
          />
        )}

        {/* Confirm Delete Modal (NO window.confirm) */}
        {confirmDelete &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              onClick={() => setConfirmDelete(null)}
              className="modal-backdrop-lock fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4"
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Confirmare ștergere"
                onClick={(e) => e.stopPropagation()}
                className="apple-surface max-w-sm w-full p-5 space-y-4 shadow-2xl"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-rose-400">
                      Acțiune Ireversibilă
                    </div>
                    <h3 className="text-base font-bold text-white mt-0.5">
                      Ștergi {confirmDelete.label}?
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(null)}
                    aria-label="Închide"
                    className="apple-btn-glass w-8 h-8 inline-flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-white/70">
                  Această operațiune va elimina permanent înregistrarea selectată. Facturile validate ANAF SPV nu pot fi șterse legal.
                </p>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(null)}
                    className="apple-btn-glass h-9 px-4 text-xs font-medium cursor-pointer"
                  >
                    Anulează
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleExecuteConfirmDelete()}
                    className="apple-btn-destructive-soft h-9 px-4 text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {busyAction ? 'Se șterge...' : 'Confirmă ștergerea'}
                  </button>
                </div>
              </div>
            </div>,
            document.body
          )}

        {/* MODAL: ÎNREGISTRARE ÎNCASARE & QR EPC */}
        {paymentModalInv &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              onClick={() => setPaymentModalInv(null)}
              className="modal-backdrop-lock fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4"
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label={`Încasare factură ${paymentModalInv.invoiceNo}`}
                onClick={(e) => e.stopPropagation()}
                className="apple-surface max-w-md w-full p-5 sm:p-6 space-y-4 max-h-[92dvh] overflow-y-auto overscroll-contain shadow-2xl"
              >
                <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                      Încasare &amp; Plată QR EPC069-12
                    </div>
                    <h3 className="text-lg font-bold text-white tabular-nums">
                      {paymentModalInv.invoiceNo}
                    </h3>
                    <div className="text-xs text-white/65">{paymentModalInv.client}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPaymentModalInv(null)}
                    aria-label="Închide fereastra"
                    className="apple-btn-glass w-8 h-8 inline-flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {payQrUrl && (
                  <div className="flex items-center gap-3 p-3 rounded-xl apple-subtle-band border border-white/10">
                    <img src={payQrUrl} alt={`QR Plată ${paymentModalInv.invoiceNo}`} className="w-16 h-16 rounded-lg bg-white p-1 shrink-0" />
                    <div className="text-xs min-w-0">
                      <div className="font-bold text-white">Scanează și Plătește (SEPA / EPC QR)</div>
                      <div className="text-[11px] text-white/60 mt-0.5 tabular-nums truncate">
                        IBAN: {paymentModalInv.companyIban || legalProfile?.ibanEur || '—'}
                      </div>
                    </div>
                  </div>
                )}

                <form onSubmit={(e) => void handleSubmitPayment(e)} className="space-y-3 text-xs">
                  <div className="p-3 rounded-xl apple-subtle-band border border-white/10 flex items-center justify-between tabular-nums">
                    <span className="text-white/65">Rest de încasat:</span>
                    <strong className="text-sm text-white">
                      {formatMoney(paymentModalInv.remainingAmount, paymentModalInv.currency)}
                    </strong>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-medium text-white/75 mb-1">
                        Sumă ({paymentModalInv.currency})
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        required
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                        className="w-full h-9 px-3 text-[16px] md:text-[13px] rounded-xl bg-black/25 border border-white/15 text-white font-bold tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-white/75 mb-1">Metodă plată</label>
                      <select
                        aria-label="Metodă plată"
                        value={payMethod}
                        onChange={(e) => setPayMethod(e.target.value as FinancePaymentMethod)}
                        className="w-full h-9 px-3 text-[16px] md:text-[13px] rounded-xl bg-black/25 border border-white/15 text-white font-semibold"
                      >
                        <option value="bank">Virament bancar (OP)</option>
                        <option value="cash">Numerar / Chitanță</option>
                        <option value="card">Card</option>
                        <option value="compensare">Compensare</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-medium text-white/75 mb-1">Data încasării</label>
                      <input
                        type="date"
                        value={payDate}
                        onChange={(e) => setPayDate(e.target.value)}
                        className="w-full h-9 px-3 text-[16px] md:text-[13px] rounded-xl bg-black/25 border border-white/15 text-white tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-white/75 mb-1">Referință OP</label>
                      <input
                        type="text"
                        value={payReference}
                        onChange={(e) => setPayReference(e.target.value)}
                        placeholder="OP 104 / CH-22"
                        className="w-full h-9 px-3 text-[16px] md:text-[13px] rounded-xl bg-black/25 border border-white/15 text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-medium text-white/75 mb-1">Observații (opțional)</label>
                    <input
                      type="text"
                      value={payNotes}
                      onChange={(e) => setPayNotes(e.target.value)}
                      className="w-full h-9 px-3 text-[16px] md:text-[13px] rounded-xl bg-black/25 border border-white/15 text-white"
                    />
                  </div>

                  <div className="pt-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentModalInv(null)}
                      className="apple-btn-glass h-9 px-4 text-xs font-medium cursor-pointer"
                    >
                      Anulează
                    </button>
                    <button
                      type="submit"
                      disabled={busyAction === 'record-pay'}
                      className="apple-btn-prominent h-9 px-5 text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {busyAction === 'record-pay' ? 'Se salvează...' : 'Înregistrează încasarea'}
                    </button>
                  </div>
                </form>
              </div>
            </div>,
            document.body
          )}

        {/* MODAL: TRIMITERE EMAIL FINANCIAR */}
        {emailModal &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              onClick={() => setEmailModal(null)}
              className="modal-backdrop-lock fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4"
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label={`Trimite email către ${emailModal.clientName}`}
                onClick={(e) => e.stopPropagation()}
                className="apple-surface max-w-lg w-full p-5 sm:p-6 space-y-4 max-h-[92dvh] overflow-y-auto overscroll-contain shadow-2xl"
              >
                <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#64D2FF]">
                      Expediere Email + Link Portal Client
                    </div>
                    <h3 className="text-lg font-bold text-white truncate">{emailModal.clientName}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEmailModal(null)}
                    aria-label="Închide fereastra"
                    className="apple-btn-glass w-8 h-8 inline-flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form onSubmit={(e) => void handleSubmitEmail(e)} className="space-y-3 text-xs">
                  <div>
                    <label className="block font-medium text-white/75 mb-1">Adresă Email Destinatar</label>
                    <input
                      type="email"
                      required
                      value={emailTo}
                      onChange={(e) => setEmailTo(e.target.value)}
                      placeholder="client@companie.eu"
                      className="w-full h-9 px-3 text-[16px] md:text-[13px] rounded-xl bg-black/25 border border-white/15 text-white font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-white/75 mb-1">Subiect</label>
                    <input
                      type="text"
                      required
                      value={emailSubject}
                      onChange={(e) => setEmailSubject(e.target.value)}
                      className="w-full h-9 px-3 text-[16px] md:text-[13px] rounded-xl bg-black/25 border border-white/15 text-white font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-white/75 mb-1">Mesaj personalizat (opțional)</label>
                    <textarea
                      rows={3}
                      value={emailCustomMsg}
                      onChange={(e) => setEmailCustomMsg(e.target.value)}
                      placeholder="Mesaj politicos către partener..."
                      className="w-full px-3 py-2 text-[16px] md:text-[13px] rounded-xl bg-black/25 border border-white/15 text-white"
                    />
                  </div>

                  {emailModal.invoiceNo && emailModal.kind === 'invoice' && (
                    <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={emailAttachXml}
                        onChange={(e) => setEmailAttachXml(e.target.checked)}
                        className="w-4 h-4 accent-[#007AFF]"
                      />
                      <span className="text-white/80 font-medium">
                        Atașează fișierul e-Factura UBL 2.1 (.xml)
                      </span>
                    </label>
                  )}

                  <div className="pt-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEmailModal(null)}
                      className="apple-btn-glass h-9 px-4 text-xs font-medium cursor-pointer"
                    >
                      Anulează
                    </button>
                    <button
                      type="submit"
                      disabled={busyAction === 'send-email'}
                      className="apple-btn-prominent h-9 px-5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{busyAction === 'send-email' ? 'Se trimite...' : 'Trimite Email'}</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>,
            document.body
          )}

        {/* MODAL: CONFIRMARE SOLD / SOMAȚIE DE PLATĂ PDF A4 */}
        {statementModal &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              onClick={() => setStatementModal(null)}
              className="modal-backdrop-lock tps-trip-pdf-overlay fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label={statementModal.mode === 'summons' ? 'Somație de plată' : 'Confirmare de sold'}
                onClick={(e) => e.stopPropagation()}
                className="tps-trip-pdf-dialog bg-white text-slate-900 rounded-[22px] max-w-2xl w-full p-6 space-y-5 shadow-2xl max-h-[92dvh] overflow-y-auto overscroll-contain"
              >
                <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
                  <div className="space-y-1.5">
                    <DynamicBrandLogo
                      height={36}
                      variant="horizontal"
                      tone="print"
                      companyName={legalProfile?.companyName || companyName}
                      isWhiteLabel={Boolean(
                        (legalProfile?.companyName || companyName) &&
                          !/blue\s*trans/i.test(legalProfile?.companyName || companyName)
                      )}
                    />
                    <div>
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                          statementModal.mode === 'summons'
                            ? 'bg-rose-100 text-rose-800 border border-rose-300'
                            : 'bg-sky-100 text-sky-800 border border-sky-300'
                        }`}
                      >
                        {statementModal.mode === 'summons'
                          ? 'NOTIFICARE / SOMAȚIE COMERCIALĂ DE PLATĂ'
                          : 'EXTRAS & CONFIRMARE DE SOLD CLIENT'}
                      </span>
                      <h3 className="text-lg font-black text-slate-900 mt-1">
                        {statementModal.clientRow.clientName}
                      </h3>
                    </div>
                    <div className="text-xs text-slate-600">
                      {statementModal.clientRow.clientVat && `CUI/VAT: ${statementModal.clientRow.clientVat} · `}
                      Data situației: <strong>{overview?.today || new Date().toISOString().slice(0, 10)}</strong>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 print:hidden">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="px-3.5 py-1.5 rounded-full bg-[#007AFF] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Printează PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatementModal(null)}
                      aria-label="Închide fereastra"
                      className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="text-xs leading-relaxed text-slate-700">
                  {statementModal.mode === 'summons'
                    ? `Stimate partener, conform evidențelor contabile ale ${legalProfile?.companyName || companyName}, până la data curentă figurează neachitate facturile detaliate mai jos. Vă rugăm să dispuneți achitarea integrală a soldului restant.`
                    : `Stimate partener, vă transmitem extrasul de confirmare sold la zi pentru serviciile de transport prestate de ${legalProfile?.companyName || companyName}.`}
                </div>

                <div className="rounded-xl border border-slate-300 overflow-hidden">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 uppercase text-[10px] border-b border-slate-300">
                        <th className="py-2 px-3">Factură</th>
                        <th className="py-2 px-3">Emisă</th>
                        <th className="py-2 px-3">Scadență</th>
                        <th className="py-2 px-3 text-right">Întârziere</th>
                        <th className="py-2 px-3 text-right">Rest de plată</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {statementModal.clientRow.openInvoices.map((inv) => (
                        <tr key={inv.invoiceNo}>
                          <td className="py-2.5 px-3 font-bold">{inv.invoiceNo}</td>
                          <td className="py-2.5 px-3">{formatDateRo(inv.issueDate)}</td>
                          <td className="py-2.5 px-3">{formatDateRo(inv.dueDate)}</td>
                          <td className={`py-2.5 px-3 text-right font-bold ${inv.isOverdue ? 'text-rose-700' : 'text-slate-600'}`}>
                            {inv.isOverdue ? `+${Math.abs(inv.daysDelta)} zile` : 'În termen'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-black">
                            {inv.remainingAmount.toFixed(2)} {inv.currency}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-300">
                  <div className="space-y-1 text-xs">
                    <div className="font-bold text-slate-900">
                      Date plată {legalProfile?.companyName || companyName} ({legalProfile?.companyCif || companyVat})
                    </div>
                    <div className="text-slate-700 tabular-nums">
                      IBAN: <strong>{legalProfile?.ibanEur || '—'}</strong>
                    </div>
                    <div className="text-base font-black text-slate-900 tabular-nums">
                      TOTAL SOLD DESCHIS: {statementModal.clientRow.totalOpenEur.toFixed(2)} EUR ({statementModal.clientRow.totalOpenRon.toFixed(2)} RON BNR)
                    </div>
                  </div>
                  {statementQrUrl && (
                    <div className="flex flex-col items-center gap-1 p-2 rounded-xl border border-slate-200 bg-slate-50">
                      <img src={statementQrUrl} alt="Cod QR transfer bancar EPC" className="w-24 h-24" />
                      <span className="text-[10px] font-bold text-slate-600 inline-flex items-center gap-1">
                        <QrCode className="w-3 h-3" /> Plată QR Bancar
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>,
            document.body
          )}

        {/* MODAL: PREVIZUALIZARE EMAIL DIN JURNAL (SANDBOXED IFRAME) */}
        {previewEmailLog &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              onClick={() => setPreviewEmailLog(null)}
              className="modal-backdrop-lock fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4"
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label={`Previzualizare email ${previewEmailLog.subject}`}
                onClick={(e) => e.stopPropagation()}
                className="apple-surface max-w-2xl w-full p-5 space-y-3 max-h-[92dvh] overflow-y-auto overscroll-contain shadow-2xl"
              >
                <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase text-[#64D2FF]">
                      Către: {previewEmailLog.recipientEmail}
                    </div>
                    <h3 className="text-base font-bold text-white truncate">{previewEmailLog.subject}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewEmailLog(null)}
                    aria-label="Închide fereastra"
                    className="apple-btn-glass w-8 h-8 inline-flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <iframe
                  title={`Conținut email ${previewEmailLog.id}`}
                  sandbox=""
                  srcDoc={previewEmailLog.htmlPreview || ''}
                  className="w-full h-[460px] rounded-2xl bg-white border border-white/15"
                />
              </div>
            </div>,
            document.body
          )}
      </>
    );
  }

  const currentMeta = MODULE_META[moduleTab] || MODULE_META.invoices;

  const handleEmitFromRecurring = async (tpl: RecurringTemplateRecord) => {
    const today = new Date().toISOString().slice(0, 10);
    const due = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
    const vatAmt = Number(((tpl.amount * (tpl.vatRate || 0)) / 100).toFixed(2));
    const res = await apiUpsertFinanceInvoice(authToken, tenantId, {
      docType: 'invoice',
      client: tpl.clientName,
      clientVat: tpl.clientVat,
      clientEmail: tpl.clientEmail,
      route: tpl.description,
      issueDate: today,
      dueDate: due,
      currency: tpl.currency === 'RON' ? 'RON' : 'EUR',
      revenueEur: tpl.amount,
      vatPct: tpl.vatRate,
      vatAmount: vatAmt,
      grossTotal: Number((tpl.amount + vatAmt).toFixed(2)),
      lines: [
        {
          id: `rec-${Date.now()}`,
          description: tpl.description,
          unit: 'serv',
          quantity: 1,
          unitPrice: tpl.amount,
          vatRate: tpl.vatRate,
          total: Number((tpl.amount + vatAmt).toFixed(2)),
        },
      ],
    });
    if (res.ok) {
      if (res.overview) setOverview(res.overview);
      if (res.workspace && onWorkspaceReplaced) onWorkspaceReplaced(res.workspace);
      onNotify(`Factură emisă din șablonul recurent pentru ${tpl.clientName}.`);
      setModuleTab('invoices');
      if (res.invoice?.invoiceNo) {
        setViewRoute({ kind: 'detail', invoiceNo: res.invoice.invoiceNo });
      }
    } else {
      onNotify(res.error || 'Eroare emitere factură recurentă.');
    }
  };

  // =========================================================================
  // MAIN WORKSPACE (Full width inside Blue Trans layout; tree lives in main sidebar)
  // =========================================================================
  return (
    <div className="w-full space-y-4">
      {/* Compact Mobile / Tablet Section Switcher (< lg when main desktop sidebar is hidden) */}
      <div className="lg:hidden apple-surface p-2 flex items-center gap-2">
        <select
          aria-label="Secțiune Smart Invoice"
          value={moduleTab}
          onChange={(e) => setModuleTab(e.target.value as ModuleTab)}
          className="apple-pill-control flex-1 h-10 px-3.5 rounded-full text-[16px] font-semibold text-white"
        >
          <optgroup label="Facturi">
            {SMART_INVOICE_NAV_CONFIG.facturi.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
                {sidebarCounts[s.id] !== undefined ? ` (${sidebarCounts[s.id]})` : ''}
              </option>
            ))}
          </optgroup>
          <optgroup label="Bancă & Extrase">
            {SMART_INVOICE_NAV_CONFIG.banca.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
                {sidebarCounts[s.id] !== undefined ? ` (${sidebarCounts[s.id]})` : ''}
              </option>
            ))}
          </optgroup>
          <optgroup label="SPV, Analize & Portaluri">
            {SMART_INVOICE_NAV_CONFIG.standalone.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
                {sidebarCounts[s.id] !== undefined ? ` (${sidebarCounts[s.id]})` : ''}
              </option>
            ))}
          </optgroup>
        </select>
      </div>

      {/* MAIN CANVAS COLUMN */}
      <div className="w-full min-w-0 space-y-4">

        {(moduleTab === 'invoices' || moduleTab === 'proformas') && (
          <div className="flex items-center justify-between gap-3 flex-wrap px-0.5">
            <h1 className="text-[22px] sm:text-[26px] font-bold tracking-[-0.026em] text-white leading-tight">
              {currentMeta.title}
            </h1>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void loadOverview()}
                disabled={loading}
                className="apple-btn-glass w-9 h-9 rounded-full inline-flex items-center justify-center cursor-pointer disabled:opacity-50"
                title="Reîmprospătează"
                aria-label="Reîmprospătează datele financiare"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => onExportExcel(filteredInvoices)}
                className="apple-btn-glass w-9 h-9 rounded-full inline-flex items-center justify-center cursor-pointer"
                title="Export Excel"
                aria-label="Export Excel"
              >
                <Download className="w-4 h-4" />
              </button>
              {canManageMoney && (
                <button
                  type="button"
                  onClick={() =>
                    setViewRoute({
                      kind: 'emit',
                      initialDocType: moduleTab === 'proformas' ? 'proforma' : 'invoice',
                    })
                  }
                  className="apple-btn-prominent h-9 px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{moduleTab === 'proformas' ? 'Proformă Nouă' : 'Factură Nouă'}</span>
                </button>
              )}
            </div>
          </div>
        )}

      {errorMsg && (
        <div className="apple-surface p-3.5 border border-rose-500/30 text-xs text-rose-300 flex items-center justify-between">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => void loadOverview()}
            className="apple-btn-glass h-7 px-3 text-[11px] cursor-pointer"
          >
            Reîncearcă
          </button>
        </div>
      )}

      {/* =====================================================================
          TAB 1 & TAB 3: FACTURI EMISE / PROFORME (Smart Invoice EmittedInvoices 1:1)
      ====================================================================== */}
      {(moduleTab === 'invoices' || moduleTab === 'proformas') && (
        <div className="space-y-3.5">
          {/* 5-Card Clickable KPI Strip (Smart Invoice EmittedInvoices) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className={`apple-surface p-3.5 text-left cursor-pointer transition-all ${
                statusFilter === 'ALL' ? 'ring-1 ring-[#007AFF]' : ''
              }`}
            >
              <div className="text-[11px] font-medium text-white/55">Total documente</div>
              <div className="text-xl font-bold text-white tabular-nums mt-0.5">{smartKpis.totalCount}</div>
              <div className="text-[11px] text-white/50 tabular-nums mt-0.5">
                {smartKpis.unpaidOrDraftCount} deschise / ciorne
              </div>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter((s) => (s === 'PAID' ? 'ALL' : 'PAID'))}
              className={`apple-surface p-3.5 text-left cursor-pointer transition-all ${
                statusFilter === 'PAID' ? 'ring-1 ring-emerald-400' : ''
              }`}
            >
              <div className="text-[11px] font-medium text-white/55">Încasate</div>
              <div className="text-xl font-bold text-emerald-300 tabular-nums mt-0.5">{smartKpis.paidCount}</div>
              <div className="text-[11px] text-emerald-300/80 tabular-nums mt-0.5">
                +{smartKpis.collectedEurEquiv.toLocaleString('ro-RO', { maximumFractionDigits: 0 })} EUR echiv.
              </div>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter((s) => (s === 'OVERDUE' ? 'ALL' : 'OVERDUE'))}
              className={`apple-surface p-3.5 text-left cursor-pointer transition-all ${
                statusFilter === 'OVERDUE' ? 'ring-1 ring-rose-400' : ''
              }`}
            >
              <div className="text-[11px] font-medium text-white/55">Restanțe</div>
              <div
                className={`text-xl font-bold tabular-nums mt-0.5 ${
                  smartKpis.overdueCount > 0 ? 'text-rose-400' : 'text-white'
                }`}
              >
                {smartKpis.overdueCount}
              </div>
              <div className="text-[11px] text-rose-300/80 tabular-nums mt-0.5">
                {smartKpis.overdueEurEquiv.toLocaleString('ro-RO', { maximumFractionDigits: 0 })} EUR scadent
              </div>
            </button>

            <div className="apple-surface p-3.5">
              <div className="text-[11px] font-medium text-white/55">Total EUR</div>
              <div className="text-xl font-bold text-[#64D2FF] tabular-nums mt-0.5">
                {smartKpis.totalEur.toLocaleString('ro-RO', { maximumFractionDigits: 0 })} €
              </div>
              <div className="text-[11px] text-white/50 tabular-nums mt-0.5">
                Neîncasat: {smartKpis.unpaidEur.toLocaleString('ro-RO', { maximumFractionDigits: 0 })} €
              </div>
            </div>

            <div className="apple-surface p-3.5 col-span-2 sm:col-span-1">
              <div className="text-[11px] font-medium text-white/55">Total RON (BNR)</div>
              <div className="text-xl font-bold text-white tabular-nums mt-0.5">
                {smartKpis.allRonEquiv.toLocaleString('ro-RO', { maximumFractionDigits: 0 })} Lei
              </div>
              <div className="text-[11px] text-white/50 tabular-nums mt-0.5">
                Din facturi RON: {smartKpis.totalRonDocs.toLocaleString('ro-RO', { maximumFractionDigits: 0 })} Lei
              </div>
            </div>
          </div>

          {/* 5-Day SPV Deadline Banner (OUG 120/2021) */}
          {moduleTab === 'invoices' && spvWatchdogDocs.length > 0 && (
            <div className="apple-surface p-3.5 border border-amber-500/30 bg-amber-500/[0.06] flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-full bg-amber-500/15 border border-amber-400/30 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                </span>
                <div className="min-w-0 text-xs">
                  <div className="font-bold text-white">
                    Termen legal RO e-Factura (5 zile · OUG 120/2021):{' '}
                    <span className="text-amber-300">{spvWatchdogDocs.length} facturi RO netrimise în SPV</span>
                  </div>
                  <div className="text-[11px] text-white/60 truncate">
                    {spvWatchdogDocs.slice(0, 3).map((w) => (
                      <button
                        key={w.inv.invoiceNo}
                        type="button"
                        onClick={() => setViewRoute({ kind: 'detail', invoiceNo: w.inv.invoiceNo })}
                        className="mr-2 underline hover:text-white cursor-pointer tabular-nums"
                      >
                        {w.inv.invoiceNo} (
                        {w.daysRemaining >= 0 ? `${w.daysRemaining}z rămase` : `depășit ${Math.abs(w.daysRemaining)}z`})
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="button"
                data-filtered={spvFilter === 'pending_ro' ? 'true' : 'false'}
                onClick={() => setSpvFilter((f) => (f === 'pending_ro' ? 'all' : 'pending_ro'))}
                className="apple-pill-control h-8 px-3 text-[11.5px] font-semibold cursor-pointer shrink-0"
              >
                {spvFilter === 'pending_ro' ? 'Arată toate SPV' : 'Filtrează netrimise SPV'}
              </button>
            </div>
          )}

          {/* Single-Row Smart Invoice Toolbar (Period + Quick Chips + SPV Dropdown + Search) */}
          <div className="apple-surface p-2.5 sm:p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              {/* Period Segmented Control */}
              <div className="apple-segmented overflow-x-auto max-w-full">
                {(
                  [
                    { id: 'all', label: 'Toate' },
                    { id: 'today', label: 'Azi' },
                    { id: 'month', label: 'Lună' },
                    { id: 'prev_month', label: 'Luna trec.' },
                    { id: 'year', label: 'An' },
                    { id: 'custom', label: 'Interval' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    data-active={periodFilter === p.id ? 'true' : 'false'}
                    onClick={() => setPeriodFilter(p.id)}
                    className="apple-segmented-item px-2.5"
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {periodFilter === 'custom' && (
                <div className="flex items-center gap-1.5">
                  <input
                    type="date"
                    aria-label="De la data"
                    value={customFrom}
                    onChange={(e) => setCustomFrom(e.target.value)}
                    className="h-8 px-2 text-[16px] md:text-[12px] rounded-full bg-black/25 border border-white/15 text-white tabular-nums"
                  />
                  <input
                    type="date"
                    aria-label="Până la data"
                    value={customTo}
                    onChange={(e) => setCustomTo(e.target.value)}
                    className="h-8 px-2 text-[16px] md:text-[12px] rounded-full bg-black/25 border border-white/15 text-white tabular-nums"
                  />
                </div>
              )}

              {/* Quick Draft / Issued Chips */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-filtered={statusFilter === 'DRAFT' ? 'true' : 'false'}
                  onClick={() => setStatusFilter((s) => (s === 'DRAFT' ? 'ALL' : 'DRAFT'))}
                  className="apple-pill-control h-8 px-3 text-[11.5px] font-medium cursor-pointer"
                >
                  Ciornă
                </button>
                <button
                  type="button"
                  data-filtered={statusFilter === 'SENT' ? 'true' : 'false'}
                  onClick={() => setStatusFilter((s) => (s === 'SENT' ? 'ALL' : 'SENT'))}
                  className="apple-pill-control h-8 px-3 text-[11.5px] font-medium cursor-pointer"
                >
                  Emise
                </button>

                <select
                  aria-label="Filtru transmitere SPV"
                  value={spvFilter}
                  onChange={(e) => setSpvFilter(e.target.value as SpvFilter)}
                  className="apple-pill-control h-8 px-3 text-[16px] md:text-[11.5px] font-medium cursor-pointer focus:outline-none"
                >
                  <option value="all">SPV: Toate</option>
                  <option value="pending_ro">SPV: Netrimise RO</option>
                  <option value="validated">SPV: Validate ANAF</option>
                  <option value="exempt_eu">D390 / Exceptate</option>
                </select>
              </div>
            </div>

            {/* Pill Search */}
            <div className="relative flex-1 sm:flex-initial min-w-[210px] sm:w-64">
              <Search className="w-3.5 h-3.5 text-white/45 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Caută factură, client, CUI, UIT..."
                className="apple-pill-control w-full h-8 pl-8 pr-3 text-[16px] md:text-[12.5px] placeholder:text-white/45 focus:outline-none focus:border-[#007AFF]"
              />
            </div>
          </div>

          {/* DESKTOP SMART INVOICE TABLE (`hidden md:block`) */}
          <div className="apple-surface overflow-hidden hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-white/55 apple-subtle-band">
                    <th className="py-2.5 px-3 w-10">Nr.</th>
                    <th className="py-2.5 px-3">Factură &amp; Stare</th>
                    <th className="py-2.5 px-3">Client (CUI)</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Emitere &amp; Scadență</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Valoare</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Transmitere SPV</th>
                    <th className="py-2.5 px-3 text-right">Acțiuni</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {loading && enrichedInvoices.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-white/55">
                        Se încarcă documentele financiare...
                      </td>
                    </tr>
                  ) : paginatedInvoices.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-white/55">
                        Nicio factură găsită pentru filtrele selectate.
                      </td>
                    </tr>
                  ) : (
                    paginatedInvoices.map((inv, idx) => {
                      const rowNum = (safePage - 1) * pageSize + idx + 1;
                      const isSpvValidated = inv.spvStatus === 'validat';
                      const isDraft = Boolean(inv.isDraft || inv.normalizedStatus === 'draft');
                      const isPaid = inv.paymentState === 'paid';
                      const overdueDays = inv.isOverdue ? Math.max(0, -Number(inv.daysDelta || 0)) : 0;
                      const ronEq = Number(
                        inv.grossTotalRon || inv.grossTotal * (inv.bnrRateUsed || effectiveBnr)
                      );
                      const isBusy = busyAction === `spv-${inv.invoiceNo}` || busyAction === `portal-${inv.invoiceNo}`;

                      return (
                        <tr key={inv.invoiceNo} className="apple-row-hover transition-colors">
                          <td className="py-3 px-3 text-white/50">{rowNum}</td>

                          {/* Column 2: Factură & Stare */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="flex items-center gap-2 flex-wrap">
                              <button
                                type="button"
                                onClick={() => setViewRoute({ kind: 'detail', invoiceNo: inv.invoiceNo })}
                                className="font-bold text-[13px] text-[#64D2FF] hover:underline cursor-pointer"
                              >
                                {inv.invoiceNo}
                              </button>
                              {inv.docType === 'storno' && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[10px] font-semibold">
                                  Storno
                                </span>
                              )}
                              {inv.docType === 'proforma' && (
                                <span className="px-1.5 py-0.5 rounded bg-white/10 text-white/75 text-[10px] font-semibold">
                                  Proformă
                                </span>
                              )}
                            </div>
                            <div className="mt-1">
                              {isDraft ? (
                                <span className="inline-flex px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-400/25">
                                  Ciornă
                                </span>
                              ) : isPaid ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-400/25">
                                  <CheckCircle2 className="w-2.5 h-2.5" /> Încasată
                                </span>
                              ) : inv.isOverdue ? (
                                <span className="inline-flex px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-rose-500/15 text-rose-300 border border-rose-400/30">
                                  Restantă {overdueDays}z
                                </span>
                              ) : inv.paidAmount > 0 ? (
                                <span className="inline-flex px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-[#0A84FF]/15 text-[#64D2FF] border border-[#0A84FF]/30">
                                  Parțial ({inv.paymentPercent.toFixed(0)}%)
                                </span>
                              ) : (
                                <span className="inline-flex px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-[#0A84FF]/15 text-[#64D2FF] border border-[#0A84FF]/30">
                                  Emisă
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Column 3: Client (CUI) */}
                          <td className="py-3 px-3">
                            <button
                              type="button"
                              onClick={() => setViewRoute({ kind: 'detail', invoiceNo: inv.invoiceNo })}
                              className="text-left group cursor-pointer block w-full max-w-[230px]"
                            >
                              <div className="flex items-center gap-1.5">
                                {inv.clientCountry && <CountryFlagBadge code={inv.clientCountry} />}
                                <span className="font-semibold text-white group-hover:text-[#64D2FF] truncate">
                                  {inv.client}
                                </span>
                              </div>
                              <div className="text-[11px] text-white/55 truncate mt-0.5">
                                {inv.clientVat || 'Fără CUI'}
                                {!inv.isDomesticRo && (
                                  <span className="ml-1.5 px-1.5 py-0.2 rounded bg-white/10 text-white/70 text-[9.5px]">
                                    D390
                                  </span>
                                )}
                                {inv.tripRef && inv.tripRef !== 'DIRECT' ? ` · ${inv.tripRef}` : ''}
                              </div>
                            </button>
                          </td>

                          {/* Column 4: Emitere & Scadență */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="font-medium text-white">{formatDateRo(inv.issueDate)}</div>
                            <div
                              className={`text-[11px] mt-0.5 ${
                                inv.isOverdue && !isPaid ? 'text-rose-400 font-semibold' : 'text-white/55'
                              }`}
                            >
                              Scad: {formatDateRo(inv.dueDate)}
                            </div>
                          </td>

                          {/* Column 5: Valoare + RON BNR */}
                          <td className="py-3 px-3 text-right whitespace-nowrap">
                            <div className="font-bold text-[13px] text-white">
                              {formatMoney(inv.grossTotal, inv.currency)}
                            </div>
                            {inv.currency !== 'RON' && (
                              <div className="text-[10.5px] text-white/55 mt-0.5">
                                ≈ {ronEq.toLocaleString('ro-RO', { maximumFractionDigits: 2 })} RON
                              </div>
                            )}
                            {!isPaid && !isDraft && inv.remainingAmount > 0 && inv.paidAmount > 0 && (
                              <div className="text-[10.5px] text-amber-300 mt-0.5">
                                Rest: {formatMoney(inv.remainingAmount, inv.currency)}
                              </div>
                            )}
                          </td>

                          {/* Column 6: Transmitere SPV */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            {inv.docType === 'proforma' ? (
                              <span className="text-[11px] text-white/45">Nu se transmite</span>
                            ) : isSpvValidated ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-400/25">
                                <ShieldCheck className="w-3 h-3" /> SPV #{inv.spvIndex || 'OK'}
                              </span>
                            ) : !inv.isDomesticRo ? (
                              <span className="text-[11px] text-white/60">Exceptată UE/D390</span>
                            ) : isDraft ? (
                              <span className="text-[11px] text-white/50">Ciornă (neemisă)</span>
                            ) : (
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold border ${
                                  inv.spvWatchdogTriggered
                                    ? 'bg-rose-500/15 text-rose-300 border-rose-400/30'
                                    : 'bg-amber-500/15 text-amber-300 border-amber-400/25'
                                }`}
                              >
                                {inv.spvDeadlineDelta >= 0
                                  ? `RO: ${inv.spvDeadlineDelta}z SPV`
                                  : `RO: +${Math.abs(inv.spvDeadlineDelta)}z depășit`}
                              </span>
                            )}
                          </td>

                          {/* Column 7: Acțiuni (STRICT Circular Icon-Only Buttons) */}
                          <td className="py-3 px-3">
                            <div className="flex items-center justify-end gap-1">
                              {canManageMoney && !isPaid && !isDraft && (
                                <button
                                  type="button"
                                  onClick={() => openPaymentModal(inv)}
                                  className="apple-btn-glass w-7 h-7 inline-flex items-center justify-center cursor-pointer text-emerald-400"
                                  title="Înregistrează încasare / QR"
                                  aria-label={`Încasare ${inv.invoiceNo}`}
                                >
                                  <Banknote className="w-3.5 h-3.5" />
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => setPdfPreviewInvoice(inv)}
                                className="apple-btn-glass w-7 h-7 inline-flex items-center justify-center cursor-pointer"
                                title="PDF A4 / Tipărește"
                                aria-label={`PDF ${inv.invoiceNo}`}
                              >
                                <Printer className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => handleWhatsAppRow(inv)}
                                className="apple-btn-glass w-7 h-7 inline-flex items-center justify-center cursor-pointer text-emerald-400"
                                title="Trimite pe WhatsApp"
                                aria-label={`WhatsApp ${inv.invoiceNo}`}
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handlePortalQuickShare(inv)}
                                className="apple-btn-glass w-7 h-7 inline-flex items-center justify-center cursor-pointer text-[#64D2FF] disabled:opacity-50"
                                title="Copiază link Portal Client"
                                aria-label={`Portal ${inv.invoiceNo}`}
                              >
                                <Link2 className="w-3.5 h-3.5" />
                              </button>

                              {canManageMoney &&
                                inv.isDomesticRo &&
                                !isSpvValidated &&
                                !isDraft &&
                                inv.docType !== 'proforma' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleSendSpv(inv)}
                                    className="apple-btn-glass w-7 h-7 inline-flex items-center justify-center cursor-pointer text-[#007AFF] disabled:opacity-50"
                                    title="Trimite în ANAF SPV"
                                    aria-label={`Trimite SPV ${inv.invoiceNo}`}
                                  >
                                    <Send className="w-3.5 h-3.5" />
                                  </button>
                                )}

                              {canManageMoney && !isSpvValidated && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setViewRoute({ kind: 'emit', initialDocType: inv.docType, editingInvoice: inv })
                                  }
                                  className="apple-btn-glass w-7 h-7 inline-flex items-center justify-center cursor-pointer"
                                  title="Editează document"
                                  aria-label={`Editează ${inv.invoiceNo}`}
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {canManageMoney && !isDraft && inv.docType !== 'storno' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setViewRoute({ kind: 'emit', initialDocType: 'storno', stornoSourceInvoice: inv })
                                  }
                                  className="apple-btn-glass w-7 h-7 inline-flex items-center justify-center cursor-pointer text-amber-300"
                                  title="Stornează factura"
                                  aria-label={`Stornează ${inv.invoiceNo}`}
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {canManageMoney &&
                                (isSpvValidated ? (
                                  <span
                                    className="apple-btn-glass w-7 h-7 inline-flex items-center justify-center opacity-45 cursor-not-allowed"
                                    title="Validată SPV — nemodificabilă și neștearsă"
                                  >
                                    <Lock className="w-3 h-3" />
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmDelete({
                                        kind: 'invoice',
                                        invoiceNo: inv.invoiceNo,
                                        label: `documentul ${inv.invoiceNo}`,
                                      })
                                    }
                                    className="apple-btn-glass w-7 h-7 inline-flex items-center justify-center cursor-pointer text-rose-400"
                                    title="Șterge document"
                                    aria-label={`Șterge ${inv.invoiceNo}`}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                ))}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                {filteredInvoices.length > 0 && (
                  <tfoot>
                    <tr className="border-t border-white/15 apple-subtle-band font-bold text-xs">
                      <td colSpan={4} className="py-2.5 px-2 text-white/70">
                        Total selecție ({filteredInvoices.length} documente)
                      </td>
                      <td className="py-2.5 px-1.5 text-right text-white">
                        <div>{tableFooterTotals.grossRon.toLocaleString('ro-RO', { maximumFractionDigits: 2 })} RON</div>
                        {tableFooterTotals.remainingRon > 0 && (
                          <div className="text-[11px] font-medium text-amber-300">
                            Sold deschis: {tableFooterTotals.remainingRon.toLocaleString('ro-RO', { maximumFractionDigits: 2 })} RON
                          </div>
                        )}
                      </td>
                      <td colSpan={2} className="py-2.5 px-2 text-right text-white/55 font-medium whitespace-nowrap">
                        {tableFooterTotals.eurTotal > 0
                          ? `EUR pur: ${tableFooterTotals.eurTotal.toLocaleString('ro-RO', { maximumFractionDigits: 2 })} €`
                          : ''}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>

          {/* MOBILE iOS CARDS (<768px, `md:hidden`) */}
          <div className="space-y-2.5 md:hidden">
            {paginatedInvoices.length === 0 ? (
              <div className="apple-surface p-6 text-center text-xs text-white/55">
                Nicio factură găsită.
              </div>
            ) : (
              paginatedInvoices.map((inv) => {
                const isDraft = Boolean(inv.isDraft || inv.normalizedStatus === 'draft');
                const isPaid = inv.paymentState === 'paid';
                const isSpvValidated = inv.spvStatus === 'validat';
                const overdueDays = inv.isOverdue ? Math.max(0, -Number(inv.daysDelta || 0)) : 0;

                return (
                  <div key={inv.invoiceNo} className="apple-surface p-3.5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setViewRoute({ kind: 'detail', invoiceNo: inv.invoiceNo })}
                        className="text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-bold text-[#64D2FF] tabular-nums">{inv.invoiceNo}</span>
                          {isDraft ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-300">
                              Ciornă
                            </span>
                          ) : isPaid ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300">
                              Încasată
                            </span>
                          ) : inv.isOverdue ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/15 text-rose-300">
                              Restantă {overdueDays}z
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#0A84FF]/15 text-[#64D2FF]">
                              Emisă
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-semibold text-white truncate mt-1">{inv.client}</div>
                        <div className="text-[11px] text-white/55 tabular-nums">
                          {formatDateRo(inv.issueDate)} → {formatDateRo(inv.dueDate)}
                        </div>
                      </button>

                      <div className="text-right tabular-nums shrink-0">
                        <div className="text-sm font-bold text-white">{formatMoney(inv.grossTotal, inv.currency)}</div>
                        {inv.currency !== 'RON' && (
                          <div className="text-[10.5px] text-white/55">
                            ≈ {Number(inv.grossTotalRon || 0).toLocaleString('ro-RO', { maximumFractionDigits: 0 })} RON
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setViewRoute({ kind: 'detail', invoiceNo: inv.invoiceNo })}
                        className="apple-btn-glass h-8 px-3 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Detalii &amp; A4
                      </button>
                      <div className="flex items-center gap-1">
                        {canManageMoney && !isPaid && !isDraft && (
                          <button
                            type="button"
                            onClick={() => openPaymentModal(inv)}
                            className="apple-btn-glass w-8 h-8 inline-flex items-center justify-center text-emerald-400"
                            aria-label={`Încasare ${inv.invoiceNo}`}
                          >
                            <Banknote className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setPdfPreviewInvoice(inv)}
                          className="apple-btn-glass w-8 h-8 inline-flex items-center justify-center"
                          aria-label={`PDF ${inv.invoiceNo}`}
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                        {canManageMoney && !isSpvValidated && (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDelete({
                                kind: 'invoice',
                                invoiceNo: inv.invoiceNo,
                                label: `documentul ${inv.invoiceNo}`,
                              })
                            }
                            className="apple-btn-glass w-8 h-8 inline-flex items-center justify-center text-rose-400"
                            aria-label={`Șterge ${inv.invoiceNo}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Pagination Footer */}
          {filteredInvoices.length > 0 && (
            <div className="apple-surface px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-white/65 tabular-nums">
              <div className="flex items-center gap-2">
                <span>Rânduri / pagină:</span>
                <select
                  aria-label="Rânduri pe pagină"
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value) || 25)}
                  className="apple-pill-control h-7 px-2.5 text-[16px] md:text-[12px]"
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </select>
                <span>
                  {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filteredInvoices.length)} din{' '}
                  {filteredInvoices.length}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="apple-btn-glass h-7 px-3 text-xs cursor-pointer disabled:opacity-40"
                >
                  Înapoi
                </button>
                <span className="px-2">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="apple-btn-glass h-7 px-3 text-xs cursor-pointer disabled:opacity-40"
                >
                  Înainte
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {(moduleTab === 'all_invoices' || moduleTab === 'external' || moduleTab === 'receipts') && overview && (
        <FinanceExternalAndAllView
          mode={moduleTab}
          authToken={authToken}
          tenantId={tenantId}
          overview={overview}
          canManageMoney={canManageMoney}
          driverExpenses={driverExpenses}
          driverExpensesSlot={driverExpensesSlot}
          onOverviewUpdated={(ov, ws) => {
            setOverview(ov);
            if (ws && onWorkspaceReplaced) onWorkspaceReplaced(ws);
          }}
          onOpenEmittedDetail={(invoiceNo) => setViewRoute({ kind: 'detail', invoiceNo })}
          onDownloadEmittedXml={handleDownloadXml}
          onNotify={onNotify}
        />
      )}

      {(moduleTab === 'bank_statements' ||
        moduleTab === 'bank_ledger' ||
        moduleTab === 'bank_missing' ||
        moduleTab === 'cash' ||
        moduleTab === 'sepa') &&
        overview && (
          <FinanceBankStatementsView
            mode={
              moduleTab === 'bank_statements'
                ? 'statements'
                : moduleTab === 'bank_ledger'
                  ? 'ledger'
                  : moduleTab === 'bank_missing'
                    ? 'missing'
                    : moduleTab
            }
            authToken={authToken}
            tenantId={tenantId}
            overview={overview}
            canManageMoney={canManageMoney}
            companyProfile={{
              companyName: legalProfile?.companyName || companyName,
              companyCif: legalProfile?.companyCif || companyVat,
              companyIban: legalProfile?.ibanEur || '',
            }}
            onSwitchMode={(m) =>
              setModuleTab(
                m === 'statements'
                  ? 'bank_statements'
                  : m === 'ledger'
                    ? 'bank_ledger'
                    : m === 'missing'
                      ? 'bank_missing'
                      : m
              )
            }
            onOverviewUpdated={(ov, ws) => {
              setOverview(ov);
              if (ws && onWorkspaceReplaced) onWorkspaceReplaced(ws);
            }}
            onNotify={onNotify}
          />
        )}

      {(moduleTab === 'spv_hub' ||
        moduleTab === 'closing_watchdog' ||
        moduleTab === 'radar' ||
        moduleTab === 'accountant_portal' ||
        moduleTab === 'recurring') &&
        overview && (
          <FinanceSpvRadarAndClosingView
            mode={moduleTab}
            authToken={authToken}
            tenantId={tenantId}
            overview={overview}
            canManageMoney={canManageMoney}
            onOverviewUpdated={(ov, ws) => {
              setOverview(ov);
              if (ws && onWorkspaceReplaced) onWorkspaceReplaced(ws);
            }}
            onEmitFromRecurring={(tpl) => void handleEmitFromRecurring(tpl)}
            onNotify={onNotify}
          />
        )}

      {/* =====================================================================
          TAB 2: P&L LIVE & CREANȚE (Recharts + Recuperare Creanțe + Viteză Plată)
      ====================================================================== */}
      {moduleTab === 'pnl' && overview && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 px-0.5">
            <h1 className="text-[22px] sm:text-[26px] font-bold tracking-[-0.026em] text-white leading-tight">
              P&amp;L Live &amp; Creanțe
            </h1>
          </div>
          <FinancePnlReceivablesView
            overview={overview}
            canManageMoney={canManageMoney}
            onOpenEmail={openEmailCompose}
            onOpenStatementModal={(mode, clientRow) => setStatementModal({ mode, clientRow })}
            onDeletePayment={(paymentId) =>
              setConfirmDelete({ kind: 'payment', paymentId, label: `încasarea #${paymentId}` })
            }
            onOpenInvoiceDetail={(invoiceNo) => setViewRoute({ kind: 'detail', invoiceNo })}
          />
        </div>
      )}

      {/* =====================================================================
          TAB 4: LINKURI PERSONALIZATE PE CLIENT (/portal-client/:token)
      ====================================================================== */}
      {moduleTab === 'portals' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 px-0.5">
            <h1 className="text-[22px] sm:text-[26px] font-bold tracking-[-0.026em] text-white leading-tight">
              Portal Clienți
            </h1>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {portalDirectory.map((item) => {
              const portalUrl = item.link ? buildPublicClientPortalUrl(item.link.token) : '';
              const whatsappHref =
                item.clientPhone && portalUrl
                  ? `https://wa.me/${item.clientPhone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                      `Bună ziua, aici puteți consulta facturile și situația de plată pentru ${item.clientName}: ${portalUrl}`
                    )}`
                  : '';

              return (
                <div key={item.clientId || item.clientName} className="apple-surface p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-white truncate">{item.clientName}</div>
                        <div className="text-[11px] text-white/55 tabular-nums truncate">
                          {item.clientVat || 'Fără CUI'} {item.clientEmail ? `· ${item.clientEmail}` : ''}
                        </div>
                      </div>
                      {item.link ? (
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold border shrink-0 ${
                            item.link.isEnabled
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25'
                              : 'bg-white/10 text-white/55 border-white/15'
                          }`}
                        >
                          {item.link.isEnabled ? 'Activ' : 'Dezactivat'}
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-medium bg-white/10 text-white/55 shrink-0">
                          Fără link
                        </span>
                      )}
                    </div>

                    {item.link && (
                      <div className="rounded-xl apple-subtle-band px-3 py-2 border border-white/10 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-[#64D2FF] truncate font-medium">{portalUrl}</span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleCopyText(portalUrl, `copy-${item.link!.id}`)}
                            aria-label={`Copiază link portal ${item.clientName}`}
                            className="apple-btn-glass w-7 h-7 inline-flex items-center justify-center cursor-pointer"
                          >
                            {copiedKey === `copy-${item.link.id}` ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                          <a
                            href={portalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Deschide portal ${item.clientName}`}
                            className="apple-btn-glass w-7 h-7 inline-flex items-center justify-center"
                          >
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 text-[11px] text-white/55 tabular-nums">
                      <span>
                        Sold deschis: <strong className="text-white">{item.openEur.toFixed(0)} €</strong>
                      </span>
                      {item.link && (
                        <span>
                          Accesări: <strong className="text-white">{item.link.accessCount}</strong>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-1.5">
                    {!item.link ? (
                      <button
                        type="button"
                        onClick={() =>
                          void handlePortalManage(
                            {
                              action: 'get-or-create',
                              clientId: item.clientId,
                              clientName: item.clientName,
                              clientVat: item.clientVat,
                              clientEmail: item.clientEmail,
                              clientPhone: item.clientPhone,
                            },
                            true
                          )
                        }
                        className="apple-btn-prominent h-8 px-3.5 text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        <span>Generează &amp; Copiază Link</span>
                      </button>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              void handlePortalManage({
                                action: 'toggle-enabled',
                                linkId: item.link!.id,
                                isEnabled: !item.link!.isEnabled,
                              })
                            }
                            className="apple-btn-glass h-7 px-2.5 text-[11px] font-medium cursor-pointer"
                          >
                            {item.link.isEnabled ? 'Dezactivează' : 'Activează'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handlePortalManage({
                                action: 'toggle-xml',
                                linkId: item.link!.id,
                                allowXmlDownload: !item.link!.allowXmlDownload,
                              })
                            }
                            className="apple-btn-glass h-7 px-2.5 text-[11px] font-medium cursor-pointer"
                          >
                            XML: {item.link.allowXmlDownload ? 'Da' : 'Nu'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handlePortalManage({ action: 'regenerate-token', linkId: item.link!.id }, true)
                            }
                            aria-label={`Regenerează token ${item.clientName}`}
                            className="apple-btn-glass w-7 h-7 inline-flex items-center justify-center cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              openEmailCompose({
                                kind: 'portal_invite',
                                clientId: item.clientId,
                                clientName: item.clientName,
                                clientVat: item.clientVat,
                                defaultTo: item.clientEmail,
                                subject: `Acces Portal Facturi & Plăți — ${companyName}`,
                              })
                            }
                            className="apple-btn-glass h-7 px-2.5 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Mail className="w-3 h-3" />
                            <span>Email</span>
                          </button>
                          {whatsappHref && (
                            <a
                              href={whatsappHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="apple-btn-glass h-7 px-2.5 text-[11px] font-medium text-emerald-400 inline-flex items-center gap-1"
                            >
                              <Send className="w-3 h-3" />
                              <span>WA</span>
                            </a>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 5: EMAIL & REMINDERE AUTOMATE
      ====================================================================== */}
      {moduleTab === 'reminders' && (
        <div className="space-y-4">
          <div className="apple-surface p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <BellRing className="w-4 h-4 text-amber-400" />
                  <span>Remindere Automate Scadență &amp; Alerte Administrator</span>
                </h3>
              </div>
              <label className="apple-pill-control h-8 px-3 inline-flex items-center gap-2 cursor-pointer text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={remCfgDraft.enabled}
                  onChange={(e) => setRemCfgDraft((p) => ({ ...p, enabled: e.target.checked }))}
                  className="w-4 h-4 accent-[#007AFF]"
                />
                <span>Remindere {remCfgDraft.enabled ? 'ACTIVE' : 'Oprite'}</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block font-medium text-white/75 mb-1">Zile înainte de scadență</label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={remCfgDraft.remindBeforeDays}
                  onChange={(e) => setRemCfgDraft((p) => ({ ...p, remindBeforeDays: Number(e.target.value) || 0 }))}
                  className="w-full h-9 px-3 text-[16px] md:text-[13px] rounded-xl bg-black/25 border border-white/15 text-white tabular-nums"
                />
              </div>
              <div>
                <label className="block font-medium text-white/75 mb-1">Praguri restanță (zile CSV)</label>
                <input
                  type="text"
                  value={remCfgDraft.overdueDaysCsv}
                  onChange={(e) => setRemCfgDraft((p) => ({ ...p, overdueDaysCsv: e.target.value }))}
                  placeholder="3,7,15,30"
                  className="w-full h-9 px-3 text-[16px] md:text-[13px] rounded-xl bg-black/25 border border-white/15 text-white tabular-nums"
                />
              </div>
              <div>
                <label className="block font-medium text-white/75 mb-1">CC Contabil (opțional)</label>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    aria-label="Activează CC Contabil"
                    checked={remCfgDraft.ccAccountant}
                    onChange={(e) => setRemCfgDraft((p) => ({ ...p, ccAccountant: e.target.checked }))}
                    className="w-4 h-4 accent-[#007AFF] shrink-0"
                  />
                  <input
                    type="email"
                    value={remCfgDraft.accountantEmail}
                    onChange={(e) => setRemCfgDraft((p) => ({ ...p, accountantEmail: e.target.value }))}
                    placeholder="contabil@firma.ro"
                    className="flex-1 min-w-0 h-9 px-3 text-[16px] md:text-[13px] rounded-xl bg-black/25 border border-white/15 text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block font-medium text-white/75 mb-1">Digest zilnic restanțe Admin</label>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    aria-label="Activează digest restanțe"
                    checked={remCfgDraft.ownerDigestEnabled}
                    onChange={(e) => setRemCfgDraft((p) => ({ ...p, ownerDigestEnabled: e.target.checked }))}
                    className="w-4 h-4 accent-[#007AFF] shrink-0"
                  />
                  <input
                    type="email"
                    value={remCfgDraft.ownerDigestEmail}
                    onChange={(e) => setRemCfgDraft((p) => ({ ...p, ownerDigestEmail: e.target.value }))}
                    placeholder="director@bluetrans.ro"
                    className="flex-1 min-w-0 h-9 px-3 text-[16px] md:text-[13px] rounded-xl bg-black/25 border border-white/15 text-white"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-white/75 mb-1">
                Mesaj / Semnătură personalizată în remindere (opțional)
              </label>
              <input
                type="text"
                value={remCfgDraft.customFooter}
                onChange={(e) => setRemCfgDraft((p) => ({ ...p, customFooter: e.target.value }))}
                placeholder="Ex: Pentru orice neclaritate contactați departamentul financiar"
                className="w-full h-9 px-3 text-[16px] md:text-[13px] rounded-xl bg-black/25 border border-white/15 text-white"
              />
            </div>

            {canManageMoney && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="text-[11px] text-white/55 tabular-nums">
                  {remCfgDraft.lastCronRunAt
                    ? `Ultima rulare: ${remCfgDraft.lastCronRunAt.slice(0, 16).replace('T', ' ')}`
                    : 'Rulare automată cron la fiecare 30 min când este activă'}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleSaveReminderCfg(true)}
                    className="apple-btn-glass h-8 px-3.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Rulează remindere acum</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleSaveReminderCfg(false)}
                    className="apple-btn-prominent h-8 px-4 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Salvează reguli</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Email Audit Logs */}
          <div className="apple-surface p-4 space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-white/60">
              Jurnal Emailuri Financiare ({overview?.emailLogs?.length || 0})
            </div>
            {(overview?.emailLogs || []).length === 0 ? (
              <div className="py-6 text-center text-xs text-white/55">
                Nu există încă emailuri trimise din modulul financiar.
              </div>
            ) : (
              <div className="space-y-1.5">
                {(overview?.emailLogs || []).slice(0, 40).map((log) => (
                  <div
                    key={log.id}
                    className="apple-subtle-band rounded-xl px-3.5 py-2.5 border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                            log.status === 'trimis'
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25'
                              : log.status === 'eroare'
                                ? 'bg-rose-500/15 text-rose-300 border-rose-400/30'
                                : 'bg-[#0A84FF]/15 text-[#64D2FF] border-[#0A84FF]/30'
                          }`}
                        >
                          {log.status === 'trimis' ? 'Trimis Live' : log.status === 'eroare' ? 'Eroare' : 'Outbox Local'}
                        </span>
                        <span className="font-bold text-white truncate">{log.subject}</span>
                      </div>
                      <div className="text-[11px] text-white/60 tabular-nums truncate">
                        Către: <strong className="text-white/85">{log.recipientEmail}</strong> ·{' '}
                        {log.at.slice(0, 16).replace('T', ' ')} · {log.providerStatus}
                      </div>
                    </div>
                    {log.htmlPreview && (
                      <button
                        type="button"
                        onClick={() => setPreviewEmailLog(log)}
                        aria-label={`Previzualizează email ${log.subject}`}
                        className="apple-btn-glass w-8 h-8 inline-flex items-center justify-center cursor-pointer shrink-0"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {renderModals()}
      </div>
    </div>
  );
};

export default FinanceAllInOnePanel;

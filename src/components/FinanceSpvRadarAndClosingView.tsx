import React, { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  FileCode2,
  FileSpreadsheet,
  Globe,
  Loader2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  Send,
  ShieldCheck,
  TrendingUp,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  apiDeleteRecurringTemplate,
  apiExportSagaXml,
  apiManageAccountantPortal,
  apiParseExternalInvoice,
  apiSendFinanceInvoiceToSpv,
  apiUpsertExternalInvoice,
  apiUpsertRecurringTemplate,
  buildPublicAccountantPortalUrl,
  type FinanceOverviewPayload,
  type RecurringTemplateRecord,
  type TmsWorkspacePayload,
} from '../data/tmsSyncClient';
import { readFinanceDocumentForImport, triggerXmlDownload } from '../utils/financeFileParserClient';

export type SpvRadarClosingMode =
  | 'spv_hub'
  | 'closing_watchdog'
  | 'radar'
  | 'accountant_portal'
  | 'recurring';

interface FinanceSpvRadarAndClosingViewProps {
  mode: SpvRadarClosingMode;
  authToken: string;
  tenantId: string;
  overview: FinanceOverviewPayload;
  canManageMoney: boolean;
  onOverviewUpdated: (ov: FinanceOverviewPayload, ws?: TmsWorkspacePayload) => void;
  onEmitFromRecurring?: (tpl: RecurringTemplateRecord) => void;
  onNotify: (msg: string) => void;
}

function formatDateRo(raw?: string | null): string {
  if (!raw) return '—';
  const m = String(raw).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : raw;
}

export const FinanceSpvRadarAndClosingView: React.FC<FinanceSpvRadarAndClosingViewProps> = ({
  mode,
  authToken,
  tenantId,
  overview,
  canManageMoney,
  onOverviewUpdated,
  onEmitFromRecurring,
  onNotify,
}) => {
  const spvFileRef = useRef<HTMLInputElement | null>(null);
  const [busyAction, setBusyAction] = useState<string>('');
  const [errorBanner, setErrorBanner] = useState<string>('');
  const [selectedClosingMonth, setSelectedClosingMonth] = useState<string>(
    overview.monthEndClosing?.monthKey || overview.today?.slice(0, 7) || new Date().toISOString().slice(0, 7)
  );

  // Cashflow horizon UI toggle (30 / 60 days slice)
  const [horizonDays, setHorizonDays] = useState<30 | 60>(30);

  // Accountant portal creation modal
  const [showAcctModal, setShowAcctModal] = useState(false);
  const [acctLabel, setAcctLabel] = useState('Cabinet Contabilitate');
  const [acctEmail, setAcctEmail] = useState('');

  // Recurring template modal
  const [showRecModal, setShowRecModal] = useState(false);
  const [editingRec, setEditingRec] = useState<RecurringTemplateRecord | null>(null);
  const [recClientName, setRecClientName] = useState('');
  const [recClientVat, setRecClientVat] = useState('');
  const [recClientEmail, setRecClientEmail] = useState('');
  const [recDesc, setRecDesc] = useState('Servicii transport frigorific / grupaj UE');
  const [recAmount, setRecAmount] = useState('');
  const [recCurrency, setRecCurrency] = useState<'EUR' | 'RON'>('EUR');
  const [recVatRate, setRecVatRate] = useState('0');
  const [recFreq, setRecFreq] = useState<'monthly' | 'quarterly'>('monthly');
  const [recNextDate, setRecNextDate] = useState(new Date().toISOString().slice(0, 10));

  const radar = overview.vatAndCashFlowRadar;
  const closing = overview.monthEndClosing;
  const spvMessages = overview.spvMessages || [];
  const emittedInvoices = overview.enrichedInvoices || [];
  const expiringInvoices = overview.alerts?.spvExpiringInvoices || [];
  const accountantLinks = overview.accountantPortalLinks || [];
  const recurringTemplates = overview.recurringTemplates || [];

  const slicedTimeline = useMemo(() => {
    const list = radar?.timeline || [];
    if (horizonDays === 30) return list.slice(0, 31);
    return list;
  }, [radar?.timeline, horizonDays]);

  const spvPendingEmitted = useMemo(() => {
    return emittedInvoices.filter((inv) => {
      if (inv.docType === 'proforma') return false;
      return !inv.spvStatus || inv.spvStatus === 'netrimis';
    });
  }, [emittedInvoices]);

  async function handleSendSpv(invoiceNo: string) {
    setBusyAction(`spv-${invoiceNo}`);
    setErrorBanner('');
    try {
      const res = await apiSendFinanceInvoiceToSpv(authToken, tenantId, invoiceNo);
      if (res.ok && res.overview) {
        onOverviewUpdated(res.overview, res.workspace);
        onNotify(`Factura ${invoiceNo} transmisă către SPV ANAF (Index ${res.spvIndex || 'înregistrat'}).`);
      } else {
        setErrorBanner(res.error || 'Eroare transmitere SPV ANAF.');
      }
    } finally {
      setBusyAction('');
    }
  }

  async function handleImportReceivedSpvXml(file: File) {
    setBusyAction('import-spv-xml');
    setErrorBanner('');
    try {
      const doc = await readFinanceDocumentForImport(file);
      const parsedRes = await apiParseExternalInvoice(authToken, tenantId, {
        fileName: doc.fileName,
        rawContent: doc.rawContent,
        extractedText: doc.extractedText,
      });
      if (!parsedRes.ok || !parsedRes.extracted) {
        setErrorBanner(parsedRes.error || 'Nu s-a putut parsa XML-ul e-Factura primit din SPV.');
        return;
      }
      const p = parsedRes.extracted;
      const upsertRes = await apiUpsertExternalInvoice(authToken, tenantId, {
        supplierName: p.supplierName || 'Furnizor SPV ANAF',
        supplierCUI: p.supplierCUI || '',
        supplierIban: p.supplierIban || '',
        invoiceNumber: p.invoiceNumber || `SPV-${Date.now().toString().slice(-5)}`,
        issueDate: p.issueDate || new Date().toISOString().slice(0, 10),
        dueDate: p.dueDate || p.issueDate || new Date().toISOString().slice(0, 10),
        currency: p.currency || 'RON',
        netAmount: p.netAmount || 0,
        vatAmount: p.vatAmount || 0,
        total: p.total || 0,
        category: p.category || 'General',
        source: 'spv_xml',
        spvIndex: doc.fileName.replace(/\.\w+$/, ''),
        rawXml: doc.rawContent || undefined,
      });
      if (upsertRes.ok && upsertRes.overview) {
        onOverviewUpdated(upsertRes.overview, upsertRes.workspace);
        onNotify(`Factura primită din SPV (${upsertRes.externalInvoice?.invoiceNumber || ''}) a fost importată în Facturi Externe.`);
      } else {
        setErrorBanner(upsertRes.error || 'Eroare salvare factură SPV.');
      }
    } finally {
      setBusyAction('');
    }
  }

  async function handleExportSagaXml() {
    setBusyAction('saga-export');
    setErrorBanner('');
    try {
      const res = await apiExportSagaXml(authToken, tenantId, selectedClosingMonth);
      if (res.ok && res.xml) {
        triggerXmlDownload(res.xml, res.fileName || `SAGA_${selectedClosingMonth}.xml`);
        onNotify(`Export XML SAGA descărcat (${selectedClosingMonth}).`);
      } else {
        setErrorBanner(res.error || 'Eroare generare fișier XML SAGA.');
      }
    } finally {
      setBusyAction('');
    }
  }

  async function handleCreateAccountantPortal() {
    setBusyAction('create-acct');
    setErrorBanner('');
    try {
      const res = await apiManageAccountantPortal(authToken, tenantId, {
        action: 'create',
        label: acctLabel.trim() || 'Cabinet Contabilitate',
        email: acctEmail.trim(),
      });
      if (res.ok && res.overview) {
        onOverviewUpdated(res.overview);
        onNotify('Link Portal Contabil generat cu succes.');
        setShowAcctModal(false);
        setAcctEmail('');
      } else {
        setErrorBanner(res.error || 'Eroare generare link contabil.');
      }
    } finally {
      setBusyAction('');
    }
  }

  async function handleSaveRecurring() {
    const amt = Number(recAmount.replace(',', '.'));
    if (!recClientName.trim() || !Number.isFinite(amt) || amt <= 0) {
      setErrorBanner('Completați clientul și valoarea facturii recurente (> 0).');
      return;
    }
    setBusyAction('save-rec');
    setErrorBanner('');
    try {
      const res = await apiUpsertRecurringTemplate(authToken, tenantId, {
        id: editingRec?.id,
        clientName: recClientName.trim(),
        clientVat: recClientVat.trim(),
        clientEmail: recClientEmail.trim(),
        description: recDesc.trim(),
        amount: amt,
        currency: recCurrency,
        vatRate: Number(recVatRate) || 0,
        frequency: recFreq,
        nextRunDate: recNextDate,
        active: editingRec ? editingRec.active : true,
      });
      if (res.ok && res.overview) {
        onOverviewUpdated(res.overview);
        onNotify('Șablonul de facturare recurentă a fost salvat.');
        setShowRecModal(false);
        setEditingRec(null);
      } else {
        setErrorBanner(res.error || 'Eroare salvare recurență.');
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
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorBanner}</span>
          </div>
          <button type="button" onClick={() => setErrorBanner('')} className="p-1 rounded-lg hover:bg-white/10">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* MODE 1: HUB SPV ANAF & JURNAL E-FACTURA */}
      {mode === 'spv_hub' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap px-0.5">
            <h1 className="text-[22px] sm:text-[26px] font-bold tracking-[-0.026em] text-white leading-tight">
              SPV ANAF
            </h1>
            {canManageMoney && (
              <>
                <input
                  ref={spvFileRef}
                  type="file"
                  accept=".xml,.pdf"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleImportReceivedSpvXml(f);
                  }}
                />
                <button
                  type="button"
                  disabled={busyAction === 'import-spv-xml'}
                  onClick={() => spvFileRef.current?.click()}
                  className="apple-btn-prominent h-9 px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  {busyAction === 'import-spv-xml' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>Încarcă XML</span>
                </button>
              </>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            <div className="apple-surface px-3.5 py-2.5">
              <div className="text-[11px] font-medium text-white/55">Facturi Netrimise SPV</div>
              <div className="mt-0.5 text-xl font-bold text-amber-400 tabular-nums">{spvPendingEmitted.length}</div>
            </div>
            <div className="apple-surface px-3.5 py-2.5">
              <div className="text-[11px] font-medium text-white/55">Mesaje SPV Înregistrate</div>
              <div className="mt-0.5 text-xl font-bold text-white tabular-nums">{spvMessages.length}</div>
            </div>
          </div>

          {/* Pending queue */}
          {spvPendingEmitted.length > 0 && (
            <div className="apple-surface rounded-2xl border border-amber-500/25 overflow-hidden">
              <div className="apple-subtle-band px-4 py-2.5 border-b border-white/10 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  Coadă Transmitere SPV e-Factura ({spvPendingEmitted.length})
                </span>
              </div>
              <div className="divide-y divide-white/10">
                {spvPendingEmitted.map((inv) => (
                  <div key={inv.invoiceNo} className="apple-row-hover px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <span className="font-bold text-white mr-2">{inv.invoiceNo}</span>
                      <span className="font-semibold text-white">{inv.client}</span>
                      <span className="ml-2 text-white/55">Data: {formatDateRo(inv.issueDate)}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-white tabular-nums">
                        {Number(inv.grossTotal).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} {inv.currency}
                      </span>
                      {canManageMoney && (
                        <button
                          type="button"
                          disabled={busyAction === `spv-${inv.invoiceNo}`}
                          onClick={() => handleSendSpv(inv.invoiceNo)}
                          className="apple-btn-prominent px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Trimite SPV
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SPV Log */}
          <div className="apple-surface rounded-2xl border border-white/10 overflow-hidden">
            <div className="apple-subtle-band px-4 py-2.5 border-b border-white/10 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-white/80">
                Jurnal Mesaje & Recipise SPV ANAF
              </span>
            </div>
            <div className="divide-y divide-white/10 text-xs">
              {spvMessages.length === 0 ? (
                <div className="p-10 text-center text-white/55">
                  Nu există mesaje SPV înregistrate încă. Transmiteți o factură emisă sau importați un XML UBL primit din SPV.
                </div>
              ) : (
                spvMessages.map((msg) => (
                  <div key={msg.id} className="apple-row-hover px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            msg.direction === 'trimis'
                              ? 'bg-sky-500/15 text-sky-400 border border-sky-500/25'
                              : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/25'
                          }`}
                        >
                          {msg.direction === 'trimis' ? 'Trimis SPV' : 'Primit SPV'}
                        </span>
                        <span className="font-bold text-white">{msg.invoiceNo}</span>
                        <span className="font-semibold text-white">{msg.partnerName}</span>
                      </div>
                      <div className="text-[11px] text-white/55">
                        Data: {formatDateRo(msg.date)} {msg.spvIndex ? `· Index SPV: ${msg.spvIndex}` : ''} {msg.partnerCui ? `· CUI ${msg.partnerCui}` : ''}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-white tabular-nums">
                        {Number(msg.amount).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} {msg.currency}
                      </div>
                      <div className="text-[11px] text-emerald-400">{msg.status}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODE 2: WATCHDOG 5 ZILE & ÎNCHIDERE LUNĂ SAGA */}
      {mode === 'closing_watchdog' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap px-0.5">
            <h1 className="text-[22px] sm:text-[26px] font-bold tracking-[-0.026em] text-white leading-tight">
              Închidere Lună &amp; Watchdog SPV
            </h1>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <input
                type="month"
                value={selectedClosingMonth}
                onChange={(e) => setSelectedClosingMonth(e.target.value)}
                className="apple-pill-control h-9 px-3 rounded-full text-[16px] md:text-[13px] text-white"
              />
              <button
                type="button"
                disabled={busyAction === 'saga-export'}
                onClick={handleExportSagaXml}
                className="apple-btn-prominent h-9 px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {busyAction === 'saga-export' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>Export SAGA XML</span>
              </button>
            </div>
          </div>

          {/* Closing Readiness */}
          <div className="apple-surface rounded-2xl p-5 border border-white/10 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-white/60">
                  Grad Pregătire Închidere ({closing?.monthKey || selectedClosingMonth})
                </div>
                <div className="text-2xl font-bold text-white mt-1 tabular-nums">
                  {closing?.readinessPct ?? 100}% ({closing?.passedCount ?? 0} / {closing?.totalChecks ?? 0} verificări trecute)
                </div>
              </div>
              <ShieldCheck
                className={`w-10 h-10 ${
                  (closing?.readinessPct ?? 100) >= 80 ? 'text-emerald-400' : 'text-amber-400'
                }`}
              />
            </div>

            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  (closing?.readinessPct ?? 100) >= 80 ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
                style={{ width: `${closing?.readinessPct ?? 100}%` }}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              {(closing?.checks || []).map((chk) => (
                <div
                  key={chk.id}
                  className={`rounded-2xl p-3.5 border flex items-start gap-3 ${
                    chk.passed
                      ? 'border-emerald-500/25 bg-emerald-500/[0.06]'
                      : 'border-amber-500/30 bg-amber-500/[0.08]'
                  }`}
                >
                  {chk.passed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white">{chk.title}</div>
                    <div className="text-[11px] text-white/65 mt-0.5">{chk.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 5-day OUG 120 Watchdog */}
          <div className="apple-surface rounded-2xl border border-white/10 overflow-hidden">
            <div className="apple-subtle-band px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white/80">
                <CalendarClock className="w-4 h-4 text-sky-400" />
                Watchdog Termen Legal 5 Zile SPV (OUG 120/2021)
              </div>
              <span className="text-[11px] text-white/60">
                {expiringInvoices.length} alerte active
              </span>
            </div>
            <div className="divide-y divide-white/10 text-xs">
              {expiringInvoices.length === 0 ? (
                <div className="p-8 text-center text-emerald-400 flex flex-col items-center gap-1.5">
                  <CheckCircle2 className="w-7 h-7" />
                  <span className="font-semibold">Conformitate SPV 100% — Nicio factură aproape de termenul limită de 5 zile.</span>
                </div>
              ) : (
                expiringInvoices.map((inv) => (
                  <div key={inv.invoiceNo} className="apple-row-hover px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="font-bold text-white mr-2">{inv.invoiceNo}</span>
                      <span className="font-semibold text-white">{inv.client}</span>
                      <span className="ml-2 text-amber-300">
                        Emisă: {formatDateRo(inv.issueDate)} · Termen SPV: {formatDateRo(inv.spvDueDate)} ({inv.spvDeadlineDelta <= 0 ? `mai sunt ${Math.abs(inv.spvDeadlineDelta)} zile` : `depășit cu ${inv.spvDeadlineDelta} zile`})
                      </span>
                    </div>
                    {canManageMoney && (
                      <button
                        type="button"
                        disabled={busyAction === `spv-${inv.invoiceNo}`}
                        onClick={() => handleSendSpv(inv.invoiceNo)}
                        className="apple-btn-prominent px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Trimite Urgent SPV
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODE 3: RADAR TVA & CASH-FLOW */}
      {mode === 'radar' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap px-0.5">
            <h1 className="text-[22px] sm:text-[26px] font-bold tracking-[-0.026em] text-white leading-tight">
              Radar TVA &amp; Cash-Flow
            </h1>
          </div>
          {/* VAT Radar D300 Strip */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="apple-surface rounded-2xl p-4 border border-white/10">
              <div className="text-[11px] uppercase tracking-wider text-white/55">
                TVA Colectat ({radar?.vatMonth || 'Lună curentă'})
              </div>
              <div className="mt-1.5 text-xl font-bold text-white tabular-nums">
                {Number(radar?.vatRadar?.collectedVatRon || 0).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} RON
              </div>
              <div className="mt-1 text-[11px] text-white/55">
                Bază impozabilă: {Number(radar?.vatRadar?.collectedBaseNetRon || 0).toLocaleString('ro-RO', { minimumFractionDigits: 0 })} RON
              </div>
            </div>

            <div className="apple-surface rounded-2xl p-4 border border-white/10">
              <div className="text-[11px] uppercase tracking-wider text-white/55">TVA Deductibil (SPV & Bonuri)</div>
              <div className="mt-1.5 text-xl font-bold text-sky-400 tabular-nums">
                {Number(radar?.vatRadar?.totalDeductibleVatRon || 0).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} RON
              </div>
              <div className="mt-1 text-[11px] text-white/55">
                Facturi: {Number(radar?.vatRadar?.deductibleVatSpvRon || 0).toLocaleString('ro-RO', { maximumFractionDigits: 0 })} · Bonuri: {Number(radar?.vatRadar?.deductibleVatReceiptsRon || 0).toLocaleString('ro-RO', { maximumFractionDigits: 0 })}
              </div>
            </div>

            <div className="apple-surface rounded-2xl p-4 border border-white/10">
              <div className="text-[11px] uppercase tracking-wider text-white/55">
                {radar?.vatRadar?.direction === 'recoverable' ? 'TVA de Recuperat' : 'Estimare TVA D300 de Plată'}
              </div>
              <div
                className={`mt-1.5 text-xl font-bold tabular-nums ${
                  radar?.vatRadar?.direction === 'recoverable' ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {Number(Math.abs(radar?.vatRadar?.netVatPayableRon || 0)).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} RON
              </div>
              <div className="mt-1 text-[11px] text-white/55">
                Scadență declarație D300: {formatDateRo(radar?.vatDueDate)}
              </div>
            </div>

            <div className="apple-surface rounded-2xl p-4 border border-white/10">
              <div className="text-[11px] uppercase tracking-wider text-white/55">Lichiditate Disponibilă Azi</div>
              <div className="mt-1.5 text-xl font-bold text-emerald-400 tabular-nums">
                {Number(radar?.availableBalances?.startingAvailableRon || 0).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} RON
              </div>
              <div className="mt-1 text-[11px] text-white/55">
                Bancă: {Number(radar?.availableBalances?.totalBankRon || 0).toLocaleString('ro-RO', { maximumFractionDigits: 0 })} · Casă: {Number(radar?.availableBalances?.totalCashRon || 0).toLocaleString('ro-RO', { maximumFractionDigits: 0 })}
              </div>
            </div>
          </div>

          {/* Cash-Flow AreaChart */}
          <div className="apple-surface rounded-2xl p-5 border border-white/10 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <TrendingUp className="w-4 h-4 text-sky-400" />
                  Proiecție Cash-Flow Zilnică (Bancă + Casă + Creanțe − Scadențe)
                </div>
                <div className="text-xs text-white/60 mt-0.5">
                  Încasări așteptate: <strong className="text-emerald-400">+{Number(radar?.availableBalances?.expectedInflowsRon || 0).toLocaleString('ro-RO', { maximumFractionDigits: 0 })} RON</strong> ·
                  Plăți așteptate: <strong className="text-rose-400">-{Number(radar?.availableBalances?.expectedOutflowsRon || 0).toLocaleString('ro-RO', { maximumFractionDigits: 0 })} RON</strong> ·
                  Sold estimat final: <strong className="text-white">{Number(radar?.availableBalances?.projectedEndRon || 0).toLocaleString('ro-RO', { maximumFractionDigits: 0 })} RON</strong>
                </div>
              </div>

              <div className="apple-segmented inline-flex p-0.5 rounded-xl">
                {([30, 60] as const).map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setHorizonDays(h)}
                    className={`apple-segmented-item px-3 py-1 rounded-lg text-xs font-semibold ${
                      horizonDays === h ? 'is-active' : ''
                    }`}
                  >
                    {h} Zile
                  </button>
                ))}
              </div>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={slicedTimeline} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="cashflowGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                  <XAxis dataKey="shortDate" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`} />
                  <Tooltip
                    formatter={(val) => [`${Number(val ?? 0).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} RON`, 'Sold estimat']}
                    contentStyle={{
                      backgroundColor: 'rgba(28, 28, 30, 0.94)',
                      border: '1px solid rgba(255,255,255,0.14)',
                      borderRadius: '12px',
                      color: '#fff',
                      fontSize: '12px',
                    }}
                  />
                  <ReferenceLine y={0} stroke="#ef4444" strokeDasharray="4 4" />
                  <Area
                    type="monotone"
                    dataKey="projectedBalanceRon"
                    stroke="#0ea5e9"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#cashflowGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Upcoming Events Table */}
          <div className="apple-surface rounded-2xl border border-white/10 overflow-hidden">
            <div className="apple-subtle-band px-4 py-2.5 border-b border-white/10 text-xs font-bold uppercase tracking-wider text-white/80">
              Evenimente Financiare Programate ({radar?.upcomingEvents?.length || 0})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-[11px] uppercase text-white/55">
                    <th className="py-2.5 px-3">Scadență</th>
                    <th className="py-2.5 px-3">Eveniment / Partener</th>
                    <th className="py-2.5 px-3 text-right">Impact Net (RON)</th>
                    <th className="py-2.5 px-3 text-right">Sold Proiectat După</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {(radar?.upcomingEvents || []).length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-white/55">
                        Nu există scadențe viitoare neachitate în următoarele {horizonDays} zile.
                      </td>
                    </tr>
                  ) : (
                    (radar?.upcomingEvents || []).map((ev) => (
                      <tr key={ev.id} className="apple-row-hover">
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className={ev.isOverdue ? 'text-rose-400 font-bold' : 'text-white/80'}>
                            {formatDateRo(ev.date)}
                          </span>
                          {ev.isOverdue && (
                            <span className="ml-1.5 px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px]">
                              Restant
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-white">{ev.title}</div>
                          <div className="text-[11px] text-white/55">{ev.partnerName}</div>
                        </td>
                        <td
                          className={`py-2.5 px-3 whitespace-nowrap text-right font-bold tabular-nums ${
                            ev.signedImpactRon >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {ev.signedImpactRon >= 0 ? '+' : ''}
                          {Number(ev.signedImpactRon).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} RON
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap text-right font-semibold text-white tabular-nums">
                          {Number(ev.projectedBalanceAfterRon).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} RON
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

      {/* MODE 4: PORTAL CONTABIL & SAGA */}
      {mode === 'accountant_portal' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap px-0.5">
            <h1 className="text-[22px] sm:text-[26px] font-bold tracking-[-0.026em] text-white leading-tight">
              Portal Contabil
            </h1>
            {canManageMoney && (
              <button
                type="button"
                onClick={() => setShowAcctModal(true)}
                className="apple-btn-prominent h-9 px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Generează Link Contabil</span>
              </button>
            )}
          </div>

          <div className="apple-surface rounded-2xl border border-white/10 overflow-hidden">
            <div className="divide-y divide-white/10">
              {accountantLinks.length === 0 ? (
                <div className="p-10 text-center text-xs text-white/55">
                  Niciun link pentru contabilitate generat încă. Apăsați „Generează Link Contabil” pentru a crea acces securizat SAGA.
                </div>
              ) : (
                accountantLinks.map((lnk) => {
                  const fullUrl = buildPublicAccountantPortalUrl(lnk.token);
                  return (
                    <div key={lnk.id} className="apple-row-hover px-4 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-white">{lnk.label}</span>
                          {lnk.email && <span className="text-xs text-white/60">{lnk.email}</span>}
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              lnk.isEnabled
                                ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/25'
                                : 'bg-rose-500/15 text-rose-400 border border-rose-500/25'
                            }`}
                          >
                            {lnk.isEnabled ? 'Activ' : 'Dezactivat'}
                          </span>
                        </div>
                        <a
                          href={fullUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block text-[11px] text-sky-400 hover:underline truncate max-w-2xl"
                        >
                          {fullUrl}
                        </a>
                        <div className="text-[11px] text-white/50">
                          Accesări: {lnk.accessCount} · Ultima accesare: {lnk.lastAccessedAt ? formatDateRo(lnk.lastAccessedAt) : 'Niciodată'}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(fullUrl);
                            onNotify('Link Portal Contabil copiat în clipboard.');
                          }}
                          className="apple-btn-glass px-3 py-1.5 rounded-xl text-xs font-medium inline-flex items-center gap-1"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          Copiază Link
                        </button>
                        <button
                          type="button"
                          onClick={() => window.open(fullUrl, '_blank', 'noopener,noreferrer')}
                          className="apple-btn-prominent px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Deschide
                        </button>
                        {canManageMoney && (
                          <>
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await apiManageAccountantPortal(authToken, tenantId, {
                                  action: 'toggle-enabled',
                                  linkId: lnk.id,
                                });
                                if (res.ok && res.overview) onOverviewUpdated(res.overview);
                              }}
                              className="apple-btn-glass p-2 rounded-xl"
                              title={lnk.isEnabled ? 'Dezactivează link' : 'Activează link'}
                            >
                              {lnk.isEnabled ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await apiManageAccountantPortal(authToken, tenantId, {
                                  action: 'delete',
                                  linkId: lnk.id,
                                });
                                if (res.ok && res.overview) {
                                  onOverviewUpdated(res.overview);
                                  onNotify('Link Portal Contabil șters.');
                                }
                              }}
                              className="apple-btn-destructive-soft p-2 rounded-xl"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODE 5: FACTURI RECURENTE & ABONAMENTE */}
      {mode === 'recurring' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap px-0.5">
            <h1 className="text-[22px] sm:text-[26px] font-bold tracking-[-0.026em] text-white leading-tight">
              Facturi Recurente
            </h1>
            {canManageMoney && (
              <button
                type="button"
                onClick={() => {
                  setEditingRec(null);
                  setRecClientName('');
                  setRecClientVat('');
                  setRecClientEmail('');
                  setRecAmount('');
                  setShowRecModal(true);
                }}
                className="apple-btn-prominent h-9 px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Șablon Recurent Nou</span>
              </button>
            )}
          </div>

          <div className="apple-surface rounded-2xl border border-white/10 overflow-hidden">
            <div className="divide-y divide-white/10">
              {recurringTemplates.length === 0 ? (
                <div className="p-10 text-center text-xs text-white/55">
                  Nu există șabloane recurente configurate încă.
                </div>
              ) : (
                recurringTemplates.map((tpl) => (
                  <div key={tpl.id} className="apple-row-hover px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-white">{tpl.clientName}</span>
                        {tpl.clientVat && <span className="text-white/55">{tpl.clientVat}</span>}
                        <span className="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-400 text-[10px] font-semibold">
                          {tpl.frequency === 'monthly' ? 'Lunar' : 'Trimestrial'}
                        </span>
                        <span className="text-[11px] text-white/55">Următoarea: {formatDateRo(tpl.nextRunDate)}</span>
                      </div>
                      <div className="text-white/65">{tpl.description}</div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <span className="text-sm font-bold text-white tabular-nums mr-2">
                        {Number(tpl.amount).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} {tpl.currency} + TVA {tpl.vatRate}%
                      </span>
                      {canManageMoney && onEmitFromRecurring && (
                        <button
                          type="button"
                          onClick={() => onEmitFromRecurring(tpl)}
                          className="apple-btn-prominent px-3 py-1.5 rounded-xl text-xs font-semibold"
                        >
                          Emite Acum
                        </button>
                      )}
                      {canManageMoney && (
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await apiDeleteRecurringTemplate(authToken, tenantId, tpl.id);
                            if (res.ok && res.overview) {
                              onOverviewUpdated(res.overview);
                              onNotify('Șablon recurent șters.');
                            }
                          }}
                          className="apple-btn-destructive-soft p-2 rounded-xl"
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
      )}

      {/* MODAL CREATE ACCOUNTANT LINK */}
      {showAcctModal &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div role="dialog" aria-modal="true" aria-label="Generează Link Portal Contabil" className="apple-glass w-full max-w-md rounded-3xl border border-white/15 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white">Generează Acces Portal Contabil</h3>
                <button type="button" onClick={() => setShowAcctModal(false)} className="p-1.5 rounded-lg hover:bg-white/10 text-white/70">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] text-white/60 mb-1">Nume Cabinet / Contabil</label>
                  <input
                    type="text"
                    value={acctLabel}
                    onChange={(e) => setAcctLabel(e.target.value)}
                    className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-white/60 mb-1">Email Contabil (opțional)</label>
                  <input
                    type="email"
                    value={acctEmail}
                    onChange={(e) => setAcctEmail(e.target.value)}
                    placeholder="contabilitate@exemplu.ro"
                    className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowAcctModal(false)} className="apple-btn-glass px-4 py-2 rounded-xl text-xs">
                  Anulează
                </button>
                <button
                  type="button"
                  disabled={busyAction === 'create-acct'}
                  onClick={handleCreateAccountantPortal}
                  className="apple-btn-prominent px-4 py-2 rounded-xl text-xs font-semibold"
                >
                  Generează Link SAGA
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* MODAL CREATE RECURRING TEMPLATE */}
      {showRecModal &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div role="dialog" aria-modal="true" aria-label="Șablon Factură Recurentă" className="apple-glass w-full max-w-lg rounded-3xl border border-white/15 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white">Șablon Factură Recurentă</h3>
                <button type="button" onClick={() => setShowRecModal(false)} className="p-1.5 rounded-lg hover:bg-white/10 text-white/70">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-white/60 mb-1">Client</label>
                  <input
                    type="text"
                    value={recClientName}
                    onChange={(e) => setRecClientName(e.target.value)}
                    className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-white/60 mb-1">CUI / VAT</label>
                  <input
                    type="text"
                    value={recClientVat}
                    onChange={(e) => setRecClientVat(e.target.value)}
                    className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-white/60 mb-1">Valoare Netă & Monedă</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={recAmount}
                      onChange={(e) => setRecAmount(e.target.value)}
                      className="apple-pill-control flex-1 px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                    />
                    <select
                      value={recCurrency}
                      onChange={(e) => setRecCurrency(e.target.value as 'EUR' | 'RON')}
                      className="apple-pill-control px-2.5 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                    >
                      <option value="EUR">EUR</option>
                      <option value="RON">RON</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] text-white/60 mb-1">Frecvență & Următoarea Dată</label>
                  <div className="flex gap-2">
                    <select
                      value={recFreq}
                      onChange={(e) => setRecFreq(e.target.value as 'monthly' | 'quarterly')}
                      className="apple-pill-control px-2.5 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                    >
                      <option value="monthly">Lunar</option>
                      <option value="quarterly">Trimestrial</option>
                    </select>
                    <input
                      type="date"
                      value={recNextDate}
                      onChange={(e) => setRecNextDate(e.target.value)}
                      className="apple-pill-control flex-1 px-2.5 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                    />
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] text-white/60 mb-1">Descriere Serviciu</label>
                  <input
                    type="text"
                    value={recDesc}
                    onChange={(e) => setRecDesc(e.target.value)}
                    className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowRecModal(false)} className="apple-btn-glass px-4 py-2 rounded-xl text-xs">
                  Anulează
                </button>
                <button
                  type="button"
                  disabled={busyAction === 'save-rec'}
                  onClick={handleSaveRecurring}
                  className="apple-btn-prominent px-4 py-2 rounded-xl text-xs font-semibold"
                >
                  Salvează Șablon
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

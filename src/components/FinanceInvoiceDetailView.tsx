import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  FileCode2,
  FileText,
  Link2,
  Lock,
  Mail,
  MessageCircle,
  Printer,
  RotateCcw,
  Save,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  type EnrichedFinanceInvoice,
  type FinanceEmailLogRecord,
  type FinanceInvoiceLine,
  type FinancePaymentRecord,
  type IntegrationStatusPayload,
} from '../data/tmsSyncClient';
import { CountryFlagBadge } from './CountryFlagBadge';
import {
  FinancePrintableInvoiceSheet,
  FinancePrintablePreviewModal,
  type PrintableInvoiceSheetData,
} from './FinancePrintableInvoiceSheet';

interface FinanceInvoiceDetailViewProps {
  invoice: EnrichedFinanceInvoice;
  payments: FinancePaymentRecord[];
  emailLogs: FinanceEmailLogRecord[];
  legalProfile?: IntegrationStatusPayload['legalProfile'];
  companyName: string;
  companyVat: string;
  companyCity: string;
  bnrRateEur: number;
  canManage: boolean;
  busyAction: string | null;
  onBack: () => void;
  onEdit: (inv: EnrichedFinanceInvoice) => void;
  onStorno: (inv: EnrichedFinanceInvoice) => void;
  onSaveUit: (inv: EnrichedFinanceInvoice, uitCode: string) => Promise<void>;
  onSendSpv: (inv: EnrichedFinanceInvoice) => Promise<void>;
  onOpenPaymentModal: (inv: EnrichedFinanceInvoice) => void;
  onDeletePayment: (paymentId: string) => void;
  onOpenEmailModal: (inv: EnrichedFinanceInvoice) => void;
  onOpenPortalShare: (inv: EnrichedFinanceInvoice) => void;
  onDownloadXml: (inv: EnrichedFinanceInvoice) => void;
  onPrintCmr: (inv: EnrichedFinanceInvoice) => void;
  onNotify: (msg: string) => void;
}

function formatDateRo(raw?: string): string {
  if (!raw) return '—';
  const m = String(raw).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : raw;
}

function formatMoney(val: number, curr: string): string {
  const safe = Number.isFinite(val) ? val : 0;
  return `${safe.toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${curr}`;
}

function daysBetweenIso(fromIso?: string, toDate = new Date()): number | null {
  if (!fromIso) return null;
  const parsed = new Date(fromIso);
  if (Number.isNaN(parsed.getTime())) return null;
  const ms = toDate.getTime() - parsed.getTime();
  return Math.floor(ms / 86_400_000);
}

export const FinanceInvoiceDetailView: React.FC<FinanceInvoiceDetailViewProps> = ({
  invoice,
  payments,
  emailLogs,
  legalProfile,
  companyName,
  companyVat,
  companyCity,
  bnrRateEur,
  canManage,
  busyAction,
  onBack,
  onEdit,
  onStorno,
  onSaveUit,
  onSendSpv,
  onOpenPaymentModal,
  onDeletePayment,
  onOpenEmailModal,
  onOpenPortalShare,
  onDownloadXml,
  onPrintCmr,
  onNotify,
}) => {
  const [uitDraft, setUitDraft] = useState(invoice.uitCode || '');
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [showPrintModal, setShowPrintModal] = useState(false);

  useEffect(() => {
    setUitDraft(invoice.uitCode || '');
  }, [invoice.invoiceNo, invoice.uitCode]);

  const currency = (invoice.currency || 'EUR').toUpperCase();
  const effectiveBnr = invoice.bnrRateUsed && invoice.bnrRateUsed > 0 ? invoice.bnrRateUsed : bnrRateEur || 5.05;
  const isSpvValidated = invoice.spvStatus === 'validat';
  const isDraft = Boolean(invoice.isDraft || invoice.normalizedStatus === 'draft');
  const isPaid = invoice.paymentState === 'paid';
  const overdueDays = invoice.isOverdue ? Math.max(0, -Number(invoice.daysDelta || 0)) : 0;
  const paymentTermDays = useMemo(() => {
    const start = new Date(invoice.issueDate || '');
    const end = new Date(invoice.dueDate || '');
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 30;
    return Math.max(0, Math.round((end.getTime() - start.getTime()) / 86_400_000));
  }, [invoice.issueDate, invoice.dueDate]);

  const isRoClient = useMemo(() => {
    const c = String(invoice.clientCountry || '').trim().toUpperCase();
    const v = String(invoice.clientVat || '').trim().toUpperCase();
    if (c === 'RO') return true;
    if (!c && v.startsWith('RO')) return true;
    return false;
  }, [invoice.clientCountry, invoice.clientVat]);

  const spvWatchdog = useMemo(() => {
    if (!isRoClient || isSpvValidated || isDraft || invoice.docType === 'proforma') return null;
    const elapsed = daysBetweenIso(invoice.issueDate);
    if (elapsed === null) return null;
    const remaining = 5 - elapsed;
    return { elapsed, remaining };
  }, [isRoClient, isSpvValidated, isDraft, invoice.docType, invoice.issueDate]);

  const normalizedLines: FinanceInvoiceLine[] = useMemo(() => {
    if (Array.isArray(invoice.lines) && invoice.lines.length > 0) {
      return invoice.lines;
    }
    const net = Number(invoice.revenueEur ?? 0);
    const vatPct = Number(invoice.vatPct ?? (invoice.isReverseCharge ? 0 : 19));
    const vatAmt = Number(invoice.vatAmount ?? (net * vatPct) / 100);
    return [
      {
        id: 'line-1',
        description: invoice.route || `Servicii transport marfă (${invoice.tripRef || invoice.invoiceNo})`,
        unit: 'cursa',
        quantity: 1,
        unitPrice: net,
        vatRate: vatPct,
        total: Math.round((net + vatAmt) * 100) / 100,
      },
    ];
  }, [invoice]);

  const sheetData: PrintableInvoiceSheetData = useMemo(
    () => ({
      invoiceNo: invoice.invoiceNo,
      series: invoice.series,
      docType: invoice.docType,
      issueDate: invoice.issueDate || new Date().toISOString().slice(0, 10),
      dueDate: invoice.dueDate,
      currency,
      bnrRateUsed: effectiveBnr,
      supplierName: legalProfile?.companyName || companyName,
      supplierVat: legalProfile?.companyCif || companyVat,
      supplierRegCom: legalProfile?.regCom || 'J05/1245/2013',
      supplierAddress: legalProfile?.address || `${companyCity}, Jud. Bihor, România`,
      supplierCity: companyCity,
      supplierIban: invoice.companyIban || legalProfile?.ibanEur || '',
      supplierBank: invoice.companyBank || '',
      clientName: invoice.client,
      clientVat: invoice.clientVat,
      clientRegCom: invoice.clientRegCom,
      clientCountry: invoice.clientCountry,
      clientAddress: invoice.clientAddress,
      clientCity: invoice.clientCity,
      lines: normalizedLines,
      subtotal: Number(invoice.revenueEur || 0),
      vatAmount: Number(invoice.vatAmount || 0),
      grossTotal: Number(invoice.grossTotal || 0),
      isReverseCharge: Boolean(invoice.isReverseCharge),
      notes: invoice.notes,
      tripRef: invoice.tripRef,
      uitCode: invoice.uitCode,
    }),
    [invoice, currency, effectiveBnr, legalProfile, companyName, companyVat, companyCity, normalizedLines]
  );

  const invoicePayments = useMemo(
    () => payments.filter((p) => p.invoiceNo === invoice.invoiceNo),
    [payments, invoice.invoiceNo]
  );

  const invoiceEmailLogs = useMemo(
    () =>
      emailLogs.filter(
        (l) =>
          (l.invoiceNo && l.invoiceNo === invoice.invoiceNo) ||
          (!l.invoiceNo && invoice.clientEmail && l.recipientEmail?.toLowerCase() === invoice.clientEmail.toLowerCase())
      ),
    [emailLogs, invoice.invoiceNo, invoice.clientEmail]
  );

  const handleCopy = (label: string, value: string) => {
    if (!value) return;
    navigator.clipboard?.writeText(value);
    setCopiedField(label);
    onNotify(`${label} copiat: ${value}`);
    setTimeout(() => setCopiedField(null), 1800);
  };

  const handleWhatsAppShare = () => {
    const phone = String(invoice.clientPhone || '').replace(/[^0-9+]/g, '').replace(/^\+/, '');
    const msg = encodeURIComponent(
      `Bună ziua! Vă transmitem detaliile facturii ${invoice.invoiceNo} (${formatMoney(invoice.grossTotal, currency)}, scadență ${formatDateRo(invoice.dueDate)}) emisă de ${companyName}.`
    );
    window.open(phone ? `https://wa.me/${phone}?text=${msg}` : `https://wa.me/?text=${msg}`, '_blank', 'noopener,noreferrer');
  };

  const statusPill = useMemo(() => {
    if (isDraft) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-400/25">
          Ciornă
        </span>
      );
    }
    if (invoice.docType === 'storno') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-400/25">
          Storno
        </span>
      );
    }
    if (isPaid) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-400/25">
          <CheckCircle2 className="w-3 h-3" />
          Încasată
        </span>
      );
    }
    if (invoice.isOverdue) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/15 text-rose-300 border border-rose-400/30">
          <AlertTriangle className="w-3 h-3" />
          Restantă {overdueDays}z
        </span>
      );
    }
    if (invoice.paidAmount > 0) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#0A84FF]/15 text-[#64D2FF] border border-[#0A84FF]/30">
          Încasată parțial
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#0A84FF]/15 text-[#64D2FF] border border-[#0A84FF]/30">
        Emisă
      </span>
    );
  }, [isDraft, invoice.docType, isPaid, invoice.isOverdue, overdueDays, invoice.paidAmount]);

  const vatSummaryLabel = useMemo(() => {
    const rates = Array.from(new Set(normalizedLines.map((l) => Number(l.vatRate ?? 0))));
    if (rates.length === 1) return `${rates[0]}%`;
    return 'Mixt';
  }, [normalizedLines]);

  return (
    <div className="space-y-4">
      {/* Top Floating Glass Bar (Smart Invoice EmittedInvoiceDetail 1:1 Header) */}
      <div className="apple-glass rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="apple-btn-glass px-3 h-9 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Înapoi
          </button>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base sm:text-lg font-bold tracking-tight text-white">
              {invoice.docType === 'proforma'
                ? 'Proformă'
                : invoice.docType === 'storno'
                  ? 'Factură Storno'
                  : 'Factura'}{' '}
              {invoice.invoiceNo}
            </h2>
            {statusPill}
            {isSpvValidated && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-400/25">
                <ShieldCheck className="w-3 h-3" />
                SPV #{invoice.spvIndex || 'Validată'}
              </span>
            )}
            {invoice.isReverseCharge && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-medium bg-white/10 text-white/75 border border-white/15">
                Taxare inversă Art. 196
              </span>
            )}
          </div>
        </div>

        {/* Action Controls matching Smart Invoice */}
        <div className="flex flex-wrap items-center gap-1.5">
          {!isPaid && !isDraft && (
            <button
              type="button"
              onClick={() => onOpenPaymentModal(invoice)}
              className="apple-btn-glass h-9 px-3 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              title="Înregistrează încasare / QR EPC"
            >
              <Banknote className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Încasări &amp; QR</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onOpenPortalShare(invoice)}
            className="apple-btn-glass h-9 w-9 sm:w-auto sm:px-3 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
            title="Portal Client"
            aria-label="Portal Client"
          >
            <Link2 className="w-3.5 h-3.5 text-[#64D2FF]" />
            <span className="hidden md:inline">Portal Client</span>
          </button>

          {canManage && !isSpvValidated && (
            <button
              type="button"
              onClick={() => onEdit(invoice)}
              className="apple-btn-glass h-9 w-9 sm:w-auto sm:px-3 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
              title="Editează factura"
              aria-label="Editează factura"
            >
              <Edit3 className="w-3.5 h-3.5 text-[#64D2FF]" />
              <span className="hidden sm:inline">Editează</span>
            </button>
          )}

          {isSpvValidated && (
            <span
              className="apple-pill-control h-9 px-3 text-[11px] font-medium inline-flex items-center gap-1.5 opacity-85"
              title="Factură validată în RO e-Factura — nemodificabilă legal"
            >
              <Lock className="w-3 h-3 text-emerald-400" />
              <span className="hidden lg:inline">Validată SPV · Nemodificabilă</span>
            </span>
          )}

          {canManage && !isDraft && invoice.docType !== 'storno' && (
            <button
              type="button"
              onClick={() => onStorno(invoice)}
              className="apple-btn-destructive-soft h-9 px-3 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              title="Emite factură de stornare"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Storno</span>
            </button>
          )}

          {invoice.tripRef && invoice.tripRef !== 'DIRECT' && (
            <button
              type="button"
              onClick={() => onPrintCmr(invoice)}
              className="apple-btn-glass h-9 w-9 text-xs font-medium inline-flex items-center justify-center cursor-pointer"
              title="Tipărește Scrisoare de Trăsură CMR"
              aria-label="Tipărește CMR"
            >
              <FileText className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => onOpenEmailModal(invoice)}
            className="apple-btn-glass h-9 w-9 sm:w-auto sm:px-3 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
            title="Trimite pe Email (RO/EN)"
            aria-label="Trimite Email"
          >
            <Mail className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Email</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPrintModal(true)}
            className="apple-btn-glass h-9 w-9 text-xs font-medium inline-flex items-center justify-center cursor-pointer"
            title="Previzualizare & Print PDF A4"
            aria-label="Print PDF"
          >
            <Printer className="w-3.5 h-3.5" />
          </button>

          {canManage && isRoClient && !isSpvValidated && !isDraft && invoice.docType !== 'proforma' && (
            <button
              type="button"
              disabled={busyAction === `spv-${invoice.invoiceNo}`}
              onClick={() => onSendSpv(invoice)}
              className="apple-btn-prominent h-9 px-3.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{busyAction === `spv-${invoice.invoiceNo}` ? 'Se transmite...' : 'Trimite în SPV'}</span>
            </button>
          )}
        </div>
      </div>

      {/* 4 Inspector Cards Grid (Smart Invoice 2x2 Inspector Cards) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {/* Card 1: Total facturat & Încasări */}
        <div className="apple-surface p-4 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-start justify-between gap-2 mb-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-white/50">
                  Total facturat
                </div>
                <div className="text-2xl font-bold tracking-tight text-white tabular-nums mt-0.5">
                  {formatMoney(invoice.grossTotal, currency)}
                </div>
                {currency !== 'RON' && (
                  <div className="text-[11.5px] text-white/55 tabular-nums mt-0.5">
                    ≈ {formatMoney(invoice.grossTotal * effectiveBnr, 'RON')} (curs BNR {effectiveBnr.toFixed(4)})
                  </div>
                )}
              </div>
              {canManage && !isPaid && !isDraft && (
                <button
                  type="button"
                  onClick={() => onOpenPaymentModal(invoice)}
                  className="apple-btn-glass h-8 px-3 text-[11.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Banknote className="w-3.5 h-3.5 text-emerald-400" />
                  + Încasare
                </button>
              )}
            </div>

            <div className="text-xs">
              <div className="apple-inspector-row">
                <span className="text-white/55">Subtotal fără TVA</span>
                <span className="font-semibold text-white tabular-nums">{formatMoney(invoice.revenueEur, currency)}</span>
              </div>
              <div className="apple-inspector-row">
                <span className="text-white/55">TVA ({vatSummaryLabel})</span>
                <span className="font-semibold text-white tabular-nums">{formatMoney(invoice.vatAmount, currency)}</span>
              </div>
              <div className="apple-inspector-row">
                <span className="text-white/55">Încasat până acum</span>
                <span className="font-semibold text-emerald-300 tabular-nums">
                  {formatMoney(invoice.paidAmount, currency)} ({invoicePayments.length})
                </span>
              </div>
              <div className="apple-inspector-row">
                <span className="text-white/55">Sold rămas</span>
                <span
                  className={`font-bold tabular-nums ${
                    invoice.remainingAmount <= 0.01
                      ? 'text-emerald-300'
                      : invoice.isOverdue
                        ? 'text-rose-400'
                        : 'text-amber-300'
                  }`}
                >
                  {formatMoney(invoice.remainingAmount, currency)}
                </span>
              </div>
              <div className="apple-inspector-row">
                <span className="text-white/55">Marjă netă cursă (Intern)</span>
                <span
                  className={`font-semibold tabular-nums ${
                    invoice.netProfitEur >= 0 ? 'text-emerald-300' : 'text-rose-400'
                  }`}
                >
                  {invoice.netProfitEur >= 0 ? '+' : ''}
                  {formatMoney(invoice.netProfitEur, 'EUR')} ({invoice.marginPct.toFixed(1)}%)
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Card 2: Client / Cumpărător */}
        <div className="apple-surface p-4 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-start justify-between gap-2 mb-3">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-white/50">
                  Client / Cumpărător
                </div>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  <span className="text-base font-bold text-white truncate">{invoice.client}</span>
                  {invoice.clientCountry && <CountryFlagBadge code={invoice.clientCountry} />}
                </div>
              </div>
              {invoice.clientVat && (
                <button
                  type="button"
                  onClick={() => handleCopy('CUI', invoice.clientVat || '')}
                  className="apple-btn-glass h-8 px-2.5 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  {copiedField === 'CUI' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  Copiază CUI
                </button>
              )}
            </div>

            <div className="text-xs">
              <div className="apple-inspector-row">
                <span className="text-white/55">CUI / VAT</span>
                <span className="font-semibold text-white">
                  {invoice.clientVat || '—'}{' '}
                  {!isRoClient && (
                    <span className="ml-1 text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-white/70">D390</span>
                  )}
                </span>
              </div>
              <div className="apple-inspector-row">
                <span className="text-white/55">Nr. Reg. Com.</span>
                <span className="font-medium text-white/90">{invoice.clientRegCom || '—'}</span>
              </div>
              <div className="apple-inspector-row">
                <span className="text-white/55">Sediu / Adresă</span>
                <span
                  className="font-medium text-white/90 text-right truncate max-w-[230px]"
                  title={[invoice.clientAddress, invoice.clientCity].filter(Boolean).join(', ')}
                >
                  {[invoice.clientAddress, invoice.clientCity].filter(Boolean).join(', ') || '—'}
                </span>
              </div>
              <div className="apple-inspector-row">
                <span className="text-white/55">Contact Email</span>
                <span className="font-medium text-white/90 truncate max-w-[230px]">
                  {invoice.clientEmail || '—'}
                </span>
              </div>
              <div className="apple-inspector-row">
                <span className="text-white/55">Cursă / Rută</span>
                <span className="font-medium text-[#64D2FF] truncate max-w-[230px]">
                  {[invoice.tripRef, invoice.route].filter(Boolean).join(' · ') || '—'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Card 3: Detalii & RO e-Factura (Watchdog + Cod UIT) */}
        <div className="apple-surface p-4 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-white/50">
                Detalii &amp; RO e-Factura
              </div>
              <button
                type="button"
                onClick={() => onDownloadXml(invoice)}
                className="apple-btn-glass h-7 px-2.5 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
              >
                <FileCode2 className="w-3 h-3 text-[#64D2FF]" />
                XML UBL 2.1
              </button>
            </div>

            <div className="text-xs">
              <div className="apple-inspector-row">
                <span className="text-white/55">Dată emitere / Scadență</span>
                <span className="font-semibold text-white">
                  {formatDateRo(invoice.issueDate)} → {formatDateRo(invoice.dueDate)} ({paymentTermDays}z)
                </span>
              </div>
              <div className="apple-inspector-row">
                <span className="text-white/55">Status ANAF SPV</span>
                <span>
                  {isSpvValidated ? (
                    <span className="text-emerald-300 font-semibold">
                      Validată #{invoice.spvIndex}
                    </span>
                  ) : !isRoClient ? (
                    <span className="text-white/70">Exceptată D390 / Intra-UE</span>
                  ) : spvWatchdog ? (
                    <span
                      className={`font-semibold ${
                        spvWatchdog.remaining <= 0
                          ? 'text-rose-400'
                          : spvWatchdog.remaining <= 2
                            ? 'text-amber-300'
                            : 'text-[#64D2FF]'
                      }`}
                    >
                      {spvWatchdog.remaining >= 0
                        ? `Termen SPV: ${spvWatchdog.remaining}z rămase`
                        : `Depășit cu ${Math.abs(spvWatchdog.remaining)}z (OUG 120)`}
                    </span>
                  ) : (
                    <span className="text-white/65">Neîncărcată încă</span>
                  )}
                </span>
              </div>
              <div className="apple-inspector-row">
                <span className="text-white/55">Remorcă / Auto</span>
                <span className="font-medium text-white/90">
                  {[invoice.trailerId, invoice.autoPlate, invoice.delegat].filter(Boolean).join(' · ') || '—'}
                </span>
              </div>
              <div className="apple-inspector-row">
                <span className="text-white/55">Cod UIT RO e-Transport</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={uitDraft}
                    onChange={(e) => setUitDraft(e.target.value)}
                    disabled={!canManage}
                    placeholder="UIT-..."
                    className="h-7 w-36 px-2.5 text-[16px] md:text-[12px] rounded-lg border border-white/15 bg-black/25 text-white focus:outline-none focus:border-[#007AFF]"
                  />
                  {canManage && (
                    <button
                      type="button"
                      disabled={busyAction === `uit-${invoice.invoiceNo}`}
                      onClick={() => onSaveUit(invoice, uitDraft)}
                      className="apple-btn-glass h-7 px-2.5 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      title="Salvează Cod UIT"
                    >
                      <Save className="w-3 h-3" />
                      Salvează
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Card 4: Transmitere Email, WhatsApp & Încasări */}
        <div className="apple-surface p-4 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-white/50">
                Transmitere &amp; Istoric Încasări
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onOpenEmailModal(invoice)}
                  className="apple-btn-glass h-7 px-2.5 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <Mail className="w-3 h-3 text-[#64D2FF]" />
                  Trimite Email
                </button>
                <button
                  type="button"
                  onClick={handleWhatsAppShare}
                  className="apple-btn-glass h-7 px-2.5 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <MessageCircle className="w-3 h-3 text-emerald-400" />
                  WhatsApp
                </button>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              {invoicePayments.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[11px] font-semibold text-white/60">Încasări înregistrate:</div>
                  {invoicePayments.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white/[0.04] border border-white/10"
                    >
                      <div className="min-w-0 truncate">
                        <span className="font-semibold text-emerald-300 tabular-nums">
                          +{formatMoney(p.amount, p.currency || currency)}
                        </span>{' '}
                        <span className="text-white/60">
                          · {formatDateRo(p.paidAt)} · {p.method}
                          {p.reference ? ` (${p.reference})` : ''}
                        </span>
                      </div>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => onDeletePayment(p.id)}
                          className="p-1 rounded-lg hover:bg-rose-500/20 text-rose-400 cursor-pointer shrink-0"
                          title="Anulează încasare"
                          aria-label="Anulează încasare"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {invoiceEmailLogs.length > 0 ? (
                <div className="space-y-1">
                  <div className="text-[11px] font-semibold text-white/60">Ultimele emailuri trimise:</div>
                  {invoiceEmailLogs.slice(0, 3).map((log) => (
                    <div
                      key={log.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white/[0.04] border border-white/10"
                    >
                      <div className="min-w-0 truncate">
                        <span className="font-medium text-white">{log.recipientEmail}</span>{' '}
                        <span className="text-white/50">· {log.subject}</span>
                      </div>
                      <span className="text-[10.5px] text-emerald-300 shrink-0 tabular-nums">
                        {formatDateRo(log.at)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                invoicePayments.length === 0 && (
                  <div className="py-3 text-center text-white/50 text-xs">
                    Niciun email sau încasare înregistrată încă pentru această factură.
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Live A4 Document Preview Stage (Smart Invoice `.apple-doc-stage` / `.apple-doc-paper`) */}
      <div className="apple-surface overflow-hidden">
        <div className="px-4 py-3 border-b border-white/10 apple-subtle-band flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs sm:text-sm font-semibold text-white">Previzualizare Document A4</span>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/10 text-white/70">
              CIUS-RO · EPC069-12 QR
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onDownloadXml(invoice)}
              className="apple-btn-glass h-8 px-3 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileCode2 className="w-3.5 h-3.5" />
              Descarcă XML
            </button>
            <button
              type="button"
              onClick={() => setShowPrintModal(true)}
              className="apple-btn-prominent h-8 px-3.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Tipărește / PDF A4
            </button>
          </div>
        </div>

        <div className="apple-doc-stage p-3 sm:p-6 md:p-8 flex justify-center overflow-x-auto">
          <div className="apple-doc-paper w-full max-w-[820px]">
            <FinancePrintableInvoiceSheet data={sheetData} />
          </div>
        </div>
      </div>

      <FinancePrintablePreviewModal
        open={showPrintModal}
        data={sheetData}
        badgeText={`${invoice.invoiceNo} · PDF A4`}
        onClose={() => setShowPrintModal(false)}
      />
    </div>
  );
};

export default FinanceInvoiceDetailView;

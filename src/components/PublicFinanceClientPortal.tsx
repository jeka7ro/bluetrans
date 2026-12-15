import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Moon,
  Printer,
  QrCode,
  Receipt,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import {
  apiFetchPublicClientPortal,
  buildPublicClientPortalXmlUrl,
  type PublicClientPortalPayload,
} from '../data/tmsSyncClient';
import { DynamicBrandLogo } from './DynamicBrandLogo';
import { FinancePrintablePreviewModal } from './FinancePrintableInvoiceSheet';

interface PublicFinanceClientPortalProps {
  token: string;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

type InvoiceFilter = 'ALL' | 'OPEN' | 'OVERDUE' | 'PAID';

export const PublicFinanceClientPortal: React.FC<PublicFinanceClientPortalProps> = ({
  token,
  theme,
  onToggleTheme,
}) => {
  const [portal, setPortal] = useState<PublicClientPortalPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<InvoiceFilter>('ALL');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [qrInvoice, setQrInvoice] = useState<PublicClientPortalPayload['invoices'][number] | null>(
    null
  );
  const [printInvoice, setPrintInvoice] = useState<
    PublicClientPortalPayload['invoices'][number] | null
  >(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    apiFetchPublicClientPortal(token)
      .then((res) => {
        if (cancelled) return;
        if (!res.ok || !res.portal) {
          setError(res.error || 'Linkul către portalul de facturi nu este valid.');
        } else {
          setPortal(res.portal);
        }
      })
      .catch(() => {
        if (!cancelled) setError('Nu s-a putut contacta serverul pentru situația facturilor.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    if (!qrInvoice && !printInvoice) return;
    document.body.classList.add('modal-scroll-locked');
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setQrInvoice(null);
        setPrintInvoice(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('modal-scroll-locked');
      document.body.style.overflow = '';
    };
  }, [qrInvoice, printInvoice]);

  const handleCopy = (val: string, key: string) => {
    if (!val || typeof navigator === 'undefined') return;
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 1800);
  };

  const filteredInvoices = useMemo(() => {
    if (!portal) return [];
    return portal.invoices.filter((inv) => {
      if (filter === 'OPEN') return inv.paymentState !== 'paid' && inv.paymentState !== 'cancelled';
      if (filter === 'OVERDUE') return inv.isOverdue;
      if (filter === 'PAID') return inv.paymentState === 'paid';
      return true;
    });
  }, [portal, filter]);

  return (
    <div
      data-theme={theme}
      className="min-h-screen tahoe-wallpaper text-[#f5f5f7] flex flex-col transition-colors duration-200"
    >
      <header className="tps-top-header tps-navy-header sticky top-0 z-40 w-full h-[74px] px-4 sm:px-6 border-b border-[var(--ui-separator)] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <DynamicBrandLogo height={36} compactMobileWordmark className="shrink-0" />
          <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#0A84FF]/15 text-[#64D2FF] border border-[#0A84FF]/30 whitespace-nowrap">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            Portal Client · Facturi &amp; Plăți
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Comută pe tema luminoasă' : 'Comută pe tema întunecată'}
          title={theme === 'dark' ? 'Temă luminoasă' : 'Temă întunecată'}
          className="w-9 h-9 rounded-full tahoe-btn-secondary flex items-center justify-center cursor-pointer shrink-0"
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-300" aria-hidden="true" />
          ) : (
            <Moon className="w-4 h-4 text-slate-700" aria-hidden="true" />
          )}
        </button>
      </header>

      <main className="p-3 sm:p-6 max-w-6xl w-full mx-auto flex-1 flex flex-col gap-4 sm:gap-5">
        {loading && (
          <div className="my-auto mx-auto w-full max-w-md tahoe-glass rounded-[26px] p-6 text-center space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#64D2FF]">
              Portal Client Self-Service
            </div>
            <div className="text-sm font-bold text-white">
              Se încarcă facturile și soldul dvs. curent...
            </div>
          </div>
        )}

        {!loading && error && (
          <div className="my-auto mx-auto w-full max-w-md tahoe-glass rounded-[26px] p-6 space-y-3 border border-rose-500/35">
            <div className="flex items-center gap-2.5 text-rose-400">
              <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
              <h1 className="text-base font-extrabold text-white">Portal indisponibil</h1>
            </div>
            <p className="text-xs text-white/75 leading-relaxed">{error}</p>
          </div>
        )}

        {!loading && !error && portal && (
          <>
            {/* Client & Supplier Summary Header */}
            <div className="tahoe-glass rounded-[24px] p-4 sm:p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="min-w-0 space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#64D2FF]">
                  Situație financiară dedicată clientului
                </div>
                <h1 className="text-lg sm:text-xl font-extrabold text-white truncate">
                  {portal.client.name}
                </h1>
                <div className="text-xs text-white/70 flex flex-wrap items-center gap-x-3 gap-y-1">
                  {portal.client.vatCode && (
                    <span className="tabular-nums font-semibold">CUI/VAT: {portal.client.vatCode}</span>
                  )}
                  <span>Furnizor: <strong className="text-white">{portal.supplier.companyName}</strong> ({portal.supplier.companyCif})</span>
                </div>
              </div>

              {portal.supplier.companyIban && (
                <div className="tahoe-card-inner rounded-2xl p-3 border border-white/10 flex items-center justify-between gap-3 min-w-0 shrink-0">
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase text-white/55">
                      IBAN Plată Furnizor ({portal.supplier.companySwift || 'EUR'})
                    </div>
                    <div className="text-xs sm:text-sm font-extrabold text-white tabular-nums truncate">
                      {portal.supplier.companyIban}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(portal.supplier.companyIban, 'iban-top')}
                    aria-label="Copiază IBAN furnizor"
                    title="Copiază IBAN"
                    className="w-8 h-8 rounded-full tahoe-btn-secondary flex items-center justify-center cursor-pointer shrink-0"
                  >
                    {copiedKey === 'iban-top' ? (
                      <Check className="w-3.5 h-3.5 text-[#30D158]" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              )}
            </div>

            {/* 4 Monochrome KPI Tiles */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
              <div className="tahoe-glass rounded-2xl p-3.5 sm:p-4">
                <div className="text-[10.5px] font-bold uppercase text-white/55">
                  Total documente
                </div>
                <div className="text-xl sm:text-2xl font-extrabold text-white mt-1">
                  {portal.summary.totalInvoices}
                </div>
                <div className="text-[11px] text-white/60 mt-0.5">
                  {portal.summary.openInvoicesCount} deschise
                </div>
              </div>
              <div className="tahoe-glass rounded-2xl p-3.5 sm:p-4">
                <div className="text-[10.5px] font-bold uppercase text-white/55">
                  Rest de plată
                </div>
                <div className="text-xl sm:text-2xl font-extrabold text-white mt-1">
                  {portal.summary.totalOpenEur.toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €
                </div>
                <div className="text-[11px] text-white/60 mt-0.5">
                  Sold curent deschis
                </div>
              </div>
              <div className="tahoe-glass rounded-2xl p-3.5 sm:p-4">
                <div className="text-[10.5px] font-bold uppercase text-white/55">
                  Restante depășite
                </div>
                <div className={`text-xl sm:text-2xl font-extrabold mt-1 ${portal.summary.overdueEur > 0 ? 'text-[#FF453A]' : 'text-white'}`}>
                  {portal.summary.overdueEur.toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €
                </div>
                <div className="text-[11px] text-white/60 mt-0.5">
                  {portal.summary.overdueCount} {portal.summary.overdueCount === 1 ? 'factură' : 'facturi'}
                </div>
              </div>
              <div className="tahoe-glass rounded-2xl p-3.5 sm:p-4">
                <div className="text-[10.5px] font-bold uppercase text-white/55">
                  Achitate
                </div>
                <div className="text-xl sm:text-2xl font-extrabold text-[#30D158] mt-1">
                  {portal.summary.paidCount}
                </div>
                <div className="text-[11px] text-white/60 mt-0.5">
                  Stinse integral
                </div>
              </div>
            </div>

            {/* Invoices List + Filter Bar */}
            <div className="tahoe-glass rounded-[24px] p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-[#0A84FF]" aria-hidden="true" />
                  <span>Facturi &amp; Documente ({filteredInvoices.length})</span>
                </h2>

                <div
                  className="tps-segmented-control inline-flex items-center rounded-full border border-white/10 overflow-x-auto max-w-full"
                  role="tablist"
                  aria-label="Filtrează facturi portal client"
                >
                  {(
                    [
                      { id: 'ALL', label: `Toate (${portal.invoices.length})` },
                      { id: 'OPEN', label: `Deschise (${portal.summary.openInvoicesCount})` },
                      { id: 'OVERDUE', label: `Restante (${portal.summary.overdueCount})` },
                      { id: 'PAID', label: `Achitate (${portal.summary.paidCount})` },
                    ] as const
                  ).map((t) => {
                    const active = filter === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setFilter(t.id)}
                        className={`tps-segmented-item rounded-full px-3 py-1.5 text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                          active ? 'text-white' : 'text-white/70 hover:text-white'
                        }`}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {filteredInvoices.length === 0 ? (
                <div className="py-10 text-center text-xs text-white/60">
                  Nu există facturi în această categorie.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredInvoices.map((inv) => {
                    const isPaid = inv.paymentState === 'paid';
                    const badgeClass = isPaid
                      ? 'bg-[#30D158]/15 text-[#30D158] border-[#30D158]/30'
                      : inv.isOverdue
                        ? 'bg-[#FF453A]/15 text-[#FF453A] border-[#FF453A]/35'
                        : inv.paymentState === 'partial'
                          ? 'bg-[#FF9F0A]/15 text-[#FF9F0A] border-[#FF9F0A]/30'
                          : 'bg-[#0A84FF]/15 text-[#64D2FF] border-[#0A84FF]/30';
                    const badgeLabel = isPaid
                      ? 'Achitată'
                      : inv.isOverdue
                        ? `Restantă (+${inv.daysDelta}z)`
                        : inv.paymentState === 'partial'
                          ? `Parțial (${inv.paymentPercent}%)`
                          : 'În termen';

                    return (
                      <article
                        key={inv.invoiceNo}
                        className="tahoe-card-inner rounded-2xl p-4 border border-white/10 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-extrabold text-sm text-white tabular-nums">
                                  {inv.invoiceNo}
                                </span>
                                <span className="text-[10.5px] font-bold text-[#64D2FF]">
                                  {inv.tripRef}
                                </span>
                              </div>
                              <div className="text-xs text-white/75 truncate mt-0.5">
                                {inv.route}
                              </div>
                            </div>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border shrink-0 ${badgeClass}`}
                            >
                              {badgeLabel}
                            </span>
                          </div>

                          <div className="grid grid-cols-3 gap-2 text-[11px] tabular-nums pt-1">
                            <div className="rounded-xl bg-white/[0.04] p-2 border border-white/10">
                              <div className="text-[10px] text-white/55">Total</div>
                              <div className="font-extrabold text-white">
                                {inv.grossTotal.toFixed(2)} {inv.currency}
                              </div>
                            </div>
                            <div className="rounded-xl bg-white/[0.04] p-2 border border-white/10">
                              <div className="text-[10px] text-white/55">Încasat</div>
                              <div className="font-bold text-[#30D158]">
                                {inv.paidAmount.toFixed(2)} {inv.currency}
                              </div>
                            </div>
                            <div className="rounded-xl bg-white/[0.04] p-2 border border-white/10">
                              <div className="text-[10px] text-white/55">Rest plată</div>
                              <div className="font-extrabold text-white">
                                {inv.remainingAmount.toFixed(2)} {inv.currency}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/60 tabular-nums">
                            <span>Emisă: <strong className="text-white/85">{inv.issueDate}</strong></span>
                            <span>Scadență: <strong className={inv.isOverdue ? 'text-[#FF453A]' : 'text-white/85'}>{inv.dueDate}</strong></span>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPrintInvoice(inv)}
                              aria-label={`Printează factura ${inv.invoiceNo}`}
                              title="Vizualizează / Printează"
                              className="w-8 h-8 rounded-full tahoe-btn-secondary inline-flex items-center justify-center cursor-pointer"
                            >
                              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>

                            {portal.client.allowXmlDownload && inv.docType !== 'proforma' && (
                              <a
                                href={buildPublicClientPortalXmlUrl(token, inv.invoiceNo)}
                                download
                                aria-label={`Descarcă XML e-Factura ${inv.invoiceNo}`}
                                title="Descarcă XML e-Factura"
                                className="px-2.5 py-1 rounded-full tahoe-btn-secondary text-[11px] font-semibold inline-flex items-center gap-1"
                              >
                                <Download className="w-3 h-3" aria-hidden="true" />
                                <span>XML</span>
                              </a>
                            )}
                          </div>

                          {!isPaid && inv.epcQrDataUrl && (
                            <button
                              type="button"
                              onClick={() => setQrInvoice(inv)}
                              className="px-3.5 py-1.5 rounded-full bg-[#007AFF] hover:bg-[#0066CC] text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
                            >
                              <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Plătește QR Bancar</span>
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Payments History */}
            {portal.payments.length > 0 && (
              <div className="tahoe-glass rounded-[24px] p-4 sm:p-5 space-y-3">
                <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#30D158]" aria-hidden="true" />
                  <span>Istoric încasări înregistrate ({portal.payments.length})</span>
                </h2>
                <div className="space-y-1.5">
                  {portal.payments.map((p) => (
                    <div
                      key={p.id}
                      className="tahoe-card-inner rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-bold text-white">{p.invoiceNo}</span>
                        <span className="text-white/60">{p.paidAt}</span>
                        {p.reference && <span className="text-[#64D2FF] truncate">Ref: {p.reference}</span>}
                      </div>
                      <span className="font-extrabold text-[#30D158]">
                        +{Number(p.amount).toFixed(2)} {p.currency}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* EPC QR Payment Modal */}
      {qrInvoice && portal && (
        <div
          onClick={() => setQrInvoice(null)}
          className="modal-backdrop-lock fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Cod QR plată ${qrInvoice.invoiceNo}`}
            onClick={(e) => e.stopPropagation()}
            className="tahoe-glass-elevated rounded-[26px] max-w-md w-full p-5 sm:p-6 space-y-4 border border-white/20 max-h-[92dvh] overflow-y-auto overscroll-contain"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#64D2FF]">
                  Transfer Bancar Instant (EPC069-12 / RoPay)
                </div>
                <h3 className="text-lg font-extrabold text-white mt-0.5 tabular-nums">
                  {qrInvoice.invoiceNo}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setQrInvoice(null)}
                aria-label="Închide fereastra"
                className="tps-modal-close shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {qrInvoice.epcQrDataUrl && (
              <div className="bg-white rounded-2xl p-4 flex flex-col items-center gap-2 border border-black/10">
                <img
                  src={qrInvoice.epcQrDataUrl}
                  alt={`QR transfer bancar ${qrInvoice.invoiceNo}`}
                  className="w-52 h-52 object-contain"
                />
                <span className="text-[11px] font-semibold text-[#48484A] text-center">
                  Scanează din aplicația bancară mobilă pentru completare automată IBAN, sumă și explicație
                </span>
              </div>
            )}

            <div className="tahoe-card-inner rounded-2xl p-3.5 space-y-2 text-xs tabular-nums">
              <div className="flex items-center justify-between gap-2">
                <span className="text-white/60">Beneficiar</span>
                <strong className="text-white text-right">{portal.supplier.companyName}</strong>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-white/60">IBAN</span>
                <div className="flex items-center gap-1.5 min-w-0">
                  <strong className="text-white truncate">{portal.supplier.companyIban}</strong>
                  <button
                    type="button"
                    onClick={() => handleCopy(portal.supplier.companyIban, 'qr-iban')}
                    aria-label="Copiază IBAN"
                    className="p-1 rounded-full tahoe-btn-secondary cursor-pointer shrink-0"
                  >
                    {copiedKey === 'qr-iban' ? (
                      <Check className="w-3 h-3 text-[#30D158]" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-white/60">Sumă exactă</span>
                <strong className="text-[#30D158] text-sm">
                  {qrInvoice.remainingAmount.toFixed(2)} {qrInvoice.currency}
                </strong>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-white/60">Referință plată</span>
                <strong className="text-white">Plata factura {qrInvoice.invoiceNo}</strong>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Smart Invoice Bilingual A4 Print Modal */}
      {printInvoice && portal && (
        <FinancePrintablePreviewModal
          open={true}
          badgeText={`${printInvoice.invoiceNo} · Document Fiscal`}
          onClose={() => setPrintInvoice(null)}
          data={{
            invoiceNo: printInvoice.invoiceNo,
            docType: printInvoice.docType,
            issueDate: printInvoice.issueDate,
            dueDate: printInvoice.dueDate,
            currency: printInvoice.currency,
            supplierName: portal.supplier.companyName,
            supplierVat: portal.supplier.companyCif,
            supplierRegCom: portal.supplier.companyRegCom,
            supplierAddress: portal.supplier.companyAddress,
            supplierIban: portal.supplier.companyIban,
            clientName: portal.client.name,
            clientVat: portal.client.vatCode,
            clientRegCom: printInvoice.clientRegCom,
            clientAddress: printInvoice.clientAddress,
            clientCity: printInvoice.clientCity,
            lines:
              Array.isArray(printInvoice.lines) && printInvoice.lines.length > 0
                ? printInvoice.lines
                : [
                    {
                      id: 'line-1',
                      description: `Transport rutier marfă · ${printInvoice.route} (${printInvoice.tripRef})`,
                      unit: 'cursa',
                      quantity: 1,
                      unitPrice: printInvoice.netAmount,
                      vatRate: printInvoice.vatPct,
                      total: printInvoice.grossTotal,
                    },
                  ],
            subtotal: printInvoice.netAmount,
            vatAmount: printInvoice.vatAmount,
            grossTotal: printInvoice.grossTotal,
            notes: printInvoice.notes,
            tripRef: printInvoice.tripRef,
            uitCode: printInvoice.uitCode,
          }}
        />
      )}
    </div>
  );
};

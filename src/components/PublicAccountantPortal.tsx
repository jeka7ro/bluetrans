import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Download,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Landmark,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import {
  apiFetchPublicAccountantPortal,
  buildPublicAccountantSagaXmlUrl,
  type PublicAccountantPortalPayload,
} from '../data/tmsSyncClient';
import { DynamicBrandLogo } from './DynamicBrandLogo';

interface PublicAccountantPortalProps {
  token: string;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

type AcctTab = 'emitted' | 'external' | 'bank' | 'vat_closing';

function formatDateRo(raw?: string | null): string {
  if (!raw) return '—';
  const m = String(raw).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : raw;
}

export const PublicAccountantPortal: React.FC<PublicAccountantPortalProps> = ({
  token,
  theme,
  onToggleTheme,
}) => {
  const [portal, setPortal] = useState<PublicAccountantPortalPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<AcctTab>('emitted');
  const [sagaMonth, setSagaMonth] = useState<string>(new Date().toISOString().slice(0, 7));

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    apiFetchPublicAccountantPortal(token)
      .then((res) => {
        if (cancelled) return;
        if (!res.ok || !res.portal) {
          setError(res.error || 'Linkul către Portalul Contabil nu este valid sau a fost dezactivat.');
        } else {
          setPortal(res.portal);
          if (res.portal.monthEndClosing?.monthKey) {
            setSagaMonth(res.portal.monthEndClosing.monthKey);
          }
        }
      })
      .catch(() => {
        if (!cancelled) setError('Nu s-a putut contacta serverul pentru datele de contabilitate.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <div
      data-theme={theme}
      className="min-h-screen tahoe-wallpaper text-[#f5f5f7] flex flex-col transition-colors duration-200"
    >
      <header className="tps-top-header tps-navy-header sticky top-0 z-40 w-full h-[74px] px-4 sm:px-6 border-b border-[var(--ui-separator)] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <DynamicBrandLogo height={36} compactMobileWordmark className="shrink-0" />
          <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#0A84FF]/15 text-[#64D2FF] border border-[#0A84FF]/30 whitespace-nowrap">
            <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            Portal Contabil &amp; SAGA
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Comută pe tema luminoasă' : 'Comută pe tema întunecată'}
          className="w-9 h-9 rounded-full tahoe-btn-secondary flex items-center justify-center cursor-pointer shrink-0"
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-300" aria-hidden="true" />
          ) : (
            <Moon className="w-4 h-4 text-slate-700" aria-hidden="true" />
          )}
        </button>
      </header>

      <main className="p-3 sm:p-6 max-w-7xl w-full mx-auto flex-1 flex flex-col gap-4 sm:gap-5">
        {loading && (
          <div className="my-auto mx-auto w-full max-w-md tahoe-glass rounded-[26px] p-6 text-center space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#64D2FF]">
              Se încarcă registrele contabile...
            </div>
          </div>
        )}

        {!loading && error && (
          <div className="my-auto mx-auto w-full max-w-md tahoe-glass rounded-[26px] p-6 text-center space-y-3 border border-rose-500/30">
            <AlertCircle className="w-9 h-9 text-rose-400 mx-auto" />
            <div className="text-base font-bold text-white">Acces indisponibil</div>
            <p className="text-xs text-white/70">{error}</p>
          </div>
        )}

        {!loading && portal && (
          <>
            {/* Supplier Header + SAGA Export Action */}
            <div className="apple-surface rounded-3xl p-5 border border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Building2 className="w-5 h-5 text-sky-400" />
                  <h1 className="text-lg font-bold text-white">{portal.supplier.companyName}</h1>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] bg-white/10 text-white/80">
                    CIF {portal.supplier.companyCif}
                  </span>
                </div>
                <p className="text-xs text-white/60">
                  Acces dedicat: <strong className="text-white/85">{portal.label}</strong> · Curs BNR referință: 1 EUR = {portal.bnrRateEur} RON
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="month"
                  value={sagaMonth}
                  onChange={(e) => setSagaMonth(e.target.value)}
                  className="apple-pill-control px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                />
                <a
                  href={buildPublicAccountantSagaXmlUrl(token, sagaMonth)}
                  download
                  className="apple-btn-prominent px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  Descarcă XML SAGA
                </a>
              </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="apple-surface rounded-2xl p-4 border border-white/10">
                <div className="text-[11px] uppercase tracking-wider text-white/55">Facturi Emise</div>
                <div className="mt-1 text-2xl font-bold text-white tabular-nums">{portal.emittedInvoices.length}</div>
              </div>
              <div className="apple-surface rounded-2xl p-4 border border-white/10">
                <div className="text-[11px] uppercase tracking-wider text-white/55">Facturi Externe (Intrări)</div>
                <div className="mt-1 text-2xl font-bold text-white tabular-nums">{portal.externalInvoices.length}</div>
              </div>
              <div className="apple-surface rounded-2xl p-4 border border-white/10">
                <div className="text-[11px] uppercase tracking-wider text-white/55">TVA Net Estimat (D300)</div>
                <div className="mt-1 text-2xl font-bold text-amber-400 tabular-nums">
                  {Number(portal.vatRadar?.netVatPayableRon || 0).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} RON
                </div>
              </div>
              <div className="apple-surface rounded-2xl p-4 border border-white/10">
                <div className="text-[11px] uppercase tracking-wider text-white/55">Pregătire Închidere Lună</div>
                <div className="mt-1 text-2xl font-bold text-emerald-400 tabular-nums">
                  {portal.monthEndClosing?.readinessPct ?? 100}%
                </div>
              </div>
            </div>

            {/* Segmented Tabs */}
            <div className="apple-segmented inline-flex flex-wrap p-1 rounded-2xl self-start gap-1">
              {[
                { id: 'emitted', label: `Facturi Emise (${portal.emittedInvoices.length})`, icon: FileText },
                { id: 'external', label: `Facturi Externe (${portal.externalInvoices.length})`, icon: FileCheck2 },
                { id: 'bank', label: `Extrase Bancare (${portal.bankStatements.length})`, icon: Landmark },
                { id: 'vat_closing', label: 'Radar TVA & Închidere', icon: ShieldCheck },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id as AcctTab)}
                    className={`apple-segmented-item px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ${
                      tab === t.id ? 'is-active' : ''
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {/* TAB 1: EMITTED */}
            {tab === 'emitted' && (
              <div className="apple-surface rounded-2xl border border-white/10 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="apple-subtle-band border-b border-white/10 text-[11px] uppercase text-white/55">
                        <th className="py-2.5 px-3">Număr / Tip</th>
                        <th className="py-2.5 px-3">Client / CUI</th>
                        <th className="py-2.5 px-3">Emitere / Scadență</th>
                        <th className="py-2.5 px-3">SPV e-Factura</th>
                        <th className="py-2.5 px-3 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {portal.emittedInvoices.map((inv) => (
                        <tr key={inv.invoiceNo} className="apple-row-hover">
                          <td className="py-2.5 px-3 font-bold text-white">{inv.invoiceNo}</td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-white">{inv.client}</div>
                            <div className="text-[11px] text-white/50">{inv.clientVat || '—'}</div>
                          </td>
                          <td className="py-2.5 px-3 text-white/75">
                            {formatDateRo(inv.issueDate)} → {formatDateRo(inv.dueDate)}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 rounded-full text-[10px] bg-white/10 text-white/80">
                              {inv.spvIndex ? `SPV #${inv.spvIndex}` : inv.spvStatus || 'netrimisa'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-white tabular-nums">
                            {Number(inv.grossTotal).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} {inv.currency}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 2: EXTERNAL */}
            {tab === 'external' && (
              <div className="apple-surface rounded-2xl border border-white/10 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="apple-subtle-band border-b border-white/10 text-[11px] uppercase text-white/55">
                        <th className="py-2.5 px-3">Nr. Factură</th>
                        <th className="py-2.5 px-3">Furnizor & CUI</th>
                        <th className="py-2.5 px-3">Categorie & Data</th>
                        <th className="py-2.5 px-3 text-right">TVA</th>
                        <th className="py-2.5 px-3 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {portal.externalInvoices.map((ext) => (
                        <tr key={ext.id} className="apple-row-hover">
                          <td className="py-2.5 px-3 font-bold text-white">{ext.invoiceNumber}</td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-white">{ext.supplierName}</div>
                            <div className="text-[11px] text-white/50">{ext.supplierCUI || '—'}</div>
                          </td>
                          <td className="py-2.5 px-3 text-white/75">
                            {ext.category} · {formatDateRo(ext.issueDate)}
                          </td>
                          <td className="py-2.5 px-3 text-right text-sky-400 tabular-nums">
                            {Number(ext.vatAmount).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} {ext.currency}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-white tabular-nums">
                            {Number(ext.total).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} {ext.currency}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 3: BANK */}
            {tab === 'bank' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {portal.bankBalancesStrip.map((b) => (
                    <div key={`${b.iban}_${b.currency}`} className="apple-surface rounded-2xl p-4 border border-white/10">
                      <div className="text-xs font-bold text-white">{b.bankName} ({b.currency})</div>
                      <div className="text-[11px] text-white/55">{b.iban}</div>
                      <div className="mt-2 text-lg font-bold text-emerald-400 tabular-nums">
                        {Number(b.closingBalance).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} {b.currency}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="apple-surface rounded-2xl border border-white/10 divide-y divide-white/10 text-xs">
                  {portal.bankStatements.map((s) => (
                    <div key={s.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-white mr-2">{s.bankName}</span>
                        <span className="text-white/60">{s.statementNumber} · {s.iban}</span>
                      </div>
                      <div className="font-semibold text-white tabular-nums">
                        Sold final: {Number(s.closingBalance).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} {s.currency} ({s.transactionsCount} op.)
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 4: VAT & CLOSING */}
            {tab === 'vat_closing' && (
              <div className="apple-surface rounded-2xl p-5 border border-white/10 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="rounded-2xl p-3.5 bg-white/[0.04] border border-white/10">
                    <div className="text-white/55">TVA Colectat</div>
                    <div className="text-lg font-bold text-white mt-1">
                      {Number(portal.vatRadar?.collectedVatRon || 0).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} RON
                    </div>
                  </div>
                  <div className="rounded-2xl p-3.5 bg-white/[0.04] border border-white/10">
                    <div className="text-white/55">TVA Deductibil Total</div>
                    <div className="text-lg font-bold text-sky-400 mt-1">
                      {Number(portal.vatRadar?.totalDeductibleVatRon || 0).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} RON
                    </div>
                  </div>
                  <div className="rounded-2xl p-3.5 bg-white/[0.04] border border-white/10">
                    <div className="text-white/55">TVA Net</div>
                    <div className="text-lg font-bold text-amber-400 mt-1">
                      {Number(portal.vatRadar?.netVatPayableRon || 0).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} RON
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  {(portal.monthEndClosing?.checks || []).map((chk) => (
                    <div key={chk.id} className="flex items-center gap-2.5 text-xs">
                      <CheckCircle2 className={`w-4 h-4 shrink-0 ${chk.passed ? 'text-emerald-400' : 'text-amber-400'}`} />
                      <span className="font-semibold text-white">{chk.title}:</span>
                      <span className="text-white/65">{chk.detail}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
};

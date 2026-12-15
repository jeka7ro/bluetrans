import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  BarChart3,
  Clock,
  ExternalLink,
  FileCheck2,
  Gauge,
  Mail,
  MessageCircle,
  Printer,
  Trash2,
} from 'lucide-react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  buildPublicClientPortalUrl,
  type ClientPaymentSpeedRow,
  type FinanceOverviewPayload,
  type MonthlyPnlRow,
  type ReceivableClientSummary,
} from '../data/tmsSyncClient';
import { CountryFlagBadge } from './CountryFlagBadge';

type PnlInnerTab = 'pnl' | 'receivables' | 'speed' | 'payments';
type EscalationFilter = 'all' | 'upcoming' | 'reminder' | 'confirm' | 'late_notice' | 'summons';

interface FinancePnlReceivablesViewProps {
  overview: FinanceOverviewPayload;
  canManageMoney: boolean;
  onOpenEmail: (opts: {
    kind: 'balance_confirm' | 'summons' | 'reminder';
    invoiceNo?: string;
    clientId?: string;
    clientName: string;
    clientVat?: string;
    defaultTo: string;
    subject: string;
  }) => void;
  onOpenStatementModal: (mode: 'balance_confirm' | 'summons', clientRow: ReceivableClientSummary) => void;
  onDeletePayment: (paymentId: string) => void;
  onOpenInvoiceDetail: (invoiceNo: string) => void;
}

function formatRon(val: number): string {
  const safe = Number.isFinite(val) ? val : 0;
  return `${safe.toLocaleString('ro-RO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })} RON`;
}

function formatDateRo(raw?: string): string {
  if (!raw) return '—';
  const m = String(raw).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : raw;
}

function resolveEscalationStage(row: ReceivableClientSummary): {
  key: Exclude<EscalationFilter, 'all'>;
  label: string;
  toneClass: string;
} {
  const days = Number(row.maxOverdueDays || 0);
  if (days >= 30 || row.escalationStage === 'summons') {
    return {
      key: 'summons',
      label: `Somație ≥ 30z (${days}z)`,
      toneClass: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
    };
  }
  if (days >= 16 || row.escalationStage === 'late_notice') {
    return {
      key: 'late_notice',
      label: `Notificare 16–29z (${days}z)`,
      toneClass: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
    };
  }
  if (days >= 8) {
    return {
      key: 'confirm',
      label: `Confirmare Sold 8–15z (${days}z)`,
      toneClass: 'bg-amber-500/15 text-amber-300 border-amber-400/25',
    };
  }
  if (days >= 1 || row.escalationStage === 'reminder') {
    return {
      key: 'reminder',
      label: `Reamintire 1–7z (${days}z)`,
      toneClass: 'bg-[#0A84FF]/15 text-[#64D2FF] border-[#0A84FF]/30',
    };
  }
  return {
    key: 'upcoming',
    label: 'În termen',
    toneClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25',
  };
}

export const FinancePnlReceivablesView: React.FC<FinancePnlReceivablesViewProps> = ({
  overview,
  canManageMoney,
  onOpenEmail,
  onOpenStatementModal,
  onDeletePayment,
  onOpenInvoiceDetail,
}) => {
  const [innerTab, setInnerTab] = useState<PnlInnerTab>('pnl');
  const [escalationFilter, setEscalationFilter] = useState<EscalationFilter>('all');
  const [speedFilter, setSpeedFilter] = useState<'all' | 'fast' | 'normal' | 'slow'>('all');
  const [pnlSortAsc, setPnlSortAsc] = useState(true);

  const monthlyPnl: MonthlyPnlRow[] = useMemo(() => {
    const base = Array.isArray(overview.monthlyPnl) ? [...overview.monthlyPnl] : [];
    return base.sort((a, b) => (pnlSortAsc ? a.monthIndex - b.monthIndex : b.monthIndex - a.monthIndex));
  }, [overview.monthlyPnl, pnlSortAsc]);

  const pnlTotals = overview.pnlTotals || {
    year: new Date().getFullYear(),
    revenueNetRon: monthlyPnl.reduce((s, m) => s + Number(m.revenueNetRon || 0), 0),
    revenueVatRon: monthlyPnl.reduce((s, m) => s + Number(m.revenueVatRon || 0), 0),
    directCostsRon: monthlyPnl.reduce((s, m) => s + Number(m.directCostsRon || 0), 0),
    driverExpensesNetRon: monthlyPnl.reduce((s, m) => s + Number(m.driverExpensesNetRon || 0), 0),
    totalExpensesNetRon: monthlyPnl.reduce((s, m) => s + Number(m.totalExpensesNetRon || 0), 0),
    operatingProfitNetRon: monthlyPnl.reduce((s, m) => s + Number(m.operatingProfitNetRon || 0), 0),
    profitMarginPct: 0,
    docsCount: monthlyPnl.reduce((s, m) => s + Number(m.docsCount || 0), 0),
  };

  const chartData = useMemo(
    () =>
      (overview.monthlyPnl || []).map((m) => ({
        luna: m.monthShort || m.monthLabel.slice(0, 3),
        VenituriNete: Math.round(Number(m.revenueNetRon || 0)),
        CheltuieliNete: Math.round(Number(m.totalExpensesNetRon || 0)),
        ProfitNet: Math.round(Number(m.operatingProfitNetRon || 0)),
      })),
    [overview.monthlyPnl]
  );

  const receivables = useMemo(() => {
    const rows = overview.receivablesByClient || [];
    if (escalationFilter === 'all') return rows;
    return rows.filter((r) => resolveEscalationStage(r).key === escalationFilter);
  }, [overview.receivablesByClient, escalationFilter]);

  const escalationCounts = useMemo(() => {
    const counts = { all: 0, upcoming: 0, reminder: 0, confirm: 0, late_notice: 0, summons: 0 };
    for (const r of overview.receivablesByClient || []) {
      counts.all += 1;
      counts[resolveEscalationStage(r).key] += 1;
    }
    return counts;
  }, [overview.receivablesByClient]);

  const speeds: ClientPaymentSpeedRow[] = useMemo(() => {
    const rows = overview.clientPaymentSpeeds || [];
    if (speedFilter === 'all') return rows;
    return rows.filter((s) => s.speedTier === speedFilter);
  }, [overview.clientPaymentSpeeds, speedFilter]);

  const speedCounts = useMemo(() => {
    const all = overview.clientPaymentSpeeds || [];
    return {
      all: all.length,
      fast: all.filter((s) => s.speedTier === 'fast').length,
      normal: all.filter((s) => s.speedTier === 'normal').length,
      slow: all.filter((s) => s.speedTier === 'slow').length,
    };
  }, [overview.clientPaymentSpeeds]);

  return (
    <div className="space-y-4">
      {/* Sub-navigation Apple Segmented Strip (Smart Invoice PnlSiCreantePage parity) */}
      <div className="apple-surface p-2 sm:p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="apple-segmented flex-wrap" role="tablist" aria-label="P&L Live și Creanțe">
          {(
            [
              { id: 'pnl', label: 'P&L Live (Profit & Pierdere)', icon: BarChart3 },
              {
                id: 'receivables',
                label: `Recuperare Creanțe (${overview.receivablesByClient?.length || 0})`,
                icon: AlertTriangle,
              },
              {
                id: 'speed',
                label: `Viteză Plată Clienți (${overview.clientPaymentSpeeds?.length || 0})`,
                icon: Gauge,
              },
              {
                id: 'payments',
                label: `Istoric Încasări (${overview.payments?.length || 0})`,
                icon: Banknote,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = innerTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-active={active ? 'true' : 'false'}
                onClick={() => setInnerTab(tab.id)}
                className="apple-segmented-item px-3"
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="text-[11.5px] text-white/60 tabular-nums px-2">
          Curs BNR: <strong className="text-white">1 EUR = {overview.bnrRateEur.toFixed(4)} RON</strong>
        </div>
      </div>

      {/* TAB 1: P&L LIVE (KPI + RECHARTS + 12-MONTH TABLE) */}
      {innerTab === 'pnl' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="apple-surface p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-white/50">
                Venituri Nete ({pnlTotals.year})
              </div>
              <div className="text-xl sm:text-2xl font-bold text-[#64D2FF] tabular-nums mt-1">
                {formatRon(pnlTotals.revenueNetRon)}
              </div>
              <div className="text-[11px] text-white/55 tabular-nums mt-1">
                {pnlTotals.docsCount} documente · TVA colectat: {formatRon(pnlTotals.revenueVatRon)}
              </div>
            </div>

            <div className="apple-surface p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-white/50">
                Cheltuieli &amp; Costuri Nete
              </div>
              <div className="text-xl sm:text-2xl font-bold text-amber-300 tabular-nums mt-1">
                {formatRon(pnlTotals.totalExpensesNetRon)}
              </div>
              <div className="text-[11px] text-white/55 tabular-nums mt-1">
                Cost curse: {formatRon(pnlTotals.directCostsRon)} · Șoferi: {formatRon(pnlTotals.driverExpensesNetRon)}
              </div>
            </div>

            <div className="apple-surface p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-white/50">
                Profit Operațional Net
              </div>
              <div
                className={`text-xl sm:text-2xl font-bold tabular-nums mt-1 ${
                  pnlTotals.operatingProfitNetRon >= 0 ? 'text-emerald-300' : 'text-rose-400'
                }`}
              >
                {pnlTotals.operatingProfitNetRon >= 0 ? '+' : ''}
                {formatRon(pnlTotals.operatingProfitNetRon)}
              </div>
              <div className="text-[11px] text-white/55 tabular-nums mt-1">
                Marjă netă: {pnlTotals.profitMarginPct.toFixed(1)}%
              </div>
            </div>

            <div className="apple-surface p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-white/50">
                Creanțe Restante / Total Deschis
              </div>
              <div className="text-xl sm:text-2xl font-bold text-rose-400 tabular-nums mt-1">
                {overview.kpis.totalOverdueEur.toLocaleString('ro-RO', { maximumFractionDigits: 0 })} €
              </div>
              <div className="text-[11px] text-white/55 tabular-nums mt-1">
                {overview.kpis.overdueInvoicesCount} restanțe · Colectare {overview.kpis.collectionRatePct.toFixed(1)}%
              </div>
            </div>
          </div>

          {/* Recharts Monthly Venituri vs Cheltuieli vs Profit Net */}
          <div className="apple-surface p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="text-sm font-bold text-white">
                  Evoluție Lunară P&amp;L ({pnlTotals.year} · RON echivalent BNR)
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium">
                <span className="inline-flex items-center gap-1.5 text-[#64D2FF]">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#007AFF]" />
                  Venituri nete
                </span>
                <span className="inline-flex items-center gap-1.5 text-amber-300">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#FF9F0A]" />
                  Cheltuieli nete
                </span>
                <span className="inline-flex items-center gap-1.5 text-emerald-300">
                  <span className="w-2.5 h-0.5 bg-[#30D158]" />
                  Profit net
                </span>
              </div>
            </div>

            <div className="w-full h-[270px] min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" vertical={false} />
                  <XAxis dataKey="luna" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#1c1c1e',
                      borderColor: 'rgba(255,255,255,0.14)',
                      borderRadius: '12px',
                      color: '#f5f5f7',
                      fontSize: '12px',
                    }}
                    formatter={(val: unknown) => `${Number(val || 0).toLocaleString('ro-RO')} RON`}
                  />
                  <Bar dataKey="VenituriNete" name="Venituri nete" fill="#007AFF" radius={[5, 5, 0, 0]} maxBarSize={26} />
                  <Bar dataKey="CheltuieliNete" name="Cheltuieli nete" fill="#FF9F0A" radius={[5, 5, 0, 0]} maxBarSize={26} />
                  <Line
                    type="monotone"
                    dataKey="ProfitNet"
                    name="Profit net"
                    stroke="#30D158"
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fill: '#30D158' }}
                    activeDot={{ r: 5 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 12-Month Breakdown Table */}
          <div className="apple-surface overflow-hidden">
            <div className="px-4 py-3 border-b border-white/10 apple-subtle-band flex items-center justify-between gap-2">
              <h3 className="text-xs sm:text-sm font-bold text-white">
                Defalcare Lunară P&amp;L ({pnlTotals.year})
              </h3>
              <button
                type="button"
                onClick={() => setPnlSortAsc((v) => !v)}
                className="apple-btn-glass h-7 px-3 text-[11px] font-medium cursor-pointer"
              >
                Luni: {pnlSortAsc ? 'Ian → Dec' : 'Dec → Ian'}
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-white/55 apple-subtle-band">
                    <th className="py-2.5 px-4">Lună</th>
                    <th className="py-2.5 px-3 text-center">Docs</th>
                    <th className="py-2.5 px-3 text-right">Venituri Nete</th>
                    <th className="py-2.5 px-3 text-right">Costuri Curse</th>
                    <th className="py-2.5 px-3 text-right">Bonuri Șoferi</th>
                    <th className="py-2.5 px-3 text-right">Total Cheltuieli</th>
                    <th className="py-2.5 px-3 text-right">Profit Net</th>
                    <th className="py-2.5 px-4 text-right">Marjă</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {monthlyPnl.map((m) => (
                    <tr key={m.monthKey} className="apple-row-hover">
                      <td className="py-2.5 px-4 font-semibold text-white">{m.monthLabel}</td>
                      <td className="py-2.5 px-3 text-center text-white/70">{m.docsCount}</td>
                      <td className="py-2.5 px-3 text-right font-semibold text-[#64D2FF]">
                        {formatRon(m.revenueNetRon)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-white/75">{formatRon(m.directCostsRon)}</td>
                      <td className="py-2.5 px-3 text-right text-white/75">{formatRon(m.driverExpensesNetRon)}</td>
                      <td className="py-2.5 px-3 text-right font-semibold text-amber-300">
                        {formatRon(m.totalExpensesNetRon)}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-bold ${
                          m.operatingProfitNetRon >= 0 ? 'text-emerald-300' : 'text-rose-400'
                        }`}
                      >
                        {m.operatingProfitNetRon >= 0 ? '+' : ''}
                        {formatRon(m.operatingProfitNetRon)}
                      </td>
                      <td className="py-2.5 px-4 text-right text-white/75">
                        {m.profitMarginPct.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: RECUPERARE CREANȚE & ESCALATION STAGES */}
      {innerTab === 'receivables' && (
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `Toți Clienții (${escalationCounts.all})` },
                { id: 'upcoming', label: `În termen (${escalationCounts.upcoming})` },
                { id: 'reminder', label: `Reamintire 1–7z (${escalationCounts.reminder})` },
                { id: 'confirm', label: `Confirmare Sold 8–15z (${escalationCounts.confirm})` },
                { id: 'late_notice', label: `Notificare 16–29z (${escalationCounts.late_notice})` },
                { id: 'summons', label: `Somație ≥ 30z (${escalationCounts.summons})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                data-filtered={escalationFilter === f.id ? 'true' : 'false'}
                onClick={() => setEscalationFilter(f.id)}
                className="apple-pill-control h-8 px-3 text-[11.5px] font-medium cursor-pointer"
              >
                {f.label}
              </button>
            ))}
          </div>

          {receivables.length === 0 ? (
            <div className="apple-surface p-8 text-center text-xs text-white/55">
              Niciun sold deschis în etapa selectată.
            </div>
          ) : (
            <div className="space-y-3">
              {receivables.map((row) => {
                const stage = resolveEscalationStage(row);
                const portalUrl = row.portalToken ? buildPublicClientPortalUrl(row.portalToken) : '';
                const waPhone = String(row.clientPhone || '').replace(/[^0-9]/g, '');
                const waHref = `https://wa.me/${waPhone}?text=${encodeURIComponent(
                  `Bună ziua ${row.clientName}, aveți un sold deschis de ${row.totalOpenEur.toFixed(2)} EUR (${row.openInvoices.length} facturi).${portalUrl ? ` Link Portal Plăți: ${portalUrl}` : ''}`
                )}`;
                return (
                  <div key={row.clientKey} className="apple-surface p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm sm:text-base font-bold text-white">{row.clientName}</span>
                          {row.clientCountry && <CountryFlagBadge code={row.clientCountry} />}
                          <span className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold border ${stage.toneClass}`}>
                            {stage.label}
                          </span>
                          {row.creditLimitExceeded && (
                            <span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-rose-500/15 text-rose-300 border border-rose-400/30">
                              Limită depășită
                            </span>
                          )}
                        </div>
                        <div className="text-[11.5px] text-white/60 tabular-nums">
                          {row.clientVat || 'Fără CUI'} · {row.openInvoices.length} facturi deschise · Total:{' '}
                          <strong className="text-white">{row.totalOpenEur.toFixed(2)} EUR</strong> (
                          {row.totalOpenRon.toFixed(0)} RON BNR) · Scor plată:{' '}
                          <strong className="text-[#64D2FF]">{row.paymentSpeedScore}/100</strong>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenStatementModal('balance_confirm', row)}
                          className="apple-btn-glass h-8 px-3 text-[11.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <FileCheck2 className="w-3.5 h-3.5 text-[#64D2FF]" />
                          Confirmare Sold PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenStatementModal('summons', row)}
                          className="apple-btn-destructive-soft h-8 px-3 text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Somație PDF
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onOpenEmail({
                              kind: stage.key === 'summons' || stage.key === 'late_notice' ? 'summons' : 'balance_confirm',
                              clientId: row.clientId,
                              clientName: row.clientName,
                              clientVat: row.clientVat,
                              defaultTo: row.clientEmail,
                              subject:
                                stage.key === 'summons'
                                  ? `Somație de plată — Sold ${row.totalOpenEur.toFixed(2)} EUR`
                                  : `Confirmare de sold & Extras de cont — ${row.clientName}`,
                            })
                          }
                          className="apple-btn-glass h-8 px-3 text-[11.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          Email
                        </button>
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="apple-btn-glass h-8 px-2.5 text-[11.5px] font-medium inline-flex items-center gap-1 text-emerald-400"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          WA
                        </a>
                        {portalUrl && (
                          <a
                            href={portalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="apple-btn-glass h-8 w-8 inline-flex items-center justify-center"
                            title="Deschide Portal Client"
                            aria-label={`Portal ${row.clientName}`}
                          >
                            <ExternalLink className="w-3.5 h-3.5 text-[#64D2FF]" />
                          </a>
                        )}
                      </div>
                    </div>

                    {/* Open invoices inside client receivable card */}
                    <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/10">
                      {row.openInvoices.map((inv) => (
                        <button
                          key={inv.invoiceNo}
                          type="button"
                          onClick={() => onOpenInvoiceDetail(inv.invoiceNo)}
                          className="apple-pill-control h-7 px-2.5 text-[11px] tabular-nums inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <span className="font-bold text-white">{inv.invoiceNo}</span>
                          <span className={inv.isOverdue ? 'text-rose-400 font-semibold' : 'text-white/65'}>
                            {inv.remainingAmount.toFixed(2)} {inv.currency}
                            {inv.isOverdue ? ` (+${Math.abs(inv.daysDelta)}z)` : ''}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: VITEZĂ PLATĂ CLIENȚI */}
      {innerTab === 'speed' && (
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `Toți (${speedCounts.all})` },
                { id: 'fast', label: `Rapid ≤ 7z (${speedCounts.fast})` },
                { id: 'normal', label: `Normal 8–21z (${speedCounts.normal})` },
                { id: 'slow', label: `Lent > 21z (${speedCounts.slow})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                data-filtered={speedFilter === f.id ? 'true' : 'false'}
                onClick={() => setSpeedFilter(f.id)}
                className="apple-pill-control h-8 px-3 text-[11.5px] font-medium cursor-pointer"
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="apple-surface overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-white/55 apple-subtle-band">
                    <th className="py-2.5 px-4">Client</th>
                    <th className="py-2.5 px-3 text-center">Viteză Medie</th>
                    <th className="py-2.5 px-3 text-center">La Termen %</th>
                    <th className="py-2.5 px-3 text-center">Plătite / Deschise / Restante</th>
                    <th className="py-2.5 px-4 text-right">Total Facturat / Sold</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {speeds.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-white/55">
                        Niciun client în această categorie.
                      </td>
                    </tr>
                  ) : (
                    speeds.map((s) => (
                      <tr key={s.clientKey} className="apple-row-hover">
                        <td className="py-2.5 px-4">
                          <div className="font-semibold text-white">{s.clientName}</div>
                          <div className="text-[11px] text-white/50">{s.clientVat || 'Fără CUI'}</div>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                              s.speedTier === 'fast'
                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25'
                                : s.speedTier === 'normal'
                                  ? 'bg-[#0A84FF]/15 text-[#64D2FF] border-[#0A84FF]/30'
                                  : 'bg-rose-500/15 text-rose-300 border-rose-400/30'
                            }`}
                          >
                            <Clock className="w-3 h-3" />
                            {s.hasPaidHistory ? `${s.avgDaysToPay} zile` : 'Fără istoric'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center font-semibold text-white">
                          {s.onTimeRatePct.toFixed(0)}%
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span className="text-emerald-300 font-semibold">{s.paidInvoicesCount}</span>
                          {' / '}
                          <span className="text-white/80">{s.openInvoicesCount}</span>
                          {' / '}
                          <span className={s.overdueInvoicesCount > 0 ? 'text-rose-400 font-bold' : 'text-white/55'}>
                            {s.overdueInvoicesCount}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <div className="font-semibold text-white">{formatRon(s.totalBilledRon)}</div>
                          {s.openBalanceRon > 0 && (
                            <div className="text-[11px] text-amber-300">Sold: {formatRon(s.openBalanceRon)}</div>
                          )}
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

      {/* TAB 4: ISTORIC ÎNCASĂRI */}
      {innerTab === 'payments' && (
        <div className="apple-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs tabular-nums">
              <thead>
                <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-white/55 apple-subtle-band">
                  <th className="py-2.5 px-4">Data Plății</th>
                  <th className="py-2.5 px-3">Factură &amp; Client</th>
                  <th className="py-2.5 px-3">Metodă / Referință</th>
                  <th className="py-2.5 px-3 text-right">Sumă Încasată</th>
                  <th className="py-2.5 px-3 text-right">Echivalent RON</th>
                  <th className="py-2.5 px-4 text-right">Acțiune</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {(overview.payments || []).length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-white/55">
                      Nu există încă încasări înregistrate.
                    </td>
                  </tr>
                ) : (
                  overview.payments.map((p) => (
                    <tr key={p.id} className="apple-row-hover">
                      <td className="py-2.5 px-4 font-medium text-white">{formatDateRo(p.paidAt)}</td>
                      <td className="py-2.5 px-3">
                        <button
                          type="button"
                          onClick={() => onOpenInvoiceDetail(p.invoiceNo)}
                          className="font-bold text-[#64D2FF] hover:underline cursor-pointer"
                        >
                          {p.invoiceNo}
                        </button>
                        <div className="text-[11px] text-white/60">{p.clientName}</div>
                      </td>
                      <td className="py-2.5 px-3 text-white/75">
                        {p.method} {p.reference ? `· ${p.reference}` : ''}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-emerald-300">
                        +{p.amount.toFixed(2)} {p.currency}
                      </td>
                      <td className="py-2.5 px-3 text-right text-white/80">{formatRon(p.amountRon)}</td>
                      <td className="py-2.5 px-4 text-right">
                        {canManageMoney && (
                          <button
                            type="button"
                            onClick={() => onDeletePayment(p.id)}
                            className="apple-btn-glass w-8 h-8 inline-flex items-center justify-center text-rose-400 cursor-pointer"
                            title="Anulează încasare"
                            aria-label={`Anulează încasare ${p.invoiceNo}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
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
};

export default FinancePnlReceivablesView;

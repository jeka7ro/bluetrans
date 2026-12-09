import React, { useMemo, useState } from 'react';
import {
  Activity,
  Building2,
  CheckCircle2,
  FileSpreadsheet,
  Landmark,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react';
import type { AnafBilantYear, ClientVerificationReport } from '../data/tmsSyncClient';

function fmtNum(val: number | null | undefined, unit: 'RON' | 'K_RON' = 'RON'): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—';
  const scaled = unit === 'K_RON' ? val / 1000 : val;
  const abs = Math.abs(scaled);
  const rounded = unit === 'K_RON'
    ? abs >= 10
      ? Math.round(abs).toLocaleString('ro-RO')
      : abs.toFixed(1).replace('.', ',')
    : Math.round(abs).toLocaleString('ro-RO');
  return scaled < 0 ? `(${rounded})` : rounded;
}

export function fmtCompactRon(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—';
  const abs = Math.abs(val);
  const sign = val < 0 ? '−' : '';
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(2).replace('.', ',')} mld. RON`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(2).replace('.', ',')} mil. RON`;
  if (abs >= 10_000) return `${sign}${Math.round(abs / 1000).toLocaleString('ro-RO')} mii RON`;
  return `${sign}${Math.round(abs).toLocaleString('ro-RO')} RON`;
}

function fmtDateRoShort(iso?: string | null): string {
  if (!iso) return '—';
  const d = String(iso).slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(d)) {
    const [y, m, day] = d.split('-');
    return `${day}.${m}.${y}`;
  }
  return iso;
}

export function pctDelta(curr: number | null | undefined, prev: number | null | undefined): string | null {
  if (curr === null || curr === undefined || prev === null || prev === undefined) return null;
  if (!Number.isFinite(curr) || !Number.isFinite(prev) || prev === 0) return null;
  const pct = Math.round(((curr - prev) / Math.abs(prev)) * 100);
  return `${pct > 0 ? '+' : ''}${pct}%`;
}

function clampPct(v: number, min = 3, max = 97): number {
  return Math.max(min, Math.min(max, v));
}

export const CompanyExecutiveSummarySection: React.FC<{ report: ClientVerificationReport }> = ({
  report,
}) => {
  const latest = report.anafBilantYears[0] || null;
  const anaf = report.anafGeneral;
  const caenCode = anaf?.codCaen || latest?.caenCode || report.euRegistry?.caenCode || report.summary?.caenCode;
  const caenDesc = latest?.caenDesc || report.euRegistry?.caenDesc || report.summary?.caenDesc;
  const foundedIso = anaf?.dataInregistrare || report.euRegistry?.foundedDate || report.gleif?.creationDate;
  const foundedYear = foundedIso ? Number(String(foundedIso).slice(0, 4)) : NaN;
  const ageYears = Number.isFinite(foundedYear) && foundedYear > 1900 ? Math.max(0, new Date().getFullYear() - foundedYear) : null;

  const totalAssets = latest
    ? (latest.totalAssetsRon ?? ((latest.fixedAssetsRon || 0) + (latest.currentAssetsRon || 0)))
    : 0;
  const cashCoverPct =
    latest && latest.debtsRon && latest.debtsRon > 0 && latest.cashAndBanksRon !== null
      ? Math.round((latest.cashAndBanksRon / latest.debtsRon) * 100)
      : null;

  const netMarginVal = latest?.netMarginPct ?? null;
  const isMarginLow = netMarginVal !== null && netMarginVal < 2;
  const hasNegEquity = latest?.equityRon !== null && latest?.equityRon !== undefined && latest.equityRon < 0;

  return (
    <div className="space-y-3 text-xs">
      {/* 01 · Pe scurt */}
      <div className="tahoe-card-inner rounded-2xl p-3.5 sm:p-4 border border-white/10 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#64D2FF]">
            01 · Pe scurt &amp; Diagnostic Raport
          </div>
          <div className="text-[10.5px] text-white/60 tabular-nums">
            {report.anafBilantYears.length > 0
              ? `Bilanțuri depuse: ${report.anafBilantYears.length} (${report.anafBilantYears[report.anafBilantYears.length - 1]?.year}–${report.anafBilantYears[0]?.year})`
              : 'Surse oficiale live'}
          </div>
        </div>

        <p className="text-[12px] text-white/85 leading-relaxed">
          <strong className="text-white">
            {anaf?.denumire || report.vies?.name || report.euRegistry?.legalName || report.inputName}
          </strong>{' '}
          {anaf?.formaJuridica ? `este o ${anaf.formaJuridica.toLowerCase()} ` : ''}
          {anaf?.localitate || anaf?.judet
            ? `din ${[anaf.localitate, anaf.judet].filter(Boolean).join(', ')}`
            : ''}
          {foundedIso ? `, înregistrată fiscal pe ${fmtDateRoShort(foundedIso)}` : ''}
          {ageYears !== null ? ` (${ageYears} ani vechime)` : ''}.
          {caenCode ? ` Activitate principală: CAEN ${caenCode}${caenDesc ? ` — ${caenDesc}` : ''}.` : ''}
          {latest
            ? ` Bilanțul pentru ${latest.year} indică o cifră de afaceri de ${fmtCompactRon(latest.turnoverRon)} și un rezultat net de ${fmtCompactRon(latest.netProfitRon)}.`
            : ''}
        </p>

        {latest && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
            <div
              className={`rounded-xl px-3 py-2 border ${
                isMarginLow || (latest.netProfitRon ?? 0) < 0
                  ? 'bg-amber-500/10 border-amber-500/30'
                  : 'bg-emerald-500/10 border-emerald-500/30'
              }`}
            >
              <div className="font-extrabold text-white flex items-center gap-1.5">
                {(latest.netProfitRon ?? 0) < 0 || isMarginLow ? (
                  <TrendingDown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                ) : (
                  <TrendingUp className="w-3.5 h-3.5 text-[#30D158] shrink-0" />
                )}
                <span>
                  {(latest.netProfitRon ?? 0) < 0
                    ? `Pierdere netă raportată în ${latest.year}`
                    : isMarginLow
                      ? 'Marja netă este sub 2%'
                      : `Marjă netă sănătoasă (${netMarginVal}%)`}
                </span>
              </div>
              <div className="text-[11px] text-white/75 mt-0.5 tabular-nums">
                {latest.netProfitRon !== null && latest.netProfitRon < 0
                  ? `Pierdere de ${fmtCompactRon(Math.abs(latest.netProfitRon))} la venituri totale de ${fmtCompactRon(latest.totalRevenueRon)}.`
                  : netMarginVal !== null
                    ? `${netMarginVal}% în ${latest.year}: din fiecare 100 RON vânduți rămân ~${Math.max(0, netMarginVal).toFixed(1)} RON profit.`
                    : `Cifră de afaceri ${fmtCompactRon(latest.turnoverRon)}.`}
              </div>
            </div>

            <div
              className={`rounded-xl px-3 py-2 border ${
                hasNegEquity
                  ? 'bg-rose-500/10 border-rose-500/30'
                  : totalAssets > 0 && (latest.debtRatioPct ?? 0) < 75
                    ? 'bg-emerald-500/10 border-emerald-500/30'
                    : 'bg-amber-500/10 border-amber-500/30'
              }`}
            >
              <div className="font-extrabold text-white flex items-center gap-1.5">
                <Landmark className="w-3.5 h-3.5 text-[#64D2FF] shrink-0" />
                <span>
                  {hasNegEquity
                    ? 'Capitalurile proprii sunt negative'
                    : `Capitaluri proprii de ${fmtCompactRon(latest.equityRon)}`}
                </span>
              </div>
              <div className="text-[11px] text-white/75 mt-0.5 tabular-nums">
                Datorii totale de {fmtCompactRon(latest.debtsRon)} vs. capitaluri de {fmtCompactRon(latest.equityRon)}
                {cashCoverPct !== null ? `. Casa și băncile acoperă ${cashCoverPct}% din datorii.` : '.'}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 02 · Sănătate financiară (3 indicatori) + 06 Risc Insolvență Altman Z */}
      {latest && (
        <FinancialHealthAndAltmanSection years={report.anafBilantYears} />
      )}

      {/* Situația completă la ANAF (Fiscal + Reactivări + TVA) */}
      {anaf?.found && (
        <div className="tahoe-card-inner rounded-2xl p-3.5 border border-white/10 space-y-2">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#64D2FF]">
            Situația Fiscală Oficială la ANAF
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-[11px]">
            <div className="rounded-xl bg-white/5 px-3 py-2 border border-white/10">
              <div className="text-white/55">Stare la ANAF</div>
              <div
                className={`font-extrabold mt-0.5 ${
                  anaf.inactivFiscal ? 'text-rose-300' : 'text-[#30D158]'
                }`}
              >
                {anaf.inactivFiscal ? 'Inactivă fiscal' : 'Activă'}
              </div>
              {(anaf.dataInactivare || anaf.dataReactivare || anaf.dataRadiere) && (
                <div className="text-[10px] text-white/65 mt-0.5">
                  {[
                    anaf.dataInactivare ? `inactivată ${fmtDateRoShort(anaf.dataInactivare)}` : '',
                    anaf.dataReactivare ? `reactivată ${fmtDateRoShort(anaf.dataReactivare)}` : '',
                    anaf.dataRadiere ? `radiată ${fmtDateRoShort(anaf.dataRadiere)}` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              )}
            </div>

            <div className="rounded-xl bg-white/5 px-3 py-2 border border-white/10">
              <div className="text-white/55">Înregistrare TVA</div>
              <div
                className={`font-extrabold mt-0.5 ${
                  anaf.platitorTva ? 'text-[#30D158]' : 'text-amber-300'
                }`}
              >
                {anaf.platitorTva === true
                  ? 'Plătitor TVA'
                  : anaf.platitorTva === false
                    ? 'Neplătitor TVA'
                    : 'Nedeterminat'}
              </div>
              {anaf.perioadeTva?.[0]?.start && (
                <div className="text-[10px] text-white/65 mt-0.5 tabular-nums">
                  din {fmtDateRoShort(anaf.perioadeTva[0].start)}
                </div>
              )}
            </div>

            <div className="rounded-xl bg-white/5 px-3 py-2 border border-white/10">
              <div className="text-white/55">TVA la încasare &amp; Split</div>
              <div className="font-extrabold text-white mt-0.5">
                {anaf.tvaLaIncasare ? 'TVA încasare: Da' : 'Nu aplică TVA încasare'}
              </div>
              <div className="text-[10px] text-white/65 mt-0.5">
                Split TVA: {anaf.splitTva ? 'Activ' : 'Nu figurează'}
              </div>
            </div>

            <div className="rounded-xl bg-white/5 px-3 py-2 border border-white/10">
              <div className="text-white/55">RO e-Factura</div>
              <div
                className={`font-extrabold mt-0.5 ${
                  anaf.roEFactura ? 'text-[#30D158]' : 'text-white/75'
                }`}
              >
                {anaf.roEFactura === true
                  ? 'Înscris activ'
                  : anaf.roEFactura === false
                    ? 'Neînscris'
                    : '—'}
              </div>
              <div className="text-[10px] text-white/65 mt-0.5 truncate" title={anaf.organFiscal}>
                {anaf.organFiscal || 'ANAF'}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const FinancialHealthAndAltmanSection: React.FC<{ years: AnafBilantYear[] }> = ({
  years,
}) => {
  const [selectedYearIdx, setSelectedYearIdx] = useState(0);
  const activeYear = years[selectedYearIdx] || years[0];
  if (!activeYear) return null;

  const netMargin = activeYear.netMarginPct ?? 0;
  const liquidity =
    activeYear.currentLiquidity ??
    (activeYear.debtsRon && activeYear.debtsRon > 0 && activeYear.currentAssetsRon !== null
      ? Math.round((activeYear.currentAssetsRon / activeYear.debtsRon) * 100) / 100
      : null);
  const totalAssets =
    activeYear.totalAssetsRon ??
    ((activeYear.fixedAssetsRon || 0) + (activeYear.currentAssetsRon || 0) + (activeYear.prepaidExpensesRon || 0));
  const debtRatio =
    activeYear.debtRatioPct ??
    (totalAssets > 0 && activeYear.debtsRon !== null
      ? Math.round((activeYear.debtsRon / totalAssets) * 100)
      : null);

  const marginTrackPct = clampPct(((netMargin - -5) / (15 - -5)) * 100);
  const liqTrackPct = clampPct((((liquidity ?? 0) - 0) / 2.5) * 100);
  const debtTrackPct = clampPct((((debtRatio ?? 0) - 0) / 150) * 100);

  const zObj = activeYear.altmanZ;
  const zPosPct = zObj ? clampPct(((zObj.score + 1.5) / (5 - -1.5)) * 100) : 50;

  return (
    <div className="space-y-3 text-xs">
      {/* 3 Sănătate Financiară Cards */}
      <div className="tahoe-card-inner rounded-2xl p-3.5 sm:p-4 border border-white/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#64D2FF]">
              02 · Sănătate Financiară (3 indicatori · {activeYear.year})
            </div>
            <div className="text-[10.5px] text-white/60">
              Calculați exact din cifrele oficiale depuse la Ministerul Finanțelor față de pragurile de echilibru.
            </div>
          </div>
          {years.length > 1 && (
            <div className="flex flex-wrap gap-1">
              {years.map((y, idx) => (
                <button
                  key={y.year}
                  type="button"
                  onClick={() => setSelectedYearIdx(idx)}
                  className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold cursor-pointer tabular-nums border transition ${
                    idx === selectedYearIdx
                      ? 'bg-[#0A84FF] border-[#0A84FF] text-white'
                      : 'tahoe-card-inner border-white/15 text-white/75 hover:text-white'
                  }`}
                >
                  {y.year}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {/* Marjă netă */}
          <div className="rounded-xl bg-white/5 p-3 border border-white/10 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-white/80">Marjă netă</span>
              <span className="text-lg font-black text-white tabular-nums">
                {activeYear.netMarginPct !== null ? `${activeYear.netMarginPct}%` : '—'}
              </span>
            </div>
            <div className="relative h-2 rounded-full bg-white/10 overflow-visible">
              <div
                className={`h-full rounded-full ${
                  netMargin >= 5 ? 'bg-[#30D158]' : netMargin >= 2 ? 'bg-[#FF9F0A]' : 'bg-rose-400'
                }`}
                style={{ width: `${marginTrackPct}%` }}
              />
            </div>
            <div className="flex justify-between text-[9.5px] text-white/50 tabular-nums">
              <span>−5%</span>
              <span>2% (prag)</span>
              <span>15%+</span>
            </div>
            <p className="text-[10.5px] text-white/65 leading-snug">
              Profit net ÷ cifra de afaceri. Sub 2% e subțire: aproape tot ce intră acoperă cheltuieli.
            </p>
          </div>

          {/* Lichiditate curentă */}
          <div className="rounded-xl bg-white/5 p-3 border border-white/10 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-white/80">Lichiditate curentă</span>
              <span className="text-lg font-black text-white tabular-nums">
                {liquidity !== null ? liquidity.toFixed(2).replace('.', ',') : '—'}
              </span>
            </div>
            <div className="relative h-2 rounded-full bg-white/10 overflow-visible">
              <div
                className={`h-full rounded-full ${
                  (liquidity ?? 0) >= 1.2
                    ? 'bg-[#30D158]'
                    : (liquidity ?? 0) >= 0.8
                      ? 'bg-[#FF9F0A]'
                      : 'bg-rose-400'
                }`}
                style={{ width: `${liqTrackPct}%` }}
              />
            </div>
            <div className="flex justify-between text-[9.5px] text-white/50 tabular-nums">
              <span>0</span>
              <span>1,0 (acoperire)</span>
              <span>2,0+</span>
            </div>
            <p className="text-[10.5px] text-white/65 leading-snug">
              Active circulante ÷ datorii. Sub 1,0 arată că activele pe termen scurt nu acoperă datoriile totale.
            </p>
          </div>

          {/* Grad de îndatorare */}
          <div className="rounded-xl bg-white/5 p-3 border border-white/10 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-white/80">Grad de îndatorare</span>
              <span className="text-lg font-black text-white tabular-nums">
                {debtRatio !== null ? `${Math.round(debtRatio)}%` : '—'}
              </span>
            </div>
            <div className="relative h-2 rounded-full bg-white/10 overflow-visible">
              <div
                className={`h-full rounded-full ${
                  (debtRatio ?? 0) <= 65
                    ? 'bg-[#30D158]'
                    : (debtRatio ?? 0) <= 95
                      ? 'bg-[#FF9F0A]'
                      : 'bg-rose-400'
                }`}
                style={{ width: `${debtTrackPct}%` }}
              />
            </div>
            <div className="flex justify-between text-[9.5px] text-white/50 tabular-nums">
              <span>20%</span>
              <span>75%</span>
              <span>100%+</span>
            </div>
            <p className="text-[10.5px] text-white/65 leading-snug">
              Datorii ÷ total active. Peste 100% indică capitaluri proprii erodate/negative finanțate prin datorii.
            </p>
          </div>
        </div>
      </div>

      {/* Risc de insolvență Altman Z' */}
      {zObj && (
        <div className="tahoe-card-inner rounded-2xl p-3.5 sm:p-4 border border-white/10 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#0A84FF] shrink-0" />
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-white">
                  Risc de Insolvență · Scor Altman Z&apos; ({activeYear.year})
                </div>
                <div className="text-[10.5px] text-white/60">
                  Sub 1,23 = risc ridicat · 1,23–2,90 = zonă gri · peste 2,90 = situație solidă (model statistic pe active totale de{' '}
                  {fmtCompactRon(totalAssets)}).
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xl font-black text-white tabular-nums">
                Z = {zObj.score.toFixed(2).replace('.', ',')}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold border ${
                  zObj.level === 'RIDICAT'
                    ? 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                    : zObj.level === 'MODERAT'
                      ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                      : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                }`}
              >
                Risc {zObj.level.toLowerCase()}
              </span>
            </div>
          </div>

          <div className="relative h-2.5 rounded-full bg-white/10 overflow-hidden flex">
            <div className="h-full bg-rose-500/45" style={{ width: '42%' }} />
            <div className="h-full bg-amber-400/45" style={{ width: '26%' }} />
            <div className="h-full bg-emerald-500/45" style={{ width: '32%' }} />
            <div
              className="absolute top-0 bottom-0 w-1.5 bg-white shadow ring-2 ring-[#0A84FF] rounded-full"
              style={{ left: `calc(${zPosPct}% - 3px)` }}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[10.5px] pt-1">
            {[
              { code: 'X1 · Capital de lucru', val: zObj.x1, desc: '(Circulante − Datorii) / Activ' },
              { code: 'X2 · Rezultat net', val: zObj.x2, desc: 'Rezultat net / Activ' },
              { code: 'X3 · Rezultat brut', val: zObj.x3, desc: 'Rezultat brut / Activ' },
              { code: 'X4 · Capitaluri', val: zObj.x4, desc: 'Capitaluri / Datorii' },
              { code: 'X5 · Rotația activelor', val: zObj.x5, desc: 'Cifră afaceri / Activ' },
            ].map((item) => (
              <div key={item.code} className="rounded-xl bg-white/5 px-2.5 py-1.5 border border-white/10">
                <div className="text-white/60 truncate">{item.code}</div>
                <div className="font-extrabold text-white tabular-nums mt-0.5">
                  {item.val.toFixed(2).replace('.', ',')}
                </div>
                <div className="text-[9.5px] text-white/45 truncate">{item.desc}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export const FinancialChartsAndStatementsSection: React.FC<{
  years: AnafBilantYear[];
}> = ({ years }) => {
  const [unit, setUnit] = useState<'RON' | 'K_RON'>('RON');
  const sortedAsc = useMemo(() => [...years].sort((a, b) => a.year - b.year), [years]);
  const [focusYearIdx, setFocusYearIdx] = useState(0);
  const focusYear = years[focusYearIdx] || years[0];

  if (years.length === 0 || !focusYear) return null;

  const maxBar = Math.max(
    1,
    ...sortedAsc.map((y) =>
      Math.max(y.turnoverRon || 0, y.totalRevenueRon || 0, y.totalExpensesRon || 0)
    )
  );

  const totalAssetMix = Math.max(
    1,
    (focusYear.fixedAssetsRon || 0) +
      (focusYear.receivablesRon || 0) +
      (focusYear.inventoryRon || 0) +
      (focusYear.cashAndBanksRon || 0)
  );

  const debtPlusPosEq = Math.max(
    1,
    Math.max(0, focusYear.equityRon || 0) + Math.max(0, focusYear.debtsRon || 0)
  );

  const statementGroups: Array<{
    title: string;
    rows: Array<{
      label: string;
      get: (y: AnafBilantYear) => number | null | undefined;
      isPct?: boolean;
      isCount?: boolean;
      highlight?: boolean;
    }>;
  }> = [
    {
      title: 'Rezultatul anului',
      rows: [
        { label: 'Cifra de afaceri netă', get: (y) => y.turnoverRon, highlight: true },
        { label: 'Venituri totale', get: (y) => y.totalRevenueRon },
        { label: 'Cheltuieli totale', get: (y) => y.totalExpensesRon },
        { label: 'Profit / (Pierdere) brută', get: (y) => y.grossProfitRon },
        { label: 'Profit / (Pierdere) netă', get: (y) => y.netProfitRon, highlight: true },
      ],
    },
    {
      title: 'Ce deține firma (Activ)',
      rows: [
        { label: 'Active imobilizate — total', get: (y) => y.fixedAssetsRon },
        { label: 'Active circulante — total', get: (y) => y.currentAssetsRon },
        { label: 'Stocuri', get: (y) => y.inventoryRon },
        { label: 'Creanțe', get: (y) => y.receivablesRon },
        { label: 'Casa și conturi la bănci', get: (y) => y.cashAndBanksRon },
        { label: 'Cheltuieli în avans', get: (y) => y.prepaidExpensesRon },
      ],
    },
    {
      title: 'Datorii și capitaluri (Pasiv)',
      rows: [
        { label: 'Datorii totale', get: (y) => y.debtsRon, highlight: true },
        { label: 'Capitaluri — total', get: (y) => y.equityRon, highlight: true },
        { label: 'Capital subscris vărsat', get: (y) => y.paidCapitalRon },
        { label: 'Provizioane', get: (y) => y.provisionsRon },
        { label: 'Venituri în avans', get: (y) => y.deferredIncomeRon },
      ],
    },
    {
      title: 'Oameni & Indicatori',
      rows: [
        { label: 'Număr mediu de salariați', get: (y) => y.employeesAvg, isCount: true },
        { label: 'Grad de îndatorare (%)', get: (y) => y.debtRatioPct, isPct: true },
        { label: 'Marjă netă (%)', get: (y) => y.netMarginPct, isPct: true },
      ],
    },
  ];

  return (
    <div className="space-y-3 text-xs">
      {/* Multi-year Bar Chart + 3 Breakdown Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="tahoe-card-inner rounded-2xl p-3.5 border border-white/10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#64D2FF]">
                Venituri, Cheltuieli &amp; Cifră de Afaceri
              </div>
              <div className="text-[10.5px] text-white/60">
                Evoluția comparată pe anii fiscali depuși ({sortedAsc[0].year}–{sortedAsc[sortedAsc.length - 1].year})
              </div>
            </div>
            <div className="flex items-center gap-2 text-[10px]">
              <span className="inline-flex items-center gap-1 text-white/75">
                <span className="w-2 h-2 rounded-sm bg-[#0A84FF]" /> Cifră Afaceri
              </span>
              <span className="inline-flex items-center gap-1 text-white/75">
                <span className="w-2 h-2 rounded-sm bg-[#30D158]" /> Venituri
              </span>
              <span className="inline-flex items-center gap-1 text-white/75">
                <span className="w-2 h-2 rounded-sm bg-[#FF9F0A]" /> Cheltuieli
              </span>
            </div>
          </div>

          <div className="grid grid-cols-6 gap-2 items-end h-36 pt-3 pb-1 border-b border-white/10">
            {sortedAsc.map((yr) => {
              const caH = Math.max(4, Math.round(((yr.turnoverRon || 0) / maxBar) * 100));
              const revH = Math.max(4, Math.round(((yr.totalRevenueRon || 0) / maxBar) * 100));
              const expH = Math.max(4, Math.round(((yr.totalExpensesRon || 0) / maxBar) * 100));
              return (
                <div key={yr.year} className="flex flex-col items-center h-full justify-end gap-1 min-w-0">
                  <div className="w-full flex items-end justify-center gap-1 h-24">
                    <div
                      className="w-2.5 sm:w-3 rounded-t bg-[#0A84FF] transition-all"
                      style={{ height: `${caH}%` }}
                      title={`${yr.year} Cifră de afaceri: ${fmtCompactRon(yr.turnoverRon)}`}
                    />
                    <div
                      className="w-2.5 sm:w-3 rounded-t bg-[#30D158]/85 transition-all"
                      style={{ height: `${revH}%` }}
                      title={`${yr.year} Venituri totale: ${fmtCompactRon(yr.totalRevenueRon)}`}
                    />
                    <div
                      className="w-2.5 sm:w-3 rounded-t bg-[#FF9F0A]/85 transition-all"
                      style={{ height: `${expH}%` }}
                      title={`${yr.year} Cheltuieli totale: ${fmtCompactRon(yr.totalExpensesRon)}`}
                    />
                  </div>
                  <div className="text-[10.5px] font-bold text-white/80 tabular-nums">{yr.year}</div>
                </div>
              );
            })}
          </div>

          {/* Drumul banilor */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-white">
                Drumul banilor în {focusYear.year}
              </span>
              {years.length > 1 && (
                <div className="flex gap-1">
                  {years.map((y, i) => (
                    <button
                      key={y.year}
                      type="button"
                      onClick={() => setFocusYearIdx(i)}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer tabular-nums ${
                        i === focusYearIdx
                          ? 'bg-[#0A84FF] text-white'
                          : 'bg-white/10 text-white/70 hover:text-white'
                      }`}
                    >
                      {y.year}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10.5px] tabular-nums">
              <div className="rounded-xl bg-white/5 px-2.5 py-1.5 border border-white/10">
                <div className="text-white/55">Venituri totale</div>
                <div className="font-extrabold text-[#30D158]">{fmtCompactRon(focusYear.totalRevenueRon)}</div>
              </div>
              <div className="rounded-xl bg-white/5 px-2.5 py-1.5 border border-white/10">
                <div className="text-white/55">Cheltuieli totale</div>
                <div className="font-extrabold text-[#FF9F0A]">{fmtCompactRon(focusYear.totalExpensesRon)}</div>
              </div>
              <div className="rounded-xl bg-white/5 px-2.5 py-1.5 border border-white/10">
                <div className="text-white/55">Rezultat brut</div>
                <div
                  className={`font-extrabold ${
                    (focusYear.grossProfitRon ?? 0) >= 0 ? 'text-white' : 'text-rose-300'
                  }`}
                >
                  {fmtCompactRon(focusYear.grossProfitRon)}
                </div>
              </div>
              <div className="rounded-xl bg-white/5 px-2.5 py-1.5 border border-white/10">
                <div className="text-white/55">Rezultat net</div>
                <div
                  className={`font-extrabold ${
                    (focusYear.netProfitRon ?? 0) >= 0 ? 'text-[#30D158]' : 'text-rose-300'
                  }`}
                >
                  {fmtCompactRon(focusYear.netProfitRon)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Structura activului + Cine a pus banii */}
        <div className="tahoe-card-inner rounded-2xl p-3.5 border border-white/10 space-y-3">
          <div className="space-y-1.5">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#64D2FF]">
              Din ce e făcut activul ({focusYear.year})
            </div>
            <div className="h-3 rounded-full overflow-hidden bg-white/10 flex">
              <div
                className="bg-[#0A84FF]"
                style={{ width: `${Math.round(((focusYear.fixedAssetsRon || 0) / totalAssetMix) * 100)}%` }}
                title={`Imobilizări: ${fmtCompactRon(focusYear.fixedAssetsRon)}`}
              />
              <div
                className="bg-[#64D2FF]"
                style={{ width: `${Math.round(((focusYear.receivablesRon || 0) / totalAssetMix) * 100)}%` }}
                title={`Creanțe: ${fmtCompactRon(focusYear.receivablesRon)}`}
              />
              <div
                className="bg-[#FF9F0A]"
                style={{ width: `${Math.round(((focusYear.inventoryRon || 0) / totalAssetMix) * 100)}%` }}
                title={`Stocuri: ${fmtCompactRon(focusYear.inventoryRon)}`}
              />
              <div
                className="bg-[#30D158]"
                style={{ width: `${Math.round(((focusYear.cashAndBanksRon || 0) / totalAssetMix) * 100)}%` }}
                title={`Casa & bănci: ${fmtCompactRon(focusYear.cashAndBanksRon)}`}
              />
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[10.5px] tabular-nums pt-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-white/75">
                  <span className="w-2 h-2 rounded-sm bg-[#0A84FF]" /> Imobilizări
                </span>
                <strong className="text-white">{fmtCompactRon(focusYear.fixedAssetsRon)}</strong>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-white/75">
                  <span className="w-2 h-2 rounded-sm bg-[#64D2FF]" /> Creanțe
                </span>
                <strong className="text-white">{fmtCompactRon(focusYear.receivablesRon)}</strong>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-white/75">
                  <span className="w-2 h-2 rounded-sm bg-[#FF9F0A]" /> Stocuri
                </span>
                <strong className="text-white">{fmtCompactRon(focusYear.inventoryRon)}</strong>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-white/75">
                  <span className="w-2 h-2 rounded-sm bg-[#30D158]" /> Casa &amp; bănci
                </span>
                <strong className="text-white">{fmtCompactRon(focusYear.cashAndBanksRon)}</strong>
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-white/10 space-y-1.5">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-white/80">
              Cine a pus banii (Capitaluri vs. Datorii · {focusYear.year})
            </div>
            <div className="h-3 rounded-full overflow-hidden bg-white/10 flex">
              {(focusYear.equityRon || 0) > 0 && (
                <div
                  className="bg-[#30D158]"
                  style={{ width: `${Math.round(((focusYear.equityRon || 0) / debtPlusPosEq) * 100)}%` }}
                />
              )}
              <div
                className="bg-rose-400/85"
                style={{ width: `${Math.round((Math.max(0, focusYear.debtsRon || 0) / debtPlusPosEq) * 100)}%` }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] tabular-nums">
              <span className="text-white/75">
                Capitaluri proprii:{' '}
                <strong className={(focusYear.equityRon ?? 0) >= 0 ? 'text-[#30D158]' : 'text-rose-300'}>
                  {fmtCompactRon(focusYear.equityRon)}
                </strong>
              </span>
              <span className="text-white/75">
                Datorii totale: <strong className="text-white">{fmtCompactRon(focusYear.debtsRon)}</strong>
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
            <span className="inline-flex items-center gap-1.5 text-white/75">
              <Users className="w-3.5 h-3.5 text-[#0A84FF]" />
              Oameni ({focusYear.year}):{' '}
              <strong className="text-white">{focusYear.employeesAvg ?? 0} salariați</strong>
            </span>
            <span className="text-white/65">
              {focusYear.employeesAvg && focusYear.employeesAvg > 0 && focusYear.turnoverRon
                ? `${fmtCompactRon(focusYear.turnoverRon / focusYear.employeesAvg)} CA / salariat`
                : '0 salariați medii raportati'}
            </span>
          </div>
        </div>
      </div>

      {/* Grouped Full Balance Sheet Table */}
      <div className="tahoe-card-inner rounded-2xl p-3.5 border border-white/10 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#64D2FF] flex items-center gap-1.5">
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Situația Financiară Completă ANAF / MFinanțe (pe grupe)</span>
            </div>
            <div className="text-[10.5px] text-white/55">
              Valorile oficiale depuse; parantezele marchează sumele negative. Δ an compară ultimii doi ani.
            </div>
          </div>
          <div className="inline-flex rounded-full p-0.5 bg-white/10 text-[10.5px]">
            {(['RON', 'K_RON'] as const).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setUnit(u)}
                className={`px-2.5 py-1 rounded-full font-bold cursor-pointer transition ${
                  unit === u ? 'bg-[#0A84FF] text-white' : 'text-white/75 hover:text-white'
                }`}
              >
                {u === 'RON' ? 'RON' : 'Mii RON'}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[11px]">
            <thead>
              <tr className="border-b border-white/15 text-white/65">
                <th className="py-2 pr-3 font-bold min-w-[200px]">Indicator oficial bilanț</th>
                {years.map((yr) => (
                  <th key={yr.year} className="py-2 px-2 font-extrabold text-white text-right tabular-nums whitespace-nowrap">
                    {yr.year}
                  </th>
                ))}
                <th className="py-2 pl-2 font-bold text-right whitespace-nowrap">Δ an</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10 tabular-nums">
              {statementGroups.map((grp) => (
                <React.Fragment key={grp.title}>
                  <tr className="bg-white/5">
                    <td
                      colSpan={years.length + 2}
                      className="py-1.5 px-2 text-[10px] font-extrabold uppercase tracking-wider text-[#64D2FF]"
                    >
                      {grp.title}
                    </td>
                  </tr>
                  {grp.rows.map((row) => {
                    const y0 = years[0] ? row.get(years[0]) : null;
                    const y1 = years[1] ? row.get(years[1]) : null;
                    const delta = pctDelta(y0, y1);
                    return (
                      <tr key={row.label} className="hover:bg-white/5 transition-colors">
                        <td className={`py-1.5 pr-3 ${row.highlight ? 'font-bold text-white' : 'text-white/80'}`}>
                          {row.label}
                        </td>
                        {years.map((yr) => {
                          const raw = row.get(yr);
                          const txt = row.isPct
                            ? raw !== null && raw !== undefined
                              ? `${raw}%`
                              : '—'
                            : row.isCount
                              ? raw !== null && raw !== undefined
                                ? String(raw)
                                : '—'
                              : fmtNum(raw, unit);
                          const isNeg = typeof raw === 'number' && raw < 0;
                          return (
                            <td
                              key={yr.year}
                              className={`py-1.5 px-2 text-right whitespace-nowrap ${
                                isNeg
                                  ? 'text-rose-300 font-bold'
                                  : row.highlight
                                    ? 'font-bold text-white'
                                    : 'text-white/80'
                              }`}
                            >
                              {txt}
                            </td>
                          );
                        })}
                        <td className="py-1.5 pl-2 text-right whitespace-nowrap text-white/65 font-semibold">
                          {delta || '—'}
                        </td>
                      </tr>
                    );
                  })}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const CompanyDossierChaptersGrid: React.FC<{ report: ClientVerificationReport }> = ({
  report,
}) => {
  const isRo = (report.countryCode || 'RO').toUpperCase() === 'RO';
  const chapters = [
    {
      source: isRo ? 'ANAF & ONRC' : `Registru ${report.countryCode}`,
      title: 'Identitate și Stare Legală',
      available: Boolean(report.anafGeneral?.found || report.euRegistry || report.vies?.valid),
      detail: 'Denumire, CUI/VAT, Nr. Reg. Com., adresă sediu, CAEN, e-Factura & TVA.',
    },
    {
      source: 'Ministerul Finanțelor',
      title: `Bilanțuri Contabile (${report.anafBilantYears.length} ani)`,
      available: report.anafBilantYears.length > 0,
      detail: '20 indicatori MF, indicatori lichiditate, îndatorare & scor Altman Z.',
    },
    {
      source: 'ONRC Open Data',
      title: `Administratori & Reprezentanți (${report.administrators.length})`,
      available: report.administrators.length > 0,
      detail:
        report.administrators.length > 0
          ? report.administrators.map((a) => a.name).join(', ')
          : 'Extrage gratuit din setul ONRC data.gov.ro.',
    },
    {
      source: 'Portal.just.ro',
      title: `Dosare în Instanță (${report.justRo.totalCases})`,
      available: report.justRo.queried && report.justRo.ok,
      detail: `Debitor/Pârât: ${report.justRo.asDebitorOrParat} · Insolvențe: ${report.justRo.insolvencyCases}.`,
    },
    {
      source: 'BPI / Risc Extern',
      title: `Insolvență & Asociați (${report.bpiEvents.length + report.shareholders.length})`,
      available: report.bpiEvents.length > 0 || report.shareholders.length > 0 || report.justRo.insolvencyCases > 0,
      detail:
        report.bpiEvents.length > 0 || report.shareholders.length > 0
          ? `${report.shareholders.length} asociați · ${report.bpiEvents.length} publicații BPI`
          : 'Acționariatul detaliat & BPI complet necesită cheie comercială FirmeAPI Pro / Termene.',
    },
    {
      source: 'Web & Google Maps',
      title: 'Date de Contact Publice',
      available: Boolean(report.contactInfo?.phone || report.contactInfo?.email || report.contactInfo?.website),
      detail:
        [report.contactInfo?.phone, report.contactInfo?.email, report.contactInfo?.website]
          .filter(Boolean)
          .join(' · ') || 'Fără telefon/website public găsit.',
    },
  ];

  return (
    <div className="tahoe-card-inner rounded-2xl p-3.5 border border-white/10 space-y-2.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#64D2FF] inline-flex items-center gap-1.5">
          <Building2 className="w-3.5 h-3.5" />
          <span>Dosarul Complet al Firmei · Capitole Verificate</span>
        </div>
        <Activity className="w-3.5 h-3.5 text-white/45" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {chapters.map((ch) => (
          <div
            key={ch.title}
            className="rounded-xl bg-white/5 px-3 py-2 border border-white/10 space-y-1"
          >
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[10px] font-extrabold uppercase text-[#64D2FF]">{ch.source}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-bold inline-flex items-center gap-1 ${
                  ch.available
                    ? 'bg-emerald-500/15 text-[#30D158]'
                    : 'bg-white/10 text-white/60'
                }`}
              >
                {ch.available && <CheckCircle2 className="w-2.5 h-2.5" />}
                <span>{ch.available ? 'Activ' : 'Fără date'}</span>
              </span>
            </div>
            <div className="font-bold text-white text-[11.5px]">{ch.title}</div>
            <div className="text-[10.5px] text-white/65 leading-snug">{ch.detail}</div>
          </div>
        ))}
      </div>
    </div>
  );
};

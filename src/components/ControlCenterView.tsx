import React, { useEffect, useMemo, useState } from 'react';
import { getRealFleet } from './FleetVinAndDossierModal';
import {
  Truck,
  ThermometerSnowflake,
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  MapPin,
  Radio,
  RefreshCw,
} from 'lucide-react';
import {
  BtsAlertShieldIcon,
  BtsCorridorNavIcon,
  BtsFrigoCargoIcon,
  BtsLdmRulerIcon,
  BtsTelemetryClockIcon,
} from './BlueTransIcons';
import {
  TrailerUnit,
  SmartGroupageMatch,
  ClientShipmentProposal,
  TrailerSwapScenario,
} from '../data/mockData';
import type { HourlyPlanningCard } from './Planning7DaysView';
import type { ActiveLoadItem } from './OrdersAndTripsView';
import type { InvoiceRecord } from './TmsOperationsView';
import { EuropeLiveMap } from './EuropeLiveMap';
import { EuroRoPlate } from './EuroRoPlate';
import { buildControlCenterMapTrips } from '../utils/planningRouteSync';
import { getRomaniaZonedNow } from '../utils/romaniaTime';

interface ControlCenterViewProps {
  trailers: TrailerUnit[];
  planningCards?: HourlyPlanningCard[];
  matches: SmartGroupageMatch[];
  proposals: ClientShipmentProposal[];
  swapScenarios?: TrailerSwapScenario[];
  invoices?: InvoiceRecord[];
  activeLoads?: ActiveLoadItem[];
  lastCargoTrackSyncAt?: string;
  isSyncingCargoTrack?: boolean;
  tempSensorTrailerPlate?: string;
  onSyncCargoTrack?: () => void;
  onNavigate: (tab: string, trailerId?: string) => void;
}

export const ControlCenterView: React.FC<ControlCenterViewProps> = ({
  trailers,
  planningCards = [],
  matches,
  proposals,
  swapScenarios = [],
  invoices = [],
  activeLoads = [],
  lastCargoTrackSyncAt,
  isSyncingCargoTrack = false,
  tempSensorTrailerPlate = 'BH 67 STS',
  onSyncCargoTrack,
  onNavigate,
}) => {
  const normalizedTempPlate = tempSensorTrailerPlate
    .replace(/[\s-]+/g, '')
    .toUpperCase();
  const hasLiveCargoTrackTemp = (plate: string) =>
    plate.replace(/[\s-]+/g, '').toUpperCase() === normalizedTempPlate;
  const [roNow, setRoNow] = useState(() => getRomaniaZonedNow());
  const [tripScopeFilter, setTripScopeFilter] = useState<'active' | 'past'>('active');

  useEffect(() => {
    const id = window.setInterval(() => {
      setRoNow(getRomaniaZonedNow());
    }, 30000);
    return () => window.clearInterval(id);
  }, []);

  const { activeTrips, pastTrips } = useMemo(
    () => buildControlCenterMapTrips(trailers, planningCards, roNow),
    [trailers, planningCards, roNow]
  );

  const displayedListTrips = tripScopeFilter === 'past' ? pastTrips : activeTrips;

  const totalFreeLdm = trailers.reduce((acc, t) => acc + t.freeLdm, 0);
  const trailersWithFreeSpaceCount = trailers.filter((t) => t.freeLdm > 0.4).length;
  const soonFreeTrailersCount = trailers.filter(
    (t) => t.freeLdm >= 2.0 || t.segments.some((s) => s.unloadingOrders.length > 0)
  ).length;
  const realFleetCounts = (() => {
    const f = getRealFleet();
    return { trailers: f.trailers.length, tractors: f.tractors.length };
  })();
  const pendingProposals = proposals.filter(
    (p) => p.status === 'Pending review'
  );
  const pendingSwapsCount = swapScenarios.filter(
    (s) => s.approvalStatus !== 'Aprobat & Activ în Planning'
  ).length;
  const urgentAlertsCount = pendingProposals.length + pendingSwapsCount;

  const dashboardMetrics = useMemo(() => {
    const totalCapacityLdm = trailers.reduce((acc, t) => acc + (t.totalLdm || 0), 0);
    const totalOccupiedLdm = trailers.reduce((acc, t) => acc + (t.occupiedLdm || 0), 0);
    const ldmFillPct = totalCapacityLdm > 0 ? (totalOccupiedLdm / totalCapacityLdm) * 100 : 0;
    const topUnits = [...trailers]
      .sort((a, b) => {
        const ra = a.totalLdm > 0 ? a.occupiedLdm / a.totalLdm : 0;
        const rb = b.totalLdm > 0 ? b.occupiedLdm / b.totalLdm : 0;
        return rb - ra;
      })
      .slice(0, 5);

    const totalRevenueEur = invoices.reduce((acc, i) => acc + (i.revenueEur || 0), 0);
    const totalCostsEur = invoices.reduce((acc, i) => acc + (i.directCostsEur || 0), 0);
    const totalProfitEur = invoices.reduce((acc, i) => acc + (i.netProfitEur || 0), 0);
    const netMarginPct = totalRevenueEur > 0 ? (totalProfitEur / totalRevenueEur) * 100 : 0;
    const maxFinanceBar = Math.max(totalRevenueEur, totalCostsEur, totalProfitEur, 1);

    const statusCounts = {
      inTransit: trailers.filter((t) => t.status === 'În tranzit').length,
      unloading: trailers.filter((t) => t.status === 'La descărcare').length,
      planned: trailers.filter((t) => t.status === 'Planificat').length,
      soonFree: trailers.filter((t) => t.freeLdm > 0.4).length,
    };

    return {
      totalCapacityLdm,
      totalOccupiedLdm,
      ldmFillPct,
      topUnits,
      totalRevenueEur,
      totalCostsEur,
      totalProfitEur,
      netMarginPct,
      maxFinanceBar,
      statusCounts,
      activeOrdersCount: activeLoads.length,
    };
  }, [trailers, invoices, activeLoads]);

  const renderEuroRoPlate = (plate: string) => <EuroRoPlate plate={plate} size="xs" />;

  return (
    <div className="space-y-5 sm:space-y-6">
      <h1 className="sr-only">Control Center</h1>

      {/* Primary 6-Widget Row — Apple HIG Monochrome Hierarchy */}
      <div className="grid grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-4">
        <div className="tahoe-glass rounded-[22px] p-3.5 sm:p-4 text-center sm:text-left">
          <div className="flex items-center justify-center sm:justify-between text-white/60 text-[11px] font-medium">
            <span>Remorci</span>
            <Truck className="hidden sm:block w-4 h-4 text-[#0A84FF]" aria-hidden="true" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-white mt-1 tracking-tight tabular-nums">
            {realFleetCounts.trailers}
          </div>
          <div className="hidden sm:block text-[11px] text-white/55 mt-1">
            Flotă activă · {realFleetCounts.tractors} capete tractor
          </div>
        </div>

        <div
          onClick={() => onNavigate('groupage')}
          className="tahoe-glass rounded-[22px] p-3.5 sm:p-4 text-center sm:text-left cursor-pointer hover:border-[#0A84FF]/35 transition"
        >
          <div className="flex items-center justify-center sm:justify-between text-white/60 text-[11px] font-medium">
            <span>Cu spațiu liber</span>
            <BtsFrigoCargoIcon className="hidden sm:block w-[18px] h-[18px] text-[#0A84FF]" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-white mt-1 tracking-tight tabular-nums">
            {trailersWithFreeSpaceCount}
          </div>
          <div className="hidden sm:block text-[11px] text-white/55 mt-1">
            Disponibile grupaj
          </div>
        </div>

        <div
          onClick={() => onNavigate('groupage')}
          className="tahoe-glass rounded-[22px] p-3.5 sm:p-4 text-center sm:text-left cursor-pointer hover:border-[#0A84FF]/35 transition"
        >
          <div className="flex items-center justify-center sm:justify-between text-white/60 text-[11px] font-medium">
            <span>LDM disponibili</span>
            <BtsLdmRulerIcon className="hidden sm:block w-[18px] h-[18px] text-[#0A84FF]" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-white mt-1 tracking-tight tabular-nums">
            {Math.round(totalFreeLdm)}
          </div>
          <div className="hidden sm:block text-[11px] text-white/55 mt-1">
            {totalFreeLdm.toFixed(1)} LDM pe coridor
          </div>
        </div>

        <div
          onClick={() => onNavigate('groupage')}
          className="tahoe-glass rounded-[22px] p-3.5 sm:p-4 text-center sm:text-left cursor-pointer hover:border-[#0A84FF]/35 transition"
        >
          <div className="flex items-center justify-center sm:justify-between text-white/60 text-[11px] font-medium">
            <span>Curând libere</span>
            <BtsTelemetryClockIcon className="hidden sm:block w-[18px] h-[18px] text-[#0A84FF]" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-white mt-1 tracking-tight tabular-nums">
            {soonFreeTrailersCount}
          </div>
          <div className="hidden sm:block text-[11px] text-white/55 mt-1">
            În 24–48h
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            setTripScopeFilter((prev) => (prev === 'active' ? 'past' : 'active'))
          }
          className="tahoe-glass rounded-[22px] p-3.5 sm:p-4 text-center sm:text-left cursor-pointer hover:border-[#0A84FF]/35 transition"
        >
          <div className="flex items-center justify-center sm:justify-between text-white/60 text-[11px] font-medium">
            <span>Curse active</span>
            <BtsCorridorNavIcon className="hidden sm:block w-[18px] h-[18px] text-[#0A84FF]" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-white mt-1 tracking-tight tabular-nums">
            {activeTrips.length}
          </div>
          <div className="hidden sm:block text-[11px] text-white/55 mt-1 tabular-nums">
            {pastTrips.length} curse trecute · vezi pe hartă
          </div>
        </button>

        <div
          onClick={() => onNavigate('offers')}
          className="tahoe-glass rounded-[22px] p-3.5 sm:p-4 text-center sm:text-left cursor-pointer hover:border-[#0A84FF]/35 transition"
        >
          <div className="flex items-center justify-center sm:justify-between text-white/60 text-[11px] font-medium">
            <span>Alerte urgente</span>
            <BtsAlertShieldIcon
              className={`hidden sm:block w-[18px] h-[18px] ${urgentAlertsCount > 0 ? 'text-[#FF9F0A]' : 'text-white/50'
                }`}
            />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-white mt-1 tracking-tight tabular-nums">
            {urgentAlertsCount}
          </div>
          <div className="hidden sm:block text-[11px] text-white/55 mt-1 tabular-nums">
            {pendingProposals.length} oferte · {pendingSwapsCount} swap
          </div>
        </div>
      </div>

      {/* Live Cargo Track GPS Sync Bar + Real Interactive Europe Map */}
      {onSyncCargoTrack && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="text-[11px] text-white/60 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#30D158]" />
            <span>
              Telemetrie GPS &amp; Tahograf G2V2{' '}
              {lastCargoTrackSyncAt
                ? `· Ultim sync: ${new Date(lastCargoTrackSyncAt).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`
                : '· Flux live pregătit'}{' '}
              · Senzor Temp Live: <strong className="text-white/90">{tempSensorTrailerPlate}</strong> (1 remorcă)
            </span>
          </div>
          <button
            type="button"
            disabled={isSyncingCargoTrack}
            onClick={onSyncCargoTrack}
            className="tahoe-btn-secondary px-3.5 py-1.5 rounded-full text-[11px] font-semibold text-white/90 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncingCargoTrack ? 'animate-spin' : ''}`} />
            <span>{isSyncingCargoTrack ? 'Se sincronizează GPS...' : 'Sync GPS Cargo Track'}</span>
          </button>
        </div>
      )}

      <div className="tps-cc-ultrawide-cockpit space-y-6">
        <EuropeLiveMap
          trailers={trailers}
          liveFleetPositions={trailers.map((t) => ({
            plate: t.tractorId.split(' (')[0],
            place: `${t.currentLocation.city} (${t.currentLocation.country})`,
            coords: [t.currentLocation.lat, t.currentLocation.lng] as [number, number],
          }))}
          activeTrips={activeTrips}
          pastTrips={pastTrips}
          tripScopeFilter={tripScopeFilter}
          onTripScopeFilterChange={setTripScopeFilter}
          onSelectTrailer={(trailerId) => onNavigate('planning', trailerId)}
          onNavigateSwap={() => onNavigate('swap')}
          tempSensorTrailerPlate={tempSensorTrailerPlate}
          heightClass="h-[340px] sm:h-[400px]"
        />

        {/* Dashboard Base Charts Strip: Fleet LDM Utilization + Financial & Status Overview */}
        <div
          data-testid="dashboard-charts-strip"
          className="tps-cc-charts-strip grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5"
        >
          {/* Chart Card 1: Fleet LDM Fill Rate */}
          <div className="tahoe-glass rounded-[24px] p-4 sm:p-5 space-y-3.5 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-[var(--tenant-accent-text)] shrink-0" />
                  <h3 className="text-sm sm:text-base font-bold text-white truncate">
                    Încărcare Flotă (LDM Live)
                  </h3>
                </div>
                <p className="text-[11px] text-white/60 mt-0.5 tabular-nums">
                  {dashboardMetrics.totalOccupiedLdm.toFixed(1)} / {dashboardMetrics.totalCapacityLdm.toFixed(1)} m ocupați ·{' '}
                  {totalFreeLdm.toFixed(1)} m liberi
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="tahoe-btn-secondary min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-xl text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
              >
                <span>Rapoarte complete</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4 min-w-0">
              {/* SVG Donut Ring */}
              <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
                <svg
                  role="img"
                  aria-label="Grad mediu ocupare LDM flotă"
                  viewBox="0 0 100 100"
                  className="w-28 h-28 -rotate-90"
                >
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="10"
                    className="text-slate-400/20"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    fill="none"
                    stroke="var(--tenant-accent)"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={`${(Math.min(100, dashboardMetrics.ldmFillPct) / 100) * (2 * Math.PI * 38)} ${2 * Math.PI * 38}`}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                  <span className="text-lg font-extrabold text-white tabular-nums">
                    {Math.round(dashboardMetrics.ldmFillPct)}%
                  </span>
                  <span className="text-[10px] text-white/60">ocupat</span>
                </div>
              </div>

              {/* Top Units Horizontal Bars */}
              <div className="flex-1 w-full space-y-2 min-w-0">
                {dashboardMetrics.topUnits.map((t) => {
                  const pct =
                    t.totalLdm > 0 ? Math.min(100, Math.round((t.occupiedLdm / t.totalLdm) * 100)) : 0;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onNavigate('planning', t.id)}
                      className="w-full text-left tahoe-card-inner rounded-xl px-2.5 py-2 hover:border-[#0A84FF]/40 transition"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] mb-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <EuroRoPlate plate={t.id} size="xs" />
                          <span className="text-white/75 truncate">{t.currentLocation.city}</span>
                        </div>
                        <span className="font-semibold text-white tabular-nums shrink-0">
                          {t.occupiedLdm.toFixed(1)}/{t.totalLdm.toFixed(1)} m ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--tenant-accent)]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Chart Card 2: Financial & Fleet Status Summary */}
          <div className="tahoe-glass rounded-[24px] p-4 sm:p-5 space-y-3.5 min-w-0 flex flex-col justify-between">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-bold text-white truncate">
                  Performanță Financiară & Status Curse
                </h3>
                <p className="text-[11px] text-white/60 mt-0.5 tabular-nums">
                  {invoices.length} facturi · Marjă medie {dashboardMetrics.netMarginPct.toFixed(1)}% ·{' '}
                  {dashboardMetrics.activeOrdersCount} comenzi active
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('invoicing')}
                className="tahoe-btn-secondary min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-xl text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
              >
                <span>Facturare</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            <div className="space-y-2.5">
              {[
                {
                  label: 'Venit total facturat',
                  value: dashboardMetrics.totalRevenueEur,
                  color: 'var(--tenant-accent)',
                },
                {
                  label: 'Costuri directe curse',
                  value: dashboardMetrics.totalCostsEur,
                  color: '#94A3B8',
                },
                {
                  label: 'Profit net consolidat',
                  value: dashboardMetrics.totalProfitEur,
                  color: '#30D158',
                },
              ].map((bar) => {
                const widthPct = Math.max(
                  4,
                  Math.min(100, Math.round((bar.value / dashboardMetrics.maxFinanceBar) * 100))
                );
                return (
                  <div key={bar.label} className="tahoe-card-inner rounded-xl px-3 py-2">
                    <div className="flex items-center justify-between gap-2 text-xs mb-1">
                      <span className="text-white/80 font-medium">{bar.label}</span>
                      <span className="font-bold text-white tabular-nums">
                        {Math.round(bar.value).toLocaleString('ro-RO')} EUR
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${widthPct}%`, backgroundColor: bar.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-4 gap-2 pt-0.5">
              {[
                { label: 'În tranzit', val: dashboardMetrics.statusCounts.inTransit },
                { label: 'Descărcare', val: dashboardMetrics.statusCounts.unloading },
                { label: 'Planificat', val: dashboardMetrics.statusCounts.planned },
                { label: 'Loc grupaj', val: dashboardMetrics.statusCounts.soonFree },
              ].map((st) => (
                <div key={st.label} className="tahoe-card-inner rounded-xl p-2 text-center">
                  <div className="text-sm sm:text-base font-extrabold text-white tabular-nums">
                    {st.val}
                  </div>
                  <div className="text-[10px] text-white/60 truncate">{st.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Main Split Grid: Left = Smart Planning Cards (Active vs Trecute) | Right = Live Proposal + Top Groupage */}
        <div className="tps-cc-lower-split grid grid-cols-1 xl:grid-cols-12 gap-5 sm:gap-6">
          {/* Left Column (7 cols) */}
          <div className="tps-cc-smart-planning xl:col-span-7 tahoe-glass rounded-[26px] p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#64D2FF]">
                  SMART PLANNING · SINCRONIZAT CU CALENDARUL
                </div>
                <h2 className="text-base sm:text-lg font-bold text-white mt-0.5 tracking-tight">
                  {tripScopeFilter === 'past'
                    ? 'Curse trecute și livrări finalizate'
                    : 'Curse active, programate și LDM liberi'}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label="Filtru listă curse active sau trecute"
                  className="tps-segmented-control inline-flex items-center gap-1 rounded-full border border-white/10"
                >
                  <button
                    type="button"
                    aria-pressed={tripScopeFilter === 'active'}
                    onClick={() => setTripScopeFilter('active')}
                    className={`tps-segmented-item px-3 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border border-transparent ${tripScopeFilter === 'active'
                        ? 'text-white'
                        : 'text-white/70 hover:text-white'
                      }`}
                  >
                    <Radio className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>Active ({activeTrips.length})</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={tripScopeFilter === 'past'}
                    onClick={() => setTripScopeFilter('past')}
                    className={`tps-segmented-item px-3 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border border-transparent ${tripScopeFilter === 'past'
                        ? 'text-white'
                        : 'text-white/70 hover:text-white'
                      }`}
                  >
                    <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>Trecute ({pastTrips.length})</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate('planning')}
                  className="px-3 py-1.5 rounded-full tahoe-btn-secondary text-xs font-semibold text-[#64D2FF] flex items-center gap-1 cursor-pointer"
                >
                  <span>7 Zile</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="tps-cc-smart-list space-y-3.5">
              {displayedListTrips.length === 0 ? (
                <div className="tahoe-card-inner rounded-[22px] p-6 text-center text-sm text-white/65">
                  Nu există curse în această categorie.
                </div>
              ) : (
                displayedListTrips.map((item) => {
                  const trailer = item.trailer;
                  const occupiedPct = Math.min(
                    100,
                    Math.round((trailer.occupiedLdm / trailer.totalLdm) * 100)
                  );
                  const softReservedPct = Math.round(
                    (trailer.softReservedLdm / trailer.totalLdm) * 100
                  );
                  const isAlmostFull = trailer.freeLdm <= 2.5;

                  return (
                    <div
                      key={item.mapId}
                      onClick={() => onNavigate('planning', trailer.id)}
                      className={`tahoe-card-inner hover:bg-white/10 rounded-[22px] p-4 sm:p-5 transition-colors duration-150 cursor-pointer ${item.lifecycle === 'past' ? 'opacity-90 border border-emerald-500/25' : ''
                        }`}
                    >
                      {/* Top Row: Plate + Lifecycle Status + LDM */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          {(() => {
                            const trPlate = trailer.tractorId.split(' (')[0];
                            const isTwo = Boolean(trPlate && trPlate !== trailer.id);
                            return (
                              <span className="inline-flex items-center gap-1">
                                {isTwo && (
                                  <>
                                    {renderEuroRoPlate(trPlate)}
                                    <span className="font-black text-white/80 text-xs">+</span>
                                  </>
                                )}
                                {renderEuroRoPlate(trailer.id)}
                              </span>
                            );
                          })()}

                          {item.lifecycle === 'past' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/35">
                              <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                              <span>{item.badgeLabel}</span>
                            </span>
                          ) : item.lifecycle === 'planned' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/35">
                              <BtsTelemetryClockIcon className="w-3.5 h-3.5" />
                              <span>{item.badgeLabel}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#30D158]/20 text-[#30D158] border border-[#30D158]/35">
                              <Radio className="w-3 h-3" aria-hidden="true" />
                              <span>În tranzit</span>
                            </span>
                          )}

                          <span className="hidden sm:inline-block px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-white/10 text-white/75">
                            Șofer: {trailer.driver1.name}
                          </span>
                        </div>

                        {item.lifecycle === 'past' ? (
                          <span className="inline-flex items-center gap-1 text-sm sm:text-base font-bold text-emerald-400 shrink-0 tabular-nums">
                            <span>{trailer.occupiedLdm.toFixed(1)} LDM livrați</span>
                            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                          </span>
                        ) : (
                          <span
                            className={`text-base sm:text-lg font-bold tracking-tight shrink-0 tabular-nums ${isAlmostFull ? 'text-[#FF9F0A]' : 'text-[#30D158]'
                              }`}
                          >
                            {trailer.freeLdm.toFixed(1)} LDM liberi
                          </span>
                        )}
                      </div>

                      {/* Client & Route Chain */}
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-white/85 font-medium">
                        <MapPin className="w-3.5 h-3.5 text-[#64D2FF] shrink-0" aria-hidden="true" />
                        {item.clientLabel && (
                          <strong className="text-white mr-1">{item.clientLabel}:</strong>
                        )}
                        {trailer.routeSummary.map((city, idx) => (
                          <React.Fragment key={idx}>
                            <span>{city}</span>
                            {idx < trailer.routeSummary.length - 1 && (
                              <span className="text-white/40">→</span>
                            )}
                          </React.Fragment>
                        ))}
                      </div>

                      {/* Progress Bar */}
                      <div className="mt-3.5 w-full h-3 bg-[#30D158]/35 rounded-full overflow-hidden flex">
                        <div
                          style={{
                            width: `${item.lifecycle === 'past' ? 100 : occupiedPct}%`,
                          }}
                          className={`${item.lifecycle === 'past' ? 'bg-emerald-500' : 'bg-[#0A84FF]'
                            } h-full rounded-l-full transition-all duration-300`}
                        />
                        {item.lifecycle !== 'past' && trailer.softReservedLdm > 0 && (
                          <div
                            style={{ width: `${softReservedPct}%` }}
                            className="bg-[#FF9F0A] h-full transition-all duration-300"
                          />
                        )}
                        {item.lifecycle !== 'past' && (
                          <div className="flex-1 bg-[#30D158]/80 h-full" />
                        )}
                      </div>

                      {/* Bottom Info Row */}
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2.5 text-white/70">
                          <span>
                            {item.lifecycle === 'past' ? 'Partidă:' : 'Ocupat:'}{' '}
                            <strong className="text-white tabular-nums">
                              {trailer.occupiedLdm.toFixed(1)} / {trailer.totalLdm.toFixed(1)} LDM
                            </strong>
                          </span>
                          {hasLiveCargoTrackTemp(trailer.id) ? (
                            <span
                              data-temp-sensor="live"
                              title={`Senzor temperatură live activ CargoTrack pe ${trailer.id} (singura semiremorcă cu monitorizare termică live)`}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 text-[11px] font-bold tabular-nums"
                            >
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                              <ThermometerSnowflake className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>Live {trailer.zone1Temp}°C / +{trailer.zone2Temp}°C</span>
                            </span>
                          ) : (
                            <span
                              data-temp-sensor="setpoint"
                              title={`Regim termic planificat (fără senzor temperatură live CargoTrack — activ doar pe ${tempSensorTrailerPlate})`}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-white/65 text-[11px] font-medium tabular-nums"
                            >
                              <ThermometerSnowflake className="w-3 h-3 opacity-75 shrink-0" aria-hidden="true" />
                              <span>Setpoint {trailer.zone1Temp}°C / +{trailer.zone2Temp}°C</span>
                            </span>
                          )}
                        </div>

                        <span
                          className={`font-semibold ${item.lifecycle === 'past'
                              ? 'text-emerald-400'
                              : item.lifecycle === 'planned'
                                ? 'text-amber-400'
                                : isAlmostFull
                                  ? 'text-[#FF9F0A]'
                                  : 'text-[#30D158]'
                            }`}
                        >
                          {item.lifecycle === 'past'
                            ? 'Cursă finalizată'
                            : item.lifecycle === 'planned'
                              ? `Plecare ${item.shortTimeBadge}`
                              : isAlmostFull
                                ? 'Aproape completă'
                                : 'Spațiu disponibil'}
                        </span>
                      </div>

                      <div className="mt-2.5 pt-2.5 border-t border-white/8 flex items-center justify-between text-xs text-[#64D2FF] font-medium">
                        <span>
                          {item.lifecycle === 'past'
                            ? 'Destinație & program'
                            : item.lifecycle === 'planned'
                              ? 'Punct încărcare'
                              : 'Locație actuală'}
                        </span>
                        <span className="text-white/55 tabular-nums text-[11px]">
                          {trailer.currentLocation.city} ·{' '}
                          {item.routeDef.totalTechKm.toLocaleString('ro-RO')} km
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column (5 cols): Dispatcher Proposal Card + Top Groupage */}
          <div className="tps-cc-lower-right xl:col-span-5 space-y-5">
            <div className="tahoe-glass-elevated rounded-[26px] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#30D158]">
                    CE PRIMEȘTE DISPECERUL
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">
                    New shipment proposal
                  </h3>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#FF9F0A]/20 text-[#FF9F0A] border border-[#FF9F0A]/35">
                  Pending review
                </span>
              </div>

              {pendingProposals[0] ? (
                <div className="tahoe-card-inner rounded-[22px] p-4 space-y-4">
                  <div className="text-sm text-white/80 font-medium">
                    {pendingProposals[0].routeFrom} → {pendingProposals[0].routeTo} ·{' '}
                    <strong className="text-white">{pendingProposals[0].ldmRequested} LDM</strong> ·{' '}
                    <strong className="text-[#64D2FF]">+{pendingProposals[0].tempRequired}°C</strong>
                  </div>

                  <div className="grid grid-cols-3 gap-2 py-2 border-y border-white/10">
                    <div>
                      <div className="text-[11px] text-white/55">Preț oferit</div>
                      <div className="text-xl sm:text-2xl font-extrabold text-white tracking-tight mt-0.5 whitespace-nowrap">
                        {pendingProposals[0].offeredPriceEur}&#160;€
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-white/55">Cost suplimentar</div>
                      <div className="text-xl sm:text-2xl font-extrabold text-white/90 tracking-tight mt-0.5 whitespace-nowrap">
                        {pendingProposals[0].incrementalCostEur}&#160;€
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-white/55">Contribuție est.</div>
                      <div className="text-xl sm:text-2xl font-extrabold text-[#30D158] tracking-tight mt-0.5 whitespace-nowrap">
                        {pendingProposals[0].estimatedContributionEur}&#160;€
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <button
                      type="button"
                      onClick={() => onNavigate('offers')}
                      className="py-2.5 rounded-full border border-[#30D158]/70 bg-[#30D158]/15 hover:bg-[#30D158]/25 text-[#30D158] font-semibold text-xs transition cursor-pointer"
                    >
                      Acceptă
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('offers')}
                      className="py-2.5 rounded-full tahoe-btn-secondary text-white font-semibold text-xs transition cursor-pointer"
                    >
                      Contraofertă
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('offers')}
                      className="py-2.5 rounded-full tahoe-btn-secondary text-white/70 hover:text-white font-semibold text-xs transition cursor-pointer"
                    >
                      Refuză
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-sm text-white/60">
                  Toate propunerile au fost procesate.
                </div>
              )}
            </div>

            <div className="tahoe-glass rounded-[26px] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white tracking-tight">
                  Recomandări Grupaj (8 Criterii AI)
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigate('groupage')}
                  className="px-3 py-1 rounded-full tahoe-btn-secondary text-xs text-[#64D2FF] font-semibold cursor-pointer"
                >
                  Vezi toate →
                </button>
              </div>
              <div className="space-y-2.5">
                {matches.map((m) => (
                  <div
                    key={m.id}
                    onClick={() => onNavigate('groupage')}
                    className="p-3.5 rounded-[18px] tahoe-card-inner hover:bg-white/10 flex items-center justify-between cursor-pointer transition"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#64D2FF]">
                          {m.targetTrailerId}
                        </span>
                        <span className="text-[11px] text-white/50 truncate">
                          · {m.sourceType}
                        </span>
                      </div>
                      <div className="text-xs sm:text-sm font-semibold text-white mt-0.5 truncate">
                        {m.pickupCity} → {m.deliveryCity} ({m.ldmRequired} LDM)
                      </div>
                    </div>
                    <div className="text-right shrink-0 whitespace-nowrap">
                      <div className="text-sm font-extrabold text-[#30D158] whitespace-nowrap">
                        +{m.netContributionEur}&#160;€
                      </div>
                      <div className="text-[11px] text-white/50">+{m.detourKm}&#160;km</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

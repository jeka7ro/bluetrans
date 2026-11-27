import React, { useMemo, useState } from 'react';
import { AlertTriangle, MapPin, Check, X, ChevronRight } from 'lucide-react';
import {
  BtsAlertShieldIcon,
  BtsCommsIcon,
  BtsFrigoCargoIcon,
  BtsLdmRulerIcon,
} from './BlueTransIcons';
import type { CargoOrder, ClientShipmentProposal, TrailerUnit } from '../data/mockData';
import { rankTrailersForOrder } from '../data/ldmEngine';
import { OrderDecisionModal } from './OrderDecisionModal';
import { DemoBadge } from './DemoBadge';
import {
  getRealFleet,
  loadPersistedFleetItems,
  type MasinileMeleItem,
} from './FleetVinAndDossierModal';
import {
  buildUnifiedDocExpiryAlerts,
  formatExpiryRelativeRo,
  type DriverExpirySourceRecord,
  type TechExpirySourceRecord,
} from '../utils/docExpiryAlerts';

interface TodayViewProps {
  trailers: TrailerUnit[];
  unassignedOrders: CargoOrder[];
  proposals: ClientShipmentProposal[];
  fleetItems?: MasinileMeleItem[];
  fleetTechMap?: Record<string, TechExpirySourceRecord>;
  driversList?: DriverExpirySourceRecord[];
  onNavigate: (tab: string, trailerId?: string) => void;
  onAssignOrderToTrailer: (orderId: string, trailerId: string) => void;
  onAcceptProposal: (proposalId: string) => void;
  onCounterOfferProposal: (proposalId: string, counterEur: number) => void;
  onDeclineProposal: (proposalId: string) => void;
}

const LOW_DRIVE_HOURS = 2;

const SectionTitle: React.FC<{
  icon: React.ReactNode;
  title: string;
  count: number;
  demo?: boolean;
  tone: string;
}> = ({ icon, title, count, demo, tone }) => (
  <div className="flex items-center justify-between gap-2 mb-3">
    <div className="flex items-center gap-2 min-w-0">
      <span
        aria-hidden="true"
        className="w-7 h-7 rounded-xl bg-white/[0.06] border border-white/10 text-white/75 flex items-center justify-center shrink-0"
      >
        {icon}
      </span>
      <span
        aria-hidden="true"
        className="w-2 h-2 rounded-full shrink-0"
        style={{ backgroundColor: tone }}
      />
      <h2 className="text-sm font-extrabold text-white tracking-tight uppercase">{title}</h2>
      <span className="px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-[11px] font-extrabold text-white/85 tabular-nums">
        {count}
      </span>
    </div>
    {demo && <DemoBadge className="hidden sm:inline-flex" label="date de test" />}
  </div>
);

export const TodayView: React.FC<TodayViewProps> = ({
  trailers,
  unassignedOrders,
  proposals,
  fleetItems,
  fleetTechMap,
  driversList,
  onNavigate,
  onAssignOrderToTrailer,
  onAcceptProposal,
  onCounterOfferProposal,
  onDeclineProposal,
}) => {
  const [decisionOrderId, setDecisionOrderId] = useState<string | null>(null);
  const [counterOpenId, setCounterOpenId] = useState<string | null>(null);
  const [counterValue, setCounterValue] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const pendingProposals = proposals.filter((p) => p.status === 'Pending review');
  const resolvedFleetItems = useMemo(
    () => fleetItems ?? loadPersistedFleetItems(),
    [fleetItems]
  );
  const docAlerts = useMemo(
    () =>
      buildUnifiedDocExpiryAlerts({
        fleetItems: resolvedFleetItems,
        fleetTechMap,
        driversList,
        withinDays: 14,
      }),
    [resolvedFleetItems, fleetTechMap, driversList]
  );
  const lowDrive = trailers.filter(
    (t) => t.status === 'În tranzit' && t.driver1.remainingDailyDriveHours < LOW_DRIVE_HOURS
  );
  const problemsCount = docAlerts.length + lowDrive.length;
  const realFleet = useMemo(() => getRealFleet(resolvedFleetItems), [resolvedFleetItems]);
  const inTransit = trailers.filter((t) => t.status === 'În tranzit').length;

  const recommendations = useMemo(() => {
    const map: Record<string, ReturnType<typeof rankTrailersForOrder>> = {};
    unassignedOrders.forEach((o) => {
      map[o.id] = rankTrailersForOrder(trailers, o);
    });
    return map;
  }, [trailers, unassignedOrders]);

  const decisionOrder = decisionOrderId
    ? unassignedOrders.find((o) => o.id === decisionOrderId)
    : undefined;

  const today = new Date().toLocaleDateString('ro-RO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const [showAllDocs, setShowAllDocs] = useState(false);
  const shownDocs = showAllDocs ? docAlerts : docAlerts.slice(0, 6);

  return (
    <div className="space-y-4">
      {toast && (
        <div
          className="px-4 py-2.5 rounded-2xl shadow-lg text-xs sm:text-sm font-bold flex items-center justify-between gap-3"
          style={{ backgroundColor: '#0A84FF', color: '#ffffff' }}
        >
          <span style={{ color: '#ffffff' }}>{toast}</span>
          <button
            onClick={() => setToast(null)}
            className="px-3 py-1 rounded-full text-xs font-extrabold cursor-pointer shrink-0"
            style={{ backgroundColor: '#ffffff', color: '#0369a1' }}
          >
            OK
          </button>
        </div>
      )}

      {decisionOrder && (
        <OrderDecisionModal
          order={decisionOrder}
          trailers={trailers}
          onConfirm={(order, trailerId) => {
            onAssignOrderToTrailer(order.id, trailerId);
            setDecisionOrderId(null);
            setToast(
              `Comanda ${order.id} (${order.fromCity} → ${order.toCity}) a fost pusă pe ${trailerId}. Capacitatea s-a actualizat.`
            );
          }}
          onClose={() => setDecisionOrderId(null)}
        />
      )}

      {/* Antet + 3 contoare clickabile direct spre subiect (pe 1 rând pe mobil, neschimbat pe PC) */}
      <div className="tahoe-glass rounded-[24px] sm:rounded-[28px] p-3 sm:p-5 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 sm:gap-4">
        <div className="flex sm:block items-baseline justify-between gap-2">
          <h1 className="text-lg sm:text-2xl font-extrabold text-white tracking-tight">
            Operațional
          </h1>
          <div className="text-[11px] sm:text-xs text-white/55 sm:mt-0.5 capitalize">{today}</div>
        </div>
        <div className="grid grid-cols-3 sm:flex sm:flex-wrap gap-1.5 sm:gap-2 w-full sm:w-auto">
          {[
            {
              n: unassignedOrders.length,
              t: 'de plasat',
              c: '#0A84FF',
              numClass: 'text-[#0A84FF]',
              hint: 'Deschide alocarea comenzilor de plasat (Comenzi & curse)',
              onClick: () => onNavigate('orders-unassigned'),
            },
            {
              n: pendingProposals.length,
              t: 'de răspuns',
              c: '#FF9F0A',
              numClass: 'text-[#FF9F0A]',
              hint: 'Deschide Oferte clienți (oferte de răspuns)',
              onClick: () => onNavigate('offers'),
            },
            {
              n: problemsCount,
              t: 'probleme',
              c: '#FF453A',
              numClass: 'text-[#FF453A]',
              hint: 'Deschide alertele din Flotă (acte expirate / curând scadente)',
              onClick: () =>
                onNavigate(
                  docAlerts.length === 0 && lowDrive.length > 0
                    ? 'swap'
                    : 'fleet-expiring'
                ),
            },
          ].map((c) => (
            <button
              key={c.t}
              type="button"
              onClick={c.onClick}
              title={c.hint}
              aria-label={`${c.n} ${c.t} — ${c.hint}`}
              className="today-kpi-shortcut tahoe-card-inner rounded-2xl px-2 sm:px-4 py-2 text-center sm:min-w-[100px] border border-white/12 cursor-pointer select-none group"
              style={
                {
                  '--kpi-accent': c.c,
                } as React.CSSProperties
              }
            >
              <div
                className={`text-xl sm:text-2xl font-extrabold leading-none tabular-nums ${c.numClass}`}
              >
                {c.n}
              </div>
              <div className="text-[10.5px] sm:text-[11px] font-semibold text-white/70 mt-1.5 inline-flex items-center justify-center gap-1 whitespace-nowrap">
                <span
                  aria-hidden="true"
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: c.c }}
                />
                <span>{c.t}</span>
                <ChevronRight
                  aria-hidden="true"
                  className="w-3 h-3 text-white/45 group-hover:text-white/80 group-hover:translate-x-0.5 transition-all shrink-0"
                />
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="tps-today-ultrawide-grid grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* 1. DE PLASAT */}
        <section className="tahoe-glass rounded-[28px] p-4 sm:p-5">
          <SectionTitle
            icon={<BtsLdmRulerIcon className="w-[18px] h-[18px]" />}
            title="De plasat"
            count={unassignedOrders.length}
            tone="#0A84FF"
            demo
          />
          {unassignedOrders.length === 0 ? (
            <div className="text-xs text-white/55 py-4">Toate comenzile sunt plasate.</div>
          ) : (
            <div className="space-y-2">
              {unassignedOrders.map((o) => {
                const ranked = recommendations[o.id] || [];
                const best = ranked.find((r) => r.verdict !== 'blocked');
                const verdictColor = !best
                  ? '#FF453A'
                  : best.verdict === 'tight'
                    ? '#FF9F0A'
                    : '#30D158';
                return (
                  <div key={o.id} className="tahoe-card-inner rounded-2xl p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[13px] font-extrabold text-white truncate">
                          {o.fromCity} → {o.toCity}
                        </div>
                        <div className="text-[11px] text-white/55 truncate">
                          {o.id} · {o.client} · {o.ldm.toFixed(1)} LDM · +{o.tempReq}°C ·{' '}
                          {o.revenueEur} €
                        </div>
                      </div>
                      <button
                        onClick={() => setDecisionOrderId(o.id)}
                        className="px-3 py-1.5 rounded-full bg-[#0A84FF] hover:bg-[#0a74e0] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <MapPin className="w-3 h-3" />
                        Unde o pun?
                      </button>
                    </div>
                    <div
                      className="mt-2 text-[11px] font-bold flex items-center gap-1.5"
                      style={{ color: verdictColor }}
                    >
                      {!best ? (
                        <>
                          <X className="w-3.5 h-3.5" /> Nu încape pe nicio remorcă
                        </>
                      ) : (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          {best.verdict === 'tight' ? 'Strâmt pe ' : 'Încape pe '}
                          {best.trailerId} · câștig estimat +{best.contributionEur} €
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 2. DE RĂSPUNS */}
        <section className="tahoe-glass rounded-[28px] p-4 sm:p-5">
          <SectionTitle
            icon={<BtsCommsIcon className="w-[18px] h-[18px]" />}
            title="De răspuns"
            count={pendingProposals.length}
            tone="#FF9F0A"
            demo
          />
          {pendingProposals.length === 0 ? (
            <div className="text-xs text-white/55 py-4">Nicio ofertă în așteptare.</div>
          ) : (
            <div className="space-y-2">
              {pendingProposals.map((p) => (
                <div key={p.id} className="tahoe-card-inner rounded-2xl p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[13px] font-extrabold text-white truncate">
                        {p.clientName}
                      </div>
                      <div className="text-[11px] text-white/55 truncate">
                        {p.routeFrom} → {p.routeTo} · {p.ldmRequested.toFixed(1)} LDM · pe{' '}
                        {p.trailerId}
                      </div>
                    </div>
                    <div className="text-right shrink-0 whitespace-nowrap">
                      <div className="text-sm font-extrabold text-white whitespace-nowrap">{p.offeredPriceEur}&#160;€</div>
                      <div className="text-[10px] font-semibold text-[#30D158] whitespace-nowrap">
                        câștig +{p.estimatedContributionEur}&#160;€
                      </div>
                    </div>
                  </div>
                  {p.hasConflictWarning && (
                    <div className="mt-2 text-[11px] font-bold text-[#FF9F0A] flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Conflict de capacitate — detalii în Planificare › Oferte clienți
                    </div>
                  )}
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => {
                        onAcceptProposal(p.id);
                        setToast(`Oferta de la ${p.clientName} a fost acceptată și apare în calendar.`);
                      }}
                      className="px-3 py-1.5 rounded-full bg-[#30D158] hover:bg-[#28b84b] text-white text-[11px] font-bold cursor-pointer"
                    >
                      Acceptă
                    </button>
                    <button
                      onClick={() => {
                        setCounterOpenId(counterOpenId === p.id ? null : p.id);
                        setCounterValue(String(Math.round(p.offeredPriceEur * 1.1)));
                      }}
                      className="px-3 py-1.5 rounded-full tahoe-btn-secondary text-white/90 text-[11px] font-bold cursor-pointer"
                    >
                      Contraofertă
                    </button>
                    <button
                      onClick={() => {
                        onDeclineProposal(p.id);
                        setToast(`Oferta de la ${p.clientName} a fost refuzată.`);
                      }}
                      className="px-3 py-1.5 rounded-full bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-300 text-[11px] font-bold cursor-pointer"
                    >
                      Refuză
                    </button>
                  </div>
                  {counterOpenId === p.id && (
                    <div className="mt-2 flex items-center gap-2">
                      <input
                        type="number"
                        value={counterValue}
                        onChange={(e) => setCounterValue(e.target.value)}
                        className="w-28 bg-white/8 border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#007AFF]"
                      />
                      <span className="text-xs text-white/60">€</span>
                      <button
                        onClick={() => {
                          const v = Number(counterValue);
                          if (!v || v <= 0) return;
                          onCounterOfferProposal(p.id, v);
                          setCounterOpenId(null);
                          setToast(`Contraofertă de ${v} € trimisă către ${p.clientName}.`);
                        }}
                        className="px-3 py-1.5 rounded-full bg-[#0A84FF] text-white text-[11px] font-bold cursor-pointer"
                      >
                        Trimite
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 3. PROBLEME */}
        <section className="xl:col-span-2 tahoe-glass rounded-[28px] p-4 sm:p-5">
          <SectionTitle
            icon={<BtsAlertShieldIcon className="w-[18px] h-[18px]" />}
            title="Probleme"
            count={problemsCount}
            tone="#FF453A"
          />
          {problemsCount === 0 ? (
            <div className="text-xs text-white/55 py-2">Nicio problemă.</div>
          ) : (
            <div className="tps-today-uw-problems-cols grid grid-cols-1 lg:grid-cols-2 gap-x-6 gap-y-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-white/45 mb-1.5">
                Acte flotă &amp; șoferi (ITP · RCA · CASCO · CMR · Permise)
              </div>
              {docAlerts.length === 0 ? (
                <div className="text-xs text-white/55">Nimic nu expiră în 14 zile.</div>
              ) : (
                <div className="space-y-1.5">
                  {shownDocs.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => onNavigate(a.targetTab, a.trailerId)}
                      className="w-full flex items-center justify-between gap-2 px-3.5 py-1.5 rounded-full tahoe-card-inner text-left cursor-pointer hover:bg-white/10"
                    >
                      <span className="text-xs font-bold text-white truncate">
                        {a.entityLabel}{' '}
                        <span className="text-white/50 font-semibold">
                          · {a.docLabel}
                          {a.category === 'driver_doc' ? ' (Șofer)' : ''}
                        </span>
                      </span>
                      <span
                        className="text-[11px] font-bold shrink-0"
                        style={{ color: a.days < 0 ? '#FF453A' : '#FF9F0A' }}
                      >
                        {formatExpiryRelativeRo(a.days)}
                      </span>
                    </button>
                  ))}
                  {docAlerts.length > 6 && (
                    <button
                      onClick={() => setShowAllDocs((v) => !v)}
                      className="px-3 py-1 rounded-full bg-white/8 hover:bg-white/14 text-[11px] font-bold text-[#64D2FF] cursor-pointer mt-1"
                    >
                      {showAllDocs ? 'Arată mai puține' : `Încă ${docAlerts.length - 6}…`}
                    </button>
                  )}
                </div>
              )}
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-white/45">
                  Șoferi aproape de limita de condus
                </span>
                <DemoBadge />
              </div>
              {lowDrive.length === 0 ? (
                <div className="text-xs text-white/55">Niciun șofer sub {LOW_DRIVE_HOURS} h.</div>
              ) : (
                <div className="space-y-1.5">
                  {lowDrive.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => onNavigate('swap')}
                      className="w-full flex items-center justify-between gap-2 px-3.5 py-1.5 rounded-full tahoe-card-inner text-left cursor-pointer hover:bg-white/10"
                    >
                      <span className="text-xs font-bold text-white truncate">
                        {t.driver1.name} <span className="text-white/50 font-semibold">· {t.id}</span>
                      </span>
                      <span className="text-[11px] font-bold text-[#FF9F0A] shrink-0">
                        mai poate {t.driver1.remainingDailyDriveHours.toFixed(1)} h
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* FLOTA AZI */}
      <section className="xl:col-span-2 tahoe-glass rounded-[28px] p-4 sm:p-5">
        <SectionTitle
          icon={<BtsFrigoCargoIcon className="w-[18px] h-[18px]" />}
          title="Flota azi"
          count={realFleet.trailers.length}
          tone="#0A84FF"
        />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-white/80">
          <span>
            <b className="text-white">{realFleet.trailers.length}</b> remorci active ·{' '}
            <b className="text-white">{realFleet.tractors.length}</b> capete tractor
          </span>
          <span className="flex items-center gap-2">
            <b className="text-white">{inTransit}</b> din {trailers.length} remorci din plan sunt pe
            drum <DemoBadge />
          </span>
          <button
            onClick={() => onNavigate('control')}
            className="ml-auto px-3 py-1.5 rounded-full tahoe-btn-secondary text-white/90 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
          >
            Vezi harta <ChevronRight className="w-3 h-3" />
          </button>
        </div>

        {/* Panou Ultra-Wide pentru Coloana 4: stare live pe fiecare ansamblu activ */}
        <div className="tps-today-uw-fleet-list">
          {trailers
            .slice()
            .sort((a, b) =>
              a.status === 'În tranzit' && b.status !== 'În tranzit'
                ? -1
                : b.status === 'În tranzit' && a.status !== 'În tranzit'
                  ? 1
                  : b.freeLdm - a.freeLdm
            )
            .map((t) => {
              const tractor = t.tractorId.split(' (')[0];
              const lowHours = t.driver1.remainingDailyDriveHours < LOW_DRIVE_HOURS;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onNavigate('planning', t.id)}
                  className="tahoe-card-inner rounded-2xl p-2.5 text-left hover:bg-white/10 transition cursor-pointer flex items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-extrabold text-white whitespace-nowrap">
                        {tractor} + {t.id}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-bold ${
                          t.status === 'În tranzit'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-sky-500/20 text-sky-300'
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-white/60 truncate mt-0.5">
                      {t.currentLocation.city} ({t.currentLocation.country}) · {t.driver1.name} ·{' '}
                      <span className={lowHours ? 'text-[#FF9F0A] font-bold' : ''}>
                        {t.driver1.remainingDailyDriveHours.toFixed(1)}h condus
                      </span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-extrabold text-[#30D158] tabular-nums">
                      {t.freeLdm.toFixed(1)}m liberi
                    </div>
                    <div className="text-[10px] text-white/50 tabular-nums">
                      Z1 {t.zone1Temp}° / Z2 +{t.zone2Temp}°C
                    </div>
                  </div>
                </button>
              );
            })}
        </div>
      </section>
      </div>
    </div>
  );
};

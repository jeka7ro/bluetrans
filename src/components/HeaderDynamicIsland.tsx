import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BellRing,
  X,
} from 'lucide-react';
import { BnrCurrencyPanel } from './BnrCurrencyPanel';
import { LdmReminderPanel } from './LdmReminderPanel';
import { useBnrRates, useUserBnrCurrencies } from '../utils/ecbRates';
import {
  BtsCommsIcon,
  BtsCorridorNavIcon,
  BtsFrigoCargoIcon,
  BtsLedgerIcon,
  BtsPlanningGridIcon,
  BtsPriorityTargetIcon,
} from './BlueTransIcons';
import type { HeaderNotificationItem } from './HeaderNotificationsMenu';

export interface DynamicIslandSummary {
  todayTripsCount: number;
  todayLdmSum: number;
  todayTonsSum: number;
  activeTrucksCount: number;
  totalTrucksCount: number;
  freeLdmSum: number;
  pendingProposalsCount: number;
  unassignedOrdersCount: number;
}

interface HeaderDynamicIslandProps {
  notifications: HeaderNotificationItem[];
  seenIds: string[];
  summary: DynamicIslandSummary;
  onNavigate: (tab: string, trailerId?: string) => void;
  userRole: 'ADMIN' | 'DISPECER' | 'SOFER' | 'FINANCIAR';
}

export const HeaderDynamicIsland: React.FC<HeaderDynamicIslandProps> = ({
  notifications,
  seenIds,
  summary,
  onNavigate,
  userRole,
}) => {
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [liveAlertItem, setLiveAlertItem] =
    useState<HeaderNotificationItem | null>(null);
  const [autoExpanded, setAutoExpanded] = useState(false);
  const bnr = useBnrRates();
  const { currencies: userBnrCurrencies } = useUserBnrCurrencies();
  const peekCode = userBnrCurrencies.includes('EUR') ? 'EUR' : userBnrCurrencies[0] || 'EUR';
  const peekRateItem = bnr.rates[peekCode] || bnr.rates.EUR;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const knownUnreadIdsRef = useRef<Set<string> | null>(null);
  const mountedAtRef = useRef<number>(Date.now());
  const autoCloseTimerRef = useRef<number | null>(null);

  const seenSet = useMemo(() => new Set(seenIds), [seenIds]);

  const unreadItems = useMemo(
    () => notifications.filter((item) => !seenSet.has(item.id)),
    [notifications, seenSet]
  );

  const unreadMessages = useMemo(
    () =>
      unreadItems.filter(
        (n) => n.kind === 'driver_message' || n.kind === 'admin_message'
      ),
    [unreadItems]
  );

  const unreadExpensesAndDocs = useMemo(
    () =>
      unreadItems.filter(
        (n) => n.kind === 'driver_expense' || n.kind === 'doc_expiry'
      ),
    [unreadItems]
  );

  // Stă liniștită în repaus; se mărește fluid DOAR când vine o notificare nouă LIVE (SSE) și apoi revine singură
  useEffect(() => {
    const currentUnreadIds = new Set(unreadItems.map((i) => i.id));
    if (knownUnreadIdsRef.current === null) {
      knownUnreadIdsRef.current = currentUnreadIds;
      return;
    }

    if (Date.now() - mountedAtRef.current < 1500) {
      knownUnreadIdsRef.current = currentUnreadIds;
      return;
    }

    const newlyArrived = unreadItems.find(
      (item) => !knownUnreadIdsRef.current?.has(item.id)
    );
    knownUnreadIdsRef.current = currentUnreadIds;

    if (newlyArrived) {
      setLiveAlertItem(newlyArrived);
      setOpen(true);
      setAutoExpanded(true);
      if (autoCloseTimerRef.current !== null) {
        window.clearTimeout(autoCloseTimerRef.current);
      }
      autoCloseTimerRef.current = window.setTimeout(() => {
        setAutoExpanded(false);
        setOpen(false);
        setLiveAlertItem(null);
        autoCloseTimerRef.current = null;
      }, 6500);
    }
  }, [unreadItems]);

  useEffect(() => {
    return () => {
      if (autoCloseTimerRef.current !== null) {
        window.clearTimeout(autoCloseTimerRef.current);
      }
    };
  }, []);

  // Închidere la click în exterior sau Escape -> revine fluid la capsula mică
  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
        setAutoExpanded(false);
        setLiveAlertItem(null);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        setAutoExpanded(false);
        setLiveAlertItem(null);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  if (userRole === 'SOFER') return null;

  const cancelAutoTimer = () => {
    if (autoCloseTimerRef.current !== null) {
      window.clearTimeout(autoCloseTimerRef.current);
      autoCloseTimerRef.current = null;
    }
    setAutoExpanded(false);
  };

  const handleToggleOpen = () => {
    cancelAutoTimer();
    setOpen((prev) => {
      if (prev) setLiveAlertItem(null);
      return !prev;
    });
  };

  const handleJumpTo = (tab: string, trailerId?: string) => {
    cancelAutoTimer();
    setOpen(false);
    setLiveAlertItem(null);
    onNavigate(tab, trailerId);
  };

  const totalOffersOrdersPending =
    summary.pendingProposalsCount + summary.unassignedOrdersCount;
  const featuredItem = liveAlertItem || unreadItems[0] || null;
  const hasUnread = unreadItems.length > 0;
  const showWidePill = !open && (hovered || Boolean(liveAlertItem));

  const shellStateClass = open
    ? 'tps-dynamic-island-shell--open'
    : showWidePill
      ? 'tps-dynamic-island-shell--peek'
      : 'tps-dynamic-island-shell--compact';

  return (
    <div
      ref={containerRef}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="relative hidden lg:flex items-center justify-center h-9 w-full max-w-[428px] min-w-0"
    >
      {/* Capsula dinamică centrata în antet: liniștită când e calm, se extinde fluid la notificare live / hover / click */}
      <div
        className={`tps-dynamic-island-shell ${shellStateClass} ${
          liveAlertItem ? 'tps-dynamic-island-shell--alert' : ''
        }`}
      >
        <button
          type="button"
          data-testid="header-dynamic-island"
          data-expanded={open ? 'true' : 'false'}
          data-peeking={showWidePill ? 'true' : 'false'}
          data-auto-expanded={autoExpanded ? 'true' : 'false'}
          aria-expanded={open}
          aria-controls="header-dynamic-island-panel"
          onClick={handleToggleOpen}
          title="Centru Live Dispecerat — click pentru detalii"
          className="tps-dynamic-island-trigger w-full h-[34px] px-3 flex items-center justify-between gap-2 rounded-full cursor-pointer"
        >
          <span className="flex items-center gap-2 min-w-0">
            <span
              aria-hidden="true"
              className={`w-2 h-2 rounded-full shrink-0 transition-colors duration-300 ${
                liveAlertItem
                  ? 'bg-[#FF9F0A] animate-ping'
                  : hasUnread
                    ? 'bg-[#0A84FF] shadow-[0_0_8px_rgba(10,132,255,0.75)]'
                    : 'bg-[#30D158] shadow-[0_0_8px_rgba(48,209,88,0.75)]'
              }`}
            />

            {open ? (
              <span className="flex items-center gap-2 min-w-0 text-[11px] font-black uppercase tracking-wider tps-di-text">
                <span>Centru Live Dispecerat</span>
                {autoExpanded && (
                  <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black bg-[#FF9F0A] text-slate-950 leading-none">
                    LIVE
                  </span>
                )}
              </span>
            ) : liveAlertItem ? (
              <span className="tps-di-ticker-slide flex items-center gap-1.5 min-w-0 text-xs font-bold">
                <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase bg-[#FF9F0A] text-slate-950 shrink-0 leading-none">
                  NOU
                </span>
                <span className="tps-di-text truncate max-w-[230px]">
                  {liveAlertItem.title}
                </span>
              </span>
            ) : hovered ? (
              <span className="tps-di-ticker-slide flex items-center gap-1.5 min-w-0 text-[11.5px] font-bold tabular-nums whitespace-nowrap">
                <BtsFrigoCargoIcon className="w-4 h-4 tps-di-emerald shrink-0" />
                <span className="tps-di-text truncate max-w-[260px]">
                  Azi: {summary.todayTripsCount}{' '}
                  {summary.todayTripsCount === 1 ? 'cursă' : 'curse'} ·{' '}
                  {summary.todayLdmSum.toFixed(1)} LDM · {peekCode}{' '}
                  {(peekRateItem?.rate ?? 0).toFixed(4)}
                </span>
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-[11.5px] font-bold tabular-nums whitespace-nowrap">
                <span className="tps-di-text">Live</span>
                <span className="tps-di-muted">·</span>
                <span className="tps-di-accent font-extrabold">
                  {summary.todayTripsCount}{' '}
                  {summary.todayTripsCount === 1 ? 'cursă' : 'curse'}
                </span>
              </span>
            )}
          </span>

          <span className="flex items-center gap-1.5 shrink-0">
            {!open &&
              (unreadMessages.length > 0 || totalOffersOrdersPending > 0) && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none tabular-nums ${
                    unreadMessages.length > 0
                      ? 'bg-[#0A84FF] text-white'
                      : 'tps-di-badge-neutral'
                  }`}
                >
                  {unreadMessages.length > 0
                    ? `${unreadMessages.length} msg`
                    : totalOffersOrdersPending}
                </span>
              )}
            {open && <X className="w-3.5 h-3.5 tps-di-muted" />}
          </span>
        </button>

        {open && (
          <div
            id="header-dynamic-island-panel"
            data-testid="header-dynamic-island-panel"
            onMouseEnter={cancelAutoTimer}
            className="tps-dynamic-island-body px-3.5 pb-3.5 pt-1 space-y-2.5 max-h-[calc(100dvh-5.5rem)] overflow-y-auto no-scrollbar"
          >
            {featuredItem && (
              <div className="tps-di-highlight rounded-2xl p-2.5 flex items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider tps-di-accent">
                    <BellRing className="w-3 h-3 shrink-0" />
                    <span>
                      {liveAlertItem
                        ? 'Notificare nouă primită acum'
                        : `Prioritar (${unreadItems.length} necitite)`}
                    </span>
                  </div>
                  <div className="text-xs font-extrabold tps-di-text truncate mt-0.5">
                    {featuredItem.title}
                  </div>
                  <div className="text-[11px] tps-di-muted truncate">
                    {featuredItem.subtitle}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleJumpTo(featuredItem.targetTab, featuredItem.trailerId)
                  }
                  className="px-3 py-1.5 rounded-full bg-[#0A84FF] hover:brightness-110 text-[11px] font-extrabold text-white shrink-0 inline-flex items-center gap-1 cursor-pointer transition"
                >
                  <span>Deschide</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2 tabular-nums">
              <button
                type="button"
                onClick={() =>
                  handleJumpTo('driver', unreadMessages[0]?.trailerId)
                }
                className="tps-di-tile rounded-2xl p-2.5 text-left cursor-pointer transition"
              >
                <div className="flex items-center justify-between gap-1 text-[10px] font-bold tps-di-muted">
                  <span>Mesaje șoferi</span>
                  <BtsCommsIcon className="w-4 h-4 tps-di-accent" />
                </div>
                <div className="text-lg font-black tps-di-text mt-1 leading-none">
                  {unreadMessages.length}
                </div>
                <div className="text-[10px] tps-di-accent font-semibold mt-1 truncate">
                  {unreadMessages.length > 0
                    ? 'Necitite · deschide'
                    : 'Cabină la zi'}
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  handleJumpTo(
                    summary.pendingProposalsCount > 0 ? 'offers' : 'today'
                  )
                }
                className="tps-di-tile rounded-2xl p-2.5 text-left cursor-pointer transition"
              >
                <div className="flex items-center justify-between gap-1 text-[10px] font-bold tps-di-muted">
                  <span>Oferte &amp; Comenzi</span>
                  <BtsFrigoCargoIcon className="w-4 h-4 tps-di-amber" />
                </div>
                <div className="text-lg font-black tps-di-text mt-1 leading-none">
                  {totalOffersOrdersPending}
                </div>
                <div className="text-[10px] tps-di-amber font-semibold mt-1 truncate">
                  {summary.pendingProposalsCount} oferte ·{' '}
                  {summary.unassignedOrdersCount} cmd.
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  handleJumpTo(
                    unreadExpensesAndDocs[0]?.targetTab || 'invoicing'
                  )
                }
                className="tps-di-tile rounded-2xl p-2.5 text-left cursor-pointer transition"
              >
                <div className="flex items-center justify-between gap-1 text-[10px] font-bold tps-di-muted">
                  <span>Bonuri &amp; Acte</span>
                  <BtsLedgerIcon className="w-4 h-4 tps-di-emerald" />
                </div>
                <div className="text-lg font-black tps-di-text mt-1 leading-none">
                  {unreadExpensesAndDocs.length}
                </div>
                <div className="text-[10px] tps-di-emerald font-semibold mt-1 truncate">
                  {unreadExpensesAndDocs.length > 0
                    ? 'De verificat'
                    : 'Documente ok'}
                </div>
              </button>
            </div>

            <div className="tps-di-strip rounded-2xl px-3 py-2 space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider tps-di-muted">
                <span>Sumar Operativ Azi</span>
                <span className="tps-di-accent">Coridor EU Live</span>
              </div>
              <div className="grid grid-cols-4 gap-2 tabular-nums">
                <div>
                  <div className="text-[10px] tps-di-muted">Curse azi</div>
                  <div className="text-sm font-black tps-di-text">
                    {summary.todayTripsCount}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] tps-di-muted">Volum azi</div>
                  <div className="text-sm font-black tps-di-accent">
                    {summary.todayLdmSum.toFixed(1)} LDM
                  </div>
                </div>
                <div>
                  <div className="text-[10px] tps-di-muted">Camioane</div>
                  <div className="text-sm font-black tps-di-emerald">
                    {summary.activeTrucksCount}/{summary.totalTrucksCount}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] tps-di-muted">Liber flotă</div>
                  <div className="text-sm font-black tps-di-text">
                    {summary.freeLdmSum.toFixed(1)} LDM
                  </div>
                </div>
              </div>
            </div>

            <BnrCurrencyPanel />

            <LdmReminderPanel variant="island" />

            <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => handleJumpTo('planning')}
                className="tps-di-quick flex-1 py-1.5 px-2.5 rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <BtsPlanningGridIcon className="w-4 h-4 tps-di-accent" />
                <span>Planificare</span>
              </button>
              <button
                type="button"
                onClick={() => handleJumpTo('control')}
                className="tps-di-quick flex-1 py-1.5 px-2.5 rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <BtsCorridorNavIcon className="w-4 h-4 tps-di-emerald" />
                <span>Hartă Live</span>
              </button>
              <button
                type="button"
                onClick={() => handleJumpTo('today')}
                className="tps-di-quick flex-1 py-1.5 px-2.5 rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <BtsPriorityTargetIcon className="w-4 h-4 tps-di-amber" />
                <span>De făcut azi</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

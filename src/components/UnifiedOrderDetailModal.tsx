import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRightLeft,
  ClipboardList,
  ExternalLink,
  FileCheck2,
  FileText,
  Loader2,
  Navigation,
  Package,
  Printer,
  Receipt,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  CargoPalletType,
  OrderStopCargoSplit,
  OrderStopPoint,
  TrailerUnit,
} from '../data/mockData';
import {
  buildTripDocFileUrl,
  type TripDocKind,
  type TripDocRecord,
} from '../data/tmsSyncClient';
import {
  WORKFLOW_STATUS_LIST,
  WORKFLOW_STATUS_META,
  computeStopAutoLdm,
  resolveOrderKmAndRate,
  resolveOrderWorkflowStatus,
  sumStopsCargoMetrics,
  type OrderWorkflowStatus,
} from '../utils/orderWorkflowStatus';
import {
  StopCargoEditorList,
  type PrimaryStopCargoState,
} from './StopCargoEditorList';
import { EuroRoPlate } from './EuroRoPlate';
import { BulkDeleteConfirmModal } from './ListViewControls';
import { buildGoogleMapsPlaceUrl } from '../utils/googleMapsLinks';

export interface UnifiedOrderModalModel {
  id: string;
  tripNumber?: string;
  clientName: string;
  fromCity: string;
  toCity: string;
  routeLabel: string;
  loadingDate: string;
  loadingWindow?: string;
  deliveryDeadline: string;
  pickupAddress: string;
  deliveryAddress: string;
  loadingRef: string;
  deliveryRef: string;
  clientRef: string;
  crossingInfo: string;
  subcontractorInfo: string;
  orderNotes: string;
  palletType: CargoPalletType;
  pallets?: number;
  weightTons: number;
  ldm: number;
  colli?: number;
  tempReq: number;
  tempMin?: number;
  tempMax?: number;
  stackable: boolean;
  palletExchange: boolean;
  extraPickups: OrderStopPoint[];
  extraDeliveries: OrderStopPoint[];
  primaryDeliveryCargo?: OrderStopCargoSplit;
  trailerId: string;
  tractorPlate?: string;
  driverName: string;
  coDriverName?: string;
  trailerTypeLabel?: string;
  revenueEur: number;
  estimatedCostEur?: number;
  deviationHours?: number;
  currency?: 'EUR' | 'RON';
  routeKm?: number;
  dislocationKm?: number;
  orderKind?: string;
  loadType?: string;
  vatPct?: number;
  paymentTermDays?: number;
  dispatcherName?: string;
  cmrStatus?: string;
  workflowStatus: OrderWorkflowStatus;
  completed?: boolean;
  linkedLoadId?: string;
}

export interface UnifiedOrderPatch {
  fromCity?: string;
  toCity?: string;
  loadingDate?: string;
  deliveryDeadline?: string;
  pickupAddress?: string;
  deliveryAddress?: string;
  loadingRef?: string;
  deliveryRef?: string;
  clientRef?: string;
  crossingInfo?: string;
  subcontractorInfo?: string;
  orderNotes?: string;
  palletType?: CargoPalletType;
  pallets?: number;
  weightTons?: number;
  ldm?: number;
  colli?: number;
  tempReq?: number;
  tempMin?: number;
  tempMax?: number;
  stackable?: boolean;
  palletExchange?: boolean;
  extraPickups?: OrderStopPoint[];
  extraDeliveries?: OrderStopPoint[];
  primaryDeliveryCargo?: OrderStopCargoSplit;
  estimatedCostEur?: number;
  deviationHours?: number;
  workflowStatus?: OrderWorkflowStatus;
  completed?: boolean;
}

export interface UnifiedOrderDetailModalProps {
  open: boolean;
  order: UnifiedOrderModalModel | null;
  onClose: () => void;
  onPatchOrder: (patch: UnifiedOrderPatch) => void;
  trailers: TrailerUnit[];
  tripDocs?: TripDocRecord[];
  authToken?: string;
  tenantId?: string;
  isDriverView?: boolean;
  onUploadTripDoc?: (payload: {
    trailerId: string;
    tripRef?: string;
    docKind: TripDocKind;
    title: string;
    fileName: string;
    base64: string;
    dispatchOnly?: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  onDeleteTripDoc?: (id: string) => Promise<void>;
  onBackToTrip?: () => void;
  planningAllocationSlot?: React.ReactNode;
  planningExtrasSlot?: React.ReactNode;
  driverActionsSlot?: React.ReactNode;
  onOpenPrintable?: (kind: 'CMR' | 'INVOICE' | 'ORDER_CONFIRMATION') => void;
  onMoveToWarehouse?: () => void;
  onMoveOrder?: () => void;
  onDeleteOrder?: () => void;
  onAttachExpense?: () => void;
  onNotify?: (msg: string) => void;
}

function normalizePlate(raw?: string): string {
  return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export const UnifiedOrderDetailModal: React.FC<UnifiedOrderDetailModalProps> = ({
  open,
  order,
  onClose,
  onPatchOrder,
  tripDocs = [],
  authToken,
  tenantId,
  isDriverView = false,
  onUploadTripDoc,
  onDeleteTripDoc,
  onBackToTrip,
  planningAllocationSlot,
  planningExtrasSlot,
  driverActionsSlot,
  onOpenPrintable,
  onMoveToWarehouse,
  onMoveOrder,
  onDeleteOrder,
  onAttachExpense,
  onNotify,
}) => {
  const docFileRef = useRef<HTMLInputElement>(null);
  const [docKindDraft, setDocKindDraft] = useState<TripDocKind>('COMANDA_CLIENT');
  const [docTitleDraft, setDocTitleDraft] = useState('');
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);
  const [pendingDeleteAction, setPendingDeleteAction] = useState<
    { kind: 'order' } | { kind: 'doc'; docId: string; title: string } | null
  >(null);

  useEffect(() => {
    if (!open) setPendingDeleteAction(null);
  }, [open, order?.id]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (pendingDeleteAction) return;
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, pendingDeleteAction]);

  if (!open || !order || typeof document === 'undefined') return null;

  const activeWorkflow = resolveOrderWorkflowStatus(order);
  const wfMeta = WORKFLOW_STATUS_META[activeWorkflow];

  const refKeys = new Set(
    [order.id, order.linkedLoadId, order.tripNumber]
      .filter(Boolean)
      .map((v) => String(v).trim().toLowerCase())
  );

  const matchingDocs = tripDocs.filter((d) => {
    const docRef = (d.tripRef || '').trim().toLowerCase();
    if (docRef && refKeys.has(docRef)) return true;
    return (
      Boolean(order.trailerId) &&
      normalizePlate(d.trailerId) === normalizePlate(order.trailerId) &&
      !docRef
    );
  });
  const visibleDocs = isDriverView
    ? matchingDocs.filter((d) => !d.dispatchOnly && d.docKind !== 'COMANDA_CLIENT')
    : matchingDocs;
  const primaryClientPdf = !isDriverView
    ? matchingDocs.find((d) => d.docKind === 'COMANDA_CLIENT')
    : undefined;

  const kmMeta = resolveOrderKmAndRate({
    route: order.routeLabel,
    revenueEur: order.revenueEur,
    ldm: order.ldm,
    routeKm: order.routeKm,
    dislocationKm: order.dislocationKm,
    estimatedCostEur: order.estimatedCostEur,
  });

  // Compute remaining delivery #1 cargo if user split cargo across deliveries, else mirror total loaded
  const primaryDeliveryCargo: OrderStopCargoSplit = order.primaryDeliveryCargo || {};
  const hasExplicitDeliverySplit =
    order.extraDeliveries.length > 0 ||
    primaryDeliveryCargo.pallets !== undefined ||
    primaryDeliveryCargo.weightTons !== undefined ||
    primaryDeliveryCargo.ldm !== undefined;

  const pickupPrimaryState: PrimaryStopCargoState = {
    city: order.fromCity,
    address: order.pickupAddress,
    date: order.loadingDate || order.loadingWindow || '',
    stopRef: order.loadingRef,
    palletType: order.palletType || 'Europallet',
    pallets: order.pallets !== undefined ? String(order.pallets) : '',
    weightTons: order.weightTons > 0 ? String(order.weightTons) : '',
    ldm: order.ldm > 0 ? String(order.ldm) : '',
    colli: order.colli !== undefined ? String(order.colli) : '',
    tempReq: String(order.tempReq),
    tempMin: order.tempMin !== undefined ? String(order.tempMin) : '',
    tempMax: order.tempMax !== undefined ? String(order.tempMax) : '',
    stackable: order.stackable,
    palletExchange: order.palletExchange,
  };

  const deliveryPrimaryState: PrimaryStopCargoState = {
    city: order.toCity,
    address: order.deliveryAddress,
    date: order.deliveryDeadline,
    stopRef: order.deliveryRef,
    palletType: primaryDeliveryCargo.palletType || order.palletType || 'Europallet',
    pallets:
      primaryDeliveryCargo.pallets !== undefined
        ? String(primaryDeliveryCargo.pallets)
        : !hasExplicitDeliverySplit && order.pallets !== undefined
          ? String(order.pallets)
          : '',
    weightTons:
      primaryDeliveryCargo.weightTons !== undefined
        ? String(primaryDeliveryCargo.weightTons)
        : !hasExplicitDeliverySplit && order.weightTons > 0
          ? String(order.weightTons)
          : '',
    ldm:
      primaryDeliveryCargo.ldm !== undefined
        ? String(primaryDeliveryCargo.ldm)
        : !hasExplicitDeliverySplit && order.ldm > 0
          ? String(order.ldm)
          : '',
    colli:
      primaryDeliveryCargo.colli !== undefined
        ? String(primaryDeliveryCargo.colli)
        : !hasExplicitDeliverySplit && order.colli !== undefined
          ? String(order.colli)
          : '',
    tempReq:
      primaryDeliveryCargo.tempReq !== undefined
        ? String(primaryDeliveryCargo.tempReq)
        : String(order.tempReq),
  };

  const loadedTotals = sumStopsCargoMetrics(
    {
      pallets: order.pallets,
      weightTons: order.weightTons,
      ldm: order.ldm,
      palletType: order.palletType,
      stackable: order.stackable,
    },
    order.extraPickups
  );

  const handlePrimaryPickupPatch = (patch: Partial<PrimaryStopCargoState>) => {
    const out: UnifiedOrderPatch = {};
    if (patch.city !== undefined) out.fromCity = patch.city;
    if (patch.address !== undefined) out.pickupAddress = patch.address;
    if (patch.date !== undefined) out.loadingDate = patch.date;
    if (patch.stopRef !== undefined) out.loadingRef = patch.stopRef;
    if (patch.palletType !== undefined) out.palletType = patch.palletType;
    if (patch.stackable !== undefined) out.stackable = patch.stackable;
    if (patch.palletExchange !== undefined) out.palletExchange = patch.palletExchange;
    if (patch.colli !== undefined) {
      const cNum = parseInt(patch.colli.trim(), 10);
      out.colli = patch.colli.trim() === '' || !Number.isFinite(cNum) ? undefined : Math.max(1, cNum);
    }
    if (patch.tempReq !== undefined) {
      const n = Number(patch.tempReq);
      if (Number.isFinite(n)) out.tempReq = n;
    }
    if (patch.tempMin !== undefined) {
      const n = Number(patch.tempMin);
      out.tempMin = patch.tempMin.trim() === '' || !Number.isFinite(n) ? undefined : n;
    }
    if (patch.tempMax !== undefined) {
      const n = Number(patch.tempMax);
      out.tempMax = patch.tempMax.trim() === '' || !Number.isFinite(n) ? undefined : n;
    }
    if (patch.pallets !== undefined) {
      const n = parseInt(patch.pallets.trim(), 10);
      out.pallets = patch.pallets.trim() === '' || !Number.isFinite(n) ? undefined : Math.max(0, n);
    }
    if (patch.weightTons !== undefined) {
      const n = parseFloat(patch.weightTons.replace(',', '.'));
      if (Number.isFinite(n) && n >= 0) out.weightTons = Math.min(24, n);
    }
    if (patch.ldm !== undefined) {
      const n = parseFloat(patch.ldm.replace(',', '.'));
      if (Number.isFinite(n) && n >= 0) out.ldm = Math.min(13.6, n);
    }
    onPatchOrder(out);
  };

  const handlePrimaryDeliveryPatch = (patch: Partial<PrimaryStopCargoState>) => {
    const out: UnifiedOrderPatch = {};
    if (patch.city !== undefined) out.toCity = patch.city;
    if (patch.address !== undefined) out.deliveryAddress = patch.address;
    if (patch.date !== undefined) out.deliveryDeadline = patch.date;
    if (patch.stopRef !== undefined) out.deliveryRef = patch.stopRef;

    const cargoFieldKeys: Array<keyof PrimaryStopCargoState> = [
      'palletType',
      'pallets',
      'weightTons',
      'ldm',
      'colli',
      'tempReq',
    ];
    if (cargoFieldKeys.some((k) => patch[k] !== undefined)) {
      const nextSplit: OrderStopCargoSplit = { ...primaryDeliveryCargo };
      if (patch.palletType !== undefined) nextSplit.palletType = patch.palletType;
      if (patch.pallets !== undefined) {
        const n = parseInt(patch.pallets.trim(), 10);
        nextSplit.pallets = patch.pallets.trim() === '' || !Number.isFinite(n) ? undefined : Math.max(0, n);
      }
      if (patch.weightTons !== undefined) {
        const n = parseFloat(patch.weightTons.replace(',', '.'));
        nextSplit.weightTons = patch.weightTons.trim() === '' || !Number.isFinite(n) ? undefined : Math.max(0, n);
      }
      if (patch.ldm !== undefined) {
        const n = parseFloat(patch.ldm.replace(',', '.'));
        nextSplit.ldm = patch.ldm.trim() === '' || !Number.isFinite(n) ? undefined : Math.max(0, n);
      } else if (patch.pallets !== undefined || patch.palletType !== undefined) {
        const pal = nextSplit.pallets ?? 0;
        nextSplit.ldm = pal > 0 ? computeStopAutoLdm(pal, nextSplit.palletType || order.palletType, order.stackable) : undefined;
      }
      if (patch.colli !== undefined) {
        const n = parseInt(patch.colli.trim(), 10);
        nextSplit.colli = patch.colli.trim() === '' || !Number.isFinite(n) ? undefined : Math.max(0, n);
      }
      if (patch.tempReq !== undefined) {
        const n = Number(patch.tempReq);
        nextSplit.tempReq = patch.tempReq.trim() === '' || !Number.isFinite(n) ? undefined : n;
      }
      out.primaryDeliveryCargo = nextSplit;
    }
    onPatchOrder(out);
  };

  const docHref = (doc: TripDocRecord) =>
    authToken
      ? buildTripDocFileUrl(doc.fileName, tenantId || 'blue-trans', authToken)
      : doc.localDataUrl || '#';

  const isTwoPlates = Boolean(
    order.tractorPlate &&
      order.tractorPlate !== '—' &&
      normalizePlate(order.tractorPlate) !== normalizePlate(order.trailerId)
  );

  return createPortal(
    <div
      onClick={onClose}
      className="modal-backdrop-lock fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto overscroll-contain"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Detalii comandă ${order.id}`}
        data-testid="unified-order-detail-modal"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl rounded-[26px] sm:rounded-[30px] tahoe-glass-elevated border border-white/15 p-4 sm:p-6 space-y-4 my-auto max-h-[92vh] overflow-y-auto overscroll-contain shadow-2xl"
      >
        {/* TOP HEADER BAR */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/15 pb-3.5">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {onBackToTrip && order.tripNumber && (
                <button
                  type="button"
                  onClick={onBackToTrip}
                  className="px-2.5 py-0.5 rounded-full bg-[#0A84FF]/20 hover:bg-[#0A84FF]/30 border border-[#0A84FF]/45 text-[#64D2FF] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3 h-3" />
                  <span>Înapoi la {order.tripNumber}</span>
                </button>
              )}
              <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-white text-[11px] font-extrabold border border-white/15">
                {order.linkedLoadId || order.id}
              </span>
              {order.tripNumber && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#0A84FF] text-white text-[11px] font-black">
                  {order.tripNumber}
                </span>
              )}
              {order.cmrStatus && (
                <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-white/75 text-[11px] font-semibold">
                  {order.cmrStatus}
                </span>
              )}
              {primaryClientPdf && (
                <a
                  href={docHref(primaryClientPdf)}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="unified-order-open-client-pdf-btn"
                  className="px-2.5 py-0.5 rounded-full bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/45 text-amber-200 text-[11px] font-bold inline-flex items-center gap-1"
                >
                  <FileText className="w-3 h-3" />
                  <span>Deschide Comandă Client PDF</span>
                  <ExternalLink className="w-2.5 h-2.5" />
                </a>
              )}
            </div>

            <h2 className="text-lg sm:text-xl font-extrabold text-white flex flex-wrap items-center gap-2 leading-tight">
              <span>{order.clientName}</span>
              <span className="text-white/35">·</span>
              <a
                href={buildGoogleMapsPlaceUrl(order.fromCity)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#64D2FF] hover:underline"
              >
                {order.fromCity}
              </a>
              <span className="text-white/45">→</span>
              <a
                href={buildGoogleMapsPlaceUrl(order.toCity)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#30D158] hover:underline"
              >
                {order.toCity}
              </a>
            </h2>

            <div className="flex flex-wrap items-center gap-2 text-xs text-white/80">
              {isTwoPlates && order.tractorPlate && (
                <>
                  <EuroRoPlate plate={order.tractorPlate} size="compact" />
                  <span className="font-black text-white/45">+</span>
                </>
              )}
              {order.trailerId && <EuroRoPlate plate={order.trailerId} size="compact" />}
              <span className="text-white/35">·</span>
              <span className="font-bold text-white">
                {order.coDriverName?.trim()
                  ? `${order.driverName} + ${order.coDriverName.trim()}`
                  : order.driverName}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isDriverView && (
              <div
                className="inline-flex items-center rounded-full border border-white/15 bg-white/[0.04] p-0.5 gap-0.5"
                role="group"
                aria-label="Status cursă"
                data-testid="unified-order-workflow-selector"
              >
                {WORKFLOW_STATUS_LIST.map((st) => {
                  const meta = WORKFLOW_STATUS_META[st];
                  const isActive = activeWorkflow === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      data-testid={`unified-wf-btn-${st}`}
                      data-workflow-status={st}
                      onClick={() =>
                        onPatchOrder({
                          workflowStatus: st,
                          completed: st === 'FINALIZAT' || st === 'FACTURAT',
                        })
                      }
                      title={meta.description}
                      className={`px-2 py-1 rounded-full text-[10px] font-extrabold transition cursor-pointer ${
                        isActive
                          ? `planning-status-badge border`
                          : 'text-white/60 hover:text-white'
                      }`}
                    >
                      {meta.label}
                    </button>
                  );
                })}
              </div>
            )}
            {isDriverView && (
              <span
                data-workflow-status={activeWorkflow}
                className="planning-status-badge px-2.5 py-1 rounded-full text-[10.5px] font-extrabold"
              >
                {wfMeta.label}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Închide detaliile comenzii"
              className="w-8 h-8 rounded-full tahoe-btn-secondary flex items-center justify-center text-white/80 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 4 SUMMARY KPI CARDS */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          <div className="tahoe-card-inner rounded-2xl p-3 border border-white/10">
            <div className="text-[10.5px] text-white/55">Capacitate &amp; Paleți</div>
            <div className="text-base font-extrabold text-white mt-0.5">
              {loadedTotals.totalLdm.toFixed(1)} LDM · {loadedTotals.totalWeightTons} t
            </div>
            {loadedTotals.totalPallets > 0 && (
              <div className="text-[11px] text-[#64D2FF] font-semibold">
                {loadedTotals.totalPallets} {order.palletType || 'paleți'}
              </div>
            )}
          </div>
          <div className="tahoe-card-inner rounded-2xl p-3 border border-white/10">
            <div className="text-[10.5px] text-white/55">Regim Temperatură</div>
            <div className="text-base font-extrabold text-cyan-300 mt-0.5">
              {order.tempReq > 0 ? `+${order.tempReq}` : order.tempReq}°C
            </div>
            {(order.tempMin !== undefined || order.tempMax !== undefined) && (
              <div className="text-[11px] text-white/60">
                Interval: {order.tempMin ?? '—'}° / {order.tempMax ?? '—'}°
              </div>
            )}
          </div>
          <div className="tahoe-card-inner rounded-2xl p-3 border border-white/10">
            <div className="text-[10.5px] text-white/55">Ansamblu Alocat</div>
            <div className="text-sm font-extrabold text-white mt-0.5 truncate">
              {isTwoPlates && order.tractorPlate
                ? `${order.tractorPlate} + ${order.trailerId}`
                : order.trailerId}
            </div>
            <div className="text-[11px] text-white/60 truncate">{order.driverName}</div>
          </div>
          {!isDriverView && (
            <div className="tahoe-card-inner rounded-2xl p-3 border border-white/10">
              <div className="text-[10.5px] text-white/55">Tarif Agreat / Profit</div>
              <div className="text-base font-extrabold text-white mt-0.5">
                {order.revenueEur} {order.currency || '€'}
              </div>
              <div className={`text-[11px] font-bold ${kmMeta.isLoss ? 'text-rose-400' : 'text-[#30D158]'}`}>
                {kmMeta.profitEur >= 0 ? '+' : ''}
                {kmMeta.profitEur} € ({kmMeta.marginPct}%)
              </div>
            </div>
          )}
        </div>

        {/* SEQUENTIAL FLOW: 1. ÎNCĂRCĂRI + MARFĂ -> 2. DESCĂRCĂRI + MARFĂ */}
        <StopCargoEditorList
          kind="PICKUP"
          primaryStop={pickupPrimaryState}
          onChangePrimary={(patch) => handlePrimaryPickupPatch(patch)}
          extraStops={order.extraPickups}
          onChangeExtraStops={(nextPickups) => {
            const sums = sumStopsCargoMetrics(
              {
                pallets: order.pallets,
                weightTons: order.weightTons,
                ldm: order.ldm,
                palletType: order.palletType,
                stackable: order.stackable,
              },
              nextPickups
            );
            onPatchOrder({
              extraPickups: nextPickups,
              ...(nextPickups.length > 0 && sums.totalLdm > 0
                ? {
                    pallets: sums.totalPallets,
                    weightTons: sums.totalWeightTons,
                    ldm: Math.min(13.6, sums.totalLdm),
                  }
                : {}),
            });
          }}
          readOnly={isDriverView}
          formUid={`unified-${order.id}`}
        />

        <StopCargoEditorList
          kind="DELIVERY"
          primaryStop={deliveryPrimaryState}
          onChangePrimary={(patch) => handlePrimaryDeliveryPatch(patch)}
          extraStops={order.extraDeliveries}
          onChangeExtraStops={(nextDeliveries) => onPatchOrder({ extraDeliveries: nextDeliveries })}
          readOnly={isDriverView}
          formUid={`unified-${order.id}`}
          totalLoadedStats={{
            pallets: loadedTotals.totalPallets,
            weightTons: loadedTotals.totalWeightTons,
            ldm: loadedTotals.totalLdm,
          }}
        />

        {/* SECTION 3: TRANSPORT REFERENCES & FINANCIAL DETAILS */}
        <div className="rounded-2xl tahoe-card-inner border border-white/15 p-3.5 space-y-3 text-xs">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-white/75">
            Referințe Transport &amp; Detalii Operaționale
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-white/70 mb-1">
                Ref. Comandă client
              </label>
              <input
                type="text"
                disabled={isDriverView}
                value={order.clientRef}
                onChange={(e) => onPatchOrder({ clientRef: e.target.value })}
                className="w-full tahoe-card-inner rounded-xl px-2.5 py-1.5 text-[16px] sm:text-xs text-white font-medium border border-white/15 disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-white/70 mb-1">
                Crossing / Feribot
              </label>
              <input
                type="text"
                disabled={isDriverView}
                value={order.crossingInfo}
                onChange={(e) => onPatchOrder({ crossingInfo: e.target.value })}
                className="w-full tahoe-card-inner rounded-xl px-2.5 py-1.5 text-[16px] sm:text-xs text-white font-medium border border-white/15 disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-white/70 mb-1">
                Subcontractor
              </label>
              <input
                type="text"
                disabled={isDriverView}
                value={order.subcontractorInfo}
                onChange={(e) => onPatchOrder({ subcontractorInfo: e.target.value })}
                className="w-full tahoe-card-inner rounded-xl px-2.5 py-1.5 text-[16px] sm:text-xs text-white font-medium border border-white/15 disabled:opacity-60"
              />
            </div>
            {!isDriverView && (
              <div>
                <label className="block text-[11px] font-semibold text-white/70 mb-1">
                  Cost Estimat (€)
                </label>
                <input
                  type="number"
                  min={0}
                  max={25000}
                  data-testid="details-order-cost-input"
                  value={order.estimatedCostEur ?? ''}
                  placeholder={String(kmMeta.costEur)}
                  onChange={(e) => {
                    const raw = e.target.value.trim();
                    onPatchOrder({
                      estimatedCostEur:
                        raw === '' ? undefined : Math.max(0, Math.round(Number(raw) || 0)),
                    });
                  }}
                  className="w-full tahoe-card-inner rounded-xl px-2.5 py-1.5 text-[16px] sm:text-xs text-white font-bold border border-white/15"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-semibold text-white/70 mb-1">
                Observații / Note cursă
              </label>
              <input
                type="text"
                disabled={isDriverView}
                value={order.orderNotes}
                onChange={(e) => onPatchOrder({ orderNotes: e.target.value })}
                className="w-full tahoe-card-inner rounded-xl px-2.5 py-1.5 text-[16px] sm:text-xs text-white font-medium border border-white/15 disabled:opacity-60"
              />
            </div>
            {!isDriverView && (
              <div>
                <label className="block text-[11px] font-semibold text-white/70 mb-1">
                  Abatere Orară (+/- h)
                </label>
                <input
                  type="number"
                  min={-72}
                  max={72}
                  data-testid="details-order-deviation-input"
                  value={order.deviationHours ?? ''}
                  onChange={(e) => {
                    const raw = e.target.value.trim();
                    onPatchOrder({
                      deviationHours: raw === '' ? undefined : Math.round(Number(raw) || 0),
                    });
                  }}
                  className="w-full tahoe-card-inner rounded-xl px-2.5 py-1.5 text-[16px] sm:text-xs text-white font-bold border border-white/15"
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] text-white/75">
            {kmMeta.totalKm > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-white/10 font-semibold">
                {kmMeta.routeKm} km
                {kmMeta.dislocationKm > 0 ? ` (+${kmMeta.dislocationKm} km disl.)` : ''}
                {!isDriverView && kmMeta.ratePerKm !== null ? ` · ${kmMeta.ratePerKm.toFixed(2)} €/km` : ''}
              </span>
            )}
            {order.orderKind && (
              <span className="px-2 py-0.5 rounded-full bg-white/10 font-semibold">
                {order.orderKind}
                {order.loadType ? ` · ${order.loadType}` : ''}
              </span>
            )}
            {!isDriverView && order.vatPct !== undefined && (
              <span className="px-2 py-0.5 rounded-full bg-white/10 font-semibold">
                TVA {order.vatPct}%
              </span>
            )}
            {order.paymentTermDays && !isDriverView && (
              <span className="px-2 py-0.5 rounded-full bg-white/10 font-semibold">
                Scadență {order.paymentTermDays} zile
              </span>
            )}
            {order.dispatcherName && (
              <span className="px-2 py-0.5 rounded-full bg-white/10 font-semibold">
                Dispecer: {order.dispatcherName}
              </span>
            )}
          </div>
        </div>

        {/* OPTIONAL PLANNING QUICK ALLOCATION CONTROLS */}
        {planningAllocationSlot}

        {/* DOCUMENTS: CLIENT PDF & DRIVER DOCS */}
        {onUploadTripDoc && !isDriverView && (
          <div className="tahoe-card-inner rounded-2xl p-3.5 border border-white/15 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 shrink-0" />
                <span>Comandă PDF Client &amp; Documente Cursă ({order.trailerId || 'Dispecerat'})</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[auto_1fr_auto] gap-2 items-center text-xs">
              <select
                aria-label="Tip document cursă"
                value={docKindDraft}
                onChange={(e) => setDocKindDraft(e.target.value as TripDocKind)}
                className="h-9 rounded-xl px-2.5 bg-black/35 border border-white/15 text-[16px] sm:text-xs text-white font-semibold"
              >
                <option value="COMANDA_CLIENT">Comandă PDF Client (doar Dispecerat)</option>
                <option value="COMANDA">Comandă cursă (Șofer)</option>
                <option value="AVIZ">Aviz marfă / CMR</option>
                <option value="RAMPA">Instrucțiune Rampă / Cod</option>
                <option value="AUTORIZATIE">Autorizație / Vamă</option>
                <option value="ALTUL">Alt document</option>
              </select>
              <input
                type="text"
                value={docTitleDraft}
                onChange={(e) => setDocTitleDraft(e.target.value)}
                placeholder="Titlu document"
                className="h-9 rounded-xl px-3 bg-black/35 border border-white/15 text-[16px] sm:text-xs text-white"
              />
              <input
                ref={docFileRef}
                type="file"
                accept=".pdf,image/jpeg,image/png,image/webp"
                className="hidden"
                data-testid="order-client-pdf-input"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  setIsUploadingDoc(true);
                  const reader = new FileReader();
                  reader.onload = async () => {
                    try {
                      const resp = await onUploadTripDoc({
                        trailerId: order.trailerId || 'DISPECERAT',
                        tripRef: order.linkedLoadId || order.id,
                        docKind: docKindDraft,
                        title: docTitleDraft.trim() || `${docKindDraft} · ${file.name}`,
                        fileName: file.name,
                        base64: String(reader.result || ''),
                        dispatchOnly: docKindDraft === 'COMANDA_CLIENT',
                      });
                      if (resp.ok) {
                        setDocTitleDraft('');
                        onNotify?.(
                          docKindDraft === 'COMANDA_CLIENT'
                            ? `PDF Client atașat comenzii: ${file.name}`
                            : `Document trimis în Portal Șofer (${order.trailerId}): ${file.name}`
                        );
                      } else {
                        onNotify?.(resp.error || 'Eroare la încărcarea documentului.');
                      }
                    } finally {
                      setIsUploadingDoc(false);
                    }
                  };
                  reader.readAsDataURL(file);
                }}
              />
              <button
                type="button"
                disabled={isUploadingDoc}
                data-testid="order-client-pdf-upload-btn"
                onClick={() => docFileRef.current?.click()}
                className="h-9 px-4 rounded-xl tahoe-btn-primary text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                {isUploadingDoc ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : docKindDraft === 'COMANDA_CLIENT' ? (
                  <Upload className="w-3.5 h-3.5" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>{docKindDraft === 'COMANDA_CLIENT' ? 'Încarcă PDF' : 'Trimite'}</span>
              </button>
            </div>

            {visibleDocs.length === 0 ? (
              <div className="text-[11px] text-white/50">
                Niciun document atașat încă pentru această comandă.
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {visibleDocs.map((doc) => (
                  <div
                    key={doc.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px]"
                  >
                    <span className="px-1.5 py-0.5 rounded bg-[#0A84FF]/25 text-[#64D2FF] text-[9px] font-extrabold">
                      {doc.docKind === 'COMANDA_CLIENT' ? 'PDF CLIENT' : doc.docKind}
                    </span>
                    <a
                      href={docHref(doc)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-white hover:text-[#64D2FF] truncate max-w-[200px]"
                    >
                      {doc.title}
                    </a>
                    {onDeleteTripDoc && (
                      <button
                        type="button"
                        onClick={() =>
                          setPendingDeleteAction({
                            kind: 'doc',
                            docId: doc.id,
                            title: doc.title,
                          })
                        }
                        title={`Șterge ${doc.title}`}
                        aria-label={`Șterge ${doc.title}`}
                        className="text-rose-400 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* COLLAPSIBLE / SECONDARY PLANNING ROUTE & BI-TEMP SLOT */}
        {planningExtrasSlot}

        {/* FOOTER ACTIONS BAR */}
        {isDriverView ? (
          driverActionsSlot || (
            <div className="pt-2 border-t border-white/15 flex flex-wrap items-center justify-end gap-2">
              {onOpenPrintable && (
                <button
                  type="button"
                  onClick={() => onOpenPrintable('CMR')}
                  className="px-4 py-2 rounded-full tahoe-btn-primary text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Deschide CMR</span>
                </button>
              )}
              {onAttachExpense && (
                <button
                  type="button"
                  onClick={onAttachExpense}
                  className="px-4 py-2 rounded-full tahoe-btn-secondary text-white/90 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Receipt className="w-3.5 h-3.5" />
                  <span>Atașează bon</span>
                </button>
              )}
              <a
                href={buildGoogleMapsPlaceUrl(order.toCity)}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-full tahoe-btn-secondary text-white/90 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>Deschide Google Maps</span>
              </a>
            </div>
          )
        ) : (
          <div className="pt-2 border-t border-white/15 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {onOpenPrintable && (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenPrintable('ORDER_CONFIRMATION')}
                    className="px-3.5 py-2 rounded-full tahoe-btn-secondary text-white/90 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ClipboardList className="w-3.5 h-3.5" />
                    <span>Comandă PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenPrintable('CMR')}
                    className="px-3.5 py-2 rounded-full tahoe-btn-secondary text-white/90 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileCheck2 className="w-3.5 h-3.5" />
                    <span>Print CMR</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenPrintable('INVOICE')}
                    className="px-3.5 py-2 rounded-full tahoe-btn-secondary text-white/90 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Receipt className="w-3.5 h-3.5" />
                    <span>Factură / Proformă</span>
                  </button>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onMoveToWarehouse && (
                <button
                  type="button"
                  data-testid="move-active-order-warehouse-btn"
                  onClick={onMoveToWarehouse}
                  className="px-3.5 py-2 rounded-full bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/35 text-sky-200 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Package className="w-3.5 h-3.5" />
                  <span>Mută în Depozit</span>
                </button>
              )}
              {onMoveOrder && (
                <button
                  type="button"
                  data-testid={`card-detail-move-btn-${order.id}`}
                  onClick={onMoveOrder}
                  className="px-4 py-2 rounded-full bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowRightLeft className="w-3.5 h-3.5" />
                  <span>Mută</span>
                </button>
              )}
              {onDeleteOrder && (
                <button
                  type="button"
                  data-testid="unified-order-delete-btn"
                  onClick={() => setPendingDeleteAction({ kind: 'order' })}
                  className="px-3.5 py-2 rounded-full bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Șterge</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <BulkDeleteConfirmModal
        open={Boolean(pendingDeleteAction)}
        title={
          pendingDeleteAction?.kind === 'doc'
            ? 'Ștergi documentul atașat?'
            : 'Ștergi partida din planificare?'
        }
        subtitle="Operațiune ireversibilă"
        count={1}
        previewLabels={
          pendingDeleteAction?.kind === 'doc'
            ? [pendingDeleteAction.title]
            : [`${order.id} · ${order.clientName} (${order.fromCity} → ${order.toCity})`]
        }
        confirmLabel="Confirmă ștergerea"
        onCancel={() => setPendingDeleteAction(null)}
        onConfirm={() => {
          const act = pendingDeleteAction;
          setPendingDeleteAction(null);
          if (!act) return;
          if (act.kind === 'doc') {
            void onDeleteTripDoc?.(act.docId);
          } else {
            onDeleteOrder?.();
          }
        }}
      />
    </div>,
    document.body
  );
};

import React, { useState, useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { EuroRoPlate } from './EuroRoPlate';
import {
  Plus,
  ArrowLeft,
  ArrowRight,
  Package,
  CheckCircle2,
  Calculator,
  Search,
  Printer,
  FileCheck2,
  Receipt,
  Loader2,
  AlertCircle,
  Clock,
  Upload,
  FileText,
  Trash2,
  ClipboardList,
  Send,
  X,
  XCircle,
  Eye,
  MoreHorizontal,
} from 'lucide-react';
import {
  BulkActionBar,
  BulkCheckbox,
  BulkDeleteConfirmModal,
  CheckboxTh,
  ExportExcelButton,
  ImportSpreadsheetButton,
  ListPaginationBar,
  SortableTh,
  TAHOE_CELL_BORDER_STYLE,
  TAHOE_TABLE_SCROLL_CLASS,
  TAHOE_TABLE_STYLE,
  TAHOE_TABLE_WRAPPER_CLASS,
  ViewModeToggle,
  getTahoeRowStyle,
  paginateItems,
  toggleSortState,
  usePersistedPageSize,
  usePersistedViewMode,
  useTableSelection,
  type SortState,
} from './ListViewControls';
import {
  CargoOrder,
  OrderDirectionKind,
  OrderLoadType,
  OrderStopCargoSplit,
  OrderStopPoint,
  OrderTariffMode,
  TrailerUnit,
  formatCountryBadge,
  type OrderWorkflowStatus,
} from '../data/mockData';
import {
  computeLdmFromPallets,
  evaluateAllocation,
} from '../data/ldmEngine';
import { exportRowsToExcel } from '../utils/exportExcel';
import { SpreadsheetImportModal } from './SpreadsheetImportModal';
import { PdfOrderUploadBox } from './PdfOrderUploadBox';
import type { ParsedPdfOrderItem } from '../utils/pdfOrderParser';
import {
  type TripDocKind,
  type TripDocRecord,
} from '../data/tmsSyncClient';
import { FloatingToast } from './FloatingToast';
import {
  ClientDropdownSelect,
  type ClientWorkLocation,
  loadSavedClients,
} from './ClientDropdownSelect';
import {
  CmrAndInvoiceModal,
  PrintableTripDocData,
} from './CmrAndInvoiceModal';
import {
  HOUR_SLOTS,
  type CargoPalletType,
  type HourlyPlanningCard,
} from './Planning7DaysView';
import {
  StopCargoEditorList,
  type PrimaryStopCargoState,
} from './StopCargoEditorList';
import {
  UnifiedOrderDetailModal,
  type UnifiedOrderModalModel,
  type UnifiedOrderPatch,
} from './UnifiedOrderDetailModal';
import {
  WORKFLOW_STATUS_META,
  buildRoadDistanceWithDetourLabel,
  parseOrderChronologicalMs,
  resolveOrderDateDisplay,
  resolveOrderKmAndRate,
  resolveOrderWorkflowStatus,
  sumStopsCargoMetrics,
} from '../utils/orderWorkflowStatus';
import {
  getRealFleet,
  type MasinileMeleItem,
} from './FleetVinAndDossierModal';
import type { DriverDocumentRecord } from './TmsOperationsView';
import { CountrySvgFlag } from './CountryFlagBadge';
import { getNextAvailableTripNumber, resolveStopCountryCode } from '../utils/tripGrouping';
import {
  buildGoogleMapsDirectionsUrl,
  computeHgvRouteMetrics,
  resolveHgvVehicleProfile,
} from '../utils/googleMapsLinks';
import {
  findFirstFuturePlanningSlot,
  formatPlanningOrderPosition,
  formatRomaniaClockSnapshot,
  getDefaultRomaniaTripDateTimes,
  getMinRomaniaDateTimeLocal,
  getPlanningWeekMeta,
  getRomaniaZonedNow,
  isPlanningSlotInPast,
  isRomaniaDateTimeLocalInPast,
  mapDateTimeLocalToPlanningSlot,
} from '../utils/romaniaTime';

export interface DirectOrderAllocation {
  trailerId: string;
  tractorPlate?: string;
  weekOffset?: number;
  dayIndex: number;
  hourSlot: string;
}

type PrintableDocWithTripExtras = PrintableTripDocData & {
  palletType?: CargoPalletType;
  colli?: number;
  tempMin?: number;
  tempMax?: number;
  stackable?: boolean;
  palletExchange?: boolean;
  loadingRef?: string;
  deliveryRef?: string;
  crossingInfo?: string;
  subcontractorInfo?: string;
};

type CargoOrderWithTripExtras = CargoOrder & {
  palletType?: CargoPalletType;
  colli?: number;
};

type UnifiedOrderRow =
  | {
      kind: 'ACTIVE_LOAD';
      id: string;
      client: string;
      route: string;
      cargoDesc: string;
      ldm: number;
      weightTons: number;
      temp: string;
      trailerDisplay: string;
      statusLabel: string;
      workflowStatus: OrderWorkflowStatus;
      loadingDateDisplay: string;
      deliveryDateDisplay: string;
      chronologicalMs: number;
      revenueEur: number;
      load: ActiveLoadItem;
      linkedCard?: HourlyPlanningCard;
    }
  | {
      kind: 'PENDING_ORDER';
      id: string;
      client: string;
      route: string;
      cargoDesc: string;
      ldm: number;
      weightTons: number;
      temp: string;
      trailerDisplay: string;
      statusLabel: string;
      workflowStatus: OrderWorkflowStatus;
      loadingDateDisplay: string;
      deliveryDateDisplay: string;
      chronologicalMs: number;
      revenueEur: number;
      order: CargoOrder;
      linkedCard?: HourlyPlanningCard;
    };

export interface ActiveLoadItem {
  id: string;
  client: string;
  route: string;
  cargoDesc: string;
  ldm: number;
  weightTons: number;
  pallets?: number;
  palletType?: CargoPalletType;
  colli?: number;
  tempMin?: number;
  tempMax?: number;
  stackable?: boolean;
  palletExchange?: boolean;
  loadingRef?: string;
  deliveryRef?: string;
  crossingInfo?: string;
  subcontractorInfo?: string;
  pickupAddress?: string;
  deliveryAddress?: string;
  loadingDate?: string;
  loadingWindow?: string;
  deliveryDeadline?: string;
  clientRef?: string;
  temp: string;
  trailerId: string;
  status: 'În tranzit' | 'Planificată' | 'Descărcare' | 'Finalizată';
  workflowStatus?: OrderWorkflowStatus;
  cmrStatus: 'CMR Semnat Digital' | 'CMR Activ' | 'În așteptare aviz';
  revenueEur: number;
  orderKind?: OrderDirectionKind;
  loadType?: OrderLoadType;
  tariffMode?: OrderTariffMode;
  ratePerKm?: number;
  routeKm?: number;
  dislocationKm?: number;
  currency?: 'EUR' | 'RON';
  vatPct?: number;
  paymentTermDays?: number;
  dispatcherName?: string;
  orderNotes?: string;
  extraPickups?: OrderStopPoint[];
  extraDeliveries?: OrderStopPoint[];
  primaryDeliveryCargo?: OrderStopCargoSplit;
  estimatedCostEur?: number;
  deviationHours?: number;
}

interface OrdersAndTripsViewProps {
  unassignedOrders: CargoOrder[];
  trailers: TrailerUnit[];
  activeLoads: ActiveLoadItem[];
  setActiveLoads: React.Dispatch<React.SetStateAction<ActiveLoadItem[]>>;
  invoicedTripRefs?: Set<string>;
  onCreateOrder: (
    newOrder: CargoOrder,
    directAllocation?: DirectOrderAllocation
  ) => void;
  onImportOrders?: (
    nextOrders: CargoOrder[],
    meta: { fileName: string; addedCount: number; updatedCount: number }
  ) => void;
  onAssignOrderToTrailer: (
    orderId: string,
    trailerId: string,
    targetDayIndex?: number,
    targetHourSlot?: string,
    targetWeekOffset?: number,
    tripOptions?: {
      createNewTrip?: boolean;
      tractorPlate?: string;
      driverName?: string;
    }
  ) => void;
  focusAllocationNonce?: number;
  planningCards?: HourlyPlanningCard[];
  fleetItems?: MasinileMeleItem[];
  driversList?: DriverDocumentRecord[];
  tripDocs?: TripDocRecord[];
  authToken?: string;
  tenantId?: string;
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
  onUpdateActiveLoadSync?: (updatedLoad: ActiveLoadItem) => void;
  onUpdatePendingOrder?: (updatedOrder: CargoOrder) => void;
  onBulkUpdatePendingOrders?: (
    ids: string[],
    updater: (order: CargoOrder) => CargoOrder
  ) => void;
  onDeletePendingOrders?: (ids: string[]) => void;
  onMoveOrderToWarehouse?: (
    orderId: string,
    opts?: {
      warehouseLocation?: string;
      warehouseTrailerId?: string;
      warehouseNote?: string;
    }
  ) => void;
  currentUserName?: string;
}

export const INITIAL_ACTIVE_LOADS: ActiveLoadItem[] = [
  {
    id: 'LD-9023',
    client: 'Agrana Fruit Austria',
    route: 'Oradea (RO) → Viena (AT)',
    cargoDesc: '14 pal · Fructe refrigerate',
    pallets: 14,
    ldm: 4.2,
    weightTons: 5.6,
    loadingDate: '14.12.2026',
    deliveryDeadline: '16.12.2026',
    temp: '+4°C (Z2)',
    trailerId: 'BH 67 STS',
    status: 'În tranzit',
    workflowStatus: 'PLANIFICAT',
    cmrStatus: 'CMR Activ',
    revenueEur: 980,
  },
  {
    id: 'LD-9022',
    client: 'Unilever Frozen Europe',
    route: 'Oradea (RO) → Rotterdam (NL)',
    cargoDesc: '16 pal · Produse congelate',
    pallets: 16,
    ldm: 5.2,
    weightTons: 9.8,
    loadingDate: '14.12.2026',
    deliveryDeadline: '17.12.2026',
    temp: '-18°C (Z1)',
    trailerId: 'BH 67 STS',
    status: 'În tranzit',
    workflowStatus: 'PLANIFICAT',
    cmrStatus: 'CMR Activ',
    revenueEur: 2150,
  },
  {
    id: 'LD-9021',
    client: 'Royal FloraHolland',
    route: 'Rotterdam (NL) → Stockholm (SE)',
    cargoDesc: '18 pal · Flori & Plante',
    pallets: 18,
    ldm: 6.8,
    weightTons: 9.4,
    loadingDate: '15.12.2026',
    deliveryDeadline: '18.12.2026',
    temp: '+4°C (Z1)',
    trailerId: 'BH 75 STS',
    status: 'În tranzit',
    workflowStatus: 'PLANIFICAT',
    cmrStatus: 'CMR Activ',
    revenueEur: 2450,
  },
  {
    id: 'LD-9020',
    client: 'Transilvania Lactate',
    route: 'Cluj (RO) → Stuttgart (DE)',
    cargoDesc: '24 pal · Bi-Temp Lactate & Carne',
    pallets: 24,
    ldm: 9.6,
    weightTons: 15.8,
    loadingDate: '16.12.2026',
    deliveryDeadline: '19.12.2026',
    temp: '-18°C / +4°C',
    trailerId: 'BH 74 STS',
    status: 'Descărcare',
    workflowStatus: 'DESCARCAT',
    cmrStatus: 'CMR Semnat Digital',
    revenueEur: 2390,
  },
];

export const OrdersAndTripsView: React.FC<OrdersAndTripsViewProps> = ({
  unassignedOrders,
  trailers,
  activeLoads,
  setActiveLoads,
  onCreateOrder,
  onImportOrders,
  onAssignOrderToTrailer,
  focusAllocationNonce,
  tripDocs = [],
  authToken = '',
  tenantId = 'blue-trans',
  onUploadTripDoc,
  onDeleteTripDoc,
  onUpdateActiveLoadSync,
  onUpdatePendingOrder,
  onBulkUpdatePendingOrders,
  onDeletePendingOrders,
  onMoveOrderToWarehouse,
  currentUserName = 'Dispecer',
  planningCards = [],
  fleetItems,
  driversList = [],
  invoicedTripRefs,
}) => {
  const [showImportOrdersModal, setShowImportOrdersModal] = useState(false);
  const formUid = useId();
  const allocationPanelRef = useRef<HTMLDivElement>(null);
  const allocationHeadingRef = useRef<HTMLHeadingElement>(null);
  const scrollOpRef = useRef(0);
  const [highlightAllocation, setHighlightAllocation] = useState(false);

  useEffect(() => {
    if (!focusAllocationNonce) return;
    const panel = allocationPanelRef.current;
    if (!panel) return;
    const opId = ++scrollOpRef.current;
    setHighlightAllocation(false);

    const runScroll = async () => {
      const maybePromise: unknown = panel.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
      if (maybePromise instanceof Promise) {
        await maybePromise;
      } else {
        await new Promise<void>((resolve) => {
          let timerId: number | undefined;
          const finish = () => {
            window.clearTimeout(timerId);
            window.removeEventListener('scrollend', finish);
            window.removeEventListener('scroll', onScroll);
            resolve();
          };
          const onScroll = () => {
            window.clearTimeout(timerId);
            timerId = window.setTimeout(finish, 110);
          };
          window.addEventListener('scrollend', finish, { once: true });
          window.addEventListener('scroll', onScroll, { passive: true });
          timerId = window.setTimeout(finish, 120);
        });
      }
      if (opId !== scrollOpRef.current) return;
      allocationHeadingRef.current?.focus({ preventScroll: true });
      setHighlightAllocation(true);
      window.setTimeout(() => {
        if (opId === scrollOpRef.current) {
          setHighlightAllocation(false);
        }
      }, 1800);
    };

    requestAnimationFrame(() => {
      void runScroll();
    });
  }, [focusAllocationNonce]);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [lossOnlyFilter, setLossOnlyFilter] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [ordersViewMode, setOrdersViewMode] = usePersistedViewMode(
    'bluetrans_orders_view_v1',
    'list'
  );
  const [ordersPageSize, setOrdersPageSize] = usePersistedPageSize(
    'bluetrans_orders_pagesize_v1',
    10
  );
  const [ordersPage, setOrdersPage] = useState(1);
  const [orderSort, setOrderSort] = useState<
    SortState<'id' | 'client' | 'route' | 'date' | 'ldm' | 'trailer' | 'revenue' | 'status'> | null
  >(null);
  const [viewingOrder, setViewingOrder] = useState<ActiveLoadItem | null>(null);
  const [viewingPendingOrder, setViewingPendingOrder] = useState<CargoOrder | null>(null);
  const [openRowMenu, setOpenRowMenu] = useState<{
    order: CargoOrder;
    top: number;
    left: number;
  } | null>(null);
  const [pendingPdfAttachment, setPendingPdfAttachment] = useState<{
    fileName: string;
    base64: string;
  } | null>(null);
  const [ordersSubView, setOrdersSubView] = useState<'LIST' | 'NEW_ORDER'>('LIST');
  const showNewOrderModal = ordersSubView === 'NEW_ORDER';
  const setShowNewOrderModal = (open: boolean) =>
    setOrdersSubView(open ? 'NEW_ORDER' : 'LIST');
  const [newOrderModalKey, setNewOrderModalKey] = useState(0);
  const [printableDoc, setPrintableDoc] =
    useState<PrintableTripDocData | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Acțiuni în masă — Comenzi & curse
  const [showBulkEditOrders, setShowBulkEditOrders] = useState(false);
  const [bulkOrderStatus, setBulkOrderStatus] = useState<
    'KEEP' | ActiveLoadItem['status']
  >('KEEP');
  const [bulkOrderCmrStatus, setBulkOrderCmrStatus] = useState<
    'KEEP' | ActiveLoadItem['cmrStatus']
  >('KEEP');
  const [bulkOrderTrailerId, setBulkOrderTrailerId] = useState('');
  const [bulkOrderTemp, setBulkOrderTemp] = useState('');
  const [showBulkDeleteOrders, setShowBulkDeleteOrders] = useState(false);

  const realFleet = React.useMemo(() => getRealFleet(fleetItems), [fleetItems]);
  const idleTrailers = realFleet.trailers.filter(
    (v) => !trailers.some((t) => t.id === v.plate)
  );

  useEffect(() => {
    setOrdersPage(1);
    setOpenRowMenu(null);
  }, [statusFilter, searchQuery, ordersPageSize, orderSort]);

  useEffect(() => {
    if (!openRowMenu) return;
    const closeMenu = () => setOpenRowMenu(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenRowMenu(null);
    };
    window.addEventListener('click', closeMenu);
    window.addEventListener('scroll', closeMenu, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('click', closeMenu);
      window.removeEventListener('scroll', closeMenu, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [openRowMenu]);

  useEffect(() => {
    // Dedicated full-tab `showNewOrderModal` renders inline in the page and MUST NOT lock body scroll
    const hasOverlayModal = Boolean(
      viewingOrder ||
      viewingPendingOrder ||
      printableDoc ||
      showBulkEditOrders ||
      showBulkDeleteOrders ||
      showImportOrdersModal
    );
    if (hasOverlayModal) {
      document.body.classList.add('modal-scroll-locked');
      document.body.style.overflow = 'hidden';
    } else {
      document.body.classList.remove('modal-scroll-locked');
      document.body.style.overflow = '';
    }
    const hasAnyDismissible = Boolean(hasOverlayModal || showNewOrderModal);
    if (!hasAnyDismissible) {
      return () => {
        document.body.classList.remove('modal-scroll-locked');
        document.body.style.overflow = '';
      };
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (showBulkDeleteOrders || showImportOrdersModal) return;
      if (printableDoc) {
        setPrintableDoc(null);
        return;
      }
      if (showBulkEditOrders) {
        setShowBulkEditOrders(false);
        return;
      }
      if (viewingOrder || viewingPendingOrder) {
        setViewingOrder(null);
        setViewingPendingOrder(null);
        return;
      }
      if (showNewOrderModal) {
        setShowNewOrderModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.classList.remove('modal-scroll-locked');
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [
    showNewOrderModal,
    viewingOrder,
    viewingPendingOrder,
    printableDoc,
    showBulkEditOrders,
    showBulkDeleteOrders,
    showImportOrdersModal,
  ]);

  // 3-Step Trip Creation Wizard State (matching Image 4 bottom panel: 1 Detalii -> 2 Alocare -> 3 Confirmare)
  const [roClock, setRoClock] = useState(() =>
    formatRomaniaClockSnapshot(getRomaniaZonedNow())
  );
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3>(1);
  const [selectedOrderForTrip, setSelectedOrderForTrip] = useState<string>(
    unassignedOrders[0]?.id || 'CMD-951'
  );
  const [selectedTrailerForTrip, setSelectedTrailerForTrip] = useState<string>(
    trailers[0]?.id || 'BH 67 STS'
  );
  const [wizardTripMode, setWizardTripMode] = useState<'EXISTING_TRIP' | 'NEW_TRIP'>(
    'EXISTING_TRIP'
  );
  const [newTripTractorPlate, setNewTripTractorPlate] = useState<string>(
    () => realFleet.tractors[0]?.plate || 'BH 46 STS'
  );
  const [newTripDriverName, setNewTripDriverName] = useState<string>(
    () =>
      driversList[0]?.name ||
      trailers[0]?.driver1?.name ||
      'Popa Ioan'
  );
  const [departureDate, setDepartureDate] = useState<string>(
    () => getDefaultRomaniaTripDateTimes().departureLocal
  );
  const [arrivalDate, setArrivalDate] = useState<string>(
    () => getDefaultRomaniaTripDateTimes().arrivalLocal
  );
  const minRoDateTimeLocal = getMinRomaniaDateTimeLocal(roClock.zdt);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setRoClock(formatRomaniaClockSnapshot(getRomaniaZonedNow()));
    }, 15000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (
      unassignedOrders.length > 0 &&
      !unassignedOrders.some((o) => o.id === selectedOrderForTrip)
    ) {
      setSelectedOrderForTrip(unassignedOrders[0].id);
    }
  }, [unassignedOrders, selectedOrderForTrip]);

  // New Order Form State (always clean on open — auto-filled only when picking a client)
  const [newClient, setNewClient] = useState('');
  const [selectedClientWorkLocs, setSelectedClientWorkLocs] = useState<ClientWorkLocation[]>([]);
  const [newFromCity, setNewFromCity] = useState('');
  const [newFromCountry, setNewFromCountry] = useState('');
  const [newToCity, setNewToCity] = useState('');
  const [newToCountry, setNewToCountry] = useState('');
  const [newPickupAddress, setNewPickupAddress] = useState<string>('');
  const [newDeliveryAddress, setNewDeliveryAddress] = useState<string>('');
  const [newLoadingDate, setNewLoadingDate] = useState<string>('');
  const [newDeliveryDate, setNewDeliveryDate] = useState<string>('');
  const [newClientRef, setNewClientRef] = useState<string>('');
  const [newLdm, setNewLdm] = useState<string>('');
  const [newLdmManualOverride, setNewLdmManualOverride] = useState<boolean>(false);
  const [newWeight, setNewWeight] = useState<string>('');
  const [newPallets, setNewPallets] = useState<string>('');
  const [newPalletType, setNewPalletType] = useState<CargoPalletType>('Europallet');
  const [newStackable, setNewStackable] = useState<boolean>(false);
  const [newPalletExchange, setNewPalletExchange] = useState<boolean>(false);
  const [newColli, setNewColli] = useState<string>('');
  const [newTemp, setNewTemp] = useState<string>('');
  const [newTempMin, setNewTempMin] = useState<string>('');
  const [newTempMax, setNewTempMax] = useState<string>('');
  const [newLoadingRef, setNewLoadingRef] = useState<string>('');
  const [newDeliveryRef, setNewDeliveryRef] = useState<string>('');
  const [newCrossingInfo, setNewCrossingInfo] = useState<string>('');
  const [newSubcontractorInfo, setNewSubcontractorInfo] = useState<string>('');
  const [newPrimaryDeliveryCargo, setNewPrimaryDeliveryCargo] = useState<Partial<PrimaryStopCargoState>>({});
  const [newRevenue, setNewRevenue] = useState<string>('');
  const [newOrderKind, setNewOrderKind] = useState<OrderDirectionKind>('Import');
  const [newLoadType, setNewLoadType] = useState<OrderLoadType>('LTL');
  const [newTariffMode, setNewTariffMode] = useState<OrderTariffMode>('FIXED');
  const [newRatePerKm, setNewRatePerKm] = useState<string>('');
  const [newRouteKm, setNewRouteKm] = useState<string>('');
  const [newDislocationKm, setNewDislocationKm] = useState<string>('');
  const [newCurrency, setNewCurrency] = useState<'EUR' | 'RON'>('EUR');
  const [newVatPct, setNewVatPct] = useState<string>('0');
  const [newPaymentTermDays, setNewPaymentTermDays] = useState<string>('30');
  const [newOrderNotes, setNewOrderNotes] = useState<string>('');
  const [newEstimatedCostEur, setNewEstimatedCostEur] = useState<string>('');
  const [newDeviationHours, setNewDeviationHours] = useState<string>('');
  const [newExtraPickups, setNewExtraPickups] = useState<OrderStopPoint[]>([]);
  const [newExtraDeliveries, setNewExtraDeliveries] = useState<OrderStopPoint[]>([]);
  const [newAllocationMode, setNewAllocationMode] = useState<
    'DIRECT' | 'UNASSIGNED' | 'WAREHOUSE'
  >('DIRECT');
  const [newWarehouseLocation, setNewWarehouseLocation] = useState<string>(
    'Depozit Oradea (Blue Trans)'
  );
  const [newWarehouseTrailerId, setNewWarehouseTrailerId] = useState<string>('');
  const [newWarehouseNote, setNewWarehouseNote] = useState<string>('');
  const [newTrailerId, setNewTrailerId] = useState<string>(
    trailers[0]?.id || 'BH 67 STS'
  );
  const [newWeekOffset, setNewWeekOffset] = useState<number>(
    () => findFirstFuturePlanningSlot({}).weekOffset
  );
  const [newDayIndex, setNewDayIndex] = useState<number>(
    () => findFirstFuturePlanningSlot({}).dayIndex
  );
  const [newHourSlot, setNewHourSlot] = useState<string>(
    () => findFirstFuturePlanningSlot({}).hourSlot
  );
  const [modalError, setModalError] = useState<string | null>(null);

  // Whenever the New Order modal opens, ensure the proposed day & hour are strictly in the future (Romania TZ)
  useEffect(() => {
    if (!showNewOrderModal) return;
    const freshNow = getRomaniaZonedNow();
    setRoClock(formatRomaniaClockSnapshot(freshNow));
    const slot = findFirstFuturePlanningSlot({ zdtNow: freshNow });
    const slotIso = getPlanningWeekMeta(slot.weekOffset, freshNow).days[slot.dayIndex]?.isoDate || '';
    const slotRoDate = slotIso ? `${slotIso.slice(8, 10)}.${slotIso.slice(5, 7)}.${slotIso.slice(0, 4)}` : '';
    setNewWeekOffset(slot.weekOffset);
    setNewDayIndex(slot.dayIndex);
    setNewHourSlot(slot.hourSlot);
    setModalError(null);
    setNewAllocationMode('DIRECT');
    setNewClient('');
    setSelectedClientWorkLocs([]);
    setNewFromCity('');
    setNewFromCountry('');
    setNewToCity('');
    setNewToCountry('');
    setNewPickupAddress('');
    setNewDeliveryAddress('');
    setNewLoadingDate(slotRoDate);
    setNewDeliveryDate('');
    setNewClientRef('');
    setNewLdm('');
    setNewLdmManualOverride(false);
    setNewWeight('');
    setNewPallets('');
    setNewPalletType('Europallet');
    setNewStackable(false);
    setNewPalletExchange(false);
    setNewColli('');
    setNewTemp('');
    setNewTempMin('');
    setNewTempMax('');
    setNewLoadingRef('');
    setNewDeliveryRef('');
    setNewCrossingInfo('');
    setNewSubcontractorInfo('');
    setNewPrimaryDeliveryCargo({});
    setNewRevenue('');
    setNewOrderKind('Import');
    setNewLoadType('LTL');
    setNewTariffMode('FIXED');
    setNewRatePerKm('');
    setNewRouteKm('');
    setNewDislocationKm('');
    setNewCurrency('EUR');
    setNewVatPct('0');
    setNewPaymentTermDays('30');
    setNewOrderNotes('');
    setNewEstimatedCostEur('');
    setNewDeviationHours('');
    setNewExtraPickups([]);
    setNewExtraDeliveries([]);
    setNewWarehouseLocation('Depozit Oradea (Blue Trans)');
    setNewWarehouseTrailerId('');
    setNewWarehouseNote('');
    setPendingPdfAttachment(null);
    setNewOrderModalKey((k) => k + 1);
  }, [showNewOrderModal]);

  const safeParse = (val: string, fallback: number): number => {
    const cleaned = val.trim().replace(',', '.');
    const num = parseFloat(cleaned);
    return Number.isFinite(num) ? num : fallback;
  };

  // Automatic Real Road Distance & Cost Calculator (Point 4)
  const hasAutoRouteCities = Boolean(newFromCity.trim() && newToCity.trim());
  const hasAutoLdm = newLdm.trim() !== '';
  const autoRouteDistanceLabel = hasAutoRouteCities
    ? buildRoadDistanceWithDetourLabel(
        newFromCity,
        newToCity,
        0,
        newPickupAddress,
        newDeliveryAddress
      )
    : '';
  const autoRoadKmNumeric = hasAutoRouteCities
    ? parseInt(
      autoRouteDistanceLabel.split(' km')[0].replace(/\./g, ''),
      10
    ) || 850
    : 0;
  const autoHgvMetrics = computeHgvRouteMetrics(autoRoadKmNumeric, {
    isHgv: true,
  });
  const autoDriveHours = autoHgvMetrics.pureDriveHours;
  const currentLdmNum = hasAutoLdm
    ? Math.min(13.6, Math.max(0.4, safeParse(newLdm, 0.4)))
    : 0;
  const ldmShareRatio = hasAutoLdm ? Math.max(0.22, currentLdmNum / 13.6) : 0;
  const autoEstimatedDirectCostEur =
    hasAutoRouteCities && hasAutoLdm
      ? Math.round(autoRoadKmNumeric * 1.18 * ldmShareRatio + 65)
      : 0;
  const autoRecommendedTariffEur =
    hasAutoRouteCities && hasAutoLdm
      ? Math.round(autoEstimatedDirectCostEur * 1.38 + currentLdmNum * 35)
      : 0;

  const openPrintableForLoad = (
    load: ActiveLoadItem,
    docType: PrintableTripDocData['docType']
  ) => {
    const trObj = trailers.find((t) => t.id === load.trailerId) || trailers[0];
    const trPlate = trObj ? trObj.tractorId.split(' (')[0] : '';
    const [fromPart, toPart] = load.route.split(' → ');
    const payload: PrintableDocWithTripExtras = {
      docType,
      referenceNo: docType === 'INVOICE' ? load.id.replace('LD-', '44') : load.id,
      clientName: load.client,
      clientRef: load.clientRef,
      fromCity: fromPart || 'Oradea',
      fromAddress: load.pickupAddress,
      toCity: toPart || 'Rotterdam',
      toAddress: load.deliveryAddress,
      cargoDesc: load.cargoDesc,
      ldm: load.ldm,
      weightTons: load.weightTons,
      pallets: load.pallets,
      palletType: load.palletType,
      colli: load.colli,
      tempMin: load.tempMin,
      tempMax: load.tempMax,
      stackable: load.stackable,
      palletExchange: load.palletExchange,
      loadingRef: load.loadingRef,
      deliveryRef: load.deliveryRef,
      crossingInfo: load.crossingInfo,
      subcontractorInfo: load.subcontractorInfo,
      tempRegime: load.temp,
      tractorPlate: trPlate,
      trailerPlate: trObj?.id || load.trailerId,
      driverName: trObj?.driver1.name || '—',
      revenueEur: load.revenueEur,
    };
    setPrintableDoc(payload);
  };

  const handleApplyPdfToNewOrder = (parsed: ParsedPdfOrderItem) => {
    setModalError(null);
    if (parsed.client) {
      setNewClient(parsed.client);
      const matched = loadSavedClients().find(
        (c) => c.name.trim().toLowerCase() === parsed.client.trim().toLowerCase()
      );
      if (matched) {
        if (matched.paymentTermDays) setNewPaymentTermDays(String(matched.paymentTermDays));
        setNewVatPct(
          matched.countryCode === 'RO' || /^RO/i.test(matched.vatCode || '') ? '21' : '0'
        );
      }
    }
    if (parsed.fromCity) setNewFromCity(parsed.fromCity);
    if (parsed.fromCountry) setNewFromCountry(parsed.fromCountry);
    if (parsed.toCity) setNewToCity(parsed.toCity);
    if (parsed.toCountry) setNewToCountry(parsed.toCountry);
    if (parsed.pickupAddress) setNewPickupAddress(parsed.pickupAddress);
    if (parsed.deliveryAddress) setNewDeliveryAddress(parsed.deliveryAddress);
    if (parsed.loadingDateTime) setNewLoadingDate(parsed.loadingDateTime);
    if (parsed.deliveryDateTime) setNewDeliveryDate(parsed.deliveryDateTime);
    if (parsed.clientRef) setNewClientRef(parsed.clientRef);
    if (parsed.ldm != null) {
      setNewLdmManualOverride(false);
      setNewLdm(String(parsed.ldm));
      setNewLoadType(parsed.ldm >= 12.5 ? 'FTL' : 'LTL');
    }
    if (parsed.weightTons != null) setNewWeight(String(parsed.weightTons));
    if (parsed.pallets != null) {
      setNewPallets(String(parsed.pallets));
      if (parsed.ldm == null) {
        const calc = computeLdmFromPallets(
          parsed.pallets,
          parsed.palletType || newPalletType,
          newStackable
        );
        if (calc > 0) {
          setNewLdmManualOverride(false);
          setNewLdm(String(Math.min(13.6, calc)));
        }
      }
    }
    if (parsed.palletType) setNewPalletType(parsed.palletType);
    if (parsed.colli != null) setNewColli(String(parsed.colli));
    if (parsed.tempCelsius != null) setNewTemp(String(parsed.tempCelsius));
    if (parsed.revenueEur != null) setNewRevenue(String(parsed.revenueEur));
    if (parsed.notes && !newOrderNotes.trim()) setNewOrderNotes(parsed.notes);
    if (parsed.fromCountry === 'RO' && parsed.toCountry && parsed.toCountry !== 'RO') {
      setNewOrderKind('Export');
      setNewVatPct('0');
    } else if (parsed.fromCountry && parsed.fromCountry !== 'RO' && parsed.toCountry === 'RO') {
      setNewOrderKind('Import');
      setNewVatPct('0');
    } else if (parsed.fromCountry === 'RO' && parsed.toCountry === 'RO') {
      setNewOrderKind('Național');
      setNewVatPct('21');
    } else if (parsed.fromCountry && parsed.toCountry) {
      setNewOrderKind('Intracomunitar');
      setNewVatPct('0');
    }
  };

  const handleImportAllOrdersFromPdf = (
    pdfOrders: ParsedPdfOrderItem[],
    meta: { fileName: string; detectedTemplate: string }
  ) => {
    if (!onImportOrders || pdfOrders.length === 0) return;
    const stamp = Date.now().toString().slice(-4);
    const createdList: CargoOrderWithTripExtras[] = pdfOrders.map((item, idx) => {
      const ldmVal = Math.min(13.6, Math.max(0.4, item.ldm ?? 1.2));
      const tempVal = item.tempCelsius ?? 4;
      const weightVal = Math.min(
        22.0,
        Math.max(0.2, item.weightTons ?? Number((ldmVal * 1.4).toFixed(1)))
      );
      return {
        id: `CMD-PDF-${stamp}-${idx + 1}`,
        client: item.client || 'Client PDF',
        fromCity: item.fromCity || 'Încărcare PDF',
        fromCountry: item.fromCountry || 'NL',
        toCity: item.toCity || 'Descărcare PDF',
        toCountry: item.toCountry || 'RO',
        ldm: ldmVal,
        weightTons: weightVal,
        pallets: Math.max(1, item.pallets ?? 3),
        palletType: item.palletType || 'Europallet',
        ...(item.colli ? { colli: item.colli } : {}),
        tempReq: tempVal,
        tempZone: tempVal < 0 ? 'Zona 1 (Față)' : 'Zona 2 (Spate)',
        revenueEur: item.revenueEur ?? 0,
        status: 'Nealocat',
        workflowStatus: 'PLANIFICAT',
        ...(item.loadingDateTime ? { loadingDate: item.loadingDateTime } : {}),
        loadingWindow: item.loadingDateTime || 'Din comandă PDF',
        deliveryDeadline: item.deliveryDateTime || 'Conform PDF',
        stackable: false,
        palletExchange: true,
        ...(item.pickupAddress ? { pickupAddress: item.pickupAddress } : {}),
        ...(item.deliveryAddress ? { deliveryAddress: item.deliveryAddress } : {}),
        ...(item.clientRef ? { clientRef: item.clientRef } : {}),
      };
    });

    onImportOrders([...createdList, ...unassignedOrders], {
      fileName: meta.fileName,
      addedCount: createdList.length,
      updatedCount: 0,
    });
    setSelectedOrderForTrip(createdList[0].id);
    setShowNewOrderModal(false);
    setToast(
      `Importate ${createdList.length} comenzi din ${meta.fileName} (${meta.detectedTemplate}) în lista de comenzi nealocate!`
    );
  };

  const handleCreateNewOrderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const freshNow = getRomaniaZonedNow();
    const weekMeta = getPlanningWeekMeta(newWeekOffset, freshNow);
    const chosenDayMeta = weekMeta.days[newDayIndex] || weekMeta.days[0];

    if (
      newAllocationMode === 'DIRECT' &&
      isPlanningSlotInPast(chosenDayMeta.isoDate, newHourSlot, freshNow)
    ) {
      const nextValid = findFirstFuturePlanningSlot({
        weekOffset: newWeekOffset,
        preferredDayIndex: newDayIndex,
        zdtNow: freshNow,
      });
      setRoClock(formatRomaniaClockSnapshot(freshNow));
      setNewWeekOffset(nextValid.weekOffset);
      setNewDayIndex(nextValid.dayIndex);
      setNewHourSlot(nextValid.hourSlot);
      const nextDayMeta =
        getPlanningWeekMeta(nextValid.weekOffset, freshNow).days[
        nextValid.dayIndex
        ];
      setModalError(
        `Nu se poate programa o cursă în trecut (Ora României). Slotul a fost actualizat automat la ${nextDayMeta.label} (${nextDayMeta.date}) · ora ${nextValid.hourSlot}.`
      );
      return;
    }

    const fromCityTrimmed = newFromCity.trim();
    const toCityTrimmed = newToCity.trim();
    if (!fromCityTrimmed || !toCityTrimmed) {
      setModalError('Completează orașul sau adresa pentru încărcare și descărcare.');
      return;
    }

    const primaryPalletsNum = Math.max(0, Math.round(safeParse(newPallets, 0)));
    const primaryWeightNum = Math.max(0, safeParse(newWeight, 0));
    const primaryLdmNum = Math.max(
      0,
      safeParse(
        newLdm,
        primaryPalletsNum > 0
          ? computeLdmFromPallets(primaryPalletsNum, newPalletType, newStackable)
          : 0
      )
    );
    const validExtraPickups = newExtraPickups.filter((s) => s.city.trim() || s.address?.trim() || s.company?.trim());
    const validExtraDeliveries = newExtraDeliveries.filter((s) => s.city.trim() || s.address?.trim() || s.company?.trim());
    const summedPickups = sumStopsCargoMetrics(
      {
        pallets: primaryPalletsNum,
        weightTons: primaryWeightNum,
        ldm: primaryLdmNum,
        palletType: newPalletType,
        stackable: newStackable,
      },
      validExtraPickups
    );

    const ldmVal = Math.min(13.6, Math.max(0.4, summedPickups.totalLdm || safeParse(newLdm, 2.4)));
    const weightVal = Math.min(22.0, Math.max(0.2, summedPickups.totalWeightTons || safeParse(newWeight, 3.0)));
    const palletsVal = Math.max(1, summedPickups.totalPallets || Math.round(safeParse(newPallets, 6)));
    const rawColli = newColli.trim();
    const colliVal =
      rawColli !== '' && Number.isFinite(Number(rawColli)) && Number(rawColli) > 0
        ? Math.round(Number(rawColli))
        : undefined;
    const rawTempMin = newTempMin.trim();
    const rawTempMax = newTempMax.trim();
    const parsedTempMin = rawTempMin !== '' ? safeParse(rawTempMin, NaN) : NaN;
    const parsedTempMax = rawTempMax !== '' ? safeParse(rawTempMax, NaN) : NaN;
    const tempVal = safeParse(newTemp, 4);
    const parsedRouteKm =
      newRouteKm.trim() !== ''
        ? Math.max(0, Math.round(safeParse(newRouteKm, 0)))
        : autoRoadKmNumeric > 0
          ? autoRoadKmNumeric
          : undefined;
    const parsedDislocKm = Math.max(0, Math.round(safeParse(newDislocationKm, 0)));
    const totalEffectiveKm = (parsedRouteKm || 0) + parsedDislocKm;
    const revVal = Math.max(50, Math.round(safeParse(newRevenue, 500)));
    const parsedRatePerKm =
      newTariffMode === 'PER_KM' && newRatePerKm.trim() !== ''
        ? +safeParse(newRatePerKm, 0).toFixed(2)
        : totalEffectiveKm > 0
          ? +(revVal / totalEffectiveKm).toFixed(2)
          : undefined;
    const vatPctVal = Math.max(0, Math.min(27, Math.round(safeParse(newVatPct, 0))));
    const paymentDaysVal = Math.max(1, Math.min(180, Math.round(safeParse(newPaymentTermDays, 30))));
    const slotRoDate = chosenDayMeta?.isoDate
      ? `${chosenDayMeta.isoDate.slice(8, 10)}.${chosenDayMeta.isoDate.slice(5, 7)}.${chosenDayMeta.isoDate.slice(0, 4)}`
      : '';
    const resolvedLoadingDate = newLoadingDate.trim() || slotRoDate;

    const hasPrimaryDelSplit =
      validExtraDeliveries.length > 0 ||
      Boolean(newPrimaryDeliveryCargo.pallets) ||
      Boolean(newPrimaryDeliveryCargo.weightTons) ||
      Boolean(newPrimaryDeliveryCargo.ldm);
    const cleanPrimaryDelCargo: OrderStopCargoSplit | undefined = hasPrimaryDelSplit
      ? {
          ...(newPrimaryDeliveryCargo.palletType ? { palletType: newPrimaryDeliveryCargo.palletType } : { palletType: newPalletType }),
          ...(newPrimaryDeliveryCargo.pallets !== undefined && String(newPrimaryDeliveryCargo.pallets).trim() !== ''
            ? { pallets: Math.max(0, Math.round(safeParse(String(newPrimaryDeliveryCargo.pallets), 0))) }
            : {}),
          ...(newPrimaryDeliveryCargo.weightTons !== undefined && String(newPrimaryDeliveryCargo.weightTons).trim() !== ''
            ? { weightTons: Math.max(0, safeParse(String(newPrimaryDeliveryCargo.weightTons), 0)) }
            : {}),
          ...(newPrimaryDeliveryCargo.ldm !== undefined && String(newPrimaryDeliveryCargo.ldm).trim() !== ''
            ? { ldm: Math.max(0, safeParse(String(newPrimaryDeliveryCargo.ldm), 0)) }
            : {}),
          ...(newPrimaryDeliveryCargo.colli !== undefined && String(newPrimaryDeliveryCargo.colli).trim() !== ''
            ? { colli: Math.max(0, Math.round(safeParse(String(newPrimaryDeliveryCargo.colli), 0))) }
            : {}),
          ...(newPrimaryDeliveryCargo.tempReq !== undefined && String(newPrimaryDeliveryCargo.tempReq).trim() !== ''
            ? { tempReq: safeParse(String(newPrimaryDeliveryCargo.tempReq), tempVal) }
            : {}),
        }
      : undefined;

    const created: CargoOrderWithTripExtras = {
      id: `CMD-${Date.now().toString().slice(-4)}`,
      client: newClient.trim() || 'Client Nou',
      fromCity: fromCityTrimmed,
      fromCountry: newFromCountry || 'RO',
      toCity: toCityTrimmed,
      toCountry: newToCountry || 'EU',
      ldm: ldmVal,
      weightTons: weightVal,
      pallets: palletsVal,
      palletType: newPalletType,
      ...(colliVal ? { colli: colliVal } : {}),
      tempReq: tempVal,
      ...(Number.isFinite(parsedTempMin) ? { tempMin: parsedTempMin } : {}),
      ...(Number.isFinite(parsedTempMax) ? { tempMax: parsedTempMax } : {}),
      tempZone: tempVal < 0 ? 'Zona 1 (Față)' : 'Zona 2 (Spate)',
      revenueEur: revVal,
      status:
        newAllocationMode === 'DIRECT'
          ? 'Planificat'
          : newAllocationMode === 'WAREHOUSE'
            ? 'În depozit'
            : 'Nealocat',
      workflowStatus: 'PLANIFICAT',
      ...(newAllocationMode === 'WAREHOUSE'
        ? {
            warehouseLocation:
              newWarehouseLocation.trim() || 'Depozit Oradea (Blue Trans)',
            ...(newWarehouseTrailerId.trim()
              ? { warehouseTrailerId: newWarehouseTrailerId.trim() }
              : {}),
            ...(newWarehouseNote.trim()
              ? { warehouseNote: newWarehouseNote.trim() }
              : {}),
            warehouseMovedAt: new Date().toISOString(),
          }
        : {}),
      ...(resolvedLoadingDate ? { loadingDate: resolvedLoadingDate } : {}),
      loadingWindow: resolvedLoadingDate
        ? `${resolvedLoadingDate}${newAllocationMode === 'DIRECT' ? ` ${newHourSlot}` : ''}`
        : `${chosenDayMeta.label} (${chosenDayMeta.date}) ${newHourSlot}`,
      deliveryDeadline:
        newDeliveryDate.trim() ||
        (newAllocationMode === 'WAREHOUSE' ? 'Re-alocare din depozit' : 'Conform ETA rută'),
      stackable: newStackable,
      palletExchange: newPalletExchange,
      ...(newPickupAddress.trim() ? { pickupAddress: newPickupAddress.trim() } : {}),
      ...(newDeliveryAddress.trim() ? { deliveryAddress: newDeliveryAddress.trim() } : {}),
      ...(newClientRef.trim() ? { clientRef: newClientRef.trim() } : {}),
      ...(newLoadingRef.trim() ? { loadingRef: newLoadingRef.trim() } : {}),
      ...(newDeliveryRef.trim() ? { deliveryRef: newDeliveryRef.trim() } : {}),
      ...(newCrossingInfo.trim() ? { crossingInfo: newCrossingInfo.trim() } : {}),
      ...(newSubcontractorInfo.trim() ? { subcontractorInfo: newSubcontractorInfo.trim() } : {}),
      ...(cleanPrimaryDelCargo ? { primaryDeliveryCargo: cleanPrimaryDelCargo } : {}),
      orderKind: newOrderKind,
      loadType: newLoadType,
      tariffMode: newTariffMode,
      ...(parsedRatePerKm !== undefined ? { ratePerKm: parsedRatePerKm } : {}),
      ...(parsedRouteKm !== undefined ? { routeKm: parsedRouteKm } : {}),
      ...(parsedDislocKm > 0 ? { dislocationKm: parsedDislocKm } : {}),
      currency: newCurrency,
      vatPct: vatPctVal,
      paymentTermDays: paymentDaysVal,
      dispatcherName: currentUserName || 'Dispecer',
      ...(newOrderNotes.trim() ? { orderNotes: newOrderNotes.trim() } : {}),
      ...(newEstimatedCostEur.trim() !== '' && Number.isFinite(safeParse(newEstimatedCostEur, NaN))
        ? { estimatedCostEur: Math.max(0, Math.round(safeParse(newEstimatedCostEur, 0))) }
        : {}),
      ...(newDeviationHours.trim() !== '' && Number.isFinite(safeParse(newDeviationHours, NaN))
        ? { deviationHours: Math.round(safeParse(newDeviationHours, 0)) }
        : {}),
      ...(validExtraPickups.length > 0 ? { extraPickups: validExtraPickups } : {}),
      ...(validExtraDeliveries.length > 0 ? { extraDeliveries: validExtraDeliveries } : {}),
    };

    if (pendingPdfAttachment && onUploadTripDoc) {
      void onUploadTripDoc({
        trailerId: newAllocationMode === 'DIRECT' ? newTrailerId : 'DISPECERAT',
        tripRef: created.id,
        docKind: 'COMANDA_CLIENT',
        title: `Comandă Client PDF · ${pendingPdfAttachment.fileName}`,
        fileName: pendingPdfAttachment.fileName,
        base64: pendingPdfAttachment.base64,
        dispatchOnly: true,
      });
    }

    if (newAllocationMode === 'DIRECT') {
      const matchedTr = trailers.find((t) => t.id === newTrailerId);
      onCreateOrder(created, {
        trailerId: newTrailerId,
        tractorPlate: matchedTr ? matchedTr.tractorId.split(' (')[0] : undefined,
        weekOffset: newWeekOffset,
        dayIndex: newDayIndex,
        hourSlot: newHourSlot,
      });
      setModalError(null);
      setOrdersSubView('LIST');
      setToast(
        `Cursa ${created.id} (${created.client}, ${created.ldm} LDM · ${created.revenueEur} €) a fost salvată permanent în Comenzi & curse ȘI în Calendar 7 zile (${chosenDayMeta.short} ${chosenDayMeta.date}, ora ${newHourSlot}) pe ${newTrailerId}!`
      );
    } else if (newAllocationMode === 'WAREHOUSE') {
      onCreateOrder(created);
      setSelectedOrderForTrip(created.id);
      setStatusFilter('WAREHOUSE');
      setModalError(null);
      setOrdersSubView('LIST');
      setToast(
        `Comanda ${created.id} (${created.client}, ${created.ldm} LDM) a fost plasată în „Marfă în depozit” (${created.warehouseLocation}${created.warehouseTrailerId ? ` · garaj ${created.warehouseTrailerId}` : ''})!`
      );
    } else {
      onCreateOrder(created);
      setSelectedOrderForTrip(created.id);
      setStatusFilter('UNASSIGNED');
      setModalError(null);
      setOrdersSubView('LIST');
      setToast(
        `Comanda ${created.id} (${created.client}, ${created.ldm} LDM @ ${created.tempReq}°C, +${created.revenueEur} €) a fost salvată în „Nealocate” (în așteptare)!`
      );
    }
  };

  const openAllocationWizardForOrder = (ord: CargoOrder, preferNewTrip = false) => {
    setSelectedOrderForTrip(ord.id);
    const fittingActive =
      trailers.find(
        (t) => t.freeLdm >= ord.ldm && evaluateAllocation(t, ord).verdict !== 'blocked'
      ) || trailers.find((t) => t.freeLdm >= ord.ldm);

    if (preferNewTrip || !fittingActive) {
      setWizardTripMode('NEW_TRIP');
      if (idleTrailers.length > 0) {
        setSelectedTrailerForTrip(idleTrailers[0].plate);
      } else if (trailers[0]?.id) {
        setSelectedTrailerForTrip(trailers[0].id);
      }
    } else {
      setWizardTripMode('EXISTING_TRIP');
      setSelectedTrailerForTrip(fittingActive.id);
    }

    setHighlightAllocation(true);
    allocationPanelRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  };

  const handleConfirmTripWizard = () => {
    const order =
      unassignedOrders.find((o) => o.id === selectedOrderForTrip) ||
      unassignedOrders[0];
    const resolvedTrailerId =
      wizardTripMode === 'NEW_TRIP'
        ? selectedTrailerForTrip || idleTrailers[0]?.plate || trailers[0]?.id || ''
        : (trailers.find((t) => t.id === selectedTrailerForTrip) || trailers[0])?.id || '';

    if (order && resolvedTrailerId) {
      const freshNow = getRomaniaZonedNow();
      if (isRomaniaDateTimeLocalInPast(departureDate, freshNow)) {
        const defaults = getDefaultRomaniaTripDateTimes(freshNow);
        setDepartureDate(defaults.departureLocal);
        setArrivalDate(defaults.arrivalLocal);
        setToast(
          `Data plecării nu poate fi în trecut față de Ora României! Am actualizat automat plecarea la primul interval viitor disponibil (${defaults.departureLocal.replace('T', ' ')}).`
        );
        return;
      }

      const mapped = mapDateTimeLocalToPlanningSlot(departureDate, freshNow);
      const dayMeta =
        getPlanningWeekMeta(mapped.weekOffset, freshNow).days[mapped.dayIndex];

      if (wizardTripMode === 'NEW_TRIP') {
        const tractorToUse =
          newTripTractorPlate ||
          trailers.find((t) => t.id === resolvedTrailerId)?.tractorId.split(' (')[0] ||
          realFleet.tractors[0]?.plate ||
          'BH 46 STS';
        const driverToUse =
          newTripDriverName ||
          trailers.find((t) => t.id === resolvedTrailerId)?.driver1?.name ||
          driversList[0]?.name ||
          'Popa Ioan';
        onAssignOrderToTrailer(
          order.id,
          resolvedTrailerId,
          mapped.dayIndex,
          mapped.hourSlot,
          mapped.weekOffset,
          {
            createNewTrip: true,
            tractorPlate: tractorToUse,
            driverName: driverToUse,
          }
        );
        setToast(
          `Trip nou ${nextTripNumber} creat pentru ${order.id} (${order.client}) pe ${resolvedTrailerId} · Tractor ${tractorToUse} (${dayMeta.short} ${dayMeta.date}, ora ${mapped.hourSlot}) și salvat permanent în Calendar 7 zile!`
        );
      } else {
        onAssignOrderToTrailer(
          order.id,
          resolvedTrailerId,
          mapped.dayIndex,
          mapped.hourSlot,
          mapped.weekOffset
        );
        setToast(
          `Cursa ${order.id} (${order.client}) a fost alocată pe remorca ${resolvedTrailerId} (${dayMeta.short} ${dayMeta.date}, ora ${mapped.hourSlot}) și salvată permanent în Calendar 7 zile!`
        );
      }
      setWizardStep(1);
    }
  };

  const pendingOnlyOrders = unassignedOrders.filter(
    (o) => o.status !== 'În depozit'
  );
  const warehouseOnlyOrders = unassignedOrders.filter(
    (o) => o.status === 'În depozit'
  );
  const findLinkedPlanningCard = (id: string): HourlyPlanningCard | undefined =>
    planningCards.find((c) => c.linkedLoadId === id || c.id === id);

  const isLoadDoneOrInvoiced = (load: ActiveLoadItem): boolean => {
    const lc = findLinkedPlanningCard(load.id);
    const wf = resolveOrderWorkflowStatus(
      { ...load, workflowStatus: load.workflowStatus ?? lc?.workflowStatus, tripNumber: lc?.tripNumber },
      invoicedTripRefs
    );
    return load.status === 'Finalizată' || wf === 'FINALIZAT' || wf === 'FACTURAT';
  };

  const activeInTransitDoneCount = activeLoads.filter(
    (l) => !isLoadDoneOrInvoiced(l)
  ).length;
  const finalizedCount = activeLoads.filter(isLoadDoneOrInvoiced).length;

  const allUnifiedRows: UnifiedOrderRow[] = [
    ...unassignedOrders.map((order): UnifiedOrderRow => {
      const isWarehouse = order.status === 'În depozit';
      const rawLoadDate = order.loadingDate || order.loadingWindow || '';
      const rawDelDate = order.deliveryDeadline || '';
      const loadingMs = parseOrderChronologicalMs(rawLoadDate, undefined, order.loadingWindow);
      const delMs = parseOrderChronologicalMs(rawDelDate);
      const chronologicalMs = loadingMs !== Number.MAX_SAFE_INTEGER ? loadingMs : delMs;
      return {
        kind: 'PENDING_ORDER',
        id: order.id,
        client: order.client,
        route: `${order.fromCity} (${formatCountryBadge(order.fromCountry)}) → ${order.toCity} (${formatCountryBadge(order.toCountry)})`,
        cargoDesc: `${order.pallets} ${order.palletType || 'pal'}${order.stackable ? ' · suprapozabil' : ''}${order.palletExchange ? ' · schimb pal.' : ''}`,
        ldm: order.ldm,
        weightTons: order.weightTons,
        temp: `${order.tempReq > 0 ? `+${order.tempReq}` : order.tempReq}°C`,
        trailerDisplay: isWarehouse
          ? order.warehouseTrailerId
            ? `Garaj: ${order.warehouseTrailerId}`
            : order.warehouseLocation || 'Depozit'
          : 'În așteptare',
        statusLabel: isWarehouse ? 'În depozit' : 'Nealocată',
        workflowStatus: resolveOrderWorkflowStatus(order, invoicedTripRefs),
        loadingDateDisplay: resolveOrderDateDisplay(order.loadingDate, order.loadingWindow),
        deliveryDateDisplay: resolveOrderDateDisplay(rawDelDate),
        chronologicalMs,
        revenueEur: order.revenueEur,
        order,
      };
    }),
    ...activeLoads.map((load): UnifiedOrderRow => {
      const linkedCard = findLinkedPlanningCard(load.id);
      const seedFallback = INITIAL_ACTIVE_LOADS.find((s) => s.id === load.id);
      const explicitLoadDate =
        load.loadingDate || linkedCard?.loadingDate || seedFallback?.loadingDate || '';
      const rawLoadDate =
        explicitLoadDate || load.loadingWindow || linkedCard?.loadingWindow || '';
      const rawDelDate =
        load.deliveryDeadline ||
        linkedCard?.deliveryDeadline ||
        seedFallback?.deliveryDeadline ||
        '';
      const loadingMs = parseOrderChronologicalMs(
        rawLoadDate,
        linkedCard?.isoDate,
        load.loadingWindow || linkedCard?.loadingWindow || linkedCard?.hourSlot
      );
      const delMs = parseOrderChronologicalMs(
        rawDelDate,
        linkedCard?.isoDate,
        linkedCard?.hourSlot
      );
      const chronologicalMs = loadingMs !== Number.MAX_SAFE_INTEGER ? loadingMs : delMs;
      const wf = resolveOrderWorkflowStatus(
        {
          ...load,
          workflowStatus: load.workflowStatus ?? linkedCard?.workflowStatus,
          completed: load.status === 'Finalizată' || linkedCard?.completed,
          tripNumber: linkedCard?.tripNumber,
        },
        invoicedTripRefs
      );
      return {
        kind: 'ACTIVE_LOAD',
        id: load.id,
        client: load.client,
        route: load.route,
        cargoDesc: load.cargoDesc,
        ldm: load.ldm,
        weightTons: load.weightTons,
        temp: load.temp,
        trailerDisplay: load.trailerId,
        statusLabel: WORKFLOW_STATUS_META[wf].label,
        workflowStatus: wf,
        loadingDateDisplay: resolveOrderDateDisplay(
          explicitLoadDate,
          load.loadingWindow || linkedCard?.loadingWindow,
          linkedCard?.isoDate
        ),
        deliveryDateDisplay: resolveOrderDateDisplay(rawDelDate),
        chronologicalMs,
        revenueEur: load.revenueEur,
        load,
        linkedCard,
      };
    }),
  ];

  const filteredUnifiedRows = allUnifiedRows.filter((row) => {
    const isDone =
      row.kind === 'ACTIVE_LOAD' &&
      (row.load.status === 'Finalizată' ||
        row.workflowStatus === 'FINALIZAT' ||
        row.workflowStatus === 'FACTURAT');
    const matchesStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'ACTIVE' &&
        row.kind === 'ACTIVE_LOAD' &&
        !isDone) ||
      (statusFilter === 'UNASSIGNED' &&
        row.kind === 'PENDING_ORDER' &&
        row.order.status !== 'În depozit') ||
      (statusFilter === 'DONE' && isDone) ||
      (statusFilter === 'WAREHOUSE' &&
        row.kind === 'PENDING_ORDER' &&
        row.order.status === 'În depozit');
    const q = searchQuery.toLowerCase();
    const refText =
      row.kind === 'ACTIVE_LOAD'
        ? `${row.load.clientRef || ''} ${row.load.pickupAddress || ''} ${row.load.deliveryAddress || ''} ${row.loadingDateDisplay} ${row.deliveryDateDisplay}`
        : `${row.order.clientRef || ''} ${row.order.pickupAddress || ''} ${row.order.deliveryAddress || ''} ${row.order.warehouseLocation || ''} ${row.order.warehouseTrailerId || ''} ${row.loadingDateDisplay} ${row.deliveryDateDisplay}`;
    const matchesSearch =
      !searchQuery ||
      row.client.toLowerCase().includes(q) ||
      row.route.toLowerCase().includes(q) ||
      row.id.toLowerCase().includes(q) ||
      row.trailerDisplay.toLowerCase().includes(q) ||
      refText.toLowerCase().includes(q);
    if (!matchesStatus || !matchesSearch) return false;
    if (!lossOnlyFilter) return true;
    const fin = resolveOrderKmAndRate({
      route: row.route,
      revenueEur: row.revenueEur,
      ldm: row.ldm,
      routeKm: row.kind === 'ACTIVE_LOAD' ? row.load.routeKm : row.order.routeKm,
      dislocationKm:
        row.kind === 'ACTIVE_LOAD' ? row.load.dislocationKm : row.order.dislocationKm,
      estimatedCostEur:
        row.kind === 'ACTIVE_LOAD'
          ? row.load.estimatedCostEur
          : row.order.estimatedCostEur,
    });
    return fin.isLoss;
  });

  const sortedUnifiedRows = [...filteredUnifiedRows].sort((a, b) => {
    if (!orderSort) {
      if (a.chronologicalMs !== b.chronologicalMs) {
        return a.chronologicalMs - b.chronologicalMs;
      }
      return a.id.localeCompare(b.id, 'ro');
    }
    let cmp = 0;
    switch (orderSort.key) {
      case 'id':
        cmp = a.id.localeCompare(b.id, 'ro');
        break;
      case 'client':
        cmp = a.client.localeCompare(b.client, 'ro');
        break;
      case 'route':
        cmp = a.route.localeCompare(b.route, 'ro');
        break;
      case 'date':
        cmp = a.chronologicalMs - b.chronologicalMs;
        break;
      case 'ldm':
        cmp = a.ldm - b.ldm;
        break;
      case 'trailer':
        cmp = a.trailerDisplay.localeCompare(b.trailerDisplay, 'ro');
        break;
      case 'revenue':
        cmp = a.revenueEur - b.revenueEur;
        break;
      case 'status':
        cmp = a.statusLabel.localeCompare(b.statusLabel, 'ro');
        break;
    }
    return orderSort.dir === 'asc' ? cmp : -cmp;
  });

  const {
    total: ordersTotal,
    totalPages: ordersPageCount,
    safePage: ordersSafePage,
    startIdx: ordersStartIdx,
    endIdx: ordersEndIdx,
    visibleItems: visibleUnifiedRows,
  } = paginateItems(sortedUnifiedRows, ordersPageSize, ordersPage);

  const visibleUnifiedIds = visibleUnifiedRows.map((r) => r.id);

  const ordersSelection = useTableSelection(
    sortedUnifiedRows.map((r) => r.id),
    visibleUnifiedIds
  );
  const selectedUnifiedRows = sortedUnifiedRows.filter((r) =>
    ordersSelection.isSelected(r.id)
  );

  const handleApplyBulkEditOrders = (e: React.FormEvent) => {
    e.preventDefault();
    if (ordersSelection.selectedCount === 0) return;
    const selectedSet = ordersSelection.selectedIds;
    const activeIds = selectedUnifiedRows
      .filter((r) => r.kind === 'ACTIVE_LOAD')
      .map((r) => r.id);
    const pendingIds = selectedUnifiedRows
      .filter((r) => r.kind === 'PENDING_ORDER')
      .map((r) => r.id);

    if (activeIds.length > 0) {
      setActiveLoads((prev) =>
        prev.map((load) => {
          if (!selectedSet.has(load.id)) return load;
          return {
            ...load,
            status: bulkOrderStatus !== 'KEEP' ? bulkOrderStatus : load.status,
            cmrStatus:
              bulkOrderCmrStatus !== 'KEEP' ? bulkOrderCmrStatus : load.cmrStatus,
            trailerId: bulkOrderTrailerId || load.trailerId,
            temp: bulkOrderTemp.trim() ? bulkOrderTemp.trim() : load.temp,
          };
        })
      );
    }
    if (pendingIds.length > 0 && bulkOrderTemp.trim()) {
      const parsedTemp = parseFloat(bulkOrderTemp.replace(',', '.'));
      if (Number.isFinite(parsedTemp)) {
        onBulkUpdatePendingOrders?.(pendingIds, (ord) => ({
          ...ord,
          tempReq: parsedTemp,
        }));
      }
    }
    setToast(
      `${ordersSelection.selectedCount} comenzi/curse au fost actualizate în masă!`
    );
    ordersSelection.clearSelection();
    setShowBulkEditOrders(false);
  };

  const handleConfirmBulkDeleteOrders = () => {
    if (ordersSelection.selectedCount === 0) return;
    const count = ordersSelection.selectedCount;
    const selectedSet = ordersSelection.selectedIds;
    const pendingIds = selectedUnifiedRows
      .filter((r) => r.kind === 'PENDING_ORDER')
      .map((r) => r.id);
    setActiveLoads((prev) => prev.filter((load) => !selectedSet.has(load.id)));
    if (pendingIds.length > 0) {
      onDeletePendingOrders?.(pendingIds);
    }
    ordersSelection.clearSelection();
    setShowBulkDeleteOrders(false);
    setToast(`${count} comenzi/curse au fost eliminate din listă.`);
  };

  const handleExportOrdersExcel = (rowsOverride?: UnifiedOrderRow[]) => {
    const targetRows = Array.isArray(rowsOverride) ? rowsOverride : sortedUnifiedRows;
    const res = exportRowsToExcel({
      fileName: 'BlueTrans_Curse',
      sheetName: 'Curse si Comenzi',
      rows: targetRows,
      columns: [
        { header: '#', value: (_, i) => i + 1, minWidth: 5, maxWidth: 8 },
        { header: 'Nr. Comandă / Cursă', value: (r) => r.id },
        { header: 'Client', value: (r) => r.client },
        { header: 'Rută', value: (r) => r.route },
        { header: 'Încărcare', value: (r) => r.loadingDateDisplay },
        { header: 'Descărcare', value: (r) => r.deliveryDateDisplay },
        { header: 'Descriere Marfă', value: (r) => r.cargoDesc },
        { header: 'LDM', value: (r) => r.ldm },
        { header: 'Tonaj (t)', value: (r) => r.weightTons },
        { header: 'Regim Temperatură', value: (r) => r.temp },
        {
          header: 'Cap Tractor',
          value: (r) => {
            if (r.kind !== 'ACTIVE_LOAD') return '';
            const tr = trailers.find((t) => t.id === r.load.trailerId);
            return tr ? tr.tractorId.split(' (')[0] : '';
          },
        },
        {
          header: 'Semiremorcă / Locație',
          value: (r) => r.trailerDisplay,
        },
        {
          header: 'Șofer Alocat',
          value: (r) => {
            if (r.kind !== 'ACTIVE_LOAD') return '';
            const tr = trailers.find((t) => t.id === r.load.trailerId);
            return tr?.driver1.name || '';
          },
        },
        {
          header: 'Status CMR',
          value: (r) => (r.kind === 'ACTIVE_LOAD' ? r.load.cmrStatus : 'În așteptare'),
        },
        { header: 'Tarif (EUR)', value: (r) => r.revenueEur },
        { header: 'Status', value: (r) => r.statusLabel },
      ],
    });
    setToast(`Export Excel generat: ${res.fileName} (${res.rowCount} comenzi).`);
  };

  const nextTripNumber = React.useMemo(
    () => getNextAvailableTripNumber(planningCards),
    [planningCards]
  );
  const driverOptions = React.useMemo(() => {
    const names = new Set<string>();
    for (const d of driversList) {
      if (d?.name?.trim()) names.add(d.name.trim());
    }
    for (const t of trailers) {
      if (t?.driver1?.name?.trim()) names.add(t.driver1.name.trim());
    }
    return Array.from(names);
  }, [driversList, trailers]);
  const wizardOrder =
    unassignedOrders.find((o) => o.id === selectedOrderForTrip) ||
    unassignedOrders[0];
  const wizardTrailer =
    trailers.find((t) => t.id === selectedTrailerForTrip) || trailers[0];
  const wizardSpareTrailer = idleTrailers.find(
    (v) => v.plate === selectedTrailerForTrip
  );
  const wizardResolvedTrailerId =
    wizardTripMode === 'NEW_TRIP'
      ? wizardSpareTrailer?.plate ||
        trailers.find((t) => t.id === selectedTrailerForTrip)?.id ||
        idleTrailers[0]?.plate ||
        trailers[0]?.id ||
        ''
      : wizardTrailer?.id || '';
  const wizardEffectiveFreeLdm =
    wizardTripMode === 'NEW_TRIP' ? 13.6 : (wizardTrailer?.freeLdm ?? 0);
  const wizardEffectiveTotalLdm =
    wizardTripMode === 'NEW_TRIP' ? 13.6 : (wizardTrailer?.totalLdm ?? 13.6);
  const wizardEffectiveDriver =
    wizardTripMode === 'NEW_TRIP'
      ? newTripDriverName || wizardTrailer?.driver1?.name || 'Șofer alocat'
      : wizardTrailer?.driver1?.name || '—';

  const renderEuroRoPlate = (plate: string) => <EuroRoPlate plate={plate} size="micro" />;

  const renderOrderRouteWithFlags = (
    routeStr: string,
    fromCountry?: string,
    toCountry?: string,
    pickupAddress?: string,
    deliveryAddress?: string
  ) => {
    const stripCountryTokens = (raw: string) =>
      raw
        .replace(/[\u{1F1E6}-\u{1F1FF}]/gu, '')
        .replace(/\s*\([^)]*\b[A-Z]{2}(?:\s*\/\s*[A-Z]{2})?\s*\)\s*/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    const parts = String(routeStr || '').split(/\s*(?:→|->)\s*/);
    if (parts.length < 2) {
      return <span className="truncate">{stripCountryTokens(routeStr)}</span>;
    }
    const rawFrom = parts[0] || '';
    const rawTo = parts.slice(1).join(' → ');
    const fromCode =
      (fromCountry && fromCountry.trim().toUpperCase()) ||
      resolveStopCountryCode(rawFrom, pickupAddress);
    const toCode =
      (toCountry && toCountry.trim().toUpperCase()) ||
      resolveStopCountryCode(rawTo, deliveryAddress);
    const fromCityLabel = stripCountryTokens(rawFrom);
    const toCityLabel = stripCountryTokens(rawTo);
    return (
      <span
        data-testid="order-route-with-flags"
        className="inline-flex items-center gap-1 max-w-full min-w-0"
        title={`${fromCityLabel} (${fromCode}) → ${toCityLabel} (${toCode})`}
      >
        <span className="inline-flex items-center gap-1 min-w-0">
          <span className="truncate">{fromCityLabel}</span>
          <CountrySvgFlag
            code={fromCode}
            className="w-3.5 h-[10px] rounded-[2px] shrink-0 ring-1 ring-black/15"
          />
        </span>
        <span className="shrink-0 opacity-60">→</span>
        <span className="inline-flex items-center gap-1 min-w-0">
          <span className="truncate">{toCityLabel}</span>
          <CountrySvgFlag
            code={toCode}
            className="w-3.5 h-[10px] rounded-[2px] shrink-0 ring-1 ring-black/15"
          />
        </span>
      </span>
    );
  };

  const workflowStepCount: Record<OrderWorkflowStatus, number> = {
    PLANIFICAT: 1,
    DESCARCAT: 2,
    FINALIZAT: 3,
    FACTURAT: 4,
  };
  const workflowStepLabel: Record<OrderWorkflowStatus, string> = {
    PLANIFICAT: 'Planificat',
    DESCARCAT: 'Descărcat',
    FINALIZAT: 'Finalizat',
    FACTURAT: 'Facturat',
  };

  const renderOrderStepStatus = (params: {
    stageKey: 'pending' | 'warehouse' | OrderWorkflowStatus;
    label: string;
    activeSteps: number;
    fleetSubtext?: string;
    deviationHours?: number;
  }) => (
    <div className="flex flex-col items-start gap-0.5">
      <div className="flex items-center gap-1.5">
        <div
          className="orders-step-status inline-flex items-center gap-2"
          data-stage={params.stageKey}
          title={`${params.label} (${params.activeSteps}/4 pași)`}
        >
          <span className="orders-step-track inline-flex items-center gap-1" aria-hidden="true">
            {[1, 2, 3, 4].map((step) => (
              <span
                key={step}
                className="orders-step-dot"
                data-active={step <= params.activeSteps ? 'true' : 'false'}
              />
            ))}
          </span>
          <span className="orders-step-label text-xs font-semibold leading-tight">
            {params.label}
          </span>
        </div>
        {params.deviationHours !== undefined && params.deviationHours !== 0 && (
          <span
            className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums leading-none ${
              Math.abs(params.deviationHours) >= 6
                ? 'bg-rose-500/15 text-rose-400'
                : 'bg-sky-500/15 text-sky-400'
            }`}
          >
            {params.deviationHours > 0 ? `+${params.deviationHours}` : params.deviationHours}h
          </span>
        )}
      </div>
      {params.fleetSubtext && (
        <span className="orders-fleet-sub text-[10.5px] font-medium truncate max-w-[148px] leading-tight">
          {params.fleetSubtext}
        </span>
      )}
    </div>
  );

  return (
    <div className="space-y-3 sm:space-y-6">
      {/* Top Header — hidden on mobile; toggles between list CTA and back button on desktop */}
      <div className="hidden sm:flex tahoe-glass rounded-[28px] p-5 flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white mt-1">
            {showNewOrderModal
              ? 'Comenzi & curse · Cursă / Comandă nouă'
              : 'Comenzi & curse'}
          </h1>
        </div>

        {showNewOrderModal ? (
          <button
            type="button"
            data-testid="back-to-orders-list-btn"
            onClick={() => setShowNewOrderModal(false)}
            className="h-9 px-4 py-0 rounded-full tahoe-btn-secondary font-semibold text-xs leading-none text-white flex items-center gap-2 transition shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Înapoi</span>
          </button>
        ) : (
          <button
            type="button"
            data-testid="open-new-order-tab-btn"
            onClick={() => setShowNewOrderModal(true)}
            className="h-9 px-4 py-0 rounded-full tahoe-btn-primary font-semibold text-xs leading-none flex items-center justify-center sm:justify-start gap-2 transition shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Cursă / Comandă nouă</span>
          </button>
        )}
      </div>

      <FloatingToast message={toast} onClose={() => setToast(null)} />

      {/* Main Workspace: Stacked normally, 2-Pane Split Cockpit (Tabel stânga + Dock Alocare Live dreapta) pe Ultra-Wide */}
      {!showNewOrderModal && (() => {
        const kpiOrderStats = allUnifiedRows.reduce(
          (acc, r) => {
            acc.totalRev += Number(r.revenueEur) || 0;
            const srcKm =
              r.kind === 'ACTIVE_LOAD' ? r.load.routeKm : r.order.routeKm;
            const srcDisloc =
              r.kind === 'ACTIVE_LOAD'
                ? r.load.dislocationKm
                : r.order.dislocationKm;
            const srcCost =
              r.kind === 'ACTIVE_LOAD'
                ? r.load.estimatedCostEur
                : r.order.estimatedCostEur;
            const metrics = resolveOrderKmAndRate({
              route: r.route,
              revenueEur: r.revenueEur,
              ldm: r.ldm,
              routeKm: srcKm,
              dislocationKm: srcDisloc,
              estimatedCostEur: srcCost,
            });
            acc.totalProfit += metrics.profitEur;
            if (metrics.isLoss) acc.lossCount += 1;
            if (metrics.totalKm > 0 && r.revenueEur > 0) {
              acc.kmSum += metrics.totalKm;
              acc.revWithKmSum += r.revenueEur;
            }
            return acc;
          },
          { totalRev: 0, totalProfit: 0, lossCount: 0, kmSum: 0, revWithKmSum: 0 }
        );
        const avgEurPerKm =
          kpiOrderStats.kmSum > 0
            ? (kpiOrderStats.revWithKmSum / kpiOrderStats.kmSum).toFixed(2)
            : null;
        const avgMarginPct =
          kpiOrderStats.totalRev > 0
            ? ((kpiOrderStats.totalProfit / kpiOrderStats.totalRev) * 100).toFixed(1)
            : '0.0';
        return (
          <div className="space-y-3 sm:space-y-4">
            {/* Compact Apple HIG Monochrome KPI Strip */}
            <div
              data-testid="orders-kpi-strip"
              className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5"
            >
              {[
                {
                  label: 'Total Comenzi & Curse',
                  value: `${allUnifiedRows.length}`,
                  sub: `${activeLoads.length} alocate · ${unassignedOrders.length} pend.`,
                },
                {
                  label: 'Active / În Tranzit',
                  value: `${activeInTransitDoneCount}`,
                  sub: `${finalizedCount} finalizate`,
                },
                {
                  label: 'Nealocate / Depozit',
                  value: `${pendingOnlyOrders.length + warehouseOnlyOrders.length}`,
                  sub: `${pendingOnlyOrders.length} aștept. · ${warehouseOnlyOrders.length} depozit`,
                },
                {
                  label: 'Venit Total Net',
                  value: `${kpiOrderStats.totalRev.toLocaleString('ro-RO')} €`,
                  sub: 'Toate cursele vizibile',
                },
                {
                  label: 'Profit Est.',
                  value: `${kpiOrderStats.totalProfit >= 0 ? '+' : ''}${kpiOrderStats.totalProfit.toLocaleString('ro-RO')} €`,
                  sub: `Marjă ${avgMarginPct}%${kpiOrderStats.lossCount > 0 ? ` · ${kpiOrderStats.lossCount} cu pierdere` : ' · 0 pierderi'}`,
                  isLossCard: true,
                },
                {
                  label: 'Medie Venit / km',
                  value: avgEurPerKm ? `${avgEurPerKm} €/km` : '—',
                  sub:
                    kpiOrderStats.kmSum > 0
                      ? `${kpiOrderStats.kmSum.toLocaleString('ro-RO')} km cumulați`
                      : 'Calcul automat din rută',
                },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className={`tahoe-glass rounded-2xl px-3.5 py-2.5 border min-w-0 ${
                    'isLossCard' in kpi && kpi.isLossCard && lossOnlyFilter
                      ? 'border-rose-400/60 ring-1 ring-rose-400/40'
                      : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-white/60 truncate">
                      {kpi.label}
                    </span>
                    {'isLossCard' in kpi && kpi.isLossCard && (kpiOrderStats.lossCount > 0 || lossOnlyFilter) && (
                      <button
                        type="button"
                        data-testid="orders-loss-filter-btn"
                        onClick={() => setLossOnlyFilter((p) => !p)}
                        className={`px-1.5 py-0.5 rounded-full text-[9px] font-extrabold cursor-pointer shrink-0 ${
                          lossOnlyFilter
                            ? 'bg-rose-500 text-white'
                            : 'bg-rose-500/15 text-rose-300 border border-rose-500/35'
                        }`}
                      >
                        {lossOnlyFilter ? 'Toate' : `Pierdere (${kpiOrderStats.lossCount})`}
                      </button>
                    )}
                  </div>
                  <div className="text-lg sm:text-xl font-black text-white tabular-nums leading-tight mt-0.5 truncate">
                    {kpi.value}
                  </div>
                  <div className="text-[10.5px] font-medium text-white/55 tabular-nums truncate mt-0.5">
                    {kpi.sub}
                  </div>
                </div>
              ))}
            </div>

            <div className="tps-orders-ultrawide-split flex flex-col gap-3 sm:gap-6">
        {/* Active, Pending & Warehouse Orders Table */}
        <div className="tps-orders-table-panel tahoe-glass rounded-[24px] sm:rounded-[28px] p-3.5 sm:p-5 space-y-3 sm:space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 border-b border-white/10 pb-3 sm:pb-4">
            <div
              role="group"
              aria-label="Filtru status comenzi"
              className="tps-subtab-scroller tps-segmented-control h-9 p-[3px] flex items-center flex-nowrap overflow-x-auto no-scrollbar gap-0.5 max-w-full shrink-0 rounded-full border border-white/10"
            >
              {[
                {
                  id: 'ALL',
                  label: `Toate (${activeLoads.length + unassignedOrders.length})`,
                  mobileLabel: `Toate (${activeLoads.length + unassignedOrders.length})`,
                },
                {
                  id: 'ACTIVE',
                  label: `Active (${activeInTransitDoneCount})`,
                  mobileLabel: `Active (${activeInTransitDoneCount})`,
                },
                {
                  id: 'UNASSIGNED',
                  label: `Nealocate (${pendingOnlyOrders.length})`,
                  mobileLabel: `Nealocate (${pendingOnlyOrders.length})`,
                },
                {
                  id: 'DONE',
                  label: `Finalizate (${finalizedCount})`,
                  mobileLabel: `Finalizate (${finalizedCount})`,
                },
                {
                  id: 'WAREHOUSE',
                  label: `Depozit (${warehouseOnlyOrders.length})`,
                  mobileLabel: `Depozit (${warehouseOnlyOrders.length})`,
                },
              ].map((tab) => {
                const active = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`orders-filter-${tab.id.toLowerCase()}`}
                    aria-pressed={active}
                    onClick={(e) => {
                      setStatusFilter(tab.id);
                      e.currentTarget.scrollIntoView({
                        block: 'nearest',
                        inline: 'nearest',
                      });
                    }}
                    className={`tps-segmented-item shrink-0 h-7 px-2.5 rounded-full text-xs font-semibold leading-none flex items-center justify-center whitespace-nowrap border border-transparent cursor-pointer ${
                      active ? 'text-white' : 'text-white/75 hover:text-white'
                    }`}
                  >
                    <span className="sm:hidden">{tab.mobileLabel}</span>
                    <span className="hidden sm:inline">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-center justify-between sm:justify-end gap-1.5 ml-auto w-full sm:w-auto">
              <div className="relative flex-1 min-w-[140px] sm:w-40 lg:w-44 sm:flex-initial">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Caută..."
                  className="w-full h-9 py-0 tahoe-card-inner border border-white/15 rounded-full pl-8 pr-3 text-base sm:text-xs leading-none text-white"
                />
              </div>

              <ViewModeToggle
                value={ordersViewMode}
                onChange={setOrdersViewMode}
                ariaLabel="Mod afișare comenzi"
              />

              {onImportOrders && (
                <ImportSpreadsheetButton
                  onClick={() => setShowImportOrdersModal(true)}
                  title="Importă comenzi de transport din Excel (.xlsx) sau CSV"
                />
              )}

              <ExportExcelButton
                onClick={() => handleExportOrdersExcel(sortedUnifiedRows)}
                count={sortedUnifiedRows.length}
                disabled={sortedUnifiedRows.length === 0}
              />

              <button
                type="button"
                onClick={() => setShowNewOrderModal(true)}
                className="sm:hidden h-9 px-3 py-0 rounded-full tahoe-btn-primary font-semibold text-xs leading-none flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span>Comandă</span>
              </button>
            </div>
          </div>

          <BulkActionBar
            selectedCount={ordersSelection.selectedCount}
            totalFilteredCount={sortedUnifiedRows.length}
            onSelectAllFiltered={ordersSelection.selectAllFiltered}
            onClearSelection={ordersSelection.clearSelection}
            onBulkExport={() => handleExportOrdersExcel(selectedUnifiedRows)}
            onBulkEdit={() => {
              setBulkOrderStatus('KEEP');
              setBulkOrderCmrStatus('KEEP');
              setBulkOrderTrailerId('');
              setBulkOrderTemp('');
              setShowBulkEditOrders(true);
            }}
            onBulkDelete={() => setShowBulkDeleteOrders(true)}
            itemNounSingular="cursă selectată"
            itemNounPlural="curse selectate"
          />

          {ordersViewMode === 'cards' ? (
            <div className="tps-uw-auto-cards-grid grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {visibleUnifiedRows.length === 0 && (
                <div className="col-span-full py-10 text-center text-sm text-white/60">
                  Nicio comandă nu corespunde filtrelor curente.
                </div>
              )}
              {visibleUnifiedRows.map((row, idx) => {
                if (row.kind === 'PENDING_ORDER') {
                  const ord = row.order;
                  const isWh = ord.status === 'În depozit';
                  const selected = ordersSelection.isSelected(ord.id);
                  const kmMeta = resolveOrderKmAndRate({
                    route: row.route,
                    revenueEur: ord.revenueEur,
                    ldm: ord.ldm,
                    routeKm: ord.routeKm,
                    dislocationKm: ord.dislocationKm,
                    estimatedCostEur: ord.estimatedCostEur,
                  });
                  const extraStopsCount =
                    (ord.extraPickups?.length || 0) +
                    (ord.extraDeliveries?.length || 0);
                  return (
                    <div
                      key={ord.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setViewingPendingOrder(ord)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setViewingPendingOrder(ord);
                        }
                      }}
                      data-testid={`pending-order-card-${ord.id}`}
                      className={`tahoe-card-inner rounded-[20px] p-3.5 border transition cursor-pointer flex flex-col justify-between gap-2.5 text-left ${
                        selected
                          ? 'border-[#0A84FF] bg-[#0A84FF]/10'
                          : 'border-white/15 hover:border-[#0A84FF]/55 hover:bg-[#0A84FF]/5'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0 flex-wrap">
                            <BulkCheckbox
                              checked={selected}
                              onChange={() => ordersSelection.toggleOne(ord.id)}
                              ariaLabel={`Selectează ${ord.id}`}
                            />
                            <span className="px-2 py-0.5 rounded-full bg-white/10 text-white/75 text-[10.5px] font-bold">
                              #{ordersStartIdx + idx + 1}
                            </span>
                            <span className="font-extrabold text-xs text-[#64D2FF]">
                              {ord.id}
                            </span>
                            <span
                              data-order-state={isWh ? 'warehouse' : 'pending'}
                              className="orders-status-chip inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0"
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                  isWh ? 'bg-sky-400' : 'bg-[#FF9F0A]'
                                }`}
                                aria-hidden="true"
                              />
                              <span>{row.statusLabel}</span>
                            </span>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="font-extrabold text-sm text-emerald-400 whitespace-nowrap block">
                              {ord.revenueEur}&#160;{ord.currency || '€'}
                            </span>
                            <span className={`text-[10px] font-bold block ${kmMeta.isLoss ? 'text-rose-400' : 'text-[#30D158]'}`}>
                              {kmMeta.profitEur >= 0 ? '+' : ''}{kmMeta.profitEur} € ({kmMeta.marginPct}%)
                            </span>
                            {kmMeta.ratePerKm !== null && (
                              <span className="text-[10px] text-white/60 font-semibold block">
                                {kmMeta.ratePerKm.toFixed(2)} €/km · {kmMeta.totalKm} km
                                {kmMeta.dislocPct > 0 ? ` (${kmMeta.dislocPct}% disloc.)` : ''}
                              </span>
                            )}
                          </div>
                        </div>
                        <div>
                          <div className="font-bold text-sm text-white leading-snug">
                            {ord.client}
                          </div>
                          <div className="text-xs text-slate-300 mt-0.5 font-medium flex items-center min-w-0">
                            {renderOrderRouteWithFlags(
                              row.route,
                              ord.fromCountry,
                              ord.toCountry,
                              ord.pickupAddress,
                              ord.deliveryAddress
                            )}
                          </div>
                          <div
                            data-testid={`pending-order-dates-${ord.id}`}
                            className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-white/75 mt-1"
                          >
                            <span>Încărcare: <strong className="text-white">{row.loadingDateDisplay}</strong></span>
                            <span className="text-white/35">·</span>
                            <span>Descărcare: <strong className="text-white">{row.deliveryDateDisplay}</strong></span>
                          </div>
                          {isWh && (
                            <div className="text-[11px] text-sky-300 font-semibold mt-1 inline-flex items-center gap-1">
                              <Package className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                              <span>
                                {ord.warehouseLocation || 'Depozit'}
                                {ord.warehouseTrailerId ? ` · Garaj: ${ord.warehouseTrailerId}` : ''}
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-bold tabular-nums">
                            {ord.ldm.toFixed(1)} LDM · {ord.weightTons}t
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 font-bold tabular-nums">
                            {row.temp}
                          </span>
                          {ord.stackable && (
                            <span className="px-2 py-0.5 rounded-full bg-white/10 text-white/80 font-semibold">
                              Suprapozabil
                            </span>
                          )}
                          {ord.palletExchange && (
                            <span className="px-2 py-0.5 rounded-full bg-white/10 text-white/80 font-semibold">
                              Schimb paleți
                            </span>
                          )}
                          {ord.loadType && (
                            <span className="px-2 py-0.5 rounded-full bg-white/10 text-white/75 font-semibold">
                              {ord.loadType}
                            </span>
                          )}
                          {extraStopsCount > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-[#0A84FF]/15 text-[#64D2FF] font-semibold">
                              +{extraStopsCount} opriri
                            </span>
                          )}
                        </div>
                      </div>
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2"
                      >
                        <span className="text-[11px] font-bold text-white/65 truncate">
                          {row.trailerDisplay}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewingPendingOrder(ord)}
                            aria-label={`Detalii ${ord.id}`}
                            title="Vezi / editează detalii comandă"
                            className="inline-flex items-center justify-center p-1.5 rounded-full tahoe-btn-secondary text-white/80 hover:text-white cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {!isWh && onMoveOrderToWarehouse && (
                            <button
                              type="button"
                              onClick={() => {
                                onMoveOrderToWarehouse(ord.id, {
                                  warehouseLocation: 'Depozit Oradea (Blue Trans)',
                                });
                                setToast(`Comanda ${ord.id} a fost mutată în „Marfă în depozit”.`);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full tahoe-btn-secondary text-white/85 hover:text-white font-semibold text-[11px] cursor-pointer"
                            >
                              <Package className="w-3.5 h-3.5" strokeWidth={1.75} />
                              <span>Depozit</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openAllocationWizardForOrder(ord, false)}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-full tahoe-btn-primary text-white font-bold text-[11px] cursor-pointer"
                          >
                            <Send className="w-3 h-3" />
                            <span>Alocă</span>
                          </button>
                          <button
                            type="button"
                            data-testid={`create-trip-card-btn-${ord.id}`}
                            onClick={() => openAllocationWizardForOrder(ord, true)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full tahoe-btn-secondary text-white/90 hover:text-white font-bold text-[11px] cursor-pointer"
                            title="Alocă într-un Trip nou separat"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Trip nou</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                }

                const load = row.load;
                const trObj = trailers.find((t) => t.id === load.trailerId) || trailers[0];
                const trPlate = trObj ? trObj.tractorId.split(' (')[0] : '';
                const isTwo = Boolean(trPlate && trPlate !== load.trailerId);
                const selected = ordersSelection.isSelected(load.id);
                const kmMeta = resolveOrderKmAndRate({
                  route: load.route,
                  revenueEur: load.revenueEur,
                  ldm: load.ldm,
                  routeKm: load.routeKm,
                  dislocationKm: load.dislocationKm,
                  estimatedCostEur: load.estimatedCostEur,
                });
                const extraStopsCount =
                  (load.extraPickups?.length || 0) +
                  (load.extraDeliveries?.length || 0);
                return (
                  <div
                    key={load.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setViewingOrder(load)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setViewingOrder(load);
                      }
                    }}
                    className={`tahoe-card-inner rounded-[20px] p-3.5 border transition cursor-pointer flex flex-col justify-between gap-2.5 text-left ${selected
                        ? 'border-[#0A84FF] bg-[#0A84FF]/10'
                        : 'border-white/15 hover:border-[#0A84FF]/55 hover:bg-[#0A84FF]/5'
                      }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0 flex-wrap">
                          <BulkCheckbox
                            checked={selected}
                            onChange={() => ordersSelection.toggleOne(load.id)}
                            ariaLabel={`Selectează ${load.id}`}
                          />
                          <span className="px-2 py-0.5 rounded-full bg-white/10 text-white/75 text-[10.5px] font-bold">
                            #{ordersStartIdx + idx + 1}
                          </span>
                          <span className="font-extrabold text-xs text-[#0A84FF]">
                            {load.id}
                          </span>
                          <span
                            data-workflow-status={row.workflowStatus}
                            className="planning-status-badge inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0"
                          >
                            {WORKFLOW_STATUS_META[row.workflowStatus].label}
                          </span>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="font-extrabold text-sm text-emerald-400 whitespace-nowrap block">
                            {load.revenueEur}&#160;{load.currency || '€'}
                          </span>
                          <span className={`text-[10px] font-bold block ${kmMeta.isLoss ? 'text-rose-400' : 'text-[#30D158]'}`}>
                            {kmMeta.profitEur >= 0 ? '+' : ''}{kmMeta.profitEur} € ({kmMeta.marginPct}%)
                          </span>
                          {kmMeta.ratePerKm !== null && (
                            <span className="text-[10px] text-white/60 font-semibold block">
                              {kmMeta.ratePerKm.toFixed(2)} €/km
                              {extraStopsCount > 0 ? ` · +${extraStopsCount} stop` : ''}
                            </span>
                          )}
                        </div>
                      </div>

                      <div>
                        <div className="font-bold text-sm text-white leading-snug">
                          {load.client}
                        </div>
                        <div className="text-xs text-slate-300 mt-0.5 font-medium flex items-center min-w-0">
                          {renderOrderRouteWithFlags(
                            load.route,
                            undefined,
                            undefined,
                            load.pickupAddress,
                            load.deliveryAddress
                          )}
                        </div>
                        <div
                          data-testid={`active-load-dates-${load.id}`}
                          className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-white/75 mt-1"
                        >
                          <span>Încărcare: <strong className="text-white">{row.loadingDateDisplay}</strong></span>
                          <span className="text-white/35">·</span>
                          <span>Descărcare: <strong className="text-white">{row.deliveryDateDisplay}</strong></span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-bold tabular-nums">
                          {load.ldm.toFixed(1)} LDM · {load.weightTons}t
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 font-bold tabular-nums">
                          {load.temp}
                        </span>
                        <span className="text-white/60 text-[10.5px]">{load.cargoDesc}</span>
                      </div>
                    </div>

                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2"
                    >
                      <span className="inline-flex items-center gap-1">
                        {isTwo && (
                          <>
                            {renderEuroRoPlate(trPlate)}
                            <span className="font-black text-white/75 text-[10px]">+</span>
                          </>
                        )}
                        {renderEuroRoPlate(load.trailerId)}
                      </span>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openPrintableForLoad(load, 'CMR')}
                          title="Deschide și printează CMR"
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-full tahoe-btn-secondary text-white/85 hover:text-white font-semibold text-[11px] cursor-pointer"
                        >
                          <FileCheck2 className="w-3 h-3" aria-hidden="true" />
                          <span>CMR</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openPrintableForLoad(load, 'INVOICE')}
                          title="Printează"
                          aria-label={`Printează ${load.id}`}
                          className="inline-flex items-center justify-center p-1.5 rounded-full tahoe-btn-secondary text-white/80 hover:text-white cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className={TAHOE_TABLE_WRAPPER_CLASS}>
              <div className={TAHOE_TABLE_SCROLL_CLASS}>
                <table className="w-full text-left" style={TAHOE_TABLE_STYLE}>
                  <thead>
                    <tr>
                      <CheckboxTh
                        checked={ordersSelection.isAllVisibleSelected}
                        indeterminate={ordersSelection.isSomeVisibleSelected}
                        onChange={ordersSelection.toggleAllVisible}
                        ariaLabel="Selectează toate cursele de pe pagină"
                      />
                      <SortableTh
                        label="Comandă"
                        sortKey="id"
                        sort={orderSort}
                        onToggle={(k) => setOrderSort((p) => toggleSortState(p, k))}
                        className="!px-1"
                      />
                      <SortableTh
                        label="Client & Rută"
                        sortKey="client"
                        sort={orderSort}
                        onToggle={(k) => setOrderSort((p) => toggleSortState(p, k))}
                        className="!px-1"
                      />
                      <SortableTh
                        label="Încărcare / Desc."
                        sortKey="date"
                        sort={orderSort}
                        onToggle={(k) => setOrderSort((p) => toggleSortState(p, k))}
                        className="!px-1"
                      />
                      <SortableTh
                        label="Marfă & Temp."
                        sortKey="ldm"
                        sort={orderSort}
                        onToggle={(k) => setOrderSort((p) => toggleSortState(p, k))}
                        className="!px-1"
                      />
                      <SortableTh
                        label="Tarif"
                        sortKey="revenue"
                        sort={orderSort}
                        onToggle={(k) => setOrderSort((p) => toggleSortState(p, k))}
                        align="right"
                        className="!px-1.5"
                      />
                      <SortableTh
                        label="Status / Flotă"
                        sortKey="status"
                        sort={orderSort}
                        onToggle={(k) => setOrderSort((p) => toggleSortState(p, k))}
                        className="!px-1.5"
                      />
                      <SortableTh label="Acțiuni" sort={null} align="right" className="!px-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {visibleUnifiedRows.length === 0 && (
                      <tr>
                        <td colSpan={8} className="py-10 text-center text-white/60">
                          Nicio comandă nu corespunde filtrelor curente.
                        </td>
                      </tr>
                    )}
                    {visibleUnifiedRows.map((row, idx) => {
                      if (row.kind === 'PENDING_ORDER') {
                        const ord = row.order;
                        const isWh = ord.status === 'În depozit';
                        const selected = ordersSelection.isSelected(ord.id);
                        const kmMeta = resolveOrderKmAndRate({
                          route: row.route,
                          revenueEur: ord.revenueEur,
                          ldm: ord.ldm,
                          routeKm: ord.routeKm,
                          dislocationKm: ord.dislocationKm,
                          estimatedCostEur: ord.estimatedCostEur,
                        });
                        return (
                          <tr
                            key={ord.id}
                            data-testid={`pending-order-row-${ord.id}`}
                            onClick={() => setViewingPendingOrder(ord)}
                            className="cursor-pointer transition hover:bg-[#0A84FF]/10"
                            style={getTahoeRowStyle(idx, selected)}
                          >
                            <td className="px-0.5 text-center" style={TAHOE_CELL_BORDER_STYLE}>
                              <BulkCheckbox
                                checked={selected}
                                onChange={() => ordersSelection.toggleOne(ord.id)}
                                ariaLabel={`Selectează ${ord.id}`}
                              />
                            </td>
                            <td
                              className="px-1 whitespace-nowrap"
                              style={TAHOE_CELL_BORDER_STYLE}
                            >
                              <div className="text-[10px] font-semibold text-white/45 tabular-nums leading-tight">
                                #{ordersStartIdx + idx + 1}
                              </div>
                              <div className="tabular-nums font-bold text-[#64D2FF] text-xs leading-tight mt-0.5">
                                {ord.id}
                              </div>
                            </td>
                            <td
                              className="px-1 max-w-[155px]"
                              style={TAHOE_CELL_BORDER_STYLE}
                            >
                              <div className="font-semibold text-white text-xs truncate leading-tight" title={ord.client}>
                                {ord.client}
                              </div>
                              <div className="text-[10px] text-slate-300 leading-tight mt-0.5 flex items-center min-w-0">
                                {renderOrderRouteWithFlags(
                                  row.route,
                                  ord.fromCountry,
                                  ord.toCountry,
                                  ord.pickupAddress,
                                  ord.deliveryAddress
                                )}
                              </div>
                            </td>
                            <td
                              className="px-1 whitespace-nowrap text-[10.5px]"
                              style={TAHOE_CELL_BORDER_STYLE}
                            >
                              <div className="leading-tight font-semibold text-white">
                                Înc: {row.loadingDateDisplay}
                              </div>
                              <div className="leading-tight text-[10px] text-white/65 mt-0.5">
                                Desc: {row.deliveryDateDisplay}
                              </div>
                            </td>
                            <td
                              className="px-1 whitespace-nowrap max-w-[126px]"
                              style={TAHOE_CELL_BORDER_STYLE}
                            >
                              <div className="leading-tight text-[10.5px] flex items-center gap-1">
                                <span className="font-bold text-emerald-400">
                                  {ord.ldm.toFixed(1)} LDM
                                </span>
                                <span className="text-slate-300">· {ord.weightTons}t</span>
                                <span className="text-cyan-300 font-semibold">{row.temp}</span>
                              </div>
                              <div className="text-[10px] text-slate-400 truncate leading-tight mt-0.5" title={row.cargoDesc}>
                                {row.cargoDesc}
                              </div>
                            </td>
                            <td
                              className="px-1.5 tabular-nums font-bold text-emerald-400 whitespace-nowrap text-right text-xs"
                              style={TAHOE_CELL_BORDER_STYLE}
                            >
                              <div>{ord.revenueEur}&#160;{ord.currency || '€'}</div>
                              <div className={`text-[10px] font-bold ${kmMeta.isLoss ? 'text-rose-400' : 'text-[#30D158]'}`}>
                                {kmMeta.profitEur >= 0 ? '+' : ''}{kmMeta.profitEur} € · {kmMeta.marginPct}%
                              </div>
                              {kmMeta.ratePerKm !== null && (
                                <div className="text-[10px] font-medium text-white/55">
                                  {kmMeta.ratePerKm.toFixed(2)} €/km · {kmMeta.totalKm} km
                                  {kmMeta.dislocPct > 0 ? ` (${kmMeta.dislocPct}%)` : ''}
                                </div>
                              )}
                            </td>
                            <td
                              className="px-1.5 whitespace-nowrap"
                              style={TAHOE_CELL_BORDER_STYLE}
                            >
                              {renderOrderStepStatus({
                                stageKey: isWh ? 'warehouse' : 'pending',
                                label: row.statusLabel,
                                activeSteps: isWh ? 1 : 0,
                                fleetSubtext: isWh
                                  ? ord.warehouseTrailerId
                                    ? `Garaj: ${ord.warehouseTrailerId}`
                                    : ord.warehouseLocation || 'Depozit'
                                  : undefined,
                                deviationHours: ord.deviationHours,
                              })}
                            </td>
                            <td
                              className="px-2 whitespace-nowrap text-right"
                              style={TAHOE_CELL_BORDER_STYLE}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="tps-action-capsule">
                                <button
                                  type="button"
                                  data-testid={`assign-pending-btn-${ord.id}`}
                                  data-variant="primary"
                                  onClick={() => openAllocationWizardForOrder(ord, false)}
                                  className="tps-action-main cursor-pointer"
                                  title="Alocă această comandă în planificare"
                                >
                                  Alocă
                                </button>
                                <span className="tps-action-divider" aria-hidden="true" />
                                <button
                                  type="button"
                                  data-testid={`pending-actions-menu-btn-${ord.id}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const rect = e.currentTarget.getBoundingClientRect();
                                    setOpenRowMenu((prev) =>
                                      prev?.order.id === ord.id
                                        ? null
                                        : {
                                            order: ord,
                                            top: Math.min(window.innerHeight - 132, rect.bottom + 6),
                                            left: Math.min(window.innerWidth - 196, Math.max(12, rect.right - 180)),
                                          }
                                    );
                                  }}
                                  className="tps-action-icon cursor-pointer"
                                  title="Mai multe acțiuni (+ Trip nou, Depozit, Detalii)"
                                  aria-label={`Acțiuni ${ord.id}`}
                                  aria-expanded={openRowMenu?.order.id === ord.id}
                                >
                                  <MoreHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      }

                      const load = row.load;
                      const selected = ordersSelection.isSelected(load.id);
                      const kmMeta = resolveOrderKmAndRate({
                        route: load.route,
                        revenueEur: load.revenueEur,
                        ldm: load.ldm,
                        routeKm: load.routeKm,
                        dislocationKm: load.dislocationKm,
                        estimatedCostEur: load.estimatedCostEur,
                      });
                      return (
                        <tr
                          key={load.id}
                          onClick={() => setViewingOrder(load)}
                          className="cursor-pointer transition hover:bg-[#0A84FF]/10"
                          style={getTahoeRowStyle(idx, selected)}
                        >
                          <td className="px-0.5 text-center" style={TAHOE_CELL_BORDER_STYLE}>
                            <BulkCheckbox
                              checked={selected}
                              onChange={() => ordersSelection.toggleOne(load.id)}
                              ariaLabel={`Selectează ${load.id}`}
                            />
                          </td>
                          <td
                            className="px-1 whitespace-nowrap"
                            style={TAHOE_CELL_BORDER_STYLE}
                          >
                            <div className="text-[10px] font-semibold text-white/45 tabular-nums leading-tight">
                              #{ordersStartIdx + idx + 1}
                            </div>
                            <div className="tabular-nums font-bold text-[#0A84FF] text-xs leading-tight mt-0.5">
                              {load.id}
                            </div>
                          </td>
                          <td
                            className="px-1 max-w-[155px]"
                            style={TAHOE_CELL_BORDER_STYLE}
                          >
                            <div className="font-semibold text-white text-xs truncate leading-tight" title={load.client}>
                              {load.client}
                            </div>
                            <div className="text-[10px] text-slate-300 leading-tight mt-0.5 flex items-center min-w-0">
                              {renderOrderRouteWithFlags(
                                load.route,
                                undefined,
                                undefined,
                                load.pickupAddress,
                                load.deliveryAddress
                              )}
                            </div>
                          </td>
                          <td
                            className="px-1 whitespace-nowrap text-[10.5px]"
                            style={TAHOE_CELL_BORDER_STYLE}
                          >
                            <div className="leading-tight font-semibold text-white">
                              Înc: {row.loadingDateDisplay}
                            </div>
                            <div className="leading-tight text-[10px] text-white/65 mt-0.5">
                              Desc: {row.deliveryDateDisplay}
                            </div>
                          </td>
                          <td
                            className="px-1 whitespace-nowrap max-w-[126px]"
                            style={TAHOE_CELL_BORDER_STYLE}
                          >
                            <div className="leading-tight text-[10.5px] flex items-center gap-1">
                              <span className="font-bold text-emerald-400">
                                {load.ldm.toFixed(1)} LDM
                              </span>
                              <span className="text-slate-300">· {load.weightTons}t</span>
                              <span className="text-cyan-300 font-semibold">{load.temp}</span>
                            </div>
                            <div className="text-[10px] text-slate-400 truncate leading-tight mt-0.5" title={load.cargoDesc}>
                              {load.cargoDesc}
                            </div>
                          </td>
                          <td
                            className="px-1.5 tabular-nums font-bold text-emerald-400 whitespace-nowrap text-right text-xs"
                            style={TAHOE_CELL_BORDER_STYLE}
                          >
                            <div>{load.revenueEur}&#160;{load.currency || '€'}</div>
                            <div className={`text-[10px] font-bold ${kmMeta.isLoss ? 'text-rose-400' : 'text-[#30D158]'}`}>
                              {kmMeta.profitEur >= 0 ? '+' : ''}{kmMeta.profitEur} € · {kmMeta.marginPct}%
                            </div>
                            {kmMeta.ratePerKm !== null && (
                              <div className="text-[10px] font-medium text-white/55">
                                {kmMeta.ratePerKm.toFixed(2)} €/km · {kmMeta.totalKm} km
                                {kmMeta.dislocPct > 0 ? ` (${kmMeta.dislocPct}%)` : ''}
                              </div>
                            )}
                          </td>
                          <td
                            className="px-1.5 whitespace-nowrap"
                            style={TAHOE_CELL_BORDER_STYLE}
                          >
                            {(() => {
                              const trObj = trailers.find((t) => t.id === load.trailerId);
                              const trPlate = trObj ? trObj.tractorId.split(' (')[0] : '';
                              const isTwo = Boolean(trPlate && trPlate !== load.trailerId);
                              return renderOrderStepStatus({
                                stageKey: row.workflowStatus,
                                label: workflowStepLabel[row.workflowStatus],
                                activeSteps: workflowStepCount[row.workflowStatus],
                                fleetSubtext: isTwo ? `${trPlate} · ${load.trailerId}` : load.trailerId,
                                deviationHours: load.deviationHours,
                              });
                            })()}
                          </td>
                          <td
                            className="px-2 whitespace-nowrap text-right"
                            style={TAHOE_CELL_BORDER_STYLE}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="tps-action-capsule">
                              <button
                                type="button"
                                data-variant="neutral"
                                onClick={() => openPrintableForLoad(load, 'CMR')}
                                className="tps-action-main cursor-pointer"
                                title="Deschide și printează Scrisoarea CMR Internațional"
                              >
                                <FileCheck2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                                <span>CMR</span>
                              </button>
                              <span className="tps-action-divider" aria-hidden="true" />
                              <button
                                type="button"
                                onClick={() => openPrintableForLoad(load, 'INVOICE')}
                                className="tps-action-icon cursor-pointer"
                                title="Printează"
                                aria-label={`Printează ${load.id}`}
                              >
                                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <ListPaginationBar
            total={ordersTotal}
            startIdx={ordersStartIdx}
            endIdx={ordersEndIdx}
            pageSize={ordersPageSize}
            onPageSizeChange={setOrdersPageSize}
            page={ordersSafePage}
            totalPages={ordersPageCount}
            onPageChange={setOrdersPage}
            unfilteredTotal={activeLoads.length + unassignedOrders.length}
            unfilteredLabel="total comenzi"
          />

          {openRowMenu &&
            typeof document !== 'undefined' &&
            createPortal(
              <div
                role="menu"
                onClick={(e) => e.stopPropagation()}
                style={{ top: openRowMenu.top, left: openRowMenu.left }}
                className="fixed z-[9999] w-44 rounded-2xl tahoe-glass-elevated border border-white/15 p-1.5 shadow-2xl space-y-0.5"
              >
                <button
                  type="button"
                  role="menuitem"
                  data-testid={`create-trip-row-btn-${openRowMenu.order.id}`}
                  onClick={() => {
                    const ord = openRowMenu.order;
                    setOpenRowMenu(null);
                    openAllocationWizardForOrder(ord, true);
                  }}
                  className="w-full px-2.5 py-2 rounded-xl text-left text-xs font-semibold text-white hover:bg-white/10 flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-[#0A84FF]" aria-hidden="true" />
                  <span>+ Trip nou</span>
                </button>
                {openRowMenu.order.status !== 'În depozit' && onMoveOrderToWarehouse && (
                  <button
                    type="button"
                    role="menuitem"
                    data-testid={`warehouse-pending-btn-${openRowMenu.order.id}`}
                    onClick={() => {
                      const ord = openRowMenu.order;
                      setOpenRowMenu(null);
                      onMoveOrderToWarehouse(ord.id, {
                        warehouseLocation: 'Depozit Oradea (Blue Trans)',
                      });
                      setToast(`Comanda ${ord.id} a fost mutată în „Marfă în depozit”.`);
                    }}
                    className="w-full px-2.5 py-2 rounded-xl text-left text-xs font-semibold text-white hover:bg-white/10 flex items-center gap-2 cursor-pointer"
                  >
                    <Package className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                    <span>Mută în depozit</span>
                  </button>
                )}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    const ord = openRowMenu.order;
                    setOpenRowMenu(null);
                    setViewingPendingOrder(ord);
                  }}
                  className="w-full px-2.5 py-2 rounded-xl text-left text-xs font-semibold text-white hover:bg-white/10 flex items-center gap-2 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 text-white/70" aria-hidden="true" />
                  <span>Detalii & editare</span>
                </button>
              </div>,
              document.body
            )}
        </div>

        {/* Bottom / Right Panel: "Cursă nouă" (1 Detalii -> 2 Alocare -> 3 Confirmare) */}
        <div
          id="orders-allocation-wizard"
          ref={allocationPanelRef}
          className={`tps-orders-wizard-panel tahoe-glass rounded-[24px] sm:rounded-[28px] p-3.5 sm:p-5 space-y-3 sm:space-y-5 shadow-xl scroll-mt-24 transition-shadow duration-300 ${highlightAllocation ? 'ring-2 ring-[#0A84FF] shadow-[#0A84FF]/25' : ''
            }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-3 border-b border-white/10 pb-3 sm:pb-4">
            <div>
              <span className="hidden sm:block text-xs font-bold uppercase tracking-wider text-[#0A84FF]">
                WIZARD PLANIFICARE CURSĂ NOUĂ / GRUPAJ
              </span>
              <h2
                ref={allocationHeadingRef}
                tabIndex={-1}
                className="text-sm sm:text-lg font-bold text-white focus:outline-none"
              >
                <span className="sm:hidden">Alocare comandă pe remorcă</span>
                <span className="hidden sm:inline">
                  ← Cursă nouă (Alocare Comandă pe Remorcă, Cap Tractor și Șofer)
                </span>
              </h2>
            </div>

            {/* 3-Step Pills — Apple Segmented Control neutru */}
            <div
              role="group"
              aria-label="Pași wizard planificare"
              className="tps-segmented-control sm:h-9 p-[3px] grid grid-cols-3 gap-0.5 w-full sm:w-auto sm:inline-flex sm:items-center rounded-full border border-white/10 text-[11px] sm:text-xs"
            >
              {[
                { step: 1, label: '1. Detalii Comandă', mobileLabel: '1. Detalii' },
                { step: 2, label: '2. Alocare Vehicul & Șofer', mobileLabel: '2. Alocare' },
                { step: 3, label: '3. Confirmare & LDM', mobileLabel: '3. Confirmare' },
              ].map((item) => {
                const active = wizardStep === item.step;
                return (
                  <button
                    key={item.step}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setWizardStep(item.step as 1 | 2 | 3)}
                    className={`tps-segmented-item min-w-0 h-7 px-2.5 sm:px-3.5 rounded-full font-semibold leading-none inline-flex items-center justify-center whitespace-nowrap truncate border border-transparent cursor-pointer ${active ? 'text-white' : 'text-white/75 hover:text-white'
                      }`}
                  >
                    <span className="sm:hidden">{item.mobileLabel}</span>
                    <span className="hidden sm:inline">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {unassignedOrders.length === 0 ? (
            <div className="p-3 sm:p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-xs sm:text-sm text-emerald-300 flex items-center justify-between gap-2 sm:gap-3">
              <span>
                Toate comenzile nealocate au fost planificate.
              </span>
              <button
                onClick={() => setShowNewOrderModal(true)}
                className="px-3.5 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-bold shrink-0 cursor-pointer"
              >
                + Comandă nouă
              </button>
            </div>
          ) : (
            <div className="space-y-3 sm:space-y-4">
              {/* Allocation Target Mode Switch: Existing Trip vs Brand New Trip (TRIP-XXXX) */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div
                  role="group"
                  aria-label="Mod alocare comandă"
                  data-testid="wizard-allocation-mode"
                  className="tps-segmented-control h-9 p-[3px] inline-flex items-center gap-0.5 rounded-full border border-white/10 text-xs"
                >
                  <button
                    type="button"
                    data-testid="wizard-mode-existing-trip"
                    aria-pressed={wizardTripMode === 'EXISTING_TRIP'}
                    onClick={() => {
                      setWizardTripMode('EXISTING_TRIP');
                      if (
                        !trailers.some((t) => t.id === selectedTrailerForTrip) &&
                        trailers[0]?.id
                      ) {
                        setSelectedTrailerForTrip(trailers[0].id);
                      }
                    }}
                    className={`tps-segmented-item h-7 px-3 rounded-full font-semibold leading-none inline-flex items-center whitespace-nowrap border border-transparent cursor-pointer ${
                      wizardTripMode === 'EXISTING_TRIP'
                        ? 'text-white'
                        : 'text-white/75 hover:text-white'
                    }`}
                  >
                    Alocă pe Trip existent
                  </button>
                  <button
                    type="button"
                    data-testid="wizard-mode-new-trip"
                    aria-pressed={wizardTripMode === 'NEW_TRIP'}
                    onClick={() => {
                      setWizardTripMode('NEW_TRIP');
                      if (
                        wizardOrder &&
                        trailers.some((t) => t.id === selectedTrailerForTrip) &&
                        idleTrailers.length > 0
                      ) {
                        setSelectedTrailerForTrip(idleTrailers[0].plate);
                      }
                    }}
                    className={`tps-segmented-item h-7 px-3 rounded-full font-semibold leading-none whitespace-nowrap border border-transparent inline-flex items-center gap-1.5 cursor-pointer ${
                      wizardTripMode === 'NEW_TRIP'
                        ? 'text-white'
                        : 'text-white/75 hover:text-white'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Creează Trip nou ({nextTripNumber})</span>
                  </button>
                </div>

                {wizardTripMode === 'NEW_TRIP' && (
                  <span
                    data-testid="wizard-new-trip-badge"
                    className="px-3 py-1 rounded-full bg-[#0A84FF]/15 border border-[#0A84FF]/35 text-[11px] font-bold text-[#64D2FF] tabular-nums"
                  >
                    Trip nou dedicat: {nextTripNumber} · Capacitate curată 13.6 LDM
                  </span>
                )}
              </div>

              <div className="tps-orders-wizard-fields grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 text-xs">
                <div>
                  <label
                    htmlFor={`${formUid}-wiz-order`}
                    className="block text-slate-400 font-semibold mb-1.5"
                  >
                    Comandă de alocat
                  </label>
                  <select
                    id={`${formUid}-wiz-order`}
                    name="wizardOrderId"
                    value={selectedOrderForTrip}
                    onChange={(e) => setSelectedOrderForTrip(e.target.value)}
                    className="w-full tahoe-card-inner rounded-full px-3.5 py-2.5 text-white font-medium"
                  >
                    {unassignedOrders.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.id} — {o.client} ({o.ldm} LDM · +{o.tempReq}°C)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor={`${formUid}-wiz-trailer`}
                    className="block text-slate-400 font-semibold mb-1.5"
                  >
                    {wizardTripMode === 'NEW_TRIP'
                      ? 'Remorcă pentru Trip nou'
                      : 'Remorcă & Cap Tractor'}
                  </label>
                  <select
                    id={`${formUid}-wiz-trailer`}
                    name="wizardTrailerId"
                    value={wizardResolvedTrailerId}
                    onChange={(e) => setSelectedTrailerForTrip(e.target.value)}
                    className="w-full tahoe-card-inner rounded-full px-3.5 py-2.5 text-white font-medium"
                  >
                    {wizardTripMode === 'NEW_TRIP' ? (
                      <>
                        {idleTrailers.length > 0 && (
                          <optgroup label={`Remorci disponibile în flotă (${idleTrailers.length})`}>
                            {idleTrailers.map((v) => (
                              <option key={v.plate} value={v.plate}>
                                {v.plate} (Disponibilă · 13.6 LDM liber)
                              </option>
                            ))}
                          </optgroup>
                        )}
                        <optgroup label="Remorci active (Trip nou în calendar)">
                          {trailers.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.id} (Tractor {t.tractorId} · Trip nou 13.6 LDM)
                            </option>
                          ))}
                        </optgroup>
                      </>
                    ) : (
                      trailers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.id} (Tractor {t.tractorId} · Liber: {t.freeLdm.toFixed(1)} LDM)
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor={`${formUid}-wiz-dep`}
                    className="block text-slate-400 font-semibold mb-1.5"
                  >
                    Plecare / Încărcare (Ora României)
                  </label>
                  <input
                    id={`${formUid}-wiz-dep`}
                    name="departureDate"
                    type="datetime-local"
                    min={minRoDateTimeLocal}
                    value={departureDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDepartureDate(val);
                      if (val && arrivalDate && val > arrivalDate) {
                        setArrivalDate(val);
                      }
                    }}
                    className="w-full tahoe-card-inner rounded-full px-3.5 py-2 text-white tabular-nums"
                  />
                </div>

                <div>
                  <label
                    htmlFor={`${formUid}-wiz-arr`}
                    className="block text-slate-400 font-semibold mb-1.5"
                  >
                    Sosire estimată (ETA)
                  </label>
                  <input
                    id={`${formUid}-wiz-arr`}
                    name="arrivalDate"
                    type="datetime-local"
                    min={departureDate || minRoDateTimeLocal}
                    value={arrivalDate}
                    onChange={(e) => setArrivalDate(e.target.value)}
                    className="w-full tahoe-card-inner rounded-full px-3.5 py-2 text-white tabular-nums"
                  />
                </div>
              </div>

              {wizardTripMode === 'NEW_TRIP' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-4 text-xs">
                  <div>
                    <label
                      htmlFor={`${formUid}-wiz-tractor`}
                      className="block text-slate-400 font-semibold mb-1.5"
                    >
                      Cap Tractor (Trip nou)
                    </label>
                    <select
                      id={`${formUid}-wiz-tractor`}
                      data-testid="wizard-new-trip-tractor"
                      value={newTripTractorPlate}
                      onChange={(e) => setNewTripTractorPlate(e.target.value)}
                      className="w-full tahoe-card-inner rounded-full px-3.5 py-2.5 text-white font-medium"
                    >
                      {realFleet.tractors.map((tr) => (
                        <option key={tr.plate} value={tr.plate}>
                          {tr.plate} · {tr.brand} ({tr.company})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor={`${formUid}-wiz-driver`}
                      className="block text-slate-400 font-semibold mb-1.5"
                    >
                      Șofer alocat (Trip nou)
                    </label>
                    <select
                      id={`${formUid}-wiz-driver`}
                      data-testid="wizard-new-trip-driver"
                      value={newTripDriverName}
                      onChange={(e) => setNewTripDriverName(e.target.value)}
                      className="w-full tahoe-card-inner rounded-full px-3.5 py-2.5 text-white font-medium"
                    >
                      {driverOptions.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {/* Live Compatibility & Margin Preview Bar */}
              {wizardOrder && wizardResolvedTrailerId && (
                <div className="tahoe-card-inner rounded-xl p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 text-xs">
                  <div className="flex flex-wrap items-center gap-4">
                    <div>
                      <span className="text-slate-400">Rută HGV 40T (Google Maps): </span>
                      <a
                        href={buildGoogleMapsDirectionsUrl(
                          `${wizardOrder.fromCity}, ${formatCountryBadge(wizardOrder.fromCountry)}`,
                          `${wizardOrder.toCity}, ${formatCountryBadge(wizardOrder.toCountry)}`,
                          [],
                          { hgv: resolveHgvVehicleProfile(wizardEffectiveTotalLdm).isHgv }
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={resolveHgvVehicleProfile(wizardEffectiveTotalLdm).googleMapsWarningRo}
                        className="font-extrabold text-[#0284c7] hover:underline"
                      >
                        {wizardOrder.fromCity} ({formatCountryBadge(wizardOrder.fromCountry)}) → {wizardOrder.toCity} ({formatCountryBadge(wizardOrder.toCountry)}) · Coridor 40T ↗
                      </a>
                    </div>
                    <div>
                      <span className="text-slate-400">Șofer alocat: </span>
                      <strong className="text-emerald-300">
                        {wizardEffectiveDriver}
                        {wizardTripMode === 'EXISTING_TRIP' && wizardTrailer
                          ? ` (${wizardTrailer.driver1.remainingDailyDriveHours}h condus azi)`
                          : newTripTractorPlate
                            ? ` · Tractor ${newTripTractorPlate}`
                            : ''}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-400">Impact LDM pe {wizardResolvedTrailerId}: </span>
                      <strong
                        className={
                          wizardOrder.ldm <= wizardEffectiveFreeLdm
                            ? 'text-emerald-400 tabular-nums'
                            : 'text-rose-400 tabular-nums'
                        }
                      >
                        {wizardEffectiveFreeLdm.toFixed(1)} LDM liberi →{' '}
                        {(wizardEffectiveFreeLdm - wizardOrder.ldm).toFixed(1)} LDM rămași
                      </strong>
                    </div>
                    <div className="tabular-nums text-white/75">
                      <span>{wizardOrder.pallets} paleți</span>
                      {wizardOrder.clientRef && <span> · Ref: <strong className="text-white">{wizardOrder.clientRef}</strong></span>}
                      {wizardOrder.pickupAddress && <span> · Înc: {wizardOrder.pickupAddress}</span>}
                      {wizardOrder.deliveryAddress && <span> · Desc: {wizardOrder.deliveryAddress}</span>}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {wizardTripMode === 'EXISTING_TRIP' &&
                      wizardTrailer &&
                      wizardOrder.ldm > wizardTrailer.freeLdm && (
                        <button
                          type="button"
                          onClick={() => {
                            setWizardTripMode('NEW_TRIP');
                            if (idleTrailers.length > 0) {
                              setSelectedTrailerForTrip(idleTrailers[0].plate);
                            }
                          }}
                          className="px-3.5 py-2 rounded-full tahoe-btn-secondary text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Creează Trip nou ({nextTripNumber})</span>
                        </button>
                      )}
                    {wizardStep < 3 ? (
                      <button
                        type="button"
                        onClick={() => setWizardStep((s) => (s === 1 ? 2 : 3))}
                        className="px-4 py-2 rounded-full bg-[#0A84FF]/15 hover:bg-[#0A84FF]/25 border border-[#0A84FF]/35 text-[#0A84FF] font-semibold flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <span>Continuă</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        data-testid="wizard-confirm-allocate-btn"
                        disabled={wizardOrder.ldm > wizardEffectiveFreeLdm}
                        onClick={handleConfirmTripWizard}
                        className="px-5 py-2.5 rounded-full tahoe-btn-primary disabled:opacity-40 font-bold flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          {wizardTripMode === 'NEW_TRIP'
                            ? `Confirmă și creează ${nextTripNumber}`
                            : 'Confirmă și planifică'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Ultra-Wide Quick Picker Dock: Selectie directa din coada de comenzi + capacitate remorci cu verificare LDM live */}
              <div className="tps-orders-uw-quick-dock">
                <div className="space-y-2 min-w-0">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-white/60">
                    Coadă nealocate ({unassignedOrders.length}) · click pentru selectare
                  </div>
                  <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1">
                    {unassignedOrders.map((o) => {
                      const isSelected = wizardOrder?.id === o.id;
                      return (
                        <button
                          key={o.id}
                          type="button"
                          onClick={() => setSelectedOrderForTrip(o.id)}
                          className={`w-full text-left p-2.5 rounded-2xl border transition cursor-pointer ${isSelected
                              ? 'bg-[#0A84FF]/15 border-[#0A84FF] ring-1 ring-[#0A84FF]/50'
                              : 'tahoe-card-inner border-white/10 hover:bg-white/10'
                            }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-white truncate">
                              {o.fromCity} → {o.toCity}
                            </span>
                            <span className="text-[11px] font-extrabold text-[#FF9F0A] tabular-nums shrink-0">
                              {o.ldm.toFixed(1)} LDM · +{o.tempReq}°C
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[11px] text-white/60 mt-0.5">
                            <span className="truncate">
                              {o.id} · {o.client}{o.clientRef ? ` · ${o.clientRef}` : ''} · {o.pallets} pal
                            </span>
                            <span className="font-bold text-emerald-300 tabular-nums shrink-0">
                              {o.revenueEur} €
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2 min-w-0">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-white/60">
                    {wizardTripMode === 'NEW_TRIP'
                      ? `Remorci flotă pentru ${nextTripNumber} (${idleTrailers.length + trailers.length})`
                      : `Potrivire remorci (${trailers.length}) · click pentru alocare`}
                  </div>
                  <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1">
                    {wizardTripMode === 'NEW_TRIP' &&
                      idleTrailers.map((v) => {
                        const isSelected = wizardResolvedTrailerId === v.plate;
                        return (
                          <button
                            key={v.plate}
                            type="button"
                            onClick={() => setSelectedTrailerForTrip(v.plate)}
                            className={`w-full text-left p-2.5 rounded-2xl border transition cursor-pointer ${isSelected
                                ? 'bg-[#0A84FF]/15 border-[#0A84FF] ring-1 ring-[#0A84FF]/50'
                                : 'tahoe-card-inner border-white/10 hover:bg-[#0A84FF]/10'
                              }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-extrabold text-white truncate">
                                {v.plate}{' '}
                                <span className="font-semibold text-white/55">
                                  · {v.brand}
                                </span>
                              </span>
                              <span className="text-[11px] font-extrabold text-[#30D158] tabular-nums shrink-0">
                                13.6m liberi
                              </span>
                            </div>
                            <div className="text-[10.5px] font-bold mt-0.5 text-emerald-300 flex items-center gap-1 min-w-0">
                              <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span className="truncate">
                                Remorcă disponibilă · Trip nou {nextTripNumber}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    {trailers.map((t) => {
                      const isSelected = wizardResolvedTrailerId === t.id;
                      const ev = wizardOrder ? evaluateAllocation(t, wizardOrder) : null;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setSelectedTrailerForTrip(t.id)}
                          className={`w-full text-left p-2.5 rounded-2xl border transition cursor-pointer ${isSelected
                              ? 'bg-[#0A84FF]/15 border-[#0A84FF] ring-1 ring-[#0A84FF]/50'
                              : 'tahoe-card-inner border-white/10 hover:bg-[#0A84FF]/10'
                            }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-white truncate">
                              {t.id}{' '}
                              <span className="font-semibold text-white/55">
                                · {t.driver1.name}
                              </span>
                            </span>
                            <span className="text-[11px] font-extrabold text-[#30D158] tabular-nums shrink-0">
                              {t.freeLdm.toFixed(1)}m liberi
                            </span>
                          </div>
                          {ev && (
                            <div
                              className={`text-[10.5px] font-bold mt-0.5 flex items-center gap-1 min-w-0 ${ev.verdict === 'ok'
                                  ? 'text-emerald-300'
                                  : ev.verdict === 'tight'
                                    ? 'text-amber-300'
                                    : 'text-rose-300'
                                }`}
                            >
                              {ev.verdict === 'ok' ? (
                                <>
                                  <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                                  <span className="truncate">
                                    Încape curat · câștig +{ev.contributionEur} €
                                  </span>
                                </>
                              ) : ev.verdict === 'tight' ? (
                                <>
                                  <AlertCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
                                  <span className="truncate">
                                    Strâmt · câștig +{ev.contributionEur} €
                                  </span>
                                </>
                              ) : (
                                <>
                                  <XCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
                                  <span className="truncate">
                                    Blocat: {ev.reasons[0] || 'Capacitate / Temp'}
                                  </span>
                                </>
                              )}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
          </div>
        );
      })()}

      {/* Dedicated Full-Tab View: Cursă / Comandă Nouă (AI/OCR PDF + Manual + LDM Auto Calculator) */}
      {showNewOrderModal && (() => {
        const modalWeekMeta = getPlanningWeekMeta(newWeekOffset, roClock.zdt);
        const modalDay = modalWeekMeta.days[newDayIndex] || modalWeekMeta.days[0];
        const selectedModalTrailer = trailers.find((t) => t.id === newTrailerId);
        const newPickupSum = sumStopsCargoMetrics(
          {
            pallets: safeParse(newPallets, 0),
            weightTons: safeParse(newWeight, 0),
            ldm: safeParse(newLdm, 0),
            palletType: newPalletType,
            stackable: newStackable,
          },
          newExtraPickups
        );

        return (
          <div
            data-testid="new-order-dedicated-tab"
            aria-labelledby={`${formUid}-title`}
            className="tahoe-glass rounded-[28px] p-4 sm:p-6 space-y-5 shadow-xl border border-white/15"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-4">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewOrderModal(false)}
                    className="sm:hidden px-3 py-1.5 rounded-full tahoe-btn-secondary text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Înapoi</span>
                  </button>
                  <span className="text-xs font-extrabold text-[#64D2FF] uppercase tracking-wider">
                    CURSĂ / COMANDĂ NOUĂ
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#0A84FF]/15 border border-[#0A84FF]/35 text-[10.5px] font-bold text-[#64D2FF] tabular-nums">
                    <Clock className="w-3 h-3 shrink-0" />
                    <span>RO: {roClock.dateCompact} · {roClock.timeShort}</span>
                  </span>
                </div>
                <h2
                  id={`${formUid}-title`}
                  className="text-xl font-black text-white"
                >
                  Înregistrează Comandă / Cursă
                </h2>
              </div>
            </div>

            {modalError && (
              <div
                role="alert"
                className="px-4 py-2.5 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-bold flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{modalError}</span>
              </div>
            )}

            <form
              key={newOrderModalKey}
              aria-labelledby={`${formUid}-title`}
              onSubmit={handleCreateNewOrderSubmit}
              className="space-y-5 text-xs"
            >
              <PdfOrderUploadBox
                onApplyParsedOrder={(order) => handleApplyPdfToNewOrder(order)}
                onImportAllOrders={onImportOrders ? handleImportAllOrdersFromPdf : undefined}
                onPdfFileReady={(f) => setPendingPdfAttachment(f)}
              />

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                {/* Section 1 (6 cols): Mod Planificare */}
                <div className="lg:col-span-6 space-y-4">
                  {/* Allocation Mode Fieldset (3 modes: Direct, În așteptare, În Depozit) */}
                  <fieldset className="p-4 rounded-2xl tahoe-card-inner border border-white/15 space-y-3">
                    <legend className="px-2 text-[11px] font-extrabold uppercase tracking-wider text-[#64D2FF]">
                      1. Mod de planificare / status inițial
                    </legend>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <label className={`flex items-center gap-2 px-3 py-2.5 rounded-2xl border cursor-pointer transition ${newAllocationMode === 'DIRECT' ? 'border-[#0A84FF] bg-[#0A84FF]/15 text-white' : 'border-white/15 bg-white/[0.04] text-white/80'}`}>
                        <input
                          id={`${formUid}-mode-direct`}
                          type="radio"
                          name="allocationMode"
                          value="DIRECT"
                          checked={newAllocationMode === 'DIRECT'}
                          onChange={() => setNewAllocationMode('DIRECT')}
                          className="accent-[#0A84FF] w-4 h-4 shrink-0 cursor-pointer"
                        />
                        <span className="font-bold leading-tight">Alocă direct (Calendar)</span>
                      </label>
                      <label className={`flex items-center gap-2 px-3 py-2.5 rounded-2xl border cursor-pointer transition ${newAllocationMode === 'UNASSIGNED' ? 'border-[#0A84FF] bg-[#0A84FF]/15 text-white' : 'border-white/15 bg-white/[0.04] text-white/80'}`}>
                        <input
                          id={`${formUid}-mode-unassigned`}
                          type="radio"
                          name="allocationMode"
                          value="UNASSIGNED"
                          checked={newAllocationMode === 'UNASSIGNED'}
                          onChange={() => setNewAllocationMode('UNASSIGNED')}
                          className="accent-[#0A84FF] w-4 h-4 shrink-0 cursor-pointer"
                        />
                        <span className="font-bold leading-tight">Lasă în așteptare (Nealocate)</span>
                      </label>
                      <label className={`flex items-center gap-2 px-3 py-2.5 rounded-2xl border cursor-pointer transition ${newAllocationMode === 'WAREHOUSE' ? 'border-[#0A84FF] bg-[#0A84FF]/15 text-white' : 'border-white/15 bg-white/[0.04] text-white/80'}`}>
                        <input
                          id={`${formUid}-mode-warehouse`}
                          type="radio"
                          name="allocationMode"
                          value="WAREHOUSE"
                          checked={newAllocationMode === 'WAREHOUSE'}
                          onChange={() => setNewAllocationMode('WAREHOUSE')}
                          className="accent-[#0A84FF] w-4 h-4 shrink-0 cursor-pointer"
                        />
                        <span className="font-bold leading-tight">Marfă în depozit (Garaj)</span>
                      </label>
                    </div>

                    {newAllocationMode === 'WAREHOUSE' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                        <div>
                          <label
                            htmlFor={`${formUid}-wh-loc`}
                            className="block text-white/75 font-bold mb-1"
                          >
                            Locație Depozit / Garaj
                          </label>
                          <input
                            id={`${formUid}-wh-loc`}
                            type="text"
                            value={newWarehouseLocation}
                            onChange={(e) => setNewWarehouseLocation(e.target.value)}
                            placeholder=""
                            className="w-full tahoe-card-inner rounded-full px-3 py-1.5 text-white font-semibold border border-white/15"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor={`${formUid}-wh-trailer`}
                            className="block text-white/75 font-bold mb-1"
                          >
                            Încărcată pe remorcă în garaj
                          </label>
                          <select
                            id={`${formUid}-wh-trailer`}
                            value={newWarehouseTrailerId}
                            onChange={(e) => setNewWarehouseTrailerId(e.target.value)}
                            className="w-full tahoe-card-inner rounded-full px-3 py-1.5 text-white font-bold border border-white/15"
                          >
                            <option value="" className="bg-slate-900 text-white">
                              Depozit fizic (pe rampă / fără remorcă)
                            </option>
                            {trailers.map((t) => (
                              <option key={t.id} value={t.id} className="bg-slate-900 text-white">
                                Remorcă {t.id} ({t.freeLdm.toFixed(1)} LDM liber)
                              </option>
                            ))}
                            {idleTrailers.map((v) => (
                              <option key={v.plate} value={v.plate} className="bg-slate-900 text-white">
                                Garaj / Rezervă: {v.plate}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="sm:col-span-2">
                          <input
                            type="text"
                            value={newWarehouseNote}
                            onChange={(e) => setNewWarehouseNote(e.target.value)}
                            placeholder="Notă stocare depozit"
                            className="w-full tahoe-card-inner rounded-full px-3 py-1.5 text-white font-medium border border-white/15"
                          />
                        </div>
                      </div>
                    )}

                    {newAllocationMode === 'DIRECT' && (
                      <div className="space-y-2 pt-1">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div>
                            <label
                              htmlFor={`${formUid}-trailer`}
                              className="block text-white/75 font-bold mb-1"
                            >
                              Remorcă alocată
                            </label>
                            <select
                              id={`${formUid}-trailer`}
                              name="trailerId"
                              value={newTrailerId}
                              onChange={(e) => setNewTrailerId(e.target.value)}
                              className="w-full tahoe-card-inner rounded-full px-3 py-1.5 text-white font-bold border border-white/15"
                            >
                              <optgroup label="Remorci active cu șofer">
                                {trailers.map((t) => (
                                  <option
                                    key={t.id}
                                    value={t.id}
                                    className="bg-slate-900 text-white"
                                  >
                                    {t.id} · {t.driver1.name}
                                  </option>
                                ))}
                              </optgroup>
                              <optgroup label={`Disponibile în flotă (${idleTrailers.length})`}>
                                {idleTrailers.map((v) => (
                                  <option
                                    key={v.plate}
                                    value={v.plate}
                                    className="bg-slate-900 text-white"
                                  >
                                    {v.plate} · {v.company}
                                  </option>
                                ))}
                              </optgroup>
                            </select>
                          </div>
                          <div>
                            <label
                              htmlFor={`${formUid}-day`}
                              className="block text-white/75 font-bold mb-1"
                            >
                              Ziua încărcării
                            </label>
                            <select
                              id={`${formUid}-day`}
                              name="dayIndex"
                              value={newDayIndex}
                              onChange={(e) => {
                                const nextDay = Number(e.target.value);
                                const nextMeta = modalWeekMeta.days[nextDay];
                                if (!nextMeta || !nextMeta.hasFutureSlots) return;
                                setNewDayIndex(nextDay);
                                if (nextMeta.isoDate) {
                                  setNewLoadingDate(
                                    `${nextMeta.isoDate.slice(8, 10)}.${nextMeta.isoDate.slice(5, 7)}.${nextMeta.isoDate.slice(0, 4)}`
                                  );
                                }
                                if (
                                  isPlanningSlotInPast(
                                    nextMeta.isoDate,
                                    newHourSlot,
                                    roClock.zdt
                                  )
                                ) {
                                  const nextSlot = findFirstFuturePlanningSlot({
                                    weekOffset: newWeekOffset,
                                    preferredDayIndex: nextDay,
                                    zdtNow: roClock.zdt,
                                  });
                                  setNewHourSlot(nextSlot.hourSlot);
                                }
                                setModalError(null);
                              }}
                              className="w-full tahoe-card-inner rounded-full px-3 py-1.5 text-white font-bold border border-white/15"
                            >
                              {modalWeekMeta.days.map((d) => (
                                <option
                                  key={d.isoDate}
                                  value={d.dayIndex}
                                  disabled={!d.hasFutureSlots}
                                  className="bg-slate-900 text-white"
                                >
                                  {d.label} ({d.date})
                                  {!d.hasFutureSlots
                                    ? ' · trecut'
                                    : d.isToday
                                      ? ' · AZI'
                                      : ''}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label
                              htmlFor={`${formUid}-hour`}
                              className="block text-white/75 font-bold mb-1"
                            >
                              Ordinea comenzii pe zi
                            </label>
                            <select
                              id={`${formUid}-hour`}
                              name="hourSlot"
                              value={newHourSlot}
                              onChange={(e) => {
                                setNewHourSlot(e.target.value);
                                setModalError(null);
                              }}
                              className="w-full tahoe-card-inner rounded-full px-3 py-1.5 text-white font-bold border border-white/15 tabular-nums"
                            >
                              {HOUR_SLOTS.map((slot) => {
                                const slotPast = isPlanningSlotInPast(
                                  modalDay.isoDate,
                                  slot,
                                  roClock.zdt
                                );
                                return (
                                  <option
                                    key={slot}
                                    value={slot}
                                    disabled={slotPast}
                                    className="bg-slate-900 text-white"
                                  >
                                    {formatPlanningOrderPosition(slot)}{' '}
                                    {slotPast ? '· zi trecută' : ''}
                                  </option>
                                );
                              })}
                            </select>
                          </div>
                        </div>

                        {selectedModalTrailer && (() => {
                          const z1Lbl = `${selectedModalTrailer.zone1Temp > 0 ? '+' : ''}${selectedModalTrailer.zone1Temp}°C`;
                          const z2Lbl = `${selectedModalTrailer.zone2Temp > 0 ? '+' : ''}${selectedModalTrailer.zone2Temp}°C`;
                          if (!hasAutoLdm) {
                            return (
                              <div
                                role="status"
                                data-testid="direct-allocation-compat-alert"
                                className="px-3 py-1.5 rounded-xl border border-white/15 bg-white/5 text-white/65 text-[11px] font-semibold flex items-start gap-2"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 opacity-70" aria-hidden="true" />
                                <span className="leading-snug">
                                  {selectedModalTrailer.id} · {selectedModalTrailer.freeLdm.toFixed(1)} LDM liberi · Z1 {z1Lbl} / Z2 {z2Lbl}
                                </span>
                              </div>
                            );
                          }
                          const hasTempInput = newTemp.trim() !== '';
                          const liveTemp = hasTempInput
                            ? safeParse(newTemp, selectedModalTrailer.zone1Temp)
                            : selectedModalTrailer.zone1Temp;
                          const liveWeight = Math.min(22.0, Math.max(0.2, safeParse(newWeight, 0.2)));
                          const livePallets = Math.max(1, Math.round(safeParse(newPallets, 1)));
                          const liveRev = Math.max(50, Math.round(safeParse(newRevenue, 500)));
                          const previewOrder: CargoOrder = {
                            id: 'NEW-DIRECT-CHECK',
                            client: newClient.trim() || 'Client Nou',
                            fromCity: newFromCity.trim() || 'Încărcare',
                            fromCountry: newFromCountry || 'RO',
                            toCity: newToCity.trim() || 'Descărcare',
                            toCountry: newToCountry || 'EU',
                            ldm: currentLdmNum,
                            weightTons: liveWeight,
                            pallets: livePallets,
                            tempReq: liveTemp,
                            tempZone: liveTemp < 0 ? 'Zona 1 (Față)' : 'Zona 2 (Spate)',
                            revenueEur: liveRev,
                            status: 'Planificat',
                            loadingWindow: `${modalDay.label} ${newHourSlot}`,
                            deliveryDeadline: '',
                            stackable: newStackable,
                            palletExchange: newPalletExchange,
                          };
                          const ev = evaluateAllocation(selectedModalTrailer, previewOrder);
                          const ldmExceeds = currentLdmNum > selectedModalTrailer.freeLdm + 0.05;
                          const z1Delta = Math.abs(selectedModalTrailer.zone1Temp - liveTemp);
                          const z2Delta = Math.abs(selectedModalTrailer.zone2Temp - liveTemp);
                          const tempConflict = hasTempInput && z1Delta > 2 && z2Delta > 2;
                          const hasHardConflict =
                            ldmExceeds || tempConflict || ev.verdict === 'blocked';
                          const hasTightNotice = !hasHardConflict && ev.verdict === 'tight';

                          return (
                            <div
                              role="status"
                              data-testid="direct-allocation-compat-alert"
                              className={`px-3 py-1.5 rounded-xl border text-[11px] font-semibold flex items-start gap-2 ${hasHardConflict
                                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                                  : hasTightNotice
                                    ? 'bg-amber-500/10 border-amber-400/30 text-amber-200'
                                    : 'bg-emerald-500/12 border-emerald-500/35 text-emerald-300'
                                }`}
                            >
                              {hasHardConflict || hasTightNotice ? (
                                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                              )}
                              <span className="leading-snug">
                                {hasHardConflict
                                  ? [
                                    ldmExceeds
                                      ? `Capacitate depășită pe ${selectedModalTrailer.id}: cerut ${currentLdmNum.toFixed(1)} LDM vs. ${selectedModalTrailer.freeLdm.toFixed(1)} LDM liberi.`
                                      : '',
                                    tempConflict
                                      ? `Conflict Bi-Temp (${liveTemp > 0 ? `+${liveTemp}` : liveTemp}°C față de Z1 ${selectedModalTrailer.zone1Temp}°C / Z2 ${selectedModalTrailer.zone2Temp > 0 ? `+${selectedModalTrailer.zone2Temp}` : selectedModalTrailer.zone2Temp}°C).`
                                      : '',
                                    !ldmExceeds && !tempConflict && ev.reasons[0]
                                      ? ev.reasons[0]
                                      : '',
                                  ]
                                    .filter(Boolean)
                                    .join(' ')
                                  : hasTightNotice
                                    ? `${ev.headline} (${selectedModalTrailer.freeLdm.toFixed(1)} LDM liberi pe ${selectedModalTrailer.id})`
                                    : `Compatibil cu ${selectedModalTrailer.id} (${selectedModalTrailer.freeLdm.toFixed(1)} LDM liberi · Z1 ${selectedModalTrailer.zone1Temp}°C / Z2 ${selectedModalTrailer.zone2Temp > 0 ? `+${selectedModalTrailer.zone2Temp}` : selectedModalTrailer.zone2Temp}°C)`}
                              </span>
                            </div>
                          );
                        })()}
                      </div>
                    )}
                  </fieldset>

                  </div>
                  <div className="lg:col-span-6 p-4 rounded-2xl tahoe-card-inner border border-white/15 space-y-3">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#64D2FF]">
                      2. Client, Tip &amp; Termene
                    </div>

                    <ClientDropdownSelect
                      label="Client (din Baza de Clienți)"
                      value={newClient}
                      onChange={(val) => {
                        setNewClient(val);
                        if (!val.trim()) setSelectedClientWorkLocs([]);
                      }}
                      onSelectClientRecord={(cli) => {
                        if (cli.paymentTermDays && cli.paymentTermDays > 0) {
                          setNewPaymentTermDays(String(cli.paymentTermDays));
                        }
                        const isRo =
                          cli.countryCode === 'RO' ||
                          /^RO/i.test(cli.vatCode || '');
                        setNewVatPct(isRo ? '21' : '0');
                        const locs: ClientWorkLocation[] = [
                          ...(cli.workLocations || []),
                          ...(cli.address && cli.address.trim()
                            ? [
                                {
                                  id: `${cli.id}-hq`,
                                  label: 'Sediu Social',
                                  address: cli.address.trim(),
                                  countryCode: cli.countryCode,
                                },
                              ]
                            : []),
                        ];
                        setSelectedClientWorkLocs(locs);
                      }}
                    />

                    {selectedClientWorkLocs.length > 0 && (
                      <div
                        data-testid="new-order-client-locations"
                        className="rounded-xl bg-white/[0.04] border border-white/10 p-2.5 space-y-1.5 text-[11px]"
                      >
                        <div className="font-bold text-[#64D2FF] text-[10.5px] uppercase tracking-wider">
                          Puncte de lucru / Sediu client ({selectedClientWorkLocs.length})
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {selectedClientWorkLocs.map((wl) => {
                            const inferredCity = wl.city || wl.address.split(',')[0]?.trim() || wl.label;
                            return (
                              <div
                                key={wl.id}
                                className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-white/[0.05] border border-white/12 max-w-full"
                              >
                                <span className="font-bold text-white truncate max-w-[160px]" title={wl.address}>
                                  {wl.label}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setNewFromCity(inferredCity);
                                    setNewPickupAddress(wl.address);
                                    if (wl.countryCode) setNewFromCountry(wl.countryCode);
                                  }}
                                  className="px-1.5 py-0.5 rounded-full bg-[#0A84FF]/15 text-[#64D2FF] font-extrabold text-[10px] hover:bg-[#0A84FF]/25 cursor-pointer"
                                  title={`Setează încărcare: ${wl.address}`}
                                >
                                  + Înc.
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setNewToCity(inferredCity);
                                    setNewDeliveryAddress(wl.address);
                                    if (wl.countryCode) setNewToCountry(wl.countryCode);
                                  }}
                                  className="px-1.5 py-0.5 rounded-full bg-[#30D158]/15 text-[#30D158] font-extrabold text-[10px] hover:bg-[#30D158]/25 cursor-pointer"
                                  title={`Setează descărcare: ${wl.address}`}
                                >
                                  + Desc.
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label
                          htmlFor={`${formUid}-order-kind`}
                          className="block text-[11px] text-white/75 font-semibold mb-1"
                        >
                          Tip Comandă
                        </label>
                        <select
                          id={`${formUid}-order-kind`}
                          data-testid="new-order-kind"
                          value={newOrderKind}
                          onChange={(e) => {
                            const k = e.target.value as OrderDirectionKind;
                            setNewOrderKind(k);
                            setNewVatPct(k === 'Național' ? '21' : '0');
                          }}
                          className="w-full tahoe-card-inner rounded-full px-3 py-1.5 text-[16px] sm:text-xs text-white font-bold border border-white/15"
                        >
                          <option value="Import" className="bg-neutral-900 text-white">Import</option>
                          <option value="Export" className="bg-neutral-900 text-white">Export</option>
                          <option value="Intracomunitar" className="bg-neutral-900 text-white">Intracomunitar</option>
                          <option value="Național" className="bg-neutral-900 text-white">Național (RO)</option>
                        </select>
                      </div>
                      <div>
                        <label
                          htmlFor={`${formUid}-load-type`}
                          className="block text-[11px] text-white/75 font-semibold mb-1"
                        >
                          Regim Încărcare
                        </label>
                        <select
                          id={`${formUid}-load-type`}
                          data-testid="new-order-load-type"
                          value={newLoadType}
                          onChange={(e) => setNewLoadType(e.target.value as OrderLoadType)}
                          className="w-full tahoe-card-inner rounded-full px-3 py-1.5 text-[16px] sm:text-xs text-white font-bold border border-white/15"
                        >
                          <option value="LTL" className="bg-neutral-900 text-white">LTL (Grupaj)</option>
                          <option value="FTL" className="bg-neutral-900 text-white">FTL (Complet)</option>
                        </select>
                      </div>
                      <div>
                        <label
                          htmlFor={`${formUid}-payment-days`}
                          className="block text-[11px] text-white/75 font-semibold mb-1"
                        >
                          Scadență (zile)
                        </label>
                        <input
                          id={`${formUid}-payment-days`}
                          data-testid="new-order-payment-days"
                          type="number"
                          min="1"
                          max="180"
                          value={newPaymentTermDays}
                          onChange={(e) => setNewPaymentTermDays(e.target.value)}
                          className="w-full tahoe-card-inner rounded-full px-3 py-1.5 text-[16px] sm:text-xs text-white font-bold border border-white/15"
                        />
                      </div>
                    </div>
                  </div>
              </div>

              {/* Section 3: Încărcare & Detalii Marfă (+ Adaugă Încărcare) */}
              <div className="p-4 rounded-2xl tahoe-card-inner border border-white/15">
                <StopCargoEditorList
                  kind="PICKUP"
                  useGoogleMapsAutocomplete
                  formUid={`${formUid}-pickup`}
                  primaryStop={{
                    city: newFromCity,
                    countryCode: newFromCountry,
                    address: newPickupAddress,
                    date: newLoadingDate,
                    stopRef: newLoadingRef,
                    palletType: newPalletType,
                    pallets: newPallets,
                    weightTons: newWeight,
                    ldm: newLdm,
                    colli: newColli,
                    tempReq: newTemp,
                    tempMin: newTempMin,
                    tempMax: newTempMax,
                    stackable: newStackable,
                    palletExchange: newPalletExchange,
                    ldmManualOverride: newLdmManualOverride,
                  }}
                  onSelectPrimaryPlace={(place) => {
                    setNewFromCountry(place.countryCode);
                    setNewPickupAddress((prev) =>
                      prev.trim() ? prev : place.fullAddress
                    );
                  }}
                  onChangePrimary={(patch) => {
                    if (patch.city !== undefined) setNewFromCity(patch.city);
                    if (patch.countryCode !== undefined) setNewFromCountry(patch.countryCode);
                    if (patch.address !== undefined) setNewPickupAddress(patch.address);
                    if (patch.date !== undefined) setNewLoadingDate(patch.date);
                    if (patch.stopRef !== undefined) setNewLoadingRef(patch.stopRef);
                    if (patch.palletType !== undefined) setNewPalletType(patch.palletType);
                    if (patch.pallets !== undefined) setNewPallets(patch.pallets);
                    if (patch.weightTons !== undefined) setNewWeight(patch.weightTons);
                    if (patch.ldm !== undefined) setNewLdm(patch.ldm);
                    if (patch.colli !== undefined) setNewColli(patch.colli);
                    if (patch.tempReq !== undefined) setNewTemp(patch.tempReq);
                    if (patch.tempMin !== undefined) setNewTempMin(patch.tempMin);
                    if (patch.tempMax !== undefined) setNewTempMax(patch.tempMax);
                    if (patch.stackable !== undefined) setNewStackable(patch.stackable);
                    if (patch.palletExchange !== undefined) setNewPalletExchange(patch.palletExchange);
                    if (patch.ldmManualOverride !== undefined) setNewLdmManualOverride(patch.ldmManualOverride);
                  }}
                  extraStops={newExtraPickups}
                  onChangeExtraStops={setNewExtraPickups}
                />
              </div>

              {/* Section 4: Descărcare & Repartizare Marfă (+ Adaugă Descărcare) */}
              <div className="p-4 rounded-2xl tahoe-card-inner border border-white/15">
                <StopCargoEditorList
                  kind="DELIVERY"
                  useGoogleMapsAutocomplete
                  formUid={`${formUid}-delivery`}
                  primaryStop={{
                    city: newToCity,
                    countryCode: newToCountry,
                    address: newDeliveryAddress,
                    date: newDeliveryDate,
                    stopRef: newDeliveryRef,
                    palletType: newPrimaryDeliveryCargo.palletType || newPalletType,
                    pallets:
                      newPrimaryDeliveryCargo.pallets !== undefined
                        ? String(newPrimaryDeliveryCargo.pallets)
                        : '',
                    weightTons:
                      newPrimaryDeliveryCargo.weightTons !== undefined
                        ? String(newPrimaryDeliveryCargo.weightTons)
                        : '',
                    ldm:
                      newPrimaryDeliveryCargo.ldm !== undefined
                        ? String(newPrimaryDeliveryCargo.ldm)
                        : '',
                    colli:
                      newPrimaryDeliveryCargo.colli !== undefined
                        ? String(newPrimaryDeliveryCargo.colli)
                        : '',
                    tempReq:
                      newPrimaryDeliveryCargo.tempReq !== undefined
                        ? String(newPrimaryDeliveryCargo.tempReq)
                        : '',
                    stackable: Boolean(newPrimaryDeliveryCargo.stackable),
                    palletExchange: Boolean(newPrimaryDeliveryCargo.palletExchange),
                  }}
                  onSelectPrimaryPlace={(place) => {
                    setNewToCountry(place.countryCode);
                    setNewDeliveryAddress((prev) =>
                      prev.trim() ? prev : place.fullAddress
                    );
                  }}
                  onChangePrimary={(patch) => {
                    if (patch.city !== undefined) setNewToCity(patch.city);
                    if (patch.countryCode !== undefined) setNewToCountry(patch.countryCode);
                    if (patch.address !== undefined) setNewDeliveryAddress(patch.address);
                    if (patch.date !== undefined) setNewDeliveryDate(patch.date);
                    if (patch.stopRef !== undefined) setNewDeliveryRef(patch.stopRef);
                    if (
                      patch.palletType !== undefined ||
                      patch.pallets !== undefined ||
                      patch.weightTons !== undefined ||
                      patch.ldm !== undefined ||
                      patch.colli !== undefined ||
                      patch.tempReq !== undefined ||
                      patch.stackable !== undefined ||
                      patch.palletExchange !== undefined
                    ) {
                      setNewPrimaryDeliveryCargo((prev) => ({
                        ...prev,
                        ...(patch.palletType !== undefined ? { palletType: patch.palletType } : {}),
                        ...(patch.pallets !== undefined ? { pallets: patch.pallets } : {}),
                        ...(patch.weightTons !== undefined ? { weightTons: patch.weightTons } : {}),
                        ...(patch.ldm !== undefined ? { ldm: patch.ldm } : {}),
                        ...(patch.colli !== undefined ? { colli: patch.colli } : {}),
                        ...(patch.tempReq !== undefined ? { tempReq: patch.tempReq } : {}),
                        ...(patch.stackable !== undefined ? { stackable: patch.stackable } : {}),
                        ...(patch.palletExchange !== undefined
                          ? { palletExchange: patch.palletExchange }
                          : {}),
                      }));
                    }
                  }}
                  extraStops={newExtraDeliveries}
                  onChangeExtraStops={setNewExtraDeliveries}
                  totalLoadedStats={{
                    pallets: newPickupSum.totalPallets,
                    weightTons: newPickupSum.totalWeightTons,
                    ldm: newPickupSum.totalLdm,
                  }}
                />
              </div>

              {/* Section 5 & 6: Referințe + Financiar & Distanță */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                <div className="lg:col-span-6 p-4 rounded-2xl tahoe-card-inner border border-white/15 space-y-3">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#64D2FF]">
                    5. Referințe Transport, Subcontractor &amp; Observații
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label
                        htmlFor={`${formUid}-client-ref`}
                        className="block text-[11px] text-white/75 font-semibold mb-1"
                      >
                        Ref. Comandă client
                      </label>
                      <input
                        id={`${formUid}-client-ref`}
                        name="clientRef"
                        type="text"
                        value={newClientRef}
                        onChange={(e) => setNewClientRef(e.target.value)}
                        placeholder=""
                        className="w-full tahoe-card-inner rounded-full px-3 py-1.5 text-[16px] sm:text-xs text-white font-medium border border-white/15"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`${formUid}-crossing`}
                        className="block text-[11px] text-white/75 font-semibold mb-1"
                      >
                        Crossing / Vamă / Feribot
                      </label>
                      <input
                        id={`${formUid}-crossing`}
                        name="crossingInfo"
                        type="text"
                        value={newCrossingInfo}
                        onChange={(e) => setNewCrossingInfo(e.target.value)}
                        placeholder=""
                        className="w-full tahoe-card-inner rounded-full px-3 py-1.5 text-[16px] sm:text-xs text-white font-medium border border-white/15"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`${formUid}-subcontractor`}
                        className="block text-[11px] text-white/75 font-semibold mb-1"
                      >
                        Subcontractor / Partener
                      </label>
                      <input
                        id={`${formUid}-subcontractor`}
                        name="subcontractorInfo"
                        type="text"
                        value={newSubcontractorInfo}
                        onChange={(e) => setNewSubcontractorInfo(e.target.value)}
                        placeholder=""
                        className="w-full tahoe-card-inner rounded-full px-3 py-1.5 text-[16px] sm:text-xs text-white font-medium border border-white/15"
                      />
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor={`${formUid}-order-notes`}
                      className="block text-[11px] text-white/75 font-semibold mb-1"
                    >
                      Observații / Clauze comandă
                    </label>
                    <input
                      id={`${formUid}-order-notes`}
                      data-testid="new-order-notes"
                      type="text"
                      value={newOrderNotes}
                      onChange={(e) => setNewOrderNotes(e.target.value)}
                      placeholder=""
                      className="w-full tahoe-card-inner rounded-full px-3 py-1.5 text-[16px] sm:text-xs text-white font-medium border border-white/15"
                    />
                  </div>
                </div>

                <div className="lg:col-span-6 space-y-4">
                  <div className="p-4 rounded-2xl tahoe-card-inner border border-white/15 space-y-3">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#64D2FF]">
                      6. Tarif, Distanță &amp; Estimare Cost
                    </div>

                    {/* Tarif, €/km, KM Rută/Dislocare & TVA */}
                    {(() => {
                      const effectiveRouteKm =
                        newRouteKm.trim() !== ''
                          ? Math.max(0, Math.round(safeParse(newRouteKm, 0)))
                          : autoRoadKmNumeric;
                      const dislocKmVal = Math.max(0, Math.round(safeParse(newDislocationKm, 0)));
                      const totalCalcKm = effectiveRouteKm + dislocKmVal;
                      const revNet = Math.max(0, safeParse(newRevenue, 0));
                      const vatNum = Math.max(0, safeParse(newVatPct, 0));
                      const totalGross = +(revNet * (1 + vatNum / 100)).toFixed(2);
                      const effPerKm =
                        totalCalcKm > 0 && revNet > 0
                          ? (revNet / totalCalcKm).toFixed(2)
                          : null;

                      const recalcFromPerKm = (
                        rateStr: string,
                        routeKmStr: string,
                        dislocStr: string
                      ) => {
                        const r = safeParse(rateStr, 0);
                        const kmBase =
                          routeKmStr.trim() !== ''
                            ? Math.max(0, safeParse(routeKmStr, 0))
                            : autoRoadKmNumeric;
                        const d = Math.max(0, safeParse(dislocStr, 0));
                        const kmSum = kmBase + d;
                        if (r > 0 && kmSum > 0) {
                          setNewRevenue(String(Math.max(50, Math.round(r * kmSum))));
                        }
                      };

                      return (
                        <div className="space-y-2.5 pt-1 border-t border-white/10">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-white/80">
                              Tarif &amp; Distanță ({newCurrency})
                            </span>
                            <div
                              role="tablist"
                              aria-label="Mod calcul tarif"
                              className="rounded-full p-0.5 flex items-center gap-0.5 text-[10.5px]"
                            >
                              {(
                                [
                                  { id: 'FIXED', label: 'Preț fix' },
                                  { id: 'PER_KM', label: '€/km' },
                                ] as const
                              ).map((m) => (
                                <button
                                  key={m.id}
                                  type="button"
                                  role="tab"
                                  aria-selected={newTariffMode === m.id}
                                  data-testid={`new-order-tariff-mode-${m.id.toLowerCase()}`}
                                  onClick={() => {
                                    setNewTariffMode(m.id);
                                    if (m.id === 'PER_KM') {
                                      if (!newRatePerKm && effPerKm) {
                                        setNewRatePerKm(effPerKm);
                                      } else if (newRatePerKm) {
                                        recalcFromPerKm(newRatePerKm, newRouteKm, newDislocationKm);
                                      }
                                    }
                                  }}
                                  className={`px-2.5 py-0.5 rounded-full font-bold cursor-pointer transition ${
                                    newTariffMode === m.id
                                      ? 'text-white'
                                      : 'text-white/75 hover:text-white'
                                  }`}
                                >
                                  {m.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2.5">
                            <div>
                              <label
                                htmlFor={`${formUid}-route-km`}
                                className="block text-[10.5px] text-white/75 font-semibold mb-1"
                              >
                                KM Rută
                              </label>
                              <input
                                id={`${formUid}-route-km`}
                                data-testid="new-order-route-km"
                                type="number"
                                min="0"
                                max="10000"
                                placeholder={autoRoadKmNumeric > 0 ? String(autoRoadKmNumeric) : ''}
                                value={newRouteKm}
                                onChange={(e) => {
                                  const v = e.target.value;
                                  setNewRouteKm(v);
                                  if (newTariffMode === 'PER_KM') {
                                    recalcFromPerKm(newRatePerKm, v, newDislocationKm);
                                  }
                                }}
                                className="w-full tahoe-card-inner rounded-full px-3 py-1.5 text-white tabular-nums font-bold border border-white/15"
                              />
                            </div>
                            <div>
                              <label
                                htmlFor={`${formUid}-disloc-km`}
                                className="block text-[10.5px] text-white/75 font-semibold mb-1"
                              >
                                KM Dislocare
                              </label>
                              <input
                                id={`${formUid}-disloc-km`}
                                data-testid="new-order-disloc-km"
                                type="number"
                                min="0"
                                max="3000"
                                placeholder=""
                                value={newDislocationKm}
                                onChange={(e) => {
                                  const v = e.target.value;
                                  setNewDislocationKm(v);
                                  if (newTariffMode === 'PER_KM') {
                                    recalcFromPerKm(newRatePerKm, newRouteKm, v);
                                  }
                                }}
                                className="w-full tahoe-card-inner rounded-full px-3 py-1.5 text-white tabular-nums font-bold border border-white/15"
                              />
                            </div>
                            <div>
                              <label
                                htmlFor={`${formUid}-currency`}
                                className="block text-[10.5px] text-white/75 font-semibold mb-1"
                              >
                                Valută
                              </label>
                              <select
                                id={`${formUid}-currency`}
                                value={newCurrency}
                                onChange={(e) => setNewCurrency(e.target.value as 'EUR' | 'RON')}
                                className="w-full tahoe-card-inner rounded-full px-3 py-1.5 text-white font-bold border border-white/15"
                              >
                                <option value="EUR" className="bg-neutral-900 text-white">EUR (€)</option>
                                <option value="RON" className="bg-neutral-900 text-white">RON</option>
                              </select>
                            </div>
                            <div>
                              <label
                                htmlFor={`${formUid}-vat-pct`}
                                className="block text-[10.5px] text-white/75 font-semibold mb-1"
                              >
                                TVA %
                              </label>
                              <select
                                id={`${formUid}-vat-pct`}
                                data-testid="new-order-vat-pct"
                                value={newVatPct}
                                onChange={(e) => setNewVatPct(e.target.value)}
                                className="w-full tahoe-card-inner rounded-full px-3 py-1.5 text-white font-bold border border-white/15"
                              >
                                <option value="0" className="bg-neutral-900 text-white">0% UE (AE)</option>
                                <option value="21" className="bg-neutral-900 text-white">21% RO</option>
                              </select>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {newTariffMode === 'PER_KM' && (
                              <div>
                                <label
                                  htmlFor={`${formUid}-rate-per-km`}
                                  className="block text-white/80 font-bold mb-1"
                                >
                                  Tarif pe KM ({newCurrency}/km)
                                </label>
                                <input
                                  id={`${formUid}-rate-per-km`}
                                  data-testid="new-order-rate-per-km"
                                  type="number"
                                  step="0.01"
                                  min="0.1"
                                  max="20"
                                  placeholder=""
                                  value={newRatePerKm}
                                  onChange={(e) => {
                                    const v = e.target.value;
                                    setNewRatePerKm(v);
                                    recalcFromPerKm(v, newRouteKm, newDislocationKm);
                                  }}
                                  className="w-full tahoe-card-inner border border-[#0A84FF]/45 rounded-full px-3.5 py-2 text-[#64D2FF] tabular-nums font-bold"
                                />
                              </div>
                            )}
                            <div className={newTariffMode === 'FIXED' ? 'sm:col-span-2' : ''}>
                              <label
                                htmlFor={`${formUid}-revenue`}
                                className="block text-white/80 font-bold mb-1"
                              >
                                Tarif Net Agreat ({newCurrency})
                              </label>
                              <input
                                id={`${formUid}-revenue`}
                                name="revenueEur"
                                type="number"
                                min="50"
                                required
                                placeholder=""
                                value={newRevenue}
                                onChange={(e) => setNewRevenue(e.target.value)}
                                className="w-full tahoe-card-inner border border-emerald-500/50 rounded-full px-3.5 py-2 text-emerald-400 tabular-nums font-bold"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2.5">
                            <div>
                              <label
                                htmlFor={`${formUid}-est-cost`}
                                className="block text-[10.5px] text-white/75 font-semibold mb-1"
                              >
                                Cost Estimat ({newCurrency})
                              </label>
                              <input
                                id={`${formUid}-est-cost`}
                                data-testid="new-order-estimated-cost"
                                type="number"
                                min="0"
                                max="25000"
                                placeholder={autoEstimatedDirectCostEur > 0 ? String(autoEstimatedDirectCostEur) : ''}
                                value={newEstimatedCostEur}
                                onChange={(e) => setNewEstimatedCostEur(e.target.value)}
                                className="w-full tahoe-card-inner rounded-full px-3 py-1.5 text-white tabular-nums font-bold border border-white/15"
                              />
                            </div>
                            <div>
                              <label
                                htmlFor={`${formUid}-deviation-hrs`}
                                className="block text-[10.5px] text-white/75 font-semibold mb-1"
                              >
                                Abatere Orară (+/- h)
                              </label>
                              <input
                                id={`${formUid}-deviation-hrs`}
                                data-testid="new-order-deviation-hours"
                                type="number"
                                min="-72"
                                max="72"
                                placeholder=""
                                value={newDeviationHours}
                                onChange={(e) => setNewDeviationHours(e.target.value)}
                                className="w-full tahoe-card-inner rounded-full px-3 py-1.5 text-white tabular-nums font-bold border border-white/15"
                              />
                            </div>
                          </div>

                          {(effPerKm || revNet > 0) && (
                            <div
                              data-testid="new-order-tariff-summary"
                              className="px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/10 text-[11px] flex flex-wrap items-center justify-between gap-2 tabular-nums"
                            >
                              <span className="font-bold text-[#64D2FF]">
                                {effPerKm
                                  ? `${effPerKm} ${newCurrency}/km (${totalCalcKm} km)`
                                  : 'Introdu km rută'}
                              </span>
                              <span className="font-semibold text-white/75">
                                {vatNum > 0
                                  ? `Cu TVA ${vatNum}%: ${totalGross.toLocaleString('ro-RO')} ${newCurrency}`
                                  : `Taxare inversă 0% TVA · Scad. ${newPaymentTermDays || 30}z`}
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>

                  {/* Automatic Live Road Distance, Driving Time & Cost Estimation Card */}
                  <div className="p-3.5 rounded-2xl tahoe-card-inner border border-[#0A84FF]/35 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#64D2FF] flex items-center gap-1">
                        <Calculator className="w-3.5 h-3.5" />
                        CALCUL AUTOMAT DISTANȚĂ &amp; COST (OSRM / CE 561)
                      </span>
                      {hasAutoRouteCities && hasAutoLdm && (
                        <button
                          type="button"
                          onClick={() => setNewRevenue(String(autoRecommendedTariffEur))}
                          className="px-2.5 py-0.5 rounded-full bg-[#0A84FF]/15 hover:bg-[#0A84FF]/25 border border-[#0A84FF]/35 text-[#64D2FF] text-[10px] font-extrabold cursor-pointer transition"
                        >
                          Aplică tarif
                        </button>
                      )}
                    </div>
                    {hasAutoRouteCities ? (
                      <div className="grid grid-cols-3 gap-2 text-[11px] tabular-nums">
                        <div>
                          <div className="text-white/55 text-[10px]">Distanță Șosea</div>
                          <div className="font-extrabold text-white">
                            {autoRouteDistanceLabel}
                          </div>
                        </div>
                        <div>
                          <div className="text-white/55 text-[10px]">Timp 40T (CE 561)</div>
                          <div className="font-extrabold text-[#64D2FF]">
                            ~{autoDriveHours}h
                          </div>
                        </div>
                        <div>
                          <div className="text-white/55 text-[10px]">Cost / Recom.</div>
                          <div className="font-extrabold text-[#30D158]">
                            {hasAutoLdm
                              ? `${autoEstimatedDirectCostEur} → ${autoRecommendedTariffEur} €`
                              : 'Introdu LDM'}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="text-[11px] text-white/55 font-medium">
                        Introdu orașul de încărcare și descărcare pentru distanță, timpi CE 561 și tarif recomandat.
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-white/15 flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowNewOrderModal(false)}
                  className="px-4 py-2.5 rounded-full tahoe-btn-secondary text-white font-semibold cursor-pointer"
                >
                  Anulează
                </button>
                <button
                  type="submit"
                  data-testid="new-order-submit-btn"
                  className="px-5 py-2.5 rounded-full tahoe-btn-primary text-white font-extrabold shadow-md cursor-pointer"
                >
                  {newAllocationMode === 'DIRECT'
                    ? 'Salvează cursa'
                    : newAllocationMode === 'WAREHOUSE'
                      ? 'Mută în depozit'
                      : 'Salvează în așteptare'}
                </button>
              </div>
            </form>
          </div>
        );
      })()}

      {/* Unified Order Details Modal (100% identical to Planificare -> Trip -> Cursă, supports both Active Loads & Pending Orders) */}
      {(viewingOrder || viewingPendingOrder) && (() => {
        if (viewingPendingOrder) {
          const pOrd = viewingPendingOrder;
          const resolvedPendingWf = resolveOrderWorkflowStatus(pOrd, invoicedTripRefs);
          const pendingUnifiedModel: UnifiedOrderModalModel = {
            id: pOrd.id,
            clientName: pOrd.client,
            fromCity: pOrd.fromCity,
            toCity: pOrd.toCity,
            routeLabel: `${pOrd.fromCity} (${formatCountryBadge(pOrd.fromCountry)}) → ${pOrd.toCity} (${formatCountryBadge(pOrd.toCountry)})`,
            loadingDate: resolveOrderDateDisplay(pOrd.loadingDate, pOrd.loadingWindow),
            loadingWindow: pOrd.loadingWindow,
            deliveryDeadline: pOrd.deliveryDeadline || '',
            pickupAddress: pOrd.pickupAddress || '',
            deliveryAddress: pOrd.deliveryAddress || '',
            loadingRef: pOrd.loadingRef || '',
            deliveryRef: pOrd.deliveryRef || '',
            clientRef: pOrd.clientRef || '',
            crossingInfo: pOrd.crossingInfo || '',
            subcontractorInfo: pOrd.subcontractorInfo || '',
            orderNotes: pOrd.orderNotes || '',
            palletType: pOrd.palletType || 'Europallet',
            pallets: pOrd.pallets,
            weightTons: pOrd.weightTons,
            ldm: pOrd.ldm,
            colli: pOrd.colli,
            tempReq: pOrd.tempReq,
            tempMin: pOrd.tempMin,
            tempMax: pOrd.tempMax,
            stackable: Boolean(pOrd.stackable),
            palletExchange: Boolean(pOrd.palletExchange),
            extraPickups: pOrd.extraPickups || [],
            extraDeliveries: pOrd.extraDeliveries || [],
            primaryDeliveryCargo: pOrd.primaryDeliveryCargo,
            trailerId: pOrd.warehouseTrailerId || '',
            driverName:
              pOrd.status === 'În depozit'
                ? pOrd.warehouseLocation || 'Depozit'
                : 'În așteptare (Nealocată)',
            revenueEur: pOrd.revenueEur,
            estimatedCostEur: pOrd.estimatedCostEur,
            deviationHours: pOrd.deviationHours,
            currency: pOrd.currency,
            routeKm: pOrd.routeKm,
            dislocationKm: pOrd.dislocationKm,
            orderKind: pOrd.orderKind,
            loadType: pOrd.loadType,
            vatPct: pOrd.vatPct,
            paymentTermDays: pOrd.paymentTermDays,
            dispatcherName: pOrd.dispatcherName,
            workflowStatus: resolvedPendingWf,
          };
          const applyPendingPatch = (patch: UnifiedOrderPatch) => {
            const updatedPending: CargoOrder = {
              ...pOrd,
              ...patch,
              ...(patch.workflowStatus ? { workflowStatus: patch.workflowStatus } : {}),
            };
            setViewingPendingOrder(updatedPending);
            onUpdatePendingOrder?.(updatedPending);
          };
          return (
            <UnifiedOrderDetailModal
              open={true}
              order={pendingUnifiedModel}
              onClose={() => setViewingPendingOrder(null)}
              onPatchOrder={applyPendingPatch}
              trailers={trailers}
              tripDocs={tripDocs}
              authToken={authToken}
              tenantId={tenantId}
              onUploadTripDoc={onUploadTripDoc}
              onDeleteTripDoc={onDeleteTripDoc}
              onMoveOrder={() => {
                const ord = viewingPendingOrder;
                setViewingPendingOrder(null);
                openAllocationWizardForOrder(ord, false);
              }}
              onMoveToWarehouse={
                pOrd.status !== 'În depozit' && onMoveOrderToWarehouse
                  ? () => {
                      const ord = viewingPendingOrder;
                      setViewingPendingOrder(null);
                      onMoveOrderToWarehouse(ord.id, {
                        warehouseLocation: 'Depozit Oradea (Blue Trans)',
                      });
                      setStatusFilter('WAREHOUSE');
                      setToast(
                        `Comanda ${ord.id} (${ord.client}) a fost mutată în „Marfă în depozit”.`
                      );
                    }
                  : undefined
              }
              onNotify={(msg) => setToast(msg)}
            />
          );
        }
        if (!viewingOrder) return null;
        const linkedCard = findLinkedPlanningCard(viewingOrder.id);
        const seedFallback = INITIAL_ACTIVE_LOADS.find((s) => s.id === viewingOrder.id);
        const trObj = trailers.find((t) => t.id === viewingOrder.trailerId) || trailers[0];
        const trPlate = linkedCard?.tractorPlate || (trObj ? trObj.tractorId.split(' (')[0] : '');
        const [fromPart, toPart] = viewingOrder.route.split('→').map((s) =>
          s.replace(/\s*\([A-Z]{2,3}\)\s*$/i, '').trim()
        );
        const tempNum = parseFloat(String(viewingOrder.temp || '').replace(',', '.'));
        const [cardFrom, cardTo] = (linkedCard?.routeLabel || '')
          .split('→')
          .map((s) => s.replace(/\s*\([A-Z]{2,3}\)\s*$/i, '').trim());
        const descPalMatch = String(viewingOrder.cargoDesc || '').match(/(\d+)\s*(?:pal|cc)/i);
        const inferredPallets =
          viewingOrder.pallets ??
          linkedCard?.pallets ??
          (descPalMatch ? Math.max(1, parseInt(descPalMatch[1], 10)) : undefined);
        const resolvedWf = resolveOrderWorkflowStatus(
          {
            ...viewingOrder,
            workflowStatus: viewingOrder.workflowStatus ?? linkedCard?.workflowStatus,
            completed: viewingOrder.status === 'Finalizată' || linkedCard?.completed,
            tripNumber: linkedCard?.tripNumber,
          },
          invoicedTripRefs
        );
        const unifiedModel: UnifiedOrderModalModel = {
          id: viewingOrder.id,
          tripNumber: linkedCard?.tripNumber,
          clientName: viewingOrder.client,
          fromCity: cardFrom || fromPart || 'Oradea',
          toCity: cardTo || toPart || 'Rotterdam',
          routeLabel: viewingOrder.route,
          loadingDate: resolveOrderDateDisplay(
            viewingOrder.loadingDate || linkedCard?.loadingDate || seedFallback?.loadingDate,
            viewingOrder.loadingWindow || linkedCard?.loadingWindow,
            linkedCard?.isoDate
          ),
          loadingWindow: viewingOrder.loadingWindow || linkedCard?.loadingWindow,
          deliveryDeadline:
            viewingOrder.deliveryDeadline ||
            linkedCard?.deliveryDeadline ||
            seedFallback?.deliveryDeadline ||
            '',
          pickupAddress: viewingOrder.pickupAddress || linkedCard?.pickupAddress || '',
          deliveryAddress: viewingOrder.deliveryAddress || linkedCard?.deliveryAddress || '',
          loadingRef: viewingOrder.loadingRef || linkedCard?.loadingRef || '',
          deliveryRef: viewingOrder.deliveryRef || linkedCard?.deliveryRef || '',
          clientRef: viewingOrder.clientRef || linkedCard?.clientRef || '',
          crossingInfo: viewingOrder.crossingInfo || linkedCard?.crossingInfo || '',
          subcontractorInfo: viewingOrder.subcontractorInfo || linkedCard?.subcontractorInfo || '',
          orderNotes: viewingOrder.orderNotes || linkedCard?.orderNotes || '',
          palletType: viewingOrder.palletType || linkedCard?.palletType || 'Europallet',
          pallets: inferredPallets,
          weightTons: viewingOrder.weightTons,
          ldm: viewingOrder.ldm,
          colli: viewingOrder.colli ?? linkedCard?.colli,
          tempReq: Number.isFinite(tempNum) ? tempNum : linkedCard?.tempCelsius ?? 4,
          tempMin: viewingOrder.tempMin ?? linkedCard?.tempMin,
          tempMax: viewingOrder.tempMax ?? linkedCard?.tempMax,
          stackable: Boolean(viewingOrder.stackable ?? linkedCard?.stackable),
          palletExchange: Boolean(viewingOrder.palletExchange ?? linkedCard?.palletExchange),
          extraPickups: viewingOrder.extraPickups || linkedCard?.extraPickups || [],
          extraDeliveries: viewingOrder.extraDeliveries || linkedCard?.extraDeliveries || [],
          primaryDeliveryCargo:
            viewingOrder.primaryDeliveryCargo || linkedCard?.primaryDeliveryCargo,
          trailerId: viewingOrder.trailerId,
          tractorPlate: trPlate,
          driverName: trObj?.driver1.name || '—',
          coDriverName: trObj?.driver2?.name,
          trailerTypeLabel: trObj?.trailerType,
          revenueEur: viewingOrder.revenueEur,
          estimatedCostEur: viewingOrder.estimatedCostEur ?? linkedCard?.estimatedCostEur,
          deviationHours: viewingOrder.deviationHours ?? linkedCard?.deviationHours,
          currency: viewingOrder.currency,
          routeKm: viewingOrder.routeKm ?? linkedCard?.routeKm,
          dislocationKm: viewingOrder.dislocationKm ?? linkedCard?.dislocationKm,
          orderKind: viewingOrder.orderKind,
          loadType: viewingOrder.loadType,
          vatPct: viewingOrder.vatPct,
          paymentTermDays: viewingOrder.paymentTermDays,
          dispatcherName: viewingOrder.dispatcherName,
          cmrStatus: viewingOrder.cmrStatus,
          workflowStatus: resolvedWf,
          completed: viewingOrder.status === 'Finalizată' || linkedCard?.completed,
          linkedLoadId: viewingOrder.id,
        };

        const applyUnifiedPatch = (patch: UnifiedOrderPatch) => {
          const nextWorkflow = patch.workflowStatus ?? resolvedWf;
          const nextFrom = patch.fromCity !== undefined ? patch.fromCity : unifiedModel.fromCity;
          const nextTo = patch.toCity !== undefined ? patch.toCity : unifiedModel.toCity;
          const nextRoute =
            patch.fromCity !== undefined || patch.toCity !== undefined
              ? `${nextFrom} → ${nextTo}`
              : viewingOrder.route;
          const nextTempReq = patch.tempReq !== undefined ? patch.tempReq : unifiedModel.tempReq;
          const nextPallets = patch.pallets !== undefined ? patch.pallets : viewingOrder.pallets;
          const nextPalletType =
            patch.palletType !== undefined ? patch.palletType : viewingOrder.palletType;
          const nextStackable =
            patch.stackable !== undefined ? patch.stackable : viewingOrder.stackable;
          const nextExchange =
            patch.palletExchange !== undefined
              ? patch.palletExchange
              : viewingOrder.palletExchange;
          const nextStatus: ActiveLoadItem['status'] =
            patch.workflowStatus !== undefined
              ? patch.workflowStatus === 'FINALIZAT' || patch.workflowStatus === 'FACTURAT'
                ? 'Finalizată'
                : patch.workflowStatus === 'DESCARCAT'
                  ? 'Descărcare'
                  : viewingOrder.status === 'Finalizată'
                    ? 'Planificată'
                    : viewingOrder.status
              : viewingOrder.status;

          const updatedLoad: ActiveLoadItem = {
            ...viewingOrder,
            ...patch,
            route: nextRoute,
            status: nextStatus,
            workflowStatus: nextWorkflow,
            ...(patch.tempReq !== undefined
              ? {
                  temp: `${nextTempReq > 0 ? `+${nextTempReq}` : nextTempReq}°C (${nextTempReq < 0 ? 'Z1' : 'Z2'})`,
                }
              : {}),
            cargoDesc: `${nextPallets || 10} ${nextPalletType || 'pal'}${nextStackable ? ' · suprapozabil' : ''}${nextExchange ? ' · schimb pal.' : ''}`,
          };
          setViewingOrder(updatedLoad);
          setActiveLoads((prev) => prev.map((l) => (l.id === updatedLoad.id ? updatedLoad : l)));
          onUpdateActiveLoadSync?.(updatedLoad);
        };

        return (
          <UnifiedOrderDetailModal
            open={true}
            order={unifiedModel}
            onClose={() => setViewingOrder(null)}
            onPatchOrder={applyUnifiedPatch}
            trailers={trailers}
            tripDocs={tripDocs}
            authToken={authToken}
            tenantId={tenantId}
            onUploadTripDoc={onUploadTripDoc}
            onDeleteTripDoc={onDeleteTripDoc}
            onOpenPrintable={(kind) => {
              const ord = viewingOrder;
              setViewingOrder(null);
              openPrintableForLoad(ord, kind);
            }}
            onMoveToWarehouse={
              onMoveOrderToWarehouse
                ? () => {
                    const ord = viewingOrder;
                    setViewingOrder(null);
                    onMoveOrderToWarehouse(ord.id, {
                      warehouseLocation: 'Depozit Oradea (Blue Trans)',
                    });
                    setStatusFilter('WAREHOUSE');
                    setToast(
                      `Partida ${ord.id} (${ord.client}) a fost mutată în „Marfă în depozit”.`
                    );
                  }
                : undefined
            }
            onNotify={(msg) => setToast(msg)}
          />
        );
      })()}

      {/* Printable CMR & Fiscal Invoice Modal */}
      <CmrAndInvoiceModal
        docData={printableDoc}
        onClose={() => setPrintableDoc(null)}
      />

      {showBulkEditOrders && (
        <div
          onClick={() => setShowBulkEditOrders(false)}
          className="modal-backdrop-lock fixed inset-0 z-[2100] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="bulk-edit-orders-title"
            onSubmit={handleApplyBulkEditOrders}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-[26px] tahoe-glass border border-white/15 p-5 sm:p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="bulk-edit-orders-title" className="text-base font-extrabold text-white">
                  Editare în masă — Comenzi &amp; curse ({ordersSelection.selectedCount} selectate)
                </h3>
                <p className="text-xs text-white/60 mt-0.5">
                  Modificările se aplică imediat tuturor curselor bifate.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBulkEditOrders(false)}
                aria-label="Închide"
                className="w-8 h-8 rounded-full tahoe-btn-secondary flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-white/65 mb-1">
                  Status Cursă
                </label>
                <select
                  aria-label="Status cursă în masă"
                  value={bulkOrderStatus}
                  onChange={(e) =>
                    setBulkOrderStatus(
                      e.target.value as 'KEEP' | ActiveLoadItem['status']
                    )
                  }
                  className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white font-semibold border border-white/15"
                >
                  <option value="KEEP">Fără modificare</option>
                  <option value="Planificată">Planificată</option>
                  <option value="În tranzit">În tranzit</option>
                  <option value="Descărcare">Descărcare</option>
                  <option value="Finalizată">Finalizată</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-white/65 mb-1">
                  Status CMR
                </label>
                <select
                  aria-label="Status CMR în masă"
                  value={bulkOrderCmrStatus}
                  onChange={(e) =>
                    setBulkOrderCmrStatus(
                      e.target.value as 'KEEP' | ActiveLoadItem['cmrStatus']
                    )
                  }
                  className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white font-semibold border border-white/15"
                >
                  <option value="KEEP">Fără modificare</option>
                  <option value="În așteptare aviz">În așteptare aviz</option>
                  <option value="CMR Activ">CMR Activ</option>
                  <option value="CMR Semnat Digital">CMR Semnat Digital</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-white/65 mb-1">
                  Remorcă alocată
                </label>
                <select
                  aria-label="Remorcă alocată în masă"
                  value={bulkOrderTrailerId}
                  onChange={(e) => setBulkOrderTrailerId(e.target.value)}
                  className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white font-semibold border border-white/15"
                >
                  <option value="">Fără modificare</option>
                  {trailers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.id} ({t.tractorId.split(' (')[0]})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-white/65 mb-1">
                  Regim Temperatură
                </label>
                <input
                  type="text"
                  value={bulkOrderTemp}
                  onChange={(e) => setBulkOrderTemp(e.target.value)}
                  placeholder=""
                  className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white font-semibold border border-white/15"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowBulkEditOrders(false)}
                className="px-4 py-2 rounded-full tahoe-btn-secondary text-xs font-bold text-white cursor-pointer"
              >
                Anulează
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-full bg-[#0A84FF] hover:bg-[#0071E3] text-white text-xs font-extrabold cursor-pointer"
              >
                Aplică la {ordersSelection.selectedCount} curse
              </button>
            </div>
          </form>
        </div>
      )}

      <BulkDeleteConfirmModal
        open={showBulkDeleteOrders}
        title="Ștergere în masă — Comenzi & curse"
        count={ordersSelection.selectedCount}
        previewLabels={selectedUnifiedRows.map((r) => `${r.id} · ${r.client} (${r.route})`)}
        onCancel={() => setShowBulkDeleteOrders(false)}
        onConfirm={handleConfirmBulkDeleteOrders}
      />

      {onImportOrders && (
        <SpreadsheetImportModal<CargoOrder>
          open={showImportOrdersModal}
          entityType="orders"
          existingRecords={unassignedOrders}
          onClose={() => setShowImportOrdersModal(false)}
          onApplyImport={({ mergedRecords, addedCount, updatedCount, fileName }) => {
            onImportOrders(mergedRecords, { fileName, addedCount, updatedCount });
            setToast(
              `Import finalizat din ${fileName}: ${addedCount} comenzi noi, ${updatedCount} actualizate!`
            );
          }}
        />
      )}
    </div>
  );
};


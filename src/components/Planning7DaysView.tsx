import React, { useState, useEffect, useId } from 'react';
import { OrderDecisionModal } from './OrderDecisionModal';
import { EuroRoPlate } from './EuroRoPlate';
import { getRealFleet } from './FleetVinAndDossierModal';
import {
  rankTrailersForOrder,
  evaluateAllocation,
  type Evaluation,
} from '../data/ldmEngine';
import {
  findCityCoords,
  CITY_COORDS_FOR_ROAD_KM,
} from '../utils/smartLogisticsEngine';
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Plus,
  Truck,
  MapPin,
  CheckCircle2,
  ClipboardList,
  Radio,
  ThermometerSnowflake,
  Sliders,
  Maximize2,
  RefreshCw,
  Layers,
  Printer,
  Receipt,
  Clock,
  AlertCircle,
  LocateFixed,
  Loader2,
  ExternalLink,
  Download,
  ArrowRight,
  Navigation,
  FileCheck2,
  FileText,
  Users,
  Upload,
  Trash2,
  Split,
  X,
  XCircle,
} from 'lucide-react';
import {
  formatHolidayTooltip,
  useEuCorridorHolidays,
} from '../utils/euHolidays';
import {
  buildTripDocFileUrl,
  type TripDocKind,
  type TripDocRecord,
} from '../data/tmsSyncClient';
import {
  assignAscendingTripNumbers,
  buildPlanningTripGroups,
  detectTripDirectionFromStops,
  getNextAvailableTripNumber,
  TRIP_DIRECTION_META,
  type PlanningTripGroup,
  type TripDirectionType,
} from '../utils/tripGrouping';
import { TripPdfModal } from './TripPdfModal';
import {
  getCachedLiveEuropeanWeather,
  resolveLiveCheckpointWeather,
  subscribeLiveEuropeanWeather,
  type LiveEuropeanWeatherSnapshot,
} from '../utils/accuWeatherCanvas';
import {
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsPlaceUrl,
  computeHgvRouteMetrics,
  downloadTruckCorridorGpx,
  resolveHgvVehicleProfile,
  splitRouteStops,
} from '../utils/googleMapsLinks';
import {
  findFirstFuturePlanningSlot,
  formatPlanningOrderPosition,
  formatRomaniaClockSnapshot,
  getDefaultPlanningWeekOffset,
  getPlanningHorizonMeta,
  getPlanningOrderNumber,
  getPlanningWeekMeta,
  getRomaniaZonedNow,
  isPlanningSlotInPast,
} from '../utils/romaniaTime';
import {
  TrailerUnit,
  CargoOrder,
  ClientShipmentProposal,
} from '../data/mockData';
import {
  GoogleMapsAddressInput,
  detectCurrentUserGpsPlace,
  type DetectedUserGpsLocation,
} from './GoogleMapsAddressInput';
import { ClientDropdownSelect } from './ClientDropdownSelect';
import { EuropeLiveMap } from './EuropeLiveMap';
import {
  buildSingleCardMapTrip,
  getPlanningCardLifecycle,
  resolveCityGeo,
} from '../utils/planningRouteSync';
import {
  CmrAndInvoiceModal,
  PrintableTripDocData,
} from './CmrAndInvoiceModal';

export const WEEK_DAYS = [
  { short: 'LUN', label: 'Luni', date: '9 Noi' },
  { short: 'MAR', label: 'Marți', date: '10 Noi' },
  { short: 'MIE', label: 'Miercuri', date: '11 Noi' },
  { short: 'JOI', label: 'Joi', date: '12 Noi' },
  { short: 'VIN', label: 'Vineri', date: '13 Noi' },
  { short: 'SÂM', label: 'Sâmbătă', date: '14 Noi' },
  { short: 'DUM', label: 'Duminică', date: '15 Noi' },
];

export type CargoPalletType =
  | 'Europallet'
  | 'Blokpallet'
  | 'CC TAG 6'
  | 'Eenmalige';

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

export interface HourlyPlanningCard {
  id: string;
  weekOffset?: number; // 0 = 9–15 Nov 2026, 1 = 16–22 Nov 2026, etc.
  isoDate?: string; // '2026-11-11'
  dayIndex: number; // 0 = LUN .. 6 = DUM
  hourSlot: string; // '08:00' .. '18:00'
  clientName: string;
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
  cargoSpec: string;
  routeLabel: string;
  pickupAddress?: string;
  deliveryAddress?: string;
  clientRef?: string;
  kmDist: string;
  tempCelsius: number;
  trailerId: string;
  driverName: string;
  coDriverName?: string;
  tractorPlate?: string;
  tripNumber?: string;
  tripType?: TripDirectionType;
  colorTheme: 'blue' | 'green' | 'amber' | 'purple';
  completed?: boolean;
  revenueEur?: number;
  linkedLoadId?: string;
  fromCoords?: [number, number];
  toCoords?: [number, number];
}

export interface DirectTripPayload {
  card: HourlyPlanningCard;
  fromCity: string;
  toCity: string;
  pallets: number;
  revenueEur: number;
}

interface Planning7DaysViewProps {
  trailers: TrailerUnit[];
  unassignedOrders?: CargoOrder[];
  proposals?: ClientShipmentProposal[];
  cards: HourlyPlanningCard[];
  setCards?: React.Dispatch<React.SetStateAction<HourlyPlanningCard[]>>;
  initialSelectedTrailerId?: string;
  /** Când este setat, grila devine read-only și afișează exclusiv cursele acestui camion/remorcă fără date financiare */
  driverScopeTrailerId?: string;
  driverTractorPlate?: string;
  cmrStatusLookup?: (card: HourlyPlanningCard) => string;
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
  onAttachExpenseForTrip?: (tripRef: string, tripLabel: string) => void;
  onAssignOrderToTrailer?: (
    orderId: string,
    trailerId: string,
    targetDayIndex?: number,
    targetHourSlot?: string,
    targetWeekOffset?: number
  ) => void;
  onCreateDirectTrip?: (payload: DirectTripPayload) => void;
  onDeletePlanningCard?: (cardId: string, linkedLoadId?: string) => void;
  onMoveScheduleBlock?: (
    fromTrailerId: string,
    blockId: string,
    toTrailerId: string,
    toDayIndex: number
  ) => void;
  onUpdateBulkhead?: (trailerId: string, newZone1MaxLdm: number) => void;
  onReassignCardTrailer?: (
    cardId: string,
    oldTrailerId: string,
    newTrailerId: string,
    ldm: number,
    weightTons: number
  ) => void;
  onUpdateCardSync?: (updatedCard: HourlyPlanningCard) => void;
}

export const HOUR_SLOTS = [
  '08:00',
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
  '18:00',
];

// Coordonatele orașelor și findCityCoords sunt centralizate în ../utils/smartLogisticsEngine
export { CITY_COORDS_FOR_ROAD_KM, findCityCoords };

function formatRoKm(km: number): string {
  return km >= 1000
    ? `${Math.floor(km / 1000)}.${String(km % 1000).padStart(3, '0')} km`
    : `${km} km`;
}

export function buildRoadDistanceWithDetourLabel(
  fromText: string,
  toText: string,
  detourKm = 0
): string {
  const c1 = findCityCoords(fromText);
  const c2 = findCityCoords(toText);
  if (!c1 || !c2) return '—';

  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(c2[0] - c1[0]);
  const dLon = toRad(c2[1] - c1[1]);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(c1[0])) * Math.cos(toRad(c2[0])) * Math.sin(dLon / 2) ** 2;
  const airKm = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const roadKm =
    airKm < 3 ? 15 : Math.max(25, Math.round((airKm * 1.24) / 5) * 5);

  const baseFormatted = formatRoKm(roadKm);
  return detourKm > 0
    ? `${baseFormatted} · ocol ${detourKm} km`
    : baseFormatted;
}

const BASE_SEED_HOURLY_CARDS: HourlyPlanningCard[] = [
  {
    id: 'card-1',
    dayIndex: 0,
    hourSlot: '08:00',
    clientName: 'Unilever Frozen',
    ldm: 5.2,
    weightTons: 9.8,
    cargoSpec: 'Frigo Z1: 16 pal x 80x120',
    routeLabel: 'Oradea → Rotterdam',
    kmDist: '1.580 km',
    tempCelsius: -18,
    trailerId: 'BH 67 STS',
    driverName: 'Popa Ioan',
    colorTheme: 'blue',
    completed: true,
  },
  {
    id: 'card-2',
    dayIndex: 0,
    hourSlot: '09:00',
    clientName: 'Agrana Fruit AT',
    ldm: 4.2,
    weightTons: 5.6,
    cargoSpec: 'Frigo Z2: 14 pal · Lactate',
    routeLabel: 'Oradea → Viena',
    kmDist: '540 km · ocol 14 km',
    tempCelsius: 4,
    trailerId: 'BH 67 STS',
    driverName: 'Popa Ioan',
    colorTheme: 'blue',
    completed: true,
  },
  {
    id: 'card-3',
    dayIndex: 0,
    hourSlot: '10:00',
    clientName: 'Transilvania Lactate',
    ldm: 6.8,
    weightTons: 11.4,
    cargoSpec: 'Bi-Temp: 20 pal · Cașcaval',
    routeLabel: 'Cluj → München',
    kmDist: '920 km',
    tempCelsius: 4,
    trailerId: 'BH 74 STS',
    driverName: 'Rus Vasile',
    colorTheme: 'green',
  },
  {
    id: 'card-4',
    dayIndex: 0,
    hourSlot: '11:00',
    clientName: 'MeatPack Hungary',
    ldm: 6.8,
    weightTons: 12.4,
    cargoSpec: 'Congelate: 20 pal · Carne',
    routeLabel: 'Szolnok → Almere',
    kmDist: '1.440 km · ocol 24 km',
    tempCelsius: -20,
    trailerId: 'BH 69 STS',
    driverName: 'Mureșan Dan',
    colorTheme: 'green',
  },
  {
    id: 'card-5',
    dayIndex: 0,
    hourSlot: '12:00',
    clientName: 'Danone Fresh RO',
    ldm: 3.0,
    weightTons: 4.5,
    cargoSpec: 'Grupaj Z2: 9 pal · Iaurt',
    routeLabel: 'Oradea → Köln',
    kmDist: '1.340 km · ocol 18 km',
    tempCelsius: 4,
    trailerId: 'BH 67 STS',
    driverName: 'Popa Ioan',
    colorTheme: 'green',
  },
  {
    id: 'card-6',
    dayIndex: 0,
    hourSlot: '13:00',
    clientName: 'FrieslandCampina',
    ldm: 4.6,
    weightTons: 7.2,
    cargoSpec: 'Frigo Z2: 12 pal · Brânzeturi',
    routeLabel: 'Szolnok → Frankfurt',
    kmDist: '1.120 km · ocol 22 km',
    tempCelsius: 2,
    trailerId: 'BH 69 STS',
    driverName: 'Mureșan Dan',
    colorTheme: 'green',
  },
  {
    id: 'card-7',
    dayIndex: 0,
    hourSlot: '14:00',
    clientName: 'Caroli Foods Bi-Temp',
    ldm: 9.6,
    weightTons: 15.8,
    cargoSpec: 'FTL/Grupaj: 26 pal · Mezeluri',
    routeLabel: 'Oradea → Stuttgart',
    kmDist: '1.180 km',
    tempCelsius: 2,
    trailerId: 'BH 74 STS',
    driverName: 'Rus Vasile',
    colorTheme: 'green',
  },
  {
    id: 'card-8',
    dayIndex: 1,
    hourSlot: '08:00',
    clientName: 'TERASSA FRIGO',
    ldm: 4.2,
    weightTons: 6.3,
    cargoSpec: 'Descărcare Viena (+4.2m liberi)',
    routeLabel: 'Viena → Rotterdam',
    kmDist: '1.040 km',
    tempCelsius: -1,
    trailerId: 'BH 67 STS',
    driverName: 'Popa Ioan',
    colorTheme: 'blue',
  },
  {
    id: 'card-9',
    dayIndex: 1,
    hourSlot: '09:00',
    clientName: 'LEMMER FLORA',
    ldm: 6.8,
    weightTons: 9.4,
    cargoSpec: 'Flori & Plante · 18 pal',
    routeLabel: 'Rotterdam → Stockholm',
    kmDist: '1.460 km · ocol 35 km',
    tempCelsius: 4,
    trailerId: 'BH 75 STS',
    driverName: 'Kovács Attila',
    colorTheme: 'blue',
  },
  {
    id: 'card-10',
    dayIndex: 1,
    hourSlot: '10:00',
    clientName: 'Bayernland Milch',
    ldm: 2.2,
    weightTons: 3.8,
    cargoSpec: 'Descărcare München (+2.2m)',
    routeLabel: 'München → Frankfurt',
    kmDist: '395 km',
    tempCelsius: 4,
    trailerId: 'BH 69 STS',
    driverName: 'Mureșan Dan',
    colorTheme: 'green',
  },
  {
    id: 'card-11',
    dayIndex: 1,
    hourSlot: '11:00',
    clientName: 'Nature’s Pride BV',
    ldm: 5.2,
    weightTons: 8.6,
    cargoSpec: 'Exotice +6°C · 15 pal',
    routeLabel: 'Rotterdam → Göteborg',
    kmDist: '1.150 km · ocol 28 km',
    tempCelsius: 6,
    trailerId: 'BH 91 STS',
    driverName: 'Nemeș Florin',
    colorTheme: 'green',
  },
  {
    id: 'card-12',
    dayIndex: 1,
    hourSlot: '12:00',
    clientName: 'Dr. Oetker Frigo',
    ldm: 2.4,
    weightTons: 3.1,
    cargoSpec: 'Grupaj Hamburg (-2.4m)',
    routeLabel: 'Rotterdam → Hamburg',
    kmDist: '510 km',
    tempCelsius: 4,
    trailerId: 'BH 75 STS',
    driverName: 'Kovács Attila',
    colorTheme: 'amber',
  },
  {
    id: 'card-13',
    dayIndex: 1,
    hourSlot: '13:00',
    clientName: 'Hochland Süd',
    ldm: 2.8,
    weightTons: 4.5,
    cargoSpec: 'Descărcare München (+4.0m)',
    routeLabel: 'Suben → München',
    kmDist: '175 km · ocol 14 km',
    tempCelsius: 4,
    trailerId: 'BH 74 STS',
    driverName: 'Rus Vasile',
    colorTheme: 'amber',
  },
  {
    id: 'card-14',
    dayIndex: 1,
    hourSlot: '14:00',
    clientName: 'CEDRIC VENLO',
    ldm: 3.2,
    weightTons: 4.5,
    cargoSpec: 'Grupaj Venlo → Kolding',
    routeLabel: 'Venlo → Kolding',
    kmDist: '620 km',
    tempCelsius: 2,
    trailerId: 'BH 91 STS',
    driverName: 'Nemeș Florin',
    colorTheme: 'amber',
  },
  {
    id: 'card-15',
    dayIndex: 3,
    hourSlot: '09:00',
    clientName: 'Arla Foods Retur',
    ldm: 10.2,
    weightTons: 12.8,
    cargoSpec: 'Retur Suedia → Oradea · 28 pal',
    routeLabel: 'Stockholm → Oradea',
    kmDist: '1.840 km',
    tempCelsius: 4,
    trailerId: 'BH 75 STS',
    driverName: 'Kovács Attila',
    colorTheme: 'amber',
  },
  {
    id: 'card-16',
    dayIndex: 2,
    hourSlot: '08:00',
    clientName: 'Royal FloraHolland',
    ldm: 4.4,
    weightTons: 5.2,
    cargoSpec: 'Frigo Z2: 11 pal · Flori & Plante',
    routeLabel: 'Rotterdam → Köln',
    kmDist: '265 km',
    tempCelsius: 4,
    trailerId: 'BH 67 STS',
    driverName: 'Popa Ioan',
    colorTheme: 'green',
    completed: true,
  },
  {
    id: 'card-17',
    dayIndex: 3,
    hourSlot: '08:00',
    clientName: 'Dr. Oetker Logistics',
    ldm: 5.6,
    weightTons: 8.4,
    cargoSpec: 'Congelate Z1: 14 pal · Produse congelate',
    routeLabel: 'Köln → München',
    kmDist: '575 km',
    tempCelsius: -18,
    trailerId: 'BH 67 STS',
    driverName: 'Popa Ioan',
    colorTheme: 'blue',
    completed: true,
  },
  {
    id: 'card-18',
    dayIndex: 4,
    hourSlot: '08:00',
    clientName: 'Kuehne+Nagel Fresh DE',
    ldm: 5.2,
    weightTons: 8.2,
    cargoSpec: 'Bi-Temp Z1: 13 pal · Carne congelată',
    routeLabel: 'München → Viena',
    kmDist: '435 km',
    tempCelsius: -18,
    trailerId: 'BH 67 STS',
    driverName: 'Popa Ioan',
    colorTheme: 'blue',
  },
  {
    id: 'card-19',
    dayIndex: 4,
    hourSlot: '10:00',
    clientName: 'Agrana Fruit Retur',
    ldm: 3.6,
    weightTons: 5.4,
    cargoSpec: 'Bi-Temp Z2: 9 pal · Concentrat fructe',
    routeLabel: 'Viena → Oradea',
    kmDist: '540 km',
    tempCelsius: 4,
    trailerId: 'BH 67 STS',
    driverName: 'Popa Ioan',
    colorTheme: 'green',
  },
  {
    id: 'card-20',
    dayIndex: 5,
    hourSlot: '08:00',
    clientName: 'Kaufland Logistic RO',
    ldm: 4.8,
    weightTons: 7.0,
    cargoSpec: 'Distribuție Regională: 12 pal · Lactate',
    routeLabel: 'Oradea → Cluj-Napoca',
    kmDist: '155 km',
    tempCelsius: 2,
    trailerId: 'BH 67 STS',
    driverName: 'Popa Ioan',
    colorTheme: 'amber',
  },
  {
    id: 'card-21',
    dayIndex: 6,
    hourSlot: '08:00',
    clientName: 'Metro Cash & Carry',
    ldm: 4.0,
    weightTons: 5.8,
    cargoSpec: 'Bi-Temp Z2: 10 pal · Alimente reci',
    routeLabel: 'Cluj-Napoca → Budapesta',
    kmDist: '410 km',
    tempCelsius: 4,
    trailerId: 'BH 67 STS',
    driverName: 'Popa Ioan',
    colorTheme: 'green',
  },
];

export const INITIAL_HOURLY_CARDS: HourlyPlanningCard[] = assignAscendingTripNumbers(
  BASE_SEED_HOURLY_CARDS.map((card) => ({
    ...card,
    weekOffset: getDefaultPlanningWeekOffset(),
  }))
);

/**
 * Dacă în stocarea veche există exclusiv cardurile demo inițiale (`card-1..21`) dintr-o săptămână trecută,
 * le mută curat pe săptămâna curentă (nu atinge niciodată planuri ce conțin curse reale/custom) și
 * asigură numerotarea crescătoare stabilă a Trip-urilor (`TRIP-0001`, `TRIP-0002`, ...).
 */
export function alignLegacySeedCardsToCurrentWeek(
  cards: HourlyPlanningCard[]
): HourlyPlanningCard[] {
  if (!Array.isArray(cards) || cards.length === 0) return INITIAL_HOURLY_CARDS;
  const currentWeek = getDefaultPlanningWeekOffset();
  const isPureLegacySeeds = cards.every((c) => /^card-\d+$/.test(c.id));
  const hasAnyCurrentOrFuture = cards.some((c) => (c.weekOffset ?? 0) >= currentWeek);
  const aligned =
    isPureLegacySeeds && !hasAnyCurrentOrFuture
      ? cards.map((c) => ({ ...c, weekOffset: currentWeek }))
      : cards;
  return assignAscendingTripNumbers(aligned);
}

const TRUCK_BORDER_COLORS: Record<string, string> = {
  'BH 67 STS': 'border-l-[#ef4444]',
  'BH 69 STS': 'border-l-[#0A84FF]',
  'BH 75 STS': 'border-l-[#a855f7]',
  'BH 74 STS': 'border-l-[#f59e0b]',
  'BH 91 STS': 'border-l-[#10b981]',
  'BH 23 STS': 'border-l-[#06b6d4]',
  'BH 31 STS': 'border-l-[#ec4899]',
};

/** Remorcă din flota reală care nu are încă traseu / șofer în plan: date minime, fără să împrumute datele altei remorci. */
const buildUnassignedTrailerFromCard = (
  base: TrailerUnit,
  card: HourlyPlanningCard
): TrailerUnit => {
  const [fromCity, toCity] = card.routeLabel.split('→').map((s) => s.trim());
  return {
    ...base,
    id: card.trailerId,
    tractorId: card.tractorPlate ?? '—',
    driver1: { ...base.driver1, name: '—', phone: '—' },
    driver2: undefined,
    isDoubleCrew: false,
    trailerType: 'Frigo Bi-Temp (Schmitz Dual-Zone)',
    status: 'Planificat',
    routeSummary: [fromCity, toCity],
    currentLocation: {
      city: 'Oradea (bază)',
      country: 'RO',
      lat: 47.0722,
      lng: 21.9217,
      speedKmh: 0,
      cargoTrackLastPing: '—',
    },
    totalLdm: 13.6,
    occupiedLdm: card.ldm,
    freeLdm: Math.max(0, +(13.6 - card.ldm).toFixed(1)),
    softReservedLdm: 0,
    currentWeightTons: card.weightTons,
    segments: [
      {
        ...base.segments[0],
        id: `seg-${card.id}`,
        fromCity,
        fromCountry: '',
        toCity,
        toCountry: '',
        distanceKm: 0,
        etaStart: '—',
        etaEnd: '—',
        occupiedLdm: card.ldm,
        totalLdm: 13.6,
        zone1OccupiedLdm: 0,
        zone2Temp: card.tempCelsius,
        zone2OccupiedLdm: card.ldm,
        payloadTons: card.weightTons,
        loadingOrders: [],
        unloadingOrders: [],
        softReservedLdm: 0,
      },
    ],
  };
};

const noopSetCards: React.Dispatch<React.SetStateAction<HourlyPlanningCard[]>> = () => {};

function normalizePlateMatch(raw = ''): string {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

export const Planning7DaysView: React.FC<Planning7DaysViewProps> = ({
  trailers,
  unassignedOrders = [],
  proposals = [],
  cards,
  setCards = noopSetCards,
  initialSelectedTrailerId,
  driverScopeTrailerId,
  driverTractorPlate,
  cmrStatusLookup,
  tripDocs = [],
  authToken = '',
  tenantId = 'blue-trans',
  onUploadTripDoc,
  onDeleteTripDoc,
  onAttachExpenseForTrip,
  onAssignOrderToTrailer = () => {},
  onCreateDirectTrip,
  onDeletePlanningCard,
  onUpdateBulkhead = () => {},
  onReassignCardTrailer,
  onUpdateCardSync,
}) => {
  const isDriverView = Boolean(driverScopeTrailerId);
  const [liveWeatherSnap, setLiveWeatherSnap] =
    useState<LiveEuropeanWeatherSnapshot | null>(() =>
      getCachedLiveEuropeanWeather()
    );
  useEffect(() => {
    return subscribeLiveEuropeanWeather((snap) => setLiveWeatherSnap(snap));
  }, []);

  const scopedCards = React.useMemo(() => {
    const scopeTrailerNorm = normalizePlateMatch(driverScopeTrailerId);
    const scopeTractorNorm = normalizePlateMatch(driverTractorPlate);
    return cards
      .filter((c) => {
        if (!scopeTrailerNorm) return true;
        const cTrNorm = normalizePlateMatch(c.trailerId);
        const cTracNorm = normalizePlateMatch(c.tractorPlate);
        return (
          cTrNorm === scopeTrailerNorm ||
          (Boolean(scopeTractorNorm) && cTracNorm === scopeTractorNorm)
        );
      })
      .map((c) => ({
        ...c,
        hourSlot: HOUR_SLOTS.includes(c.hourSlot) ? c.hourSlot : HOUR_SLOTS[0],
      }));
  }, [cards, driverScopeTrailerId, driverTractorPlate]);

  const qcFormId = useId();
  const [roClock, setRoClock] = useState(() =>
    formatRomaniaClockSnapshot(getRomaniaZonedNow())
  );
  const [weekOffset, setWeekOffset] = useState<number>(() =>
    getDefaultPlanningWeekOffset(roClock.zdt)
  );
  const [isUltraWideViewport, setIsUltraWideViewport] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia(
      '(min-width: 2480px), (min-width: 2350px) and (min-aspect-ratio: 25/10)'
    ).matches;
  });
  const [calendarWeeksPref, setCalendarWeeksPref] = useState<1 | 2>(2);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia(
      '(min-width: 2480px), (min-width: 2350px) and (min-aspect-ratio: 25/10)'
    );
    const updateMatch = () => setIsUltraWideViewport(mq.matches);
    updateMatch();
    mq.addEventListener('change', updateMatch);
    return () => mq.removeEventListener('change', updateMatch);
  }, []);

  const showTwoWeeks = isUltraWideViewport && calendarWeeksPref === 2;

  const weekMeta = React.useMemo(
    () => getPlanningWeekMeta(weekOffset, roClock.zdt),
    [weekOffset, roClock]
  );
  const nextWeekMeta = React.useMemo(
    () => getPlanningWeekMeta(weekOffset + 1, roClock.zdt),
    [weekOffset, roClock]
  );
  const horizonMeta = React.useMemo(
    () => getPlanningHorizonMeta(weekOffset, showTwoWeeks ? 2 : 1),
    [weekOffset, showTwoWeeks]
  );
  const visibleDaySlots = React.useMemo(() => {
    const primary = weekMeta.days.map((d, idx) => ({
      ...d,
      slotIdx: idx,
      isSecondWeek: false,
      isSecondWeekStart: false,
    }));
    if (!showTwoWeeks) return primary;
    const secondary = nextWeekMeta.days.map((d, idx) => ({
      ...d,
      slotIdx: 7 + idx,
      isSecondWeek: true,
      isSecondWeekStart: idx === 0,
    }));
    return [...primary, ...secondary];
  }, [weekMeta, nextWeekMeta, showTwoWeeks]);

  const visibleIsoDates = React.useMemo(
    () => visibleDaySlots.map((d) => d.isoDate),
    [visibleDaySlots]
  );
  const { getHolidaysForDate } = useEuCorridorHolidays(visibleIsoDates);

  const [mobileDayIdx, setMobileDayIdx] = useState<number>(() => {
    const todayIdx = getPlanningWeekMeta(
      getDefaultPlanningWeekOffset()
    ).days.findIndex((d) => d.isToday);
    return todayIdx >= 0 ? todayIdx : 0;
  });
  const [showMobileEmptyPastSlots, setShowMobileEmptyPastSlots] =
    useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [decisionOrderId, setDecisionOrderId] = useState<string | null>(null);
  const [lastCreatedCardId, setLastCreatedCardId] = useState<string | null>(null);
  const [qcError, setQcError] = useState<string | null>(null);
  const [cardStatusFilter, setCardStatusFilter] = useState<
    'all' | 'active' | 'past'
  >('all');
  const [planningViewMode, setPlanningViewMode] = useState<'trips' | 'orders'>(
    'trips'
  );
  const [selectedTrailerDetailId, setSelectedTrailerDetailId] = useState<string | null>(
    null
  );

  const weekCardsAll = React.useMemo(
    () =>
      scopedCards.filter((c) => {
        const w = c.weekOffset ?? 0;
        return showTwoWeeks
          ? w === weekOffset || w === weekOffset + 1
          : w === weekOffset;
      }),
    [scopedCards, weekOffset, showTwoWeeks]
  );

  const weekTripsAll = React.useMemo(
    () => buildPlanningTripGroups(weekCardsAll, trailers, roClock.zdt),
    [weekCardsAll, trailers, roClock.zdt]
  );

  const weekFilterCounts = React.useMemo(() => {
    let active = 0;
    let past = 0;
    for (const c of weekCardsAll) {
      const life = getPlanningCardLifecycle(c, trailers, roClock.zdt);
      if (life.lifecycle === 'past') past += 1;
      else active += 1;
    }
    return { all: weekCardsAll.length, active, past };
  }, [weekCardsAll, trailers, roClock.zdt]);

  const matchesCardFilter = (card: HourlyPlanningCard): boolean => {
    if (cardStatusFilter === 'all') return true;
    const life = getPlanningCardLifecycle(card, trailers, roClock.zdt);
    return cardStatusFilter === 'past'
      ? life.lifecycle === 'past'
      : life.lifecycle !== 'past';
  };

  const matchesTripFilter = (trip: PlanningTripGroup): boolean => {
    if (cardStatusFilter === 'all') return true;
    return cardStatusFilter === 'past'
      ? trip.lifecycle === 'past'
      : trip.lifecycle !== 'past';
  };

  // Refresh Romania clock every 15s so past-hour cutoffs stay live without page reload
  useEffect(() => {
    const interval = window.setInterval(() => {
      setRoClock(formatRomaniaClockSnapshot(getRomaniaZonedNow()));
    }, 15000);
    return () => window.clearInterval(interval);
  }, []);

  const isSlotOccupied = (wOff: number, dIdx: number, hSlot: string): boolean =>
    scopedCards.some(
      (c) => (c.weekOffset ?? 0) === wOff && c.dayIndex === dIdx && c.hourSlot === hSlot
    );

  const findFirstFutureEmptySlot = (
    preferredDay?: number,
    targetWeek = weekOffset
  ): {
    weekOffset: number;
    dayIndex: number;
    hourSlot: string;
    isoDate: string;
  } => {
    const freshNow = getRomaniaZonedNow();
    setRoClock(formatRomaniaClockSnapshot(freshNow));
    return findFirstFuturePlanningSlot({
      weekOffset: targetWeek,
      preferredDayIndex: preferredDay,
      isSlotOccupied,
      zdtNow: freshNow,
    });
  };

  const openQuickCreateModal = (preferredDay?: number) => {
    const slot = findFirstFutureEmptySlot(preferredDay, weekOffset);
    if (slot.weekOffset !== weekOffset) {
      setWeekOffset(slot.weekOffset);
    }
    setQcError(null);
    setQuickCreateCell({
      weekOffset: slot.weekOffset,
      dayIndex: slot.dayIndex,
      hourSlot: slot.hourSlot,
    });
  };

  useEffect(() => {
    if (!lastCreatedCardId) return;
    const raf = requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>(
        `[data-card-id="${lastCreatedCardId}"]`
      );
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      }
    });
    const timer = window.setTimeout(() => setLastCreatedCardId(null), 5000);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [lastCreatedCardId]);

  // Ofertele ACCEPTATE apar ca card în calendar (confirmarea actualizează planning-ul)
  useEffect(() => {
    const accepted = proposals.filter((p) => p.status === 'Accepted');
    if (accepted.length === 0) return;
    setCards((prev) => {
      const missing = accepted.filter((p) => !prev.some((c) => c.id === `offer-${p.id}`));
      if (missing.length === 0) return prev;
      const added: HourlyPlanningCard[] = missing.map((p) => {
        const tr = trailers.find((x) => x.id === p.trailerId);
        const win = p.loadingWindow.toLowerCase();
        const dayNum = win.match(/(\d{1,2})\s*nov/);
        const dayIdx = dayNum
          ? Math.min(6, Math.max(0, Number(dayNum[1]) - 9))
          : win.startsWith('azi')
            ? 0
            : win.startsWith('poim')
              ? 2
              : 1;
        const hourMatch = p.loadingWindow.match(/(\d{2}):/);
        const hourSlot =
          (hourMatch && HOUR_SLOTS.find((h) => h.startsWith(hourMatch[1]))) || '08:00';
        return {
          id: `offer-${p.id}`,
          dayIndex: dayIdx,
          hourSlot,
          clientName: p.clientName,
          ldm: p.ldmRequested,
          weightTons: p.weightTons,
          cargoSpec: `Ofertă acceptată · ${p.offeredPriceEur} €`,
          routeLabel: `${p.routeFrom} → ${p.routeTo}`,
          kmDist: buildRoadDistanceWithDetourLabel(
            p.routeFrom,
            p.routeTo,
            p.detourKm || 0
          ),
          tempCelsius: p.tempRequired,
          trailerId: p.trailerId,
          driverName: tr ? tr.driver1.name : '—',
          colorTheme: 'purple',
        };
      });
      return [...prev, ...added];
    });
  }, [proposals, trailers]);

  // Drag & Drop State
  const [dragPayload, setDragPayload] = useState<{
    kind: 'CARD' | 'PENDING_ORDER' | 'TRUCK';
    id: string;
  } | null>(null);
  const [hoveredCellKey, setHoveredCellKey] = useState<string | null>(null);
  const [hoveredCardId, setHoveredCardId] = useState<string | null>(null);

  const [pendingTruckAssign, setPendingTruckAssign] = useState<{
    card: HourlyPlanningCard;
    trailer: TrailerUnit;
    evaluation: Evaluation;
  } | null>(null);

  // In-App Confirmation Popup State when moving / reordering a Planning Card
  const [pendingCardMove, setPendingCardMove] = useState<{
    card: HourlyPlanningCard;
    fromWeekOffset: number;
    fromDayIndex: number;
    fromDayLabel: string;
    fromDayDate: string;
    fromIsToday: boolean;
    fromHourSlot: string;
    fromOrderNum: number;
    toWeekOffset: number;
    toDayIndex: number;
    toIsoDate: string;
    toDayShort: string;
    toDayLabel: string;
    toDayDate: string;
    toIsToday: boolean;
    toIsPastDay: boolean;
    toHourSlot: string;
    toOrderNum: number;
    swapWithCard?: HourlyPlanningCard;
  } | null>(null);
  const moveDialogRef = React.useRef<HTMLDialogElement | null>(null);
  const moveDialogTitleId = useId();

  useEffect(() => {
    const dialog = moveDialogRef.current;
    if (!dialog) return;
    if (pendingCardMove) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [pendingCardMove]);

  useEffect(() => {
    const dialog = moveDialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;
    const outside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };
    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = outside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && outside(e) && dialog.open) {
        dialog.close();
      }
      pressedOutside = false;
    };
    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  // Full Course & Order Detail Modal State (when clicking any card in Planning)
  const [selectedCardDetail, setSelectedCardDetail] =
    useState<HourlyPlanningCard | null>(null);
  const [selectedTripDetailKey, setSelectedTripDetailKey] = useState<string | null>(
    null
  );
  const [activeTripBreadcrumbKey, setActiveTripBreadcrumbKey] = useState<
    string | null
  >(null);
  const [printableTripKey, setPrintableTripKey] = useState<string | null>(null);
  const [isUploadingClientPdf, setIsUploadingClientPdf] = useState(false);
  const [clientPdfStatusMsg, setClientPdfStatusMsg] = useState<string | null>(null);
  const clientPdfInputRef = React.useRef<HTMLInputElement | null>(null);
  const [printableDoc, setPrintableDoc] =
    useState<PrintableTripDocData | null>(null);

  const allPlanningTrips = React.useMemo(
    () => buildPlanningTripGroups(scopedCards, trailers, roClock.zdt),
    [scopedCards, trailers, roClock.zdt]
  );
  const selectedTripDetail = selectedTripDetailKey
    ? allPlanningTrips.find((t) => t.tripKey === selectedTripDetailKey) || null
    : null;
  const printableTrip = printableTripKey
    ? allPlanningTrips.find((t) => t.tripKey === printableTripKey) || null
    : null;

  // Quick Create on Cell Modal State ("creare rapidă pe orice celulă viitoare")
  const [quickCreateCell, setQuickCreateCell] = useState<{
    weekOffset: number;
    dayIndex: number;
    hourSlot: string;
    targetTripNumber?: string;
  } | null>(null);
  const [qcClient, setQcClient] = useState('Agrana Fruit Central');
  const [qcFrom, setQcFrom] = useState('Viena');
  const [qcTo, setQcTo] = useState('Rotterdam');
  const [qcPickupAddress, setQcPickupAddress] = useState('');
  const [qcDeliveryAddress, setQcDeliveryAddress] = useState('');
  const [qcClientRef, setQcClientRef] = useState('');
  const [qcLdm, setQcLdm] = useState('3.0');
  const [qcWeight, setQcWeight] = useState('4.2');
  const [qcPallets, setQcPallets] = useState('9');
  const [qcPalletType, setQcPalletType] = useState<CargoPalletType>('Europallet');
  const [qcTemp, setQcTemp] = useState('4');
  const [qcRevenue, setQcRevenue] = useState('680');
  const [qcTrailerId, setQcTrailerId] = useState(
    initialSelectedTrailerId || 'BH 67 STS'
  );
  const [qcTractorId, setQcTractorId] = useState('BH 46 STS');
  const realFleet = React.useMemo(() => getRealFleet(), []);
  const idleTrailers = realFleet.trailers.filter((v) => !trailers.some((t) => t.id === v.plate));
  const idleTractors = realFleet.tractors.filter(
    (v) => !trailers.some((t) => t.tractorId.split(' (')[0] === v.plate)
  );
  const [qcTheme, setQcTheme] = useState<'blue' | 'green' | 'amber' | 'purple'>('blue');
  const [qcLocatingGps, setQcLocatingGps] = useState<boolean>(false);
  const [qcDetectedGps, setQcDetectedGps] = useState<DetectedUserGpsLocation | null>(null);
  const [qcGpsError, setQcGpsError] = useState<string | null>(null);

  const closeQuickCreateModal = () => {
    setQcError(null);
    setQuickCreateCell(null);
    setQcPickupAddress('');
    setQcDeliveryAddress('');
    setQcClientRef('');
    setQcPalletType('Europallet');
  };

  const handleQcIdentifyMyLocation = async (target: 'from' | 'to' = 'from') => {
    if (qcLocatingGps) return;
    setQcLocatingGps(true);
    setQcGpsError(null);
    try {
      const place = await detectCurrentUserGpsPlace();
      setQcDetectedGps(place);
      if (target === 'from') {
        setQcFrom(place.city);
        setQcPickupAddress((prev) => (prev.trim() ? prev : place.fullAddress));
      } else {
        setQcTo(place.city);
        setQcDeliveryAddress((prev) => (prev.trim() ? prev : place.fullAddress));
      }
    } catch (err) {
      setQcGpsError(
        err instanceof Error
          ? err.message
          : 'Nu am putut identifica poziția curentă.'
      );
    } finally {
      setQcLocatingGps(false);
    }
  };

  // Lock background page scroll & support Escape to close the topmost open modal
  useEffect(() => {
    const isAnyModalOpen = Boolean(
      selectedCardDetail ||
        selectedTripDetailKey ||
        selectedTrailerDetailId ||
        printableTripKey ||
        quickCreateCell ||
        pendingTruckAssign ||
        pendingCardMove ||
        printableDoc
    );
    if (isAnyModalOpen) {
      document.body.classList.add('modal-scroll-locked');
      document.body.style.overflow = 'hidden';
    } else {
      document.body.classList.remove('modal-scroll-locked');
      document.body.style.overflow = '';
    }
    if (!isAnyModalOpen) {
      return () => {
        document.body.classList.remove('modal-scroll-locked');
        document.body.style.overflow = '';
      };
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (decisionOrderId) return;
      if (printableDoc) {
        setPrintableDoc(null);
        return;
      }
      if (printableTripKey) {
        setPrintableTripKey(null);
        return;
      }
      if (pendingTruckAssign) {
        setPendingTruckAssign(null);
        return;
      }
      if (pendingCardMove) {
        moveDialogRef.current?.close();
        setPendingCardMove(null);
        return;
      }
      if (quickCreateCell) {
        closeQuickCreateModal();
        return;
      }
      if (selectedCardDetail) {
        setSelectedCardDetail(null);
        return;
      }
      if (selectedTripDetailKey) {
        setSelectedTripDetailKey(null);
        return;
      }
      if (selectedTrailerDetailId) {
        setSelectedTrailerDetailId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.classList.remove('modal-scroll-locked');
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [
    decisionOrderId,
    selectedCardDetail,
    selectedTripDetailKey,
    selectedTrailerDetailId,
    printableTripKey,
    quickCreateCell,
    pendingTruckAssign,
    pendingCardMove,
    printableDoc,
  ]);

  // Open In-App Confirmation Popup before moving or reordering a Planning Card
  const requestCardMoveConfirmation = (
    sourceCard: HourlyPlanningCard,
    targetWeekOffset: number,
    targetDayIdx: number,
    targetHour: string,
    explicitSwapCard?: HourlyPlanningCard
  ) => {
    const freshNow = getRomaniaZonedNow();
    const fromWeekOffset = sourceCard.weekOffset ?? 0;
    if (
      fromWeekOffset === targetWeekOffset &&
      sourceCard.dayIndex === targetDayIdx &&
      sourceCard.hourSlot === targetHour
    ) {
      return;
    }

    const sourceWeekMeta = getPlanningWeekMeta(fromWeekOffset, freshNow);
    const sourceDayMeta = sourceWeekMeta.days[sourceCard.dayIndex];
    const targetWeekMeta = getPlanningWeekMeta(targetWeekOffset, freshNow);
    const targetDayMeta = targetWeekMeta.days[targetDayIdx];
    if (!targetDayMeta) return;

    const isSameDayReorder =
      fromWeekOffset === targetWeekOffset &&
      sourceCard.dayIndex === targetDayIdx;

    let swapWithCard: HourlyPlanningCard | undefined = explicitSwapCard;
    if (!swapWithCard && isSameDayReorder) {
      const targetCellCards = cards.filter(
        (c) =>
          c.id !== sourceCard.id &&
          (c.weekOffset ?? 0) === targetWeekOffset &&
          c.dayIndex === targetDayIdx &&
          c.hourSlot === targetHour
      );
      if (targetCellCards.length === 1) {
        swapWithCard = targetCellCards[0];
      }
    }

    setPendingCardMove({
      card: sourceCard,
      fromWeekOffset,
      fromDayIndex: sourceCard.dayIndex,
      fromDayLabel:
        sourceDayMeta?.label ?? WEEK_DAYS[sourceCard.dayIndex]?.label ?? 'Zi',
      fromDayDate:
        sourceDayMeta?.date ?? WEEK_DAYS[sourceCard.dayIndex]?.date ?? '',
      fromIsToday: Boolean(sourceDayMeta?.isToday),
      fromHourSlot: sourceCard.hourSlot,
      fromOrderNum: getPlanningOrderNumber(sourceCard.hourSlot),
      toWeekOffset: targetWeekOffset,
      toDayIndex: targetDayIdx,
      toIsoDate: targetDayMeta.isoDate,
      toDayShort: targetDayMeta.short,
      toDayLabel: targetDayMeta.label,
      toDayDate: targetDayMeta.date,
      toIsToday: targetDayMeta.isToday,
      toIsPastDay: targetDayMeta.isPastDay,
      toHourSlot: targetHour,
      toOrderNum: getPlanningOrderNumber(targetHour),
      swapWithCard,
    });
  };

  // Apply Confirmed Card Move / Order Swap
  const applyConfirmedCardMove = (
    move: NonNullable<typeof pendingCardMove>
  ) => {
    const fromIsoResolved =
      move.card.isoDate ||
      getPlanningWeekMeta(move.fromWeekOffset, getRomaniaZonedNow()).days[
        move.fromDayIndex
      ]?.isoDate;

    const movedPrimary: HourlyPlanningCard = {
      ...move.card,
      weekOffset: move.toWeekOffset,
      isoDate: move.toIsoDate,
      dayIndex: move.toDayIndex,
      hourSlot: move.toHourSlot,
      completed: move.toIsPastDay ? move.card.completed : false,
    };

    setCards((prev) =>
      prev.map((c) => {
        if (c.id === move.card.id) {
          return movedPrimary;
        }
        if (move.swapWithCard && c.id === move.swapWithCard.id) {
          return {
            ...c,
            weekOffset: move.fromWeekOffset,
            isoDate: fromIsoResolved ?? c.isoDate,
            dayIndex: move.fromDayIndex,
            hourSlot: move.fromHourSlot,
          };
        }
        return c;
      })
    );

    if (selectedCardDetail?.id === move.card.id) {
      setSelectedCardDetail(movedPrimary);
    }

    if (move.swapWithCard) {
      setToastMessage(
        `Ordinea comenzilor actualizată pe ${move.toDayShort} ${move.toDayDate}: „${move.card.clientName}” → Ordinea #${move.toOrderNum} (schimb cu „${move.swapWithCard.clientName}” → Ordinea #${move.fromOrderNum}).`
      );
    } else {
      setToastMessage(
        `Comanda „${move.card.clientName}” (${move.card.ldm} LDM) a fost mutată pe ${move.toDayShort} ${move.toDayDate}${move.toIsToday ? ' (AZI)' : ''} · Ordinea #${move.toOrderNum}!`
      );
    }
  };

  const openPrintableForCard = (
    card: HourlyPlanningCard,
    docType: PrintableTripDocData['docType'],
    detailTractorPlate: string,
    detailTrailer: TrailerUnit,
    estRevenueEur: number
  ) => {
    const [fromPart, toPart] = card.routeLabel.split(' → ');
    const docPayload: PrintableDocWithTripExtras = {
      docType,
      referenceNo:
        docType === 'INVOICE'
          ? `44${card.id.replace(/\D/g, '') || '25'}`
          : card.id.toUpperCase(),
      clientName: card.clientName,
      clientRef: card.clientRef,
      fromCity: fromPart || 'Oradea',
      fromAddress: card.pickupAddress,
      toCity: toPart || 'Rotterdam',
      toAddress: card.deliveryAddress,
      cargoDesc: card.cargoSpec,
      ldm: card.ldm,
      weightTons: card.weightTons,
      pallets: card.pallets,
      palletType: card.palletType,
      colli: card.colli,
      tempMin: card.tempMin,
      tempMax: card.tempMax,
      stackable: card.stackable,
      palletExchange: card.palletExchange,
      loadingRef: card.loadingRef,
      deliveryRef: card.deliveryRef,
      crossingInfo: card.crossingInfo,
      subcontractorInfo: card.subcontractorInfo,
      tempRegime: `${card.tempCelsius > 0 ? `+${card.tempCelsius}` : card.tempCelsius}°C`,
      tractorPlate: detailTractorPlate,
      trailerPlate: detailTrailer.id,
      driverName:
        docType === 'CMR' && isDriverView
          ? card.driverName || detailTrailer.driver1.name
          : detailTrailer.driver1.name,
      revenueEur: isDriverView ? 0 : card.revenueEur ?? estRevenueEur,
    };
    setPrintableDoc(docPayload);
  };

  const evaluateTrailerQuickCompatibility = (
    trKnown: TrailerUnit,
    params: {
      clientName: string;
      fromCity: string;
      toCity: string;
      ldm: number;
      weightTons: number;
      pallets: number;
      tempCelsius: number;
      revenueEur: number;
      hourSlot?: string;
    }
  ) => {
    const fromShort = params.fromCity.split(',')[0].trim() || 'Oradea';
    const toShort = params.toCity.split(',')[0].trim() || 'Rotterdam';
    const syntheticOrder: CargoOrder = {
      id: 'QC-PREVIEW',
      client: params.clientName.trim() || 'Cursă Nouă',
      fromCity: fromShort,
      fromCountry: '',
      toCity: toShort,
      toCountry: '',
      ldm: params.ldm,
      weightTons: params.weightTons,
      pallets: params.pallets,
      stackable: true,
      palletExchange: false,
      tempReq: params.tempCelsius,
      tempZone: params.tempCelsius < 0 ? 'Zona 1 (Față)' : 'Zona 2 (Spate)',
      revenueEur: params.revenueEur,
      status: 'Nealocat',
      loadingWindow: params.hourSlot || '08:00',
      deliveryDeadline: '',
    };
    const evaluation = evaluateAllocation(trKnown, syntheticOrder);
    const ldmExceeds = params.ldm > trKnown.freeLdm + 0.05;
    const z1Delta = Math.abs(trKnown.zone1Temp - params.tempCelsius);
    const z2Delta = Math.abs(trKnown.zone2Temp - params.tempCelsius);
    const tempConflict = z1Delta > 2 && z2Delta > 2;
    const weightExceeds =
      trKnown.currentWeightTons + params.weightTons > trKnown.maxWeightTons + 0.05;
    return {
      evaluation,
      ldmExceeds,
      tempConflict,
      weightExceeds,
    };
  };

  const commitTrailerAssignToCard = (
    trailerObj: TrailerUnit,
    targetCard: HourlyPlanningCard,
    ev?: Evaluation
  ) => {
    const oldTrailerId = targetCard.trailerId;
    const nextTractorPlate = trailerObj.tractorId.split(' (')[0];
    setCards((prev) =>
      prev.map((c) =>
        c.id === targetCard.id
          ? {
              ...c,
              trailerId: trailerObj.id,
              tractorPlate: nextTractorPlate,
              driverName: trailerObj.driver1.name,
            }
          : c
      )
    );
    if (selectedCardDetail?.id === targetCard.id) {
      setSelectedCardDetail((prev) =>
        prev && prev.id === targetCard.id
          ? {
              ...prev,
              trailerId: trailerObj.id,
              tractorPlate: nextTractorPlate,
              driverName: trailerObj.driver1.name,
            }
          : prev
      );
    }
    if (oldTrailerId !== trailerObj.id) {
      onReassignCardTrailer?.(
        targetCard.id,
        oldTrailerId,
        trailerObj.id,
        targetCard.ldm,
        targetCard.weightTons
      );
    }
    const contribSuffix = ev ? ` (+${ev.contributionEur} € estimat)` : '';
    setToastMessage(
      `Camionul ${trailerObj.id} (${trailerObj.driver1.name}) a fost alocat pe cursa "${targetCard.clientName}"${contribSuffix}!`
    );
  };

  const evaluateAndAssignTrailerToCard = (
    trailerObj: TrailerUnit,
    targetCard: HourlyPlanningCard
  ) => {
    const [fromCity = 'Oradea', toCity = 'Rotterdam'] = targetCard.routeLabel
      .split('→')
      .map((s) => s.trim())
      .filter(Boolean);
    const syntheticOrder: CargoOrder = {
      id: targetCard.linkedLoadId || targetCard.id,
      client: targetCard.clientName,
      fromCity,
      fromCountry: '',
      toCity,
      toCountry: '',
      ldm: targetCard.ldm,
      weightTons: targetCard.weightTons,
      pallets: targetCard.pallets ?? Math.max(1, Math.round(targetCard.ldm * 2.5)),
      ...(targetCard.pickupAddress ? { pickupAddress: targetCard.pickupAddress } : {}),
      ...(targetCard.deliveryAddress ? { deliveryAddress: targetCard.deliveryAddress } : {}),
      ...(targetCard.clientRef ? { clientRef: targetCard.clientRef } : {}),
      stackable: targetCard.stackable ?? true,
      palletExchange: targetCard.palletExchange ?? false,
      tempReq: targetCard.tempCelsius,
      tempZone: targetCard.tempCelsius < 0 ? 'Zona 1 (Față)' : 'Zona 2 (Spate)',
      revenueEur: targetCard.revenueEur ?? Math.round(targetCard.ldm * 280),
      status: 'Nealocat',
      loadingWindow: targetCard.hourSlot,
      deliveryDeadline: '',
    };
    const ev = evaluateAllocation(trailerObj, syntheticOrder);
    if (ev.verdict === 'ok' && !ev.lifoConflict) {
      commitTrailerAssignToCard(trailerObj, targetCard, ev);
    } else {
      setPendingTruckAssign({ card: targetCard, trailer: trailerObj, evaluation: ev });
    }
  };

  // Drop handler on a Calendar Cell (dayIndex, hourSlot, optional weekOffset)
  const handleDropOnCell = (
    targetDayIdx: number,
    targetHour: string,
    targetWeekOffset: number = weekOffset
  ) => {
    setHoveredCellKey(null);
    if (!dragPayload) return;

    const freshNow = getRomaniaZonedNow();
    const targetDayMeta = getPlanningWeekMeta(targetWeekOffset, freshNow).days[targetDayIdx];
    const targetIsPast =
      !targetDayMeta ||
      isPlanningSlotInPast(targetDayMeta.isoDate, targetHour, freshNow);

    if (dragPayload.kind === 'CARD') {
      const sourceCard = cards.find((c) => c.id === dragPayload.id);
      if (sourceCard && targetDayMeta) {
        requestCardMoveConfirmation(
          sourceCard,
          targetWeekOffset,
          targetDayIdx,
          targetHour
        );
      }
    } else if (dragPayload.kind === 'PENDING_ORDER') {
      if (targetIsPast) {
        const snap = formatRomaniaClockSnapshot(freshNow);
        setToastMessage(
          `Nu poți planifica o comandă nouă pe o zi deja încheiată (${targetDayMeta?.label ?? ''} ${targetDayMeta?.date ?? ''} — Data curentă: ${snap.dateCompact}). Trage comanda pe ziua de azi sau pe o zi următoare!`
        );
        setDragPayload(null);
        return;
      }
      const order = unassignedOrders.find((o) => o.id === dragPayload.id);
      const rankedForDrop = order ? rankTrailersForOrder(trailers, order) : [];
      const bestForDrop = rankedForDrop.find((r) => r.verdict !== 'blocked');
      const assignedTrailer = bestForDrop
        ? trailers.find((tr) => tr.id === bestForDrop.trailerId)
        : undefined;
      if (order && !assignedTrailer) {
        setToastMessage(
          `Comanda ${order.id} (${order.ldm} LDM) nu încape pe nicio remorcă. ${rankedForDrop[0]?.reasons[0] ?? ''}`
        );
      } else if (order && assignedTrailer) {
        onAssignOrderToTrailer(
          order.id,
          assignedTrailer.id,
          targetDayIdx,
          targetHour,
          targetWeekOffset
        );
        setLastCreatedCardId(`card-ord-${order.id}`);
        setToastMessage(
          `Comanda în așteptare "${order.client}" (${order.ldm} LDM) a fost planificată pe ${targetDayMeta.short} ${targetDayMeta.date} · ${formatPlanningOrderPosition(targetHour)} pe ${assignedTrailer.id}!`
        );
      }
    } else if (dragPayload.kind === 'TRUCK') {
      // If user drops a truck on a cell that already has a card, evaluate LDM/Temp/LIFO/Tacho before assigning
      const existingCard = cards.find(
        (c) =>
          (c.weekOffset ?? 0) === targetWeekOffset &&
          c.dayIndex === targetDayIdx &&
          c.hourSlot === targetHour
      );
      const trailerObj = trailers.find((t) => t.id === dragPayload.id);
      if (existingCard && trailerObj) {
        evaluateAndAssignTrailerToCard(trailerObj, existingCard);
      } else if (trailerObj) {
        if (targetIsPast) {
          const snap = formatRomaniaClockSnapshot(freshNow);
          setToastMessage(
            `Nu poți deschide o cursă nouă pe o zi deja încheiată (${targetDayMeta?.label ?? ''} ${targetDayMeta?.date ?? ''} — Data curentă: ${snap.dateCompact}).`
          );
        } else {
          setQcTrailerId(trailerObj.id);
          setQcError(null);
          setQuickCreateCell({
            weekOffset: targetWeekOffset,
            dayIndex: targetDayIdx,
            hourSlot: targetHour,
          });
        }
      }
    }

    setDragPayload(null);
  };

  // Drop a Truck or another Card directly onto an existing Card
  const handleDropOnCard = (
    e: React.DragEvent,
    targetCard: HourlyPlanningCard
  ) => {
    e.stopPropagation();
    setHoveredCardId(null);
    setHoveredCellKey(null);

    if (dragPayload?.kind === 'TRUCK') {
      const trailerObj = trailers.find((t) => t.id === dragPayload.id);
      if (trailerObj) {
        evaluateAndAssignTrailerToCard(trailerObj, targetCard);
      }
      setDragPayload(null);
      return;
    }

    if (dragPayload?.kind === 'CARD' && dragPayload.id !== targetCard.id) {
      const sourceCard = cards.find((c) => c.id === dragPayload.id);
      if (sourceCard) {
        const isSameDay =
          (sourceCard.weekOffset ?? 0) === (targetCard.weekOffset ?? 0) &&
          sourceCard.dayIndex === targetCard.dayIndex;
        requestCardMoveConfirmation(
          sourceCard,
          targetCard.weekOffset ?? weekOffset,
          targetCard.dayIndex,
          targetCard.hourSlot,
          isSameDay ? targetCard : undefined
        );
      }
      setDragPayload(null);
    }
  };

  // Submit Quick Create on Cell
  const handleQuickCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickCreateCell) return;

    const freshNow = getRomaniaZonedNow();
    const submitWeekMeta = getPlanningWeekMeta(quickCreateCell.weekOffset, freshNow);
    const submitDayMeta = submitWeekMeta.days[quickCreateCell.dayIndex];
    if (
      !submitDayMeta ||
      isPlanningSlotInPast(submitDayMeta.isoDate, quickCreateCell.hourSlot, freshNow)
    ) {
      const nextValid = findFirstFuturePlanningSlot({
        weekOffset: quickCreateCell.weekOffset,
        preferredDayIndex: quickCreateCell.dayIndex,
        isSlotOccupied,
        zdtNow: freshNow,
      });
      setRoClock(formatRomaniaClockSnapshot(freshNow));
      setQuickCreateCell({
        weekOffset: nextValid.weekOffset,
        dayIndex: nextValid.dayIndex,
        hourSlot: nextValid.hourSlot,
      });
      const nextDayLabel =
        getPlanningWeekMeta(nextValid.weekOffset, freshNow).days[nextValid.dayIndex];
      setQcError(
        `Ziua selectată s-a încheiat deja. Poziția a fost actualizată automat la ${nextDayLabel.label} (${nextDayLabel.date}) · ${formatPlanningOrderPosition(nextValid.hourSlot)}. Apasă din nou „Salvează Cursa”.`
      );
      return;
    }

    const parseSafe = (val: string, fallback: number): number => {
      const n = parseFloat(val.trim().replace(',', '.'));
      return Number.isFinite(n) ? n : fallback;
    };

    const ldmNum = Math.min(13.6, Math.max(0.4, parseSafe(qcLdm, 2.4)));
    const weightNum = Math.min(24.0, Math.max(0.2, parseSafe(qcWeight, 3.5)));
    const palletsNum = Math.max(1, Math.round(parseSafe(qcPallets, 6)));
    const tempNum = Math.round(parseSafe(qcTemp, 4));
    const trKnown = trailers.find((t) => t.id === qcTrailerId);

    const fromShort = qcFrom.split(',')[0].trim() || 'Oradea';
    const toShort = qcTo.split(',')[0].trim() || 'Rotterdam';
    const computedDist = buildRoadDistanceWithDetourLabel(qcFrom, qcTo, 0);
    const roadKmNum =
      parseInt(computedDist.split(' km')[0].replace(/\./g, ''), 10) || 650;
    const autoTariff = Math.round(
      (roadKmNum * 1.18 * Math.max(0.22, ldmNum / 13.6) + 65) * 1.38 +
        ldmNum * 35
    );
    const revNum = Math.max(50, Math.round(parseSafe(qcRevenue, autoTariff)));

    const stamp = Date.now().toString().slice(-5);
    const linkedLoadId = `LD-${stamp}`;
    const cardId = `card-${Date.now()}`;

    const fromGeoResolved = resolveCityGeo(qcFrom);
    const toGeoResolved = resolveCityGeo(qcTo);

    const createdBase: HourlyPlanningCard = {
      id: cardId,
      weekOffset: quickCreateCell.weekOffset,
      isoDate: submitDayMeta.isoDate,
      dayIndex: quickCreateCell.dayIndex,
      hourSlot: quickCreateCell.hourSlot,
      clientName: qcClient.trim() || 'Cursă Nouă',
      ldm: ldmNum,
      weightTons: weightNum,
      pallets: palletsNum,
      palletType: qcPalletType,
      cargoSpec: `Grupaj: ${palletsNum} ${qcPalletType === 'Europallet' ? 'pal' : qcPalletType} · Frigo`,
      routeLabel: `${fromShort} → ${toShort}`,
      ...(qcPickupAddress.trim() ? { pickupAddress: qcPickupAddress.trim() } : {}),
      ...(qcDeliveryAddress.trim() ? { deliveryAddress: qcDeliveryAddress.trim() } : {}),
      ...(qcClientRef.trim() ? { clientRef: qcClientRef.trim() } : {}),
      kmDist: computedDist,
      tempCelsius: tempNum,
      trailerId: qcTrailerId,
      driverName: trKnown ? trKnown.driver1.name : '—',
      tractorPlate: qcTractorId || undefined,
      tripNumber: quickCreateCell.targetTripNumber,
      colorTheme: qcTheme,
      revenueEur: revNum,
      linkedLoadId,
      fromCoords: fromGeoResolved.coords,
      toCoords: toGeoResolved.coords,
    };

    const resolvedCreatedTripNo =
      createdBase.tripNumber ||
      cards.find(
        (c) =>
          (c.weekOffset ?? 0) === createdBase.weekOffset &&
          c.dayIndex === createdBase.dayIndex &&
          normalizePlateMatch(c.trailerId) === normalizePlateMatch(createdBase.trailerId) &&
          c.tripNumber
      )?.tripNumber ||
      getNextAvailableTripNumber(cards);
    const created: HourlyPlanningCard = {
      ...createdBase,
      tripNumber: resolvedCreatedTripNo,
    };

    const compatCheck = trKnown
      ? evaluateTrailerQuickCompatibility(trKnown, {
          clientName: created.clientName,
          fromCity: fromShort,
          toCity: toShort,
          ldm: ldmNum,
          weightTons: weightNum,
          pallets: palletsNum,
          tempCelsius: tempNum,
          revenueEur: revNum,
          hourSlot: quickCreateCell.hourSlot,
        })
      : null;

    setCards((prev) => assignAscendingTripNumbers([...prev, created]));
    onCreateDirectTrip?.({
      card: created,
      fromCity: fromShort,
      toCity: toShort,
      pallets: palletsNum,
      revenueEur: revNum,
    });
    if (weekOffset !== created.weekOffset && typeof created.weekOffset === 'number') {
      setWeekOffset(created.weekOffset);
    }
    closeQuickCreateModal();
    setLastCreatedCardId(created.id);

    const compatNotes: string[] = [];
    if (compatCheck && trKnown) {
      if (compatCheck.ldmExceeds) {
        compatNotes.push(
          `Atenție capacitate: ${ldmNum.toFixed(1)} LDM depășește cei ${trKnown.freeLdm.toFixed(1)} LDM liberi pe ${trKnown.id}`
        );
      }
      if (compatCheck.tempConflict) {
        compatNotes.push(
          `Regim termic ${tempNum > 0 ? `+${tempNum}` : tempNum}°C diferă față de zonele remorcii (${trKnown.zone1Temp}°C / ${trKnown.zone2Temp > 0 ? `+${trKnown.zone2Temp}` : trKnown.zone2Temp}°C)`
        );
      }
      if (compatCheck.weightExceeds) {
        compatNotes.push(
          `Tonaj cumulat depășește limita maximă (${trKnown.maxWeightTons.toFixed(1)} T)`
        );
      }
    }
    const warningSuffix =
      compatNotes.length > 0 ? ` · Atenție: ${compatNotes.join('; ')}.` : '';
    setToastMessage(
      `Cursa "${created.clientName}" (${created.ldm} LDM · ${revNum} €) a fost salvată pe ${submitDayMeta.short} ${submitDayMeta.date} (${formatPlanningOrderPosition(created.hourSlot)}) pe ${created.trailerId} și sincronizată automat în Control Center și Comenzi & curse!${warningSuffix}`
    );
  };

  // Plăcuță românească (`[Tricolor RO | BH 67 STS]`)
  const renderEuroRoPlate = (plate: string, compact = true) => (
    <EuroRoPlate plate={plate} size={compact ? 'compact' : 'md'} />
  );

  // Render a single Shipment Card inside a cell (Sleek Dark Tahoe Glass & Clean Light Mode with Cartographic Texture & Euro-RO Plates)
  const renderCellCard = (card: HourlyPlanningCard) => {
    // Pick authentic OpenStreetMap highway tile for each corridor (Vienna, Rotterdam, Munich, Frankfurt, Hamburg)
    const osmTileUrl = card.routeLabel.includes('Viena')
      ? 'https://tile.openstreetmap.org/8/139/88.png'
      : card.routeLabel.includes('München') || card.routeLabel.includes('Stuttgart')
      ? 'https://tile.openstreetmap.org/8/136/88.png'
      : card.routeLabel.includes('Frankfurt') || card.routeLabel.includes('Köln')
      ? 'https://tile.openstreetmap.org/8/133/86.png'
      : card.routeLabel.includes('Hamburg') ||
        card.routeLabel.includes('Stockholm') ||
        card.routeLabel.includes('Göteborg')
      ? 'https://tile.openstreetmap.org/8/135/82.png'
      : 'https://tile.openstreetmap.org/8/131/84.png';

    const isDropHovered =
      !isDriverView &&
      hoveredCardId === card.id &&
      (dragPayload?.kind === 'TRUCK' ||
        (dragPayload?.kind === 'CARD' && dragPayload.id !== card.id));
    const matchedTrailer = trailers.find((t) => t.id === card.trailerId);
    const tractorPlate =
      card.tractorPlate ??
      (matchedTrailer ? matchedTrailer.tractorId.split(' (')[0] : '—');
    const isTwoPlateAssembly = tractorPlate !== card.trailerId && tractorPlate !== '—';

    const isJustCreated = lastCreatedCardId === card.id;
    const cardLife = getPlanningCardLifecycle(card, trailers, roClock.zdt);
    const isPastCard = cardLife.lifecycle === 'past';
    const routeStops = splitRouteStops(card.routeLabel);
    const cardHgv = resolveHgvVehicleProfile(matchedTrailer?.totalLdm ?? 13.6).isHgv;
    const routeDirectionsUrl = buildGoogleMapsDirectionsUrl(
      routeStops[0] || 'Oradea',
      routeStops[routeStops.length - 1] || routeStops[0] || 'Oradea',
      routeStops.slice(1, -1),
      { hgv: cardHgv }
    );

    return (
      <article
        key={card.id}
        data-card-id={card.id}
        data-card-theme={card.colorTheme}
        data-card-lifecycle={cardLife.lifecycle}
        draggable={!isDriverView}
        onDragStart={(e) => {
          if (isDriverView) return;
          e.stopPropagation();
          setDragPayload({ kind: 'CARD', id: card.id });
        }}
        onDragEnd={() => {
          if (isDriverView) return;
          setDragPayload(null);
          setHoveredCellKey(null);
          setHoveredCardId(null);
        }}
        onDragOver={(e) => {
          if (isDriverView) return;
          if (
            dragPayload?.kind === 'TRUCK' ||
            (dragPayload?.kind === 'CARD' && dragPayload.id !== card.id)
          ) {
            e.preventDefault();
            e.stopPropagation();
            setHoveredCardId(card.id);
          }
        }}
        onDragLeave={() => !isDriverView && setHoveredCardId(null)}
        onDrop={(e) => !isDriverView && handleDropOnCard(e, card)}
        onClick={(e) => {
          e.stopPropagation();
          setActiveTripBreadcrumbKey(null);
          setSelectedCardDetail(card);
        }}
        className={`planning-trip-card relative rounded-2xl ${
          isDriverView ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
        } overflow-hidden select-none h-[196px] w-full flex flex-col ${
          isPastCard ? 'border-dashed border-2' : ''
        } ${isDropHovered ? 'ring-2 ring-[#0A84FF] scale-[1.02]' : ''} ${
          isJustCreated ? 'ring-2 ring-[#30D158] shadow-lg shadow-[#30D158]/25' : ''
        }`}
      >
        {/* Card Top Colored Header Strip — Fixed Height 36px, Full Client Name & Clear Lifecycle Badge */}
        <header
          className="planning-card-header relative z-10 px-2 h-[36px] shrink-0 flex items-center justify-between gap-1"
          title={`${card.clientName} · ${cardLife.badgeLabel} (${card.ldm.toFixed(1)} LDM · ${card.weightTons.toFixed(1)}T)`}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            {isPastCard ? (
              <CheckCircle2 className="w-3.5 h-3.5 planning-card-icon shrink-0" aria-hidden="true" />
            ) : (
              <span className="planning-card-dot shrink-0" aria-hidden="true" />
            )}
            <h3 className="planning-card-title text-[11px] font-extrabold leading-[1.15] line-clamp-2 break-words min-w-0">
              {card.clientName}
            </h3>
          </div>

          <span
            data-status={
              isPastCard
                ? 'past'
                : cardLife.lifecycle === 'planned'
                  ? 'planned'
                  : 'active'
            }
            className="planning-status-badge px-2 py-[3px] rounded-full text-[9.5px] font-extrabold uppercase tracking-[0.01em] shrink-0 leading-none inline-flex items-center gap-1"
          >
            {isPastCard ? (
              <>
                <Check className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                <span>Trecută</span>
              </>
            ) : cardLife.lifecycle === 'planned' ? (
              <>
                <Clock className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                <span>Plan</span>
              </>
            ) : (
              <>
                <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse shrink-0" aria-hidden="true" />
                <span>Activă</span>
              </>
            )}
          </span>
        </header>

        {/* Card Body with Theme-Adaptive Cartographic Background (Uniform Fixed Row Heights) */}
        <div className="relative z-10 p-2 text-[11px] flex-1 flex flex-col justify-between overflow-hidden">
          {/* OpenStreetMap Tile Layer on Background (Dark-filtered in Dark Mode, Natural in Light Mode) */}
          <div
            className="planning-card-map-tile absolute inset-0 pointer-events-none bg-cover bg-right"
            style={{
              backgroundImage: `url(${osmTileUrl})`,
              backgroundSize: '145%',
              backgroundPosition: '82% 45%',
            }}
          />
          {/* Smooth Left-to-Right Readability Mask over Map Tile */}
          <div className="absolute inset-0 pointer-events-none planning-card-map-mask" />

          {/* Row 1: Cargo Spec (Fixed 26px height) + Explicit LDM & Tonnage Pills (Fixed 20px height) */}
          <div className="relative z-10 space-y-1">
            <div className="planning-card-cargo font-semibold flex items-start gap-1 text-[10.5px] leading-[1.15] h-[26px] overflow-hidden">
              <Layers className="w-3.5 h-3.5 planning-card-icon shrink-0 mt-0.5" />
              <span className="line-clamp-2 break-words">{card.cargoSpec}</span>
            </div>
            <div className="flex items-center justify-between gap-1.5 h-[20px]">
              <span
                className="planning-pill-ldm px-1.5 py-0.5 rounded-md font-extrabold tabular-nums text-[10px] leading-none shrink-0"
                title="Metri liniari de podea ocupați în semiremorcă (din 13.6 LDM)"
              >
                {card.ldm.toFixed(1)} LDM
              </span>
              <span
                className="planning-pill-tons px-1.5 py-0.5 rounded-md font-extrabold tabular-nums text-[10px] leading-none shrink-0"
                title="Greutate brută partidă marfă (Tone)"
              >
                {card.weightTons.toFixed(1)} T
              </span>
            </div>
          </div>

          {/* Row 2: Full Route (Clickable Google Maps Stops) + Distance + Temperature */}
          <div className="planning-card-divider relative z-10 pt-1 space-y-0.5">
            <div className="planning-card-route flex items-center gap-1 font-extrabold text-[11px] leading-tight h-[16px] min-w-0">
              <a
                href={routeDirectionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                title={`Deschide traseul ${card.routeLabel} în Google Maps`}
                aria-label={`Deschide traseul ${card.routeLabel} în Google Maps`}
                className="shrink-0 hover:scale-110 transition"
              >
                <MapPin className="w-3 h-3 planning-card-icon shrink-0" />
              </a>
              <div className="flex items-center gap-0.5 min-w-0 overflow-hidden">
                {routeStops.length > 0 ? (
                  routeStops.map((stop, sIdx) => (
                    <React.Fragment key={`${card.id}-stop-${sIdx}`}>
                      {sIdx > 0 && <span className="shrink-0 opacity-75">→</span>}
                      <a
                        href={buildGoogleMapsPlaceUrl(stop)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        title={`Deschide adresa ${stop} direct în Google Maps`}
                        className="truncate hover:underline decoration-1 underline-offset-2 cursor-pointer"
                      >
                        {stop}
                      </a>
                    </React.Fragment>
                  ))
                ) : (
                  <span className="truncate">{card.routeLabel}</span>
                )}
              </div>
            </div>
            <div className="flex items-center justify-between gap-1.5 whitespace-nowrap tabular-nums text-[9.5px] min-h-[18px] pt-0.5">
              <span
                className="planning-card-km font-bold truncate tracking-[-0.015em]"
                title={card.kmDist}
              >
                {card.kmDist}
              </span>
              <span className="planning-card-temp font-extrabold flex items-center gap-0.5 shrink-0">
                <ThermometerSnowflake className="w-3 h-3 planning-card-icon shrink-0" />
                {card.tempCelsius > 0 ? `+${card.tempCelsius}` : card.tempCelsius}°C
              </span>
            </div>
          </div>

          {/* Row 3: Footer with BOTH Authentic Euro-Romanian License Plates (`Cap Tractor + Remorcă`) + Driver Name */}
          <footer className="planning-card-divider relative z-10 pt-1 space-y-1">
            <div className="flex items-center gap-0.5 whitespace-nowrap h-[17px]">
              {isTwoPlateAssembly && (
                <>
                  {renderEuroRoPlate(tractorPlate, true)}
                  <span className="planning-card-plus text-[9px] font-black leading-none">
                    +
                  </span>
                </>
              )}
              {renderEuroRoPlate(card.trailerId, true)}
            </div>
            <div className="flex items-center justify-between h-[18px]">
              <span className="planning-driver-chip text-[10px] font-bold truncate px-1.5 py-0.5 rounded-md w-full">
                Șofer: {card.driverName}
              </span>
            </div>
          </footer>
        </div>
      </article>
    );
  };

  // Render a Grouped Trip Card (`TRIP-0001` combining multi-client groupage orders for one truck/route)
  const renderTripGroupCard = (trip: PlanningTripGroup) => {
    const primaryCard = trip.primaryCard;
    const osmTileUrl =
      trip.lastStop.includes('Viena') || trip.fullStops.includes('Viena')
        ? 'https://tile.openstreetmap.org/8/139/88.png'
        : trip.lastStop.includes('München') || trip.lastStop.includes('Stuttgart')
          ? 'https://tile.openstreetmap.org/8/136/88.png'
          : trip.lastStop.includes('Frankfurt') || trip.lastStop.includes('Köln')
            ? 'https://tile.openstreetmap.org/8/133/86.png'
            : 'https://tile.openstreetmap.org/8/131/84.png';

    const isDropHovered =
      !isDriverView &&
      hoveredCardId === primaryCard.id &&
      (dragPayload?.kind === 'TRUCK' ||
        (dragPayload?.kind === 'CARD' && dragPayload.id !== primaryCard.id));
    const isPastTrip = trip.lifecycle === 'past';
    const isTwoPlateAssembly =
      trip.tractorPlate !== trip.trailerId && trip.tractorPlate !== '—';
    const dirMeta = TRIP_DIRECTION_META[trip.tripType];
    const hgvProfile = resolveHgvVehicleProfile(trip.trailer?.totalLdm ?? 13.6).isHgv;
    const tripGoogleMapsUrl = buildGoogleMapsDirectionsUrl(
      trip.firstStop || 'Oradea',
      trip.lastStop || trip.firstStop || 'Oradea',
      trip.intermediateStops,
      { hgv: hgvProfile }
    );
    const hasJustCreated = trip.cards.some((c) => c.id === lastCreatedCardId);

    return (
      <article
        key={trip.tripKey}
        data-trip-number={trip.tripNumber}
        data-card-id={primaryCard.id}
        data-card-theme={primaryCard.colorTheme}
        data-card-lifecycle={trip.lifecycle}
        draggable={!isDriverView}
        onDragStart={(e) => {
          if (isDriverView) return;
          e.stopPropagation();
          setDragPayload({ kind: 'CARD', id: primaryCard.id });
        }}
        onDragEnd={() => {
          if (isDriverView) return;
          setDragPayload(null);
          setHoveredCellKey(null);
          setHoveredCardId(null);
        }}
        onDragOver={(e) => {
          if (isDriverView) return;
          if (
            dragPayload?.kind === 'TRUCK' ||
            (dragPayload?.kind === 'CARD' && dragPayload.id !== primaryCard.id)
          ) {
            e.preventDefault();
            e.stopPropagation();
            setHoveredCardId(primaryCard.id);
          }
        }}
        onDragLeave={() => !isDriverView && setHoveredCardId(null)}
        onDrop={(e) => !isDriverView && handleDropOnCard(e, primaryCard)}
        onClick={(e) => {
          e.stopPropagation();
          setSelectedTripDetailKey(trip.tripKey);
        }}
        className={`planning-trip-card relative rounded-2xl ${
          isDriverView ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
        } overflow-hidden select-none min-h-[208px] w-full flex flex-col ${
          isPastTrip ? 'border-dashed border-2' : ''
        } ${isDropHovered ? 'ring-2 ring-[#0A84FF] scale-[1.02]' : ''} ${
          hasJustCreated ? 'ring-2 ring-[#30D158] shadow-lg shadow-[#30D158]/25' : ''
        }`}
      >
        {/* Top Trip Strip: Nr. Trip + Status */}
        <header
          className="planning-card-header relative z-10 px-2 h-[34px] shrink-0 flex items-center justify-between gap-1.5"
          title={`${trip.tripNumber} (${dirMeta.label}) · ${trip.clientNames.join(', ')}`}
        >
          <span className="planning-card-title text-[11px] font-black tracking-tight tabular-nums truncate">
            {trip.tripNumber}
          </span>

          <span
            data-status={
              isPastTrip
                ? 'past'
                : trip.lifecycle === 'planned'
                  ? 'planned'
                  : 'active'
            }
            className="planning-status-badge px-1.5 py-[2.5px] rounded-full text-[9px] font-extrabold uppercase tracking-[0.01em] shrink-0 leading-none inline-flex items-center gap-1"
          >
            {isPastTrip ? (
              <>
                <Check className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                <span>Trecut</span>
              </>
            ) : trip.lifecycle === 'planned' ? (
              <>
                <Clock className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                <span>Plan</span>
              </>
            ) : (
              <>
                <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse shrink-0" aria-hidden="true" />
                <span>Activ</span>
              </>
            )}
          </span>
        </header>

        {/* Body with Map Background */}
        <div className="relative z-10 p-2 text-[11px] flex-1 flex flex-col justify-between overflow-hidden">
          <div
            className="planning-card-map-tile absolute inset-0 pointer-events-none bg-cover bg-right"
            style={{
              backgroundImage: `url(${osmTileUrl})`,
              backgroundSize: '145%',
              backgroundPosition: '82% 45%',
            }}
          />
          <div className="absolute inset-0 pointer-events-none planning-card-map-mask" />

          {/* Row 1: Clients/Cargo Count (full width, never truncated) + Client Summary + LDM · Tip · Tonnage */}
          <div className="relative z-10 space-y-1">
            <div
              className="planning-card-cargo font-extrabold text-[10px] leading-tight whitespace-nowrap truncate"
              title={`${trip.clientCount} ${trip.clientCount === 1 ? 'client' : 'clienți'} · ${trip.cargoCount} ${trip.cargoCount === 1 ? 'marfă' : 'mărfuri'}`}
            >
              {trip.clientCount} {trip.clientCount === 1 ? 'client' : 'clienți'} ·{' '}
              {trip.cargoCount} {trip.cargoCount === 1 ? 'marfă' : 'mărfuri'}
            </div>
            <div
              className="planning-card-cargo text-[10px] font-semibold leading-tight truncate opacity-85"
              title={trip.clientNames.join(' · ')}
            >
              {trip.clientNames.join(' · ')}
            </div>
            <div className="flex items-center justify-between gap-1 pt-0.5">
              <span
                className="planning-pill-ldm px-1 py-0.5 rounded-md font-extrabold tabular-nums text-[9.5px] leading-none shrink-0"
                title="Total metri de podea (sumă comenzi din Trip)"
              >
                {trip.totalLdm.toFixed(1)} LDM
              </span>
              <span
                className="px-1 py-[2px] rounded text-[7.5px] font-black uppercase leading-none shrink-0 tracking-tight"
                style={{ backgroundColor: dirMeta.printBg, color: dirMeta.printText }}
                title={`Regim cursă: ${dirMeta.label}`}
              >
                {trip.tripType === 'INTERMEDIARA' ? 'INTERM.' : dirMeta.label}
              </span>
              <span
                className="planning-pill-tons px-1 py-0.5 rounded-md font-extrabold tabular-nums text-[9.5px] leading-none shrink-0"
                title="Total tonaj brut (sumă comenzi din Trip)"
              >
                {trip.totalWeightTons.toFixed(1)} T
              </span>
            </div>
          </div>

          {/* Row 2: First Pickup -> Last Delivery + Stops count */}
          <div className="planning-card-divider relative z-10 pt-1 space-y-0.5">
            <div className="planning-card-route flex items-center gap-1 font-extrabold text-[11px] leading-tight h-[16px] min-w-0">
              <a
                href={tripGoogleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                title={`Deschide coridorul ${trip.fullStops.join(' → ')} în Google Maps`}
                className="shrink-0 hover:scale-110 transition"
              >
                <MapPin className="w-3 h-3 planning-card-icon shrink-0" />
              </a>
              <span className="truncate" title={trip.fullStops.join(' → ')}>
                {trip.firstStop} → {trip.lastStop}
              </span>
              {trip.intermediateStops.length > 0 && (
                <span className="text-[9px] font-bold opacity-75 shrink-0">
                  +{trip.intermediateStops.length}
                </span>
              )}
            </div>
            <div className="flex items-center justify-between gap-1.5 whitespace-nowrap tabular-nums text-[9.5px] min-h-[18px] pt-0.5">
              <span className="planning-card-km font-bold truncate">
                {trip.intermediateStops.length > 0
                  ? `Via ${trip.intermediateStops.join(', ')}`
                  : trip.cards[0]?.kmDist || '—'}
              </span>
              <span className="planning-card-temp font-extrabold flex items-center gap-0.5 shrink-0">
                <ThermometerSnowflake className="w-3 h-3 planning-card-icon shrink-0" />
                {trip.minTempCelsius === trip.maxTempCelsius
                  ? `${trip.minTempCelsius > 0 ? `+${trip.minTempCelsius}` : trip.minTempCelsius}°C`
                  : `${trip.minTempCelsius}°/+${trip.maxTempCelsius}°`}
              </span>
            </div>
          </div>

          {/* Row 3: Ansamblu Plates + 1 or 2 Drivers */}
          <footer className="planning-card-divider relative z-10 pt-1 space-y-1">
            <div className="flex items-center gap-[3px] whitespace-nowrap h-[16px] overflow-hidden">
              {isTwoPlateAssembly && (
                <>
                  {renderEuroRoPlate(trip.tractorPlate, true)}
                  <span className="planning-card-plus text-[8.5px] font-black leading-none shrink-0">
                    +
                  </span>
                </>
              )}
              {renderEuroRoPlate(trip.trailerId, true)}
            </div>
            <div className="flex items-center justify-between h-[18px]">
              <span
                className="planning-driver-chip text-[10px] font-bold truncate px-1.5 py-0.5 rounded-md w-full"
                title={trip.driversLabel}
              >
                {trip.driver2Name ? `Echipaj: ${trip.driversLabel}` : `Șofer: ${trip.driver1Name}`}
              </span>
            </div>
          </footer>
        </div>
      </article>
    );
  };

  const decisionOrder = decisionOrderId
    ? unassignedOrders.find((o) => o.id === decisionOrderId)
    : undefined;

  const handleConfirmFromDecision = (order: CargoOrder, trailerId: string) => {
    const tr = trailers.find((x) => x.id === trailerId);
    if (!tr) return;
    const dayFound = WEEK_DAYS.findIndex((d) =>
      order.loadingWindow.toLowerCase().startsWith(d.label.toLowerCase())
    );
    const preferredDayIdx = dayFound >= 0 ? dayFound : undefined;
    const hourMatch = order.loadingWindow.match(/(\d{2}):/);
    const rawHour =
      (hourMatch && HOUR_SLOTS.find((h) => h.startsWith(hourMatch[1]))) ||
      undefined;
    const safeSlot = findFirstFuturePlanningSlot({
      weekOffset,
      preferredDayIndex: preferredDayIdx,
      preferredHourSlot: rawHour,
      isSlotOccupied,
      zdtNow: getRomaniaZonedNow(),
    });
    onAssignOrderToTrailer(
      order.id,
      tr.id,
      safeSlot.dayIndex,
      safeSlot.hourSlot,
      safeSlot.weekOffset
    );
    if (safeSlot.weekOffset !== weekOffset) {
      setWeekOffset(safeSlot.weekOffset);
    }
    setLastCreatedCardId(`card-ord-${order.id}`);
    setDecisionOrderId(null);
    setToastMessage(
      `Comanda ${order.id} (${order.fromCity} → ${order.toCity}, ${order.ldm} LDM) a fost confirmată pe ${tr.id}. Capacitatea s-a actualizat pe segmentele traseului.`
    );
  };

  return (
    <div className="space-y-4">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="px-4 py-2.5 rounded-full shadow-lg text-xs sm:text-sm font-bold flex items-center justify-between gap-3 border border-[#0284c7]"
          style={{ backgroundColor: '#0A84FF', color: '#ffffff' }}
        >
          <span style={{ color: '#ffffff' }}>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="px-3 py-1 rounded-full text-xs font-extrabold shadow-xs cursor-pointer shrink-0"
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
          onConfirm={handleConfirmFromDecision}
          onAdjustBulkhead={onUpdateBulkhead}
          onClose={() => setDecisionOrderId(null)}
        />
      )}

      {/* MAIN WORKSPACE: Full-Width 7-Day Grid on Top + 2-Column Pending Orders & Trucks Dock Below */}
      <div className="flex flex-col gap-4 items-stretch">
        {/* TOP FULL-WIDTH 7-DAY CALENDAR */}
        <div className="w-full space-y-4">
          {/* Planning Calendar Card — Unified macOS Tahoe Glass Surface */}
          <div className="tahoe-glass rounded-[26px] overflow-hidden">
            {/* Top Header Bar — Clean single-row toolbar on Desktop, compact 2-row layout on Mobile */}
            <div className="planning-toolbar-header px-3.5 sm:px-5 py-2.5 sm:py-3 text-white flex flex-col sm:flex-row sm:flex-wrap lg:flex-nowrap items-stretch sm:items-center justify-between gap-2.5">
              <div className="flex items-center justify-between sm:justify-start gap-1.5 sm:gap-3 min-w-0">
                <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
                  <Calendar
                    className="w-4 h-4 text-[#64D2FF] shrink-0 hidden sm:block"
                    aria-hidden="true"
                  />
                  <h1 className="text-[13.5px] sm:text-lg font-extrabold tracking-tight uppercase text-white whitespace-nowrap shrink-0">
                    {horizonMeta.monthYearTitle}
                  </h1>

                  <div className="flex items-center tahoe-btn-secondary rounded-full px-0.5 sm:px-1 py-0.5 text-[11px] sm:text-xs font-bold text-white shrink-0">
                    <button
                      type="button"
                      onClick={() => setWeekOffset((w) => Math.max(0, w - 1))}
                      disabled={weekOffset === 0}
                      aria-label="Săptămâna anterioară"
                      className="p-1 rounded-full hover:bg-white/10 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed transition"
                    >
                      <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </button>
                    <span className="sm:hidden px-1 tabular-nums whitespace-nowrap">
                      {weekMeta.rangeLabel.replace(/\s+\d{4}$/, '')}
                    </span>
                    <span className="hidden sm:inline px-2 tabular-nums whitespace-nowrap">
                      {horizonMeta.rangeLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => setWeekOffset((w) => w + 1)}
                      aria-label="Săptămâna următoare"
                      className="p-1 rounded-full hover:bg-white/10 cursor-pointer transition"
                    >
                      <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </button>
                  </div>

                  {isUltraWideViewport && (
                    <div
                      role="group"
                      aria-label="Interval săptămâni afișate"
                      className="tps-segmented-control hidden lg:inline-flex items-center gap-0.5 rounded-full border border-white/15 shrink-0"
                    >
                      <button
                        type="button"
                        data-testid="planning-span-1w-btn"
                        aria-pressed={calendarWeeksPref === 1}
                        onClick={() => setCalendarWeeksPref(1)}
                        className={`tps-segmented-item px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer border border-transparent ${
                          calendarWeeksPref === 1
                            ? 'text-white'
                            : 'text-white/70 hover:text-white'
                        }`}
                      >
                        1 săpt.
                      </button>
                      <button
                        type="button"
                        data-testid="planning-span-2w-btn"
                        aria-pressed={calendarWeeksPref === 2}
                        onClick={() => setCalendarWeeksPref(2)}
                        className={`tps-segmented-item px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer border border-transparent ${
                          calendarWeeksPref === 2
                            ? 'text-white'
                            : 'text-white/70 hover:text-white'
                        }`}
                      >
                        2 săpt. (14 zile)
                      </button>
                    </div>
                  )}

                  {weekOffset > 0 && (
                    <button
                      type="button"
                      onClick={() => setWeekOffset(0)}
                      className="hidden md:inline-flex px-2.5 py-1 rounded-full tahoe-btn-secondary text-[11px] font-bold text-[#64D2FF] cursor-pointer whitespace-nowrap"
                    >
                      Săpt. curentă
                    </button>
                  )}
                </div>

                {!isDriverView && (
                  <button
                    type="button"
                    onClick={() => openQuickCreateModal()}
                    className="sm:hidden px-3 py-1.5 rounded-full tahoe-btn-primary text-[11px] font-extrabold text-white inline-flex items-center gap-1 shadow-md transition cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Cursă</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 min-w-0">
                {/* Segmented View Mode: Trip-uri Grupate | Curse Individuale */}
                <div
                  role="group"
                  aria-label="Mod afișare planificare"
                  className="tps-segmented-control inline-flex items-center gap-1 rounded-full border border-white/15 shrink-0"
                >
                  <button
                    type="button"
                    data-testid="planning-mode-trips-btn"
                    aria-pressed={planningViewMode === 'trips'}
                    onClick={() => setPlanningViewMode('trips')}
                    className={`tps-segmented-item px-2.5 sm:px-3 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer border border-transparent ${
                      planningViewMode === 'trips'
                        ? 'text-white'
                        : 'text-white/70 hover:text-white'
                    }`}
                  >
                    Trip-uri ({weekTripsAll.length})
                  </button>
                  <button
                    type="button"
                    data-testid="planning-mode-orders-btn"
                    aria-pressed={planningViewMode === 'orders'}
                    onClick={() => setPlanningViewMode('orders')}
                    className={`tps-segmented-item px-2.5 sm:px-3 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer border border-transparent ${
                      planningViewMode === 'orders'
                        ? 'text-white'
                        : 'text-white/70 hover:text-white'
                    }`}
                  >
                    Curse ({weekFilterCounts.all})
                  </button>
                </div>

                {/* Segmented Filter: Toate | Active | Trecute */}
                <div
                  role="group"
                  aria-label="Filtru stare curse în calendar"
                  className="tps-segmented-control w-full grid grid-cols-3 sm:w-auto sm:inline-flex items-center gap-1 rounded-full border border-white/15"
                >
                  <button
                    type="button"
                    aria-pressed={cardStatusFilter === 'all'}
                    onClick={() => setCardStatusFilter('all')}
                    className={`tps-segmented-item min-w-0 px-2 sm:px-3 py-1.5 sm:py-1 rounded-full text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center whitespace-nowrap cursor-pointer border border-transparent ${
                      cardStatusFilter === 'all'
                        ? 'text-white'
                        : 'text-white/70 hover:text-white'
                    }`}
                  >
                    <span className="truncate">Toate ({weekFilterCounts.all})</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={cardStatusFilter === 'active'}
                    onClick={() => setCardStatusFilter('active')}
                    className={`tps-segmented-item min-w-0 px-2 sm:px-3 py-1.5 sm:py-1 rounded-full text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap cursor-pointer border border-transparent ${
                      cardStatusFilter === 'active'
                        ? 'text-white'
                        : 'text-white/70 hover:text-white'
                    }`}
                  >
                    <Radio className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">Active ({weekFilterCounts.active})</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={cardStatusFilter === 'past'}
                    onClick={() => setCardStatusFilter('past')}
                    className={`tps-segmented-item min-w-0 px-2 sm:px-3 py-1.5 sm:py-1 rounded-full text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap cursor-pointer border border-transparent ${
                      cardStatusFilter === 'past'
                        ? 'text-white'
                        : 'text-white/70 hover:text-white'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">Trecute ({weekFilterCounts.past})</span>
                  </button>
                </div>

                {!isDriverView && (
                  <button
                    type="button"
                    onClick={() => openQuickCreateModal()}
                    className="hidden sm:inline-flex px-4 py-1.5 rounded-full tahoe-btn-primary text-xs font-extrabold text-white items-center gap-1.5 shadow-md transition cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Cursă nouă</span>
                  </button>
                )}
              </div>
            </div>

            {/* Mobile Day Selector Bar (Visible on Mobile/Tablet `< lg` — all 7 days fit on 1 row on mobile) */}
            <div className="tps-subtab-scroller lg:hidden grid grid-cols-7 gap-1 p-2 sm:flex sm:items-center sm:gap-1.5 sm:flex-nowrap sm:overflow-x-auto no-scrollbar sm:p-3 border-b border-white/10">
              {weekMeta.days.map((d, idx) => {
                const dayCards = scopedCards.filter(
                  (c) =>
                    (c.weekOffset ?? 0) === weekOffset &&
                    c.dayIndex === idx &&
                    matchesCardFilter(c)
                );
                const totalLdm = dayCards.reduce((s, c) => s + c.ldm, 0);
                return (
                  <button
                    key={d.isoDate}
                    type="button"
                    aria-pressed={mobileDayIdx === idx}
                    onClick={(e) => {
                      setMobileDayIdx(idx);
                      setShowMobileEmptyPastSlots(false);
                      e.currentTarget.scrollIntoView({
                        block: 'nearest',
                        inline: 'center',
                      });
                    }}
                    className={`min-w-0 w-full sm:w-auto px-0.5 py-1.5 sm:px-3.5 sm:py-2 rounded-2xl sm:rounded-full text-xs font-bold whitespace-nowrap sm:shrink-0 transition cursor-pointer border ${
                      mobileDayIdx === idx
                        ? 'bg-[#0A84FF] border-[#0A84FF] text-white shadow'
                        : d.isPastDay
                          ? 'tahoe-card-inner border-transparent text-white/45'
                          : 'tahoe-card-inner border-transparent text-white/85'
                    }`}
                  >
                    {/* Compact 7-column mobile day pill (`< 640px`) */}
                    <div className="sm:hidden flex flex-col items-center justify-center leading-none">
                      <span className="text-[9.5px] font-extrabold uppercase tracking-tight opacity-85">
                        {d.short}
                      </span>
                      <span className="text-[13px] font-black tabular-nums leading-tight mt-0.5 inline-flex items-center gap-0.5">
                        {d.dayNum}
                        {getHolidaysForDate(d.isoDate).length > 0 && (
                          <span
                            title={formatHolidayTooltip(
                              getHolidaysForDate(d.isoDate)
                            )}
                            className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0"
                          />
                        )}
                      </span>
                      <span
                        className={`text-[8.5px] font-extrabold tabular-nums mt-0.5 px-1 rounded-full ${
                          d.isToday
                            ? mobileDayIdx === idx
                              ? 'bg-white/25 text-white'
                              : 'bg-[#30D158] text-white'
                            : 'opacity-80'
                        }`}
                      >
                        {d.isToday
                          ? 'AZI'
                          : totalLdm > 0
                            ? `${totalLdm.toFixed(1)}m`
                            : '—'}
                      </span>
                    </div>

                    {/* Tablet (`640px–1023px`) day pill */}
                    <div className="hidden sm:block">
                      <div className="flex items-center gap-1">
                        <span>
                          {d.short} {d.dayNum}
                        </span>
                        {d.isToday && (
                          <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black bg-[#30D158] text-white">
                            AZI
                          </span>
                        )}
                        {getHolidaysForDate(d.isoDate).length > 0 && (
                          <span
                            title={formatHolidayTooltip(
                              getHolidaysForDate(d.isoDate)
                            )}
                            className="px-1 py-0.5 rounded-full text-[8.5px] font-extrabold bg-amber-500/20 text-amber-300 border border-amber-400/35 leading-none"
                          >
                            {Array.from(
                              new Set(
                                getHolidaysForDate(d.isoDate).map(
                                  (h) => h.countryCode
                                )
                              )
                            )
                              .slice(0, 2)
                              .join('/')}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] opacity-80 tabular-nums">
                        {totalLdm.toFixed(1)} LDM
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Mobile Day Cards List (`< lg`) — Order-based positions (#1..#11), auto-collapses empty slots on completed past days */}
            <div className="lg:hidden divide-y divide-white/10">
              {(() => {
                const mobileDayMeta =
                  weekMeta.days[mobileDayIdx] || weekMeta.days[0];
                const slotEntries = HOUR_SLOTS.map((hour) => {
                  const isMobileSlotPast = isPlanningSlotInPast(
                    mobileDayMeta.isoDate,
                    hour,
                    roClock.zdt
                  );
                  const cellTrips =
                    planningViewMode === 'trips'
                      ? weekTripsAll.filter(
                          (t) =>
                            t.dayIndex === mobileDayIdx &&
                            t.primaryCard.hourSlot === hour &&
                            matchesTripFilter(t)
                        )
                      : [];
                  const cellCards =
                    planningViewMode === 'orders'
                      ? scopedCards.filter(
                          (c) =>
                            (c.weekOffset ?? 0) === weekOffset &&
                            c.dayIndex === mobileDayIdx &&
                            c.hourSlot === hour &&
                            matchesCardFilter(c)
                        )
                      : [];
                  const isCellEmpty =
                    planningViewMode === 'trips'
                      ? cellTrips.length === 0
                      : cellCards.length === 0;
                  return {
                    hour,
                    isMobileSlotPast,
                    cellTrips,
                    cellCards,
                    isCellEmpty,
                  };
                });

                const emptyPastSlots = isDriverView
                  ? []
                  : slotEntries.filter(
                      (entry) => entry.isCellEmpty && entry.isMobileSlotPast
                    );
                const visibleEntries = isDriverView
                  ? slotEntries.filter((entry) => !entry.isCellEmpty)
                  : showMobileEmptyPastSlots
                    ? slotEntries
                    : slotEntries.filter(
                        (entry) => !(entry.isCellEmpty && entry.isMobileSlotPast)
                      );

                return (
                  <>
                    {!isDriverView && emptyPastSlots.length > 0 && (
                      <button
                        type="button"
                        aria-expanded={showMobileEmptyPastSlots}
                        onClick={() =>
                          setShowMobileEmptyPastSlots((prev) => !prev)
                        }
                        className="w-full px-3.5 py-2.5 bg-white/[0.02] hover:bg-white/[0.05] text-[11px] font-semibold text-white/55 flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="tabular-nums truncate">
                          {emptyPastSlots.length === 1
                            ? `1 poziție liberă din ziua încheiată (${formatPlanningOrderPosition(emptyPastSlots[0].hour)})`
                            : `${emptyPastSlots.length} poziții libere din ziua încheiată (#${getPlanningOrderNumber(emptyPastSlots[0].hour)}–#${getPlanningOrderNumber(emptyPastSlots[emptyPastSlots.length - 1].hour)})`}
                        </span>
                        <span className="text-[#64D2FF] font-bold shrink-0">
                          {showMobileEmptyPastSlots ? 'Ascunde' : 'Afișează'}
                        </span>
                      </button>
                    )}

                    {visibleEntries.length === 0 && (
                      <div className="px-4 py-6 text-center text-xs text-white/55">
                        Nu există curse programate pentru {mobileDayMeta.label} ({mobileDayMeta.date}).
                      </div>
                    )}

                    {visibleEntries.map(
                      ({ hour, isMobileSlotPast, cellTrips, cellCards, isCellEmpty }) => (
                        <div
                          key={hour}
                          onClick={() => {
                            if (isDriverView || !isCellEmpty) return;
                            if (isMobileSlotPast) {
                              setToastMessage(
                                `Ziua ${mobileDayMeta.label} (${mobileDayMeta.date}) este deja încheiată. Selectează ziua de azi sau o zi următoare pentru o cursă nouă.`
                              );
                              return;
                            }
                            setQcError(null);
                            setQuickCreateCell({
                              weekOffset,
                              dayIndex: mobileDayIdx,
                              hourSlot: hour,
                            });
                          }}
                          className="p-3 flex items-start gap-3 hover:bg-white/5 transition"
                        >
                          <div className="flex-1 space-y-2 min-w-0">
                            {planningViewMode === 'trips'
                              ? cellTrips.map((t) => renderTripGroupCard(t))
                              : cellCards.map((c) => renderCellCard(c))}
                            {!isDriverView && isCellEmpty && !isMobileSlotPast && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setQcError(null);
                                  setQuickCreateCell({
                                    weekOffset,
                                    dayIndex: mobileDayIdx,
                                    hourSlot: hour,
                                  });
                                }}
                                className="w-full min-h-[38px] py-2 rounded-full border border-dashed border-white/20 text-[11px] font-semibold text-white/60 hover:text-[#64D2FF] hover:border-[#0A84FF] flex items-center justify-center gap-1 cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" /> Creare rapidă · {formatPlanningOrderPosition(hour)}
                              </button>
                            )}
                            {!isDriverView && isCellEmpty && isMobileSlotPast && (
                              <div className="text-[11px] text-white/35 text-center py-1 tabular-nums">
                                {formatPlanningOrderPosition(hour)} · zi încheiată
                              </div>
                            )}
                          </div>
                        </div>
                      )
                    )}
                  </>
                );
              })()}
            </div>

            {/* Desktop Calendar Grid (`lg:block`) — 7 zile standard, 14 zile (2 săptămâni) automat pe Ultra-Wide */}
            <div className="hidden lg:block overflow-x-auto">
              <table
                data-planning-weeks={showTwoWeeks ? 2 : 1}
                className={`w-full border-collapse table-fixed ${
                  showTwoWeeks ? 'min-w-[2160px]' : 'min-w-[1040px]'
                }`}
              >
                <thead>
                  {showTwoWeeks && (
                    <tr className="border-b border-white/15 bg-white/[0.04]">
                      <th
                        colSpan={7}
                        className="py-1.5 px-3 text-left text-[11px] font-extrabold uppercase tracking-wider text-white/85"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded-full bg-[#0A84FF]/20 text-[#64D2FF] border border-[#0A84FF]/40 text-[10px]">
                              SĂPT. 1
                            </span>
                            <span>{weekMeta.rangeLabel}</span>
                          </span>
                          <span className="text-[10.5px] font-bold text-white/60 tabular-nums">
                            {weekTripsAll.filter((t) => t.weekOffset === weekOffset).length} trip-uri ·{' '}
                            {weekCardsAll
                              .filter((c) => (c.weekOffset ?? 0) === weekOffset)
                              .reduce((acc, c) => acc + c.ldm, 0)
                              .toFixed(1)}{' '}
                            LDM
                          </span>
                        </div>
                      </th>
                      <th
                        colSpan={7}
                        className="py-1.5 px-3 text-left text-[11px] font-extrabold uppercase tracking-wider text-white/85 border-l-2 border-l-[#0A84FF]/55 bg-[#0A84FF]/[0.05]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/35 text-[10px]">
                              SĂPT. 2
                            </span>
                            <span>{nextWeekMeta.rangeLabel}</span>
                          </span>
                          <span className="text-[10.5px] font-bold text-white/60 tabular-nums">
                            {(() => {
                              const w2Trips = weekTripsAll.filter(
                                (t) => t.weekOffset === weekOffset + 1
                              ).length;
                              const w2Ldm = weekCardsAll
                                .filter((c) => (c.weekOffset ?? 0) === weekOffset + 1)
                                .reduce((acc, c) => acc + c.ldm, 0);
                              return w2Trips > 0 || w2Ldm > 0
                                ? `${w2Trips} trip-uri · ${w2Ldm.toFixed(1)} LDM`
                                : 'Disponibilă · planificare directă';
                            })()}
                          </span>
                        </div>
                      </th>
                    </tr>
                  )}
                  <tr className="border-b border-white/15 bg-white/[0.03]">
                    {visibleDaySlots.map((day) => {
                      const dayCards = scopedCards.filter(
                        (c) =>
                          (c.weekOffset ?? 0) === day.weekOffset &&
                          c.dayIndex === day.dayIndex &&
                          matchesCardFilter(c)
                      );
                      const sumTons = dayCards.reduce(
                        (acc, c) => acc + c.weightTons,
                        0
                      );
                      const sumLdm = dayCards.reduce((acc, c) => acc + c.ldm, 0);
                      return (
                        <th
                          key={day.isoDate}
                          className={`py-2.5 ${showTwoWeeks ? 'px-1.5' : 'px-2'} text-center border-r border-white/10 last:border-r-0 ${
                            day.isSecondWeekStart
                              ? 'border-l-2 border-l-[#0A84FF]/55'
                              : ''
                          } ${
                            day.isToday
                              ? 'bg-[#0A84FF]/10'
                              : day.isPastDay
                                ? 'opacity-75'
                                : day.isSecondWeek
                                  ? 'bg-[#0A84FF]/[0.02]'
                                  : ''
                          }`}
                        >
                          <div className="flex items-baseline justify-center gap-1.5">
                            <span
                              className={`text-xs font-extrabold uppercase tracking-wide ${
                                day.isToday
                                  ? 'text-[#0A84FF]'
                                  : day.isPastDay
                                    ? 'text-white/45'
                                    : 'text-[#64D2FF]'
                              }`}
                            >
                              {day.short}
                            </span>
                            <span
                              className={`text-base font-black leading-none tabular-nums ${
                                day.isPastDay ? 'text-white/60' : 'text-white'
                              }`}
                            >
                              {day.dayNum}
                            </span>
                            {day.isToday && (
                              <span
                                className="px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider leading-none"
                                style={{ backgroundColor: '#0A84FF', color: '#ffffff' }}
                              >
                                AZI
                              </span>
                            )}
                          </div>
                          {sumLdm > 0 ? (
                            <div className="mt-1 text-[11px] tabular-nums font-extrabold flex items-center justify-center gap-1.5">
                              <span className="text-[#FF9F0A]">
                                {sumTons.toFixed(1)}T
                              </span>
                              <span className="text-white/30">·</span>
                              <span className="text-[#64D2FF]">
                                {sumLdm.toFixed(1)} LDM
                              </span>
                            </div>
                          ) : !day.hasFutureSlots ? (
                            <div className="mt-1 text-[11px] text-white/35 font-semibold">
                              Trecut
                            </div>
                          ) : (
                            <div className="mt-1 text-[11px] text-white/55 font-medium">
                              Disponibil
                            </div>
                          )}
                          {(() => {
                            const dayHolidays = getHolidaysForDate(day.isoDate);
                            if (dayHolidays.length === 0) return null;
                            const uniqueCcs = Array.from(
                              new Set(dayHolidays.map((h) => h.countryCode))
                            );
                            const compactLabel =
                              uniqueCcs.length <= 2
                                ? `${uniqueCcs.join('/')} · ${dayHolidays[0].localName}`
                                : `${uniqueCcs.slice(0, 3).join('/')} +${uniqueCcs.length - 3} UE`;
                            const tooltipText = formatHolidayTooltip(dayHolidays);
                            return (
                              <div
                                data-testid={`planning-holiday-badge-${day.isoDate}`}
                                title={tooltipText}
                                aria-label={tooltipText}
                                className="mt-1 inline-flex max-w-full items-center justify-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 text-[9.5px] font-bold leading-tight text-amber-300"
                              >
                                <AlertCircle className="w-2.5 h-2.5 shrink-0" />
                                <span className="truncate max-w-[110px]">
                                  {compactLabel}
                                </span>
                              </div>
                            );
                          })()}
                        </th>
                      );
                    })}
                  </tr>
                </thead>

                <tbody className="divide-y divide-white/10">
                  {(() => {
                    if (planningViewMode === 'trips') {
                      const activeTripHours = new Set(
                        weekTripsAll
                          .filter(matchesTripFilter)
                          .map((t) => t.primaryCard.hourSlot)
                      );
                      const spareSlot = HOUR_SLOTS.find((h) => !activeTripHours.has(h));
                      const groupedHours = HOUR_SLOTS.filter(
                        (h) =>
                          activeTripHours.has(h) ||
                          (!isDriverView && spareSlot === h)
                      );
                      return groupedHours.length > 0 ? groupedHours : [HOUR_SLOTS[0]];
                    }
                    const activeWeekHours = isDriverView
                      ? HOUR_SLOTS.filter((h) =>
                          weekCardsAll.some(
                            (c) => c.hourSlot === h && matchesCardFilter(c)
                          )
                        )
                      : HOUR_SLOTS;
                    const rowsToRender =
                      isDriverView && activeWeekHours.length === 0
                        ? [HOUR_SLOTS[0]]
                        : activeWeekHours;
                    return rowsToRender;
                  })().map((hour) => (
                    <tr key={hour} className="min-h-[188px]">
                      {/* Day Cells for this Order Row (7 days standard / 14 days on Ultra-Wide) */}
                      {visibleDaySlots.map((day) => {
                        const cellKey = `${day.isoDate}-${hour}`;
                        const isPastSlot = isPlanningSlotInPast(
                          day.isoDate,
                          hour,
                          roClock.zdt
                        );
                        const canAcceptDragDrop =
                          !isDriverView && (dragPayload?.kind === 'CARD' || !isPastSlot);
                        const cellTrips =
                          planningViewMode === 'trips'
                            ? weekTripsAll.filter(
                                (t) =>
                                  t.weekOffset === day.weekOffset &&
                                  t.dayIndex === day.dayIndex &&
                                  t.primaryCard.hourSlot === hour &&
                                  matchesTripFilter(t)
                              )
                            : [];
                        const cellCards =
                          planningViewMode === 'orders'
                            ? scopedCards.filter(
                                (c) =>
                                  (c.weekOffset ?? 0) === day.weekOffset &&
                                  c.dayIndex === day.dayIndex &&
                                  c.hourSlot === hour &&
                                  matchesCardFilter(c)
                              )
                            : [];
                        const isCellEmpty =
                          planningViewMode === 'trips'
                            ? cellTrips.length === 0
                            : cellCards.length === 0;
                        const isHovered = hoveredCellKey === cellKey;

                        return (
                          <td
                            key={cellKey}
                            data-week-offset={day.weekOffset}
                            data-day-index={day.dayIndex}
                            data-order-slot={hour}
                            data-order-num={getPlanningOrderNumber(hour)}
                            onDragOver={(e) => {
                              if (canAcceptDragDrop) {
                                e.preventDefault();
                                setHoveredCellKey(cellKey);
                              }
                            }}
                            onDragLeave={() => !isDriverView && setHoveredCellKey(null)}
                            onDrop={() =>
                              !isDriverView &&
                              handleDropOnCell(day.dayIndex, hour, day.weekOffset)
                            }
                            onClick={() => {
                              if (isDriverView || !isCellEmpty) return;
                              if (isPastSlot) {
                                setToastMessage(
                                  `Ziua ${day.label} (${day.date}) este deja încheiată. Selectează o poziție din ziua de azi sau dintr-o zi următoare ori apasă „+ Cursă nouă”.`
                                );
                                return;
                              }
                              setQcError(null);
                              setQuickCreateCell({
                                weekOffset: day.weekOffset,
                                dayIndex: day.dayIndex,
                                hourSlot: hour,
                              });
                            }}
                            className={`group ${showTwoWeeks ? 'p-1.5' : 'p-2'} align-top border-r border-white/10 last:border-r-0 ${
                              day.isSecondWeekStart
                                ? 'border-l-2 border-l-[#0A84FF]/55'
                                : ''
                            } min-h-[188px] transition ${
                              isDriverView
                                ? 'cursor-default'
                                : isCellEmpty
                                  ? isPastSlot
                                    ? 'cursor-not-allowed bg-black/[0.04]'
                                    : 'cursor-pointer'
                                  : 'cursor-default'
                            } ${
                              isHovered && canAcceptDragDrop
                                ? 'bg-[#0A84FF]/20 ring-2 ring-inset ring-[#0A84FF]'
                                : !isDriverView && !isPastSlot
                                  ? 'hover:bg-white/[0.05]'
                                  : ''
                            } ${day.isSecondWeek && !isHovered ? 'bg-[#0A84FF]/[0.012]' : ''}`}
                          >
                            <div className="space-y-2 min-h-[172px] flex flex-col justify-center">
                              {!isCellEmpty ? (
                                <div className="space-y-2 w-full">
                                  {planningViewMode === 'trips'
                                    ? cellTrips.map((t) => renderTripGroupCard(t))
                                    : cellCards.map((c) => renderCellCard(c))}
                                  {!isDriverView && !isPastSlot && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setQcError(null);
                                        setQuickCreateCell({
                                          weekOffset: day.weekOffset,
                                          dayIndex: day.dayIndex,
                                          hourSlot: hour,
                                        });
                                      }}
                                      className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity w-full flex items-center justify-center py-1.5 rounded-full border border-dashed border-[#0A84FF]/45 text-[10.5px] font-bold text-[#64D2FF] bg-[#0A84FF]/10 hover:bg-[#0A84FF]/20 cursor-pointer"
                                    >
                                      <Plus className="w-3 h-3 mr-1" /> Adaugă cursă ({formatPlanningOrderPosition(hour)})
                                    </button>
                                  )}
                                </div>
                              ) : !isDriverView && !isPastSlot ? (
                                /* Rapid Create Hover Trigger inside Today & Future Empty Cells */
                                <div
                                  className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center py-2.5 rounded-full border border-dashed border-[#0A84FF]/50 text-[11px] font-bold text-[#64D2FF] bg-[#0A84FF]/10"
                                >
                                  <Plus className="w-3.5 h-3.5 mr-1" /> Creare rapidă · {formatPlanningOrderPosition(hour)}
                                </div>
                              ) : isDriverView && day.slotIdx === 3 && hour === HOUR_SLOTS[0] && weekFilterCounts.all === 0 ? (
                                <div className="text-[11px] text-white/45 text-center px-2">
                                  Fără curse programate
                                </div>
                              ) : null}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* BOTTOM 2-COLUMN DOCK: Left = COMENZI ÎN AȘTEPTARE | Right = CAMIOANE & REMORCI (Admin only) */}
        {!isDriverView && (
        <div className="w-full grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* PANEL 1: COMENZI ÎN AȘTEPTARE */}
          <div className="tahoe-glass rounded-[24px] overflow-hidden">
            <div className="planning-toolbar-header px-4 py-3 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-[#64D2FF]" />
                <span className="text-xs font-extrabold uppercase tracking-wider text-white">
                  COMENZI ÎN AȘTEPTARE
                </span>
              </div>
              <button
                type="button"
                onClick={() => openQuickCreateModal()}
                className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                title="Adaugă cursă nouă"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <div className="tps-planning-dock-list p-3 space-y-2.5 max-h-[360px] overflow-y-auto">
              {unassignedOrders.map((order) => (
                <div
                  key={order.id}
                  draggable
                  onDragStart={() =>
                    setDragPayload({ kind: 'PENDING_ORDER', id: order.id })
                  }
                  onDragEnd={() => setDragPayload(null)}
                  onClick={() => {
                    const orderExtras = order as CargoOrder & {
                      palletType?: CargoPalletType;
                    };
                    setQcClient(order.client);
                    setQcFrom(order.fromCity);
                    setQcTo(order.toCity);
                    setQcPickupAddress(order.pickupAddress || '');
                    setQcDeliveryAddress(order.deliveryAddress || '');
                    setQcClientRef(order.clientRef || '');
                    setQcLdm(String(order.ldm));
                    setQcWeight(String(order.weightTons));
                    setQcPallets(String(order.pallets));
                    setQcPalletType(orderExtras.palletType || 'Europallet');
                    setQcTemp(String(order.tempReq));
                    setQcRevenue(String(order.revenueEur));
                    openQuickCreateModal();
                  }}
                  className="p-3 rounded-2xl tahoe-card-inner hover:bg-white/10 border border-rose-500/30 transition cursor-grab active:cursor-grabbing select-none"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-lg bg-[#0A84FF]/20 text-[#64D2FF] font-extrabold text-xs truncate">
                      {order.client}
                    </span>
                    <span className="text-[11px] font-extrabold text-[#FF9F0A] tabular-nums shrink-0">
                      {order.ldm.toFixed(1)} LDM
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-white/75">
                    <span className="flex items-center gap-1 font-semibold text-white truncate">
                      <MapPin className="w-3 h-3 text-[#64D2FF] shrink-0" />
                      {order.fromCity} → {order.toCity}
                    </span>
                    <span className="text-white/60 tabular-nums shrink-0">
                      · {order.pallets} pal · {order.weightTons}T · +{order.tempReq}°C
                    </span>
                  </div>
                  {(order.clientRef || order.pickupAddress || order.deliveryAddress) && (
                    <div className="mt-1 text-[10px] text-white/55 truncate">
                      {[
                        order.clientRef ? `Ref: ${order.clientRef}` : '',
                        order.pickupAddress,
                        order.deliveryAddress,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                  )}
                  {(() => {
                    const bestMatch = rankTrailersForOrder(trailers, order).find(
                      (r) => r.verdict !== 'blocked'
                    );
                    return (
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span
                          className="text-[11px] font-bold truncate inline-flex items-center gap-1 min-w-0"
                          style={{
                            color: bestMatch
                              ? bestMatch.verdict === 'ok'
                                ? '#30D158'
                                : '#FF9F0A'
                              : '#FF453A',
                          }}
                        >
                          {bestMatch ? (
                            <>
                              {bestMatch.verdict === 'ok' ? (
                                <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
                              ) : (
                                <AlertCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
                              )}
                              <span className="truncate">
                                {bestMatch.verdict === 'ok' ? 'Încape pe' : 'Strâmt pe'} {bestMatch.trailerId}
                              </span>
                            </>
                          ) : (
                            <>
                              <XCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span className="truncate">Nu încape pe nicio remorcă</span>
                            </>
                          )}
                        </span>
                        <button
                          type="button"
                          draggable={false}
                          onClick={(e) => {
                            e.stopPropagation();
                            setDecisionOrderId(order.id);
                          }}
                          className="px-2.5 py-1 rounded-full text-[11px] font-extrabold cursor-pointer shrink-0 hover:brightness-110"
                          style={{ backgroundColor: '#0A84FF', color: '#ffffff' }}
                        >
                          Unde o pun?
                        </button>
                      </div>
                    );
                  })()}
                </div>
              ))}
            </div>
          </div>

          {/* BOTTOM PANEL: CAMIOANE / REMORCI (ECHIPE) */}
          <div className="tahoe-glass rounded-[24px] overflow-hidden">
            <div className="planning-toolbar-header px-4 py-3 text-white">
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#64D2FF]" />
                <span className="text-xs font-extrabold uppercase tracking-wider text-white">
                  CAMIOANE & REMORCI (ECHIPE)
                </span>
              </div>
              <p className="text-[11px] text-white/70 mt-0.5">
                Trage un camion peste cursă sau dă click pentru detalii remorcă.
              </p>
            </div>

            <div className="tps-planning-dock-list p-3 space-y-2.5 max-h-[440px] overflow-y-auto">
              {trailers.map((t) => {
                const borderStyle =
                  TRUCK_BORDER_COLORS[t.id] || 'border-l-[#0A84FF]';
                const tractorPlate = t.tractorId.split(' (')[0];
                const isTwoPlates = tractorPlate !== t.id;

                return (
                  <div
                    key={t.id}
                    draggable
                    onDragStart={() =>
                      setDragPayload({ kind: 'TRUCK', id: t.id })
                    }
                    onDragEnd={() => setDragPayload(null)}
                    onClick={() => {
                      setSelectedTrailerDetailId(t.id);
                    }}
                    title={`Click pentru detalii remorcă și Trip-uri alocate (${t.id})`}
                    data-testid={`trailer-team-row-${t.id.replace(/\s+/g, '-')}`}
                    className={`p-3 rounded-2xl tahoe-card-inner hover:bg-white/10 border border-white/10 border-l-4 ${borderStyle} flex items-center justify-between gap-2 transition cursor-pointer select-none`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isTwoPlates && (
                            <>
                              {renderEuroRoPlate(tractorPlate, true)}
                              <span className="text-[10px] font-black text-white/55">
                                +
                              </span>
                            </>
                          )}
                          {renderEuroRoPlate(t.id, true)}
                          <span className="text-xs font-extrabold text-white truncate">
                            {t.driver1.name}
                          </span>
                        </div>
                        <div className="text-[10px] font-bold text-white/55 uppercase">
                          {t.driver2 ? 'Echipaj (2 Șoferi)' : '1 Șofer'} ·{' '}
                          <span className="text-[#30D158] tabular-nums">
                            {t.freeLdm.toFixed(1)}m liberi
                          </span>
                        </div>
                      </div>
                    </div>

                    <span
                      className="w-6 h-6 rounded-full bg-white/10 text-white/75 flex items-center justify-center shrink-0"
                      aria-hidden="true"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                );
              })}

              {(idleTrailers.length > 0 || idleTractors.length > 0) && (
                <div className="tps-planning-dock-span-full pt-2 space-y-2">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-white/60">
                    Restul flotei · fără cursă alocată
                  </div>
                  <div className="text-[11px] text-white/55">
                    Remorci ({idleTrailers.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {idleTrailers.map((v) => (
                      <span key={v.plate} title={`${v.brand} · ${v.company}`}>
                        {renderEuroRoPlate(v.plate, true)}
                      </span>
                    ))}
                  </div>
                  <div className="text-[11px] text-white/55">
                    Capete tractor ({idleTractors.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {idleTractors.map((v) => (
                      <span key={v.plate} title={`${v.brand} · ${v.company}`}>
                        {renderEuroRoPlate(v.plate, true)}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
        )}
      </div>

      {/* MODAL: DETALII COMPLETE CURSĂ / COMANDĂ DIN PLANNING */}
      {selectedCardDetail && (() => {
        const knownDetailTrailer = trailers.find(
          (t) => t.id === selectedCardDetail.trailerId
        );
        const detailMapTrip = buildSingleCardMapTrip(
          selectedCardDetail,
          trailers,
          roClock.zdt
        );
        const detailTrailer: TrailerUnit = detailMapTrip.trailer;
        const detailTractorPlate =
          selectedCardDetail.tractorPlate ??
          detailTrailer.tractorId.split(' (')[0];
        const detailIsTwoPlates = detailTractorPlate !== detailTrailer.id;
        const estRevenueEur = isDriverView
          ? 0
          : selectedCardDetail.revenueEur ?? Math.round(selectedCardDetail.ldm * 210 + 180);
        const estCostEur = isDriverView ? 0 : Math.round(selectedCardDetail.ldm * 65 + 70);
        const estProfitEur = estRevenueEur - estCostEur;
        const modalStops = splitRouteStops(selectedCardDetail.routeLabel);
        const modalProfile = resolveHgvVehicleProfile(detailTrailer.totalLdm);
        const modalDirectionsUrl = buildGoogleMapsDirectionsUrl(
          detailMapTrip.routeDef.checkpoints[0]
            ? `${detailMapTrip.routeDef.checkpoints[0].city}, ${detailMapTrip.routeDef.checkpoints[0].country}`
            : modalStops[0] || 'Oradea',
          detailMapTrip.routeDef.checkpoints[detailMapTrip.routeDef.checkpoints.length - 1]
            ? `${detailMapTrip.routeDef.checkpoints[detailMapTrip.routeDef.checkpoints.length - 1].city}, ${detailMapTrip.routeDef.checkpoints[detailMapTrip.routeDef.checkpoints.length - 1].country}`
            : modalStops[modalStops.length - 1] || 'Oradea',
          detailMapTrip.routeDef.checkpoints
            .slice(1, -1)
            .map((cp) => `${cp.city}, ${cp.country}`),
          { hgv: modalProfile.isHgv }
        );
        const driverCmrStatusLabel =
          cmrStatusLookup?.(selectedCardDetail) || 'CMR Activ';
        const applySelectedCardUpdate = (patch: Partial<HourlyPlanningCard>) => {
          const updated: HourlyPlanningCard = {
            ...selectedCardDetail,
            ...patch,
          };
          setSelectedCardDetail(updated);
          setCards((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
          onUpdateCardSync?.(updated);
        };

        return (
          <div
            onClick={() => setSelectedCardDetail(null)}
            className="modal-backdrop-lock fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto overscroll-contain"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label={`Detalii cursă ${selectedCardDetail.clientName}`}
              className="tahoe-glass-elevated rounded-[24px] sm:rounded-[28px] max-w-5xl w-full p-3 sm:p-5 space-y-2.5 sm:space-y-4 shadow-2xl border border-white/20 my-auto max-h-[92vh] overflow-y-auto overscroll-contain"
            >
              {/* Top Header — ultra-compact on mobile, X always in top-right corner */}
              <div className="flex flex-nowrap items-start justify-between gap-2.5 border-b border-white/15 pb-2.5 sm:pb-3.5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {activeTripBreadcrumbKey && (
                      <button
                        type="button"
                        data-testid="order-back-to-trip-btn"
                        onClick={() => {
                          setSelectedCardDetail(null);
                          setSelectedTripDetailKey(activeTripBreadcrumbKey);
                        }}
                        className="px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold bg-[#0A84FF]/20 hover:bg-[#0A84FF]/30 text-[#64D2FF] border border-[#0A84FF]/40 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ChevronLeft className="w-3 h-3" />
                        <span>Înapoi la {selectedCardDetail.tripNumber || 'Trip'}</span>
                      </button>
                    )}
                    {selectedCardDetail.tripNumber && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-white/10 text-white border border-white/20">
                        {selectedCardDetail.tripNumber}
                      </span>
                    )}
                    <span className="hidden sm:inline px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-[#0A84FF]/20 text-[#64D2FF] border border-[#0A84FF]/40">
                      DETALII PARTIDĂ MARFĂ &amp; CURSĂ
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-[#30D158]/20 text-[#30D158] border border-[#30D158]/30">
                      {(() => {
                        const detDay =
                          getPlanningWeekMeta(
                            selectedCardDetail.weekOffset ?? 0,
                            roClock.zdt
                          ).days[selectedCardDetail.dayIndex] ||
                          WEEK_DAYS[selectedCardDetail.dayIndex];
                        return `${detDay.short} ${detDay.date} · #${getPlanningOrderNumber(selectedCardDetail.hourSlot)}`;
                      })()}
                    </span>
                    {detailMapTrip.lifecycle === 'past' ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-extrabold inline-flex items-center gap-1 bg-emerald-500/20 text-emerald-400 border border-emerald-500/35">
                        <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>Finalizată</span>
                      </span>
                    ) : detailMapTrip.lifecycle === 'planned' ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-extrabold inline-flex items-center gap-1 bg-amber-500/20 text-amber-400 border border-amber-500/35">
                        <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>Planificată</span>
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-extrabold inline-flex items-center gap-1 bg-[#0A84FF]/20 text-[#64D2FF] border border-[#0A84FF]/40">
                        <Radio className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>În tranzit</span>
                      </span>
                    )}
                  </div>
                  <h2 className="text-base sm:text-xl font-extrabold text-white mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 leading-snug">
                    <span>{selectedCardDetail.clientName}</span>
                    <span className="text-white/40">·</span>
                    {modalStops.length > 0 ? (
                      modalStops.map((stop, idx) => (
                        <React.Fragment key={`mstop-${idx}`}>
                          {idx > 0 && <span className="text-white/50">→</span>}
                          <a
                            href={buildGoogleMapsPlaceUrl(stop)}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={`Deschide ${stop} în Google Maps`}
                            className="inline-flex items-center gap-0.5 text-[#64D2FF] hover:underline decoration-2 underline-offset-4"
                          >
                            <span>{stop}</span>
                            <ExternalLink className="w-3 h-3 opacity-80" />
                          </a>
                        </React.Fragment>
                      ))
                    ) : (
                      <span>{selectedCardDetail.routeLabel}</span>
                    )}
                  </h2>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] sm:text-xs text-white/75 mt-1">
                    <span className="hidden sm:inline">Alocat pe</span>
                    {detailIsTwoPlates && (
                      <>
                        {renderEuroRoPlate(detailTractorPlate, false)}
                        <span className="font-black text-white/60">+</span>
                      </>
                    )}
                    {renderEuroRoPlate(detailTrailer.id, false)}
                    <span className="hidden sm:inline">({detailTrailer.trailerType})</span>
                    <span className="text-white/40">·</span>
                    <strong className="text-white">
                      {(() => {
                        const leadDriver =
                          knownDetailTrailer?.driver1?.name || detailTrailer.driver1.name;
                        const coDriver =
                          selectedCardDetail.coDriverName?.trim() ||
                          knownDetailTrailer?.driver2?.name ||
                          '';
                        return coDriver ? `${leadDriver} + ${coDriver}` : leadDriver;
                      })()}
                    </strong>
                  </div>
                  {(selectedCardDetail.clientRef ||
                    selectedCardDetail.pickupAddress ||
                    selectedCardDetail.deliveryAddress ||
                    selectedCardDetail.pallets ||
                    selectedCardDetail.palletType ||
                    selectedCardDetail.colli ||
                    selectedCardDetail.crossingInfo) && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-white/75 mt-1.5">
                      {selectedCardDetail.clientRef && (
                        <span className="tabular-nums">
                          Ref. client: <strong className="text-white">{selectedCardDetail.clientRef}</strong>
                        </span>
                      )}
                      {typeof selectedCardDetail.pallets === 'number' &&
                        selectedCardDetail.pallets > 0 && (
                          <span className="tabular-nums">
                            Paleți:{' '}
                            <strong className="text-white">
                              {selectedCardDetail.pallets} {selectedCardDetail.palletType || 'pal'}
                            </strong>
                          </span>
                        )}
                      {typeof selectedCardDetail.colli === 'number' &&
                        selectedCardDetail.colli > 0 && (
                          <span className="tabular-nums">
                            Colete: <strong className="text-white">{selectedCardDetail.colli} colli</strong>
                          </span>
                        )}
                      {selectedCardDetail.crossingInfo && (
                        <span>
                          Crossing: <strong className="text-white">{selectedCardDetail.crossingInfo}</strong>
                        </span>
                      )}
                      {selectedCardDetail.pickupAddress && (
                        <span>
                          Încărcare: <strong className="text-white">{selectedCardDetail.pickupAddress}</strong>
                        </span>
                      )}
                      {selectedCardDetail.deliveryAddress && (
                        <span>
                          Descărcare: <strong className="text-white">{selectedCardDetail.deliveryAddress}</strong>
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedCardDetail(null)}
                  aria-label="Închide detaliile cursei"
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-full tahoe-card-inner border border-white/15 hover:bg-white/15 text-white flex items-center justify-center cursor-pointer shrink-0 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* 4 Primary Metrics — single slim row even on 390px phone */}
              <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
                <div className="tahoe-card-inner rounded-xl p-1.5 sm:p-2.5 text-center sm:text-left">
                  <div className="text-[9px] sm:text-[10px] font-bold uppercase text-white/55 truncate">
                    <span className="sm:hidden">LDM</span>
                    <span className="hidden sm:inline">SPAȚIU OCUPAT (LDM)</span>
                  </div>
                  <div className="text-xs sm:text-base font-extrabold text-[#64D2FF] tabular-nums mt-0.5 whitespace-nowrap">
                    {selectedCardDetail.ldm.toFixed(1)}<span className="hidden sm:inline"> LDM</span><span className="sm:hidden">m</span>
                  </div>
                  <div className="hidden sm:block text-[10.5px] text-white/55">
                    din {detailTrailer.totalLdm.toFixed(1)}m total remorcă
                  </div>
                </div>

                <div className="tahoe-card-inner rounded-xl p-1.5 sm:p-2.5 text-center sm:text-left">
                  <div className="text-[9px] sm:text-[10px] font-bold uppercase text-white/55 truncate">
                    <span className="sm:hidden">Tonaj</span>
                    <span className="hidden sm:inline">TONAJ &amp; PALEȚI</span>
                  </div>
                  <div className="text-xs sm:text-base font-extrabold text-[#FF9F0A] tabular-nums mt-0.5 whitespace-nowrap">
                    {selectedCardDetail.weightTons.toFixed(1)} T
                  </div>
                  <div className="hidden sm:block text-[10.5px] text-white/65 truncate">
                    {selectedCardDetail.cargoSpec}
                  </div>
                </div>

                <div className="tahoe-card-inner rounded-xl p-1.5 sm:p-2.5 text-center sm:text-left">
                  <div className="text-[9px] sm:text-[10px] font-bold uppercase text-white/55 truncate">
                    <span className="sm:hidden">Temp.</span>
                    <span className="hidden sm:inline">REGIM TERMIC CERUT</span>
                  </div>
                  <div className="text-xs sm:text-base font-extrabold text-white tabular-nums mt-0.5 flex items-center justify-center sm:justify-start gap-0.5 sm:gap-1 whitespace-nowrap">
                    <ThermometerSnowflake className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#64D2FF] shrink-0" />
                    <span>
                      {selectedCardDetail.tempCelsius > 0
                        ? `+${selectedCardDetail.tempCelsius}`
                        : selectedCardDetail.tempCelsius}
                      °C
                    </span>
                  </div>
                  <div className="hidden sm:block text-[10.5px] text-white/55">
                    Distanță / Ocol: {selectedCardDetail.kmDist}
                  </div>
                </div>

                {isDriverView ? (
                  <div className="tahoe-card-inner rounded-xl p-1.5 sm:p-2.5 text-center sm:text-left">
                    <div className="text-[9px] sm:text-[10px] font-bold uppercase text-white/55 truncate">
                      <span className="sm:hidden">CMR</span>
                      <span className="hidden sm:inline">DOCUMENT TRANSPORT (CMR)</span>
                    </div>
                    <div className="text-xs sm:text-base font-extrabold text-[#30D158] flex items-center justify-center sm:justify-start gap-1 mt-0.5 whitespace-nowrap truncate">
                      <FileCheck2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 hidden sm:inline" />
                      <span className="truncate">{driverCmrStatusLabel}</span>
                    </div>
                    <div className="hidden sm:block text-[10.5px] text-white/55 tabular-nums truncate">
                      Ref: {selectedCardDetail.id.toUpperCase()}
                    </div>
                  </div>
                ) : (
                  <div className="tahoe-card-inner rounded-xl p-1.5 sm:p-2.5 text-center sm:text-left">
                    <div className="text-[9px] sm:text-[10px] font-bold uppercase text-white/55 truncate">
                      <span className="sm:hidden">Net Est.</span>
                      <span className="hidden sm:inline">CONTRIBUȚIE NETĂ EST.</span>
                    </div>
                    <div className="text-xs sm:text-base font-extrabold text-[#30D158] tabular-nums mt-0.5 whitespace-nowrap">
                      +{estProfitEur} €
                    </div>
                    <div className="hidden sm:block text-[10.5px] text-white/55 tabular-nums">
                      Venit {estRevenueEur} € · Cost {estCostEur} €
                    </div>
                  </div>
                )}
              </div>

              {/* Edit Assignment / Reschedule Controls (Admin & Dispatcher Only) */}
              {!isDriverView && (
              <div className="tahoe-card-inner rounded-2xl p-4 space-y-3 border border-white/10">
                <div className="text-xs font-bold uppercase tracking-wider text-[#64D2FF]">
                  MODIFICARE RAPIDĂ ALOCARE CAMION, ZI SAU ORDINEA COMENZII
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="block font-semibold text-white/70 mb-1">
                      Ansamblu (Cap Tractor + Remorcă)
                    </label>
                    <select
                      value={selectedCardDetail.trailerId}
                      onChange={(e) => {
                        const chosenId = e.target.value;
                        if (chosenId === selectedCardDetail.trailerId) return;
                        const newTr = trailers.find((t) => t.id === chosenId);
                        if (newTr) {
                          evaluateAndAssignTrailerToCard(newTr, selectedCardDetail);
                          return;
                        }
                        const oldTrailerId = selectedCardDetail.trailerId;
                        const updated: HourlyPlanningCard = {
                          ...selectedCardDetail,
                          trailerId: chosenId,
                        };
                        setSelectedCardDetail(updated);
                        setCards((prev) =>
                          prev.map((c) => (c.id === updated.id ? updated : c))
                        );
                        onReassignCardTrailer?.(
                          selectedCardDetail.id,
                          oldTrailerId,
                          chosenId,
                          selectedCardDetail.ldm,
                          selectedCardDetail.weightTons
                        );
                        onUpdateCardSync?.(updated);
                      }}
                      className="w-full tahoe-glass rounded-xl px-3 py-2 text-white font-bold border border-white/15"
                    >
                      <optgroup label="Cu șofer și curse în plan">
                        {trailers.map((t) => {
                          const trPlate = t.tractorId.split(' (')[0];
                          const pairLabel =
                            trPlate !== t.id ? `${trPlate} + ${t.id}` : t.id;
                          return (
                            <option key={t.id} value={t.id} className="bg-slate-900 text-white">
                              {pairLabel} — {t.driver1.name} ({t.freeLdm.toFixed(1)}m liberi)
                            </option>
                          );
                        })}
                      </optgroup>
                      <optgroup label={`Vehicule disponibile din Flotă (${idleTrailers.length})`}>
                        {idleTrailers.map((v) => (
                          <option key={v.plate} value={v.plate} className="bg-slate-900 text-white">
                            {v.plate} · {v.company}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-white/70 mb-1">
                      Ziua Planificată
                    </label>
                    <select
                      value={selectedCardDetail.dayIndex}
                      onChange={(e) => {
                        const newDay = parseInt(e.target.value, 10);
                        requestCardMoveConfirmation(
                          selectedCardDetail,
                          selectedCardDetail.weekOffset ?? 0,
                          newDay,
                          selectedCardDetail.hourSlot
                        );
                      }}
                      className="w-full tahoe-glass rounded-xl px-3 py-2 text-white font-bold border border-white/15"
                    >
                      {getPlanningWeekMeta(
                        selectedCardDetail.weekOffset ?? 0,
                        roClock.zdt
                      ).days.map((d) => (
                        <option
                          key={d.isoDate}
                          value={d.dayIndex}
                          className="bg-slate-900 text-white"
                        >
                          {d.label} ({d.date}){d.isToday ? ' · AZI' : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-white/70 mb-1">
                      Ordinea Comenzii pe Zi
                    </label>
                    <select
                      value={selectedCardDetail.hourSlot}
                      onChange={(e) => {
                        requestCardMoveConfirmation(
                          selectedCardDetail,
                          selectedCardDetail.weekOffset ?? 0,
                          selectedCardDetail.dayIndex,
                          e.target.value
                        );
                      }}
                      className="w-full tahoe-glass rounded-xl px-3 py-2 text-white font-bold border border-white/15"
                    >
                      {HOUR_SLOTS.map((h) => (
                        <option key={h} value={h} className="bg-slate-900 text-white">
                          {formatPlanningOrderPosition(h)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Tip cursă & Al doilea șofer (echipaj) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                  <div>
                    <label className="block font-semibold text-white/70 mb-1">
                      Tip Cursă / Regim Trip
                    </label>
                    <select
                      value={
                        selectedCardDetail.tripType ||
                        detectTripDirectionFromStops(modalStops)
                      }
                      onChange={(e) =>
                        applySelectedCardUpdate({
                          tripType: e.target.value as TripDirectionType,
                        })
                      }
                      className="w-full tahoe-glass rounded-xl px-3 py-2 text-white font-bold border border-white/15"
                    >
                      <option value="EXPORT" className="bg-slate-900 text-white">EXPORT (RO → Extern)</option>
                      <option value="IMPORT" className="bg-slate-900 text-white">IMPORT (Extern → RO)</option>
                      <option value="NATIONAL" className="bg-slate-900 text-white">NAȚIONAL (RO → RO)</option>
                      <option value="INTERMEDIARA" className="bg-slate-900 text-white">INTERMEDIARĂ (Extern → Extern)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-white/70 mb-1">
                      Al 2-lea Șofer (Echipaj · opțional)
                    </label>
                    <input
                      type="text"
                      value={selectedCardDetail.coDriverName ?? ''}
                      onChange={(e) =>
                        applySelectedCardUpdate({ coDriverName: e.target.value })
                      }
                      placeholder={knownDetailTrailer?.driver2?.name || 'Ex: Muntean Vlad'}
                      className="w-full tahoe-glass rounded-xl px-3 py-2 text-white font-bold border border-white/15"
                    />
                  </div>
                </div>

                {/* Adrese exacte (stradă + cod poștal), Ref. Client & Paleți exacți (opțional) */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs pt-1">
                  <div>
                    <label className="block font-semibold text-white/70 mb-1">
                      Adresă exactă încărcare
                    </label>
                    <input
                      type="text"
                      value={selectedCardDetail.pickupAddress ?? ''}
                      onChange={(e) =>
                        applySelectedCardUpdate({ pickupAddress: e.target.value })
                      }
                      placeholder="Stradă, nr., cod poștal..."
                      className="w-full tahoe-glass rounded-xl px-3 py-2 text-white font-semibold border border-white/15"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-white/70 mb-1">
                      Adresă exactă descărcare
                    </label>
                    <input
                      type="text"
                      value={selectedCardDetail.deliveryAddress ?? ''}
                      onChange={(e) =>
                        applySelectedCardUpdate({ deliveryAddress: e.target.value })
                      }
                      placeholder="Stradă, nr., cod poștal..."
                      className="w-full tahoe-glass rounded-xl px-3 py-2 text-white font-semibold border border-white/15"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-white/70 mb-1">
                      Ref. Comandă client
                    </label>
                    <input
                      type="text"
                      value={selectedCardDetail.clientRef ?? ''}
                      onChange={(e) =>
                        applySelectedCardUpdate({ clientRef: e.target.value })
                      }
                      placeholder="Ex: PO-88412"
                      className="w-full tahoe-glass rounded-xl px-3 py-2 text-white font-semibold border border-white/15"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-white/70 mb-1">
                      Nr. Paleți (opțional)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={33}
                      value={selectedCardDetail.pallets ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value.trim();
                        const parsed =
                          raw === ''
                            ? undefined
                            : Math.max(1, Math.min(33, Math.round(Number(raw) || 1)));
                        applySelectedCardUpdate({ pallets: parsed });
                      }}
                      placeholder={`Est. ${Math.max(1, Math.round(selectedCardDetail.ldm * 2.5))}`}
                      className="w-full tahoe-glass rounded-xl px-3 py-2 text-white font-bold tabular-nums border border-white/15"
                    />
                  </div>
                </div>

                {/* Specificații operative marfă & referințe TRIP (Exemplu TRIP.pdf) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-1">
                  <div>
                    <label className="block font-semibold text-white/70 mb-1">
                      Tip Palet
                    </label>
                    <select
                      value={selectedCardDetail.palletType ?? ''}
                      onChange={(e) =>
                        applySelectedCardUpdate({
                          palletType: e.target.value
                            ? (e.target.value as CargoPalletType)
                            : undefined,
                        })
                      }
                      className="w-full tahoe-glass rounded-xl px-3 py-2 text-white font-bold border border-white/15"
                    >
                      <option value="" className="bg-slate-900 text-white">
                        Implicit (Europallet)
                      </option>
                      <option value="Europallet" className="bg-slate-900 text-white">
                        Europallet
                      </option>
                      <option value="Blokpallet" className="bg-slate-900 text-white">
                        Blokpallet
                      </option>
                      <option value="CC TAG 6" className="bg-slate-900 text-white">
                        CC TAG 6
                      </option>
                      <option value="Eenmalige" className="bg-slate-900 text-white">
                        Eenmalige
                      </option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-white/70 mb-1">
                      Nr. Colete
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={5000}
                      value={selectedCardDetail.colli ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value.trim();
                        const parsed =
                          raw === ''
                            ? undefined
                            : Math.max(1, Math.min(5000, Math.round(Number(raw) || 1)));
                        applySelectedCardUpdate({ colli: parsed });
                      }}
                      placeholder="Ex: 44"
                      className="w-full tahoe-glass rounded-xl px-3 py-2 text-white font-bold tabular-nums border border-white/15"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-white/70 mb-1">
                      Temp min (°C)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min={-30}
                      max={30}
                      value={selectedCardDetail.tempMin ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value.trim();
                        const n = Number(raw);
                        applySelectedCardUpdate({
                          tempMin: raw === '' || !Number.isFinite(n) ? undefined : n,
                        });
                      }}
                      placeholder={`${selectedCardDetail.tempCelsius}`}
                      className="w-full tahoe-glass rounded-xl px-3 py-2 text-white font-bold tabular-nums border border-white/15"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-white/70 mb-1">
                      Temp max (°C)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min={-30}
                      max={30}
                      value={selectedCardDetail.tempMax ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value.trim();
                        const n = Number(raw);
                        applySelectedCardUpdate({
                          tempMax: raw === '' || !Number.isFinite(n) ? undefined : n,
                        });
                      }}
                      placeholder={`${selectedCardDetail.tempCelsius}`}
                      className="w-full tahoe-glass rounded-xl px-3 py-2 text-white font-bold tabular-nums border border-white/15"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs pt-1">
                  <div>
                    <label className="block font-semibold text-white/70 mb-1">
                      Ref. Încărcare
                    </label>
                    <input
                      type="text"
                      value={selectedCardDetail.loadingRef ?? ''}
                      onChange={(e) =>
                        applySelectedCardUpdate({ loadingRef: e.target.value })
                      }
                      placeholder="Ex: LOAD-401 / Dock 3"
                      className="w-full tahoe-glass rounded-xl px-3 py-2 text-white font-semibold border border-white/15"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-white/70 mb-1">
                      Ref. Descărcare
                    </label>
                    <input
                      type="text"
                      value={selectedCardDetail.deliveryRef ?? ''}
                      onChange={(e) =>
                        applySelectedCardUpdate({ deliveryRef: e.target.value })
                      }
                      placeholder="Ex: UNL-992 / Slot 08:00"
                      className="w-full tahoe-glass rounded-xl px-3 py-2 text-white font-semibold border border-white/15"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-white/70 mb-1">
                      Crossing / Feribot
                    </label>
                    <input
                      type="text"
                      value={selectedCardDetail.crossingInfo ?? ''}
                      onChange={(e) =>
                        applySelectedCardUpdate({ crossingInfo: e.target.value })
                      }
                      placeholder="Ex: Travemünde–Trelleborg"
                      className="w-full tahoe-glass rounded-xl px-3 py-2 text-white font-semibold border border-white/15"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-white/70 mb-1">
                      Subcontractor
                    </label>
                    <input
                      type="text"
                      value={selectedCardDetail.subcontractorInfo ?? ''}
                      onChange={(e) =>
                        applySelectedCardUpdate({ subcontractorInfo: e.target.value })
                      }
                      placeholder="Ex: Propriu / Partener"
                      className="w-full tahoe-glass rounded-xl px-3 py-2 text-white font-semibold border border-white/15"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs pt-0.5">
                  <label className="inline-flex items-center gap-2 font-semibold text-white/85 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedCardDetail.stackable)}
                      onChange={(e) =>
                        applySelectedCardUpdate({ stackable: e.target.checked })
                      }
                      className="w-4 h-4 accent-[#0A84FF] rounded cursor-pointer"
                    />
                    <span>Stivuibil (marfă suprapozabilă)</span>
                  </label>
                  <label className="inline-flex items-center gap-2 font-semibold text-white/85 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedCardDetail.palletExchange)}
                      onChange={(e) =>
                        applySelectedCardUpdate({ palletExchange: e.target.checked })
                      }
                      className="w-4 h-4 accent-[#0A84FF] rounded cursor-pointer"
                    />
                    <span>Schimb paleți (EUR la rampă)</span>
                  </label>
                </div>

                {/* Comandă PDF trimisă de client & documente comandă */}
                {(() => {
                  const refKeys = new Set(
                    [
                      selectedCardDetail.id,
                      selectedCardDetail.linkedLoadId,
                      selectedCardDetail.tripNumber,
                    ]
                      .filter(Boolean)
                      .map((v) => String(v).trim().toLowerCase())
                  );
                  const orderClientDocs = tripDocs.filter(
                    (d) =>
                      normalizePlateMatch(d.trailerId) ===
                        normalizePlateMatch(selectedCardDetail.trailerId) &&
                      (refKeys.has((d.tripRef || '').trim().toLowerCase()) ||
                        (d.docKind === 'COMANDA_CLIENT' && !d.tripRef))
                  );
                  return (
                    <div className="pt-2 border-t border-white/10 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5" />
                          <span>Comandă PDF Client &amp; Documente Comandă</span>
                        </div>
                        {onUploadTripDoc && (
                          <>
                            <input
                              ref={clientPdfInputRef}
                              type="file"
                              accept=".pdf,image/jpeg,image/png,image/webp"
                              className="hidden"
                              data-testid="order-client-pdf-input"
                              onChange={(ev) => {
                                const file = ev.target.files?.[0];
                                ev.target.value = '';
                                if (!file || !selectedCardDetail) return;
                                setIsUploadingClientPdf(true);
                                setClientPdfStatusMsg(null);
                                const reader = new FileReader();
                                reader.onload = async () => {
                                  const res = await onUploadTripDoc({
                                    trailerId: selectedCardDetail.trailerId,
                                    tripRef:
                                      selectedCardDetail.linkedLoadId ||
                                      selectedCardDetail.id,
                                    docKind: 'COMANDA_CLIENT',
                                    title: `Comandă PDF Client · ${selectedCardDetail.clientName}`,
                                    fileName: file.name,
                                    base64: String(reader.result || ''),
                                    dispatchOnly: true,
                                  });
                                  setIsUploadingClientPdf(false);
                                  setClientPdfStatusMsg(
                                    res.ok
                                      ? `PDF-ul "${file.name}" a fost atașat comenzii (exclusiv Dispecerat, fără expunere preț la șofer).`
                                      : res.error || 'Eroare la încărcare PDF.'
                                  );
                                };
                                reader.readAsDataURL(file);
                              }}
                            />
                            <button
                              type="button"
                              disabled={isUploadingClientPdf}
                              data-testid="order-client-pdf-upload-btn"
                              onClick={() => clientPdfInputRef.current?.click()}
                              className="px-3.5 py-1.5 rounded-full bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/45 text-amber-300 text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition"
                            >
                              {isUploadingClientPdf ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Upload className="w-3 h-3" />
                              )}
                              <span>Încarcă Comandă PDF Client</span>
                            </button>
                          </>
                        )}
                      </div>
                      {clientPdfStatusMsg && (
                        <div className="text-[11px] font-semibold text-emerald-300">
                          {clientPdfStatusMsg}
                        </div>
                      )}
                      {orderClientDocs.length === 0 ? (
                        <div className="text-[11px] text-white/50">
                          Nu există încă un fișier PDF de comandă atașat de client pentru această partidă.
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {orderClientDocs.map((doc) => (
                            <div
                              key={doc.id}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px]"
                            >
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/25 text-amber-200 text-[9px] font-extrabold">
                                {doc.docKind === 'COMANDA_CLIENT' ? 'PDF CLIENT' : doc.docKind}
                              </span>
                              <a
                                href={
                                  authToken
                                    ? buildTripDocFileUrl(doc.fileName, tenantId, authToken)
                                    : doc.localDataUrl || '#'
                                }
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-bold text-white hover:text-[#64D2FF] truncate max-w-[220px]"
                              >
                                {doc.title} ({doc.displayName})
                              </a>
                              {onDeleteTripDoc && (
                                <button
                                  type="button"
                                  onClick={() => void onDeleteTripDoc(doc.id)}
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
                  );
                })()}
              </div>
              )}

              {/* Full Route Map, Segments, Live Meteo & Clickable Google Maps Stops */}
              <div className="tahoe-card-inner rounded-2xl p-2.5 sm:p-3 space-y-2 border border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="hidden sm:block text-xs font-bold uppercase tracking-wider text-[#30D158]">
                      TRASEUL COMPLET AL CURSEI ({detailTrailer.id}) · HARTĂ &amp; METEO LIVE
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-white truncate">
                      <span className="hidden sm:inline">Coridor: </span>
                      {detailTrailer.routeSummary.join(' → ')} ·{' '}
                      <span className="text-[#64D2FF]">
                        {detailMapTrip.routeDef.totalTechKm.toLocaleString('ro-RO')} km
                      </span>{' '}
                      <span className="hidden sm:inline">
                        · Liber remorcă:{' '}
                        <span className="text-[#30D158]">
                          {detailTrailer.freeLdm.toFixed(1)} LDM
                        </span>
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
                    {knownDetailTrailer && (
                      <div className="hidden sm:block text-xs text-white/70 tabular-nums">
                        Z1: <strong>{detailTrailer.zone1Temp}°C</strong> / Z2:{' '}
                        <strong>+{detailTrailer.zone2Temp}°C</strong> · Tahograf:{' '}
                        <strong>{detailTrailer.driver1.remainingDailyDriveHours}h azi</strong>
                      </div>
                    )}
                    {detailMapTrip.routeDef.coordinates.length >= 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          downloadTruckCorridorGpx(
                            `${selectedCardDetail.trailerId}-${detailMapTrip.routeDef.tripCode}`,
                            `${selectedCardDetail.clientName} · ${detailMapTrip.routeDef.highwayCorridor}`,
                            detailMapTrip.routeDef.coordinates,
                            detailMapTrip.routeDef.checkpoints.map((cp) => ({
                              city: cp.city,
                              country: cp.country,
                              coords: cp.coords,
                            }))
                          )
                        }
                        title="Descarcă ruta HGV 40T (.gpx) pentru GPS dedicat de camion (Garmin dēzl, TomTom GO Expert, Sygic Truck)"
                        className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full bg-[#0A84FF]/15 hover:bg-[#0A84FF]/25 border border-[#0A84FF]/35 text-[#64D2FF] text-[11px] sm:text-xs font-extrabold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <Download className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                        <span>GPX 40T</span>
                      </button>
                    )}
                    <a
                      href={modalDirectionsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={modalProfile.googleMapsWarningRo}
                      className="px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full bg-[#30D158]/20 hover:bg-[#30D158]/30 border border-[#30D158]/40 text-[#30D158] text-[11px] sm:text-xs font-extrabold inline-flex items-center gap-1 shrink-0"
                    >
                      <Navigation className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                      <span className="sm:hidden">Google Maps (40T)</span>
                      <span className="hidden sm:inline">Navighează în Google Maps (40T)</span>
                      <ExternalLink className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                    </a>
                  </div>
                </div>

                <div
                  className="rounded-xl px-2.5 py-1 sm:py-1.5 bg-amber-500/[0.08] border border-amber-400/25 flex flex-wrap items-center justify-between gap-1.5 text-[10.5px] sm:text-[11px]"
                  title={modalProfile.googleMapsWarningRo}
                >
                  <span className="font-bold text-amber-300">
                    {modalProfile.shortBadge} · {detailMapTrip.routeDef.estDriveHours}
                    <span className="hidden sm:inline"> · L 16.5m · Vit. med. 73 km/h + CE 561</span>
                  </span>
                  <span className="hidden sm:inline text-white/70">
                    Google Maps folosește doar profil autoturism — punctele A3/M0/A4/A8/A67 sunt injectate automat; verifică restricțiile &gt;7.5t &amp; H 4.0m.
                  </span>
                  <span className="sm:hidden text-white/65">
                    Profil auto Maps — verifică &gt;7.5t
                  </span>
                </div>

                {/* Compact Inline Checkpoints Strip (Open Any Stop in Google Maps + Live Meteo) */}
                {detailMapTrip.routeDef.checkpoints.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {detailMapTrip.routeDef.checkpoints.map((cp, cpIdx) => {
                      const liveWx = resolveLiveCheckpointWeather(
                        liveWeatherSnap,
                        cp.city,
                        cp.coords
                      );
                      const wxTemp = liveWx ? Math.round(liveWx.tempC) : cp.tempC;
                      const wxDesc = liveWx ? liveWx.weatherDescRo : cp.weatherDesc;
                      const shortKm = cp.techKm.split(' (')[0];
                      return (
                        <React.Fragment key={`${cp.city}-${cpIdx}`}>
                          {cpIdx > 0 && (
                            <span className="text-white/30 text-[10px] font-bold hidden sm:inline">
                              →
                            </span>
                          )}
                          <a
                            href={buildGoogleMapsPlaceUrl(`${cp.city}, ${cp.country}`)}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={`${cp.city} (${cp.country}) · ${wxTemp > 0 ? `+${wxTemp}` : wxTemp}°C (${wxDesc}) · ${cp.techKm} — Click pentru Google Maps`}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold transition hover:border-[#0A84FF]/60 tabular-nums ${
                              cp.completed
                                ? 'bg-[#30D158]/10 border-[#30D158]/30 text-white'
                                : cp.current
                                  ? 'bg-[#0A84FF]/15 border-[#0A84FF]/45 text-white'
                                  : 'bg-white/[0.04] border-white/15 text-white/85'
                            }`}
                          >
                            <MapPin className="w-3 h-3 text-[#64D2FF] shrink-0" />
                            <span className="font-bold">
                              {cpIdx + 1}. {cp.city}
                            </span>
                            <span className="text-[#FF9F0A] font-bold">
                              {wxTemp > 0 ? `+${wxTemp}` : wxTemp}°C
                            </span>
                            <span className="text-white/55 text-[10px]">
                              · {shortKm}
                            </span>
                            <ExternalLink className="w-2.5 h-2.5 text-[#64D2FF] shrink-0 opacity-80" />
                          </a>
                        </React.Fragment>
                      );
                    })}
                  </div>
                )}

                {/* Per-Trailer Bi-Temp 13.6m Bulkhead & Interactive 2D Schematic (Admin only) */}
                {!isDriverView && knownDetailTrailer && knownDetailTrailer.segments.length > 0 && (() => {
                  const trailerLength = knownDetailTrailer.totalLdm || 13.6;
                  const rawMinZ1 = Math.max(
                    2.4,
                    ...knownDetailTrailer.segments.map((s) => s.zone1OccupiedLdm)
                  );
                  const rawMaxZ1 = Math.min(
                    11.2,
                    ...knownDetailTrailer.segments.map(
                      (s) => (s.totalLdm || 13.6) - s.zone2OccupiedLdm
                    )
                  );
                  const minZ1Allowed = +Math.min(rawMinZ1, rawMaxZ1).toFixed(1);
                  const maxZ1Allowed = +Math.max(rawMinZ1, rawMaxZ1).toFixed(1);
                  const rawZ1 = knownDetailTrailer.segments[0]?.zone1MaxLdm ?? 6.8;
                  const z1Max = +Math.min(
                    maxZ1Allowed,
                    Math.max(minZ1Allowed, rawZ1)
                  ).toFixed(1);
                  const z2Max = +Math.max(0, trailerLength - z1Max).toFixed(1);
                  const z1OccPeak = Math.max(
                    0,
                    ...knownDetailTrailer.segments.map((s) => s.zone1OccupiedLdm)
                  );
                  const z2OccPeak = Math.max(
                    0,
                    ...knownDetailTrailer.segments.map((s) => s.zone2OccupiedLdm)
                  );
                  const z1Pct = Math.max(
                    0,
                    Math.min(100, (z1Max / trailerLength) * 100)
                  );
                  const z2Pct = Math.max(0, 100 - z1Pct);
                  const z1FillPct =
                    z1Max > 0 ? Math.min(100, (z1OccPeak / z1Max) * 100) : 0;
                  const z2FillPct =
                    z2Max > 0 ? Math.min(100, (z2OccPeak / z2Max) * 100) : 0;
                  const sliderProgressPct =
                    maxZ1Allowed > minZ1Allowed
                      ? Math.round(
                          ((z1Max - minZ1Allowed) /
                            (maxZ1Allowed - minZ1Allowed)) *
                            100
                        )
                      : 50;
                  const z1TempText = `${knownDetailTrailer.zone1Temp > 0 ? '+' : ''}${knownDetailTrailer.zone1Temp}°C`;
                  const z2TempText = `${knownDetailTrailer.zone2Temp > 0 ? '+' : ''}${knownDetailTrailer.zone2Temp}°C`;

                  return (
                    <details className="planning-bitemp-disclosure rounded-xl border border-white/12 bg-black/20 px-3.5 py-2.5 text-xs">
                      <summary className="flex flex-wrap items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                        <span className="inline-flex items-center gap-2 font-bold text-white">
                          <Sliders
                            className="w-3.5 h-3.5 text-[#64D2FF] shrink-0"
                            aria-hidden="true"
                          />
                          <span>
                            Perete despărțitor Bi-Temp {trailerLength.toFixed(1)}m ({knownDetailTrailer.id}):{' '}
                            <span className="text-[#64D2FF] tabular-nums">
                              Z1 {z1Max.toFixed(1)}m
                            </span>{' '}
                            /{' '}
                            <span className="text-[#30D158] tabular-nums">
                              Z2 {z2Max.toFixed(1)}m
                            </span>
                          </span>
                        </span>
                        <span className="planning-bitemp-toggle-hint text-[11px] font-bold text-[#64D2FF] inline-flex items-center gap-1">
                          <span>Reglează compartimentele</span>
                          <ChevronDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        </span>
                      </summary>

                      <div className="mt-3 pt-3 border-t border-white/10 space-y-3">
                        {/* Interactive 2D Bi-Temp Bulkhead Schematic (Proportional 13.6m Semi-Trailer Bar) */}
                        <div className="tahoe-card-inner rounded-xl p-2.5 border border-white/12 space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] tabular-nums">
                            <span className="font-bold text-white/80">
                              Schemă 2D Semiremorcă {trailerLength.toFixed(1)}m (Față → Uși Spate)
                            </span>
                            <span className="text-white/60 font-semibold">
                              Interval sigur perete: {minZ1Allowed.toFixed(1)}m – {maxZ1Allowed.toFixed(1)}m
                            </span>
                          </div>

                          <div
                            className="relative h-14 w-full rounded-lg border border-white/20 overflow-hidden flex select-none bg-black/20"
                            aria-label={`Schemă 2D Bi-Temp ${knownDetailTrailer.id}: Zona 1 ${z1Max.toFixed(1)}m, Zona 2 ${z2Max.toFixed(1)}m`}
                          >
                            {/* Zona 1 (Față) */}
                            <div
                              style={{ width: `${z1Pct}%` }}
                              className="relative h-full bg-[#0A84FF]/15 flex flex-col justify-center px-2 min-w-0 overflow-hidden transition-[width] duration-150"
                            >
                              <div
                                style={{ width: `${z1FillPct}%` }}
                                className="absolute inset-y-0 left-0 bg-[#0A84FF]/25 pointer-events-none transition-[width] duration-150"
                              />
                              <div className="relative z-10 text-[10px] font-extrabold text-[#64D2FF] truncate leading-tight">
                                Z1 Față · {z1TempText}
                              </div>
                              <div className="relative z-10 text-[10.5px] font-black text-white tabular-nums truncate leading-tight">
                                {z1OccPeak.toFixed(1)} / {z1Max.toFixed(1)}m
                              </div>
                            </div>

                            {/* Draggable-looking Visual Bulkhead Divider Handle */}
                            <div
                              style={{ left: `${z1Pct}%` }}
                              className="absolute inset-y-0 -translate-x-1/2 w-2.5 z-20 pointer-events-none flex items-center justify-center bg-amber-400 border-x border-amber-200/80 shadow-md transition-[left] duration-150"
                              aria-hidden="true"
                            >
                              <span className="w-0.5 h-6 rounded-full bg-slate-900/85" />
                            </div>

                            {/* Zona 2 (Spate) */}
                            <div
                              style={{ width: `${z2Pct}%` }}
                              className="relative h-full bg-[#30D158]/15 flex flex-col justify-center items-end text-right px-2 min-w-0 overflow-hidden transition-[width] duration-150"
                            >
                              <div
                                style={{ width: `${z2FillPct}%` }}
                                className="absolute inset-y-0 left-0 bg-[#30D158]/25 pointer-events-none transition-[width] duration-150"
                              />
                              <div className="relative z-10 text-[10px] font-extrabold text-[#30D158] truncate leading-tight">
                                Z2 Spate · {z2TempText}
                              </div>
                              <div className="relative z-10 text-[10.5px] font-black text-white tabular-nums truncate leading-tight">
                                {z2OccPeak.toFixed(1)} / {z2Max.toFixed(1)}m
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between text-[9.5px] font-bold text-white/55 tabular-nums">
                            <span>0.0m (Panou frontal)</span>
                            <span>{(trailerLength / 2).toFixed(1)}m</span>
                            <span>{trailerLength.toFixed(1)}m (Uși spate)</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <label
                            htmlFor={`${qcFormId}-bulkhead`}
                            className="text-xs font-semibold text-white/80"
                          >
                            Poziție perete Zona 1 ({z1TempText}) / Zona 2 ({z2TempText})
                          </label>
                          <div className="flex items-center gap-3 w-full sm:w-auto">
                            <input
                              id={`${qcFormId}-bulkhead`}
                              type="range"
                              min={minZ1Allowed}
                              max={maxZ1Allowed}
                              step={0.2}
                              disabled={maxZ1Allowed <= minZ1Allowed}
                              value={z1Max}
                              style={
                                {
                                  '--progress': `${sliderProgressPct}%`,
                                } as React.CSSProperties
                              }
                              onChange={(e) => {
                                const parsed = parseFloat(e.target.value);
                                const clamped = +Math.min(
                                  maxZ1Allowed,
                                  Math.max(minZ1Allowed, Number.isFinite(parsed) ? parsed : z1Max)
                                ).toFixed(1);
                                onUpdateBulkhead(knownDetailTrailer.id, clamped);
                              }}
                              className="bitemp-range-slider flex-1 sm:w-44 cursor-pointer disabled:opacity-50"
                            />
                            <span className="text-xs font-extrabold tabular-nums text-white shrink-0">
                              {z1Max.toFixed(1)}m / {z2Max.toFixed(1)}m
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          {knownDetailTrailer.segments.map((seg) => (
                            <div
                              key={seg.id}
                              className="tahoe-card-inner rounded-xl p-2.5 text-[11px] space-y-1"
                            >
                              <div className="font-bold text-white truncate">
                                {seg.fromCity} → {seg.toCity}
                              </div>
                              <div className="flex justify-between tabular-nums">
                                <span className="text-white/60">
                                  Ocupat: {seg.occupiedLdm.toFixed(1)}m
                                </span>
                                <span className="text-[#30D158] font-bold">
                                  Liber: {Math.max(0, seg.totalLdm - seg.occupiedLdm).toFixed(1)} LDM
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </details>
                  );
                })()}

                {/* Interactive Leaflet HGV Map for THIS Specific Trip's Complete Route */}
                <EuropeLiveMap
                  trailers={[detailTrailer]}
                  singleTripItem={detailMapTrip}
                  singleTripMode
                  heightClass="h-[260px] sm:h-[310px]"
                />
              </div>

              {/* Footer Actions */}
              {isDriverView ? (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/15">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        openPrintableForCard(
                          selectedCardDetail,
                          'CMR',
                          detailTractorPlate,
                          detailTrailer,
                          estRevenueEur
                        )
                      }
                      className="px-4 py-2 rounded-full tahoe-btn-secondary text-white/90 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Vezi / Printează CMR</span>
                    </button>

                    {onAttachExpenseForTrip && (
                      <button
                        type="button"
                        onClick={() => {
                          const refId =
                            selectedCardDetail.linkedLoadId || selectedCardDetail.id;
                          const label = `${selectedCardDetail.clientName} · ${selectedCardDetail.routeLabel}`;
                          setSelectedCardDetail(null);
                          onAttachExpenseForTrip(refId, label);
                        }}
                        className="px-4 py-2 rounded-full tahoe-btn-secondary text-white/90 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        <span>Atașează Bon / Cheltuială</span>
                      </button>
                    )}

                    <a
                      href={modalDirectionsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2 rounded-full tahoe-btn-secondary text-white/90 text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>Deschide Google Maps</span>
                    </a>
                  </div>
                </div>
              ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/15">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      applySelectedCardUpdate({
                        completed: !selectedCardDetail.completed,
                      })
                    }
                    className="px-4 py-2 rounded-full tahoe-btn-secondary text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#30D158]" />
                    <span>
                      {selectedCardDetail.completed
                        ? 'Reactivează (Mută în Active)'
                        : 'Marchează Finalizată (Trecută)'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      openPrintableForCard(
                        selectedCardDetail,
                        'CMR',
                        detailTractorPlate,
                        detailTrailer,
                        estRevenueEur
                      )
                    }
                    className="px-4 py-2 rounded-full tahoe-btn-secondary text-white/90 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print CMR</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      openPrintableForCard(
                        selectedCardDetail,
                        'INVOICE',
                        detailTractorPlate,
                        detailTrailer,
                        estRevenueEur
                      )
                    }
                    className="px-4 py-2 rounded-full tahoe-btn-secondary text-white/90 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Receipt className="w-3.5 h-3.5" />
                    <span>Factură Proformă</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (onDeletePlanningCard) {
                        onDeletePlanningCard(
                          selectedCardDetail.id,
                          selectedCardDetail.linkedLoadId
                        );
                      } else {
                        setCards((prev) =>
                          prev.filter((c) => c.id !== selectedCardDetail.id)
                        );
                      }
                      setSelectedCardDetail(null);
                      setToastMessage(
                        `Partida "${selectedCardDetail.clientName}" a fost eliminată din grila de planning.`
                      );
                    }}
                    className="px-4 py-2 rounded-full bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 text-xs font-bold cursor-pointer"
                  >
                    Șterge din Celulă
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedCardDetail(null)}
                    className="px-5 py-2 rounded-full tahoe-btn-primary text-xs font-bold text-white cursor-pointer"
                  >
                    Salvează & Închide
                  </button>
                </div>
              </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* MODAL: CREARE RAPIDĂ PE ORICE CELULĂ VIITOARE / CURSĂ NOUĂ */}
      {quickCreateCell && (() => {
        const modalWeekMeta = getPlanningWeekMeta(
          quickCreateCell.weekOffset,
          roClock.zdt
        );
        const modalDay =
          modalWeekMeta.days[quickCreateCell.dayIndex] || modalWeekMeta.days[0];
        const selectedQcTrailerObj = trailers.find((t) => t.id === qcTrailerId);

        return (
          <div
            onClick={closeQuickCreateModal}
            className="modal-backdrop-lock fixed inset-0 z-50 bg-black/65 backdrop-blur-md flex items-center justify-center p-4 overscroll-contain overflow-y-auto"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-labelledby={`${qcFormId}-heading`}
              className="tahoe-glass-elevated rounded-[26px] max-w-lg w-full p-6 space-y-3.5 shadow-2xl border border-white/20 max-h-[92vh] overflow-y-auto overscroll-contain"
            >
              <div className="flex flex-nowrap items-start justify-between gap-3 border-b border-white/15 pb-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#64D2FF]">
                      CURSĂ NOUĂ · SALVARE PERMANENTĂ
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0A84FF]/15 border border-[#0A84FF]/35 text-[10px] font-bold text-[#64D2FF] tabular-nums">
                      <Clock className="w-2.5 h-2.5 shrink-0" />
                      <span>RO: {roClock.dateCompact} · {roClock.timeShort}</span>
                    </span>
                  </div>
                  <h3
                    id={`${qcFormId}-heading`}
                    className="text-lg font-extrabold text-white truncate mt-0.5"
                  >
                    {modalDay.label} ({modalDay.date}) ·{' '}
                    {formatPlanningOrderPosition(quickCreateCell.hourSlot)}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={closeQuickCreateModal}
                  className="w-9 h-9 rounded-full tahoe-card-inner border border-white/15 hover:bg-white/15 text-white flex items-center justify-center cursor-pointer shrink-0 transition"
                  aria-label="Închide fereastra"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {qcError && (
                <div
                  role="alert"
                  className="px-3.5 py-2 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[11px] font-bold flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{qcError}</span>
                </div>
              )}

              <form
                aria-labelledby={`${qcFormId}-heading`}
                onSubmit={handleQuickCreateSubmit}
                className="space-y-3 text-xs"
              >
                {/* Day & Slot Picker inside Quick Create (Past Days & Past Hours Disabled) */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor={`${qcFormId}-day`}
                      className="block font-bold text-white/75 mb-1"
                    >
                      Ziua încărcării
                    </label>
                    <select
                      id={`${qcFormId}-day`}
                      name="dayIndex"
                      value={quickCreateCell.dayIndex}
                      onChange={(e) => {
                        const nextDay = Number(e.target.value);
                        const nextDayMeta = modalWeekMeta.days[nextDay];
                        if (!nextDayMeta || !nextDayMeta.hasFutureSlots) return;
                        const currentHourStillValid = !isPlanningSlotInPast(
                          nextDayMeta.isoDate,
                          quickCreateCell.hourSlot,
                          roClock.zdt
                        );
                        const nextSlot = currentHourStillValid
                          ? quickCreateCell.hourSlot
                          : findFirstFuturePlanningSlot({
                              weekOffset: quickCreateCell.weekOffset,
                              preferredDayIndex: nextDay,
                              isSlotOccupied,
                              zdtNow: roClock.zdt,
                            }).hourSlot;
                        setQcError(null);
                        setQuickCreateCell({
                          weekOffset: quickCreateCell.weekOffset,
                          dayIndex: nextDay,
                          hourSlot: nextSlot,
                        });
                      }}
                      className="w-full tahoe-card-inner rounded-full px-3.5 py-2 text-white font-bold border border-white/15"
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
                      htmlFor={`${qcFormId}-slot`}
                      className="block font-bold text-white/75 mb-1"
                    >
                      Ordinea comenzii pe zi
                    </label>
                    <select
                      id={`${qcFormId}-slot`}
                      name="hourSlot"
                      value={quickCreateCell.hourSlot}
                      onChange={(e) => {
                        setQcError(null);
                        setQuickCreateCell({
                          ...quickCreateCell,
                          hourSlot: e.target.value,
                        });
                      }}
                      className="w-full tahoe-card-inner rounded-full px-3.5 py-2 text-white font-bold border border-white/15 tabular-nums"
                    >
                      {HOUR_SLOTS.map((slot) => {
                        const slotPast = isPlanningSlotInPast(
                          modalDay.isoDate,
                          slot,
                          roClock.zdt
                        );
                        const occupied = isSlotOccupied(
                          quickCreateCell.weekOffset,
                          quickCreateCell.dayIndex,
                          slot
                        );
                        return (
                          <option
                            key={slot}
                            value={slot}
                            disabled={slotPast}
                            className="bg-slate-900 text-white"
                          >
                            {formatPlanningOrderPosition(slot)}{' '}
                            {slotPast
                              ? '· zi încheiată'
                              : occupied
                                ? '· ocupat (+grupaj)'
                                : '· liber'}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>

                <ClientDropdownSelect
                  label="Client / Denumire Cursă (din Baza de Clienți)"
                  value={qcClient}
                  onChange={setQcClient}
                  onSelectClientRecord={(client) => {
                    setQcFrom(client.defaultFromCity);
                    setQcTo(client.defaultToCity);
                    setQcLdm(String(client.defaultLdm));
                    setQcWeight(String(client.defaultWeightTons));
                    setQcTemp(String(client.defaultTemp));
                  }}
                />

                {/* Live Geolocation Bar ("Identifică unde sunt" + Poziția GPS a camionului selectat) */}
                <div className="p-2.5 rounded-2xl tahoe-card-inner border border-[#0A84FF]/35 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleQcIdentifyMyLocation('from')}
                      disabled={qcLocatingGps}
                      className="px-3 py-1.5 rounded-full tahoe-btn-primary text-[11px] font-extrabold text-white inline-flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-60"
                    >
                      {qcLocatingGps ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                      ) : (
                        <LocateFixed className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>
                        {qcLocatingGps
                          ? 'Se identifică unde ești...'
                          : 'Identifică unde sunt (GPS Live)'}
                      </span>
                    </button>

                    {selectedQcTrailerObj && (
                      <button
                        type="button"
                        onClick={() =>
                          setQcFrom(
                            selectedQcTrailerObj.currentLocation.city.split(' (')[0]
                          )
                        }
                        title="Preia orașul în care se află acum camionul selectat"
                        className="px-2.5 py-1 rounded-full tahoe-btn-secondary text-[10.5px] font-bold text-white/85 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Radio className="w-3 h-3 text-[#30D158] shrink-0" />
                        <span className="truncate max-w-[165px]">
                          Camion: {selectedQcTrailerObj.currentLocation.city.split(' (')[0]}
                        </span>
                      </button>
                    )}
                  </div>

                  {qcDetectedGps && (
                    <div
                      role="status"
                      aria-live="polite"
                      className="px-2.5 py-1.5 rounded-xl bg-emerald-500/12 border border-emerald-500/35 text-[10.5px] space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-[#30D158] truncate inline-flex items-center gap-1">
                          <LocateFixed className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>Localizat: {qcDetectedGps.city} (±{qcDetectedGps.accuracyMeters}m)</span>
                        </span>
                        <a
                          href={`https://www.google.com/maps?q=${qcDetectedGps.lat},${qcDetectedGps.lng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 text-[10px] font-extrabold text-[#0A84FF] hover:underline shrink-0"
                        >
                          <span>Hartă GPS</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      </div>
                      <div className="text-white/75 truncate text-[10px]">
                        {qcDetectedGps.fullAddress}
                      </div>
                      <div className="flex items-center gap-1.5 pt-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setQcFrom(qcDetectedGps.city);
                            setQcPickupAddress((prev) =>
                              prev.trim() ? prev : qcDetectedGps.fullAddress
                            );
                          }}
                          className="px-2.5 py-0.5 rounded-full bg-[#0A84FF]/20 hover:bg-[#0A84FF]/30 border border-[#0A84FF]/40 text-[#64D2FF] text-[10px] font-extrabold cursor-pointer"
                        >
                          Pune la Încărcare
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setQcTo(qcDetectedGps.city);
                            setQcDeliveryAddress((prev) =>
                              prev.trim() ? prev : qcDetectedGps.fullAddress
                            );
                          }}
                          className="px-2.5 py-0.5 rounded-full tahoe-btn-secondary text-white/85 text-[10px] font-bold cursor-pointer"
                        >
                          Pune la Descărcare
                        </button>
                      </div>
                    </div>
                  )}

                  {qcGpsError && (
                    <div
                      role="alert"
                      className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-300 text-[10.5px] font-semibold flex items-start gap-1.5"
                    >
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{qcGpsError}</span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <GoogleMapsAddressInput
                    label="Încărcare"
                    required
                    value={qcFrom}
                    onChange={setQcFrom}
                    onSelectPlace={(place) =>
                      setQcPickupAddress((prev) =>
                        prev.trim() ? prev : place.fullAddress
                      )
                    }
                    placeholder="Ex: Oradea, Calea Borșului 45..."
                  />
                  <GoogleMapsAddressInput
                    label="Descărcare"
                    required
                    value={qcTo}
                    onChange={setQcTo}
                    onSelectPlace={(place) =>
                      setQcDeliveryAddress((prev) =>
                        prev.trim() ? prev : place.fullAddress
                      )
                    }
                    placeholder="Ex: Rotterdam, Waalhaven 85..."
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label
                      htmlFor={`${qcFormId}-pickup-addr`}
                      className="block text-[10.5px] font-semibold text-white/70 mb-1"
                    >
                      Adresă exactă încărcare
                    </label>
                    <input
                      id={`${qcFormId}-pickup-addr`}
                      name="pickupAddress"
                      type="text"
                      value={qcPickupAddress}
                      onChange={(e) => setQcPickupAddress(e.target.value)}
                      placeholder="Stradă, nr., cod poștal..."
                      className="w-full tahoe-card-inner rounded-full px-3 py-1.5 text-[11px] text-white font-medium border border-white/15"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`${qcFormId}-delivery-addr`}
                      className="block text-[10.5px] font-semibold text-white/70 mb-1"
                    >
                      Adresă exactă descărcare
                    </label>
                    <input
                      id={`${qcFormId}-delivery-addr`}
                      name="deliveryAddress"
                      type="text"
                      value={qcDeliveryAddress}
                      onChange={(e) => setQcDeliveryAddress(e.target.value)}
                      placeholder="Stradă, nr., cod poștal..."
                      className="w-full tahoe-card-inner rounded-full px-3 py-1.5 text-[11px] text-white font-medium border border-white/15"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`${qcFormId}-client-ref`}
                      className="block text-[10.5px] font-semibold text-white/70 mb-1"
                    >
                      Ref. Comandă client
                    </label>
                    <input
                      id={`${qcFormId}-client-ref`}
                      name="clientRef"
                      type="text"
                      value={qcClientRef}
                      onChange={(e) => setQcClientRef(e.target.value)}
                      placeholder="Ex: PO-88412"
                      className="w-full tahoe-card-inner rounded-full px-3 py-1.5 text-[11px] text-white font-medium border border-white/15"
                    />
                  </div>
                </div>

              {/* Live Road Distance & HGV 40T Drive Preview */}
              {(() => {
                const qcDistLabel = buildRoadDistanceWithDetourLabel(qcFrom, qcTo, 0);
                const qcKmNum = parseInt(qcDistLabel.split(' km')[0].replace(/\./g, ''), 10) || 450;
                const qcHgv = computeHgvRouteMetrics(qcKmNum, { isHgv: true });
                return (
                  <div className="px-3 py-2 rounded-2xl tahoe-card-inner border border-[#0A84FF]/30 flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
                    <span className="text-white/70 font-semibold">
                      Rută Camion 40T (73 km/h + CE 561):
                    </span>
                    <span className="font-extrabold text-[#64D2FF]">
                      {qcDistLabel} · {qcHgv.tachoBreakdownRo}
                    </span>
                  </div>
                );
              })()}

              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label
                    htmlFor={`${qcFormId}-ldm`}
                    className="block font-bold text-white/75 mb-1"
                  >
                    LDM (m)
                  </label>
                  <input
                    id={`${qcFormId}-ldm`}
                    name="ldm"
                    type="number"
                    step="0.2"
                    min="0.4"
                    max="13.6"
                    required
                    value={qcLdm}
                    onChange={(e) => setQcLdm(e.target.value)}
                    className="w-full tahoe-card-inner rounded-full px-3 py-2 text-white tabular-nums font-bold border border-white/15"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`${qcFormId}-weight`}
                    className="block font-bold text-white/75 mb-1"
                  >
                    Tonaj (T)
                  </label>
                  <input
                    id={`${qcFormId}-weight`}
                    name="weightTons"
                    type="number"
                    step="0.1"
                    min="0.1"
                    max="24"
                    required
                    value={qcWeight}
                    onChange={(e) => setQcWeight(e.target.value)}
                    className="w-full tahoe-card-inner rounded-full px-3 py-2 text-white tabular-nums font-bold border border-white/15"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`${qcFormId}-pallets`}
                    className="block font-bold text-white/75 mb-1"
                  >
                    Paleți
                  </label>
                  <input
                    id={`${qcFormId}-pallets`}
                    name="pallets"
                    type="number"
                    min="1"
                    max="33"
                    required
                    value={qcPallets}
                    onChange={(e) => setQcPallets(e.target.value)}
                    className="w-full tahoe-card-inner rounded-full px-3 py-2 text-white tabular-nums font-bold border border-white/15"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`${qcFormId}-temp`}
                    className="block font-bold text-white/75 mb-1"
                  >
                    Temp (°C)
                  </label>
                  <input
                    id={`${qcFormId}-temp`}
                    name="tempCelsius"
                    type="number"
                    required
                    value={qcTemp}
                    onChange={(e) => setQcTemp(e.target.value)}
                    className="w-full tahoe-card-inner rounded-full px-3 py-2 text-white tabular-nums font-bold border border-white/15"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor={`${qcFormId}-pallet-type`}
                    className="block font-bold text-white/75 mb-1"
                  >
                    Tip Palet (opțional)
                  </label>
                  <select
                    id={`${qcFormId}-pallet-type`}
                    name="palletType"
                    value={qcPalletType}
                    onChange={(e) => setQcPalletType(e.target.value as CargoPalletType)}
                    className="w-full tahoe-card-inner rounded-full px-3.5 py-2 text-white font-bold border border-white/15"
                  >
                    <option value="Europallet" className="bg-slate-900 text-white">Europallet</option>
                    <option value="Blokpallet" className="bg-slate-900 text-white">Blokpallet</option>
                    <option value="CC TAG 6" className="bg-slate-900 text-white">CC TAG 6</option>
                    <option value="Eenmalige" className="bg-slate-900 text-white">Eenmalige</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor={`${qcFormId}-trailer`}
                    className="block font-bold text-white/75 mb-1"
                  >
                    Remorcă
                  </label>
                  <select
                    id={`${qcFormId}-trailer`}
                    name="trailerId"
                    value={qcTrailerId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setQcTrailerId(id);
                      const known = trailers.find((t) => t.id === id);
                      if (known) setQcTractorId(known.tractorId.split(' (')[0]);
                    }}
                    className="w-full tahoe-card-inner rounded-full px-3.5 py-2 text-white font-bold border border-white/15"
                  >
                    <optgroup label="Cu șofer și curse în plan">
                      {trailers.map((t) => (
                        <option key={t.id} value={t.id} className="bg-slate-900 text-white">
                          {t.id} · {t.driver1.name}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label={`Fără cursă alocată (${idleTrailers.length})`}>
                      {idleTrailers.map((v) => (
                        <option key={v.plate} value={v.plate} className="bg-slate-900 text-white">
                          {v.plate} · {v.company}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor={`${qcFormId}-tractor`}
                    className="block font-bold text-white/75 mb-1"
                  >
                    Cap tractor
                  </label>
                  <select
                    id={`${qcFormId}-tractor`}
                    name="tractorId"
                    value={qcTractorId}
                    onChange={(e) => setQcTractorId(e.target.value)}
                    className="w-full tahoe-card-inner rounded-full px-3.5 py-2 text-white font-bold border border-white/15"
                  >
                    <optgroup label="Cu șofer în plan">
                      {trailers.map((t) => {
                        const plate = t.tractorId.split(' (')[0];
                        return (
                          <option key={plate} value={plate} className="bg-slate-900 text-white">
                            {plate} · {t.driver1.name}
                          </option>
                        );
                      })}
                    </optgroup>
                    <optgroup label={`Libere (${idleTractors.length})`}>
                      {idleTractors.map((v) => (
                        <option key={v.plate} value={v.plate} className="bg-slate-900 text-white">
                          {v.plate} · {v.company}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </div>
              </div>

              {selectedQcTrailerObj && (() => {
                const parseQcFloat = (val: string, fallback: number): number => {
                  const n = parseFloat(val.trim().replace(',', '.'));
                  return Number.isFinite(n) ? n : fallback;
                };
                const liveLdm = Math.min(13.6, Math.max(0.4, parseQcFloat(qcLdm, 2.4)));
                const liveWeight = Math.min(24.0, Math.max(0.2, parseQcFloat(qcWeight, 3.5)));
                const livePallets = Math.max(1, Math.round(parseQcFloat(qcPallets, 6)));
                const liveTemp = Math.round(parseQcFloat(qcTemp, 4));
                const liveRev = Math.max(50, Math.round(parseQcFloat(qcRevenue, 500)));
                const compat = evaluateTrailerQuickCompatibility(selectedQcTrailerObj, {
                  clientName: qcClient,
                  fromCity: qcFrom,
                  toCity: qcTo,
                  ldm: liveLdm,
                  weightTons: liveWeight,
                  pallets: livePallets,
                  tempCelsius: liveTemp,
                  revenueEur: liveRev,
                  hourSlot: quickCreateCell.hourSlot,
                });
                const hasWarning =
                  compat.ldmExceeds ||
                  compat.tempConflict ||
                  compat.weightExceeds ||
                  compat.evaluation.verdict === 'blocked';
                const isTight = !hasWarning && compat.evaluation.verdict === 'tight';
                const z1Text = `${selectedQcTrailerObj.zone1Temp > 0 ? '+' : ''}${selectedQcTrailerObj.zone1Temp}°C`;
                const z2Text = `${selectedQcTrailerObj.zone2Temp > 0 ? '+' : ''}${selectedQcTrailerObj.zone2Temp}°C`;

                return (
                  <div
                    role="status"
                    data-testid="qc-compatibility-pill"
                    className={`px-3 py-1.5 rounded-2xl border text-[11px] font-semibold flex items-start gap-2 ${
                      hasWarning
                        ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                        : isTight
                          ? 'bg-amber-500/10 border-amber-400/30 text-amber-200'
                          : 'bg-emerald-500/12 border-emerald-500/35 text-emerald-300'
                    }`}
                  >
                    {hasWarning || isTight ? (
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                    )}
                    <span className="leading-snug">
                      {hasWarning
                        ? [
                            compat.ldmExceeds
                              ? `Atenție capacitate ${selectedQcTrailerObj.id}: ${liveLdm.toFixed(1)} LDM depășește ${selectedQcTrailerObj.freeLdm.toFixed(1)} LDM liberi.`
                              : '',
                            compat.tempConflict
                              ? `Regim ${liveTemp > 0 ? `+${liveTemp}` : liveTemp}°C diferă de zonele (${z1Text} / ${z2Text}).`
                              : '',
                            compat.weightExceeds
                              ? `Tonaj cumulat peste limita remorcii (${selectedQcTrailerObj.maxWeightTons.toFixed(1)} T).`
                              : '',
                            !compat.ldmExceeds &&
                            !compat.tempConflict &&
                            !compat.weightExceeds &&
                            compat.evaluation.reasons[0]
                              ? compat.evaluation.reasons[0]
                              : '',
                          ]
                            .filter(Boolean)
                            .join(' ')
                        : isTight
                          ? `Strâmt: ${compat.evaluation.headline} (${selectedQcTrailerObj.freeLdm.toFixed(1)} LDM liberi)`
                          : `OK · Compatibil cu ${selectedQcTrailerObj.id} (${selectedQcTrailerObj.freeLdm.toFixed(1)} LDM liberi · Z1 ${z1Text} / Z2 ${z2Text})`}
                    </span>
                  </div>
                );
              })()}

              <div className="grid grid-cols-2 gap-3">

                <div>
                  <label
                    htmlFor={`${qcFormId}-revenue`}
                    className="block font-bold text-white/75 mb-1"
                  >
                    Tarif Agreat (EUR)
                  </label>
                  <input
                    id={`${qcFormId}-revenue`}
                    name="revenueEur"
                    type="number"
                    min="50"
                    required
                    value={qcRevenue}
                    onChange={(e) => setQcRevenue(e.target.value)}
                    className="w-full tahoe-card-inner rounded-full px-3.5 py-2 text-[#30D158] tabular-nums font-extrabold border border-[#30D158]/40"
                  />
                </div>

                <div>
                  <label
                    htmlFor={`${qcFormId}-theme`}
                    className="block font-bold text-white/75 mb-1"
                  >
                    Culoare Card
                  </label>
                  <select
                    id={`${qcFormId}-theme`}
                    name="colorTheme"
                    value={qcTheme}
                    onChange={(e) =>
                      setQcTheme(
                        e.target.value as 'blue' | 'green' | 'amber' | 'purple'
                      )
                    }
                    className="w-full tahoe-card-inner rounded-full px-3.5 py-2 text-white font-bold border border-white/15"
                  >
                    <option value="blue" className="bg-slate-900 text-white">Albastru (Confirmate)</option>
                    <option value="green" className="bg-slate-900 text-white">Verde (Grupaj Activ)</option>
                    <option value="amber" className="bg-slate-900 text-white">Galben (Descărcare / Parțial)</option>
                    <option value="purple" className="bg-slate-900 text-white">Mov (Prioritar / Swap)</option>
                  </select>
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={closeQuickCreateModal}
                  className="px-4 py-2.5 rounded-full tahoe-btn-secondary text-white font-bold cursor-pointer"
                >
                  Anulează
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-full tahoe-btn-primary text-white font-bold shadow-md cursor-pointer"
                >
                  + Salvează Cursa ({modalDay.short} {modalDay.dayNum} · #{getPlanningOrderNumber(quickCreateCell.hourSlot)})
                </button>
              </div>
            </form>
          </div>
        </div>
        );
      })()}

      {/* IN-APP CONFIRMATION POPUP (`<dialog>`) WHEN MOVING OR REORDERING A PLANNING CARD */}
      <dialog
        ref={moveDialogRef}
        {...({ closedby: 'any' } as React.DialogHTMLAttributes<HTMLDialogElement>)}
        aria-labelledby={moveDialogTitleId}
        className="tps-confirm-dialog"
        onClose={(e) => {
          const dialog = e.currentTarget;
          const action = dialog.returnValue;
          dialog.returnValue = '';
          if (action === 'confirm' && pendingCardMove) {
            applyConfirmedCardMove(pendingCardMove);
          }
          setPendingCardMove(null);
        }}
      >
        {pendingCardMove && (() => {
          const moveTrailer = trailers.find(
            (t) => t.id === pendingCardMove.card.trailerId
          );
          const moveTractorPlate =
            pendingCardMove.card.tractorPlate ??
            (moveTrailer ? moveTrailer.tractorId.split(' (')[0] : '—');
          const hasTwoPlates =
            moveTractorPlate !== pendingCardMove.card.trailerId &&
            moveTractorPlate !== '—';

          return (
            <div className="tahoe-glass-elevated rounded-[26px] p-5 sm:p-6 space-y-4 shadow-2xl border border-white/20">
              <div className="flex items-start justify-between gap-3 border-b border-white/15 pb-3.5">
                <div className="min-w-0 flex-1">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold uppercase tracking-wider bg-[#0A84FF]/15 text-[#64D2FF] border border-[#0A84FF]/35">
                    <RefreshCw className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>Confirmare mutare comandă</span>
                  </span>
                  <h2
                    id={moveDialogTitleId}
                    className="text-base sm:text-lg font-extrabold text-white mt-1.5 leading-snug"
                  >
                    Ești sigur că vrei să muți această comandă?
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => moveDialogRef.current?.close()}
                  aria-label="Închide fereastra de confirmare"
                  className="w-8 h-8 rounded-full tahoe-card-inner border border-white/15 hover:bg-white/15 text-white flex items-center justify-center cursor-pointer shrink-0 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Card Summary */}
              <div className="tahoe-card-inner rounded-2xl p-3.5 space-y-2 border border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-extrabold text-white truncate">
                    {pendingCardMove.card.clientName}
                  </span>
                  <span className="text-xs font-extrabold text-[#64D2FF] tabular-nums shrink-0">
                    {pendingCardMove.card.ldm.toFixed(1)} LDM ·{' '}
                    {pendingCardMove.card.weightTons.toFixed(1)} T
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/75">
                  <span className="inline-flex items-center gap-1 font-semibold truncate">
                    <MapPin className="w-3.5 h-3.5 text-[#0A84FF] shrink-0" aria-hidden="true" />
                    <span>{pendingCardMove.card.routeLabel}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 shrink-0">
                    {hasTwoPlates && (
                      <>
                        {renderEuroRoPlate(moveTractorPlate, true)}
                        <span className="text-[10px] font-black text-white/60">+</span>
                      </>
                    )}
                    {renderEuroRoPlate(pendingCardMove.card.trailerId, true)}
                  </span>
                </div>
              </div>

              {/* From -> To Order Position */}
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-2.5 text-xs">
                <div className="tahoe-card-inner rounded-2xl p-3 border border-white/10">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-white/55">
                    Poziție actuală
                  </div>
                  <div className="text-sm font-extrabold text-white mt-0.5">
                    {pendingCardMove.fromDayLabel} ({pendingCardMove.fromDayDate})
                    {pendingCardMove.fromIsToday ? ' · AZI' : ''}
                  </div>
                  <div className="text-xs font-bold text-white/70 tabular-nums mt-0.5">
                    Ordinea #{pendingCardMove.fromOrderNum}
                  </div>
                </div>

                <div className="hidden sm:flex w-8 h-8 rounded-full bg-[#0A84FF]/15 border border-[#0A84FF]/35 items-center justify-center text-[#0A84FF] shrink-0">
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </div>

                <div className="tahoe-card-inner rounded-2xl p-3 border border-[#0A84FF]/45 bg-[#0A84FF]/10">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#64D2FF]">
                    Noua poziție
                  </div>
                  <div className="text-sm font-extrabold text-white mt-0.5">
                    {pendingCardMove.toDayLabel} ({pendingCardMove.toDayDate})
                    {pendingCardMove.toIsToday ? ' · AZI' : ''}
                  </div>
                  <div className="text-xs font-extrabold text-[#64D2FF] tabular-nums mt-0.5">
                    Ordinea #{pendingCardMove.toOrderNum}
                  </div>
                </div>
              </div>

              {pendingCardMove.swapWithCard && (
                <div className="px-3.5 py-2 rounded-2xl bg-[#0A84FF]/12 border border-[#0A84FF]/35 text-[11.5px] font-bold text-[#64D2FF] flex items-center gap-2">
                  <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Schimbă ordinea pe aceeași zi cu „{pendingCardMove.swapWithCard.clientName}” (#{pendingCardMove.fromOrderNum} ↔ #{pendingCardMove.toOrderNum}).
                  </span>
                </div>
              )}

              {pendingCardMove.toIsPastDay &&
                !(
                  pendingCardMove.fromWeekOffset ===
                    pendingCardMove.toWeekOffset &&
                  pendingCardMove.fromDayIndex === pendingCardMove.toDayIndex
                ) && (
                  <div className="px-3.5 py-2 rounded-2xl bg-amber-500/15 border border-amber-500/35 text-[11.5px] font-semibold text-amber-300 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Notă: {pendingCardMove.toDayLabel} ({pendingCardMove.toDayDate}) este o zi anterioară zilei de azi, dar poți confirma mutarea comenzii dacă dorești.
                    </span>
                  </div>
                )}

              <p className="text-xs text-white/70 leading-relaxed">
                Planificarea ține cont de zi și de ordinea comenzilor pe zi, fără restricție de oră.
              </p>

              <form method="dialog" className="pt-1 flex items-center justify-end gap-2.5">
                <button
                  value="cancel"
                  autoFocus
                  className="px-4 py-2.5 rounded-full tahoe-btn-secondary text-xs font-bold text-white cursor-pointer"
                >
                  Nu, păstrează
                </button>
                <button
                  value="confirm"
                  className="px-5 py-2.5 rounded-full tahoe-btn-primary text-xs font-extrabold text-white shadow-md cursor-pointer"
                >
                  Da, mută comanda
                </button>
              </form>
            </div>
          );
        })()}
      </dialog>

      {/* POP-UP TRIP GRUPAT: Listă curse înglobate + Tip cursă + Șoferi + Export PDF fără preț */}
      {selectedTripDetail && (() => {
        const trip = selectedTripDetail;
        const dirMeta = TRIP_DIRECTION_META[trip.tripType];
        const tripDayMeta =
          getPlanningWeekMeta(trip.weekOffset, roClock.zdt).days[trip.dayIndex] ||
          WEEK_DAYS[trip.dayIndex];
        const isTwoPlates =
          trip.tractorPlate !== trip.trailerId && trip.tractorPlate !== '—';
        const tripFormatTemp = (t: number) => `${t > 0 ? `+${t}` : t}°C`;

        return (
          <div
            onClick={() => setSelectedTripDetailKey(null)}
            className="modal-backdrop-lock fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto overscroll-contain"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label={`Detalii ${trip.tripNumber}`}
              data-testid="trip-detail-modal"
              className="tahoe-glass-elevated rounded-[26px] sm:rounded-[30px] max-w-4xl w-full p-4 sm:p-6 space-y-4 shadow-2xl border border-white/20 my-auto max-h-[92vh] overflow-y-auto overscroll-contain"
            >
              {/* Trip Modal Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/15 pb-3.5">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-[#0A84FF] text-white tabular-nums">
                      {trip.tripNumber}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${dirMeta.badgeClass}`}>
                      {dirMeta.label}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/10 text-white/85">
                      {tripDayMeta.label} ({tripDayMeta.date})
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/35">
                      {trip.clientCount} {trip.clientCount === 1 ? 'client' : 'clienți'} · {trip.cargoCount} {trip.cargoCount === 1 ? 'marfă' : 'mărfuri'}
                    </span>
                  </div>

                  <h2 className="text-lg sm:text-xl font-extrabold text-white flex flex-wrap items-center gap-2 leading-tight">
                    <span>{trip.firstStop} → {trip.lastStop}</span>
                    {trip.intermediateStops.length > 0 && (
                      <span className="text-xs font-semibold text-white/60">
                        (via {trip.intermediateStops.join(' · ')})
                      </span>
                    )}
                  </h2>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-white/80">
                    {isTwoPlates && (
                      <>
                        {renderEuroRoPlate(trip.tractorPlate, false)}
                        <span className="font-black text-white/50">+</span>
                      </>
                    )}
                    {renderEuroRoPlate(trip.trailerId, false)}
                    <span className="text-white/35">·</span>
                    <span className="inline-flex items-center gap-1 font-bold text-white">
                      <Users className="w-3.5 h-3.5 text-[#64D2FF]" />
                      <span>{trip.driver2Name ? `Echipaj: ${trip.driversLabel}` : `Șofer: ${trip.driver1Name}`}</span>
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    data-testid="trip-export-pdf-btn"
                    onClick={() => setPrintableTripKey(trip.tripKey)}
                    className="px-3.5 py-2 rounded-full bg-[#0A84FF] hover:bg-[#0070e0] text-white text-xs font-extrabold flex items-center gap-1.5 shadow-md cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 shrink-0" />
                    <span>Export PDF Trip (Fără Preț)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedTripDetailKey(null)}
                    aria-label="Închide fereastra Trip"
                    className="w-9 h-9 rounded-full tahoe-card-inner border border-white/15 hover:bg-white/15 text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Trip Totals & Config Controls */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="tahoe-card-inner rounded-2xl p-3">
                  <div className="text-[10px] font-bold uppercase text-white/55">Total Podea</div>
                  <div className="text-base font-black text-[#64D2FF] tabular-nums mt-0.5">
                    {trip.totalLdm.toFixed(1)} / 13.6 LDM
                  </div>
                </div>
                <div className="tahoe-card-inner rounded-2xl p-3">
                  <div className="text-[10px] font-bold uppercase text-white/55">Tonaj Cumulat</div>
                  <div className="text-base font-black text-[#FF9F0A] tabular-nums mt-0.5">
                    {trip.totalWeightTons.toFixed(1)} Tone
                  </div>
                </div>
                {!isDriverView && (
                  <div className="tahoe-card-inner rounded-2xl p-2.5">
                    <label className="block text-[10px] font-bold uppercase text-white/55 mb-1">
                      Tip Trip
                    </label>
                    <select
                      value={trip.tripType}
                      onChange={(e) => {
                        const nextType = e.target.value as TripDirectionType;
                        const memberIds = new Set(trip.cards.map((c) => c.id));
                        setCards((prev) =>
                          prev.map((c) =>
                            memberIds.has(c.id) ? { ...c, tripType: nextType } : c
                          )
                        );
                      }}
                      className="w-full bg-white/10 rounded-xl px-2.5 py-1 text-white font-bold border border-white/15 text-[11px]"
                    >
                      <option value="EXPORT" className="bg-slate-900 text-white">EXPORT</option>
                      <option value="IMPORT" className="bg-slate-900 text-white">IMPORT</option>
                      <option value="NATIONAL" className="bg-slate-900 text-white">NAȚIONAL</option>
                      <option value="INTERMEDIARA" className="bg-slate-900 text-white">INTERMEDIARĂ</option>
                    </select>
                  </div>
                )}
                {!isDriverView && (
                  <div className="tahoe-card-inner rounded-2xl p-2.5">
                    <label className="block text-[10px] font-bold uppercase text-white/55 mb-1">
                      Șofer 2 (Echipaj)
                    </label>
                    <input
                      type="text"
                      value={trip.cards[0]?.coDriverName ?? ''}
                      onChange={(e) => {
                        const nextCoDriver = e.target.value;
                        const memberIds = new Set(trip.cards.map((c) => c.id));
                        setCards((prev) =>
                          prev.map((c) =>
                            memberIds.has(c.id)
                              ? { ...c, coDriverName: nextCoDriver }
                              : c
                          )
                        );
                      }}
                      placeholder="Opțional (echipaj)"
                      className="w-full bg-white/10 rounded-xl px-2.5 py-1 text-white font-bold border border-white/15 text-[11px]"
                    />
                  </div>
                )}
              </div>

              {/* Constituents List: Every Order Included in This Trip */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-[#64D2FF]">
                    Comenzi &amp; Partide de Marfă Înglobate ({trip.cards.length})
                  </div>
                  {!isDriverView && (
                    <button
                      type="button"
                      onClick={() => {
                        const freeSlot =
                          HOUR_SLOTS.find(
                            (h) => !isSlotOccupied(trip.weekOffset, trip.dayIndex, h)
                          ) || HOUR_SLOTS[HOUR_SLOTS.length - 1];
                        setQcTrailerId(trip.trailerId);
                        setQcTractorId(trip.tractorPlate);
                        setQcError(null);
                        setSelectedTripDetailKey(null);
                        setQuickCreateCell({
                          weekOffset: trip.weekOffset,
                          dayIndex: trip.dayIndex,
                          hourSlot: freeSlot,
                          targetTripNumber: trip.tripNumber,
                        });
                      }}
                      className="px-3 py-1.5 rounded-full bg-[#30D158]/15 hover:bg-[#30D158]/25 border border-[#30D158]/40 text-[#30D158] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Adaugă cursă în {trip.tripNumber}</span>
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  {trip.cards.map((ordCard, idx) => {
                    const ordLife = getPlanningCardLifecycle(
                      ordCard,
                      trailers,
                      roClock.zdt
                    );
                    const refKeys = new Set(
                      [ordCard.id, ordCard.linkedLoadId]
                        .filter(Boolean)
                        .map((v) => String(v).trim().toLowerCase())
                    );
                    const clientPdfDoc = tripDocs.find(
                      (d) =>
                        normalizePlateMatch(d.trailerId) ===
                          normalizePlateMatch(ordCard.trailerId) &&
                        refKeys.has((d.tripRef || '').trim().toLowerCase())
                    );

                    return (
                      <div
                        key={ordCard.id}
                        data-testid={`trip-order-row-${ordCard.id}`}
                        onClick={() => {
                          setActiveTripBreadcrumbKey(trip.tripKey);
                          setSelectedTripDetailKey(null);
                          setSelectedCardDetail(ordCard);
                        }}
                        className="tahoe-card-inner rounded-2xl p-3.5 border border-white/12 hover:border-[#0A84FF]/55 hover:bg-white/[0.06] transition cursor-pointer flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded-full bg-[#0A84FF]/20 text-[#64D2FF] text-[10px] font-black tabular-nums">
                              #{idx + 1}
                            </span>
                            <span className="font-extrabold text-sm text-white">
                              {ordCard.clientName}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-white/10 text-[10.5px] font-extrabold text-[#64D2FF] tabular-nums">
                              {ordCard.ldm.toFixed(1)} LDM
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-white/10 text-[10.5px] font-extrabold text-[#FF9F0A] tabular-nums">
                              {ordCard.weightTons.toFixed(1)} T
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-cyan-500/15 text-cyan-300 text-[10.5px] font-bold tabular-nums">
                              {tripFormatTemp(ordCard.tempCelsius)}
                            </span>
                            <span className="text-[10px] font-bold text-white/55">
                              · {ordLife.badgeLabel}
                            </span>
                          </div>
                          <div className="text-xs text-white/80 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="font-bold text-[#64D2FF]">
                              {ordCard.routeLabel}
                            </span>
                            <span className="text-white/35">·</span>
                            <span>{ordCard.cargoSpec}</span>
                            {typeof ordCard.pallets === 'number' && ordCard.pallets > 0 && (
                              <>
                                <span className="text-white/35">·</span>
                                <span className="tabular-nums font-semibold">{ordCard.pallets} pal</span>
                              </>
                            )}
                            {ordCard.clientRef && (
                              <>
                                <span className="text-white/35">·</span>
                                <span className="tabular-nums font-semibold">Ref: {ordCard.clientRef}</span>
                              </>
                            )}
                            <span className="text-white/35">·</span>
                            <span className="text-white/60 tabular-nums">{ordCard.kmDist}</span>
                          </div>
                          {(ordCard.pickupAddress || ordCard.deliveryAddress) && (
                            <div className="text-[11px] text-white/60 truncate">
                              {[ordCard.pickupAddress, ordCard.deliveryAddress]
                                .filter(Boolean)
                                .join(' → ')}
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {clientPdfDoc && (
                            <a
                              href={
                                authToken
                                  ? buildTripDocFileUrl(clientPdfDoc.fileName, tenantId, authToken)
                                  : clientPdfDoc.localDataUrl || '#'
                              }
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="px-2.5 py-1.5 rounded-full bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-[11px] font-extrabold inline-flex items-center gap-1"
                            >
                              <FileText className="w-3 h-3" />
                              <span>PDF Client</span>
                            </a>
                          )}

                          {!isDriverView && trip.cards.length > 1 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                const newTripNo = getNextAvailableTripNumber(cards);
                                setCards((prev) =>
                                  prev.map((c) =>
                                    c.id === ordCard.id ? { ...c, tripNumber: newTripNo } : c
                                  )
                                );
                                setToastMessage(
                                  `Comanda „${ordCard.clientName}” a fost separată în ${newTripNo}.`
                                );
                              }}
                              title="Separă această comandă într-un număr nou de Trip"
                              className="px-2.5 py-1.5 rounded-full tahoe-btn-secondary text-[11px] font-bold text-white/80 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Split className="w-3 h-3" />
                              <span>Trip nou</span>
                            </button>
                          )}

                          <span className="px-3 py-1.5 rounded-full bg-[#0A84FF]/20 text-[#64D2FF] text-[11px] font-extrabold inline-flex items-center gap-1">
                            <span>Detalii</span>
                            <ArrowRight className="w-3 h-3" />
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Printable Driver-Safe Trip Sheet PDF (STRICT NO PRICES) */}
      <TripPdfModal
        trip={printableTrip}
        dayLabel={
          printableTrip
            ? (() => {
                const d =
                  getPlanningWeekMeta(printableTrip.weekOffset, roClock.zdt).days[
                    printableTrip.dayIndex
                  ] || WEEK_DAYS[printableTrip.dayIndex];
                return `${d.label} (${d.date})`;
              })()
            : ''
        }
        onClose={() => setPrintableTripKey(null)}
      />

      {/* Printable CMR & Fiscal Invoice Modal */}
      <CmrAndInvoiceModal
        docData={printableDoc}
        hideInvoice={isDriverView}
        onClose={() => setPrintableDoc(null)}
      />

      {/* Conflict Verification Modal when dropping a truck with LDM/temp/tacho/LIFO warnings */}
      {pendingTruckAssign && (
        <div
          className="modal-backdrop-lock fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setPendingTruckAssign(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Alocare ${pendingTruckAssign.trailer.id} → ${pendingTruckAssign.card.clientName}`}
            className="tahoe-glass-elevated rounded-[26px] max-w-md w-full p-5 space-y-4 border border-white/20 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold uppercase tracking-wider bg-[#FF9F0A]/20 text-[#FF9F0A] border border-[#FF9F0A]/40">
                  Verificare LDM / Bi-Temp / LIFO
                </span>
                <h3 className="text-base font-extrabold text-white mt-1.5">
                  Alocare {pendingTruckAssign.trailer.id} → {pendingTruckAssign.card.clientName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPendingTruckAssign(null)}
                className="w-8 h-8 rounded-full tahoe-card-inner border border-white/15 flex items-center justify-center text-white cursor-pointer"
                aria-label="Închide"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="tahoe-card-inner rounded-2xl p-3 space-y-1.5 text-xs">
              <div className="font-bold text-white">
                {pendingTruckAssign.evaluation.headline}
              </div>
              {pendingTruckAssign.evaluation.reasons.map((r) => (
                <div key={r} className="text-[#FF453A] font-semibold flex items-start gap-1.5">
                  <X className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{r}</span>
                </div>
              ))}
              {pendingTruckAssign.evaluation.warnings.map((w) => (
                <div key={w} className="text-[#FF9F0A] flex items-start gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{w}</span>
                </div>
              ))}
              {pendingTruckAssign.evaluation.lifoNote && (
                <div className="text-white/75 pt-1 border-t border-white/10">
                  {pendingTruckAssign.evaluation.lifoNote}
                </div>
              )}
              {pendingTruckAssign.evaluation.tachoNote && (
                <div className="text-white/75">{pendingTruckAssign.evaluation.tachoNote}</div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setPendingTruckAssign(null)}
                className="px-4 py-2 rounded-full tahoe-btn-secondary text-xs font-bold text-white cursor-pointer"
              >
                Anulează
              </button>
              <button
                type="button"
                onClick={() => {
                  commitTrailerAssignToCard(
                    pendingTruckAssign.trailer,
                    pendingTruckAssign.card,
                    pendingTruckAssign.evaluation
                  );
                  setPendingTruckAssign(null);
                }}
                className="px-4 py-2 rounded-full text-xs font-extrabold bg-[#0A84FF] text-white cursor-pointer hover:brightness-110 transition"
              >
                Alocă oricum pe {pendingTruckAssign.trailer.id}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: DETALII REMORCĂ & ANSAMBLU DIN CAMIOANE & REMORCI */}
      {selectedTrailerDetailId && (() => {
        const trailerObj = trailers.find((tr) => tr.id === selectedTrailerDetailId);
        if (!trailerObj) return null;
        const tractorPlate = trailerObj.tractorId.split(' (')[0];
        const isTwoPlates = tractorPlate !== trailerObj.id && tractorPlate !== '—';
        const trailerTrips = weekTripsAll.filter(
          (trip) => normalizePlateMatch(trip.trailerId) === normalizePlateMatch(trailerObj.id)
        );
        const trailerCards = weekCardsAll.filter(
          (c) => normalizePlateMatch(c.trailerId) === normalizePlateMatch(trailerObj.id)
        );
        const occupiedPct =
          trailerObj.totalLdm > 0
            ? Math.min(100, Math.round((trailerObj.occupiedLdm / trailerObj.totalLdm) * 100))
            : 0;

        return (
          <div
            onClick={() => setSelectedTrailerDetailId(null)}
            className="modal-backdrop-lock fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto overscroll-contain"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              data-testid="trailer-detail-modal"
              aria-label={`Detalii remorcă ${trailerObj.id}`}
              className="tahoe-glass-elevated rounded-[24px] sm:rounded-[28px] max-w-3xl w-full p-4 sm:p-6 space-y-4 shadow-2xl border border-white/20 my-auto max-h-[90vh] overflow-y-auto overscroll-contain"
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-3 border-b border-white/15 pb-3.5">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-black uppercase bg-[#0A84FF]/20 text-[#64D2FF] border border-[#0A84FF]/40">
                      DETALII REMORCĂ &amp; ANSAMBLU
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-[#30D158]/20 text-[#30D158] border border-[#30D158]/30">
                      {trailerObj.driver2 ? 'Echipaj (2 Șoferi)' : '1 Șofer'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    {isTwoPlates && (
                      <>
                        {renderEuroRoPlate(tractorPlate, false)}
                        <span className="font-black text-white/60">+</span>
                      </>
                    )}
                    {renderEuroRoPlate(trailerObj.id, false)}
                    <span className="text-sm font-bold text-white/80">
                      ({trailerObj.trailerType})
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedTrailerDetailId(null)}
                  aria-label="Închide detalii remorcă"
                  className="w-9 h-9 rounded-full tahoe-card-inner border border-white/15 hover:bg-white/15 text-white flex items-center justify-center cursor-pointer shrink-0 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Specs Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="tahoe-card-inner rounded-2xl p-3">
                  <div className="text-[10px] font-bold uppercase text-white/55">
                    CAPACITATE PODEA
                  </div>
                  <div className="text-base font-extrabold text-[#30D158] tabular-nums mt-0.5">
                    {trailerObj.freeLdm.toFixed(1)} LDM liberi
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-white/10 mt-1.5 overflow-hidden">
                    <div
                      className="h-full bg-[#0A84FF] rounded-full"
                      style={{ width: `${occupiedPct}%` }}
                    />
                  </div>
                  <div className="text-[10.5px] text-white/55 mt-1 tabular-nums">
                    Ocupat {trailerObj.occupiedLdm.toFixed(1)} / {trailerObj.totalLdm.toFixed(1)}m
                  </div>
                </div>

                <div className="tahoe-card-inner rounded-2xl p-3">
                  <div className="text-[10px] font-bold uppercase text-white/55">
                    REGIM TERMIC BI-TEMP
                  </div>
                  <div className="text-base font-extrabold text-[#64D2FF] tabular-nums mt-0.5">
                    {trailerObj.zone1Temp}°C / +{trailerObj.zone2Temp}°C
                  </div>
                  <div className="text-[10.5px] text-white/60 mt-1">
                    {trailerObj.trailerType.includes('Bi-Temp')
                      ? `Perete Z1 ${trailerObj.segments[0]?.zone1MaxLdm?.toFixed(1) || '6.0'}m / Z2 ${trailerObj.segments[0]?.zone2MaxLdm?.toFixed(1) || '7.6'}m`
                      : `Mono-Temp · ${trailerObj.currentWeightTons.toFixed(1)} / ${trailerObj.maxWeightTons.toFixed(1)} T`}
                  </div>
                </div>

                <div className="tahoe-card-inner rounded-2xl p-3">
                  <div className="text-[10px] font-bold uppercase text-white/55">
                    POZIȚIE GPS CURENTĂ
                  </div>
                  <div className="text-sm font-extrabold text-white mt-0.5 truncate">
                    {trailerObj.currentLocation.city} ({trailerObj.currentLocation.country})
                  </div>
                  <div className="text-[10.5px] text-white/60 mt-1 tabular-nums">
                    {trailerObj.currentLocation.speedKmh} km/h
                  </div>
                </div>

                <div className="tahoe-card-inner rounded-2xl p-3">
                  <div className="text-[10px] font-bold uppercase text-white/55">
                    ȘOFER / TAHOGRAF
                  </div>
                  <div className="text-sm font-extrabold text-white mt-0.5 truncate">
                    {trailerObj.driver1.name}
                    {trailerObj.driver2 ? ` + ${trailerObj.driver2.name}` : ''}
                  </div>
                  <div className="text-[10.5px] text-amber-400 font-semibold mt-1 tabular-nums">
                    Rămas azi: {trailerObj.driver1.remainingDailyDriveHours.toFixed(1)}h ·{' '}
                    {trailerObj.driver1.tachoStatus}
                  </div>
                </div>
              </div>

              {/* Trips Allocated This Week */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-white/75">
                    Trip-uri și Curse Alocate în {showTwoWeeks ? 'Perioada' : 'Săptămâna'} {horizonMeta.rangeLabel} ({trailerTrips.length} Trip-uri · {trailerCards.length} partide)
                  </div>
                  {!isDriverView && (
                    <button
                      type="button"
                      onClick={() => {
                        const firstFreeSlot = findFirstFutureEmptySlot(undefined, weekOffset);
                        setQcTrailerId(trailerObj.id);
                        setQcTractorId(tractorPlate);
                        setQcError(null);
                        setSelectedTrailerDetailId(null);
                        setQuickCreateCell({
                          weekOffset: firstFreeSlot.weekOffset,
                          dayIndex: firstFreeSlot.dayIndex,
                          hourSlot: firstFreeSlot.hourSlot,
                        });
                      }}
                      className="px-3 py-1.5 rounded-full bg-[#30D158]/20 hover:bg-[#30D158]/30 border border-[#30D158]/40 text-[#30D158] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Cursă nouă pe {trailerObj.id}</span>
                    </button>
                  )}
                </div>

                {trailerTrips.length === 0 ? (
                  <div className="tahoe-card-inner rounded-2xl p-4 text-xs text-white/65 border border-white/10">
                    Nu există curse alocate pentru <strong>{trailerObj.id}</strong> în această săptămână.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {trailerTrips.map((tr) => {
                      const dMeta = TRIP_DIRECTION_META[tr.tripType];
                      const trDay =
                        getPlanningWeekMeta(tr.weekOffset, roClock.zdt).days[tr.dayIndex] ||
                        WEEK_DAYS[tr.dayIndex];
                      return (
                        <div
                          key={tr.tripKey}
                          data-testid={`trailer-trip-row-${tr.tripNumber}`}
                          onClick={() => {
                            setSelectedTrailerDetailId(null);
                            setSelectedTripDetailKey(tr.tripKey);
                          }}
                          className="tahoe-card-inner rounded-2xl p-3 border border-white/12 hover:border-[#0A84FF]/55 hover:bg-white/[0.06] transition cursor-pointer flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="px-2 py-0.5 rounded-full bg-[#0A84FF]/20 text-[#64D2FF] text-[10.5px] font-black tabular-nums">
                                {tr.tripNumber}
                              </span>
                              <span
                                className="px-1.5 py-[2px] rounded text-[9px] font-black uppercase"
                                style={{ backgroundColor: dMeta.printBg, color: dMeta.printText }}
                              >
                                {dMeta.label}
                              </span>
                              <span className="text-[11px] font-bold text-white/65">
                                {trDay?.short} {trDay?.date}
                              </span>
                              <span className="text-[11px] font-extrabold text-[#64D2FF] tabular-nums">
                                {tr.totalLdm.toFixed(1)} LDM
                              </span>
                              <span className="text-[11px] font-extrabold text-[#FF9F0A] tabular-nums">
                                {tr.totalWeightTons.toFixed(1)} T
                              </span>
                            </div>
                            <div className="text-xs font-extrabold text-white truncate">
                              {tr.routeSummaryLabel} ·{' '}
                              <span className="font-semibold text-white/75">
                                {tr.clientNames.join(', ')}
                              </span>
                            </div>
                          </div>
                          <span className="px-2.5 py-1 rounded-full bg-[#0A84FF]/15 text-[#64D2FF] text-[11px] font-bold shrink-0">
                            Deschide Trip →
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};

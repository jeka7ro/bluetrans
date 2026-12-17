import type { CargoPalletType, OrderStopPoint } from '../data/mockData';
import { computeLdmFromPallets } from '../data/ldmEngine';
import { findCityCoords } from './smartLogisticsEngine';

export type OrderWorkflowStatus = 'PLANIFICAT' | 'DESCARCAT' | 'FINALIZAT' | 'FACTURAT';

export const WORKFLOW_STATUS_LIST: OrderWorkflowStatus[] = [
  'PLANIFICAT',
  'DESCARCAT',
  'FINALIZAT',
  'FACTURAT',
];

export interface WorkflowStatusMeta {
  id: OrderWorkflowStatus;
  label: string;
  compactShort: string;
  singularRo: string;
  pluralRo: string;
  description: string;
  pillDark: string;
  accentHex: string;
}

export const WORKFLOW_STATUS_META: Record<OrderWorkflowStatus, WorkflowStatusMeta> = {
  PLANIFICAT: {
    id: 'PLANIFICAT',
    label: 'PLANIFICAT',
    compactShort: 'Plan',
    singularRo: 'planificată',
    pluralRo: 'planificate',
    description: 'Cursă planificată / în derulare',
    pillDark: 'bg-[#0A84FF]/16 text-[#93C5FD] border-blue-400/45',
    accentHex: '#0A84FF',
  },
  DESCARCAT: {
    id: 'DESCARCAT',
    label: 'DESCARCAT',
    compactShort: 'Desc',
    singularRo: 'descărcată',
    pluralRo: 'descărcate',
    description: 'Marfă descărcată — gata de facturare',
    pillDark: 'bg-cyan-500/16 text-cyan-200 border-cyan-400/45',
    accentHex: '#06B6D4',
  },
  FINALIZAT: {
    id: 'FINALIZAT',
    label: 'FINALIZAT',
    compactShort: 'Fin',
    singularRo: 'finalizată',
    pluralRo: 'finalizate',
    description: 'Finalizată cu actele trimise spre client',
    pillDark: 'bg-teal-500/16 text-teal-200 border-teal-400/45',
    accentHex: '#14B8A6',
  },
  FACTURAT: {
    id: 'FACTURAT',
    label: 'FACTURAT',
    compactShort: 'Fact',
    singularRo: 'facturată',
    pluralRo: 'facturate',
    description: 'Factură emisă către client',
    pillDark: 'bg-emerald-500/18 text-emerald-200 border-emerald-400/50',
    accentHex: '#30D158',
  },
};

export interface WorkflowResolvableItem {
  workflowStatus?: OrderWorkflowStatus;
  completed?: boolean;
  status?: string;
  id?: string;
  linkedLoadId?: string;
  tripNumber?: string;
}

export function resolveOrderWorkflowStatus(
  item?: WorkflowResolvableItem | null,
  invoicedRefs?: Set<string>
): OrderWorkflowStatus {
  if (!item) return 'PLANIFICAT';
  if (
    item.workflowStatus === 'PLANIFICAT' ||
    item.workflowStatus === 'DESCARCAT' ||
    item.workflowStatus === 'FINALIZAT' ||
    item.workflowStatus === 'FACTURAT'
  ) {
    return item.workflowStatus;
  }

  if (invoicedRefs && invoicedRefs.size > 0) {
    const candidates = [item.linkedLoadId, item.id, item.tripNumber]
      .filter(Boolean)
      .map((v) => String(v).trim().toUpperCase());
    if (candidates.some((c) => invoicedRefs.has(c))) {
      return 'FACTURAT';
    }
  }

  const s = String(item.status || '').trim().toLowerCase();
  if (s === 'facturat' || s === 'facturată') return 'FACTURAT';
  if (item.completed === true || s === 'finalizată' || s === 'finalizat') return 'FINALIZAT';
  if (s === 'descărcare' || s === 'descărcat' || s === 'descărcată') return 'DESCARCAT';
  return 'PLANIFICAT';
}

export interface TripWorkflowSummary {
  counts: Record<OrderWorkflowStatus, number>;
  total: number;
  isMixed: boolean;
  lastOrderStatus: OrderWorkflowStatus;
  dominantStatus: OrderWorkflowStatus;
  badgeText: string;
  cardSummaryText: string;
}

export function summarizeTripWorkflowStatus(
  cards: WorkflowResolvableItem[],
  invoicedRefs?: Set<string>
): TripWorkflowSummary {
  const counts: Record<OrderWorkflowStatus, number> = {
    PLANIFICAT: 0,
    DESCARCAT: 0,
    FINALIZAT: 0,
    FACTURAT: 0,
  };
  if (!cards || cards.length === 0) {
    return {
      counts,
      total: 0,
      isMixed: false,
      lastOrderStatus: 'PLANIFICAT',
      dominantStatus: 'PLANIFICAT',
      badgeText: 'PLANIFICAT',
      cardSummaryText: 'PLANIFICAT',
    };
  }

  let lastOrderStatus: OrderWorkflowStatus = 'PLANIFICAT';
  for (const c of cards) {
    const st = resolveOrderWorkflowStatus(c, invoicedRefs);
    counts[st] += 1;
    lastOrderStatus = st;
  }

  const nonZero = WORKFLOW_STATUS_LIST.filter((st) => counts[st] > 0);
  const isMixed = nonZero.length > 1;
  const total = cards.length;

  if (!isMixed) {
    const single = nonZero[0] || lastOrderStatus;
    return {
      counts,
      total,
      isMixed: false,
      lastOrderStatus,
      dominantStatus: single,
      badgeText: WORKFLOW_STATUS_META[single].label,
      cardSummaryText: WORKFLOW_STATUS_META[single].label,
    };
  }

  // Order segments intuitively: FACTURAT / FINALIZAT / DESCARCAT / PLANIFICAT
  const displayOrder: OrderWorkflowStatus[] = ['FACTURAT', 'FINALIZAT', 'DESCARCAT', 'PLANIFICAT'];
  const activeOrdered = displayOrder.filter((st) => counts[st] > 0);

  const cardSummaryParts = activeOrdered.map((st, idx) => {
    const n = counts[st];
    const meta = WORKFLOW_STATUS_META[st];
    if (idx === 0) {
      return n === 1 ? `1 cursă ${meta.singularRo}` : `${n} curse ${meta.pluralRo}`;
    }
    return n === 1 ? `1 ${meta.singularRo}` : `${n} ${meta.pluralRo}`;
  });

  const badgeParts = activeOrdered.map(
    (st) => `${counts[st]} ${WORKFLOW_STATUS_META[st].compactShort}`
  );

  return {
    counts,
    total,
    isMixed: true,
    lastOrderStatus,
    dominantStatus: lastOrderStatus,
    badgeText: badgeParts.join(' / '),
    cardSummaryText: cardSummaryParts.join(' / '),
  };
}

/**
 * Calculează automat totalurile de paleți, tonaj și LDM dintr-un set de opriri (încărcări),
 * păstrând compatibilitatea completă cu calculele existente per palet.
 */
export function computeStopAutoLdm(
  pallets: number | undefined,
  palletType: CargoPalletType = 'Europallet',
  stackable = false
): number {
  const n = Math.max(0, Number(pallets) || 0);
  if (n <= 0) return 0;
  return computeLdmFromPallets(n, palletType, stackable);
}

export function sumStopsCargoMetrics(
  primary: { pallets?: number; weightTons?: number; ldm?: number; palletType?: CargoPalletType; stackable?: boolean },
  extras: OrderStopPoint[] = []
): { totalPallets: number; totalWeightTons: number; totalLdm: number } {
  const all = [primary, ...extras];
  let totalPallets = 0;
  let totalWeightTons = 0;
  let totalLdm = 0;
  for (const s of all) {
    const p = Math.max(0, Number(s.pallets) || 0);
    const w = Math.max(0, Number(s.weightTons) || 0);
    const l =
      typeof s.ldm === 'number' && s.ldm > 0
        ? s.ldm
        : computeStopAutoLdm(p, s.palletType || primary.palletType || 'Europallet', Boolean(s.stackable ?? primary.stackable));
    totalPallets += p;
    totalWeightTons += w;
    totalLdm += l;
  }
  return {
    totalPallets,
    totalWeightTons: Math.round(totalWeightTons * 100) / 100,
    totalLdm: Math.round(totalLdm * 100) / 100,
  };
}

const RO_MONTH_MAP: Record<string, number> = {
  ian: 0,
  ianuarie: 0,
  jan: 0,
  feb: 1,
  februarie: 1,
  mar: 2,
  martie: 2,
  apr: 3,
  aprilie: 3,
  mai: 4,
  may: 4,
  iun: 5,
  iunie: 5,
  jun: 5,
  iul: 6,
  iulie: 6,
  jul: 6,
  aug: 7,
  august: 7,
  sep: 8,
  septembrie: 8,
  noi: 10,
  noie: 10,
  noiembrie: 10,
  nov: 10,
  dec: 11,
  decembrie: 11,
  oct: 9,
  octombrie: 9,
};

const RO_WEEKDAY_OFFSET: Record<string, number> = {
  luni: 0,
  marti: 1,
  marți: 1,
  miercuri: 2,
  joi: 3,
  vineri: 4,
  sambata: 5,
  sâmbătă: 5,
  duminica: 6,
  duminică: 6,
};

/**
 * Parsează determinist date RO / ISO / Planning ("2026-12-17", "17.12.2026", "Joi (17 Dec) 08:00")
 * pentru sortare cronologică exactă în Comenzi & Curse.
 */
export function parseOrderChronologicalMs(
  rawDate?: string | null,
  fallbackIsoDate?: string | null,
  fallbackHourSlot?: string | null,
  referenceYear = 2026
): number {
  const hourMatch = String(fallbackHourSlot || rawDate || '').match(/(\d{1,2}):(\d{2})/);
  const hh = hourMatch ? Math.min(23, Number(hourMatch[1])) : 8;
  const mm = hourMatch ? Math.min(59, Number(hourMatch[2])) : 0;

  const s = String(rawDate || '').trim();
  if (s) {
    // ISO YYYY-MM-DD
    const isoM = s.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (isoM) {
      return new Date(Number(isoM[1]), Number(isoM[2]) - 1, Number(isoM[3]), hh, mm).getTime();
    }

    // DD.MM.YYYY or DD/MM/YYYY or DD.MM.YY
    const dmyFull = s.match(/(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/);
    if (dmyFull) {
      const d = Number(dmyFull[1]);
      const m = Number(dmyFull[2]);
      let y = Number(dmyFull[3]);
      if (y < 100) y += 2000;
      if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
        return new Date(y, m - 1, d, hh, mm).getTime();
      }
    }

    // DD Mon (e.g. "17 Dec" or "(17 Dec)")
    const dMon = s.toLowerCase().match(/(\d{1,2})\s+([a-zăâîșț]+)/i);
    if (dMon) {
      const dayNum = Number(dMon[1]);
      const monToken = dMon[2].replace(/[^a-zăâîșț]/gi, '');
      const monIdx = RO_MONTH_MAP[monToken] ?? RO_MONTH_MAP[monToken.slice(0, 3)];
      if (monIdx !== undefined && dayNum >= 1 && dayNum <= 31) {
        return new Date(referenceYear, monIdx, dayNum, hh, mm).getTime();
      }
    }
  }

  if (fallbackIsoDate && /^\d{4}-\d{2}-\d{2}$/.test(fallbackIsoDate.trim())) {
    const [y, m, d] = fallbackIsoDate.trim().split('-').map(Number);
    return new Date(y, m - 1, d, hh, mm).getTime();
  }

  // Weekday fallback inside current week
  const lower = s.toLowerCase();
  for (const [wd, off] of Object.entries(RO_WEEKDAY_OFFSET)) {
    if (lower.includes(wd)) {
      const base = new Date();
      const dayOfWeek = (base.getDay() + 6) % 7;
      base.setDate(base.getDate() - dayOfWeek + off);
      base.setHours(hh, mm, 0, 0);
      return base.getTime();
    }
  }

  if (lower.includes('azi')) {
    const now = new Date();
    now.setHours(hh, mm, 0, 0);
    return now.getTime();
  }

  return Number.MAX_SAFE_INTEGER;
}

function formatIsoToRoDate(isoDate: Date): string {
  const d = String(isoDate.getDate()).padStart(2, '0');
  const m = String(isoDate.getMonth() + 1).padStart(2, '0');
  const y = isoDate.getFullYear();
  return `${d}.${m}.${y}`;
}

export function formatShortOrderDateLabel(raw?: string | null, fallbackIso?: string | null): string {
  const s = String(raw || '').trim();
  const isoAnchor = String(fallbackIso || '').trim();
  const resolveAnchorMonday = (): Date => {
    const base = /^\d{4}-\d{2}-\d{2}$/.test(isoAnchor)
      ? (() => {
          const [y, m, d] = isoAnchor.split('-').map(Number);
          return new Date(y, m - 1, d);
        })()
      : new Date();
    const dow = (base.getDay() + 6) % 7;
    base.setDate(base.getDate() - dow);
    return base;
  };

  if (s && s !== 'Din comandă PDF' && s !== 'Conform PDF') {
    const isoWithTime = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s]+(\d{1,2}:\d{2}))?/);
    if (isoWithTime) {
      const baseDate = `${isoWithTime[3]}.${isoWithTime[2]}.${isoWithTime[1]}`;
      return isoWithTime[4] ? `${baseDate} ${isoWithTime[4]}` : baseDate;
    }

    const dmyWithTime = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})(?:\s+(\d{1,2}:\d{2}))?/);
    if (dmyWithTime) {
      const dd = dmyWithTime[1].padStart(2, '0');
      const mm = dmyWithTime[2].padStart(2, '0');
      const yy = dmyWithTime[3].length === 2 ? `20${dmyWithTime[3]}` : dmyWithTime[3];
      const baseDate = `${dd}.${mm}.${yy}`;
      return dmyWithTime[4] ? `${baseDate} ${dmyWithTime[4]}` : baseDate;
    }

    const lower = s.toLowerCase();
    for (const [wd, off] of Object.entries(RO_WEEKDAY_OFFSET)) {
      if (lower.includes(wd)) {
        const dt = resolveAnchorMonday();
        dt.setDate(dt.getDate() + off);
        const hm = s.match(/(\d{1,2}:\d{2})/);
        return hm ? `${formatIsoToRoDate(dt)} ${hm[1]}` : formatIsoToRoDate(dt);
      }
    }

    return s;
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(isoAnchor)) {
    const [y, m, d] = isoAnchor.split('-');
    return `${d}.${m}.${y}`;
  }
  return '—';
}

export function resolveOrderDateDisplay(
  explicitDate?: string | null,
  windowText?: string | null,
  fallbackIso?: string | null
): string {
  const formattedExplicit = formatShortOrderDateLabel(explicitDate, fallbackIso);
  const formattedWindow = formatShortOrderDateLabel(windowText, fallbackIso);
  if (formattedWindow !== '—') {
    if (formattedExplicit === '—') return formattedWindow;
    const explicitDay = formattedExplicit.split(' ')[0];
    const windowDay = formattedWindow.split(' ')[0];
    if (explicitDay === windowDay) return formattedWindow;
    const hm = windowText?.match(/(\d{1,2}:\d{2})/);
    return hm && !formattedExplicit.includes(':') ? `${formattedExplicit} ${hm[1]}` : formattedExplicit;
  }
  return formattedExplicit;
}

function formatRoKm(km: number): string {
  return km >= 1000
    ? `${Math.floor(km / 1000)}.${String(km % 1000).padStart(3, '0')} km`
    : `${km} km`;
}

export function buildRoadDistanceWithDetourLabel(
  fromText: string,
  toText: string,
  detourKm = 0,
  fromAddressText?: string,
  toAddressText?: string
): string {
  const c1 = findCityCoords(fromText, fromAddressText);
  const c2 = findCityCoords(toText, toAddressText);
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

export function resolveOrderKmAndRate(params: {
  route: string;
  revenueEur: number;
  ldm?: number;
  routeKm?: number;
  dislocationKm?: number;
  estimatedCostEur?: number;
}): {
  routeKm: number;
  dislocationKm: number;
  totalKm: number;
  dislocPct: number;
  ratePerKm: number | null;
  costEur: number;
  profitEur: number;
  marginPct: number;
  isLoss: boolean;
} {
  let routeKm =
    typeof params.routeKm === 'number' && Number.isFinite(params.routeKm) && params.routeKm > 0
      ? Math.round(params.routeKm)
      : 0;
  if (routeKm <= 0 && params.route.includes('→')) {
    const parts = params.route.split('→').map((p) =>
      p
        .replace(/\s*\([A-Z]{2,3}\)\s*$/i, '')
        .trim()
    );
    if (parts[0] && parts[1]) {
      const label = buildRoadDistanceWithDetourLabel(parts[0], parts[1], 0);
      const parsedKm = parseInt(label.split(' km')[0].replace(/\./g, ''), 10);
      if (Number.isFinite(parsedKm) && parsedKm > 0) routeKm = parsedKm;
    }
  }
  const dislocationKm =
    typeof params.dislocationKm === 'number' &&
    Number.isFinite(params.dislocationKm) &&
    params.dislocationKm > 0
      ? Math.round(params.dislocationKm)
      : 0;
  const totalKm = routeKm + dislocationKm;
  const dislocPct =
    totalKm > 0 && dislocationKm > 0
      ? +((dislocationKm / totalKm) * 100).toFixed(1)
      : 0;
  const ratePerKm =
    totalKm > 0 && params.revenueEur > 0
      ? +(params.revenueEur / totalKm).toFixed(2)
      : null;
  const ldmVal =
    typeof params.ldm === 'number' && Number.isFinite(params.ldm) && params.ldm > 0
      ? params.ldm
      : 4.0;
  const ldmShare = Math.max(0.22, Math.min(1, ldmVal / 13.6));
  const costEur =
    typeof params.estimatedCostEur === 'number' &&
    Number.isFinite(params.estimatedCostEur) &&
    params.estimatedCostEur > 0
      ? Math.round(params.estimatedCostEur)
      : totalKm > 0
        ? Math.round(totalKm * 1.18 * ldmShare + 65)
        : Math.round(params.revenueEur * 0.78);
  const profitEur = Math.round(params.revenueEur - costEur);
  const marginPct =
    params.revenueEur > 0
      ? +((profitEur / params.revenueEur) * 100).toFixed(1)
      : 0;
  return {
    routeKm,
    dislocationKm,
    totalKm,
    dislocPct,
    ratePerKm,
    costEur,
    profitEur,
    marginPct,
    isLoss: profitEur < 0,
  };
}

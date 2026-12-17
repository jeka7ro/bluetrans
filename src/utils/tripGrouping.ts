import { Temporal } from 'temporal-polyfill';
import type { TrailerUnit } from '../data/mockData';
import type { HourlyPlanningCard } from '../components/Planning7DaysView';
import { splitRouteStops } from './googleMapsLinks';
import {
  getPlanningCardLifecycle,
  resolveCityGeo,
  type TripLifecycleKind,
} from './planningRouteSync';
import { inferGeoFromAddressClues } from './smartLogisticsEngine';
import { getPlanningWeekMeta, getRomaniaZonedNow } from './romaniaTime';

export type TripDirectionType = 'IMPORT' | 'EXPORT' | 'NATIONAL' | 'INTERMEDIARA';

export interface PlanningTripGroup {
  tripNumber: string;
  tripKey: string;
  weekOffset: number;
  dayIndex: number;
  isoDate: string;
  trailerId: string;
  tractorPlate: string;
  trailer?: TrailerUnit;
  primaryCard: HourlyPlanningCard;
  cards: HourlyPlanningCard[];
  clientNames: string[];
  clientCount: number;
  cargoCount: number;
  totalLdm: number;
  totalWeightTons: number;
  driver1Name: string;
  driver2Name: string;
  driversLabel: string;
  tripType: TripDirectionType;
  firstStop: string;
  lastStop: string;
  intermediateStops: string[];
  fullStops: string[];
  routeSummaryLabel: string;
  minTempCelsius: number;
  maxTempCelsius: number;
  lifecycle: TripLifecycleKind;
}

export const TRIP_DIRECTION_META: Record<
  TripDirectionType,
  { label: string; badgeClass: string; printBg: string; printText: string }
> = {
  EXPORT: {
    label: 'EXPORT',
    badgeClass: 'bg-[#0A84FF]/25 text-[#64D2FF] border border-[#0A84FF]/45',
    printBg: '#dbeafe',
    printText: '#1e40af',
  },
  IMPORT: {
    label: 'IMPORT',
    badgeClass: 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/45',
    printBg: '#d1fae5',
    printText: '#065f46',
  },
  NATIONAL: {
    label: 'NAȚIONAL',
    badgeClass: 'bg-amber-500/25 text-amber-300 border border-amber-500/45',
    printBg: '#fef3c7',
    printText: '#92400e',
  },
  INTERMEDIARA: {
    label: 'INTERMEDIARĂ',
    badgeClass: 'bg-white/10 text-white/85 border border-white/20',
    printBg: '#f1f5f9',
    printText: '#334155',
  },
};

function normalizeKey(raw = ''): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function normalizePlateKey(raw = ''): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

const CITY_TO_COUNTRY_CODE: Record<string, string> = {
  // România
  oradea: 'RO',
  cluj: 'RO',
  'cluj-napoca': 'RO',
  bucuresti: 'RO',
  bucharest: 'RO',
  arad: 'RO',
  timisoara: 'RO',
  brasov: 'RO',
  sibiu: 'RO',
  iasi: 'RO',
  constanta: 'RO',
  bacau: 'RO',
  ploiesti: 'RO',
  pitesti: 'RO',
  craiova: 'RO',
  suceava: 'RO',
  'satu mare': 'RO',
  'baia mare': 'RO',
  'targu mures': 'RO',
  deva: 'RO',
  'alba iulia': 'RO',
  bistrita: 'RO',
  zalau: 'RO',
  buzau: 'RO',
  focsani: 'RO',
  galati: 'RO',
  braila: 'RO',
  bors: 'RO',
  nadlac: 'RO',
  sebes: 'RO',
  turda: 'RO',
  salonta: 'RO',
  marghita: 'RO',
  carei: 'RO',
  roman: 'RO',
  'piatra neamt': 'RO',
  ramnicu: 'RO',
  slatina: 'RO',
  botosani: 'RO',
  reghin: 'RO',
  lugoj: 'RO',
  // Austria / Germania / Olanda / Ungaria / Belgia / Franța / Italia / Spania / Nordice / ECE
  viena: 'AT',
  wien: 'AT',
  vienna: 'AT',
  graz: 'AT',
  linz: 'AT',
  salzburg: 'AT',
  wels: 'AT',
  innsbruck: 'AT',
  klagenfurt: 'AT',
  munchen: 'DE',
  munich: 'DE',
  nurnberg: 'DE',
  nuernberg: 'DE',
  koln: 'DE',
  cologne: 'DE',
  frankfurt: 'DE',
  stuttgart: 'DE',
  berlin: 'DE',
  hamburg: 'DE',
  dusseldorf: 'DE',
  dortmund: 'DE',
  duisburg: 'DE',
  ulm: 'DE',
  augsburg: 'DE',
  regensburg: 'DE',
  passau: 'DE',
  wurzburg: 'DE',
  mannheim: 'DE',
  leipzig: 'DE',
  hannover: 'DE',
  bremen: 'DE',
  essen: 'DE',
  rotterdam: 'NL',
  almere: 'NL',
  amsterdam: 'NL',
  venlo: 'NL',
  eindhoven: 'NL',
  utrecht: 'NL',
  tilburg: 'NL',
  breda: 'NL',
  maastricht: 'NL',
  budapesta: 'HU',
  budapest: 'HU',
  szolnok: 'HU',
  debrecen: 'HU',
  gyor: 'HU',
  szeged: 'HU',
  miskolc: 'HU',
  kecskemet: 'HU',
  bruxelles: 'BE',
  brussels: 'BE',
  antwerp: 'BE',
  antwerpen: 'BE',
  gent: 'BE',
  ghent: 'BE',
  liege: 'BE',
  charleroi: 'BE',
  paris: 'FR',
  lyon: 'FR',
  marseille: 'FR',
  strasbourg: 'FR',
  lille: 'FR',
  metz: 'FR',
  milano: 'IT',
  verona: 'IT',
  torino: 'IT',
  bologna: 'IT',
  roma: 'IT',
  padova: 'IT',
  trieste: 'IT',
  madrid: 'ES',
  barcelona: 'ES',
  valencia: 'ES',
  zaragoza: 'ES',
  stockholm: 'SE',
  goteborg: 'SE',
  malmo: 'SE',
  copenhagen: 'DK',
  kopenhaga: 'DK',
  aarhus: 'DK',
  praga: 'CZ',
  prague: 'CZ',
  brno: 'CZ',
  bratislava: 'SK',
  kosice: 'SK',
  varsovia: 'PL',
  warsaw: 'PL',
  krakow: 'PL',
  wroclaw: 'PL',
  katowice: 'PL',
  sofia: 'BG',
  plovdiv: 'BG',
  ruse: 'BG',
};

/**
 * Rezolvă codul țării (ex. 'RO', 'DE', 'AT') dintr-un nume de oraș / adresă.
 */
export function resolveStopCountryCode(
  stopText = '',
  fallbackAddressText = ''
): string {
  const combined = [stopText, fallbackAddressText].filter(Boolean).join(' ');
  const explicitMatch = combined.match(/\((?:[^()]*\b)?([A-Z]{2})\)/i);
  if (explicitMatch) {
    return explicitMatch[1].toUpperCase();
  }
  const clean = normalizeKey(combined.replace(/\([^)]*\)/g, ''));
  if (!clean) return 'EU';
  if (CITY_TO_COUNTRY_CODE[clean]) return CITY_TO_COUNTRY_CODE[clean];
  for (const [cityKey, cc] of Object.entries(CITY_TO_COUNTRY_CODE)) {
    if (clean.includes(cityKey)) return cc;
  }
  const clue = inferGeoFromAddressClues(combined);
  if (clue && clue.country !== 'EU') return clue.country.toUpperCase();
  const geo = resolveCityGeo(stopText, fallbackAddressText);
  if (geo.country && geo.country !== 'EU') return geo.country.toUpperCase();
  return 'EU';
}

/**
 * Clasifică automat tipul cursei/trip-ului (`IMPORT` / `EXPORT` / `NAȚIONAL` / `INTERMEDIARĂ`).
 */
export function detectTripDirectionFromStops(stops: string[]): TripDirectionType {
  if (stops.length < 2) return 'EXPORT';
  const codes = stops.map((s) => resolveStopCountryCode(s));
  const firstCode = codes[0];
  const lastCode = codes[codes.length - 1];
  const allRo = codes.every((c) => c === 'RO');
  if (allRo) return 'NATIONAL';
  if (firstCode === 'RO' && codes.slice(1).some((c) => c !== 'RO')) {
    return 'EXPORT';
  }
  if (firstCode !== 'RO' && lastCode === 'RO') {
    return 'IMPORT';
  }
  if (firstCode !== 'RO' && codes.slice(1).some((c) => c === 'RO')) {
    return 'IMPORT';
  }
  return 'INTERMEDIARA';
}

export function parseTripNumericSuffix(tripNumber?: string): number {
  if (!tripNumber) return 0;
  const match = String(tripNumber).match(/(\d+)\s*$/);
  return match ? Number(match[1]) : 0;
}

export function formatTripNumber(seq: number): string {
  return `TRIP-${String(Math.max(1, seq)).padStart(4, '0')}`;
}

export function getNextAvailableTripNumber(cards: HourlyPlanningCard[]): string {
  let maxSeq = 0;
  for (const c of cards) {
    const n = parseTripNumericSuffix(c.tripNumber);
    if (n > maxSeq) maxSeq = n;
  }
  return formatTripNumber(maxSeq + 1);
}

/**
 * Asigură asignarea deterministă, crescătoare și persistentă a `tripNumber` (`TRIP-0001`, `TRIP-0002`, ...)
 * pe toate cardurile din `planningCards` grupate după `(weekOffset, dayIndex, trailerId)` sau `tripNumber` existent.
 */
export function assignAscendingTripNumbers(
  cards: HourlyPlanningCard[]
): HourlyPlanningCard[] {
  if (!Array.isArray(cards) || cards.length === 0) return cards;

  let maxSeq = 0;
  const naturalGroupExistingTrip = new Map<string, string>();
  const cardNaturalKey = (c: HourlyPlanningCard) =>
    `${c.weekOffset ?? 0}::${c.dayIndex}::${normalizePlateKey(c.trailerId || 'NO_TR')}`;

  for (const c of cards) {
    if (c.tripNumber && c.tripNumber.trim()) {
      const seq = parseTripNumericSuffix(c.tripNumber);
      if (seq > maxSeq) maxSeq = seq;
      const nk = cardNaturalKey(c);
      if (!naturalGroupExistingTrip.has(nk)) {
        naturalGroupExistingTrip.set(nk, c.tripNumber.trim().toUpperCase());
      }
    }
  }

  // Sortăm grupurile ne-numerotate cronologic astfel încât numerele să crească firesc pe zile/camioane
  const missingEntries = cards
    .filter((c) => !c.tripNumber || !c.tripNumber.trim())
    .slice()
    .sort((a, b) => {
      const wCmp = (a.weekOffset ?? 0) - (b.weekOffset ?? 0);
      if (wCmp !== 0) return wCmp;
      const dCmp = a.dayIndex - b.dayIndex;
      if (dCmp !== 0) return dCmp;
      const hCmp = (a.hourSlot || '').localeCompare(b.hourSlot || '');
      if (hCmp !== 0) return hCmp;
      return (a.trailerId || '').localeCompare(b.trailerId || '');
    });

  for (const c of missingEntries) {
    const nk = cardNaturalKey(c);
    if (!naturalGroupExistingTrip.has(nk)) {
      maxSeq += 1;
      naturalGroupExistingTrip.set(nk, formatTripNumber(maxSeq));
    }
  }

  let changed = false;
  const nextCards = cards.map((c) => {
    const existing = c.tripNumber?.trim().toUpperCase();
    const resolvedTrip = existing || naturalGroupExistingTrip.get(cardNaturalKey(c)) || formatTripNumber(++maxSeq);
    if (c.tripNumber !== resolvedTrip) {
      changed = true;
      return { ...c, tripNumber: resolvedTrip };
    }
    return c;
  });

  return changed ? nextCards : cards;
}

function approxGeoDistSq(a: string, b: string): number {
  const ga = resolveCityGeo(a);
  const gb = resolveCityGeo(b);
  const dLat = ga.coords[0] - gb.coords[0];
  const dLng = ga.coords[1] - gb.coords[1];
  return dLat * dLat + dLng * dLng;
}

export function buildTripRouteChain(
  orderedCards: HourlyPlanningCard[],
  trailer?: TrailerUnit
): {
  firstStop: string;
  lastStop: string;
  intermediateStops: string[];
  fullStops: string[];
} {
  const perCardStops = orderedCards
    .map((c) => splitRouteStops(c.routeLabel))
    .filter((arr) => arr.length > 0);

  if (perCardStops.length === 0) {
    const fallback = trailer?.routeSummary || ['Oradea'];
    return {
      firstStop: fallback[0] || 'Oradea',
      lastStop: fallback[fallback.length - 1] || fallback[0] || 'Oradea',
      intermediateStops: fallback.slice(1, -1),
      fullStops: fallback,
    };
  }

  const firstStop = perCardStops[0][0] || 'Oradea';
  const normalizedOrigins = new Set(
    perCardStops.map((stops) => normalizeKey(stops[0] || ''))
  );

  let fullStops: string[] = [];
  if (normalizedOrigins.size <= 1 && perCardStops.length > 1) {
    // Toate comenzile pornesc din același punct (ex. Oradea -> Viena, Oradea -> Köln, Oradea -> Rotterdam):
    // ordonăm descărcările progresiv pe coridor față de punctul de plecare până la punctul final cel mai îndepărtat
    const uniqueDests: string[] = [];
    const seen = new Set<string>([normalizeKey(firstStop)]);
    for (const stops of perCardStops) {
      for (const s of stops.slice(1)) {
        const k = normalizeKey(s);
        if (k && !seen.has(k)) {
          seen.add(k);
          uniqueDests.push(s);
        }
      }
    }
    uniqueDests.sort(
      (a, b) => approxGeoDistSq(firstStop, a) - approxGeoDistSq(firstStop, b)
    );
    fullStops = [firstStop, ...uniqueDests];
  } else {
    // Curse înlănțuite sau cu preluări intermediare pe drum
    for (const stops of perCardStops) {
      for (const s of stops) {
        const prev = fullStops[fullStops.length - 1];
        if (!prev || normalizeKey(prev) !== normalizeKey(s)) {
          fullStops.push(s);
        }
      }
    }
  }

  const resolvedFirst = fullStops[0] || firstStop;
  const resolvedLast = fullStops[fullStops.length - 1] || resolvedFirst;
  const intermediateStops = fullStops.slice(1, -1);

  return {
    firstStop: resolvedFirst,
    lastStop: resolvedLast,
    intermediateStops,
    fullStops,
  };
}

/**
 * Grupează cardurile de planificare în obiecte `PlanningTripGroup` cu totaluri agregate
 * (Nr. Trip crescător, Ansamblu, Rută, Clienți/Mărfuri, Total LDM & Tonaj, Șofer 1/2, Tip IMPORT/EXPORT/NAȚIONAL/INTERMEDIARĂ).
 */
export function buildPlanningTripGroups(
  cards: HourlyPlanningCard[],
  trailers: TrailerUnit[],
  zdtNow: Temporal.ZonedDateTime = getRomaniaZonedNow()
): PlanningTripGroup[] {
  const normalizedCards = assignAscendingTripNumbers(cards);
  const groupedMap = new Map<string, HourlyPlanningCard[]>();

  for (const card of normalizedCards) {
    const tripNo = (card.tripNumber || '').trim().toUpperCase();
    const key = `${card.weekOffset ?? 0}::${card.dayIndex}::${normalizePlateKey(card.trailerId)}::${tripNo}`;
    const list = groupedMap.get(key) || [];
    list.push(card);
    groupedMap.set(key, list);
  }

  const trips: PlanningTripGroup[] = [];
  for (const [tripKey, rawGroup] of groupedMap.entries()) {
    const orderedCards = rawGroup
      .slice()
      .sort((a, b) => (a.hourSlot || '').localeCompare(b.hourSlot || ''));
    const primaryCard = orderedCards[0];
    const trailer = trailers.find((t) => t.id === primaryCard.trailerId);
    const tractorPlate =
      orderedCards.find((c) => c.tractorPlate && c.tractorPlate.trim())
        ?.tractorPlate ||
      (trailer ? trailer.tractorId.split(' (')[0] : primaryCard.trailerId);

    const tripNumber = primaryCard.tripNumber || formatTripNumber(trips.length + 1);
    const weekOffset = primaryCard.weekOffset ?? 0;
    const dayIndex = primaryCard.dayIndex;
    const isoDate =
      getPlanningWeekMeta(weekOffset, zdtNow).days[dayIndex]?.isoDate ||
      primaryCard.isoDate ||
      '';

    const clientNames: string[] = [];
    const seenClients = new Set<string>();
    for (const c of orderedCards) {
      const cleanClient = c.clientName.trim();
      const ck = normalizeKey(cleanClient);
      if (cleanClient && !seenClients.has(ck)) {
        seenClients.add(ck);
        clientNames.push(cleanClient);
      }
    }

    const totalLdm =
      Math.round(orderedCards.reduce((sum, c) => sum + Number(c.ldm || 0), 0) * 10) /
      10;
    const totalWeightTons =
      Math.round(
        orderedCards.reduce((sum, c) => sum + Number(c.weightTons || 0), 0) * 10
      ) / 10;

    const { firstStop, lastStop, intermediateStops, fullStops } =
      buildTripRouteChain(orderedCards, trailer);

    const driver1Name =
      orderedCards.find((c) => c.driverName?.trim())?.driverName?.trim() ||
      trailer?.driver1?.name ||
      'Nealocat';
    const driver2Name =
      orderedCards.find((c) => c.coDriverName?.trim())?.coDriverName?.trim() ||
      trailer?.driver2?.name ||
      '';
    const driversLabel = driver2Name
      ? `${driver1Name} + ${driver2Name}`
      : driver1Name;

    const firstCardStops = splitRouteStops(orderedCards[0]?.routeLabel || '');
    const lastCardObj = orderedCards[orderedCards.length - 1];
    const lastCardStops = splitRouteStops(lastCardObj?.routeLabel || '');
    const stopsForDirection =
      fullStops.length >= 2
        ? [
            [fullStops[0], orderedCards[0]?.pickupAddress].filter(Boolean).join(' '),
            ...fullStops.slice(1, -1),
            [fullStops[fullStops.length - 1], lastCardObj?.deliveryAddress]
              .filter(Boolean)
              .join(' '),
          ]
        : [
            [firstCardStops[0] || firstStop, orderedCards[0]?.pickupAddress].filter(Boolean).join(' '),
            [lastCardStops[lastCardStops.length - 1] || lastStop, lastCardObj?.deliveryAddress]
              .filter(Boolean)
              .join(' '),
          ];
    const explicitTripType = orderedCards.find((c) => c.tripType)?.tripType;
    const tripType =
      explicitTripType || detectTripDirectionFromStops(stopsForDirection);

    const temps = orderedCards.map((c) => Number(c.tempCelsius ?? 4));
    const minTempCelsius = Math.min(...temps);
    const maxTempCelsius = Math.max(...temps);

    const lifeStates = orderedCards.map(
      (c) => getPlanningCardLifecycle(c, trailers, zdtNow).lifecycle
    );
    const lifecycle: TripLifecycleKind = lifeStates.every((s) => s === 'past')
      ? 'past'
      : lifeStates.some((s) => s === 'in_transit')
        ? 'in_transit'
        : 'planned';

    trips.push({
      tripNumber,
      tripKey,
      weekOffset,
      dayIndex,
      isoDate,
      trailerId: primaryCard.trailerId,
      tractorPlate,
      trailer,
      primaryCard,
      cards: orderedCards,
      clientNames,
      clientCount: clientNames.length,
      cargoCount: orderedCards.length,
      totalLdm,
      totalWeightTons,
      driver1Name,
      driver2Name,
      driversLabel,
      tripType,
      firstStop,
      lastStop,
      intermediateStops,
      fullStops,
      routeSummaryLabel: `${firstStop} → ${lastStop}`,
      minTempCelsius,
      maxTempCelsius,
      lifecycle,
    });
  }

  return trips.sort((a, b) => {
    const wCmp = a.weekOffset - b.weekOffset;
    if (wCmp !== 0) return wCmp;
    const dCmp = a.dayIndex - b.dayIndex;
    if (dCmp !== 0) return dCmp;
    return parseTripNumericSuffix(a.tripNumber) - parseTripNumericSuffix(b.tripNumber);
  });
}

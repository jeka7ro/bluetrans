import { useEffect, useState } from 'react';

export type CorridorCountryCode = 'RO' | 'HU' | 'AT' | 'DE' | 'NL' | 'DK' | 'SE';

export interface EuCorridorHoliday {
  date: string; // 'YYYY-MM-DD'
  countryCode: CorridorCountryCode;
  localName: string;
  name: string;
  global: boolean;
  counties?: string[] | null;
}

export const EU_CORRIDOR_COUNTRIES: readonly CorridorCountryCode[] = [
  'RO',
  'HU',
  'AT',
  'DE',
  'NL',
  'DK',
  'SE',
] as const;

export const CORRIDOR_COUNTRY_LABELS: Record<CorridorCountryCode, string> = {
  RO: 'România',
  HU: 'Ungaria',
  AT: 'Austria',
  DE: 'Germania',
  NL: 'Olanda',
  DK: 'Danemarca',
  SE: 'Suedia',
};

export const CORRIDOR_HGV_NOTES: Record<CorridorCountryCode, string> = {
  RO: 'RO: Posibile restricții trafic greu (>7,5t) pe DN/autostrăzi și programe reduse la depozite.',
  HU: 'HU: Restricție camioane >7,5t în zilele legale (verifică derogările frigo / mărfuri perisabile).',
  AT: 'AT: LKW-Fahrverbot (>7,5t) 00:00–22:00 în zilele legale (atenție la excepțiile frigo / tranzit).',
  DE: 'DE: Sonn- und Feiertagsfahrverbot (>7,5t) 00:00–22:00 (atenție la landurile tranzitate).',
  NL: 'NL: Fără interdicție generală HGV; posibile închideri la rampe/depozite.',
  DK: 'DK: Fără interdicție generală HGV; posibile programe reduse la descărcare.',
  SE: 'SE: Fără interdicție generală HGV; posibile programe reduse la terminale.',
};

interface NagerHolidayDto {
  date?: string;
  localName?: string;
  name?: string;
  countryCode?: string;
  global?: boolean;
  counties?: string[] | null;
  types?: string[];
}

interface StoredYearPayload {
  fetchedAt: number;
  items: EuCorridorHoliday[];
}

const STORAGE_PREFIX = 'bluetrans:euHolidays:v1:';
const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 zile

// Baseline instant (offline/first-paint) cu sărbătorile legale majore din coridorul Blue Trans
const SEEDED_CORRIDOR_HOLIDAYS: EuCorridorHoliday[] = [
  // România 2026
  { date: '2026-01-01', countryCode: 'RO', localName: 'Anul Nou', name: "New Year's Day", global: true },
  { date: '2026-01-02', countryCode: 'RO', localName: 'Anul Nou (ziua 2)', name: "Day after New Year's Day", global: true },
  { date: '2026-01-06', countryCode: 'RO', localName: 'Bobotează', name: 'Epiphany', global: true },
  { date: '2026-01-07', countryCode: 'RO', localName: 'Sfântul Ion', name: 'Saint John', global: true },
  { date: '2026-01-24', countryCode: 'RO', localName: 'Unirea Principatelor Române', name: 'Union Day', global: true },
  { date: '2026-04-10', countryCode: 'RO', localName: 'Vinerea Mare', name: 'Good Friday', global: true },
  { date: '2026-04-12', countryCode: 'RO', localName: 'Paștele Ortodox', name: 'Easter Sunday', global: true },
  { date: '2026-04-13', countryCode: 'RO', localName: 'A doua zi de Paște', name: 'Easter Monday', global: true },
  { date: '2026-05-01', countryCode: 'RO', localName: 'Ziua Muncii', name: 'Labour Day', global: true },
  { date: '2026-05-31', countryCode: 'RO', localName: 'Rusaliile', name: 'Pentecost', global: true },
  { date: '2026-06-01', countryCode: 'RO', localName: 'A doua zi de Rusalii / Ziua Copilului', name: 'Whit Monday', global: true },
  { date: '2026-08-15', countryCode: 'RO', localName: 'Adormirea Maicii Domnului', name: 'Assumption Day', global: true },
  { date: '2026-11-30', countryCode: 'RO', localName: 'Sfântul Andrei', name: "St. Andrew's Day", global: true },
  { date: '2026-12-01', countryCode: 'RO', localName: 'Ziua Națională a României', name: 'National Day', global: true },
  { date: '2026-12-25', countryCode: 'RO', localName: 'Crăciunul (ziua 1)', name: 'Christmas Day', global: true },
  { date: '2026-12-26', countryCode: 'RO', localName: 'Crăciunul (ziua 2)', name: "St. Stephen's Day", global: true },
  // Coridor EU Nov–Dec 2026 & Ian 2027
  { date: '2026-11-01', countryCode: 'HU', localName: 'Mindenszentek', name: "All Saints' Day", global: true },
  { date: '2026-11-01', countryCode: 'AT', localName: 'Allerheiligen', name: "All Saints' Day", global: true },
  { date: '2026-11-01', countryCode: 'DE', localName: 'Allerheiligen (BW/BY/NW/RP/SL)', name: "All Saints' Day", global: false, counties: ['DE-BW', 'DE-BY', 'DE-NW', 'DE-RP', 'DE-SL'] },
  { date: '2026-12-08', countryCode: 'AT', localName: 'Mariä Empfängnis', name: 'Immaculate Conception', global: true },
  { date: '2026-12-24', countryCode: 'DK', localName: 'Juleaftensdag', name: 'Christmas Eve', global: true },
  { date: '2026-12-24', countryCode: 'SE', localName: 'Julafton', name: 'Christmas Eve', global: true },
  { date: '2026-12-25', countryCode: 'HU', localName: 'Karácsony', name: 'Christmas Day', global: true },
  { date: '2026-12-25', countryCode: 'AT', localName: 'Weihnachten', name: 'Christmas Day', global: true },
  { date: '2026-12-25', countryCode: 'DE', localName: 'Erster Weihnachtstag', name: 'Christmas Day', global: true },
  { date: '2026-12-25', countryCode: 'NL', localName: 'Eerste Kerstdag', name: 'Christmas Day', global: true },
  { date: '2026-12-25', countryCode: 'DK', localName: '1. juledag', name: 'Christmas Day', global: true },
  { date: '2026-12-25', countryCode: 'SE', localName: 'Juldagen', name: 'Christmas Day', global: true },
  { date: '2026-12-26', countryCode: 'HU', localName: 'Karácsony másnapja', name: "St. Stephen's Day", global: true },
  { date: '2026-12-26', countryCode: 'AT', localName: 'Stefanitag', name: "St. Stephen's Day", global: true },
  { date: '2026-12-26', countryCode: 'DE', localName: 'Zweiter Weihnachtstag', name: "St. Stephen's Day", global: true },
  { date: '2026-12-26', countryCode: 'NL', localName: 'Tweede Kerstdag', name: "St. Stephen's Day", global: true },
  { date: '2026-12-26', countryCode: 'DK', localName: '2. juledag', name: "St. Stephen's Day", global: true },
  { date: '2026-12-26', countryCode: 'SE', localName: 'Annandag jul', name: "St. Stephen's Day", global: true },
  { date: '2026-12-31', countryCode: 'DK', localName: 'Nytårsaftensdag', name: "New Year's Eve", global: true },
  { date: '2026-12-31', countryCode: 'SE', localName: 'Nyårsafton', name: "New Year's Eve", global: true },
  { date: '2027-01-01', countryCode: 'RO', localName: 'Anul Nou', name: "New Year's Day", global: true },
  { date: '2027-01-01', countryCode: 'HU', localName: 'Újév', name: "New Year's Day", global: true },
  { date: '2027-01-01', countryCode: 'AT', localName: 'Neujahr', name: "New Year's Day", global: true },
  { date: '2027-01-01', countryCode: 'DE', localName: 'Neujahr', name: "New Year's Day", global: true },
  { date: '2027-01-01', countryCode: 'NL', localName: 'Nieuwjaarsdag', name: "New Year's Day", global: true },
  { date: '2027-01-01', countryCode: 'DK', localName: 'Nytårsdag', name: "New Year's Day", global: true },
  { date: '2027-01-01', countryCode: 'SE', localName: 'Nyårsdagen', name: "New Year's Day", global: true },
];

const memoryByYear = new Map<number, Map<string, EuCorridorHoliday[]>>();
const yearFetchedFresh = new Set<number>();
const inFlightByYear = new Map<number, Promise<void>>();
const listeners = new Set<() => void>();

let globalVersion = 0;

function notifyListeners(): void {
  globalVersion += 1;
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore subscriber errors
    }
  });
}

function indexHolidays(items: EuCorridorHoliday[]): Map<string, EuCorridorHoliday[]> {
  const byDate = new Map<string, EuCorridorHoliday[]>();
  const seen = new Set<string>();
  for (const item of items) {
    const key = `${item.date}|${item.countryCode}|${item.localName}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const list = byDate.get(item.date);
    if (list) {
      list.push(item);
    } else {
      byDate.set(item.date, [item]);
    }
  }
  return byDate;
}

function loadStoredYear(year: number): StoredYearPayload | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${year}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredYearPayload;
    if (
      !parsed ||
      typeof parsed.fetchedAt !== 'number' ||
      !Array.isArray(parsed.items)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function saveStoredYear(year: number, items: EuCorridorHoliday[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const payload: StoredYearPayload = { fetchedAt: Date.now(), items };
    window.localStorage.setItem(`${STORAGE_PREFIX}${year}`, JSON.stringify(payload));
  } catch {
    // ignore storage quota failures
  }
}

function getYearIndex(year: number): Map<string, EuCorridorHoliday[]> {
  const existing = memoryByYear.get(year);
  if (existing) return existing;

  const stored = loadStoredYear(year);
  if (stored && stored.items.length > 0) {
    const idx = indexHolidays(stored.items);
    memoryByYear.set(year, idx);
    if (Date.now() - stored.fetchedAt < CACHE_TTL_MS) {
      yearFetchedFresh.add(year);
    }
    return idx;
  }

  const seededForYear = SEEDED_CORRIDOR_HOLIDAYS.filter((h) =>
    h.date.startsWith(`${year}-`)
  );
  const idx = indexHolidays(seededForYear);
  memoryByYear.set(year, idx);
  return idx;
}

function isRelevantCorridorHoliday(dto: NagerHolidayDto, cc: CorridorCountryCode): boolean {
  if (!dto.date || (!dto.localName && !dto.name)) return false;
  if (Array.isArray(dto.types) && !dto.types.includes('Public')) return false;
  if (dto.global !== false) return true;
  // În Germania includem sărbătorile majore pe landuri de tranzit (Bavaria / NRW) cu LKW-Fahrverbot
  return (
    cc === 'DE' &&
    Array.isArray(dto.counties) &&
    (dto.counties.includes('DE-BY') || dto.counties.includes('DE-NW'))
  );
}

async function fetchYearFromNager(year: number): Promise<void> {
  if (yearFetchedFresh.has(year)) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

  const existingPromise = inFlightByYear.get(year);
  if (existingPromise) return existingPromise;

  const task = (async () => {
    try {
      const results = await Promise.allSettled(
        EU_CORRIDOR_COUNTRIES.map(async (cc) => {
          const controller =
            typeof AbortController !== 'undefined' ? new AbortController() : null;
          const timer = controller
            ? setTimeout(() => controller.abort(), 5000)
            : null;
          try {
            const res = await fetch(
              `https://date.nager.at/api/v3/PublicHolidays/${year}/${cc}`,
              { signal: controller?.signal }
            );
            if (!res.ok) return [] as EuCorridorHoliday[];
            const data = (await res.json()) as NagerHolidayDto[];
            if (!Array.isArray(data)) return [] as EuCorridorHoliday[];
            return data
              .filter((dto) => isRelevantCorridorHoliday(dto, cc))
              .map((dto) => ({
                date: String(dto.date),
                countryCode: cc,
                localName: String(dto.localName || dto.name),
                name: String(dto.name || dto.localName),
                global: dto.global !== false,
                counties: Array.isArray(dto.counties) ? dto.counties : null,
              }));
          } catch {
            return [] as EuCorridorHoliday[];
          } finally {
            if (timer !== null) clearTimeout(timer);
          }
        })
      );

      const collected: EuCorridorHoliday[] = [];
      let anySuccess = false;
      for (const r of results) {
        if (r.status === 'fulfilled' && r.value.length > 0) {
          anySuccess = true;
          collected.push(...r.value);
        }
      }

      if (anySuccess) {
        const seededForYear = SEEDED_CORRIDOR_HOLIDAYS.filter((h) =>
          h.date.startsWith(`${year}-`)
        );
        const merged = [...collected, ...seededForYear];
        // Păstrăm versiunea din Nager.Date prioritară per (date + countryCode)
        const deduped: EuCorridorHoliday[] = [];
        const coveredCountryDate = new Set<string>();
        for (const item of collected) {
          coveredCountryDate.add(`${item.date}|${item.countryCode}`);
          deduped.push(item);
        }
        for (const seed of merged) {
          if (!coveredCountryDate.has(`${seed.date}|${seed.countryCode}`)) {
            coveredCountryDate.add(`${seed.date}|${seed.countryCode}`);
            deduped.push(seed);
          }
        }
        memoryByYear.set(year, indexHolidays(deduped));
        yearFetchedFresh.add(year);
        saveStoredYear(year, deduped);
        notifyListeners();
      }
    } finally {
      inFlightByYear.delete(year);
    }
  })();

  inFlightByYear.set(year, task);
  return task;
}

export function getEuHolidaysForIsoDate(isoDate: string): EuCorridorHoliday[] {
  if (!isoDate || isoDate.length < 4) return [];
  const year = Number(isoDate.slice(0, 4));
  if (!Number.isInteger(year) || year < 2000 || year > 2100) return [];
  const idx = getYearIndex(year);
  return idx.get(isoDate) ?? [];
}

export function formatHolidayTooltip(holidays: EuCorridorHoliday[]): string {
  if (holidays.length === 0) return '';
  const lines = holidays.map((h) => {
    const scope =
      !h.global && h.counties?.length
        ? ` (${h.counties.slice(0, 3).map((c) => c.replace(`${h.countryCode}-`, '')).join('/')})`
        : '';
    return `• ${CORRIDOR_COUNTRY_LABELS[h.countryCode]} (${h.countryCode})${scope}: ${h.localName}`;
  });
  const uniqueCountries = Array.from(new Set(holidays.map((h) => h.countryCode)));
  const banNotes = uniqueCountries.map((cc) => CORRIDOR_HGV_NOTES[cc]);
  return [
    'Sărbătoare legală pe coridorul UE (informativ, nu blochează alocarea):',
    ...lines,
    '',
    ...banNotes,
  ].join('\n');
}

export function useEuCorridorHolidays(isoDates: string[]): {
  getHolidaysForDate: (isoDate: string) => EuCorridorHoliday[];
} {
  const [, setVersion] = useState(globalVersion);

  useEffect(() => {
    const onUpdate = () => setVersion(globalVersion);
    listeners.add(onUpdate);
    return () => {
      listeners.delete(onUpdate);
    };
  }, []);

  const yearsKey = Array.from(
    new Set(
      isoDates
        .map((d) => Number(d?.slice(0, 4)))
        .filter((y) => Number.isInteger(y) && y >= 2020 && y <= 2035)
    )
  )
    .sort((a, b) => a - b)
    .join(',');

  useEffect(() => {
    if (!yearsKey) return;
    const years = yearsKey.split(',').map(Number);
    for (const year of years) {
      getYearIndex(year);
      void fetchYearFromNager(year);
    }
  }, [yearsKey]);

  return {
    getHolidaysForDate: getEuHolidaysForIsoDate,
  };
}

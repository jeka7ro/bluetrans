import { useEffect, useState } from 'react';

export type SupportedCurrency =
  | 'EUR'
  | 'RON'
  | 'HUF'
  | 'PLN'
  | 'SEK'
  | 'CZK'
  | 'DKK';

export interface EcbRatesSnapshot {
  base: 'EUR';
  date: string;
  fetchedAt: number;
  source: 'ecb-live' | 'fallback';
  rates: Record<SupportedCurrency, number>;
}

const STORAGE_KEY = 'bluetrans:ecbRates:v2';
const CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12 ore

// Curs oficial BCE (Frankfurter) de referință pentru afișare instantanee / offline
const FALLBACK_SNAPSHOT: EcbRatesSnapshot = {
  base: 'EUR',
  date: '2026-11-22',
  fetchedAt: 0,
  source: 'fallback',
  rates: {
    EUR: 1,
    RON: 5.3494,
    HUF: 372.62,
    PLN: 4.4477,
    SEK: 11.1929,
    CZK: 24.458,
    DKK: 7.4786,
  },
};

const SUPPORTED_KEYS: readonly SupportedCurrency[] = [
  'EUR',
  'RON',
  'HUF',
  'PLN',
  'SEK',
  'CZK',
  'DKK',
];

let currentSnapshot: EcbRatesSnapshot | null = null;
let inFlightFetch: Promise<void> | null = null;
const listeners = new Set<(snapshot: EcbRatesSnapshot) => void>();

function loadStoredSnapshot(): EcbRatesSnapshot | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<EcbRatesSnapshot>;
    if (!parsed || !parsed.rates || typeof parsed.fetchedAt !== 'number') {
      return null;
    }
    const mergedRates: Record<SupportedCurrency, number> = {
      ...FALLBACK_SNAPSHOT.rates,
    };
    for (const key of SUPPORTED_KEYS) {
      const val = Number(parsed.rates[key]);
      if (Number.isFinite(val) && val > 0) {
        mergedRates[key] = val;
      }
    }
    mergedRates.EUR = 1;
    return {
      base: 'EUR',
      date: typeof parsed.date === 'string' && parsed.date ? parsed.date : FALLBACK_SNAPSHOT.date,
      fetchedAt: parsed.fetchedAt,
      source: 'ecb-live',
      rates: mergedRates,
    };
  } catch {
    return null;
  }
}

function saveSnapshot(snapshot: EcbRatesSnapshot): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore quota errors
  }
}

export function getEcbRatesSnapshot(): EcbRatesSnapshot {
  if (currentSnapshot) return currentSnapshot;
  const stored = loadStoredSnapshot();
  currentSnapshot = stored ?? FALLBACK_SNAPSHOT;
  return currentSnapshot;
}

function notifyAll(snapshot: EcbRatesSnapshot): void {
  listeners.forEach((fn) => {
    try {
      fn(snapshot);
    } catch {
      // ignore subscriber errors
    }
  });
}

async function refreshEcbRates(): Promise<void> {
  const snap = getEcbRatesSnapshot();
  if (
    snap.source === 'ecb-live' &&
    Date.now() - snap.fetchedAt < CACHE_TTL_MS
  ) {
    return;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  if (inFlightFetch) return inFlightFetch;

  inFlightFetch = (async () => {
    const controller =
      typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 5000) : null;
    try {
      const res = await fetch(
        'https://api.frankfurter.dev/v2/rates?base=EUR&quotes=RON,HUF,PLN,SEK,CZK,DKK',
        { signal: controller?.signal }
      );
      if (!res.ok) return;
      const raw = (await res.json()) as unknown;

      const nextRates: Record<SupportedCurrency, number> = {
        ...FALLBACK_SNAPSHOT.rates,
      };
      let nextDate = FALLBACK_SNAPSHOT.date;
      let parsedCount = 0;

      if (Array.isArray(raw)) {
        for (const entry of raw) {
          if (!entry || typeof entry !== 'object') continue;
          const row = entry as { date?: unknown; quote?: unknown; rate?: unknown };
          const quote = String(row.quote ?? '').toUpperCase() as SupportedCurrency;
          const rate = Number(row.rate);
          if (
            SUPPORTED_KEYS.includes(quote) &&
            quote !== 'EUR' &&
            Number.isFinite(rate) &&
            rate > 0
          ) {
            nextRates[quote] = rate;
            parsedCount += 1;
            if (typeof row.date === 'string' && row.date) {
              nextDate = row.date;
            }
          }
        }
      } else if (raw && typeof raw === 'object') {
        const obj = raw as { date?: unknown; rates?: Record<string, unknown> };
        if (typeof obj.date === 'string' && obj.date) {
          nextDate = obj.date;
        }
        if (obj.rates && typeof obj.rates === 'object') {
          for (const key of SUPPORTED_KEYS) {
            if (key === 'EUR') continue;
            const rate = Number(obj.rates[key]);
            if (Number.isFinite(rate) && rate > 0) {
              nextRates[key] = rate;
              parsedCount += 1;
            }
          }
        }
      }

      if (parsedCount > 0) {
        const fresh: EcbRatesSnapshot = {
          base: 'EUR',
          date: nextDate,
          fetchedAt: Date.now(),
          source: 'ecb-live',
          rates: nextRates,
        };
        currentSnapshot = fresh;
        saveSnapshot(fresh);
        notifyAll(fresh);
      }
    } catch {
      // păstrăm fallback/cache silently, fără console error
    } finally {
      if (timer !== null) clearTimeout(timer);
      inFlightFetch = null;
    }
  })();

  return inFlightFetch;
}

export function convertCurrencyToEur(
  amount: number,
  currency: string,
  snapshot: EcbRatesSnapshot = getEcbRatesSnapshot()
): number | null {
  if (!Number.isFinite(amount)) return null;
  const code = currency.toUpperCase() as SupportedCurrency;
  if (code === 'EUR') return amount;
  const rate = snapshot.rates[code];
  if (!Number.isFinite(rate) || rate <= 0) return null;
  return amount / rate;
}

export function convertEurToCurrency(
  eurAmount: number,
  currency: string,
  snapshot: EcbRatesSnapshot = getEcbRatesSnapshot()
): number | null {
  if (!Number.isFinite(eurAmount)) return null;
  const code = currency.toUpperCase() as SupportedCurrency;
  if (code === 'EUR') return eurAmount;
  const rate = snapshot.rates[code];
  if (!Number.isFinite(rate) || rate <= 0) return null;
  return eurAmount * rate;
}

export function formatCurrencyValue(
  amount: number,
  decimals = 2
): string {
  return amount.toLocaleString('ro-RO', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function useEcbRates(): EcbRatesSnapshot {
  const [snapshot, setSnapshot] = useState<EcbRatesSnapshot>(() =>
    getEcbRatesSnapshot()
  );

  useEffect(() => {
    const onUpdate = (next: EcbRatesSnapshot) => setSnapshot(next);
    listeners.add(onUpdate);
    void refreshEcbRates();
    return () => {
      listeners.delete(onUpdate);
    };
  }, []);

  return snapshot;
}

export type BnrCurrencyCode = 'EUR' | 'USD' | 'GBP' | 'CHF' | 'MDL';

export interface BnrRateItem {
  code: BnrCurrencyCode;
  rate: number;
  prevRate: number;
  delta: number;
  multiplier: number;
}

export interface BnrRatesSnapshot {
  date: string;
  prevDate: string;
  fetchedAt: string;
  source: 'bnr' | 'cache' | 'disk-cache' | 'fallback';
  isLoading: boolean;
  rates: Record<BnrCurrencyCode, BnrRateItem>;
}

const BNR_CACHE_KEY = 'bluetrans:bnrRates:v1';
const BNR_CACHE_TTL_MS = 30 * 60 * 1000;

export const BNR_DISPLAY_CURRENCIES: BnrCurrencyCode[] = [
  'EUR',
  'USD',
  'GBP',
  'CHF',
  'MDL',
];

const FALLBACK_BNR_RATES: Record<BnrCurrencyCode, BnrRateItem> = {
  EUR: { code: 'EUR', rate: 5.3434, prevRate: 5.3431, delta: 0.0003, multiplier: 1 },
  USD: { code: 'USD', rate: 4.8743, prevRate: 4.8682, delta: 0.0061, multiplier: 1 },
  GBP: { code: 'GBP', rate: 6.3985, prevRate: 6.3833, delta: 0.0152, multiplier: 1 },
  CHF: { code: 'CHF', rate: 5.8334, prevRate: 5.8417, delta: -0.0083, multiplier: 1 },
  MDL: { code: 'MDL', rate: 0.2654, prevRate: 0.2658, delta: -0.0004, multiplier: 1 },
};

function readBnrCache(): { savedAt: number; snapshot: BnrRatesSnapshot } | null {
  try {
    const raw = window.localStorage.getItem(BNR_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.snapshot?.rates?.EUR?.rate) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeBnrCache(snap: BnrRatesSnapshot) {
  try {
    window.localStorage.setItem(
      BNR_CACHE_KEY,
      JSON.stringify({ savedAt: Date.now(), snapshot: snap })
    );
  } catch {
    // Ignore storage errors
  }
}

let bnrMemorySnapshot: BnrRatesSnapshot | null = null;
let bnrRefreshPromise: Promise<BnrRatesSnapshot> | null = null;
const bnrListeners = new Set<(snap: BnrRatesSnapshot) => void>();

function notifyBnrListeners(snap: BnrRatesSnapshot) {
  bnrListeners.forEach((cb) => cb(snap));
}

export function getBnrRatesSnapshot(): BnrRatesSnapshot {
  if (bnrMemorySnapshot) return bnrMemorySnapshot;
  const cached = readBnrCache();
  if (cached) {
    bnrMemorySnapshot = { ...cached.snapshot, isLoading: false };
    return bnrMemorySnapshot;
  }
  return {
    date: '2026-11-27',
    prevDate: '2026-11-26',
    fetchedAt: '2026-11-27T13:00:00.000Z',
    source: 'fallback',
    isLoading: false,
    rates: FALLBACK_BNR_RATES,
  };
}

function normalizeBnrPayload(data: any): BnrRatesSnapshot | null {
  if (!data?.rates?.EUR?.rate) return null;
  const rates = { ...FALLBACK_BNR_RATES };
  for (const code of BNR_DISPLAY_CURRENCIES) {
    const item = data.rates[code];
    if (item && Number.isFinite(Number(item.rate)) && Number(item.rate) > 0) {
      rates[code] = {
        code,
        rate: Number(item.rate),
        prevRate: Number(item.prevRate || item.rate),
        delta: Number(item.delta || 0),
        multiplier: Math.max(1, Number(item.multiplier || 1)),
      };
    }
  }
  return {
    date: String(data.date || '2026-11-27'),
    prevDate: String(data.prevDate || data.date || '2026-11-26'),
    fetchedAt: String(data.fetchedAt || new Date().toISOString()),
    source: (data.source as BnrRatesSnapshot['source']) || 'bnr',
    isLoading: false,
    rates,
  };
}

export async function refreshBnrRates(force = false): Promise<BnrRatesSnapshot> {
  const current = getBnrRatesSnapshot();
  if (!force) {
    const cached = readBnrCache();
    if (cached && Date.now() - cached.savedAt < BNR_CACHE_TTL_MS) {
      bnrMemorySnapshot = { ...cached.snapshot, isLoading: false };
      return bnrMemorySnapshot;
    }
  }
  if (bnrRefreshPromise && !force) return bnrRefreshPromise;

  if (force) {
    bnrMemorySnapshot = { ...current, isLoading: true };
    notifyBnrListeners(bnrMemorySnapshot);
  }

  bnrRefreshPromise = (async () => {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7000);
      const url = force ? '/api/public/bnr-rates?refresh=1' : '/api/public/bnr-rates';
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      clearTimeout(timeout);
      if (res.ok) {
        const json = await res.json();
        const normalized = normalizeBnrPayload(json);
        if (normalized) {
          bnrMemorySnapshot = normalized;
          writeBnrCache(normalized);
          notifyBnrListeners(normalized);
          return normalized;
        }
      }
    } catch {
      // Fallback gracefully to cached or embedded BNR snapshot
    }
    const resolved: BnrRatesSnapshot = { ...current, isLoading: false };
    bnrMemorySnapshot = resolved;
    notifyBnrListeners(resolved);
    return resolved;
  })().finally(() => {
    bnrRefreshPromise = null;
  });

  return bnrRefreshPromise;
}

export function useBnrRates(): BnrRatesSnapshot {
  const [snapshot, setSnapshot] = useState<BnrRatesSnapshot>(() =>
    getBnrRatesSnapshot()
  );

  useEffect(() => {
    const onUpdate = (next: BnrRatesSnapshot) => setSnapshot(next);
    bnrListeners.add(onUpdate);
    void refreshBnrRates(false);
    return () => {
      bnrListeners.delete(onUpdate);
    };
  }, []);

  return snapshot;
}

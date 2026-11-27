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

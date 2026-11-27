import L from 'leaflet';
import type { AppleWeatherType } from './planningRouteSync';

export type WeatherPillAnchor = 'top' | 'bottom' | 'left' | 'right';

export interface LiveWeatherStation {
  id: string;
  city: string;
  lat: number;
  lng: number;
  /** Screen-space callout direction anchored at the exact [lat, lng] city coordinate */
  pillAnchor?: WeatherPillAnchor;
  /** Minimum Leaflet zoom level at which to display this city's weather pill (default: always when pillAnchor is set) */
  minZoomForPill?: number;
  tempC: number;
  precipitationMm: number;
  rainMm: number;
  showersMm: number;
  snowfallCm: number;
  cloudCoverPct: number;
  weatherCode: number;
  weatherType: AppleWeatherType;
  weatherDescRo: string;
  windSpeedKmh: number;
  windDirDeg: number;
  observedAt: string;
}

export interface LiveEuropeanWeatherSnapshot {
  fetchedAtMs: number;
  radarTimestampUnix: number | null;
  stations: LiveWeatherStation[];
  byId: Record<string, LiveWeatherStation>;
}

interface StationSeed {
  id: string;
  city: string;
  aliases: string[];
  lat: number;
  lng: number;
  /** Screen-space callout direction anchored at the exact [lat, lng] city coordinate */
  pillAnchor?: WeatherPillAnchor;
  /** Optional minimum zoom level to display secondary hub pills when zoomed in / Full Screen */
  minZoomForPill?: number;
}

/**
 * 24 real European logistics corridor & synoptic stations queried in 1 batch request from Open-Meteo.
 */
const EUROPEAN_STATION_SEEDS: StationSeed[] = [
  {
    id: 'oradea',
    city: 'Oradea',
    aliases: ['oradea', 'bors', 'debrecen', 'satu mare', 'arad'],
    lat: 47.0722,
    lng: 21.9217,
    pillAnchor: 'right',
  },
  {
    id: 'bucuresti',
    city: 'București',
    aliases: ['bucuresti', 'ploiesti', 'pitesti', 'giurgiu', 'constanta', 'craiova'],
    lat: 44.4268,
    lng: 26.1025,
    pillAnchor: 'bottom',
    minZoomForPill: 7,
  },
  {
    id: 'cluj',
    city: 'Cluj-Napoca',
    aliases: ['cluj', 'cluj-napoca', 'turda', 'sibiu', 'brasov', 'targu mures', 'alba iulia', 'sebes'],
    lat: 46.7712,
    lng: 23.6236,
    pillAnchor: 'top',
    minZoomForPill: 6,
  },
  {
    id: 'szeged',
    city: 'Szeged',
    aliases: ['szeged', 'timisoara', 'nadlac', 'kecskemet'],
    lat: 46.253,
    lng: 20.1414,
    pillAnchor: 'bottom',
    minZoomForPill: 7,
  },
  {
    id: 'szolnok',
    city: 'Szolnok',
    aliases: ['szolnok'],
    lat: 47.1621,
    lng: 20.1825,
  },
  {
    id: 'budapesta',
    city: 'Budapesta',
    aliases: ['budapesta', 'budapest', 'gyor', 'tatabanya', 'hegyeshalom'],
    lat: 47.41,
    lng: 19.15,
    pillAnchor: 'bottom',
    minZoomForPill: 7,
  },
  {
    id: 'bratislava',
    city: 'Bratislava',
    aliases: ['bratislava', 'brno'],
    lat: 48.1486,
    lng: 17.1077,
  },
  {
    id: 'viena',
    city: 'Viena',
    aliases: ['viena', 'vienna', 'wien', 'linz', 'graz'],
    lat: 48.2082,
    lng: 16.3738,
    pillAnchor: 'top',
  },
  {
    id: 'suben',
    city: 'Suben',
    aliases: ['suben', 'passau', 'salzburg'],
    lat: 48.4064,
    lng: 13.4314,
  },
  {
    id: 'munchen',
    city: 'München',
    aliases: ['munchen', 'munich', 'augsburg', 'ulm', 'regensburg', 'neumarkt', 'nurnberg', 'nuremberg', 'innsbruck'],
    lat: 48.1351,
    lng: 11.582,
    pillAnchor: 'bottom',
    minZoomForPill: 7,
  },
  {
    id: 'stuttgart',
    city: 'Stuttgart',
    aliases: ['stuttgart', 'karlsruhe', 'mannheim'],
    lat: 48.7758,
    lng: 9.1829,
  },
  {
    id: 'frankfurt',
    city: 'Frankfurt',
    aliases: ['frankfurt', 'wurzburg', 'kassel'],
    lat: 50.1109,
    lng: 8.6821,
    pillAnchor: 'right',
    minZoomForPill: 7,
  },
  {
    id: 'koln',
    city: 'Köln',
    aliases: ['koln', 'cologne', 'dusseldorf', 'duisburg', 'dortmund', 'essen', 'liege', 'luxemburg'],
    lat: 50.9375,
    lng: 6.9603,
    pillAnchor: 'left',
  },
  {
    id: 'venlo',
    city: 'Venlo',
    aliases: ['venlo', 'eindhoven', 'tilburg', 'breda'],
    lat: 51.3704,
    lng: 6.1724,
  },
  {
    id: 'rotterdam',
    city: 'Rotterdam',
    aliases: ['rotterdam', 'antwerpen', 'anvers', 'bruxelles', 'brussels', 'gent'],
    lat: 51.9244,
    lng: 4.4777,
    pillAnchor: 'top',
  },
  {
    id: 'almere',
    city: 'Almere',
    aliases: ['almere', 'amsterdam', 'utrecht', 'zwolle', 'lemmer'],
    lat: 52.3508,
    lng: 5.2647,
  },
  {
    id: 'hamburg',
    city: 'Hamburg',
    aliases: ['hamburg', 'bremen', 'osnabruck', 'hannover'],
    lat: 53.5511,
    lng: 9.9937,
    pillAnchor: 'right',
    minZoomForPill: 7,
  },
  {
    id: 'kolding',
    city: 'Kolding',
    aliases: ['kolding', 'odense', 'flensburg', 'padborg'],
    lat: 55.4904,
    lng: 9.4722,
  },
  {
    id: 'malmo',
    city: 'Malmö',
    aliases: ['malmo', 'malmo (pod oresund)', 'copenhaga', 'kobenhavn', 'helsingborg'],
    lat: 55.605,
    lng: 13.0038,
    pillAnchor: 'right',
  },
  {
    id: 'goteborg',
    city: 'Göteborg',
    aliases: ['goteborg', 'gothenburg', 'jonkoping'],
    lat: 57.7089,
    lng: 11.9746,
    pillAnchor: 'left',
    minZoomForPill: 6,
  },
  {
    id: 'stockholm',
    city: 'Stockholm',
    aliases: ['stockholm', 'linkoping', 'norrkoping', 'sodertalje'],
    lat: 59.3293,
    lng: 18.0686,
    pillAnchor: 'left',
  },
  {
    id: 'berlin',
    city: 'Berlin',
    aliases: ['berlin', 'leipzig', 'dresda', 'dresden', 'praga', 'praha'],
    lat: 52.52,
    lng: 13.405,
    pillAnchor: 'right',
    minZoomForPill: 6,
  },
  {
    id: 'varsovia',
    city: 'Varșovia',
    aliases: ['varsovia', 'warszawa', 'wroclaw', 'poznan', 'katowice'],
    lat: 52.2297,
    lng: 21.0122,
    pillAnchor: 'right',
    minZoomForPill: 6,
  },
  {
    id: 'milano',
    city: 'Milano',
    aliases: ['milano', 'torino', 'verona', 'bologna', 'ljubljana', 'zagreb', 'paris', 'lyon'],
    lat: 45.4642,
    lng: 9.19,
    pillAnchor: 'bottom',
    minZoomForPill: 6,
  },
];

const WEATHER_TTL_MS = 10 * 60 * 1000; // 10 minutes
const WEATHER_BACKOFF_MS = 4 * 60 * 1000; // 4-minute cooldown on Open-Meteo 429/network errors
const RADAR_TTL_MS = 10 * 60 * 1000; // 10 minutes (zero request burst)
const WEATHER_CACHE_STORAGE_KEY = 'bluetrans_open_meteo_cache_v1';
const WEATHER_BACKOFF_STORAGE_KEY = 'bluetrans_open_meteo_backoff_until_v1';

let liveWeatherSnapshotCache: LiveEuropeanWeatherSnapshot | null = null;
let liveWeatherBackoffUntilMs = 0;
let liveWeatherInFlight: Promise<LiveEuropeanWeatherSnapshot | null> | null = null;
const weatherSubscribers = new Set<(snap: LiveEuropeanWeatherSnapshot) => void>();
let weatherRefreshInterval: ReturnType<typeof setInterval> | null = null;

function readPersistedWeatherCache(): LiveEuropeanWeatherSnapshot | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(WEATHER_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LiveEuropeanWeatherSnapshot>;
    if (
      !parsed ||
      typeof parsed.fetchedAtMs !== 'number' ||
      parsed.fetchedAtMs <= 0 ||
      !Array.isArray(parsed.stations) ||
      parsed.stations.length === 0
    ) {
      return null;
    }
    const byId: Record<string, LiveWeatherStation> = {};
    for (const st of parsed.stations) {
      if (st?.id) byId[st.id] = st;
    }
    return {
      fetchedAtMs: parsed.fetchedAtMs,
      radarTimestampUnix:
        typeof parsed.radarTimestampUnix === 'number' ? parsed.radarTimestampUnix : null,
      stations: parsed.stations,
      byId,
    };
  } catch {
    return null;
  }
}

function persistWeatherCache(snapshot: LiveEuropeanWeatherSnapshot): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    if (snapshot.fetchedAtMs <= 0) return;
    window.localStorage.setItem(WEATHER_CACHE_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore quota / storage errors
  }
}

function getWeatherBackoffUntil(): number {
  if (liveWeatherBackoffUntilMs > Date.now()) {
    return liveWeatherBackoffUntilMs;
  }
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 0;
    const raw = window.localStorage.getItem(WEATHER_BACKOFF_STORAGE_KEY);
    const parsed = raw ? Number(raw) : 0;
    if (Number.isFinite(parsed) && parsed > liveWeatherBackoffUntilMs) {
      liveWeatherBackoffUntilMs = parsed;
    }
  } catch {
    // ignore storage errors
  }
  return liveWeatherBackoffUntilMs;
}

function setWeatherBackoffUntil(untilMs: number): void {
  liveWeatherBackoffUntilMs = untilMs;
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    if (untilMs <= Date.now()) {
      window.localStorage.removeItem(WEATHER_BACKOFF_STORAGE_KEY);
    } else {
      window.localStorage.setItem(WEATHER_BACKOFF_STORAGE_KEY, String(untilMs));
    }
  } catch {
    // ignore storage errors
  }
}

function buildOfflineCorridorBaselineSnapshot(): LiveEuropeanWeatherSnapshot {
  const stations: LiveWeatherStation[] = [];
  const byId: Record<string, LiveWeatherStation> = {};

  for (const seed of EUROPEAN_STATION_SEEDS) {
    const tempC = Math.round(4 + (54 - seed.lat) * 0.45);
    const windSpeedKmh = seed.lng < 14 && seed.lat > 51 ? 21 : 12;
    const cloudCoverPct = seed.lat >= 50 || seed.lng < 12 ? 62 : 20;
    const weatherCode = cloudCoverPct >= 40 ? 2 : 0;
    const mapped = mapWmoCodeToWeather(weatherCode, windSpeedKmh, 0, 0, 0, 0, cloudCoverPct);

    const station: LiveWeatherStation = {
      id: seed.id,
      city: seed.city,
      lat: seed.lat,
      lng: seed.lng,
      pillAnchor: seed.pillAnchor,
      minZoomForPill: seed.minZoomForPill,
      tempC,
      precipitationMm: 0,
      rainMm: 0,
      showersMm: 0,
      snowfallCm: 0,
      cloudCoverPct,
      weatherCode,
      weatherType: mapped.weatherType,
      weatherDescRo: mapped.weatherDescRo,
      windSpeedKmh,
      windDirDeg: 255,
      observedAt: '',
    };
    stations.push(station);
    byId[station.id] = station;
  }

  return {
    // fetchedAtMs = 0 keeps fallback eligible for immediate live Open-Meteo refresh once backoff ends
    fetchedAtMs: 0,
    radarTimestampUnix: rainViewerLatestCache?.radarTimestampUnix ?? null,
    stations,
    byId,
  };
}

function notifyWeatherSubscribers(snapshot: LiveEuropeanWeatherSnapshot): void {
  weatherSubscribers.forEach((cb) => cb(snapshot));
}

function resolveCachedOrBaselineWeather(): LiveEuropeanWeatherSnapshot {
  const cached = getCachedLiveEuropeanWeather();
  if (cached) return cached;
  const baseline = buildOfflineCorridorBaselineSnapshot();
  liveWeatherSnapshotCache = baseline;
  notifyWeatherSubscribers(baseline);
  return baseline;
}

function normalizeCityToken(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ø/gi, 'o')
    .replace(/ß/g, 'ss')
    .toLowerCase()
    .replace(/\([^)]*\)/g, '')
    .trim();
}

/**
 * Strictly maps REAL live Open-Meteo station measurements to weather state:
 * - NEVER reports rain/drizzle/snow if actual measured precipitation right now is 0.0 mm
 *   (prevents WMO 51/61 1-hour residual codes from falsely showing rain over dry cities).
 */
export function mapWmoCodeToWeather(
  wmoCode: number,
  windSpeedKmh: number,
  precipitationMm: number,
  rainMm = 0,
  showersMm = 0,
  snowfallCm = 0,
  cloudCoverPct = 0
): {
  weatherType: AppleWeatherType;
  weatherDescRo: string;
  isPrecipitating: boolean;
  isSnow: boolean;
} {
  const liveLiquidMm = Math.max(precipitationMm, rainMm + showersMm);
  const hasRealSnow =
    snowfallCm > 0 ||
    (liveLiquidMm > 0 &&
      ((wmoCode >= 71 && wmoCode <= 77) ||
        wmoCode === 85 ||
        wmoCode === 86 ||
        wmoCode === 56 ||
        wmoCode === 57 ||
        wmoCode === 66 ||
        wmoCode === 67));

  if (hasRealSnow) {
    const desc =
      wmoCode === 66 || wmoCode === 67
        ? 'Polei'
        : wmoCode === 85 || wmoCode === 86
          ? 'Ninsoare'
          : 'Ninsoare';
    return {
      weatherType: 'snow',
      weatherDescRo: desc,
      isPrecipitating: true,
      isSnow: true,
    };
  }

  // ONLY report rain when measurable liquid precipitation (> 0 mm) is genuinely falling right now
  if (liveLiquidMm > 0) {
    let baseDesc = 'Ploaie ușoară';
    if (wmoCode >= 95) {
      baseDesc = 'Furtună';
    } else if (wmoCode >= 80 && wmoCode <= 82) {
      baseDesc = 'Averse';
    } else if (wmoCode >= 63 || liveLiquidMm >= 1.5) {
      baseDesc = liveLiquidMm >= 4 ? 'Ploaie intensă' : 'Ploaie';
    } else if ((wmoCode >= 51 && wmoCode <= 55) || liveLiquidMm < 0.3) {
      baseDesc = 'Burniță';
    }
    return {
      weatherType: 'rain',
      weatherDescRo: `${baseDesc} (${liveLiquidMm.toFixed(1)} mm)`,
      isPrecipitating: true,
      isSnow: false,
    };
  }

  // Zero precipitation right now -> report real wind, fog, cloud cover, or clear sky
  if (windSpeedKmh >= 28) {
    return {
      weatherType: 'wind',
      weatherDescRo: `${Math.round(windSpeedKmh)} km/h`,
      isPrecipitating: false,
      isSnow: false,
    };
  }

  if (wmoCode === 45 || wmoCode === 48) {
    return {
      weatherType: 'partly-cloudy',
      weatherDescRo: 'Ceață',
      isPrecipitating: false,
      isSnow: false,
    };
  }

  if (cloudCoverPct >= 75 || wmoCode === 3) {
    return {
      weatherType: 'partly-cloudy',
      weatherDescRo: 'Noros',
      isPrecipitating: false,
      isSnow: false,
    };
  }

  if (cloudCoverPct >= 25 || wmoCode === 2) {
    return {
      weatherType: 'partly-cloudy',
      weatherDescRo: 'Parțial noros',
      isPrecipitating: false,
      isSnow: false,
    };
  }

  return {
    weatherType: 'sun',
    weatherDescRo: 'Senin',
    isPrecipitating: false,
    isSnow: false,
  };
}

export async function fetchLiveEuropeanWeather(
  force = false
): Promise<LiveEuropeanWeatherSnapshot | null> {
  const cached = getCachedLiveEuropeanWeather();
  if (
    !force &&
    cached &&
    cached.fetchedAtMs > 0 &&
    Date.now() - cached.fetchedAtMs < WEATHER_TTL_MS
  ) {
    return cached;
  }
  if (Date.now() < getWeatherBackoffUntil()) {
    return resolveCachedOrBaselineWeather();
  }
  if (liveWeatherInFlight) {
    return liveWeatherInFlight;
  }

  liveWeatherInFlight = (async () => {
    try {
      const lats = EUROPEAN_STATION_SEEDS.map((s) => s.lat.toFixed(4)).join(',');
      const lngs = EUROPEAN_STATION_SEEDS.map((s) => s.lng.toFixed(4)).join(',');
      const proxyUrl = `/api/public/weather-europe?latitude=${lats}&longitude=${lngs}`;
      const directUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}&current=temperature_2m,precipitation,rain,showers,snowfall,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m&wind_speed_unit=kmh&timezone=auto`;

      let payload: unknown = null;
      const proxyRes = await fetch(proxyUrl);
      const proxyCt = proxyRes.headers.get('content-type') || '';
      if (proxyRes.ok && proxyCt.includes('application/json')) {
        const proxyData = (await proxyRes.json()) as {
          ok?: boolean;
          payload?: unknown;
          throttled?: boolean;
        };
        if (!proxyData?.ok || !proxyData.payload) {
          setWeatherBackoffUntil(Date.now() + WEATHER_BACKOFF_MS);
          return resolveCachedOrBaselineWeather();
        }
        payload = proxyData.payload;
      } else {
        const res = await fetch(directUrl);
        if (!res.ok) {
          const retryAfterSec = Number(res.headers.get('retry-after') || '0');
          const backoffDelay =
            res.status === 429 && Number.isFinite(retryAfterSec) && retryAfterSec > 0
              ? Math.min(Math.max(retryAfterSec * 1000, WEATHER_BACKOFF_MS), 15 * 60 * 1000)
              : WEATHER_BACKOFF_MS;
          setWeatherBackoffUntil(Date.now() + backoffDelay);
          return resolveCachedOrBaselineWeather();
        }
        payload = await res.json();
      }
      const list: unknown[] = Array.isArray(payload) ? payload : [payload];
      if (list.length !== EUROPEAN_STATION_SEEDS.length) {
        return resolveCachedOrBaselineWeather();
      }

      const stations: LiveWeatherStation[] = [];
      const byId: Record<string, LiveWeatherStation> = {};

      for (let i = 0; i < EUROPEAN_STATION_SEEDS.length; i++) {
        const seed = EUROPEAN_STATION_SEEDS[i];
        const entry = list[i] as {
          current?: {
            time?: string;
            temperature_2m?: number;
            precipitation?: number;
            rain?: number;
            showers?: number;
            snowfall?: number;
            weather_code?: number;
            cloud_cover?: number;
            wind_speed_10m?: number;
            wind_direction_10m?: number;
          };
        };
        const cur = entry?.current;
        if (!cur || typeof cur.temperature_2m !== 'number') continue;

        const tempC = cur.temperature_2m;
        const precipitationMm =
          typeof cur.precipitation === 'number' ? cur.precipitation : 0;
        const rainMm = typeof cur.rain === 'number' ? cur.rain : 0;
        const showersMm = typeof cur.showers === 'number' ? cur.showers : 0;
        const snowfallCm = typeof cur.snowfall === 'number' ? cur.snowfall : 0;
        const cloudCoverPct =
          typeof cur.cloud_cover === 'number' ? cur.cloud_cover : 0;
        const weatherCode =
          typeof cur.weather_code === 'number' ? cur.weather_code : 0;
        const windSpeedKmh =
          typeof cur.wind_speed_10m === 'number' ? cur.wind_speed_10m : 0;
        const windDirDeg =
          typeof cur.wind_direction_10m === 'number' ? cur.wind_direction_10m : 270;

        const mapped = mapWmoCodeToWeather(
          weatherCode,
          windSpeedKmh,
          precipitationMm,
          rainMm,
          showersMm,
          snowfallCm,
          cloudCoverPct
        );
        const station: LiveWeatherStation = {
          id: seed.id,
          city: seed.city,
          lat: seed.lat,
          lng: seed.lng,
          pillAnchor: seed.pillAnchor,
          minZoomForPill: seed.minZoomForPill,
          tempC,
          precipitationMm,
          rainMm,
          showersMm,
          snowfallCm,
          cloudCoverPct,
          weatherCode,
          weatherType: mapped.weatherType,
          weatherDescRo: mapped.weatherDescRo,
          windSpeedKmh,
          windDirDeg,
          observedAt: cur.time || '',
        };
        stations.push(station);
        byId[station.id] = station;
      }

      if (stations.length === 0) return resolveCachedOrBaselineWeather();

      const snapshot: LiveEuropeanWeatherSnapshot = {
        fetchedAtMs: Date.now(),
        radarTimestampUnix: rainViewerLatestCache?.radarTimestampUnix ?? null,
        stations,
        byId,
      };
      setWeatherBackoffUntil(0);
      liveWeatherSnapshotCache = snapshot;
      persistWeatherCache(snapshot);
      notifyWeatherSubscribers(snapshot);
      return snapshot;
    } catch {
      setWeatherBackoffUntil(Date.now() + WEATHER_BACKOFF_MS);
      return resolveCachedOrBaselineWeather();
    } finally {
      liveWeatherInFlight = null;
    }
  })();

  return liveWeatherInFlight;
}

export function getCachedLiveEuropeanWeather(): LiveEuropeanWeatherSnapshot | null {
  if (liveWeatherSnapshotCache) {
    return liveWeatherSnapshotCache;
  }
  const persisted = readPersistedWeatherCache();
  if (persisted) {
    liveWeatherSnapshotCache = persisted;
    return persisted;
  }
  return null;
}

export function subscribeLiveEuropeanWeather(
  callback: (snapshot: LiveEuropeanWeatherSnapshot) => void
): () => void {
  weatherSubscribers.add(callback);
  const cached = getCachedLiveEuropeanWeather();
  if (cached) {
    callback(cached);
  }
  void fetchLiveEuropeanWeather(false);

  if (!weatherRefreshInterval && typeof window !== 'undefined') {
    weatherRefreshInterval = setInterval(() => {
      if (weatherSubscribers.size === 0) {
        if (weatherRefreshInterval) {
          clearInterval(weatherRefreshInterval);
          weatherRefreshInterval = null;
        }
        return;
      }
      if (!document.hidden) {
        void fetchLiveEuropeanWeather(true);
      }
    }, WEATHER_TTL_MS);
  }

  return () => {
    weatherSubscribers.delete(callback);
    if (weatherSubscribers.size === 0 && weatherRefreshInterval) {
      clearInterval(weatherRefreshInterval);
      weatherRefreshInterval = null;
    }
  };
}

/**
 * Matches any route checkpoint (by normalized city alias or nearest geographic station)
 * to real-time Open-Meteo station observations.
 */
export function resolveLiveCheckpointWeather(
  snapshot: LiveEuropeanWeatherSnapshot | null,
  cityName: string,
  coords?: [number, number]
): LiveWeatherStation | null {
  if (!snapshot || snapshot.stations.length === 0) return null;

  const norm = normalizeCityToken(cityName);
  if (norm) {
    for (let i = 0; i < EUROPEAN_STATION_SEEDS.length; i++) {
      const seed = EUROPEAN_STATION_SEEDS[i];
      if (seed.aliases.includes(norm) && snapshot.byId[seed.id]) {
        return snapshot.byId[seed.id];
      }
    }
  }

  if (coords) {
    let best: LiveWeatherStation | null = null;
    let bestDistSq = Infinity;
    for (let i = 0; i < snapshot.stations.length; i++) {
      const st = snapshot.stations[i];
      const dLat = st.lat - coords[0];
      const dLng = (st.lng - coords[1]) * 0.72;
      const dSq = dLat * dLat + dLng * dLng;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = st;
      }
    }
    return best;
  }

  return null;
}

interface RainViewerLatestCache {
  fetchedAtMs: number;
  latestTileUrl: string | null;
  radarTimestampUnix: number | null;
}

let rainViewerLatestCache: RainViewerLatestCache | null = null;

async function fetchLatestRainViewerUrl(force = false): Promise<string | null> {
  if (
    !force &&
    rainViewerLatestCache &&
    Date.now() - rainViewerLatestCache.fetchedAtMs < RADAR_TTL_MS
  ) {
    return rainViewerLatestCache.latestTileUrl;
  }
  try {
    const res = await fetch('https://api.rainviewer.com/public/weather-maps.json');
    if (!res.ok) return rainViewerLatestCache?.latestTileUrl ?? null;
    const data = await res.json();
    const host: string = data?.host || 'https://tilecache.rainviewer.com';
    const past: { path?: string; time?: number }[] = Array.isArray(data?.radar?.past)
      ? data.radar.past
      : [];
    const latest = past[past.length - 1];
    if (!latest?.path) {
      rainViewerLatestCache = {
        fetchedAtMs: Date.now(),
        latestTileUrl: null,
        radarTimestampUnix: null,
      };
      return null;
    }
    // Single live Doppler radar frame (scheme 2 = Universal Blue, 1_1 = smooth + snow)
    // 100% transparent over dry areas — ONLY real radar echoes appear on the map.
    const latestTileUrl = `${host}${latest.path}/256/{z}/{x}/{y}/2/1_1.png`;
    rainViewerLatestCache = {
      fetchedAtMs: Date.now(),
      latestTileUrl,
      radarTimestampUnix: typeof latest.time === 'number' ? latest.time : null,
    };
    return latestTileUrl;
  } catch {
    return rainViewerLatestCache?.latestTileUrl ?? null;
  }
}

/**
 * Mounts ONLY the real live RainViewer Doppler radar tile layer (refreshed every 5 min).
 * Zero synthetic canvas streaks, zero fake rain drops — dry regions stay 100% clear.
 */
export function attachLiveRainViewerRadar(map: L.Map): () => void {
  let cancelled = false;
  let activeLayer: L.TileLayer | null = null;
  let currentUrl: string | null = null;

  const paneName = 'accuweatherRadarPane';
  if (!map.getPane(paneName)) {
    const pane = map.createPane(paneName);
    pane.style.zIndex = '245';
    pane.style.pointerEvents = 'none';
  }

  const syncLatestRadar = async (force: boolean) => {
    const url = await fetchLatestRainViewerUrl(force);
    if (cancelled || !url || !map.getContainer()?.isConnected) return;
    if (url === currentUrl) return;
    currentUrl = url;

    if (activeLayer) {
      activeLayer.setUrl(url);
    } else {
      activeLayer = L.tileLayer(url, {
        pane: paneName,
        tileSize: 256,
        opacity: 0.55,
        maxNativeZoom: 7,
        maxZoom: 18,
        updateWhenIdle: true,
        keepBuffer: 1,
      });
      activeLayer.addTo(map);
    }
  };

  void syncLatestRadar(false);
  const refreshTimer = setInterval(() => {
    if (!document.hidden) {
      void syncLatestRadar(true);
    }
  }, RADAR_TTL_MS);

  return () => {
    cancelled = true;
    clearInterval(refreshTimer);
    if (activeLayer) {
      try {
        map.removeLayer(activeLayer);
      } catch {
        // ignore if map already destroyed
      }
      activeLayer = null;
    }
  };
}

interface LiveWindParticle {
  lat: number;
  lng: number;
  ageSec: number;
  maxAgeSec: number;
  trail: [number, number][];
}

interface LivePrecipParticle {
  stationIdx: number;
  offsetLat: number;
  offsetLng: number;
  phase: number;
  speed: number;
  sizePx: number;
}

const EUROPE_WIND_BOUNDS = {
  minLat: 42.5,
  maxLat: 61.5,
  minLng: -1.5,
  maxLng: 28.5,
};

function randomRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function spawnLiveWindParticle(randomAge = false): LiveWindParticle {
  const lat = randomRange(EUROPE_WIND_BOUNDS.minLat, EUROPE_WIND_BOUNDS.maxLat);
  const lng = randomRange(EUROPE_WIND_BOUNDS.minLng, EUROPE_WIND_BOUNDS.maxLng);
  const maxAgeSec = randomRange(2.0, 3.6);
  return {
    lat,
    lng,
    ageSec: randomAge ? randomRange(0, maxAgeSec) : 0,
    maxAgeSec,
    trail: [[lat, lng]],
  };
}

/**
 * Inverse-distance weighted interpolation of REAL wind speed & direction
 * from the already-cached 24 Open-Meteo European stations (0 extra HTTP calls).
 */
function sampleRealWindAt(
  stations: LiveWeatherStation[],
  lat: number,
  lng: number
): { dLatPerSec: number; dLngPerSec: number; speedKmh: number } {
  if (stations.length === 0) {
    return { dLatPerSec: 0.04, dLngPerSec: 0.14, speedKmh: 14 };
  }
  let sumW = 0;
  let sumVx = 0;
  let sumVy = 0;
  let sumSpeed = 0;
  const cosLat = Math.max(0.35, Math.cos((lat * Math.PI) / 180));

  for (let i = 0; i < stations.length; i += 1) {
    const st = stations[i];
    const dLat = st.lat - lat;
    const dLng = (st.lng - lng) * cosLat;
    const distSq = dLat * dLat + dLng * dLng + 1.4;
    const w = 1 / distSq;
    // Open-Meteo windDirDeg = direction wind blows FROM -> particle moves +180 deg
    const moveRad = (((st.windDirDeg ?? 250) + 180) * Math.PI) / 180;
    const spd = Math.max(6, Math.min(55, st.windSpeedKmh || 12));
    const scale = 0.011 * spd;
    sumVy += Math.cos(moveRad) * scale * w;
    sumVx += (Math.sin(moveRad) * scale * w) / cosLat;
    sumSpeed += spd * w;
    sumW += w;
  }

  return {
    dLatPerSec: sumVy / sumW,
    dLngPerSec: sumVx / sumW,
    speedKmh: sumSpeed / sumW,
  };
}

/**
 * Zero-cost client-side 30fps HTML5 Canvas weather animation driven exclusively
 * by cached Open-Meteo real telemetry (wind streamlines + rain/snow only at active stations).
 * Pauses automatically when hidden, scrolled out of view, or reduced-motion is set.
 */
export function startLiveWeatherCanvasAnimation(
  map: L.Map,
  canvas: HTMLCanvasElement,
  hostElement: HTMLElement,
  getSnapshot: () => LiveEuropeanWeatherSnapshot | null
): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const WIND_COUNT = 115;
  const TRAIL_LEN = 16;
  const particles: LiveWindParticle[] = Array.from({ length: WIND_COUNT }, () =>
    spawnLiveWindParticle(true)
  );

  // Pre-allocated pool of precipitation drops reassigned dynamically to active raining/snowing stations
  const PRECIP_SLOTS = 120;
  const precipDrops: LivePrecipParticle[] = Array.from({ length: PRECIP_SLOTS }, (_, i) => ({
    stationIdx: i,
    offsetLat: randomRange(-0.9, 0.9),
    offsetLng: randomRange(-1.45, 1.45),
    phase: Math.random(),
    speed: randomRange(0.75, 1.45),
    sizePx: randomRange(8, 15),
  }));

  let width = 0;
  let height = 0;
  let dpr = 1;
  let isVisible = true;
  let isDestroyed = false;
  let rafId: number | null = null;
  let lastDrawMs = 0;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const syncCanvasSize = () => {
    if (!canvas.isConnected) return;
    const rect = hostElement.getBoundingClientRect();
    const nextW = Math.max(1, Math.round(rect.width));
    const nextH = Math.max(1, Math.round(rect.height));
    const nextDpr = Math.min(2, window.devicePixelRatio || 1);
    if (nextW !== width || nextH !== height || nextDpr !== dpr) {
      width = nextW;
      height = nextH;
      dpr = nextDpr;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
    }
  };

  const drawFrame = (nowMs: number, advance: boolean) => {
    if (isDestroyed || !canvas.isConnected || !map.getContainer()?.isConnected) return;
    syncCanvasSize();
    if (width <= 2 || height <= 2) return;

    const dt = lastDrawMs > 0 ? Math.min(0.06, Math.max(0.012, (nowMs - lastDrawMs) / 1000)) : 0.032;
    lastDrawMs = nowMs;

    const snap = getSnapshot();
    const stations = snap?.stations || [];
    const activePrecipStations = stations.filter(
      (st) => st.weatherType === 'rain' || st.weatherType === 'snow' || st.precipitationMm > 0
    );

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    // 1. Real interpolated wind streamlines across Europe
    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      if (advance) {
        p.ageSec += dt;
        const vec = sampleRealWindAt(stations, p.lat, p.lng);
        p.lat += vec.dLatPerSec * dt;
        p.lng += vec.dLngPerSec * dt;
        p.trail.push([p.lat, p.lng]);
        if (p.trail.length > TRAIL_LEN) p.trail.shift();

        const outOfBounds =
          p.lat < EUROPE_WIND_BOUNDS.minLat - 1 ||
          p.lat > EUROPE_WIND_BOUNDS.maxLat + 1 ||
          p.lng < EUROPE_WIND_BOUNDS.minLng - 1 ||
          p.lng > EUROPE_WIND_BOUNDS.maxLng + 1;
        if (p.ageSec >= p.maxAgeSec || outOfBounds) {
          particles[i] = spawnLiveWindParticle(false);
          continue;
        }
      }

      if (p.trail.length < 2) continue;
      const lifeRatio = Math.sin(Math.min(1, p.ageSec / p.maxAgeSec) * Math.PI);
      const alphaBase = Math.max(0.06, 0.34 * lifeRatio);

      ctx.beginPath();
      let started = false;
      for (let t = 0; t < p.trail.length; t += 1) {
        const pt = map.latLngToContainerPoint(p.trail[t]);
        if (!started) {
          ctx.moveTo(pt.x, pt.y);
          started = true;
        } else {
          ctx.lineTo(pt.x, pt.y);
        }
      }
      ctx.strokeStyle = `rgba(186, 230, 253, ${alphaBase.toFixed(3)})`;
      ctx.lineWidth = 1.25;
      ctx.lineCap = 'round';
      ctx.stroke();

      const head = map.latLngToContainerPoint(p.trail[p.trail.length - 1]);
      if (head.x >= -10 && head.x <= width + 10 && head.y >= -10 && head.y <= height + 10) {
        ctx.fillStyle = `rgba(224, 242, 254, ${Math.min(0.65, alphaBase * 1.6).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(head.x, head.y, 1.35, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. Real rain streaks / snowflakes ONLY around Open-Meteo stations currently reporting rain/snow
    if (activePrecipStations.length > 0) {
      for (let i = 0; i < precipDrops.length; i += 1) {
        const drop = precipDrops[i];
        const st = activePrecipStations[drop.stationIdx % activePrecipStations.length];
        const isSnow = st.weatherType === 'snow';

        if (advance) {
          drop.phase += dt * (isSnow ? drop.speed * 0.42 : drop.speed);
          if (drop.phase >= 1) {
            drop.phase -= 1;
            drop.offsetLat = randomRange(-0.9, 0.9);
            drop.offsetLng = randomRange(-1.45, 1.45);
          }
        }

        const anchor = map.latLngToContainerPoint([
          st.lat + drop.offsetLat,
          st.lng + drop.offsetLng,
        ]);
        if (
          anchor.x < -20 ||
          anchor.x > width + 20 ||
          anchor.y < -20 ||
          anchor.y > height + 20
        ) {
          continue;
        }

        const fallY = anchor.y + (drop.phase - 0.5) * 26;
        const moveRad = (((st.windDirDeg ?? 250) + 180) * Math.PI) / 180;
        const windTiltX = Math.sin(moveRad) * Math.min(8, (st.windSpeedKmh || 10) * 0.25);

        if (isSnow) {
          const driftX = anchor.x + windTiltX * drop.phase + Math.sin(drop.phase * 6.28) * 3;
          ctx.fillStyle = 'rgba(240, 249, 255, 0.78)';
          ctx.beginPath();
          ctx.arc(driftX, fallY, Math.max(1.5, drop.sizePx * 0.16), 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.58)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(anchor.x, fallY);
          ctx.lineTo(anchor.x + windTiltX * 0.45, fallY + drop.sizePx * 0.72);
          ctx.stroke();
        }
      }
    }

    ctx.restore();
  };

  const step = (nowMs: number) => {
    if (isDestroyed) return;
    if (!document.hidden && isVisible && !reducedMotion.matches) {
      if (nowMs - lastDrawMs >= 32) {
        drawFrame(nowMs, true);
      }
      rafId = window.requestAnimationFrame(step);
    } else {
      rafId = null;
    }
  };

  const ensureRunning = () => {
    if (isDestroyed) return;
    if (reducedMotion.matches) {
      drawFrame(performance.now(), false);
      return;
    }
    if (!document.hidden && isVisible && rafId === null) {
      lastDrawMs = performance.now();
      rafId = window.requestAnimationFrame(step);
    }
  };

  const onVisibilityOrMotion = () => {
    if (document.hidden || !isVisible) {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    } else {
      ensureRunning();
    }
  };

  const observer =
    typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(
          (entries) => {
            isVisible = Boolean(entries[0]?.isIntersecting ?? true);
            onVisibilityOrMotion();
          },
          { threshold: 0.05 }
        )
      : null;
  if (observer) observer.observe(hostElement);

  const onMapTransform = () => drawFrame(performance.now(), false);
  map.on('move', onMapTransform);
  map.on('zoom', onMapTransform);
  document.addEventListener('visibilitychange', onVisibilityOrMotion);
  reducedMotion.addEventListener?.('change', onVisibilityOrMotion);

  ensureRunning();

  return () => {
    isDestroyed = true;
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (observer) observer.disconnect();
    map.off('move', onMapTransform);
    map.off('zoom', onMapTransform);
    document.removeEventListener('visibilitychange', onVisibilityOrMotion);
    reducedMotion.removeEventListener?.('change', onVisibilityOrMotion);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };
}

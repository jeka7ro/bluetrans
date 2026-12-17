import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import {
  authenticateApiRequest,
  issueDriverPortalToken,
  verifyDriverPortalToken,
} from './authServer.mjs'
import {
  buildRealisticCargoTrackTick,
  computeServerDetourKm,
  computeServerIncrementalCost,
  lookupHubCountry,
  scanExchangeOpportunitiesForFleet,
} from './sharedLogisticsCore.mjs'
import {
  parseOrderPdfStructured,
  sanitizeParsedOrderItem,
} from './sharedOrderPdfParser.mjs'
import {
  ensureOnrcSyncInBackground,
  getGooglePlacesUsageStatus,
  getOnrcSyncStatus,
  importOnrcCsvIntoCache,
  normalizeCompanyIdentifiers,
  runFullClientVerification,
  syncOnrcFromDataGovRo,
} from './clientVerificationEngine.mjs'
import {
  deleteTenantInPg,
  flushPostgresWrites,
  syncTenantsToPg,
  syncWorkspaceToPg,
} from './dbPostgres.mjs'
import {
  addDaysIso,
  allocateNextFinanceNumber,
  buildPoliteFinanceEmailHtml,
  buildPublicClientPortalPayload,
  buildReceivablesSnapshot,
  buildServerRoEFacturaXml,
  computeInvoiceLedgerView,
  dispatchFinanceEmail,
  extractPureIban,
  findMatchingClientForNameOrVat,
  generateSecurePortalToken,
  getOrCreateClientPortalLinkRecord,
  isValidEmailAddress,
  normalizeFinanceWorkspaceState,
  normalizeInvoiceLines,
  normalizeIsoDate,
  resolveClientVatRegime,
  round2,
  runAutomatedRemindersForWorkspace,
  sanitizeEmailHeader,
  scanTenantFinanceAlerts,
  todayIsoBucharest,
} from './financeEngine.mjs'
import {
  buildBankReconciliationAndBalances,
  buildMonthEndClosingChecklist,
  buildSagaAccountingXml,
  buildSepaPain001Xml,
  buildVatAndCashFlowRadar,
  detectMissingBankDocuments,
  ensureExtendedFinanceWorkspace,
  extractXmlStringsFromZipBuffer,
  importSpvXmlIntoWorkspace,
  normalizeSpvCif,
  parseBankStatementContent,
  parseExternalInvoiceContent,
} from './financeBankAndExternalEngine.mjs'

const ALLOWED_POD_EXTS = new Set(['.pdf', '.jpg', '.jpeg', '.png', '.webp'])
const MAX_POD_BYTES = 12 * 1024 * 1024

// Active SSE subscribers: Set<{ res, tenantId, userId, role, driverTrailerId, keepaliveTimer }>
const sseClients = new Set()

const DRIVER_PIN_WINDOW_MS = 5 * 60 * 1000
const DRIVER_PIN_MAX_ATTEMPTS = 10
const DRIVER_PIN_IP_MAX_ATTEMPTS = 30
const driverPinRateMap = new Map()

const SERVER_WEATHER_TTL_MS = 15 * 60 * 1000
const SERVER_WEATHER_BACKOFF_MS = 5 * 60 * 1000
let serverWeatherCache = null
let serverWeatherBackoffUntilMs = 0
let serverWeatherInFlight = null

const SERVER_BNR_TTL_MS = 15 * 60 * 1000
const SERVER_BNR_BACKOFF_MS = 5 * 60 * 1000
const SERVER_BNR_REFRESH_COOLDOWN_MS = 60 * 1000
let activeTmsDataDir = ''
const BNR_PRIORITY_CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'MDL', 'PLN', 'HUF', 'CZK', 'SEK', 'DKK', 'NOK', 'RSD', 'UAH', 'TRY']
const FALLBACK_BNR_SNAPSHOT = {
  ok: true,
  source: 'fallback',
  date: '2026-11-27',
  prevDate: '2026-11-26',
  fetchedAt: '2026-11-27T13:00:00.000Z',
  rates: {
    EUR: { code: 'EUR', rate: 5.3434, prevRate: 5.3431, delta: 0.0003, multiplier: 1 },
    USD: { code: 'USD', rate: 4.8743, prevRate: 4.8682, delta: 0.0061, multiplier: 1 },
    GBP: { code: 'GBP', rate: 6.3985, prevRate: 6.3833, delta: 0.0152, multiplier: 1 },
    CHF: { code: 'CHF', rate: 5.8334, prevRate: 5.8417, delta: -0.0083, multiplier: 1 },
    MDL: { code: 'MDL', rate: 0.2654, prevRate: 0.2658, delta: -0.0004, multiplier: 1 },
    PLN: { code: 'PLN', rate: 1.1967, prevRate: 1.1967, delta: 0, multiplier: 1 },
    HUF: { code: 'HUF', rate: 0.014442, prevRate: 0.014442, delta: 0, multiplier: 100 },
    CZK: { code: 'CZK', rate: 0.2115, prevRate: 0.2115, delta: 0, multiplier: 1 },
    SEK: { code: 'SEK', rate: 0.4648, prevRate: 0.4648, delta: 0, multiplier: 1 },
    DKK: { code: 'DKK', rate: 0.7165, prevRate: 0.7165, delta: 0, multiplier: 1 },
    NOK: { code: 'NOK', rate: 0.4572, prevRate: 0.4572, delta: 0, multiplier: 1 },
    RSD: { code: 'RSD', rate: 0.0456, prevRate: 0.0456, delta: 0, multiplier: 1 },
    UAH: { code: 'UAH', rate: 0.1178, prevRate: 0.1178, delta: 0, multiplier: 1 },
    TRY: { code: 'TRY', rate: 0.1408, prevRate: 0.1408, delta: 0, multiplier: 1 },
  },
}
let serverBnrCache = null
let serverBnrBackoffUntilMs = 0
let serverBnrLastUpstreamAtMs = 0
let serverBnrInFlight = null

function parseBnrRatesXml(xmlText) {
  const cubes = []
  const cubeRegex = /<Cube\s+date="(\d{4}-\d{2}-\d{2})"[^>]*>([\s\S]*?)<\/Cube>/gi
  let cubeMatch = null
  while ((cubeMatch = cubeRegex.exec(xmlText)) !== null) {
    const date = cubeMatch[1]
    const body = cubeMatch[2]
    const entries = {}
    const rateRegex = /<Rate\s+currency="([A-Z]{3})"(?:\s+multiplier="(\d+)")?[^>]*>([0-9.]+)<\/Rate>/gi
    let rateMatch = null
    while ((rateMatch = rateRegex.exec(body)) !== null) {
      const code = rateMatch[1].toUpperCase()
      const multiplier = Math.max(1, Number(rateMatch[2] || 1))
      const rawValue = Number(rateMatch[3])
      if (!Number.isFinite(rawValue) || rawValue <= 0) continue
      const unitRate = multiplier === 1 ? rawValue : Number((rawValue / multiplier).toFixed(6))
      entries[code] = { rate: unitRate, multiplier }
    }
    if (entries.EUR && entries.USD) {
      cubes.push({ date, entries })
    }
  }
  if (cubes.length === 0) return null
  cubes.sort((a, b) => b.date.localeCompare(a.date))
  const latest = cubes[0]
  const previous = cubes[1] || latest
  const allCodesSet = new Set([
    ...BNR_PRIORITY_CURRENCIES,
    ...Object.keys(latest.entries),
  ])
  const allCodes = Array.from(allCodesSet).sort((a, b) => {
    const ia = BNR_PRIORITY_CURRENCIES.indexOf(a)
    const ib = BNR_PRIORITY_CURRENCIES.indexOf(b)
    if (ia !== -1 && ib !== -1) return ia - ib
    if (ia !== -1) return -1
    if (ib !== -1) return 1
    return a.localeCompare(b)
  })
  const rates = {}
  for (const code of allCodes) {
    const cur = latest.entries[code] || FALLBACK_BNR_SNAPSHOT.rates[code]
    if (!cur) continue
    const prev = previous.entries[code] || cur
    const deltaDecimals = cur.multiplier > 1 || cur.rate < 0.1 ? 6 : 4
    rates[code] = {
      code,
      rate: cur.rate,
      prevRate: prev.rate,
      delta: Number((cur.rate - prev.rate).toFixed(deltaDecimals)),
      multiplier: cur.multiplier,
    }
  }
  return {
    ok: true,
    source: 'bnr',
    date: latest.date,
    prevDate: previous.date,
    fetchedAt: new Date().toISOString(),
    rates,
  }
}

async function fetchBnrRatesCached(dataDir, forceRefresh = false) {
  const now = Date.now()
  if (
    !forceRefresh &&
    serverBnrCache &&
    now - serverBnrCache.cachedAtMs < SERVER_BNR_TTL_MS
  ) {
    return { ...serverBnrCache.payload, source: 'cache' }
  }
  if (
    forceRefresh &&
    serverBnrCache &&
    now - serverBnrLastUpstreamAtMs < SERVER_BNR_REFRESH_COOLDOWN_MS
  ) {
    return { ...serverBnrCache.payload, source: 'cache' }
  }

  const diskCacheFile = path.join(dataDir, '_bnr_fx_cache.json')
  if (!forceRefresh && now < serverBnrBackoffUntilMs) {
    if (serverBnrCache) {
      return { ...serverBnrCache.payload, source: 'cache' }
    }
    try {
      const disk = JSON.parse(fs.readFileSync(diskCacheFile, 'utf8'))
      if (disk?.rates?.EUR) return { ...disk, source: 'disk-cache' }
    } catch {
      // ignore missing/corrupt disk cache
    }
    return FALLBACK_BNR_SNAPSHOT
  }

  if (serverBnrInFlight) {
    return serverBnrInFlight
  }

  serverBnrInFlight = (async () => {
    serverBnrLastUpstreamAtMs = Date.now()
    try {
      const res = await fetch('https://curs.bnr.ro/nbrfxrates10days.xml', {
        headers: {
          Accept: 'application/xml, text/xml;q=0.9',
          'User-Agent': 'SFERLE-TMS/1.0 (+https://bluetransspedition.ro)',
        },
        signal: AbortSignal.timeout(8000),
      })
      if (!res.ok) throw new Error(`BNR HTTP ${res.status}`)
      const xml = await res.text()
      const parsed = parseBnrRatesXml(xml)
      if (!parsed) throw new Error('Invalid BNR XML payload')
      serverBnrCache = { cachedAtMs: Date.now(), payload: parsed }
      serverBnrBackoffUntilMs = 0
      try {
        writeJsonAtomic(diskCacheFile, parsed)
      } catch {
        // non-blocking cache persistence
      }
      return parsed
    } catch {
      serverBnrBackoffUntilMs = Date.now() + SERVER_BNR_BACKOFF_MS
      if (serverBnrCache) {
        return { ...serverBnrCache.payload, source: 'cache' }
      }
      try {
        const disk = JSON.parse(fs.readFileSync(diskCacheFile, 'utf8'))
        if (disk?.rates?.EUR) return { ...disk, source: 'disk-cache' }
      } catch {
        // ignore missing/corrupt disk cache
      }
      return FALLBACK_BNR_SNAPSHOT
    } finally {
      serverBnrInFlight = null
    }
  })()

  return serverBnrInFlight
}

async function fetchEuropeWeatherCached(dataDir, lats, lngs) {
  const now = Date.now()
  if (serverWeatherCache && now - serverWeatherCache.fetchedAtMs < SERVER_WEATHER_TTL_MS) {
    return { ok: true, payload: serverWeatherCache.payload, source: 'memory-cache' }
  }

  const diskPath = path.join(dataDir, '_open_meteo_europe_cache.json')
  if (!serverWeatherCache) {
    const disk = readJsonSafe(diskPath, null)
    if (disk && typeof disk.fetchedAtMs === 'number' && Array.isArray(disk.payload)) {
      serverWeatherCache = disk
      if (now - disk.fetchedAtMs < SERVER_WEATHER_TTL_MS) {
        return { ok: true, payload: disk.payload, source: 'disk-cache' }
      }
    }
  }

  if (now < serverWeatherBackoffUntilMs) {
    if (serverWeatherCache?.payload) {
      return { ok: true, payload: serverWeatherCache.payload, source: 'stale-cache' }
    }
    return { ok: false, throttled: true }
  }

  if (serverWeatherInFlight) {
    return serverWeatherInFlight
  }

  serverWeatherInFlight = (async () => {
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}&current=temperature_2m,precipitation,rain,showers,snowfall,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m&wind_speed_unit=kmh&timezone=auto`
      const upstream = await fetch(url, { signal: AbortSignal.timeout(4500) })
      if (!upstream.ok) {
        serverWeatherBackoffUntilMs = Date.now() + SERVER_WEATHER_BACKOFF_MS
        if (serverWeatherCache?.payload) {
          return { ok: true, payload: serverWeatherCache.payload, source: 'stale-cache' }
        }
        return { ok: false, throttled: upstream.status === 429 }
      }
      const payload = await upstream.json()
      const list = Array.isArray(payload) ? payload : [payload]
      if (list.length > 0) {
        const entry = { fetchedAtMs: Date.now(), payload: list }
        serverWeatherCache = entry
        serverWeatherBackoffUntilMs = 0
        try {
          writeJsonAtomic(diskPath, entry)
        } catch {
          // ignore read-only fs errors
        }
        return { ok: true, payload: list, source: 'open-meteo' }
      }
      return { ok: false, throttled: false }
    } catch {
      serverWeatherBackoffUntilMs = Date.now() + SERVER_WEATHER_BACKOFF_MS
      if (serverWeatherCache?.payload) {
        return { ok: true, payload: serverWeatherCache.payload, source: 'stale-cache' }
      }
      return { ok: false, throttled: true }
    } finally {
      serverWeatherInFlight = null
    }
  })()

  return serverWeatherInFlight
}

let financeReminderCronTimer = null

export function initTmsBackgroundServices(rootDir) {
  const dataDir = resolveTmsDataDir(rootDir)
  ensureOnrcSyncInBackground(dataDir)
  const isTestEnv =
    process.env.DISABLE_POSTGRES === '1' ||
    /(?:^|[/\\])(pw[_-]|pw_|\.w1-verify)/i.test(String(process.env.TMS_DATA_DIR || ''))
  if (!isTestEnv && !financeReminderCronTimer) {
    financeReminderCronTimer = setInterval(async () => {
      try {
        const bnr = await fetchBnrRatesCached(dataDir, false).catch(() => null)
        const bnrRateEur = Number(bnr?.rates?.EUR?.rate || 5.0)
        const tenants = loadTenants(dataDir)
        for (const t of tenants) {
          const ws = loadWorkspace(dataDir, t.id)
          if (!ws.financeReminderConfig?.enabled && !ws.financeReminderConfig?.ownerDigestEnabled) {
            continue
          }
          const res = await runAutomatedRemindersForWorkspace(ws, {
            bnrRateEur,
            baseUrl: process.env.APP_URL || '',
          })
          if (res.sent > 0) {
            ws.rev = Number(ws.rev || 0) + 1
            saveWorkspace(dataDir, ws)
            broadcastTenantUpdate(t.id, {
              type: 'finance-reminders-sent',
              rev: ws.rev,
              sent: res.sent,
            })
          }
        }
      } catch (err) {
        console.warn('[FinanceCron] Reminder cycle error:', err instanceof Error ? err.message : String(err))
      }
    }, 30 * 60 * 1000)
    if (typeof financeReminderCronTimer.unref === 'function') {
      financeReminderCronTimer.unref()
    }
  }
}

export function closeAllTmsSseClients() {
  for (const client of Array.from(sseClients)) {
    try {
      clearInterval(client.keepaliveTimer)
      client.res.end()
    } catch {
      // ignore socket teardown error
    }
    sseClients.delete(client)
  }
}

export function resolveTmsDataDir(rootDir) {
  if (process.env.TMS_DATA_DIR) {
    return path.resolve(process.env.TMS_DATA_DIR)
  }
  if (process.env.RAILWAY_VOLUME_MOUNT_PATH) {
    return path.resolve(process.env.RAILWAY_VOLUME_MOUNT_PATH, 'tms-data')
  }
  return path.resolve(rootDir, '.data', 'tms-data')
}

function writeJsonAtomic(filePath, payload) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`
  fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2) + '\n', 'utf8')
  fs.renameSync(tmpPath, filePath)
}

function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    return parsed && typeof parsed === 'object' ? parsed : fallback
  } catch {
    return fallback
  }
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  if (statusCode === 413) {
    res.setHeader('Connection', 'close')
  }
  res.end(JSON.stringify(payload))
}

function readJsonBody(req, maxBytes = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let total = 0
    let settled = false
    req.on('data', (chunk) => {
      if (settled) return
      total += chunk.length
      if (total > maxBytes) {
        settled = true
        req.pause?.()
        reject(Object.assign(new Error('Payload prea mare.'), { statusCode: 413 }))
        const timer = setTimeout(() => {
          try {
            req.destroy?.()
          } catch {
            // ignore teardown errors
          }
        }, 50)
        timer.unref?.()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (settled) return
      settled = true
      try {
        const raw = Buffer.concat(chunks).toString('utf8')
        resolve(JSON.parse(raw || '{}'))
      } catch {
        reject(Object.assign(new Error('JSON invalid.'), { statusCode: 400 }))
      }
    })
    req.on('error', (err) => {
      if (settled) return
      settled = true
      reject(err)
    })
  })
}

function getClientIp(req) {
  const xff = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()
  return xff || req.socket?.remoteAddress || 'unknown'
}

function isDriverPinRateLimited(ip, plateKey) {
  const now = Date.now()
  if (driverPinRateMap.size > 500) {
    for (const [k, entry] of driverPinRateMap.entries()) {
      if (!entry || now >= entry.resetAt) driverPinRateMap.delete(k)
    }
  }
  const pairKey = `${ip}::${plateKey || '*'}`
  const pairEntry = driverPinRateMap.get(pairKey)
  if (pairEntry && now < pairEntry.resetAt && pairEntry.count >= DRIVER_PIN_MAX_ATTEMPTS) {
    return true
  }
  const ipKey = `${ip}::__ip__`
  const ipEntry = driverPinRateMap.get(ipKey)
  if (ipEntry && now < ipEntry.resetAt && ipEntry.count >= DRIVER_PIN_IP_MAX_ATTEMPTS) {
    return true
  }
  return false
}

function recordDriverPinFailure(ip, plateKey) {
  const now = Date.now()
  for (const key of [`${ip}::${plateKey || '*'}`, `${ip}::__ip__`]) {
    const cur = driverPinRateMap.get(key)
    if (!cur || now >= cur.resetAt) {
      driverPinRateMap.set(key, { count: 1, resetAt: now + DRIVER_PIN_WINDOW_MS })
    } else {
      cur.count += 1
    }
  }
}

function clearDriverPinFailures(ip, plateKey) {
  driverPinRateMap.delete(`${ip}::${plateKey || '*'}`)
}

function isSafeExternalUrl(rawUrl) {
  let parsed
  try {
    parsed = new URL(String(rawUrl || '').trim())
  } catch {
    return false
  }
  if (!/^https?:$/i.test(parsed.protocol)) return false
  if (process.env.CARGO_TRACK_ALLOW_PRIVATE === '1') return true
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '')
  if (!host) return false
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '::'
  ) {
    return false
  }
  if (/^(fc|fd)[0-9a-f]{2}:/i.test(host) || /^fe[89ab][0-9a-f]:/i.test(host)) {
    return false
  }
  const v4Mapped = host.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i)
  const ipv4Candidate = v4Mapped ? v4Mapped[1] : host
  const ipv4Match = ipv4Candidate.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/)
  if (ipv4Match) {
    const a = Number(ipv4Match[1])
    const b = Number(ipv4Match[2])
    if (a === 0 || a === 10 || a === 127) return false
    if (a === 169 && b === 254) return false
    if (a === 172 && b >= 16 && b <= 31) return false
    if (a === 192 && b === 168) return false
    if (a === 100 && b >= 64 && b <= 127) return false
  }
  return true
}

const ISO_TO_SMARTBILL_COUNTRY = {
  DE: 'Germany',
  NL: 'Netherlands',
  AT: 'Austria',
  HU: 'Hungary',
  SE: 'Sweden',
  FR: 'France',
  IT: 'Italy',
  PL: 'Poland',
  BE: 'Belgium',
  ES: 'Spain',
  DK: 'Denmark',
  CZ: 'Czechia',
  SK: 'Slovakia',
  RO: 'Romania',
  GB: 'United Kingdom',
  UK: 'United Kingdom',
  CH: 'Switzerland',
  NO: 'Norway',
  BG: 'Bulgaria',
  PT: 'Portugal',
  SI: 'Slovenia',
  HR: 'Croatia',
  LU: 'Luxembourg',
  FI: 'Finland',
  GR: 'Greece',
  IE: 'Ireland',
  LT: 'Lithuania',
  LV: 'Latvia',
  EE: 'Estonia',
}

function resolveSmartBillClientFiscal({ ws, client, clientVatRaw, clientCountryRaw, route }) {
  const clientLower = String(client || '').trim().toLowerCase()
  const clientsArr = Array.isArray(ws.clients) ? ws.clients : []
  const matchedClient =
    clientsArr.find((c) => c && String(c.name || '').trim().toLowerCase() === clientLower) ||
    clientsArr.find((c) => {
      const cName = String(c?.name || '').trim().toLowerCase()
      return cName.length >= 3 && (clientLower.includes(cName) || cName.includes(clientLower))
    })

  const clientVat =
    clientVatRaw ||
    String(matchedClient?.vatCode || matchedClient?.cif || matchedClient?.cui || '')
      .replace(/^-$/, '')
      .trim()
  const explicitCountry = String(clientCountryRaw || '').trim().toUpperCase()
  const matchedCountry = String(matchedClient?.countryCode || '').trim().toUpperCase()
  const vatPrefixMatch = clientVat.toUpperCase().match(/^([A-Z]{2})/)
  const vatPrefix = vatPrefixMatch ? vatPrefixMatch[1] : ''
  let clientCountryCode = (explicitCountry || matchedCountry || vatPrefix || '').slice(0, 2)

  let isDomesticRo = false
  if (clientVat.toUpperCase().startsWith('RO')) {
    isDomesticRo = true
    clientCountryCode = 'RO'
  } else if (vatPrefix && vatPrefix !== 'RO') {
    isDomesticRo = false
    clientCountryCode = explicitCountry || matchedCountry || vatPrefix
  } else if (clientCountryCode === 'RO') {
    isDomesticRo = true
  } else if (clientCountryCode) {
    isDomesticRo = false
  } else {
    const stops = String(route || '')
      .split(/→|->|—|–/)
      .map((s) => s.trim())
      .filter(Boolean)
    const stopCountries = stops.map((s) => lookupHubCountry(s, '')).filter(Boolean)
    if (
      stops.length >= 2 &&
      stopCountries.length === stops.length &&
      stopCountries.every((c) => c === 'RO')
    ) {
      isDomesticRo = true
      clientCountryCode = 'RO'
    } else {
      isDomesticRo = false
      const nonRoStop = [...stopCountries].reverse().find((c) => c && c !== 'RO')
      if (nonRoStop) {
        clientCountryCode = nonRoStop
      }
    }
  }

  const countryName = isDomesticRo
    ? 'Romania'
    : ISO_TO_SMARTBILL_COUNTRY[clientCountryCode] || 'Germany'

  return {
    matchedClient,
    clientVat,
    clientCountryCode: isDomesticRo ? 'RO' : clientCountryCode || 'DE',
    countryName,
    isDomesticRo,
  }
}

function sanitizeSafeSlug(raw = 'blue-trans') {
  const cleaned = String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48)
  return cleaned || 'blue-trans'
}

function sanitizeSafeFileName(raw) {
  const base = path.basename(String(raw || '').trim())
  return base.replace(/[<>:"/\\|?*\u0000-\u001F]/g, '').trim()
}

function isValidPodBuffer(buffer, ext) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 8 || buffer.length > MAX_POD_BYTES) {
    return false
  }
  const lower = ext.toLowerCase()
  if (lower === '.pdf') return buffer.subarray(0, 4).toString('ascii') === '%PDF'
  if (lower === '.jpg' || lower === '.jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
  }
  if (lower === '.png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47
  }
  if (lower === '.webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    )
  }
  return false
}

function maskSecret(val = '') {
  const s = String(val || '').trim()
  if (!s) return ''
  if (s.length <= 4) return '••••'
  return `••••${s.slice(-4)}`
}

function defaultTenants() {
  return [
    {
      id: 'blue-trans',
      name: 'Blue Trans Spedition SRL',
      vatCode: 'RO31894510',
      city: 'Oradea, RO',
      plan: 'Enterprise SaaS',
      maxTrucks: 60,
      primaryColor: '#0A84FF',
      slogan: 'Always On The Right Way',
      seedMode: 'demo',
      createdAt: '2026-11-09T08:00:00.000Z',
    },
    {
      id: 'scandexpres',
      name: 'Scandexpres Nordic AB',
      vatCode: 'SE559102881201',
      city: 'Malmö, SE',
      plan: 'Pro Fleet',
      maxTrucks: 25,
      primaryColor: '#30D158',
      slogan: 'Nordic Refrigerated Express',
      seedMode: 'demo',
      createdAt: '2026-11-10T09:00:00.000Z',
    },
  ]
}

function normalizeTenantHex(rawHex) {
  const s = String(rawHex || '').trim()
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toUpperCase() : '#0A84FF'
}

function isGlobalTenantAdmin(session) {
  if (!session?.user || session.user.role !== 'ADMIN') return false
  const userTenant = String(session.user.tenantId || '').trim().toLowerCase()
  return userTenant === 'all'
}

function loadTenants(dataDir) {
  const filePath = path.join(dataDir, 'tenants.json')
  const stored = readJsonSafe(filePath, null)
  if (Array.isArray(stored) && stored.length > 0) {
    return stored
  }
  const seeded = defaultTenants()
  writeJsonAtomic(filePath, seeded)
  return seeded
}

function saveTenants(dataDir, tenants) {
  writeJsonAtomic(path.join(dataDir, 'tenants.json'), tenants)
  void syncTenantsToPg(tenants)
}

function validateTenantAccess(dataDir, tenantId, session, res) {
  const tenants = loadTenants(dataDir)
  const found = tenants.find((t) => t.id === tenantId)
  if (!found) {
    sendJson(res, 404, { ok: false, error: 'Organizația solicitată nu există.' })
    return null
  }
  if (!isGlobalTenantAdmin(session)) {
    const userTenantId = sanitizeSafeSlug(session?.user?.tenantId || 'blue-trans')
    if (userTenantId !== found.id) {
      sendJson(res, 403, { ok: false, error: 'Acces restricționat la această organizație.' })
      return null
    }
    return { tenant: found, tenants: [found] }
  }
  return { tenant: found, tenants }
}

function safeUnlinkTenantFile(dataDir, subDir, tenantId, rawFileName) {
  const safeName = sanitizeSafeFileName(rawFileName)
  if (!safeName) return
  const targetDir = path.resolve(dataDir, subDir, sanitizeSafeSlug(tenantId))
  const filePath = path.resolve(targetDir, safeName)
  if (!filePath.startsWith(targetDir + path.sep)) return
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath)
    }
  } catch {
    // ignore unlink failures
  }
}

function sweepTenantUploadDir(dataDir, subDir, tenantId) {
  const targetDir = path.resolve(dataDir, subDir, sanitizeSafeSlug(tenantId))
  try {
    if (!fs.existsSync(targetDir)) return
    for (const name of fs.readdirSync(targetDir)) {
      const filePath = path.resolve(targetDir, name)
      if (!filePath.startsWith(targetDir + path.sep)) continue
      try {
        if (fs.statSync(filePath).isFile()) {
          fs.unlinkSync(filePath)
        }
      } catch {
        // ignore per-file errors
      }
    }
  } catch {
    // ignore dir errors
  }
}

function createEmptyWorkspace(tenantId) {
  return {
    tenantId,
    initialized: false,
    productionMode: false,
    rev: 0,
    updatedAt: new Date().toISOString(),
    updatedBy: 'Sistem',
    trailers: [],
    unassignedOrders: [],
    planningCards: [],
    activeLoads: [],
    proposals: [],
    swapScenarios: [],
    clients: [],
    invoices: [],
    uitCodes: {},
    fleetItems: [],
    deletedFleetPlates: [],
    fleetTechMap: {},
    fleetVinsMap: {},
    driversDocs: [],
    masterSeeds: {},
    auditLog: [],
    driverMessages: {},
    driverCheckins: {},
    podFiles: [],
    tripDocs: [],
    driverExpenses: [],
    driverPortalSecurity: {
      pinRequired: false,
      pinsByTrailer: {
        'BH 67 STS': '4667',
        'BH 69 STS': '4669',
        'BH 75 STS': '9675',
        'BH 74 STS': '7426',
        'BH 91 STS': '9116',
        'BH 23 STS': '2305',
        'BH 31 STS': '3187',
      },
    },
    offerLinks: [],
    exchangeMatches: [],
    outbox: [],
    financePayments: [],
    clientPortalLinks: [],
    financeEmailLogs: [],
    financeReminderLogs: [],
    financeReminderConfig: {
      enabled: false,
      remindBeforeDays: 2,
      overdueDaysCsv: '3,7,15,30',
      ccAccountant: false,
      accountantEmail: '',
      customFooter: '',
      ownerDigestEnabled: false,
      ownerDigestEmail: '',
      lastCronRunAt: '',
    },
    financeSeq: {
      seriesPrefix: 'BTS',
      invoiceNextNum: 4421,
      proformaNextNum: 101,
      stornoNextNum: 1,
      reinvoiceNextNum: 1,
    },
    clientVerifications: {},
    lastCargoTrackSyncAt: '',
    lastExchangeScanAt: '',
    integrationSecrets: {
      cargoTrackUrl: '',
      cargoTrackToken: '',
      tachoApiUrl: '',
      tachoToken: '',
      timoComApiKey: '',
      cargo123ApiKey: '',
      smartBillEmail: '',
      smartBillToken: '',
      smartBillSeries: 'BTS',
      resendApiKey: '',
      brevoApiKey: '',
      senderEmail: 'dispecerat@bluetrans.ro',
      whatsappToken: '',
      whatsappPhoneId: '',
      anafCompanyCif: 'RO31894510',
      anafCompanyName: 'BLUE TRANS SPEDITION SRL',
      anafRegCom: 'J05/1142/2018',
      anafCompanyAddress: 'Calea Borșului nr. 45, Oradea, Jud. Bihor, România',
      anafCompanyIban: 'RO49 BTRL EURC RT04 8291 0401 (Banca Transilvania)',
      anafCompanySwift: 'BTRLRO22',
      firmeApiKey: '',
      openApiRoKey: '',
      googleMapsApiKey: '',
      termeneUser: '',
      termenePass: '',
      termeneSchemaKey: '',
      infoCuiKey: '',
      spvClientId: '',
      spvClientSecret: '',
      spvRedirectUri: '',
      spvAccessToken: '',
      spvRefreshToken: '',
      spvTokenExpiresAt: '',
      spvLastSyncAt: '',
      spvLastSyncSummary: '',
    },
  }
}

function buildPublicSpvStatus(ws, fallbackOrigin = '') {
  const s = ws?.integrationSecrets || {}
  const rawCif = s.anafCompanyCif || 'RO31894510'
  const cif = normalizeSpvCif(rawCif)
  const accessTok = String(s.spvAccessToken || '').trim()
  const expIso = String(s.spvTokenExpiresAt || '').trim()
  let daysRemaining = null
  if (expIso) {
    const expMs = Date.parse(expIso)
    if (Number.isFinite(expMs)) {
      daysRemaining = Math.max(0, Math.ceil((expMs - Date.now()) / 86_400_000))
    }
  }
  const clientId = String(s.spvClientId || process.env.SPV_CLIENT_ID || '').trim()
  const clientSecret = String(s.spvClientSecret || process.env.SPV_CLIENT_SECRET || '').trim()
  const callbackUrl =
    String(s.spvRedirectUri || process.env.SPV_CALLBACK_URL || '').trim() ||
    (fallbackOrigin ? `${fallbackOrigin.replace(/\/$/, '')}/api/public/spv/callback` : '')

  return {
    connected: Boolean(accessTok),
    cif,
    hasClientId: Boolean(clientId),
    hasClientSecret: Boolean(clientSecret),
    callbackUrl,
    tokenExpiresAt: expIso || null,
    daysRemaining,
    maskedAccessToken: accessTok ? maskSecret(accessTok) : '',
    maskedClientId: clientId ? maskSecret(clientId) : '',
    lastSyncAt: String(s.spvLastSyncAt || '') || null,
    lastSyncSummary: String(s.spvLastSyncSummary || ''),
  }
}

function createSpvOAuthState(tenantId, secretSeed) {
  const exp = Date.now() + 15 * 60 * 1000
  const nonce = crypto.randomBytes(8).toString('hex')
  const payload = `${sanitizeSafeSlug(tenantId)}:${exp}:${nonce}`
  const hmacKey = crypto.createHash('sha256').update(String(secretSeed || '')).digest('hex')
  const sig = crypto.createHmac('sha256', hmacKey).update(payload).digest('hex')
  return `${payload}.${sig}`
}

function verifySpvOAuthState(stateStr, secretSeed) {
  try {
    const s = String(stateStr || '').trim()
    const dotIdx = s.lastIndexOf('.')
    if (dotIdx <= 0) return null
    const payload = s.slice(0, dotIdx)
    const sig = s.slice(dotIdx + 1)
    const [tenantRaw, expRaw] = payload.split(':')
    const exp = Number(expRaw)
    if (!tenantRaw || !Number.isFinite(exp) || Date.now() > exp) return null
    const hmacKey = crypto.createHash('sha256').update(String(secretSeed || '')).digest('hex')
    const expected = crypto.createHmac('sha256', hmacKey).update(payload).digest('hex')
    if (sig.length !== expected.length) return null
    if (!crypto.timingSafeEqual(Buffer.from(sig, 'utf8'), Buffer.from(expected, 'utf8'))) return null
    return sanitizeSafeSlug(tenantRaw)
  } catch {
    return null
  }
}

async function refreshSpvTokenForWorkspace(ws, dataDir, tenantId) {
  const s = ws?.integrationSecrets || {}
  const refreshTok = String(s.spvRefreshToken || '').trim()
  const clientId = String(s.spvClientId || process.env.SPV_CLIENT_ID || '').trim()
  const clientSecret = String(s.spvClientSecret || process.env.SPV_CLIENT_SECRET || '').trim()
  if (!refreshTok || !clientId || !clientSecret) return null
  try {
    const resp = await fetch('https://logincert.anaf.ro/anaf-oauth2/v1/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshTok,
        client_id: clientId,
        client_secret: clientSecret,
        token_content_type: 'jwt',
      }).toString(),
      signal: AbortSignal.timeout(15000),
    })
    if (!resp.ok) return null
    const data = await resp.json()
    if (!data?.access_token) return null
    const expiresAtIso = new Date(Date.now() + (Number(data.expires_in) || 7776000) * 1000).toISOString()
    ws.integrationSecrets = {
      ...(ws.integrationSecrets || {}),
      spvAccessToken: String(data.access_token),
      spvRefreshToken: String(data.refresh_token || refreshTok),
      spvTokenExpiresAt: expiresAtIso,
    }
    ws.rev = Number(ws.rev || 0) + 1
    saveWorkspace(dataDir, ws)
    await flushPostgresWrites().catch(() => {})
    return String(data.access_token)
  } catch {
    return null
  }
}

function workspacePath(dataDir, tenantId) {
  const safeId = sanitizeSafeSlug(tenantId)
  return path.join(dataDir, `tenant_${safeId}.json`)
}

const LEGACY_FAKE_CLIENT_VATS = {
  ATU19482105: { name: 'AGRANA Beteiligungs-AG', vatCode: 'ATU37811007', countryCode: 'AT' },
  NL001492811B01: { name: 'Unilever Nederland Services B.V.', vatCode: 'NL001868457B01', countryCode: 'NL' },
  NL810294812B01: { name: 'Americold Urk B.V. (Coldstore)', vatCode: 'NL803038951B01', countryCode: 'NL' },
  NL823910442B01: { name: 'Coöperatie Royal FloraHolland U.A.', vatCode: 'NL818516094B01', countryCode: 'NL' },
  RO14829104: { name: 'Napolact S.A.', vatCode: 'RO199125', countryCode: 'RO' },
  HU10948215: { name: 'Food & Dairy Magyarország Kft.', vatCode: 'HU25924624', countryCode: 'HU' },
  RO9812410: { name: 'Danone Producție și Distribuție SRL', vatCode: 'RO8961927', countryCode: 'RO' },
  NL004192831B01: { name: 'FrieslandCampina Nederland B.V.', vatCode: 'NL803378580B01', countryCode: 'NL' },
  RO6519284: { name: 'Caroli Foods Group SRL', vatCode: 'RO6543790', countryCode: 'RO' },
  DE129384102: { name: 'Bayernland eG', vatCode: 'DE133546954', countryCode: 'DE' },
  NL812491023B01: { name: 'Bakker Barendrecht Transport B.V.', vatCode: 'NL003481293B01', countryCode: 'NL' },
  DE128749104: { name: 'Hochland Deutschland GmbH', vatCode: 'DE811176642', countryCode: 'DE' },
}

function upgradeLegacyPlaceholderClients(ws) {
  if (!ws || !Array.isArray(ws.clients)) return ws
  let changed = false
  const nextClients = ws.clients.map((c) => {
    if (!c) return c
    const cleanVat = String(c.vatCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
    const upg = LEGACY_FAKE_CLIENT_VATS[cleanVat]
    if (!upg) return c
    changed = true
    const { verificationSummary: _dropSummary, ...rest } = c
    return {
      ...rest,
      name: upg.name,
      vatCode: upg.vatCode,
      countryCode: upg.countryCode,
    }
  })
  const verMap =
    ws.clientVerifications && typeof ws.clientVerifications === 'object'
      ? { ...ws.clientVerifications }
      : null
  if (verMap) {
    for (const oldKey of Object.keys(LEGACY_FAKE_CLIENT_VATS)) {
      if (oldKey in verMap) {
        delete verMap[oldKey]
        changed = true
      }
    }
  }
  if (!changed) return ws
  return {
    ...ws,
    clients: nextClients,
    ...(verMap ? { clientVerifications: verMap } : {}),
  }
}

function loadWorkspace(dataDir, tenantId) {
  const safeId = sanitizeSafeSlug(tenantId)
  const filePath = workspacePath(dataDir, safeId)
  const raw = readJsonSafe(filePath, null)
  if (!raw) {
    return createEmptyWorkspace(safeId)
  }
  const def = createEmptyWorkspace(safeId)
  const loaded = {
    ...def,
    ...raw,
    tenantId: safeId,
    driverPortalSecurity: {
      ...def.driverPortalSecurity,
      ...(raw.driverPortalSecurity || {}),
      pinsByTrailer: {
        ...(def.driverPortalSecurity?.pinsByTrailer || {}),
        ...((raw.driverPortalSecurity && raw.driverPortalSecurity.pinsByTrailer) || {}),
      },
    },
    integrationSecrets: {
      ...def.integrationSecrets,
      ...(raw.integrationSecrets || {}),
    },
  }
  const upgraded = upgradeLegacyPlaceholderClients(loaded)
  normalizeFinanceWorkspaceState(upgraded)
  if (upgraded !== loaded) {
    saveWorkspace(dataDir, upgraded)
  }
  return upgraded
}

function buildPublicIntegrationStatus(ws, dataDir = activeTmsDataDir) {
  const s = ws.integrationSecrets || {}
  const googlePlacesUsage = getGooglePlacesUsageStatus(dataDir)
  const envCargo = Boolean(process.env.CARGO_TRACK_API_TOKEN)
  const envResend = Boolean(process.env.RESEND_API_KEY)
  const envWhatsapp = Boolean(process.env.WHATSAPP_TOKEN)
  const envTimo = Boolean(process.env.TIMOCOM_API_KEY)
  const envCargo123 = Boolean(process.env.CARGO123_API_KEY)
  const envSmartBill = Boolean(process.env.SMARTBILL_API_TOKEN)
  const legalProfile = {
    companyName: s.anafCompanyName || 'BLUE TRANS SPEDITION SRL',
    companyCif: s.anafCompanyCif || 'RO31894510',
    regCom: s.anafRegCom || 'J05/1142/2018',
    address: s.anafCompanyAddress || 'Calea Borșului nr. 45, Oradea, Jud. Bihor, România',
    ibanEur: s.anafCompanyIban || 'RO49 BTRL EURC RT04 8291 0401 (Banca Transilvania)',
    swift: s.anafCompanySwift || 'BTRLRO22',
  }

  return {
    cargoTrack: {
      configured: Boolean(s.cargoTrackToken || envCargo),
      url: s.cargoTrackUrl || process.env.CARGO_TRACK_API_URL || '',
      maskedToken: maskSecret(s.cargoTrackToken || process.env.CARGO_TRACK_API_TOKEN || ''),
      tempSensorTrailerPlate: s.cargoTrackTempTrailer || 'BH 67 STS',
      lastSyncAt: ws.lastCargoTrackSyncAt || '',
      mode: s.cargoTrackToken || envCargo ? 'API Extern Configurat' : 'Corridor Live Simulator',
    },
    tahograf: {
      configured: Boolean(s.tachoToken || s.cargoTrackToken || envCargo),
      url: s.tachoApiUrl || '',
      maskedToken: maskSecret(s.tachoToken || ''),
      mode: s.tachoToken ? 'G2V2 API Activ' : 'Sincronizat CE 561/2006',
    },
    burse: {
      timoComConfigured: Boolean(s.timoComApiKey || envTimo),
      cargo123Configured: Boolean(s.cargo123ApiKey || envCargo123),
      maskedTimoCom: maskSecret(s.timoComApiKey || process.env.TIMOCOM_API_KEY || ''),
      masked123Cargo: maskSecret(s.cargo123ApiKey || process.env.CARGO123_API_KEY || ''),
      lastScanAt: ws.lastExchangeScanAt || '',
      matchesCount: Array.isArray(ws.exchangeMatches) ? ws.exchangeMatches.length : 0,
    },
    smartBill: {
      configured: Boolean(s.smartBillToken || envSmartBill),
      email: s.smartBillEmail || process.env.SMARTBILL_EMAIL || '',
      series: s.smartBillSeries || process.env.SMARTBILL_SERIES || 'BTS',
      maskedToken: maskSecret(s.smartBillToken || process.env.SMARTBILL_API_TOKEN || ''),
    },
    notificari: {
      emailConfigured: Boolean(
        s.resendApiKey || envResend || s.brevoApiKey || process.env.BREVO_API_KEY
      ),
      senderEmail: s.senderEmail || 'dispecerat@bluetrans.ro',
      maskedResend: maskSecret(s.resendApiKey || process.env.RESEND_API_KEY || ''),
      brevoConfigured: Boolean(s.brevoApiKey || process.env.BREVO_API_KEY),
      maskedBrevo: maskSecret(s.brevoApiKey || process.env.BREVO_API_KEY || ''),
      whatsappConfigured: Boolean(s.whatsappToken || envWhatsapp),
      whatsappPhoneId: s.whatsappPhoneId || '',
      outboxCount: Array.isArray(ws.outbox) ? ws.outbox.length : 0,
    },
    eFactura: {
      companyCif: legalProfile.companyCif,
      companyName: legalProfile.companyName,
      ublVersion: 'UBL 2.1 CIUS-RO ANAF',
    },
    legalProfile,
    clientIntel: {
      justRoEnabled: true,
      anafPublicEnabled: true,
      viesEnabled: true,
      gleifEnabled: true,
      firmeApiConfigured: Boolean(s.firmeApiKey || process.env.FIRMEAPI_KEY),
      maskedFirmeApi: maskSecret(s.firmeApiKey || process.env.FIRMEAPI_KEY || ''),
      openApiRoConfigured: Boolean(s.openApiRoKey || process.env.OPENAPI_RO_KEY),
      maskedOpenApiRo: maskSecret(s.openApiRoKey || process.env.OPENAPI_RO_KEY || ''),
      googleMapsConfigured: Boolean(s.googleMapsApiKey || process.env.GOOGLE_MAPS_API_KEY),
      maskedGoogleMaps: maskSecret(s.googleMapsApiKey || process.env.GOOGLE_MAPS_API_KEY || ''),
      googleMapsDailyUsed: googlePlacesUsage.usedToday,
      googleMapsDailyLimit: googlePlacesUsage.dailyLimit,
      googleMapsCacheEntries: googlePlacesUsage.cacheEntriesCount,
      termeneConfigured: Boolean(
        (s.termeneUser || process.env.TERMENE_API_USER) &&
          (s.termenePass || process.env.TERMENE_API_PASS)
      ),
      maskedTermeneUser: maskSecret(s.termeneUser || process.env.TERMENE_API_USER || ''),
      infoCuiConfigured: Boolean(s.infoCuiKey || process.env.INFOCUI_API_KEY),
      maskedInfoCui: maskSecret(s.infoCuiKey || process.env.INFOCUI_API_KEY || ''),
      onrcSync: getOnrcSyncStatus(dataDir),
    },
  }
}

const VALID_EXPENSE_CATEGORIES = new Set([
  'FUEL',
  'ADBLUE',
  'TOLL',
  'PARKING',
  'SERVICE',
  'OTHER',
])
const VALID_EXPENSE_CURRENCIES = new Set(['EUR', 'RON', 'HUF', 'PLN', 'SEK', 'CZK'])

function normalizeTrailerKey(raw = '') {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
}

function assertDriverScope(session, trailerId, res, message) {
  if (session?.user?.role === 'SOFER') {
    const scopeKey = normalizeTrailerKey(session.user.driverTrailerId)
    const targetKey = normalizeTrailerKey(trailerId)
    if (!scopeKey || !targetKey || scopeKey !== targetKey) {
      sendJson(res, 403, { ok: false, error: message })
      return false
    }
  }
  return true
}

function getMimeForExt(ext) {
  const lower = String(ext || '').toLowerCase()
  if (lower === '.pdf') return 'application/pdf'
  if (lower === '.png') return 'image/png'
  if (lower === '.webp') return 'image/webp'
  return 'image/jpeg'
}

function saveValidatedDriverUpload({ dataDir, subDir, tenantId, rawFileName, fallbackName, base64 }) {
  const safeOriginal = sanitizeSafeFileName(String(rawFileName || fallbackName))
  const ext = path.extname(safeOriginal).toLowerCase()
  if (!ALLOWED_POD_EXTS.has(ext)) {
    throw Object.assign(new Error('Format permis: PDF, JPG, PNG sau WEBP.'), { statusCode: 400 })
  }
  const cleanBase64 = String(base64 || '').replace(/^data:[^;]+;base64,/i, '')
  const buffer = Buffer.from(cleanBase64, 'base64')
  if (!isValidPodBuffer(buffer, ext)) {
    throw Object.assign(
      new Error('Fișierul selectat este invalid sau prea mare (max 12MB).'),
      { statusCode: 400 }
    )
  }
  const targetDir = path.resolve(dataDir, subDir, tenantId)
  fs.mkdirSync(targetDir, { recursive: true })
  const storedName = `${Date.now()}-${safeOriginal}`
  const destPath = path.resolve(targetDir, storedName)
  if (!destPath.startsWith(targetDir + path.sep)) {
    throw Object.assign(new Error('Cale invalidă.'), { statusCode: 400 })
  }
  fs.writeFileSync(destPath, buffer)
  return {
    storedName,
    safeOriginal,
    sizeBytes: buffer.length,
    mimeType: getMimeForExt(ext),
  }
}

function serveDriverUploadedFile({
  req,
  res,
  reqPath,
  prefix,
  subDir,
  queryParams,
  dataDir,
  authDbPath,
  authErrorMsg,
  invalidMsg,
  notFoundMsg,
}) {
  let decodedName = ''
  try {
    decodedName = decodeURIComponent(reqPath.slice(prefix.length) || '').trim()
  } catch {
    sendJson(res, 400, { ok: false, error: invalidMsg })
    return true
  }
  const safeName = sanitizeSafeFileName(decodedName)
  const ext = path.extname(safeName).toLowerCase()
  if (!safeName || !ALLOWED_POD_EXTS.has(ext)) {
    sendJson(res, 400, { ok: false, error: invalidMsg })
    return true
  }

  const authTokenParam = String(queryParams.get('token') || '').trim()
  const session = authenticateApiRequest(req, authDbPath, authTokenParam)
  const driverTokenParam = String(
    queryParams.get('driverToken') || req.headers['x-driver-token'] || ''
  ).trim()
  const driverTokenPayload =
    !session && subDir === 'trip-docs' && driverTokenParam
      ? verifyDriverPortalToken(authDbPath, driverTokenParam)
      : null

  if (!session && !driverTokenPayload) {
    sendJson(res, 401, { ok: false, error: authErrorMsg })
    return true
  }

  const tenantId = sanitizeSafeSlug(
    queryParams.get('tenantId') || driverTokenPayload?.tenantId || 'blue-trans'
  )
  if (
    driverTokenPayload?.tenantId &&
    sanitizeSafeSlug(driverTokenPayload.tenantId) !== tenantId
  ) {
    sendJson(res, 403, { ok: false, error: 'Acces restricționat la această organizație.' })
    return true
  }
  const tenantCheck = validateTenantAccess(
    dataDir,
    tenantId,
    session || { user: { role: 'SOFER' } },
    res
  )
  if (!tenantCheck) return true

  const uploadDir = path.resolve(dataDir, subDir, tenantId)
  const filePath = path.resolve(uploadDir, safeName)
  const pathSafe = filePath.startsWith(uploadDir + path.sep)

  if (subDir === 'trip-docs' || session?.user?.role === 'SOFER') {
    const ws = loadWorkspace(dataDir, tenantId)
    if (subDir === 'trip-docs') {
      const docMeta = (ws.tripDocs || []).find(
        (d) => d && sanitizeSafeFileName(d.fileName) === safeName
      )
      if ((session?.user?.role === 'SOFER' || driverTokenPayload) && docMeta?.dispatchOnly) {
        sendJson(res, 403, {
          ok: false,
          error: 'Document confidențial destinat exclusiv dispeceratului.',
        })
        return true
      }
      if (driverTokenPayload) {
        if (ws.driverPortalSecurity?.pinRequired && !driverTokenPayload.pinVerified) {
          sendJson(res, 401, { ok: false, error: authErrorMsg })
          return true
        }
        if (!docMeta) {
          if (pathSafe && fs.existsSync(filePath)) {
            sendJson(res, 403, { ok: false, error: 'Acces permis doar pentru camionul asignat.' })
          } else {
            sendJson(res, 404, { ok: false, error: notFoundMsg })
          }
          return true
        }
        const tokenPlateKey = normalizeTrailerKey(driverTokenPayload.plate)
        if (driverTokenPayload.pinVerified && !tokenPlateKey) {
          sendJson(res, 403, { ok: false, error: 'Acces permis doar pentru camionul asignat.' })
          return true
        }
        if (tokenPlateKey && normalizeTrailerKey(docMeta.trailerId) !== tokenPlateKey) {
          sendJson(res, 403, { ok: false, error: 'Acces permis doar pentru camionul asignat.' })
          return true
        }
      } else if (session?.user?.role === 'SOFER') {
        const scopeKey = normalizeTrailerKey(session.user.driverTrailerId)
        if (!scopeKey) {
          sendJson(res, 403, { ok: false, error: 'Acces permis doar pentru camionul asignat.' })
          return true
        }
        if (!docMeta) {
          if (pathSafe && fs.existsSync(filePath)) {
            sendJson(res, 403, { ok: false, error: 'Acces permis doar pentru camionul asignat.' })
          } else {
            sendJson(res, 404, { ok: false, error: notFoundMsg })
          }
          return true
        }
        if (normalizeTrailerKey(docMeta.trailerId) !== scopeKey) {
          sendJson(res, 403, { ok: false, error: 'Acces permis doar pentru camionul asignat.' })
          return true
        }
      }
    } else if (session?.user?.role === 'SOFER') {
      const scopeKey = normalizeTrailerKey(session.user.driverTrailerId)
      if (!scopeKey) {
        sendJson(res, 403, { ok: false, error: 'Acces permis doar pentru camionul asignat.' })
        return true
      }
      const records = subDir === 'pod-uploads' ? ws.podFiles || [] : ws.driverExpenses || []
      const meta = records.find(
        (item) => item?.fileName && sanitizeSafeFileName(item.fileName) === safeName
      )
      if (!meta) {
        if (pathSafe && fs.existsSync(filePath)) {
          sendJson(res, 403, { ok: false, error: 'Acces permis doar pentru camionul asignat.' })
        } else {
          sendJson(res, 404, { ok: false, error: notFoundMsg })
        }
        return true
      }
      if (normalizeTrailerKey(meta.trailerId) !== scopeKey) {
        sendJson(res, 403, { ok: false, error: 'Acces permis doar pentru camionul asignat.' })
        return true
      }
    }
  }

  if (decodedName !== safeName) {
    sendJson(res, 400, { ok: false, error: invalidMsg })
    return true
  }
  if (!pathSafe || !fs.existsSync(filePath)) {
    sendJson(res, 404, { ok: false, error: notFoundMsg })
    return true
  }
  const stat = fs.statSync(filePath)
  const encodedDispositionName = encodeURIComponent(safeName).replace(
    /['()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  )
  res.statusCode = 200
  res.setHeader('Content-Type', getMimeForExt(ext))
  res.setHeader('Content-Length', String(stat.size))
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodedDispositionName}`)
  if (req.method === 'HEAD') {
    res.end()
    return true
  }
  fs.createReadStream(filePath).pipe(res)
  return true
}

function stripRevenueFromItem(item) {
  if (!item || typeof item !== 'object') return item
  const {
    revenueEur: _rev,
    groupageBonusEur: _bonus,
    directCostsEur: _cost,
    netProfitEur: _net,
    marginPct: _margin,
    ...rest
  } = item
  return rest
}

function toClientWorkspacePayload(ws, userRole = 'ADMIN', driverTrailerId = '') {
  const {
    integrationSecrets: _hidden,
    clientVerifications: _hiddenVerifications,
    ...rest
  } = ws
  if (userRole === 'SOFER') {
    const scopeKey = normalizeTrailerKey(driverTrailerId)
    const matchedTrailers = scopeKey
      ? (Array.isArray(rest.trailers) ? rest.trailers : []).filter(
          (t) => normalizeTrailerKey(t?.id) === scopeKey
        )
      : []
    const matchedTrailer = matchedTrailers[0] || null
    const tractorKey = matchedTrailer
      ? normalizeTrailerKey(String(matchedTrailer.tractorId || '').split(' (')[0])
      : ''

    const scopedFleetItems = (Array.isArray(rest.fleetItems) ? rest.fleetItems : [])
      .filter((item) => {
        if (!scopeKey) return false
        const pKey = normalizeTrailerKey(item.plate)
        const linkedKey = normalizeTrailerKey(item.linkedTrailerId)
        return pKey === scopeKey || (tractorKey && pKey === tractorKey) || linkedKey === scopeKey
      })
      .map(({ leasingContract: _lc, ...safeItem }) => safeItem)

    const scopedDriversDocs = (Array.isArray(rest.driversDocs) ? rest.driversDocs : []).filter(
      (drv) => {
        if (!scopeKey) return false
        const asmKey = normalizeTrailerKey(drv.assignedAssembly)
        return asmKey.includes(scopeKey) || (tractorKey && asmKey.includes(tractorKey))
      }
    )

    const scopedFleetTech = {}
    if (scopeKey && rest.fleetTechMap && typeof rest.fleetTechMap === 'object') {
      for (const [k, v] of Object.entries(rest.fleetTechMap)) {
        const kNorm = normalizeTrailerKey(k)
        if (kNorm === scopeKey || (tractorKey && kNorm === tractorKey)) {
          scopedFleetTech[k] = v
        }
      }
    }

    const scopedFleetVins = {}
    if (scopeKey && rest.fleetVinsMap && typeof rest.fleetVinsMap === 'object') {
      for (const [k, v] of Object.entries(rest.fleetVinsMap)) {
        const kNorm = normalizeTrailerKey(k)
        if (kNorm === scopeKey || (tractorKey && kNorm === tractorKey)) {
          scopedFleetVins[k] = v
        }
      }
    }

    const scopedTripDocs = (Array.isArray(rest.tripDocs) ? rest.tripDocs : []).filter((doc) => {
      if (!scopeKey || doc.dispatchOnly) return false
      const dKey = normalizeTrailerKey(doc.trailerId)
      return dKey === scopeKey
    })

    const scopedDriverExpenses = scopeKey
      ? (Array.isArray(rest.driverExpenses) ? rest.driverExpenses : []).filter(
          (exp) => normalizeTrailerKey(exp?.trailerId) === scopeKey
        )
      : []

    const scopedPodFiles = scopeKey
      ? (Array.isArray(rest.podFiles) ? rest.podFiles : []).filter(
          (pod) => normalizeTrailerKey(pod?.trailerId) === scopeKey
        )
      : []

    const scopedDriverMessages = {}
    if (scopeKey && rest.driverMessages && typeof rest.driverMessages === 'object') {
      for (const [k, v] of Object.entries(rest.driverMessages)) {
        if (normalizeTrailerKey(k) === scopeKey) {
          scopedDriverMessages[k] = v
        }
      }
    }

    const allowedSegIds = new Set(
      (Array.isArray(matchedTrailer?.segments) ? matchedTrailer.segments : [])
        .map((s) => String(s?.id || ''))
        .filter(Boolean)
    )
    const scopedDriverCheckins = {}
    if (scopeKey && rest.driverCheckins && typeof rest.driverCheckins === 'object') {
      for (const [k, v] of Object.entries(rest.driverCheckins)) {
        if (allowedSegIds.has(k)) {
          scopedDriverCheckins[k] = v
        }
      }
    }

    const scopedSwapScenarios = scopeKey
      ? (Array.isArray(rest.swapScenarios) ? rest.swapScenarios : []).filter((sc) => {
          const keys = [
            normalizeTrailerKey(sc?.tractorA?.currentTrailerId),
            normalizeTrailerKey(sc?.tractorB?.currentTrailerId),
            normalizeTrailerKey(String(sc?.tractorA?.tractorId || '').split(' (')[0]),
            normalizeTrailerKey(String(sc?.tractorB?.tractorId || '').split(' (')[0]),
          ].filter(Boolean)
          return keys.includes(scopeKey) || (tractorKey && keys.includes(tractorKey))
        })
      : []

    const scopedPlanningCards = scopeKey
      ? (Array.isArray(rest.planningCards) ? rest.planningCards : [])
          .filter((c) => {
            const cTr = normalizeTrailerKey(c?.trailerId)
            const cTractor = normalizeTrailerKey(c?.tractorPlate)
            return cTr === scopeKey || (tractorKey && (cTractor === tractorKey || cTr === tractorKey))
          })
          .map(stripRevenueFromItem)
      : []

    const scopedActiveLoads = scopeKey
      ? (Array.isArray(rest.activeLoads) ? rest.activeLoads : [])
          .filter((l) => normalizeTrailerKey(l?.trailerId) === scopeKey)
          .map(stripRevenueFromItem)
      : []

    return {
      ...rest,
      trailers: matchedTrailers.map(stripRevenueFromItem),
      unassignedOrders: [],
      invoices: [],
      uitCodes: {},
      proposals: [],
      clients: [],
      offerLinks: [],
      exchangeMatches: [],
      outbox: [],
      auditLog: [],
      financePayments: [],
      clientPortalLinks: [],
      financeEmailLogs: [],
      financeReminderLogs: [],
      financeReminderConfig: null,
      financeSeq: null,
      financeAlerts: null,
      fleetItems: scopedFleetItems,
      driversDocs: scopedDriversDocs,
      fleetTechMap: scopedFleetTech,
      fleetVinsMap: scopedFleetVins,
      tripDocs: scopedTripDocs,
      podFiles: scopedPodFiles,
      driverMessages: scopedDriverMessages,
      driverCheckins: scopedDriverCheckins,
      swapScenarios: scopedSwapScenarios,
      driverPortalSecurity: {
        pinRequired: Boolean(rest.driverPortalSecurity?.pinRequired),
        pinsByTrailer: {},
      },
      planningCards: scopedPlanningCards,
      activeLoads: scopedActiveLoads,
      driverExpenses: scopedDriverExpenses,
      integrationStatus: buildPublicIntegrationStatus(ws),
    }
  }
  const safeBnrRateEur = Number(serverBnrCache?.payload?.rates?.EUR?.rate || 5.0)
  return {
    ...rest,
    driverExpenses: Array.isArray(rest.driverExpenses) ? rest.driverExpenses : [],
    financePayments: Array.isArray(rest.financePayments) ? rest.financePayments : [],
    clientPortalLinks: Array.isArray(rest.clientPortalLinks) ? rest.clientPortalLinks : [],
    financeEmailLogs: Array.isArray(rest.financeEmailLogs) ? rest.financeEmailLogs : [],
    financeReminderLogs: Array.isArray(rest.financeReminderLogs) ? rest.financeReminderLogs : [],
    financeReminderConfig: rest.financeReminderConfig || null,
    financeSeq: rest.financeSeq || null,
    financeAlerts: scanTenantFinanceAlerts(ws, safeBnrRateEur),
    integrationStatus: buildPublicIntegrationStatus(ws),
  }
}

function saveWorkspace(dataDir, ws) {
  ws.updatedAt = new Date().toISOString()
  writeJsonAtomic(workspacePath(dataDir, ws.tenantId), ws)
  void syncWorkspaceToPg(ws)
}

function broadcastTenantUpdate(tenantId, eventPayload) {
  const fullSerialized = `event: tms-update\ndata: ${JSON.stringify(eventPayload)}\n\n`
  const driverSafePayload = {
    type: eventPayload?.type,
    rev: eventPayload?.rev,
    updatedBy: eventPayload?.updatedBy,
  }
  const driverSerialized = `event: tms-update\ndata: ${JSON.stringify(driverSafePayload)}\n\n`
  for (const client of Array.from(sseClients)) {
    if (client.tenantId !== tenantId) continue
    try {
      client.res.write(client.role === 'SOFER' ? driverSerialized : fullSerialized)
    } catch {
      clearInterval(client.keepaliveTimer)
      sseClients.delete(client)
    }
  }
}

function buildPublicOfferSnapshot(dataDir, token) {
  const tenants = loadTenants(dataDir)
  for (const t of tenants) {
    const ws = loadWorkspace(dataDir, t.id)
    const link = (ws.offerLinks || []).find((l) => l.token === token)
    if (link) {
      return { tenant: t, ws, link }
    }
  }
  return null
}

function resolveRemainingCommercialLdm(ws, trailerId) {
  const tr = (ws.trailers || []).find((x) => x.id === trailerId)
  if (!tr) return { trailer: null, remainingLdm: 0, softReserved: 0 }
  const pendingReserved = (ws.proposals || [])
    .filter((p) => p.trailerId === trailerId && p.status === 'Pending review')
    .reduce((acc, p) => acc + Number(p.ldmRequested || 0), 0)
  return {
    trailer: tr,
    remainingLdm: Number(tr.freeLdm || 0),
    softReserved: +pendingReserved.toFixed(1),
  }
}

async function dispatchOutboundNotification({ ws, channel, to, subject, message }) {
  const secrets = ws.integrationSecrets || {}
  const resendKey = secrets.resendApiKey || process.env.RESEND_API_KEY || ''
  const senderEmail = secrets.senderEmail || process.env.SENDER_EMAIL || 'dispecerat@bluetrans.ro'
  const waToken = secrets.whatsappToken || process.env.WHATSAPP_TOKEN || ''
  const waPhoneId = secrets.whatsappPhoneId || process.env.WHATSAPP_PHONE_ID || ''

  const entry = {
    id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    at: new Date().toISOString(),
    channel,
    to: String(to || ''),
    subject: String(subject || ''),
    messagePreview: String(message || '').slice(0, 260),
    deliveryMode: 'outbox_fallback',
    providerStatus: 'Logged locally (deep-link ready)',
  }

  if (channel === 'email' && resendKey && to) {
    try {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: senderEmail,
          to: [to],
          subject,
          text: message,
        }),
      })
      const json = await r.json().catch(() => ({}))
      if (r.ok) {
        entry.deliveryMode = 'resend_live'
        entry.providerStatus = `Trimis live prin Resend (${json.id || 'OK'})`
      } else {
        entry.providerStatus = `Resend eroare HTTP ${r.status} (salvat în Outbox)`
      }
    } catch (err) {
      entry.providerStatus = `Resend offline: ${err instanceof Error ? err.message : 'eroare'}`
    }
  } else if (channel === 'whatsapp' && waToken && waPhoneId && to) {
    try {
      const digitsOnly = String(to).replace(/[^0-9]/g, '')
      const r = await fetch(`https://graph.facebook.com/v19.0/${encodeURIComponent(waPhoneId)}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${waToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: digitsOnly,
          type: 'text',
          text: { body: `${subject ? subject + '\n\n' : ''}${message}` },
        }),
      })
      if (r.ok) {
        entry.deliveryMode = 'whatsapp_cloud_live'
        entry.providerStatus = 'Trimis live prin WhatsApp Cloud API'
      } else {
        entry.providerStatus = `WhatsApp HTTP ${r.status} (disponibil link wa.me)`
      }
    } catch (err) {
      entry.providerStatus = `WhatsApp offline: ${err instanceof Error ? err.message : 'eroare'}`
    }
  }

  ws.outbox = [entry, ...(ws.outbox || [])].slice(0, 100)
  return entry
}

export function handleTmsApiRequest(req, res, rootDir, authDbPath) {
  const rawUrl = req.url || '/'
  const [reqPath, rawQuery = ''] = rawUrl.split('?')

  const isPublicOfferApi = reqPath.startsWith('/api/public/offer')
  const isPublicClientPortalApi = reqPath.startsWith('/api/public/client-portal')
  const isPublicAccountantPortalApi = reqPath.startsWith('/api/public/accountant-portal')
  const isPublicSpvCallback = reqPath === '/api/public/spv/callback'
  const isPublicDriverApi = reqPath.startsWith('/api/public/driver-')
  const isPublicWeatherApi = reqPath === '/api/public/weather-europe'
  const isPublicBnrApi = reqPath === '/api/public/bnr-rates'
  const isTmsApi = reqPath.startsWith('/api/tms/')
  if (
    !isPublicOfferApi &&
    !isPublicClientPortalApi &&
    !isPublicAccountantPortalApi &&
    !isPublicSpvCallback &&
    !isPublicDriverApi &&
    !isPublicWeatherApi &&
    !isPublicBnrApi &&
    !isTmsApi
  ) {
    return false
  }

  const dataDir = resolveTmsDataDir(rootDir)
  activeTmsDataDir = dataDir
  const queryParams = new URLSearchParams(rawQuery)

  if (req.method === 'GET' && isPublicBnrApi) {
    const forceRefresh = queryParams.get('refresh') === '1'
    void fetchBnrRatesCached(dataDir, forceRefresh).then((result) => {
      sendJson(res, 200, result)
    })
    return true
  }

  if (req.method === 'GET' && isPublicSpvCallback) {
    void (async () => {
      const spvError = String(queryParams.get('error') || '').trim()
      const spvErrorDesc = String(queryParams.get('error_description') || '').trim()
      const code = String(queryParams.get('code') || '').trim()
      const stateStr = String(queryParams.get('state') || '').trim()
      const stateSecret = process.env.AUTH_SECRET || process.env.TMS_SESSION_SECRET || authDbPath || dataDir
      const redirectWithParams = (paramsObj) => {
        const qs = new URLSearchParams(paramsObj).toString()
        res.statusCode = 302
        res.setHeader('Location', `/${qs ? `?${qs}` : ''}`)
        res.setHeader('Cache-Control', 'no-store')
        res.end('')
      }
      if (spvError) {
        redirectWithParams({ spv_error: spvErrorDesc || spvError })
        return
      }
      const targetTenant = verifySpvOAuthState(stateStr, stateSecret)
      if (!code || !targetTenant) {
        redirectWithParams({ spv_error: 'State OAuth ANAF invalid sau expirat.' })
        return
      }
      const ws = loadWorkspace(dataDir, targetTenant)
      const s = ws.integrationSecrets || {}
      const clientId = String(s.spvClientId || process.env.SPV_CLIENT_ID || '').trim()
      const clientSecret = String(s.spvClientSecret || process.env.SPV_CLIENT_SECRET || '').trim()
      const hostHdr = String(req.headers.host || '').trim()
      const proto = String(req.headers['x-forwarded-proto'] || '').includes('https') ? 'https' : 'http'
      const defaultCb = /^[a-z0-9.-]+(:\d{1,5})?$/i.test(hostHdr)
        ? `${proto}://${hostHdr}/api/public/spv/callback`
        : `${String(process.env.APP_URL || '').replace(/\/$/, '')}/api/public/spv/callback`
      const redirectUri = String(s.spvRedirectUri || process.env.SPV_CALLBACK_URL || defaultCb).trim()

      if (!clientId || !clientSecret) {
        redirectWithParams({ spv_error: 'Client ID / Client Secret ANAF OAuth lipsesc.' })
        return
      }
      try {
        const tokenResp = await fetch('https://logincert.anaf.ro/anaf-oauth2/v1/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            grant_type: 'authorization_code',
            code,
            redirect_uri: redirectUri,
            client_id: clientId,
            client_secret: clientSecret,
            token_content_type: 'jwt',
          }).toString(),
          signal: AbortSignal.timeout(15000),
        })
        const tokenJson = await tokenResp.json().catch(() => ({}))
        if (!tokenResp.ok || !tokenJson?.access_token) {
          redirectWithParams({
            spv_error: tokenJson?.error_description || tokenJson?.error || `Eroare ANAF token (${tokenResp.status}).`,
          })
          return
        }
        const expiresAtIso = new Date(
          Date.now() + (Number(tokenJson.expires_in) || 7776000) * 1000
        ).toISOString()
        ws.integrationSecrets = {
          ...(ws.integrationSecrets || {}),
          spvAccessToken: String(tokenJson.access_token),
          spvRefreshToken: String(tokenJson.refresh_token || ''),
          spvTokenExpiresAt: expiresAtIso,
        }
        ws.rev = Number(ws.rev || 0) + 1
        saveWorkspace(dataDir, ws)
        await flushPostgresWrites().catch(() => {})
        redirectWithParams({ spv_connected: '1' })
      } catch (err) {
        redirectWithParams({ spv_error: err instanceof Error ? err.message : 'Eroare conectare ANAF OAuth.' })
      }
    })()
    return true
  }

  if (req.method === 'GET' && isPublicWeatherApi) {
    const lats = String(queryParams.get('latitude') || '').trim()
    const lngs = String(queryParams.get('longitude') || '').trim()
    if (!/^[0-9.,-]+$/.test(lats) || !/^[0-9.,-]+$/.test(lngs)) {
      sendJson(res, 400, { ok: false, error: 'Coordonate meteo invalide.' })
      return true
    }
    void fetchEuropeWeatherCached(dataDir, lats, lngs).then((result) => {
      sendJson(res, 200, result)
    })
    return true
  }

  // =========================================================================
  // A. PUBLIC UN-AUTHENTICATED CLIENT OFFER PORTAL (`/api/public/offer*`)
  // =========================================================================
  if (req.method === 'GET' && reqPath === '/api/public/offer') {
    const token = String(queryParams.get('token') || '').trim()
    if (!token) {
      sendJson(res, 400, { ok: false, error: 'Token ofertă lipsă.' })
      return true
    }
    const found = buildPublicOfferSnapshot(dataDir, token)
    if (!found) {
      sendJson(res, 404, {
        ok: false,
        error: 'Linkul de ofertare este invalid sau a expirat.',
      })
      return true
    }
    const { tenant, ws, link } = found
    if (link.expiresAt && Date.parse(link.expiresAt) < Date.now()) {
      sendJson(res, 410, {
        ok: false,
        error: 'Fereastra de ofertare pentru această cursă s-a închis.',
      })
      return true
    }
    const { trailer, remainingLdm, softReserved } = resolveRemainingCommercialLdm(
      ws,
      link.trailerId
    )
    sendJson(res, 200, {
      ok: true,
      offer: {
        token: link.token,
        companyName: tenant.name,
        trailerId: link.trailerId,
        routeSummary: trailer?.routeSummary || link.routeSummary || [],
        corridorCode: trailer?.corridorCode || '',
        loadingWindow: link.loadingWindow || '',
        latestDelivery: link.latestDelivery || '',
        tempC: trailer?.zone2Temp ?? link.tempC ?? 4,
        zone1Temp: trailer?.zone1Temp ?? -18,
        availableLdm: remainingLdm,
        softReservedLdm: softReserved,
        expiresAt: link.expiresAt,
      },
    })
    return true
  }

  if (req.method === 'POST' && reqPath === '/api/public/offer/submit') {
    void (async () => {
      try {
        const body = await readJsonBody(req, 512 * 1024)
        const token = String(body.token || '').trim()
        const found = buildPublicOfferSnapshot(dataDir, token)
        if (!found) {
          sendJson(res, 404, { ok: false, error: 'Link ofertă invalid sau expirat.' })
          return
        }
        const { ws, link } = found
        if (link.expiresAt && Date.parse(link.expiresAt) < Date.now()) {
          sendJson(res, 410, { ok: false, error: 'Linkul de ofertare a expirat.' })
          return
        }

        const clientName = String(body.clientName || '').trim()
        const clientContact = String(body.clientContact || 'client@portal.eu').trim()
        const routeFrom = String(body.routeFrom || '').trim()
        const routeTo = String(body.routeTo || '').trim()
        const ldmReq = Math.max(0.4, Math.min(13.6, Number(body.ldmRequested) || 0))
        const weightTons = Math.max(0.1, Math.min(22, Number(body.weightTons) || +(ldmReq * 1.3).toFixed(1)))
        const tempReq = Number.isFinite(Number(body.tempRequired)) ? Number(body.tempRequired) : 4
        const offeredPrice = Math.max(50, Number(body.offeredPriceEur) || 0)

        if (!clientName || !routeFrom || !routeTo || ldmReq < 0.4 || offeredPrice <= 0) {
          sendJson(res, 400, {
            ok: false,
            error: 'Completează compania, ruta (încărcare → descărcare), LDM și prețul oferit.',
          })
          return
        }

        const { trailer, remainingLdm } = resolveRemainingCommercialLdm(ws, link.trailerId)
        const detourKm = computeServerDetourKm(trailer, routeFrom, routeTo)
        const incCost = computeServerIncrementalCost(ldmReq, detourKm, routeFrom, routeTo)
        const contrib = offeredPrice - incCost
        const exceedsNow = ldmReq > remainingLdm + 1e-9

        const newProposal = {
          id: `prop-pub-${Date.now().toString().slice(-6)}`,
          trailerId: link.trailerId,
          segmentLabel: `${routeFrom} → ${routeTo} (Portal Public · ${remainingLdm.toFixed(1)} LDM liberi)`,
          clientName,
          clientContact,
          routeFrom,
          routeTo,
          ldmRequested: +ldmReq.toFixed(1),
          availableLdmOnSegment: +remainingLdm.toFixed(1),
          weightTons: +weightTons.toFixed(1),
          tempRequired: tempReq,
          offeredPriceEur: offeredPrice,
          incrementalCostEur: incCost,
          estimatedContributionEur: contrib,
          detourKm,
          loadingWindow: link.loadingWindow || 'Conform planificării',
          latestDelivery: link.latestDelivery || 'Conform planificării',
          status: 'Pending review',
          submittedAt: `Astăzi ${new Intl.DateTimeFormat('ro-RO', {
            timeZone: 'Europe/Bucharest',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
          }).format(new Date())} (Link Client Live)`,
          hasConflictWarning: exceedsNow,
          conflictDetails: exceedsNow
            ? `Capacitate cerută (${ldmReq.toFixed(1)} LDM) depășește spațiul curent (${remainingLdm.toFixed(1)} LDM). Poți trimite contraofertă.`
            : undefined,
        }

        ws.proposals = [newProposal, ...(ws.proposals || [])]
        ws.auditLog = [
          {
            id: `a-${Date.now()}`,
            at: new Date().toISOString(),
            who: `Client Extern (${clientName})`,
            action: `Propunere live pe /ofertare/${token.slice(0, 6)}: ${routeFrom} → ${routeTo}, ${ldmReq.toFixed(1)} LDM, ${offeredPrice} € (contrib +${contrib} €)`,
          },
          ...(ws.auditLog || []),
        ].slice(0, 200)
        ws.rev = Number(ws.rev || 0) + 1
        ws.updatedBy = `Portal Client (${clientName})`
        saveWorkspace(dataDir, ws)

        broadcastTenantUpdate(ws.tenantId, {
          type: 'proposal-submitted',
          rev: ws.rev,
          updatedBy: ws.updatedBy,
          proposal: newProposal,
        })

        sendJson(res, 201, {
          ok: true,
          proposalId: newProposal.id,
          detourKm,
          estimatedContributionEur: contrib,
        })
      } catch (err) {
        sendJson(res, err?.statusCode || 500, {
          ok: false,
          error: err instanceof Error ? err.message : 'Eroare la înregistrarea propunerii.',
        })
      }
    })()
    return true
  }

  // =========================================================================
  // A1. PUBLIC SELF-SERVICE CLIENT FINANCIAL PORTAL (`/api/public/client-portal*`)
  // =========================================================================
  if (isPublicClientPortalApi) {
    const clientIp = getClientIp(req)
    const token = String(queryParams.get('token') || '').trim()
    const portalRateKey = `${clientIp}::__client_portal__`
    const curPortalLimit = driverPinRateMap.get(portalRateKey)
    if (curPortalLimit && Date.now() < curPortalLimit.resetAt && curPortalLimit.count >= 20) {
      sendJson(res, 429, {
        ok: false,
        error: 'Prea multe încercări de accesare portal client. Încearcă din nou în câteva minute.',
      })
      return true
    }

    const findPortalTarget = (tok) => {
      if (!/^[a-f0-9]{32,96}$/i.test(tok)) return null
      const tenants = loadTenants(dataDir)
      for (const t of tenants) {
        const ws = loadWorkspace(dataDir, t.id)
        const link = (ws.clientPortalLinks || []).find((l) => l && l.token === tok)
        if (link) return { tenant: t, ws, link }
      }
      return null
    }

    if (req.method === 'GET' && reqPath === '/api/public/client-portal') {
      void (async () => {
        try {
          const found = findPortalTarget(token)
          if (!found) {
            recordDriverPinFailure(clientIp, '__client_portal__')
            sendJson(res, 404, {
              ok: false,
              error: 'Linkul către portalul de facturi este invalid sau a expirat.',
            })
            return
          }
          const { ws, link } = found
          if (link.isEnabled === false) {
            sendJson(res, 403, {
              ok: false,
              error: 'Accesul acestui portal client a fost dezactivat de furnizor.',
            })
            return
          }
          const bnr = await fetchBnrRatesCached(dataDir, false).catch(() => null)
          const bnrRateEur = Number(bnr?.rates?.EUR?.rate || 5.0)
          link.accessCount = Number(link.accessCount || 0) + 1
          link.lastAccessedAt = new Date().toISOString()
          saveWorkspace(dataDir, ws)

          const portal = await buildPublicClientPortalPayload(ws, link, bnrRateEur)
          sendJson(res, 200, { ok: true, portal })
        } catch (err) {
          sendJson(res, 500, {
            ok: false,
            error: err instanceof Error ? err.message : 'Eroare încărcare portal client.',
          })
        }
      })()
      return true
    }

    if (req.method === 'GET' && reqPath === '/api/public/client-portal/xml') {
      void (async () => {
        try {
          const invoiceNo = String(queryParams.get('invoiceNo') || '').trim()
          const found = findPortalTarget(token)
          if (!found || found.link.isEnabled === false || found.link.allowXmlDownload === false) {
            sendJson(res, 403, {
              ok: false,
              error: 'Descărcarea fișierului XML e-Factura nu este permisă pe acest link.',
            })
            return
          }
          const { ws, link } = found
          const portal = await buildPublicClientPortalPayload(ws, link, 5.0)
          const invMatch = portal.invoices.find((i) => i.invoiceNo === invoiceNo)
          if (!invMatch) {
            sendJson(res, 404, { ok: false, error: 'Factura solicitată nu a fost găsită pentru acest client.' })
            return
          }
          const fullInv = computeInvoiceLedgerView(
            (ws.invoices || []).find((x) => x.invoiceNo === invoiceNo) || invMatch,
            0,
            ws,
            5.0
          )
          const xmlStr = buildServerRoEFacturaXml(fullInv, ws)
          const safeFile = `eFactura_${sanitizeSafeFileName(invoiceNo) || 'fact'}.xml`
          res.statusCode = 200
          res.setHeader('Content-Type', 'application/xml; charset=utf-8')
          res.setHeader('Content-Disposition', `attachment; filename="${safeFile}"`)
          res.setHeader('X-Content-Type-Options', 'nosniff')
          res.setHeader('Cache-Control', 'no-store')
          res.end(xmlStr)
        } catch (err) {
          sendJson(res, 500, {
            ok: false,
            error: err instanceof Error ? err.message : 'Eroare generare XML e-Factura.',
          })
        }
      })()
      return true
    }

    sendJson(res, 404, { ok: false, error: 'Rută portal client inexistentă.' })
    return true
  }

  // =========================================================================
  // A1B. PUBLIC READ-ONLY ACCOUNTANT PORTAL (`/portal-contabil/:token`)
  // =========================================================================
  if (isPublicAccountantPortalApi) {
    const clientIp = getClientIp(req)
    const token = String(queryParams.get('token') || '').trim()
    const acctRateKey = `${clientIp}::__acct_portal__`
    const curAcctLimit = driverPinRateMap.get(acctRateKey)
    if (curAcctLimit && Date.now() < curAcctLimit.resetAt && curAcctLimit.count >= 25) {
      sendJson(res, 429, { ok: false, error: 'Prea multe cereri. Încearcă mai târziu.' })
      return true
    }

    const findAcctTarget = (tok) => {
      if (!/^[a-f0-9]{32,96}$/i.test(tok)) return null
      const tenants = loadTenants(dataDir)
      for (const t of tenants) {
        const ws = loadWorkspace(dataDir, t.id)
        ensureExtendedFinanceWorkspace(ws)
        const link = (ws.accountantPortalLinks || []).find((l) => l && l.token === tok)
        if (link) return { tenant: t, ws, link }
      }
      return null
    }

    if (req.method === 'GET' && reqPath === '/api/public/accountant-portal') {
      void (async () => {
        try {
          const found = findAcctTarget(token)
          if (!found) {
            recordDriverPinFailure(clientIp, '__acct_portal__')
            sendJson(res, 404, { ok: false, error: 'Link portal contabil invalid sau expirat.' })
            return
          }
          const { tenant, ws, link } = found
          if (link.isEnabled === false) {
            sendJson(res, 403, { ok: false, error: 'Accesul portalului contabil a fost dezactivat.' })
            return
          }
          const bnr = await fetchBnrRatesCached(dataDir, false).catch(() => null)
          const bnrRateEur = Number(bnr?.rates?.EUR?.rate || 5.0)
          link.accessCount = Number(link.accessCount || 0) + 1
          link.lastAccessedAt = new Date().toISOString()
          saveWorkspace(dataDir, ws)

          const snap = buildReceivablesSnapshot(ws, bnrRateEur)
          const bankInfo = buildBankReconciliationAndBalances(ws, bnrRateEur)
          const monthEnd = buildMonthEndClosingChecklist(ws, snap.enrichedInvoices || [], bnrRateEur)
          const radar = buildVatAndCashFlowRadar(ws, snap.enrichedInvoices || [], bnrRateEur)

          sendJson(res, 200, {
            ok: true,
            portal: {
              tenantName: tenant.name || 'BLUE TRANS SPEDITION SRL',
              supplier: {
                companyName: ws.legalProfile?.companyName || 'BLUE TRANS SPEDITION SRL',
                companyCif: ws.legalProfile?.companyCif || 'RO31894510',
                companyRegCom: ws.legalProfile?.regCom || 'J05/1142/2018',
                companyAddress: ws.legalProfile?.address || 'Oradea, Jud. Bihor',
              },
              label: link.label || 'Contabilitate',
              bnrRateEur,
              emittedInvoices: (snap.enrichedInvoices || []).map((inv) => ({
                invoiceNo: inv.invoiceNo,
                docType: inv.docType,
                client: inv.client,
                clientVat: inv.clientVat,
                issueDate: inv.issueDate,
                dueDate: inv.dueDate,
                currency: inv.currency,
                netAmount: inv.revenueEur,
                vatPct: inv.vatPct,
                vatAmount: inv.vatAmount,
                grossTotal: inv.grossTotal,
                grossTotalRon: inv.grossTotalRon,
                paymentState: inv.paymentState,
                spvStatus: inv.spvStatus,
                spvIndex: inv.spvIndex,
              })),
              externalInvoices: (ws.externalInvoices || []).map((e) => ({
                id: e.id,
                invoiceNumber: e.invoiceNumber,
                supplierName: e.supplierName,
                supplierCUI: e.supplierCUI,
                issueDate: e.issueDate,
                dueDate: e.dueDate,
                currency: e.currency,
                netAmount: e.netAmount,
                vatAmount: e.vatAmount,
                total: e.total,
                isPaid: Boolean(e.isPaid),
                source: e.source,
                category: e.category,
              })),
              bankStatements: ws.bankStatements || [],
              bankBalancesStrip: bankInfo.balancesStrip,
              vatRadar: radar.vatRadar,
              monthEndClosing: monthEnd,
            },
          })
        } catch (err) {
          sendJson(res, 500, { ok: false, error: err instanceof Error ? err.message : 'Eroare portal contabil.' })
        }
      })()
      return true
    }

    if (req.method === 'GET' && reqPath === '/api/public/accountant-portal/saga-xml') {
      void (async () => {
        try {
          const monthKey = String(queryParams.get('month') || '').trim()
          const found = findAcctTarget(token)
          if (!found || found.link.isEnabled === false) {
            sendJson(res, 403, { ok: false, error: 'Acces neautorizat.' })
            return
          }
          const { ws } = found
          const bnr = await fetchBnrRatesCached(dataDir, false).catch(() => null)
          const bnrRateEur = Number(bnr?.rates?.EUR?.rate || 5.0)
          const snap = buildReceivablesSnapshot(ws, bnrRateEur)
          const xml = buildSagaAccountingXml(ws, snap.enrichedInvoices || [], bnrRateEur, monthKey)
          res.writeHead(200, {
            'Content-Type': 'application/xml; charset=utf-8',
            'Content-Disposition': `attachment; filename="SAGA_${monthKey || 'TOATE'}.xml"`,
            'X-Content-Type-Options': 'nosniff',
          })
          res.end(xml)
        } catch (err) {
          sendJson(res, 500, { ok: false, error: err instanceof Error ? err.message : 'Eroare export SAGA.' })
        }
      })()
      return true
    }

    sendJson(res, 404, { ok: false, error: 'Rută portal contabil invalidă.' })
    return true
  }

  // =========================================================================
  // A2. PUBLIC DRIVER PORTAL PIN CHECK (`/api/public/driver-portal-status`, `/api/public/driver-verify-pin`)
  // =========================================================================
  if (req.method === 'GET' && reqPath === '/api/public/driver-portal-status') {
    const tenantId = sanitizeSafeSlug(queryParams.get('tenantId') || 'blue-trans')
    const plate = String(queryParams.get('plate') || '').trim()
    const ws = loadWorkspace(dataDir, tenantId)
    const pinRequired = Boolean(ws.driverPortalSecurity?.pinRequired)
    const payload = {
      ok: true,
      pinRequired,
      plate,
    }
    if (!pinRequired) {
      payload.driverToken = issueDriverPortalToken(authDbPath, {
        tenantId,
        plate,
        pinVerified: false,
      })
    }
    sendJson(res, 200, payload)
    return true
  }

  if (req.method === 'POST' && reqPath === '/api/public/driver-verify-pin') {
    void (async () => {
      try {
        const body = await readJsonBody(req)
        const tenantId = sanitizeSafeSlug(body.tenantId || 'blue-trans')
        const plate = String(body.plate || '').trim()
        const pin = String(body.pin || '').trim()
        const ws = loadWorkspace(dataDir, tenantId)
        const sec = ws.driverPortalSecurity || { pinRequired: false, pinsByTrailer: {} }
        if (!sec.pinRequired) {
          const driverToken = issueDriverPortalToken(authDbPath, {
            tenantId,
            plate,
            pinVerified: false,
          })
          sendJson(res, 200, { ok: true, unlocked: true, plate, driverToken })
          return
        }
        const clientIp = getClientIp(req)
        const plateKey = normalizeTrailerKey(plate)
        if (isDriverPinRateLimited(clientIp, plateKey)) {
          sendJson(res, 429, {
            ok: false,
            error: 'Prea multe încercări eșuate. Așteaptă 5 minute și încearcă din nou.',
          })
          return
        }
        const pinsMap = sec.pinsByTrailer || {}
        const uniformPinError = 'Cod PIN incorect. Solicită codul de cabină de la Dispecerat.'
        const safePinMatches = (a, b) => {
          if (!a || !b) return false
          const ha = crypto.createHash('sha256').update(String(a)).digest()
          const hb = crypto.createHash('sha256').update(String(b)).digest()
          return crypto.timingSafeEqual(ha, hb)
        }
        if (!pin) {
          recordDriverPinFailure(clientIp, plateKey)
          sendJson(res, 401, { ok: false, error: uniformPinError })
          return
        }
        if (plateKey) {
          const entry = Object.entries(pinsMap).find(
            ([k]) => normalizeTrailerKey(k) === plateKey
          )
          const expectedPin = entry ? String(entry[1] || '').trim() : ''
          if (!expectedPin || !safePinMatches(pin, expectedPin)) {
            recordDriverPinFailure(clientIp, plateKey)
            sendJson(res, 401, { ok: false, error: uniformPinError })
            return
          }
          clearDriverPinFailures(clientIp, plateKey)
          const resolvedPlate = entry ? entry[0] : plate
          const driverToken = issueDriverPortalToken(authDbPath, {
            tenantId,
            plate: resolvedPlate,
            pinVerified: true,
          })
          sendJson(res, 200, { ok: true, unlocked: true, plate: resolvedPlate, driverToken })
          return
        }
        const matched = Object.entries(pinsMap).find(([, v]) =>
          safePinMatches(pin, String(v || '').trim())
        )
        if (!matched) {
          recordDriverPinFailure(clientIp, plateKey)
          sendJson(res, 401, { ok: false, error: uniformPinError })
          return
        }
        clearDriverPinFailures(clientIp, plateKey)
        const resolvedPlate = matched[0]
        const driverToken = issueDriverPortalToken(authDbPath, {
          tenantId,
          plate: resolvedPlate,
          pinVerified: true,
        })
        sendJson(res, 200, { ok: true, unlocked: true, plate: resolvedPlate, driverToken })
      } catch (err) {
        sendJson(res, err?.statusCode || 500, {
          ok: false,
          error: err instanceof Error ? err.message : 'Eroare verificare PIN.',
        })
      }
    })()
    return true
  }

  // =========================================================================
  // B. PROTECTED DRIVER POD, EXPENSE & DISPATCH TRIP DOC DOWNLOAD
  // =========================================================================
  if (
    (req.method === 'GET' || req.method === 'HEAD') &&
    reqPath.startsWith('/api/tms/driver/pod/')
  ) {
    return serveDriverUploadedFile({
      req,
      res,
      reqPath,
      prefix: '/api/tms/driver/pod/',
      subDir: 'pod-uploads',
      queryParams,
      dataDir,
      authDbPath,
      authErrorMsg: 'Autentificare necesară pentru vizualizare POD/CMR.',
      invalidMsg: 'Nume fișier POD invalid.',
      notFoundMsg: 'Fișierul CMR/POD nu există.',
    })
  }

  if (
    (req.method === 'GET' || req.method === 'HEAD') &&
    reqPath.startsWith('/api/tms/driver/expense-file/')
  ) {
    return serveDriverUploadedFile({
      req,
      res,
      reqPath,
      prefix: '/api/tms/driver/expense-file/',
      subDir: 'expense-uploads',
      queryParams,
      dataDir,
      authDbPath,
      authErrorMsg: 'Autentificare necesară pentru vizualizare bon/document.',
      invalidMsg: 'Nume fișier cheltuială invalid.',
      notFoundMsg: 'Fișierul atașat nu există.',
    })
  }

  if (
    (req.method === 'GET' || req.method === 'HEAD') &&
    reqPath.startsWith('/api/tms/trip-doc/')
  ) {
    return serveDriverUploadedFile({
      req,
      res,
      reqPath,
      prefix: '/api/tms/trip-doc/',
      subDir: 'trip-docs',
      queryParams,
      dataDir,
      authDbPath,
      authErrorMsg: 'Autentificare necesară pentru descărcarea documentului de cursă.',
      invalidMsg: 'Nume document cursă invalid.',
      notFoundMsg: 'Documentul de cursă nu există.',
    })
  }

  // =========================================================================
  // C. AUTHENTICATED REAL-TIME SSE STREAM (`/api/tms/events`)
  // =========================================================================
  if (req.method === 'GET' && reqPath === '/api/tms/events') {
    const sseToken = String(queryParams.get('token') || '').trim()
    const session = authenticateApiRequest(req, authDbPath, sseToken)
    if (!session) {
      sendJson(res, 401, { ok: false, error: 'Autentificare necesară pentru flux live.' })
      return true
    }
    const tenantId = sanitizeSafeSlug(queryParams.get('tenantId') || 'blue-trans')
    const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
    if (!tenantAccess) return true

    res.statusCode = 200
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
    res.setHeader('Cache-Control', 'no-cache, no-transform')
    res.setHeader('Connection', 'keep-alive')
    res.setHeader('X-Accel-Buffering', 'no')
    res.flushHeaders?.()

    const ws = loadWorkspace(dataDir, tenantId)
    res.write(
      `event: connected\ndata: ${JSON.stringify({
        tenantId,
        rev: ws.rev || 0,
        user: session.user.name,
      })}\n\n`
    )

    const keepaliveTimer = setInterval(() => {
      try {
        res.write(': keepalive\n\n')
      } catch {
        clearInterval(keepaliveTimer)
        sseClients.delete(entry)
      }
    }, 25000)
    keepaliveTimer.unref?.()

    const entry = {
      res,
      tenantId,
      userId: session.user.id,
      role: session.user.role,
      driverTrailerId: session.user.driverTrailerId || '',
      keepaliveTimer,
    }
    sseClients.add(entry)

    req.on('close', () => {
      clearInterval(keepaliveTimer)
      sseClients.delete(entry)
    })
    return true
  }

  // =========================================================================
  // D. ALL OTHER `/api/tms/*` ROUTES REQUIRE BEARER SESSION
  // =========================================================================
  const session = authenticateApiRequest(req, authDbPath)
  if (!session) {
    sendJson(res, 401, { ok: false, error: 'Sesiune expirată sau neautentificată.' })
    return true
  }

  const requestedTenantId = sanitizeSafeSlug(
    queryParams.get('tenantId') || String(req.headers['x-tenant-id'] || 'blue-trans')
  )

  // 1. Multi-Tenant SaaS Endpoints
  if (req.method === 'GET' && reqPath === '/api/tms/tenants') {
    const tenants = loadTenants(dataDir)
    if (isGlobalTenantAdmin(session)) {
      sendJson(res, 200, { ok: true, tenants })
    } else {
      const userTenantId = sanitizeSafeSlug(session.user.tenantId || 'blue-trans')
      const scoped = tenants.filter((t) => t.id === userTenantId)
      sendJson(res, 200, { ok: true, tenants: scoped })
    }
    return true
  }

  if (req.method === 'POST' && reqPath === '/api/tms/tenants') {
    if (!isGlobalTenantAdmin(session)) {
      sendJson(res, 403, { ok: false, error: 'Doar administratorul global SaaS poate crea companii.' })
      return true
    }
    void (async () => {
      try {
        const body = await readJsonBody(req)
        const name = String(body.name || '').trim().slice(0, 120)
        const vatCode = String(body.vatCode || '').trim().toUpperCase().slice(0, 40)
        const city = String(body.city || 'Oradea, RO').trim().slice(0, 80)
        const plan = String(body.plan || 'Pro Fleet').trim().slice(0, 50)
        const slogan = String(body.slogan || 'Transport & Logistică Frigo').trim().slice(0, 90)
        const primaryColor = normalizeTenantHex(body.primaryColor)
        const seedMode = body.seedMode === 'demo' ? 'demo' : 'clean'
        const maxTrucks = Math.max(5, Math.min(500, Number(body.maxTrucks) || 25))
        if (!name || !vatCode) {
          sendJson(res, 400, { ok: false, error: 'Numele companiei și CUI/VAT sunt obligatorii.' })
          return
        }
        const id = sanitizeSafeSlug(body.id || name)
        const tenants = loadTenants(dataDir)
        if (tenants.some((t) => t.id === id)) {
          sendJson(res, 409, { ok: false, error: `Organizația "${id}" există deja.` })
          return
        }
        const newTenant = {
          id,
          name,
          vatCode,
          city,
          plan,
          maxTrucks,
          primaryColor,
          slogan,
          seedMode,
          createdAt: new Date().toISOString(),
        }
        const nextTenants = [...tenants, newTenant]
        saveTenants(dataDir, nextTenants)
        const ws = loadWorkspace(dataDir, id)
        ws.integrationSecrets.anafCompanyCif = vatCode
        ws.integrationSecrets.anafCompanyName = name
        ws.integrationSecrets.anafCompanyAddress = city
        if (seedMode === 'clean') {
          ws.initialized = true
          ws.productionMode = true
          ws.rev = 1
          ws.updatedBy = session.user.name
          ws.masterSeeds = {
            fleet: true,
            tech: true,
            vins: true,
            drivers: true,
            clients: true,
            invoices: true,
          }
          ws.auditLog = [
            {
              id: `a-${Date.now()}`,
              at: new Date().toISOString(),
              who: session.user.name,
              action: `Companie nouă "${name}" creată în Mod Producție Curat`,
            },
          ]
        }
        saveWorkspace(dataDir, ws)
        sendJson(res, 201, { ok: true, tenant: newTenant, tenants: nextTenants })
      } catch (err) {
        sendJson(res, err?.statusCode || 500, {
          ok: false,
          error: err instanceof Error ? err.message : 'Eroare tenant.',
        })
      }
    })()
    return true
  }

  if (req.method === 'PATCH' && reqPath.startsWith('/api/tms/tenants/')) {
    if (!isGlobalTenantAdmin(session)) {
      sendJson(res, 403, { ok: false, error: 'Doar administratorul global SaaS poate modifica companiile.' })
      return true
    }
    const targetSlug = sanitizeSafeSlug(reqPath.slice('/api/tms/tenants/'.length))
    void (async () => {
      try {
        const body = await readJsonBody(req)
        const tenants = loadTenants(dataDir)
        const idx = tenants.findIndex((t) => t.id === targetSlug)
        if (idx === -1) {
          sendJson(res, 404, { ok: false, error: 'Compania nu a fost găsită.' })
          return
        }
        const cur = tenants[idx]
        const nextTenant = {
          ...cur,
          name: body.name !== undefined && String(body.name).trim() ? String(body.name).trim().slice(0, 120) : cur.name,
          vatCode: body.vatCode !== undefined && String(body.vatCode).trim() ? String(body.vatCode).trim().toUpperCase().slice(0, 40) : cur.vatCode,
          city: body.city !== undefined && String(body.city).trim() ? String(body.city).trim().slice(0, 80) : cur.city,
          plan: body.plan !== undefined && String(body.plan).trim() ? String(body.plan).trim().slice(0, 50) : cur.plan,
          slogan: body.slogan !== undefined ? String(body.slogan).trim().slice(0, 90) : cur.slogan,
          primaryColor: body.primaryColor !== undefined ? normalizeTenantHex(body.primaryColor) : cur.primaryColor,
          maxTrucks: body.maxTrucks !== undefined ? Math.max(5, Math.min(500, Number(body.maxTrucks) || cur.maxTrucks)) : cur.maxTrucks,
        }
        const nextTenants = [...tenants]
        nextTenants[idx] = nextTenant
        saveTenants(dataDir, nextTenants)

        const ws = loadWorkspace(dataDir, nextTenant.id)
        ws.integrationSecrets.anafCompanyName = nextTenant.name
        ws.integrationSecrets.anafCompanyCif = nextTenant.vatCode
        saveWorkspace(dataDir, ws)

        sendJson(res, 200, { ok: true, tenant: nextTenant, tenants: nextTenants })
      } catch (err) {
        sendJson(res, err?.statusCode || 500, {
          ok: false,
          error: err instanceof Error ? err.message : 'Eroare actualizare tenant.',
        })
      }
    })()
    return true
  }

  if (req.method === 'DELETE' && reqPath.startsWith('/api/tms/tenants/')) {
    if (!isGlobalTenantAdmin(session)) {
      sendJson(res, 403, { ok: false, error: 'Doar administratorul global SaaS poate șterge companii.' })
      return true
    }
    const targetSlug = sanitizeSafeSlug(reqPath.slice('/api/tms/tenants/'.length))
    if (!targetSlug || targetSlug === 'blue-trans') {
      sendJson(res, 400, { ok: false, error: 'Organizația principală nu poate fi ștearsă.' })
      return true
    }
    const tenants = loadTenants(dataDir)
    if (!tenants.some((t) => t.id === targetSlug)) {
      sendJson(res, 404, { ok: false, error: 'Compania nu a fost găsită.' })
      return true
    }
    const nextTenants = tenants.filter((t) => t.id !== targetSlug)
    saveTenants(dataDir, nextTenants)
    const wsFile = workspacePath(dataDir, targetSlug)
    try {
      if (fs.existsSync(wsFile)) fs.unlinkSync(wsFile)
    } catch {
      // ignore cleanup error
    }
    void deleteTenantInPg(targetSlug)
    sendJson(res, 200, { ok: true, deletedId: targetSlug, tenants: nextTenants })
    return true
  }

  // 2. Get Current Workspace State
  if (req.method === 'GET' && reqPath === '/api/tms/state') {
    const tenantAccess = validateTenantAccess(dataDir, requestedTenantId, session, res)
    if (!tenantAccess) return true
    const { tenant: activeTenant, tenants } = tenantAccess
    const ws = loadWorkspace(dataDir, activeTenant.id)
    sendJson(res, 200, {
      ok: true,
      tenant: activeTenant,
      tenants,
      workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
    })
    return true
  }

  // 3. Idempotent Initial Bootstrap + State Patch Persist
  if (req.method === 'POST' && (reqPath === '/api/tms/bootstrap' || reqPath === '/api/tms/state')) {
    if (session.user.role === 'SOFER') {
      sendJson(res, 403, { ok: false, error: 'Șoferii folosesc endpoint-urile dedicate Portal Șofer.' })
      return true
    }
    void (async () => {
      try {
        const body = await readJsonBody(req, 6 * 1024 * 1024)
        const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
        const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
        if (!tenantAccess) return
        const ws = loadWorkspace(dataDir, tenantId)

        if (reqPath === '/api/tms/bootstrap' && ws.initialized) {
          sendJson(res, 200, {
            ok: true,
            alreadyInitialized: true,
            workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
          })
          return
        }

        const expectedRev = Number(body.expectedRev)
        if (
          reqPath === '/api/tms/state' &&
          Number.isFinite(expectedRev) &&
          expectedRev >= 0 &&
          ws.initialized &&
          ws.rev > expectedRev &&
          !body.force
        ) {
          // Soft optimistic conflict notice: return server state so client merges cleanly
          sendJson(res, 409, {
            ok: false,
            conflict: true,
            error: `Planul a fost actualizat între timp de ${ws.updatedBy || 'un coleg'}. Se sincronizează...`,
            workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
          })
          return
        }

        const patch = body.patch && typeof body.patch === 'object' ? body.patch : body
        if (reqPath === '/api/tms/state' && session.user.role === 'FINANCIAR') {
          for (const k of ['clients', 'invoices']) {
            if (Array.isArray(patch[k])) {
              ws[k] = patch[k]
            }
          }
          if (patch.uitCodes && typeof patch.uitCodes === 'object' && !Array.isArray(patch.uitCodes)) {
            ws.uitCodes = patch.uitCodes
          }
        } else {
          const allowedKeys = [
            'trailers',
            'unassignedOrders',
            'planningCards',
            'activeLoads',
            'proposals',
            'swapScenarios',
            'clients',
            'invoices',
            'fleetItems',
            'deletedFleetPlates',
            'driversDocs',
          ]
          if (reqPath === '/api/tms/bootstrap' || session.user.role === 'ADMIN') {
            allowedKeys.push('auditLog')
          }
          for (const k of allowedKeys) {
            if (Array.isArray(patch[k])) {
              ws[k] = patch[k]
            }
          }
          const allowedObjectMaps = [
            'driverMessages',
            'driverCheckins',
            'uitCodes',
            'fleetTechMap',
            'fleetVinsMap',
          ]
          for (const mapKey of allowedObjectMaps) {
            if (patch[mapKey] && typeof patch[mapKey] === 'object' && !Array.isArray(patch[mapKey])) {
              ws[mapKey] = patch[mapKey]
            }
          }
          if (patch.masterSeeds && typeof patch.masterSeeds === 'object' && !Array.isArray(patch.masterSeeds)) {
            ws.masterSeeds = {
              ...(ws.masterSeeds || {}),
              ...patch.masterSeeds,
            }
          }
        }

        ws.initialized = true
        ws.rev = Number(ws.rev || 0) + 1
        ws.updatedBy = session.user.name
        saveWorkspace(dataDir, ws)
        await flushPostgresWrites()

        broadcastTenantUpdate(tenantId, {
          type: 'state-sync',
          rev: ws.rev,
          updatedBy: ws.updatedBy,
          reason: String(body.reason || 'actualizare planificare'),
        })

        sendJson(res, 200, {
          ok: true,
          workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
        })
      } catch (err) {
        sendJson(res, err?.statusCode || 500, {
          ok: false,
          error: err instanceof Error ? err.message : 'Eroare la salvarea stării TMS.',
        })
      }
    })()
    return true
  }

  // 3B. Clean Production Mode Reset (ADMIN only)
  if (req.method === 'POST' && reqPath === '/api/tms/workspace/reset-production') {
    if (session.user.role !== 'ADMIN') {
      sendJson(res, 403, { ok: false, error: 'Doar administratorul poate inițializa modul producție.' })
      return true
    }
    void (async () => {
      try {
        const body = await readJsonBody(req)
        const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
        const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
        if (!tenantAccess) return
        const keepClients = body.keepClients !== false
        const ws = loadWorkspace(dataDir, tenantId)

        for (const pod of ws.podFiles || []) {
          if (pod?.fileName) safeUnlinkTenantFile(dataDir, 'pod-uploads', tenantId, pod.fileName)
        }
        for (const exp of ws.driverExpenses || []) {
          if (exp?.fileName) safeUnlinkTenantFile(dataDir, 'expense-uploads', tenantId, exp.fileName)
        }
        for (const doc of ws.tripDocs || []) {
          if (doc?.fileName) safeUnlinkTenantFile(dataDir, 'trip-docs', tenantId, doc.fileName)
        }
        sweepTenantUploadDir(dataDir, 'pod-uploads', tenantId)
        sweepTenantUploadDir(dataDir, 'expense-uploads', tenantId)
        sweepTenantUploadDir(dataDir, 'trip-docs', tenantId)

        if (!keepClients) {
          ws.clients = []
        }
        ws.unassignedOrders = []
        ws.planningCards = []
        ws.activeLoads = []
        ws.proposals = []
        ws.swapScenarios = []
        ws.invoices = []
        ws.uitCodes = {}
        ws.exchangeMatches = []
        ws.outbox = []
        ws.financePayments = []
        ws.financeEmailLogs = []
        ws.financeReminderLogs = []
        if (!keepClients) {
          ws.clientPortalLinks = []
        }
        ws.driverMessages = {}
        ws.driverCheckins = {}
        ws.driverExpenses = []
        ws.podFiles = []
        ws.tripDocs = []
        ws.offerLinks = []
        ws.trailers = (Array.isArray(ws.trailers) ? ws.trailers : []).map((tr) => {
          const totalLdm = Number(tr?.totalLdm) || 13.6
          return {
            ...tr,
            occupiedLdm: 0,
            freeLdm: totalLdm,
            softReservedLdm: 0,
            currentWeightTons: 0,
            segments: [],
            status: 'Disponibilă în bază',
          }
        })

        ws.productionMode = true
        ws.initialized = true
        ws.rev = Number(ws.rev || 0) + 1
        ws.updatedBy = session.user.name
        ws.auditLog = [
          {
            id: `a-${Date.now()}`,
            at: new Date().toISOString(),
            who: session.user.name,
            action: `Workspace inițializat în Mod Producție Curat (${keepClients ? 'cu păstrarea clienților' : 'fără clienți'})`,
          },
          ...(ws.auditLog || []),
        ].slice(0, 200)
        saveWorkspace(dataDir, ws)
        await flushPostgresWrites()

        broadcastTenantUpdate(tenantId, {
          type: 'production-reset',
          rev: ws.rev,
        })

        sendJson(res, 200, {
          ok: true,
          workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
        })
      } catch (err) {
        sendJson(res, err?.statusCode || 500, {
          ok: false,
          error: err instanceof Error ? err.message : 'Eroare la resetarea workspace-ului.',
        })
      }
    })()
    return true
  }

  // 3C. Restore Workspace Backup from JSON Snapshot (ADMIN only)
  if (req.method === 'POST' && reqPath === '/api/tms/workspace/restore-backup') {
    if (session.user.role !== 'ADMIN') {
      sendJson(res, 403, { ok: false, error: 'Doar administratorul poate restaura un backup de workspace.' })
      return true
    }
    void (async () => {
      try {
        const body = await readJsonBody(req, 12 * 1024 * 1024)
        const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
        const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
        if (!tenantAccess) return

        const raw =
          body.snapshot && typeof body.snapshot === 'object' && !Array.isArray(body.snapshot)
            ? body.snapshot
            : body
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
          sendJson(res, 400, { ok: false, error: 'Snapshot JSON invalid.' })
          return
        }

        const hasValidArray =
          Array.isArray(raw.clients) ||
          Array.isArray(raw.clientsList) ||
          Array.isArray(raw.fleetItems) ||
          Array.isArray(raw.driversDocs) ||
          Array.isArray(raw.driversList) ||
          Array.isArray(raw.invoices) ||
          Array.isArray(raw.trailers)
        if (!hasValidArray) {
          sendJson(res, 400, {
            ok: false,
            error: 'Fișierul JSON selectat nu conține date de workspace (clients / fleetItems / driversList / invoices).',
          })
          return
        }

        const ws = loadWorkspace(dataDir, tenantId)
        if (Array.isArray(raw.clients)) {
          ws.clients = raw.clients
        } else if (Array.isArray(raw.clientsList)) {
          ws.clients = raw.clientsList
        }
        if (Array.isArray(raw.driversDocs)) {
          ws.driversDocs = raw.driversDocs
        } else if (Array.isArray(raw.driversList)) {
          ws.driversDocs = raw.driversList
        }
        const directArrays = [
          'fleetItems',
          'invoices',
          'trailers',
          'unassignedOrders',
          'planningCards',
          'activeLoads',
          'proposals',
          'swapScenarios',
          'deletedFleetPlates',
        ]
        for (const key of directArrays) {
          if (Array.isArray(raw[key])) {
            ws[key] = raw[key]
          }
        }
        const objectMaps = [
          'fleetTechMap',
          'fleetVinsMap',
          'uitCodes',
          'driverMessages',
          'driverCheckins',
        ]
        for (const mapKey of objectMaps) {
          if (raw[mapKey] && typeof raw[mapKey] === 'object' && !Array.isArray(raw[mapKey])) {
            ws[mapKey] = raw[mapKey]
          }
        }
        if (typeof raw.productionMode === 'boolean') {
          ws.productionMode = raw.productionMode
        }

        ws.initialized = true
        ws.rev = Number(ws.rev || 0) + 1
        ws.updatedBy = session.user.name
        const clientsCount = Array.isArray(ws.clients) ? ws.clients.length : 0
        const fleetCount = Array.isArray(ws.fleetItems) ? ws.fleetItems.length : 0
        const driversCount = Array.isArray(ws.driversDocs) ? ws.driversDocs.length : 0
        const invoicesCount = Array.isArray(ws.invoices) ? ws.invoices.length : 0
        ws.auditLog = [
          {
            id: `a-${Date.now()}`,
            at: new Date().toISOString(),
            who: session.user.name,
            action: `Restore backup JSON (${clientsCount} clienți, ${fleetCount} vehicule, ${driversCount} șoferi, ${invoicesCount} facturi)`,
          },
          ...(ws.auditLog || []),
        ].slice(0, 200)

        saveWorkspace(dataDir, ws)
        await flushPostgresWrites()

        broadcastTenantUpdate(tenantId, {
          type: 'state-sync',
          rev: ws.rev,
          updatedBy: ws.updatedBy,
          reason: 'restore backup workspace',
        })

        sendJson(res, 200, {
          ok: true,
          restored: {
            clientsCount,
            fleetCount,
            driversCount,
            invoicesCount,
          },
          workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
        })
      } catch (err) {
        sendJson(res, err?.statusCode || 500, {
          ok: false,
          error: err instanceof Error ? err.message : 'Eroare la restaurarea backup-ului.',
        })
      }
    })()
    return true
  }

  // 4. Atomic Server-Side Proposal Acceptance (Prevents Soft-Lock Double-Booking!)
  if (req.method === 'POST' && reqPath === '/api/tms/proposals/accept') {
    if (!['ADMIN', 'DISPECER', 'FINANCIAR'].includes(session.user.role)) {
      sendJson(res, 403, { ok: false, error: 'Rol insuficient pentru acceptarea ofertelor.' })
      return true
    }
    void (async () => {
      try {
        const body = await readJsonBody(req)
        const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
        const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
        if (!tenantAccess) return
        const proposalId = String(body.proposalId || '').trim()
        const ws = loadWorkspace(dataDir, tenantId)

        if (!ws.initialized) {
          sendJson(res, 200, { ok: true, localOnly: true })
          return
        }

        const target = (ws.proposals || []).find((p) => p.id === proposalId)
        if (!target) {
          sendJson(res, 404, { ok: false, error: 'Propunerea nu mai există.' })
          return
        }
        if (target.status === 'Accepted') {
          sendJson(res, 409, {
            ok: false,
            error: 'Această ofertă a fost deja acceptată de un alt dispecer.',
            workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
          })
          return
        }

        const tr = (ws.trailers || []).find((t) => t.id === target.trailerId)
        const liveFree = tr ? Number(tr.freeLdm || 0) : Number(target.availableLdmOnSegment || 0)
        if (Number(target.ldmRequested || 0) > liveFree + 0.05) {
          sendJson(res, 409, {
            ok: false,
            error: `Blocaj Soft-Lock: Remorca ${target.trailerId} mai are doar ${liveFree.toFixed(1)} LDM liberi (oferta cere ${target.ldmRequested} LDM).`,
            workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
          })
          return
        }

        // Update proposals server-side atomically
        ws.proposals = (ws.proposals || []).map((p) => {
          if (p.id === proposalId) {
            return { ...p, status: 'Accepted', hasConflictWarning: false }
          }
          if (p.trailerId === target.trailerId && p.status === 'Pending review') {
            const remaining = Math.max(0, +(liveFree - Number(target.ldmRequested || 0)).toFixed(1))
            return {
              ...p,
              availableLdmOnSegment: remaining,
              hasConflictWarning: Number(p.ldmRequested || 0) > remaining,
              conflictDetails:
                Number(p.ldmRequested || 0) > remaining
                  ? `CAPACITATE INSUFICIENTĂ DUPĂ ACCEPTARE: Au mai rămas ${remaining} LDM liberi pe ${p.trailerId}, iar această propunere cere ${p.ldmRequested} LDM.`
                  : undefined,
            }
          }
          return p
        })

        ws.rev = Number(ws.rev || 0) + 1
        ws.updatedBy = session.user.name
        saveWorkspace(dataDir, ws)

        broadcastTenantUpdate(tenantId, {
          type: 'proposal-accepted',
          rev: ws.rev,
          updatedBy: session.user.name,
          proposalId,
        })

        sendJson(res, 200, {
          ok: true,
          workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
        })
      } catch (err) {
        sendJson(res, err?.statusCode || 500, {
          ok: false,
          error: err instanceof Error ? err.message : 'Eroare acceptare.',
        })
      }
    })()
    return true
  }

  // 5. Generate Shareable Public Client Offer Link (`/ofertare/:token`)
  if (req.method === 'POST' && reqPath === '/api/tms/proposals/create-link') {
    if (!['ADMIN', 'DISPECER', 'FINANCIAR'].includes(session.user.role)) {
      sendJson(res, 403, { ok: false, error: 'Acces restricționat.' })
      return true
    }
    void (async () => {
      try {
        const body = await readJsonBody(req)
        const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
        const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
        if (!tenantAccess) return
        const trailerId = String(body.trailerId || 'BH 67 STS').trim()
        const ws = loadWorkspace(dataDir, tenantId)
        const tr = (ws.trailers || []).find((t) => t.id === trailerId)

        const token = crypto.randomBytes(12).toString('hex')
        const linkRecord = {
          token,
          trailerId,
          routeSummary: tr?.routeSummary || body.routeSummary || [],
          loadingWindow: String(body.loadingWindow || tr?.segments?.[1]?.etaStart || 'Astăzi / Mâine'),
          latestDelivery: String(body.latestDelivery || tr?.segments?.[tr.segments.length - 1]?.etaEnd || 'Conform coridorului'),
          tempC: Number.isFinite(Number(body.tempC)) ? Number(body.tempC) : tr?.zone2Temp ?? 4,
          createdBy: session.user.name,
          createdAt: new Date().toISOString(),
          expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString(),
        }

        ws.offerLinks = [linkRecord, ...(ws.offerLinks || [])].slice(0, 50)
        ws.rev = Number(ws.rev || 0) + 1
        ws.updatedBy = session.user.name
        saveWorkspace(dataDir, ws)

        sendJson(res, 201, {
          ok: true,
          link: linkRecord,
          path: `/ofertare/${token}`,
        })
      } catch (err) {
        sendJson(res, err?.statusCode || 500, {
          ok: false,
          error: err instanceof Error ? err.message : 'Eroare generare link.',
        })
      }
    })()
    return true
  }

  // 6. Driver Portal: Upload Signed CMR / POD File (Image/PDF)
  if (req.method === 'POST' && reqPath === '/api/tms/driver/pod-upload') {
    void (async () => {
      try {
        const body = await readJsonBody(req, 16 * 1024 * 1024)
        const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
        const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
        if (!tenantAccess) return
        const trailerId = String(body.trailerId || '').trim()
        const segmentId = String(body.segmentId || '').trim()
        const segmentLabel = String(body.segmentLabel || '').trim()

        if (
          !assertDriverScope(
            session,
            trailerId,
            res,
            'Nu poți încărca CMR pentru altă remorcă.'
          )
        ) {
          return
        }

        const saved = saveValidatedDriverUpload({
          dataDir,
          subDir: 'pod-uploads',
          tenantId,
          rawFileName: body.fileName,
          fallbackName: 'cmr-semnat.pdf',
          base64: body.base64,
        })

        const ws = loadWorkspace(dataDir, tenantId)
        const podRecord = {
          id: `pod-${Date.now()}`,
          fileName: saved.storedName,
          displayName: saved.safeOriginal,
          trailerId,
          segmentId,
          segmentLabel,
          sizeBytes: saved.sizeBytes,
          uploadedBy: session.user.name,
          uploadedAt: new Date().toISOString(),
        }
        ws.podFiles = [podRecord, ...(ws.podFiles || [])].slice(0, 120)
        ws.auditLog = [
          {
            id: `a-${Date.now()}`,
            at: new Date().toISOString(),
            who: session.user.name,
            action: `CMR/POD încărcat (${trailerId} · ${segmentLabel || segmentId}): ${saved.safeOriginal}`,
          },
          ...(ws.auditLog || []),
        ].slice(0, 200)
        ws.rev = Number(ws.rev || 0) + 1
        ws.updatedBy = session.user.name
        saveWorkspace(dataDir, ws)

        broadcastTenantUpdate(tenantId, {
          type: 'driver-pod-uploaded',
          rev: ws.rev,
          updatedBy: session.user.name,
          pod: podRecord,
        })

        sendJson(res, 200, {
          ok: true,
          pod: podRecord,
          workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
        })
      } catch (err) {
        sendJson(res, err?.statusCode || 500, {
          ok: false,
          error: err instanceof Error ? err.message : 'Eroare la upload POD.',
        })
      }
    })()
    return true
  }

  // 6B. Driver Portal: Upload Fuel Receipt / Road Toll / Invoice Attachment
  if (req.method === 'POST' && reqPath === '/api/tms/driver/expense') {
    void (async () => {
      try {
        const body = await readJsonBody(req, 16 * 1024 * 1024)
        const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
        const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
        if (!tenantAccess) return
        const trailerId = String(body.trailerId || session.user.driverTrailerId || '').trim()
        if (
          !assertDriverScope(
            session,
            trailerId,
            res,
            'Nu poți introduce cheltuieli pentru altă cabină.'
          )
        ) {
          return
        }
        if (!trailerId) {
          sendJson(res, 400, { ok: false, error: 'Camionul/remorca este obligatorie.' })
          return
        }

        const rawCategory = String(body.category || 'FUEL').toUpperCase().trim()
        const category = VALID_EXPENSE_CATEGORIES.has(rawCategory) ? rawCategory : 'OTHER'
        const rawCurrency = String(body.currency || 'EUR').toUpperCase().trim()
        const currency = VALID_EXPENSE_CURRENCIES.has(rawCurrency) ? rawCurrency : 'EUR'
        const amount = Number(body.amount)
        if (!Number.isFinite(amount) || amount <= 0 || amount > 100000) {
          sendJson(res, 400, { ok: false, error: 'Suma bonului/facturii trebuie să fie mai mare ca 0.' })
          return
        }
        const vendorName = String(body.vendorName || '').trim().slice(0, 120)
        if (!vendorName) {
          sendJson(res, 400, { ok: false, error: 'Numele stației / furnizorului este obligatoriu.' })
          return
        }

        const rawDate = String(body.expenseDate || '').trim()
        const expenseDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
          ? rawDate
          : new Date().toISOString().slice(0, 10)
        const litersRaw = Number(body.liters)
        const odometerRaw = Number(body.odometerKm)

        let uploadedMeta = null
        if (body.base64 && body.fileName) {
          uploadedMeta = saveValidatedDriverUpload({
            dataDir,
            subDir: 'expense-uploads',
            tenantId,
            rawFileName: body.fileName,
            fallbackName: 'bon-cheltuiala.jpg',
            base64: body.base64,
          })
        }

        const ws = loadWorkspace(dataDir, tenantId)
        const matchedTrailer = (ws.trailers || []).find(
          (t) => normalizeTrailerKey(t.id) === normalizeTrailerKey(trailerId)
        )
        const expenseRecord = {
          id: `exp-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          trailerId,
          driverName: String(
            body.driverName || matchedTrailer?.driver1?.name || session.user.name || 'Șofer'
          ).trim(),
          tripRef: String(body.tripRef || '').trim().slice(0, 80) || undefined,
          tripLabel: String(body.tripLabel || '').trim().slice(0, 140) || undefined,
          category,
          amount: +amount.toFixed(2),
          currency,
          liters: Number.isFinite(litersRaw) && litersRaw > 0 ? +litersRaw.toFixed(1) : undefined,
          odometerKm:
            Number.isFinite(odometerRaw) && odometerRaw > 0 ? Math.round(odometerRaw) : undefined,
          vendorName,
          expenseDate,
          notes: String(body.notes || '').trim().slice(0, 300) || undefined,
          fileName: uploadedMeta?.storedName,
          displayName: uploadedMeta?.safeOriginal,
          mimeType: uploadedMeta?.mimeType,
          sizeBytes: uploadedMeta?.sizeBytes,
          status: 'Înregistrat',
          createdAt: new Date().toISOString(),
          createdBy: session.user.name,
        }

        ws.driverExpenses = [expenseRecord, ...(ws.driverExpenses || [])].slice(0, 300)
        ws.auditLog = [
          {
            id: `a-${Date.now()}`,
            at: new Date().toISOString(),
            who: session.user.name,
            action: `Bon/Cheltuială șofer (${trailerId} · ${category}): ${expenseRecord.amount} ${currency} @ ${vendorName}${uploadedMeta ? ` [${uploadedMeta.safeOriginal}]` : ''}`,
          },
          ...(ws.auditLog || []),
        ].slice(0, 200)
        ws.rev = Number(ws.rev || 0) + 1
        ws.updatedBy = session.user.name
        saveWorkspace(dataDir, ws)

        broadcastTenantUpdate(tenantId, {
          type: 'driver-expense-added',
          rev: ws.rev,
          updatedBy: session.user.name,
          expense: expenseRecord,
        })

        sendJson(res, 200, {
          ok: true,
          expense: expenseRecord,
          workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
        })
      } catch (err) {
        sendJson(res, err?.statusCode || 500, {
          ok: false,
          error: err instanceof Error ? err.message : 'Eroare la înregistrarea bonului.',
        })
      }
    })()
    return true
  }

  // 6C. Validate/Revert Driver Expense Status (ADMIN / DISPECER / FINANCIAR)
  if (req.method === 'POST' && reqPath === '/api/tms/driver/expense-status') {
    if (session.user.role === 'SOFER') {
      sendJson(res, 403, { ok: false, error: 'Doar dispeceratul/adminul poate valida cheltuiala.' })
      return true
    }
    void (async () => {
      try {
        const body = await readJsonBody(req)
        const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
        const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
        if (!tenantAccess) return
        const id = String(body.id || '').trim()
        const nextStatus = body.status === 'Validat Admin' ? 'Validat Admin' : 'Înregistrat'
        const ws = loadWorkspace(dataDir, tenantId)
        let updated = null
        ws.driverExpenses = (ws.driverExpenses || []).map((exp) => {
          if (exp.id !== id) return exp
          updated = { ...exp, status: nextStatus }
          return updated
        })
        if (!updated) {
          sendJson(res, 404, { ok: false, error: 'Bonul/cheltuiala nu a fost găsită.' })
          return
        }
        ws.rev = Number(ws.rev || 0) + 1
        ws.updatedBy = session.user.name
        saveWorkspace(dataDir, ws)
        broadcastTenantUpdate(tenantId, {
          type: 'driver-expense-updated',
          rev: ws.rev,
          updatedBy: session.user.name,
        })
        sendJson(res, 200, {
          ok: true,
          expense: updated,
          workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
        })
      } catch (err) {
        sendJson(res, err?.statusCode || 500, {
          ok: false,
          error: err instanceof Error ? err.message : 'Eroare actualizare bon.',
        })
      }
    })()
    return true
  }

  // 6D. Delete Driver Expense (Driver can remove pending own trailer item; Admin/Dispecer any)
  if (req.method === 'POST' && reqPath === '/api/tms/driver/expense-delete') {
    void (async () => {
      try {
        const body = await readJsonBody(req)
        const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
        const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
        if (!tenantAccess) return
        const id = String(body.id || '').trim()
        const ws = loadWorkspace(dataDir, tenantId)
        const target = (ws.driverExpenses || []).find((exp) => exp.id === id)
        if (!target) {
          sendJson(res, 404, { ok: false, error: 'Cheltuiala nu mai există.' })
          return
        }
        if (session.user.role === 'SOFER') {
          if (
            !assertDriverScope(
              session,
              target.trailerId,
              res,
              'Poți șterge doar cheltuielile cabinei tale.'
            )
          ) {
            return
          }
          if (target.status === 'Validat Admin') {
            sendJson(res, 403, {
              ok: false,
              error: 'Bonurile validate de admin nu mai pot fi șterse de șofer.',
            })
            return
          }
        }
        ws.driverExpenses = (ws.driverExpenses || []).filter((exp) => exp.id !== id)
        if (
          target.fileName &&
          !ws.driverExpenses.some((exp) => exp?.fileName === target.fileName)
        ) {
          safeUnlinkTenantFile(dataDir, 'expense-uploads', tenantId, target.fileName)
        }
        ws.rev = Number(ws.rev || 0) + 1
        ws.updatedBy = session.user.name
        saveWorkspace(dataDir, ws)
        broadcastTenantUpdate(tenantId, {
          type: 'driver-expense-deleted',
          rev: ws.rev,
          updatedBy: session.user.name,
        })
        sendJson(res, 200, {
          ok: true,
          workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
        })
      } catch (err) {
        sendJson(res, err?.statusCode || 500, {
          ok: false,
          error: err instanceof Error ? err.message : 'Eroare ștergere cheltuială.',
        })
      }
    })()
    return true
  }

  // 6E. Dispatch -> Driver Operational Documents (`COMANDA`, `AVIZ`, `AUTORIZATIE`, `RAMPA`, `ALTUL`)
  if (req.method === 'POST' && reqPath === '/api/tms/trip-doc') {
    if (session.user.role === 'SOFER') {
      sendJson(res, 403, { ok: false, error: 'Doar dispeceratul poate atașa comenzi / avize către cabină.' })
      return true
    }
    void (async () => {
      try {
        const body = await readJsonBody(req, 16 * 1024 * 1024)
        const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
        const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
        if (!tenantAccess) return
        const trailerId = String(body.trailerId || '').trim()
        const tripRef = String(body.tripRef || '').trim()
        const title = String(body.title || '').trim() || String(body.fileName || 'Document cursă')
        const rawKind = String(body.docKind || 'COMANDA').toUpperCase()
        const validKinds = new Set(['COMANDA', 'COMANDA_CLIENT', 'AVIZ', 'AUTORIZATIE', 'RAMPA', 'ALTUL'])
        const docKind = validKinds.has(rawKind) ? rawKind : 'COMANDA'
        const dispatchOnly =
          body.dispatchOnly !== undefined
            ? Boolean(body.dispatchOnly)
            : docKind === 'COMANDA_CLIENT'

        if (!trailerId) {
          sendJson(res, 400, { ok: false, error: 'Selectează camionul/remorca destinație.' })
          return
        }

        const saved = saveValidatedDriverUpload({
          dataDir,
          subDir: 'trip-docs',
          tenantId,
          rawFileName: body.fileName,
          fallbackName: 'comanda-transport.pdf',
          base64: body.base64,
        })

        const ws = loadWorkspace(dataDir, tenantId)
        const docRecord = {
          id: `tdoc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          trailerId,
          tripRef,
          docKind,
          title,
          fileName: saved.storedName,
          displayName: saved.safeOriginal,
          mimeType: saved.mimeType,
          sizeBytes: saved.sizeBytes,
          dispatchOnly,
          uploadedBy: session.user.name,
          uploadedAt: new Date().toISOString(),
        }
        ws.tripDocs = [docRecord, ...(ws.tripDocs || [])].slice(0, 150)
        ws.auditLog = [
          {
            id: `a-${Date.now()}`,
            at: new Date().toISOString(),
            who: session.user.name,
            action: `Document Dispecerat → Șofer (${trailerId} · ${docKind}): ${title}`,
          },
          ...(ws.auditLog || []),
        ].slice(0, 200)
        ws.rev = Number(ws.rev || 0) + 1
        ws.updatedBy = session.user.name
        saveWorkspace(dataDir, ws)

        broadcastTenantUpdate(tenantId, {
          type: 'trip-doc-uploaded',
          rev: ws.rev,
          trailerId,
          updatedBy: session.user.name,
        })

        sendJson(res, 201, {
          ok: true,
          doc: docRecord,
          workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
        })
      } catch (err) {
        sendJson(res, err?.statusCode || 500, {
          ok: false,
          error: err instanceof Error ? err.message : 'Eroare atașare document cursă.',
        })
      }
    })()
    return true
  }

  if (req.method === 'POST' && reqPath === '/api/tms/trip-doc-delete') {
    if (!['ADMIN', 'DISPECER'].includes(session.user.role)) {
      sendJson(res, 403, { ok: false, error: 'Acces restricționat.' })
      return true
    }
    void (async () => {
      try {
        const body = await readJsonBody(req)
        const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
        const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
        if (!tenantAccess) return
        const id = String(body.id || '').trim()
        const ws = loadWorkspace(dataDir, tenantId)
        const target = (ws.tripDocs || []).find((d) => d.id === id)
        if (!target) {
          sendJson(res, 404, { ok: false, error: 'Documentul nu mai există.' })
          return
        }
        ws.tripDocs = (ws.tripDocs || []).filter((d) => d.id !== id)
        if (target.fileName && !ws.tripDocs.some((d) => d?.fileName === target.fileName)) {
          safeUnlinkTenantFile(dataDir, 'trip-docs', tenantId, target.fileName)
        }
        ws.rev = Number(ws.rev || 0) + 1
        ws.updatedBy = session.user.name
        saveWorkspace(dataDir, ws)
        broadcastTenantUpdate(tenantId, {
          type: 'trip-doc-deleted',
          rev: ws.rev,
          updatedBy: session.user.name,
        })
        sendJson(res, 200, {
          ok: true,
          workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
        })
      } catch (err) {
        sendJson(res, err?.statusCode || 500, {
          ok: false,
          error: err instanceof Error ? err.message : 'Eroare ștergere document.',
        })
      }
    })()
    return true
  }

  // 6F. Driver Portal Security (PIN Lock Toggle + Per-Truck PIN Config)
  if (req.method === 'POST' && reqPath === '/api/tms/driver-portal-security') {
    if (!['ADMIN', 'DISPECER'].includes(session.user.role)) {
      sendJson(res, 403, { ok: false, error: 'Acces restricționat pentru configurarea PIN-urilor.' })
      return true
    }
    void (async () => {
      try {
        const body = await readJsonBody(req)
        const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
        const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
        if (!tenantAccess) return
        const ws = loadWorkspace(dataDir, tenantId)
        const curSec = ws.driverPortalSecurity || { pinRequired: false, pinsByTrailer: {} }
        const nextPinRequired =
          typeof body.pinRequired === 'boolean' ? body.pinRequired : curSec.pinRequired
        const nextPins = { ...(curSec.pinsByTrailer || {}) }
        if (body.pinsByTrailer && typeof body.pinsByTrailer === 'object' && !Array.isArray(body.pinsByTrailer)) {
          for (const [k, v] of Object.entries(body.pinsByTrailer)) {
            const cleanPin = String(v || '').replace(/[^0-9A-Za-z]/g, '').slice(0, 8)
            if (cleanPin.length >= 4) {
              nextPins[String(k)] = cleanPin
            }
          }
        }
        ws.driverPortalSecurity = {
          pinRequired: nextPinRequired,
          pinsByTrailer: nextPins,
        }
        ws.auditLog = [
          {
            id: `a-${Date.now()}`,
            at: new Date().toISOString(),
            who: session.user.name,
            action: `Securitate Portal Șofer actualizată (PIN obligatoriu: ${nextPinRequired ? 'DA' : 'NU'})`,
          },
          ...(ws.auditLog || []),
        ].slice(0, 200)
        ws.rev = Number(ws.rev || 0) + 1
        ws.updatedBy = session.user.name
        saveWorkspace(dataDir, ws)
        broadcastTenantUpdate(tenantId, {
          type: 'driver-security-updated',
          rev: ws.rev,
          updatedBy: session.user.name,
        })
        sendJson(res, 200, {
          ok: true,
          driverPortalSecurity: ws.driverPortalSecurity,
          workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
        })
      } catch (err) {
        sendJson(res, err?.statusCode || 500, {
          ok: false,
          error: err instanceof Error ? err.message : 'Eroare configurare securitate Portal Șofer.',
        })
      }
    })()
    return true
  }

  // 7. Driver Portal: Bidirectional Actions (Swap Confirm, Ramp Check-in, Tacho Update, Chat)
  if (req.method === 'POST' && reqPath === '/api/tms/driver/action') {
    void (async () => {
      try {
        const body = await readJsonBody(req)
        const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
        const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
        if (!tenantAccess) return
        const actionType = String(body.actionType || '').trim()
        const trailerId = String(body.trailerId || '').trim()

        const ws = loadWorkspace(dataDir, tenantId)

        if (actionType === 'swap-confirm') {
          const scenarioId = String(body.scenarioId || '').trim()
          const side = body.side === 'B' ? 'B' : 'A'
          const matchedScenario = (ws.swapScenarios || []).find((sc) => sc.id === scenarioId)
          if (!matchedScenario) {
            sendJson(res, 404, { ok: false, error: 'Scenariul Swap nu a fost găsit.' })
            return
          }
          if (session.user.role === 'SOFER') {
            const scopeKey = normalizeTrailerKey(session.user.driverTrailerId)
            if (!scopeKey) {
              sendJson(res, 403, { ok: false, error: 'Acces permis doar pentru camionul asignat.' })
              return
            }
            if (trailerId && normalizeTrailerKey(trailerId) !== scopeKey) {
              sendJson(res, 403, { ok: false, error: 'Acces permis doar pentru camionul asignat.' })
              return
            }
            const sideObj = side === 'B' ? matchedScenario.tractorB : matchedScenario.tractorA
            const sideTrailerKey = normalizeTrailerKey(sideObj?.currentTrailerId)
            const sideTractorKey = normalizeTrailerKey(
              String(sideObj?.tractorId || '').split(' (')[0]
            )
            const driverTrailer = (ws.trailers || []).find(
              (t) => normalizeTrailerKey(t?.id) === scopeKey
            )
            const driverTractorKey = normalizeTrailerKey(
              String(driverTrailer?.tractorId || '').split(' (')[0]
            )
            const matchesDriver =
              sideTrailerKey === scopeKey ||
              (sideTractorKey &&
                (sideTractorKey === scopeKey ||
                  (driverTractorKey && sideTractorKey === driverTractorKey)))
            if (!matchesDriver) {
              sendJson(res, 403, { ok: false, error: 'Acces permis doar pentru camionul asignat.' })
              return
            }
          }
          ws.swapScenarios = (ws.swapScenarios || []).map((sc) => {
            if (sc.id !== scenarioId) return sc
            const nextA = side === 'A' ? { ...sc.tractorA, driverConfirmed: true } : sc.tractorA
            const nextB = side === 'B' ? { ...sc.tractorB, driverConfirmed: true } : sc.tractorB
            const both = nextA.driverConfirmed && nextB.driverConfirmed
            return {
              ...sc,
              tractorA: nextA,
              tractorB: nextB,
              approvalStatus:
                sc.approvalStatus === 'Aprobat & Activ în Planning'
                  ? sc.approvalStatus
                  : both
                    ? 'Gata de aprobare dispecer'
                    : 'Așteaptă confirmare șoferi',
            }
          })
          ws.auditLog = [
            {
              id: `a-${Date.now()}`,
              at: new Date().toISOString(),
              who: session.user.name,
              action: `Șofer Tractor ${side} a confirmat acordul Swap (${scenarioId}) din Portal`,
            },
            ...(ws.auditLog || []),
          ].slice(0, 200)
        } else {
          if (
            !assertDriverScope(
              session,
              trailerId,
              res,
              'Acces permis doar pentru camionul asignat.'
            )
          ) {
            return
          }
          if (actionType === 'ramp-checkin') {
            const segId = String(body.segmentId || '').trim()
            if (!segId) {
              sendJson(res, 400, { ok: false, error: 'Segment cursă lipsă.' })
              return
            }
            if (session.user.role === 'SOFER') {
              const scopeKey = normalizeTrailerKey(session.user.driverTrailerId)
              const ownTrailer = (ws.trailers || []).find(
                (t) => normalizeTrailerKey(t?.id) === scopeKey
              )
              const ownSegIds = new Set(
                (ownTrailer?.segments || []).map((s) => String(s?.id || '')).filter(Boolean)
              )
              const belongsToOtherTrailer = (ws.trailers || []).some(
                (t) =>
                  normalizeTrailerKey(t?.id) !== scopeKey &&
                  (t?.segments || []).some((s) => s?.id === segId)
              )
              if (belongsToOtherTrailer && !ownSegIds.has(segId)) {
                sendJson(res, 403, { ok: false, error: 'Acces permis doar pentru camionul asignat.' })
                return
              }
            }
            const checked = Boolean(body.checked)
            ws.driverCheckins = {
              ...(ws.driverCheckins || {}),
              [segId]: checked,
            }
          } else if (actionType === 'tacho-update') {
            const tachoStatus = String(body.tachoStatus || '').trim()
            const targetKey = normalizeTrailerKey(trailerId)
            if (targetKey && tachoStatus) {
              ws.trailers = (ws.trailers || []).map((t) =>
                normalizeTrailerKey(t?.id) === targetKey
                  ? { ...t, driver1: { ...t.driver1, tachoStatus } }
                  : t
              )
            }
          } else if (actionType === 'chat-message') {
            const text = String(body.text || '').trim()
            const targetKey = normalizeTrailerKey(trailerId)
            if (targetKey && text) {
              const existingKey = Object.keys(ws.driverMessages || {}).find(
                (k) => normalizeTrailerKey(k) === targetKey
              )
              const msgKey = existingKey || trailerId
              const list = Array.isArray(ws.driverMessages?.[msgKey])
                ? ws.driverMessages[msgKey]
                : []
              const time = new Intl.DateTimeFormat('ro-RO', {
                timeZone: 'Europe/Bucharest',
                hour: '2-digit',
                minute: '2-digit',
                hour12: false,
              }).format(new Date())
              const fromRole = session.user.role === 'SOFER' ? 'driver' : 'admin'
              ws.driverMessages = {
                ...(ws.driverMessages || {}),
                [msgKey]: [...list, { id: `m-${Date.now()}`, from: fromRole, text, time }].slice(
                  -80
                ),
              }
            }
          } else {
            sendJson(res, 400, { ok: false, error: 'Acțiune șofer necunoscută.' })
            return
          }
        }

        ws.rev = Number(ws.rev || 0) + 1
        ws.updatedBy = session.user.name
        saveWorkspace(dataDir, ws)

        broadcastTenantUpdate(tenantId, {
          type: `driver-${actionType}`,
          rev: ws.rev,
          updatedBy: session.user.name,
        })

        sendJson(res, 200, {
          ok: true,
          workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
        })
      } catch (err) {
        sendJson(res, err?.statusCode || 500, {
          ok: false,
          error: err instanceof Error ? err.message : 'Eroare acțiune șofer.',
        })
      }
    })()
    return true
  }

  // 8. Integrations Config (GET: ADMIN/DISPECER/FINANCIAR, POST: ADMIN only, secrets NEVER leaked)
  if (req.method === 'GET' && reqPath === '/api/tms/integrations/config') {
    if (!['ADMIN', 'DISPECER', 'FINANCIAR'].includes(session.user.role)) {
      sendJson(res, 403, { ok: false, error: 'Acces restricționat la configurația integrărilor.' })
      return true
    }
    const tenantAccess = validateTenantAccess(dataDir, requestedTenantId, session, res)
    if (!tenantAccess) return true
    const ws = loadWorkspace(dataDir, requestedTenantId)
    sendJson(res, 200, { ok: true, integrationStatus: buildPublicIntegrationStatus(ws, dataDir) })
    return true
  }

  if (req.method === 'POST' && reqPath === '/api/tms/integrations/config') {
    if (session.user.role !== 'ADMIN') {
      sendJson(res, 403, { ok: false, error: 'Doar administratorul poate salva cheile API.' })
      return true
    }
    void (async () => {
      try {
        const body = await readJsonBody(req)
        const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
        const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
        if (!tenantAccess) return
        const ws = loadWorkspace(dataDir, tenantId)
        const nextSecrets = { ...ws.integrationSecrets }
        const editableFields = [
          'cargoTrackUrl',
          'cargoTrackToken',
          'cargoTrackTempTrailer',
          'tachoApiUrl',
          'tachoToken',
          'timoComApiKey',
          'cargo123ApiKey',
          'smartBillEmail',
          'smartBillToken',
          'smartBillSeries',
          'resendApiKey',
          'brevoApiKey',
          'senderEmail',
          'whatsappToken',
          'whatsappPhoneId',
          'anafCompanyCif',
          'anafCompanyName',
          'anafRegCom',
          'anafCompanyAddress',
          'anafCompanyIban',
          'anafCompanySwift',
          'firmeApiKey',
          'openApiRoKey',
          'googleMapsApiKey',
          'termeneUser',
          'termenePass',
          'termeneSchemaKey',
          'infoCuiKey',
        ]
        for (const f of editableFields) {
          if (body[f] !== undefined && String(body[f]).trim() !== '' && !String(body[f]).startsWith('••••')) {
            const val = String(body[f]).trim()
            if (f === 'googleMapsApiKey' && !/^AIza[0-9A-Za-z_-]{25,}$/.test(val)) {
              sendJson(res, 400, {
                ok: false,
                error:
                  'Cheia Google Maps API Key introdusă este invalidă (trebuie să înceapă cu AIza..., nu URL Signing Secret). Copiază cheia din Google Cloud Credentials → API key.',
              })
              return
            }
            nextSecrets[f] = val
          }
        }
        ws.integrationSecrets = nextSecrets
        ws.rev = Number(ws.rev || 0) + 1
        ws.updatedBy = session.user.name
        saveWorkspace(dataDir, ws)

        sendJson(res, 200, {
          ok: true,
          integrationStatus: buildPublicIntegrationStatus(ws, dataDir),
        })
      } catch (err) {
        sendJson(res, err?.statusCode || 500, {
          ok: false,
          error: err instanceof Error ? err.message : 'Eroare configurare API.',
        })
      }
    })()
    return true
  }

  // 9. Cargo Track GPS & Tachograph Live Sync
  if (req.method === 'POST' && reqPath === '/api/tms/integrations/sync-cargotrack') {
    if (!['ADMIN', 'DISPECER'].includes(session.user.role)) {
      sendJson(res, 403, { ok: false, error: 'Acces restricționat pentru sincronizarea GPS.' })
      return true
    }
    void (async () => {
      try {
        const body = await readJsonBody(req)
        const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
        const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
        if (!tenantAccess) return
        const ws = loadWorkspace(dataDir, tenantId)
        const externalUrl = String(
          ws.integrationSecrets?.cargoTrackUrl || process.env.CARGO_TRACK_API_URL || ''
        ).trim()
        const externalToken = String(
          ws.integrationSecrets?.cargoTrackToken || process.env.CARGO_TRACK_API_TOKEN || ''
        ).trim()

        if (externalUrl && !isSafeExternalUrl(externalUrl)) {
          sendJson(res, 400, {
            ok: false,
            error: 'URL extern CargoTrack invalid sau adresă internă interzisă.',
          })
          return
        }

        let syncMode = 'corridor_simulator'
        let externalData = null
        if (externalUrl && externalToken) {
          try {
            const resp = await fetch(externalUrl, {
              headers: { Authorization: `Bearer ${externalToken}` },
              redirect: 'manual',
              signal: AbortSignal.timeout(5000),
            })
            if (resp.ok) {
              externalData = await resp.json().catch(() => null)
              if (Array.isArray(externalData?.vehicles)) {
                syncMode = 'cargotrack_live_api'
              }
            }
          } catch {
            externalData = null
          }
          if (syncMode !== 'cargotrack_live_api') {
            sendJson(res, 200, {
              ok: true,
              syncMode: 'cargotrack_unavailable',
              warning:
                'API-ul extern CargoTrack este indisponibil sau a returnat un răspuns invalid. Datele curente ale flotei au fost păstrate.',
              workspace: toClientWorkspacePayload(
                ws,
                session.user.role,
                session.user.driverTrailerId
              ),
            })
            return
          }
        }

        if (syncMode === 'cargotrack_live_api' && Array.isArray(externalData?.vehicles)) {
          const byPlate = new Map()
          for (const v of externalData.vehicles) {
            const key = normalizeTrailerKey(v?.plate || v?.trailerId || '')
            if (key) byPlate.set(key, v)
          }
          ws.trailers = (ws.trailers || []).map((t) => {
            const trailerKey = normalizeTrailerKey(t?.id)
            const tractorKey = normalizeTrailerKey(String(t?.tractorId || '').split(' (')[0])
            const match =
              (trailerKey && byPlate.get(trailerKey)) ||
              (tractorKey && byPlate.get(tractorKey))
            if (!match) return t
            return {
              ...t,
              currentLocation: {
                ...t.currentLocation,
                lat: Number(match.lat) || t.currentLocation.lat,
                lng: Number(match.lng) || t.currentLocation.lng,
                speedKmh: Number.isFinite(Number(match.speedKmh))
                  ? Number(match.speedKmh)
                  : t.currentLocation.speedKmh,
                cargoTrackLastPing: `API Live ${new Date().toLocaleTimeString('ro-RO', {
                  timeZone: 'Europe/Bucharest',
                })}`,
              },
              zone1Temp: Number.isFinite(Number(match.zone1Temp))
                ? Number(match.zone1Temp)
                : t.zone1Temp,
              zone2Temp: Number.isFinite(Number(match.zone2Temp))
                ? Number(match.zone2Temp)
                : t.zone2Temp,
              driver1: {
                ...t.driver1,
                remainingDailyDriveHours: Number.isFinite(Number(match.remainingDailyDriveHours))
                  ? Number(match.remainingDailyDriveHours)
                  : t.driver1.remainingDailyDriveHours,
              },
            }
          })
        } else {
          ws.trailers = (ws.trailers || []).map(buildRealisticCargoTrackTick)
        }

        ws.lastCargoTrackSyncAt = new Date().toISOString()
        ws.rev = Number(ws.rev || 0) + 1
        ws.updatedBy = 'Cargo Track Telematics'
        saveWorkspace(dataDir, ws)

        broadcastTenantUpdate(tenantId, {
          type: 'cargotrack-sync',
          rev: ws.rev,
          syncMode,
        })

        sendJson(res, 200, {
          ok: true,
          syncMode,
          workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
        })
      } catch (err) {
        sendJson(res, err?.statusCode || 500, {
          ok: false,
          error: err instanceof Error ? err.message : 'Eroare sync GPS.',
        })
      }
    })()
    return true
  }

  // 10. Freight Exchanges Scanner (TimoCom / 123Cargo Corridor Matching)
  if (req.method === 'POST' && reqPath === '/api/tms/integrations/scan-exchanges') {
    if (!['ADMIN', 'DISPECER'].includes(session.user.role)) {
      sendJson(res, 403, { ok: false, error: 'Acces restricționat pentru scanarea burselor.' })
      return true
    }
    void (async () => {
      try {
        const body = await readJsonBody(req)
        const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
        const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
        if (!tenantAccess) return
        const ws = loadWorkspace(dataDir, tenantId)
        const exchangeMatches = scanExchangeOpportunitiesForFleet(ws.trailers || [])

        ws.exchangeMatches = exchangeMatches
        ws.lastExchangeScanAt = new Date().toISOString()
        ws.rev = Number(ws.rev || 0) + 1
        ws.updatedBy = 'Scanner Burse (TimoCom / 123Cargo)'
        saveWorkspace(dataDir, ws)

        broadcastTenantUpdate(tenantId, {
          type: 'exchange-scan',
          rev: ws.rev,
          count: exchangeMatches.length,
        })

        sendJson(res, 200, {
          ok: true,
          matches: exchangeMatches,
          workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
        })
      } catch (err) {
        sendJson(res, err?.statusCode || 500, {
          ok: false,
          error: err instanceof Error ? err.message : 'Eroare scanare burse.',
        })
      }
    })()
    return true
  }

  // 10B. SmartBill Invoice Issue & Dry-Run Validation (API v1)
  if (req.method === 'POST' && reqPath === '/api/tms/integrations/smartbill-issue') {
    if (session.user.role === 'SOFER') {
      sendJson(res, 403, { ok: false, error: 'Șoferii nu au acces la emiterea facturilor SmartBill.' })
      return true
    }
    void (async () => {
      try {
        const body = await readJsonBody(req)
        const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
        const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
        if (!tenantAccess) return
        const invoiceNo = String(body.invoiceNo || '').trim()
        const client = String(body.client || '').trim()
        const clientVatRaw = String(body.clientVat || '').trim()
        const route = String(body.route || '').trim()
        const amountEur = Number(body.amountEur)
        const dueDateRaw = String(body.dueDate || '').trim()
        const uitCodeRaw = String(body.uitCode || '').trim()

        if (!invoiceNo || !client || !Number.isFinite(amountEur) || amountEur <= 0) {
          sendJson(res, 400, {
            ok: false,
            error: 'Datele facturii (invoiceNo, client, amountEur > 0) sunt obligatorii.',
          })
          return
        }

        const ws = loadWorkspace(dataDir, tenantId)
        const existingInv = (Array.isArray(ws.invoices) ? ws.invoices : []).find(
          (inv) => inv && inv.invoiceNo === invoiceNo
        )
        if (existingInv?.smartBillStatus === 'issued_live' && !body.forceReissue) {
          sendJson(res, 409, {
            ok: false,
            error: 'Această factură a fost deja emisă live în SmartBill.',
          })
          return
        }

        const secrets = ws.integrationSecrets || {}
        const email = String(secrets.smartBillEmail || process.env.SMARTBILL_EMAIL || '').trim()
        const token = String(secrets.smartBillToken || process.env.SMARTBILL_API_TOKEN || '').trim()
        const seriesName =
          String(secrets.smartBillSeries || process.env.SMARTBILL_SERIES || 'BTS').trim() || 'BTS'
        const companyVatCode =
          String(secrets.anafCompanyCif || 'RO31894510').trim() || 'RO31894510'

        const { clientVat, countryName, isDomesticRo } = resolveSmartBillClientFiscal({
          ws,
          client,
          clientVatRaw,
          clientCountryRaw: body.clientCountry,
          route,
        })
        const resolvedUit = uitCodeRaw || String(ws.uitCodes?.[invoiceNo] || '').trim()

        const roDateFormatter = new Intl.DateTimeFormat('en-CA', {
          timeZone: 'Europe/Bucharest',
        })
        const now = new Date()
        const issueDate = roDateFormatter.format(now)
        const dueDate = /^\d{4}-\d{2}-\d{2}$/.test(dueDateRaw)
          ? dueDateRaw
          : roDateFormatter.format(new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000))

        const payloadPreview = {
          companyVatCode,
          client: {
            name: client,
            vatCode: clientVat,
            isTaxPayer: Boolean(clientVat),
            country: countryName,
            saveToDb: false,
          },
          issueDate,
          dueDate,
          seriesName,
          isDraft: false,
          currency: 'EUR',
          language: 'RO',
          observations: [
            `Referință TMS: ${invoiceNo}`,
            route ? `Rută: ${route}` : '',
            resolvedUit ? `Cod UIT RO e-Transport: ${resolvedUit}` : '',
          ]
            .filter(Boolean)
            .join(' · '),
          products: [
            {
              name: `Servicii transport frigorific internațional${route ? ` (${route})` : ''}`,
              code: invoiceNo,
              measuringUnitName: 'cursă',
              currency: 'EUR',
              quantity: 1,
              price: +amountEur.toFixed(2),
              isTaxIncluded: false,
              taxName: isDomesticRo ? 'Normala' : 'Neimpozabile',
              taxPercentage: isDomesticRo ? 21 : 0,
              isService: true,
              saveToDb: false,
            },
          ],
        }

        if (!email || !token) {
          sendJson(res, 200, {
            ok: true,
            mode: 'dry_run_preview',
            message:
              'Payload SmartBill validat — introduceți Email & API Token SmartBill pentru emitere live.',
            payloadPreview,
          })
          return
        }

        const sbResp = await fetch('https://ws.smartbill.ro/SBORO/api/invoice', {
          method: 'POST',
          headers: {
            Authorization: 'Basic ' + Buffer.from(`${email}:${token}`).toString('base64'),
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify(payloadPreview),
          redirect: 'manual',
          signal: AbortSignal.timeout(8000),
        })
        const sbData = await sbResp.json().catch(() => ({}))
        if (!sbResp.ok || sbData?.errorText) {
          sendJson(res, sbResp.ok ? 400 : sbResp.status, {
            ok: false,
            error:
              sbData?.errorText ||
              sbData?.message ||
              `SmartBill API a returnat eroarea HTTP ${sbResp.status}.`,
          })
          return
        }

        const smartBillSeries = String(sbData?.series || seriesName)
        const smartBillNumber = String(sbData?.number || '')
        ws.invoices = (Array.isArray(ws.invoices) ? ws.invoices : []).map((inv) =>
          inv && inv.invoiceNo === invoiceNo
            ? {
                ...inv,
                smartBillStatus: 'issued_live',
                smartBillSeries,
                smartBillNumber,
                status: 'Emisă',
              }
            : inv
        )
        ws.auditLog = [
          {
            id: `a-${Date.now()}`,
            at: new Date().toISOString(),
            who: session.user.name,
            action: `Factură ${invoiceNo} emisă live în SmartBill (${smartBillSeries} ${smartBillNumber || 'OK'}) — ${client} · ${amountEur.toFixed(2)} EUR`,
          },
          ...(ws.auditLog || []),
        ].slice(0, 200)
        ws.rev = Number(ws.rev || 0) + 1
        ws.updatedBy = session.user.name
        saveWorkspace(dataDir, ws)

        broadcastTenantUpdate(tenantId, {
          type: 'smartbill-issued',
          rev: ws.rev,
          updatedBy: session.user.name,
          invoiceNo,
          smartBillSeries,
          smartBillNumber,
        })

        sendJson(res, 200, {
          ok: true,
          mode: 'issued_live',
          message: `Factura ${invoiceNo} a fost emisă live în SmartBill (${smartBillSeries}${smartBillNumber ? ` ${smartBillNumber}` : ''}).`,
          smartBillSeries,
          smartBillNumber,
          workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
        })
      } catch (err) {
        sendJson(res, err?.statusCode || 500, {
          ok: false,
          error: err instanceof Error ? err.message : 'Eroare la emiterea facturii SmartBill.',
        })
      }
    })()
    return true
  }

  // 11B. FINANCIAR ALL-IN-ONE (Faza 1: Facturi, Încasări, Restanțe, Remindere, Email, Portal Client)
  if (reqPath.startsWith('/api/tms/finance/')) {
    if (session.user.role === 'SOFER') {
      sendJson(res, 403, { ok: false, error: 'Acces restricționat la modulul financiar.' })
      return true
    }

    const resolveSafeOrigin = () => {
      const originHdr = String(req.headers.origin || '').trim()
      if (/^https?:\/\/[a-z0-9.-]+(:\d{1,5})?$/i.test(originHdr)) return originHdr
      const hostHdr = String(req.headers.host || '').trim()
      if (/^[a-z0-9.-]+(:\d{1,5})?$/i.test(hostHdr)) {
        const proto = String(req.headers['x-forwarded-proto'] || '').includes('https') ? 'https' : 'http'
        return `${proto}://${hostHdr}`
      }
      return process.env.APP_URL || 'https://bluetrans-production.up.railway.app'
    }

    const buildFinanceOverviewPayload = (ws, bnrRateEur, opts = {}) => {
      normalizeFinanceWorkspaceState(ws)
      const snapshot = buildReceivablesSnapshot(ws, bnrRateEur)
      const bankInfo = buildBankReconciliationAndBalances(ws, bnrRateEur)
      const missingBankDocs = detectMissingBankDocuments(ws, bnrRateEur)
      const vatMonth = String(opts.vatMonth || queryParams.get('vatMonth') || '').trim()
      const horizonDays = Number(opts.horizonDays || queryParams.get('horizonDays') || 30) === 60 ? 60 : 30
      const vatAndCashFlowRadar = buildVatAndCashFlowRadar(ws, snapshot.enrichedInvoices || [], bnrRateEur, vatMonth, horizonDays)
      const monthEndClosing = buildMonthEndClosingChecklist(ws, snapshot.enrichedInvoices || [], bnrRateEur, vatMonth)

      const spvAutoMessages = (snapshot.enrichedInvoices || [])
        .filter((inv) => inv.spvStatus === 'validat' || inv.spvIndex)
        .map((inv) => ({
          id: `spv-msg-${inv.invoiceNo}`,
          direction: 'trimis',
          invoiceNo: inv.invoiceNo,
          partnerName: inv.client,
          partnerCui: inv.clientVat || '',
          spvIndex: inv.spvIndex || '',
          date: inv.spvSentAt || inv.issueDate,
          amount: inv.grossTotal,
          currency: inv.currency,
          status: 'Validată ANAF SPV',
        }))

      const extEnriched = (ws.externalInvoices || []).map((e) => {
        const cur = (e.currency || 'RON').toUpperCase()
        const mult = cur === 'RON' ? 1 : bnrRateEur
        return {
          ...e,
          bnrRateUsed: cur === 'RON' ? 1 : bnrRateEur,
          totalRonApprox: round2(Number(e.total || 0) * mult),
        }
      })

      return {
        ...snapshot,
        payments: ws.financePayments || [],
        emailLogs: ws.financeEmailLogs || [],
        reminderLogs: ws.financeReminderLogs || [],
        reminderConfig: ws.financeReminderConfig,
        clientPortalLinks: ws.clientPortalLinks || [],
        seq: ws.financeSeq,
        alerts: scanTenantFinanceAlerts(ws, bnrRateEur),
        externalInvoices: extEnriched,
        bankStatements: ws.bankStatements || [],
        bankTransactions: bankInfo.transactions,
        bankBalancesStrip: bankInfo.balancesStrip,
        totalBankRon: bankInfo.totalBankRon,
        bankMatchedCount: bankInfo.matchedCount,
        bankSuggestionsCount: bankInfo.suggestionsCount,
        missingBankDocs,
        cashReceipts: ws.cashReceipts || [],
        cashRegisterEntries: ws.cashRegisterEntries || [],
        recurringTemplates: ws.recurringTemplates || [],
        spvMessages: [...(ws.spvMessages || []), ...spvAutoMessages],
        accountantPortalLinks: ws.accountantPortalLinks || [],
        vatAndCashFlowRadar,
        monthEndClosing,
        spvStatus: buildPublicSpvStatus(ws, resolveSafeOrigin()),
      }
    }

    if (req.method === 'GET' && reqPath === '/api/tms/finance/overview') {
      const tenantAccess = validateTenantAccess(dataDir, requestedTenantId, session, res)
      if (!tenantAccess) return true
      void (async () => {
        try {
          const ws = loadWorkspace(dataDir, requestedTenantId)
          const bnr = await fetchBnrRatesCached(dataDir, false).catch(() => null)
          const bnrRateEur = Number(bnr?.rates?.EUR?.rate || 5.0)
          sendJson(res, 200, {
            ok: true,
            overview: buildFinanceOverviewPayload(ws, bnrRateEur),
          })
        } catch (err) {
          sendJson(res, 500, {
            ok: false,
            error: err instanceof Error ? err.message : 'Eroare încărcare modul financiar.',
          })
        }
      })()
      return true
    }

    if (req.method === 'POST' && reqPath === '/api/tms/finance/invoice/upsert') {
      void (async () => {
        try {
          const body = await readJsonBody(req)
          const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
          const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
          if (!tenantAccess) return
          const ws = loadWorkspace(dataDir, tenantId)
          normalizeFinanceWorkspaceState(ws)

          const docType = ['invoice', 'proforma', 'storno', 'reinvoice'].includes(body.docType)
            ? body.docType
            : 'invoice'
          const client = String(body.client || '').trim()
          const route = String(body.route || '').trim()
          const trailerId = String(body.trailerId || ws.trailers?.[0]?.id || 'BH 67 STS').trim()
          const bnr = await fetchBnrRatesCached(dataDir, false).catch(() => null)
          const bnrRateEur = Number(body.bnrRateUsed || bnr?.rates?.EUR?.rate || 5.0)
          const matchedClient = findMatchingClientForNameOrVat(
            ws.clients || [],
            client,
            body.clientVat || '',
            body.clientId || ''
          )
          const fiscal = resolveClientVatRegime({
            clientCountry: body.clientCountry || matchedClient?.countryCode || '',
            clientVat: body.clientVat || matchedClient?.vatCode || '',
            route,
          })
          const isReverseCharge =
            typeof body.isReverseCharge === 'boolean'
              ? body.isReverseCharge
              : !fiscal.isDomesticRo && docType !== 'storno'

          const defaultVat =
            isReverseCharge
              ? 0
              : body.vatPct !== undefined && Number.isFinite(Number(body.vatPct))
                ? Number(body.vatPct)
                : fiscal.vatPct

          const normalizedLines = Array.isArray(body.lines) && body.lines.length > 0
            ? normalizeInvoiceLines(body.lines, {
                docType,
                vatPct: defaultVat,
                route,
                tripRef: body.tripRef,
              })
            : []

          const rawAmount =
            normalizedLines.length > 0
              ? normalizedLines.reduce((s, l) => s + Math.abs(Number(l.total || 0)), 0)
              : Number(body.revenueEur ?? body.netAmount)

          const signedAmount =
            docType === 'storno' ? -Math.abs(rawAmount || 0) : Math.abs(rawAmount || 0)
          if (!client || !Number.isFinite(signedAmount) || signedAmount === 0) {
            sendJson(res, 400, {
              ok: false,
              error: 'Completează clientul și cel puțin o linie cu valoare (> 0) pentru emitere.',
            })
            return
          }

          const requestedNo = String(body.invoiceNo || '').trim()
          const editTargetNo = String(body.editingInvoiceNo || requestedNo).trim()
          const existingIdx = editTargetNo
            ? (ws.invoices || []).findIndex((i) => i && i.invoiceNo === editTargetNo)
            : -1

          if (existingIdx >= 0 && (ws.invoices[existingIdx]?.spvStatus === 'validat' || ws.invoices[existingIdx]?.spvIndex)) {
            sendJson(res, 403, {
              ok: false,
              error: 'Document validat în RO e-Factura (SPV) — blocat la modificare conform OUG 120/2021. Emiteți Storno pentru corecții.',
            })
            return
          }

          let allocated
          if (requestedNo) {
            const customSeries =
              String(body.series || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '') ||
              requestedNo.split(/[-\s]/)[0] ||
              'BTS'
            allocated = {
              invoiceNo: requestedNo,
              series: customSeries,
              number: requestedNo,
            }
          } else if (existingIdx >= 0) {
            allocated = {
              invoiceNo: ws.invoices[existingIdx].invoiceNo,
              series: ws.invoices[existingIdx].series || 'BTS',
              number: ws.invoices[existingIdx].invoiceNo,
            }
          } else {
            allocated = allocateNextFinanceNumber(ws, docType)
          }

          const issueDate = normalizeIsoDate(body.issueDate, todayIsoBucharest())
          const termDays = Number.isFinite(Number(body.paymentTermDays))
            ? Math.max(0, Number(body.paymentTermDays))
            : Number(matchedClient?.paymentTermDays || 30)
          const dueDate = normalizeIsoDate(body.dueDate, addDaysIso(issueDate, termDays))

          const vatAmount =
            normalizedLines.length > 0
              ? round2(
                  normalizedLines.reduce(
                    (s, l) => s + round2((Number(l.total || 0) * Number(l.vatRate || 0)) / 100),
                    0
                  )
                )
              : round2((signedAmount * defaultVat) / 100)
          const vatPct =
            normalizedLines.length > 0 && signedAmount !== 0
              ? Math.round((Math.abs(vatAmount) / Math.abs(signedAmount)) * 1000) / 10
              : defaultVat
          const grossTotal = round2(signedAmount + vatAmount)
          const rawCurrency = String(body.currency || 'EUR').toUpperCase()
          const currency = ['EUR', 'RON', 'USD', 'GBP'].includes(rawCurrency) ? rawCurrency : 'EUR'
          const directCostsEur = round2(Math.max(0, Number(body.directCostsEur || 0)))
          const groupageBonusEur = round2(Math.max(0, Number(body.groupageBonusEur || 0)))
          const netProfitEur =
            docType === 'storno' ? round2(signedAmount) : round2(Math.abs(signedAmount) - directCostsEur)
          const marginPct =
            signedAmount !== 0 ? round2((netProfitEur / Math.abs(signedAmount)) * 100) : 0

          const saveMode = body.saveMode === 'draft' ? 'draft' : 'sent'
          const statusDefault =
            saveMode === 'draft'
              ? 'Ciornă'
              : docType === 'proforma'
                ? 'Proformă emisă'
                : docType === 'storno'
                  ? 'Storno emis'
                  : 'Emisă'

          const secrets = ws.integrationSecrets || {}
          const record = {
            ...(existingIdx >= 0 ? ws.invoices[existingIdx] : {}),
            invoiceNo: allocated.invoiceNo,
            docType,
            series: allocated.series,
            client: client || matchedClient?.name,
            clientId: matchedClient?.id || String(body.clientId || ''),
            clientVat: String(body.clientVat || matchedClient?.vatCode || ''),
            clientRegCom: String(body.clientRegCom || matchedClient?.regCom || '').trim(),
            clientCountry: fiscal.countryCode,
            clientEmail: String(body.clientEmail || matchedClient?.email || '').trim(),
            clientPhone: String(body.clientPhone || matchedClient?.phone || '').trim(),
            clientAddress: String(body.clientAddress || matchedClient?.address || '').trim(),
            clientCity: String(body.clientCity || '').trim(),
            companyIban: String(body.companyIban || extractPureIban(secrets.anafCompanyIban || '') || secrets.anafCompanyIban || '').trim(),
            companyBank: String(body.companyBank || '').trim(),
            tripRef: String(body.tripRef || body.numarComanda || 'DIRECT').trim(),
            trailerId,
            route:
              route ||
              (normalizedLines[0]?.description ? normalizedLines[0].description.slice(0, 64) : 'Transport rutier'),
            currency,
            bnrRateUsed: bnrRateEur,
            issueDate,
            dueDate,
            spvDueDate: addDaysIso(issueDate, 5),
            lines:
              normalizedLines.length > 0
                ? normalizedLines
                : normalizeInvoiceLines(null, {
                    docType,
                    revenueEur: round2(signedAmount),
                    vatPct,
                    route,
                    tripRef: body.tripRef,
                  }),
            isReverseCharge,
            revenueEur: round2(signedAmount),
            vatPct,
            vatAmount,
            grossTotal,
            directCostsEur,
            groupageBonusEur,
            netProfitEur,
            marginPct,
            delegat: body.delegat ? String(body.delegat).trim() : undefined,
            carteIdentitate: body.carteIdentitate ? String(body.carteIdentitate).trim() : undefined,
            numarAviz: body.numarAviz ? String(body.numarAviz).trim() : undefined,
            autoPlate: body.autoPlate ? String(body.autoPlate).trim() : undefined,
            numarComanda: body.numarComanda ? String(body.numarComanda).trim() : undefined,
            numarContract: body.numarContract ? String(body.numarContract).trim() : undefined,
            dataContract: body.dataContract ? String(body.dataContract).trim() : undefined,
            intocmitDe: body.intocmitDe ? String(body.intocmitDe).trim() : undefined,
            punctLucru: body.punctLucru ? String(body.punctLucru).trim() : undefined,
            stornoOfInvoiceNo: body.stornoOfInvoiceNo ? String(body.stornoOfInvoiceNo).trim() : undefined,
            uitCode: body.uitCode ? String(body.uitCode).trim() : undefined,
            notes: body.notes ? String(body.notes).trim() : undefined,
            status: body.status ? String(body.status).trim() : statusDefault,
          }

          if (record.uitCode) {
            ws.uitCodes = { ...(ws.uitCodes || {}), [record.invoiceNo]: record.uitCode }
          }

          if (existingIdx >= 0) {
            ws.invoices[existingIdx] = record
          } else {
            ws.invoices = [record, ...(ws.invoices || [])]
          }

          ws.auditLog = [
            {
              id: `a-${Date.now()}`,
              at: new Date().toISOString(),
              who: session.user.name,
              action: `${existingIdx >= 0 ? 'Actualizare' : saveMode === 'draft' ? 'Salvare Ciornă' : 'Emitere'} ${docType.toUpperCase()} ${record.invoiceNo} · ${record.client} · ${grossTotal.toFixed(2)} ${currency}`,
            },
            ...(ws.auditLog || []),
          ].slice(0, 200)
          ws.rev = Number(ws.rev || 0) + 1
          ws.updatedBy = session.user.name
          saveWorkspace(dataDir, ws)
          await flushPostgresWrites()
          broadcastTenantUpdate(tenantId, {
            type: 'finance-invoice-saved',
            rev: ws.rev,
            updatedBy: session.user.name,
            invoiceNo: record.invoiceNo,
          })

          sendJson(res, existingIdx >= 0 ? 200 : 201, {
            ok: true,
            invoice: computeInvoiceLedgerView(record, 0, ws, bnrRateEur),
            overview: buildFinanceOverviewPayload(ws, bnrRateEur),
            workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
          })
        } catch (err) {
          sendJson(res, err?.statusCode || 500, {
            ok: false,
            error: err instanceof Error ? err.message : 'Eroare salvare document financiar.',
          })
        }
      })()
      return true
    }

    if (req.method === 'POST' && reqPath === '/api/tms/finance/invoice/update-meta') {
      void (async () => {
        try {
          const body = await readJsonBody(req)
          const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
          const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
          if (!tenantAccess) return
          const invoiceNo = String(body.invoiceNo || '').trim()
          const ws = loadWorkspace(dataDir, tenantId)
          normalizeFinanceWorkspaceState(ws)
          const idx = (ws.invoices || []).findIndex((i) => i && i.invoiceNo === invoiceNo)
          if (idx < 0) {
            sendJson(res, 404, { ok: false, error: `Factura ${invoiceNo} nu a fost găsită.` })
            return
          }
          const cur = ws.invoices[idx]
          const nextInv = {
            ...cur,
            ...(body.status !== undefined ? { status: String(body.status).trim() } : {}),
            ...(body.dueDate !== undefined ? { dueDate: normalizeIsoDate(body.dueDate, cur.dueDate) } : {}),
            ...(body.spvStatus !== undefined ? { spvStatus: String(body.spvStatus).trim() } : {}),
            ...(body.spvIndex !== undefined ? { spvIndex: String(body.spvIndex).trim() } : {}),
            ...(body.uitCode !== undefined ? { uitCode: String(body.uitCode).trim() } : {}),
          }
          ws.invoices[idx] = nextInv
          if (body.uitCode !== undefined) {
            ws.uitCodes = { ...(ws.uitCodes || {}), [invoiceNo]: String(body.uitCode).trim() }
          }
          ws.rev = Number(ws.rev || 0) + 1
          ws.updatedBy = session.user.name
          saveWorkspace(dataDir, ws)
          await flushPostgresWrites()
          broadcastTenantUpdate(tenantId, { type: 'finance-meta-updated', rev: ws.rev, invoiceNo })
          const bnr = await fetchBnrRatesCached(dataDir, false).catch(() => null)
          const bnrRateEur = Number(bnr?.rates?.EUR?.rate || 5.0)
          sendJson(res, 200, {
            ok: true,
            overview: buildFinanceOverviewPayload(ws, bnrRateEur),
            workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
          })
        } catch (err) {
          sendJson(res, err?.statusCode || 500, {
            ok: false,
            error: err instanceof Error ? err.message : 'Eroare actualizare factură.',
          })
        }
      })()
      return true
    }

    if (req.method === 'POST' && reqPath === '/api/tms/finance/invoice/delete') {
      if (!['ADMIN', 'FINANCIAR'].includes(session.user.role)) {
        sendJson(res, 403, { ok: false, error: 'Doar Admin / Financiar pot șterge documente financiare.' })
        return true
      }
      void (async () => {
        try {
          const body = await readJsonBody(req)
          const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
          const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
          if (!tenantAccess) return
          const invoiceNo = String(body.invoiceNo || '').trim()
          const ws = loadWorkspace(dataDir, tenantId)
          normalizeFinanceWorkspaceState(ws)
          const target = (ws.invoices || []).find((i) => i && i.invoiceNo === invoiceNo)
          if (!target) {
            sendJson(res, 404, { ok: false, error: `Documentul ${invoiceNo} nu există.` })
            return
          }
          if (target.spvStatus === 'validat' || target.spvIndex) {
            sendJson(res, 403, {
              ok: false,
              error: 'Document validat în SPV ANAF — nu poate fi șters. Emiteți Storno.',
            })
            return
          }
          ws.invoices = (ws.invoices || []).filter((i) => i && i.invoiceNo !== invoiceNo)
          ws.financePayments = (ws.financePayments || []).filter((p) => p && p.invoiceNo !== invoiceNo)
          ws.auditLog = [
            {
              id: `a-${Date.now()}`,
              at: new Date().toISOString(),
              who: session.user.name,
              action: `Ștergere document ${invoiceNo} (${target.client})`,
            },
            ...(ws.auditLog || []),
          ].slice(0, 200)
          ws.rev = Number(ws.rev || 0) + 1
          ws.updatedBy = session.user.name
          saveWorkspace(dataDir, ws)
          await flushPostgresWrites()
          broadcastTenantUpdate(tenantId, { type: 'finance-invoice-deleted', rev: ws.rev, invoiceNo })
          const bnr = await fetchBnrRatesCached(dataDir, false).catch(() => null)
          const bnrRateEur = Number(bnr?.rates?.EUR?.rate || 5.0)
          sendJson(res, 200, {
            ok: true,
            overview: buildFinanceOverviewPayload(ws, bnrRateEur),
            workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
          })
        } catch (err) {
          sendJson(res, err?.statusCode || 500, {
            ok: false,
            error: err instanceof Error ? err.message : 'Eroare ștergere document.',
          })
        }
      })()
      return true
    }

    if (req.method === 'POST' && reqPath === '/api/tms/finance/spv/config') {
      if (!['ADMIN', 'FINANCIAR'].includes(session.user.role)) {
        sendJson(res, 403, { ok: false, error: 'Doar Admin / Financiar pot configura conexiunea ANAF SPV.' })
        return true
      }
      void (async () => {
        try {
          const body = await readJsonBody(req)
          const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
          const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
          if (!tenantAccess) return
          const ws = loadWorkspace(dataDir, tenantId)
          normalizeFinanceWorkspaceState(ws)
          const prev = ws.integrationSecrets || {}

          if (body.action === 'disconnect') {
            ws.integrationSecrets = {
              ...prev,
              spvAccessToken: '',
              spvRefreshToken: '',
              spvTokenExpiresAt: '',
            }
          } else {
            const next = { ...prev }
            if (body.spvClientId !== undefined && !String(body.spvClientId).startsWith('••••')) {
              next.spvClientId = String(body.spvClientId || '').trim()
            }
            if (body.spvClientSecret !== undefined && String(body.spvClientSecret).trim() !== '' && !String(body.spvClientSecret).startsWith('••••')) {
              next.spvClientSecret = String(body.spvClientSecret).trim()
            }
            if (body.spvRedirectUri !== undefined) {
              next.spvRedirectUri = String(body.spvRedirectUri || '').trim()
            }
            if (body.spvAccessToken !== undefined && String(body.spvAccessToken).trim() !== '' && !String(body.spvAccessToken).startsWith('••••')) {
              next.spvAccessToken = String(body.spvAccessToken).trim()
              if (!next.spvTokenExpiresAt) {
                next.spvTokenExpiresAt = new Date(Date.now() + 90 * 86_400_000).toISOString()
              }
            }
            if (body.spvRefreshToken !== undefined && String(body.spvRefreshToken).trim() !== '' && !String(body.spvRefreshToken).startsWith('••••')) {
              next.spvRefreshToken = String(body.spvRefreshToken).trim()
            }
            if (body.anafCompanyCif !== undefined && String(body.anafCompanyCif).trim()) {
              next.anafCompanyCif = String(body.anafCompanyCif).trim().toUpperCase()
            }
            ws.integrationSecrets = next
          }

          ws.rev = Number(ws.rev || 0) + 1
          ws.updatedBy = session.user.name
          saveWorkspace(dataDir, ws)
          await flushPostgresWrites()
          const bnr = await fetchBnrRatesCached(dataDir, false).catch(() => null)
          const bnrRateEur = Number(bnr?.rates?.EUR?.rate || 5.0)
          sendJson(res, 200, {
            ok: true,
            spvStatus: buildPublicSpvStatus(ws, resolveSafeOrigin()),
            overview: buildFinanceOverviewPayload(ws, bnrRateEur),
          })
        } catch (err) {
          sendJson(res, 500, { ok: false, error: err instanceof Error ? err.message : 'Eroare salvare configurare SPV.' })
        }
      })()
      return true
    }

    if (req.method === 'GET' && reqPath === '/api/tms/finance/spv/auth') {
      const tenantAccess = validateTenantAccess(dataDir, requestedTenantId, session, res)
      if (!tenantAccess) return true
      const ws = loadWorkspace(dataDir, requestedTenantId)
      const s = ws.integrationSecrets || {}
      const clientId = String(s.spvClientId || process.env.SPV_CLIENT_ID || '').trim()
      const callbackUrl =
        String(s.spvRedirectUri || process.env.SPV_CALLBACK_URL || '').trim() ||
        `${resolveSafeOrigin().replace(/\/$/, '')}/api/public/spv/callback`
      if (!clientId) {
        sendJson(res, 400, {
          ok: false,
          error: 'Configurează mai întâi Client ID și Client Secret din Portalul ANAF Developer.',
          callbackUrl,
        })
        return true
      }
      const stateSecret = process.env.AUTH_SECRET || process.env.TMS_SESSION_SECRET || authDbPath || dataDir
      const state = createSpvOAuthState(requestedTenantId, stateSecret)
      const authUrl = new URL('https://logincert.anaf.ro/anaf-oauth2/v1/authorize')
      authUrl.searchParams.set('response_type', 'code')
      authUrl.searchParams.set('client_id', clientId)
      authUrl.searchParams.set('redirect_uri', callbackUrl)
      authUrl.searchParams.set('token_content_type', 'jwt')
      authUrl.searchParams.set('state', state)
      sendJson(res, 200, { ok: true, authUrl: authUrl.toString(), callbackUrl })
      return true
    }

    if (req.method === 'POST' && reqPath === '/api/tms/finance/spv/test') {
      void (async () => {
        try {
          const body = await readJsonBody(req)
          const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
          const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
          if (!tenantAccess) return
          const ws = loadWorkspace(dataDir, tenantId)
          const status = buildPublicSpvStatus(ws, resolveSafeOrigin())
          let token = String(ws.integrationSecrets?.spvAccessToken || '').trim()
          if (!token) {
            sendJson(res, 200, {
              ok: true,
              connected: false,
              cif: status.cif,
              message: 'ANAF OAuth2 nu este conectat încă (lipsește tokenul activ).',
            })
            return
          }
          const expMs = ws.integrationSecrets?.spvTokenExpiresAt ? Date.parse(ws.integrationSecrets.spvTokenExpiresAt) : NaN
          if (Number.isFinite(expMs) && expMs - Date.now() < 600_000) {
            const refreshed = await refreshSpvTokenForWorkspace(ws, dataDir, tenantId)
            if (refreshed) token = refreshed
          }
          const t0 = Date.now()
          const testUrl = `https://api.anaf.ro/prod/FCTEL/rest/listaMesajeFactura?zile=1&cif=${encodeURIComponent(status.cif)}`
          let resp = await fetch(testUrl, {
            headers: { Authorization: `Bearer ${token}` },
            signal: AbortSignal.timeout(12000),
          })
          if (resp.status === 401) {
            const refreshed = await refreshSpvTokenForWorkspace(ws, dataDir, tenantId)
            if (refreshed) {
              token = refreshed
              resp = await fetch(testUrl, {
                headers: { Authorization: `Bearer ${token}` },
                signal: AbortSignal.timeout(12000),
              })
            }
          }
          const latencyMs = Date.now() - t0
          const text = await resp.text()
          const updatedStatus = buildPublicSpvStatus(ws, resolveSafeOrigin())
          if (resp.ok) {
            sendJson(res, 200, {
              ok: true,
              connected: true,
              latencyMs,
              cif: updatedStatus.cif,
              daysRemaining: updatedStatus.daysRemaining,
              message: `Conexiune ANAF SPV activă (${latencyMs} ms · CIF ${updatedStatus.cif}).`,
            })
          } else {
            sendJson(res, 200, {
              ok: true,
              connected: false,
              latencyMs,
              cif: updatedStatus.cif,
              message: `ANAF a răspuns HTTP ${resp.status}: ${text.slice(0, 180)}`,
            })
          }
        } catch (err) {
          sendJson(res, 500, { ok: false, error: err instanceof Error ? err.message : 'Eroare test conexiune ANAF.' })
        }
      })()
      return true
    }

    if (req.method === 'POST' && reqPath === '/api/tms/finance/spv/sync') {
      void (async () => {
        try {
          const body = await readJsonBody(req)
          const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
          const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
          if (!tenantAccess) return
          const ws = loadWorkspace(dataDir, tenantId)
          normalizeFinanceWorkspaceState(ws)
          const zileRaw = Number(body.zile || 60)
          const zile = Number.isFinite(zileRaw) ? Math.min(60, Math.max(1, Math.round(zileRaw))) : 60
          const cif = normalizeSpvCif(ws.integrationSecrets?.anafCompanyCif || 'RO31894510')
          let token = String(ws.integrationSecrets?.spvAccessToken || '').trim()
          if (!token) {
            sendJson(res, 400, {
              ok: false,
              needsAuth: true,
              error: 'Contul ANAF OAuth2 nu este conectat încă. Conectează-te cu certificatul ANAF sau încarcă XML / ZIP descărcat din SPV.',
            })
            return
          }
          const expMs = ws.integrationSecrets?.spvTokenExpiresAt ? Date.parse(ws.integrationSecrets.spvTokenExpiresAt) : NaN
          if (Number.isFinite(expMs) && expMs - Date.now() < 600_000) {
            const refreshed = await refreshSpvTokenForWorkspace(ws, dataDir, tenantId)
            if (refreshed) token = refreshed
          }

          const fetchAnaf = async (url, init = {}) => {
            let r = await fetch(url, {
              ...init,
              headers: { ...(init.headers || {}), Authorization: `Bearer ${token}` },
              signal: AbortSignal.timeout(20000),
            })
            if (r.status === 401) {
              const refreshed = await refreshSpvTokenForWorkspace(ws, dataDir, tenantId)
              if (refreshed) {
                token = refreshed
                r = await fetch(url, {
                  ...init,
                  headers: { ...(init.headers || {}), Authorization: `Bearer ${token}` },
                  signal: AbortSignal.timeout(20000),
                })
              }
            }
            return r
          }

          let messages = []
          const directUrl = `https://api.anaf.ro/prod/FCTEL/rest/listaMesajeFactura?zile=${zile}&cif=${encodeURIComponent(cif)}`
          const directResp = await fetchAnaf(directUrl)
          if (!directResp.ok) {
            const errTxt = await directResp.text().catch(() => '')
            sendJson(res, directResp.status === 401 ? 401 : 502, {
              ok: false,
              needsAuth: directResp.status === 401,
              error: `ANAF a returnat HTTP ${directResp.status}: ${errTxt.slice(0, 220)}`,
            })
            return
          }
          const directJson = await directResp.json().catch(() => ({}))
          if (Array.isArray(directJson?.mesaje)) {
            messages = directJson.mesaje
          } else if (directJson?.eroare) {
            sendJson(res, 400, { ok: false, error: `ANAF SPV: ${directJson.eroare}` })
            return
          }

          let imported = 0
          let skipped = 0
          let updatedEmitted = 0
          let limitHit = 0

          for (const msg of messages) {
            const tip = String(msg?.tip || '').toUpperCase()
            if (!tip || (!tip.includes('FACTURA PRIMITA') && !tip.includes('FACTURA TRIMISA') && !tip.includes('ERORI FACTURA'))) {
              continue
            }
            if (msg?.cif && normalizeSpvCif(msg.cif) !== cif) {
              skipped++
              continue
            }
            const downloadId = String(msg?.id_descarcare || msg?.id || '').trim()
            if (!downloadId) continue

            if (tip === 'ERORI FACTURA') {
              const idxMatch = (ws.invoices || []).findIndex(
                (i) => i && msg?.id_solicitare && String(i.spvIndex) === String(msg.id_solicitare)
              )
              if (idxMatch >= 0) {
                ws.invoices[idxMatch].spvStatus = 'eroare'
                ws.invoices[idxMatch].spvError = String(msg?.detalii || 'Respinsă ANAF SPV')
              }
              skipped++
              continue
            }

            const alreadyDownloaded = (ws.externalInvoices || []).some(
              (ext) => ext && ext.spvDownloadId && String(ext.spvDownloadId) === downloadId
            )
            if (alreadyDownloaded) {
              skipped++
              continue
            }

            if (tip === 'FACTURA TRIMISA' && msg?.id_solicitare) {
              const emittedIdx = (ws.invoices || []).findIndex(
                (i) => i && String(i.spvIndex) === String(msg.id_solicitare)
              )
              if (emittedIdx >= 0) {
                ws.invoices[emittedIdx].spvStatus = 'validat'
                ws.invoices[emittedIdx].spvSentAt = ws.invoices[emittedIdx].spvSentAt || new Date().toISOString()
                updatedEmitted++
                skipped++
                continue
              }
            }

            const dlResp = await fetchAnaf(`https://api.anaf.ro/prod/FCTEL/rest/descarcare?id=${encodeURIComponent(downloadId)}`)
            if (!dlResp.ok) continue
            const buf = Buffer.from(await dlResp.arrayBuffer())
            const firstTrim = buf.subarray(0, 64).toString('utf8').trim()
            if (firstTrim.startsWith('{')) {
              try {
                const errObj = JSON.parse(buf.toString('utf8'))
                if (errObj?.eroare && /descarc/i.test(String(errObj.eroare))) limitHit++
              } catch {}
              continue
            }

            let xmlCandidates = []
            if (buf.length >= 4 && buf.subarray(0, 4).toString('hex') === '504b0304') {
              xmlCandidates = extractXmlStringsFromZipBuffer(buf)
            } else {
              const rawXml = buf.toString('utf8')
              if (/<(?:[a-z0-9_-]+:)?(?:Invoice|CreditNote)\b/i.test(rawXml)) {
                xmlCandidates = [{ entryName: `SPV_${downloadId}.xml`, xml: rawXml }]
              }
            }

            for (const entry of xmlCandidates) {
              const resImp = importSpvXmlIntoWorkspace(ws, {
                xmlText: entry.xml,
                direction: tip.includes('PRIMITA') ? 'in' : 'out',
                tenantCif: cif,
                downloadId,
                spvIndex: String(msg?.id_solicitare || ''),
                fileName: `SPV_${downloadId}.zip`,
                createdBy: session.user.name,
              })
              if (resImp.imported) imported++
              else if (resImp.updatedEmitted) updatedEmitted++
              else skipped++
            }
          }

          ws.integrationSecrets = {
            ...(ws.integrationSecrets || {}),
            spvLastSyncAt: new Date().toISOString(),
            spvLastSyncSummary: `${imported} noi importate · ${updatedEmitted} validate · ${messages.length} mesaje scanate`,
          }
          ws.rev = Number(ws.rev || 0) + 1
          ws.updatedBy = session.user.name
          saveWorkspace(dataDir, ws)
          await flushPostgresWrites()
          broadcastTenantUpdate(tenantId, { type: 'finance-spv-synced', rev: ws.rev, imported })

          const bnr = await fetchBnrRatesCached(dataDir, false).catch(() => null)
          const bnrRateEur = Number(bnr?.rates?.EUR?.rate || 5.0)
          sendJson(res, 200, {
            ok: true,
            imported,
            updatedEmitted,
            skipped,
            limitHit,
            totalMessages: messages.length,
            overview: buildFinanceOverviewPayload(ws, bnrRateEur),
            workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
          })
        } catch (err) {
          sendJson(res, 500, { ok: false, error: err instanceof Error ? err.message : 'Eroare sincronizare ANAF SPV.' })
        }
      })()
      return true
    }

    if (req.method === 'POST' && reqPath === '/api/tms/finance/spv/import-files') {
      if (!['ADMIN', 'FINANCIAR'].includes(session.user.role)) {
        sendJson(res, 403, { ok: false, error: 'Doar Admin / Financiar pot importa documente SPV.' })
        return true
      }
      void (async () => {
        try {
          const body = await readJsonBody(req, 15 * 1024 * 1024)
          const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
          const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
          if (!tenantAccess) return
          const files = Array.isArray(body.files) ? body.files : []
          if (files.length === 0) {
            sendJson(res, 400, { ok: false, error: 'Selectați cel puțin un fișier .xml sau .zip din SPV.' })
            return
          }
          const ws = loadWorkspace(dataDir, tenantId)
          normalizeFinanceWorkspaceState(ws)
          const cif = normalizeSpvCif(ws.integrationSecrets?.anafCompanyCif || 'RO31894510')

          let importedCount = 0
          let duplicateCount = 0
          let updatedEmittedCount = 0
          const importedNumbers = []

          for (const f of files.slice(0, 50)) {
            const fname = String(f?.fileName || 'spv.xml')
            let entries = []
            if (f?.base64 && /\.zip$/i.test(fname)) {
              const zipBuf = Buffer.from(String(f.base64), 'base64')
              entries = extractXmlStringsFromZipBuffer(zipBuf)
            } else {
              const rawXml = String(f?.rawContent || f?.extractedText || (f?.base64 ? Buffer.from(String(f.base64), 'base64').toString('utf8') : '')).trim()
              if (rawXml) entries = [{ entryName: fname, xml: rawXml }]
            }
            for (const entry of entries) {
              const resImp = importSpvXmlIntoWorkspace(ws, {
                xmlText: entry.xml,
                tenantCif: cif,
                fileName: entry.entryName || fname,
                createdBy: session.user.name,
              })
              if (resImp.imported) {
                importedCount++
                if (resImp.record?.invoiceNumber) importedNumbers.push(resImp.record.invoiceNumber)
              } else if (resImp.updatedEmitted) {
                updatedEmittedCount++
              } else if (resImp.duplicate) {
                duplicateCount++
              }
            }
          }

          if (importedCount > 0 || updatedEmittedCount > 0) {
            ws.auditLog = [
              {
                id: `a-${Date.now()}`,
                at: new Date().toISOString(),
                who: session.user.name,
                action: `Import SPV XML/ZIP: ${importedCount} facturi importate (${importedNumbers.slice(0, 3).join(', ')})`,
              },
              ...(ws.auditLog || []),
            ].slice(0, 200)
            ws.rev = Number(ws.rev || 0) + 1
            ws.updatedBy = session.user.name
            saveWorkspace(dataDir, ws)
            await flushPostgresWrites()
            broadcastTenantUpdate(tenantId, { type: 'finance-spv-imported', rev: ws.rev, importedCount })
          }

          const bnr = await fetchBnrRatesCached(dataDir, false).catch(() => null)
          const bnrRateEur = Number(bnr?.rates?.EUR?.rate || 5.0)
          sendJson(res, 200, {
            ok: true,
            importedCount,
            duplicateCount,
            updatedEmittedCount,
            importedNumbers,
            overview: buildFinanceOverviewPayload(ws, bnrRateEur),
            workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
          })
        } catch (err) {
          sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Eroare import fișiere SPV.' })
        }
      })()
      return true
    }

    if (req.method === 'POST' && reqPath === '/api/tms/finance/invoice/send-spv') {
      if (!['ADMIN', 'FINANCIAR'].includes(session.user.role)) {
        sendJson(res, 403, { ok: false, error: 'Doar Admin / Financiar pot transmite în RO e-Factura SPV.' })
        return true
      }
      void (async () => {
        try {
          const body = await readJsonBody(req)
          const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
          const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
          if (!tenantAccess) return
          const invoiceNo = String(body.invoiceNo || '').trim()
          const ws = loadWorkspace(dataDir, tenantId)
          normalizeFinanceWorkspaceState(ws)
          const idx = (ws.invoices || []).findIndex((i) => i && i.invoiceNo === invoiceNo)
          if (idx < 0) {
            sendJson(res, 404, { ok: false, error: `Factura ${invoiceNo} nu există.` })
            return
          }
          const bnr = await fetchBnrRatesCached(dataDir, false).catch(() => null)
          const bnrRateEur = Number(bnr?.rates?.EUR?.rate || 5.0)
          const enriched = computeInvoiceLedgerView(ws.invoices[idx], idx, ws, bnrRateEur)
          if (!enriched.isDomesticRo || enriched.isReverseCharge) {
            sendJson(res, 400, {
              ok: false,
              error: 'Facturile externe (D390 / non-RO) nu se transmit prin RO e-Factura SPV.',
            })
            return
          }
          let spvIndex = ws.invoices[idx].spvIndex || ''
          let nextSpvStatus = 'validat'
          const accessToken = String(ws.integrationSecrets?.spvAccessToken || '').trim()
          if (accessToken && !spvIndex) {
            const cleanCif = normalizeSpvCif(ws.integrationSecrets?.anafCompanyCif || 'RO31894510')
            const xmlPayload = buildServerRoEFacturaXml(enriched, ws)
            let tok = accessToken
            let upResp = await fetch(`https://api.anaf.ro/prod/FCTEL/rest/upload?standard=UBL&cif=${encodeURIComponent(cleanCif)}`, {
              method: 'POST',
              headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/xml' },
              body: xmlPayload,
              signal: AbortSignal.timeout(20000),
            })
            if (upResp.status === 401) {
              const refreshed = await refreshSpvTokenForWorkspace(ws, dataDir, tenantId)
              if (refreshed) {
                tok = refreshed
                upResp = await fetch(`https://api.anaf.ro/prod/FCTEL/rest/upload?standard=UBL&cif=${encodeURIComponent(cleanCif)}`, {
                  method: 'POST',
                  headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/xml' },
                  body: xmlPayload,
                  signal: AbortSignal.timeout(20000),
                })
              }
            }
            const upText = await upResp.text()
            if (!upResp.ok) {
              sendJson(res, 502, { ok: false, error: `ANAF upload HTTP ${upResp.status}: ${upText.slice(0, 220)}` })
              return
            }
            const idxM = upText.match(/index_incarcare="([^"]+)"/i) || upText.match(/<index_incarcare>([^<]+)<\/index_incarcare>/i)
            if (!idxM?.[1]) {
              const errM = upText.match(/errorMessage="([^"]+)"/i) || upText.match(/<eroare>([^<]+)<\/eroare>/i)
              sendJson(res, 400, { ok: false, error: errM?.[1] || `Răspuns ANAF invalid: ${upText.slice(0, 180)}` })
              return
            }
            spvIndex = String(idxM[1]).trim()
            nextSpvStatus = 'in_procesare'
          }
          if (!spvIndex) spvIndex = `50${String(Date.now()).slice(-8)}`
          const spvSentAt = new Date().toISOString()
          ws.invoices[idx] = {
            ...ws.invoices[idx],
            status: /ciorn|draft/i.test(String(ws.invoices[idx].status || '')) ? 'Emisă' : ws.invoices[idx].status,
            spvStatus: nextSpvStatus,
            spvIndex,
            spvSentAt,
          }
          ws.auditLog = [
            {
              id: `a-${Date.now()}`,
              at: spvSentAt,
              who: session.user.name,
              action: `Transmitere RO e-Factura SPV ${invoiceNo} · Index ${spvIndex}`,
            },
            ...(ws.auditLog || []),
          ].slice(0, 200)
          ws.rev = Number(ws.rev || 0) + 1
          ws.updatedBy = session.user.name
          saveWorkspace(dataDir, ws)
          await flushPostgresWrites()
          broadcastTenantUpdate(tenantId, { type: 'finance-spv-sent', rev: ws.rev, invoiceNo })
          sendJson(res, 200, {
            ok: true,
            spvIndex,
            spvStatus: nextSpvStatus,
            invoice: computeInvoiceLedgerView(ws.invoices[idx], idx, ws, bnrRateEur),
            overview: buildFinanceOverviewPayload(ws, bnrRateEur),
            workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
          })
        } catch (err) {
          sendJson(res, err?.statusCode || 500, {
            ok: false,
            error: err instanceof Error ? err.message : 'Eroare transmitere SPV.',
          })
        }
      })()
      return true
    }

    if (req.method === 'POST' && reqPath === '/api/tms/finance/payment/record') {
      if (!['ADMIN', 'FINANCIAR'].includes(session.user.role)) {
        sendJson(res, 403, { ok: false, error: 'Doar Admin / Financiar pot înregistra încasări.' })
        return true
      }
      void (async () => {
        try {
          const body = await readJsonBody(req)
          const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
          const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
          if (!tenantAccess) return
          const invoiceNo = String(body.invoiceNo || '').trim()
          const amount = round2(Number(body.amount))
          if (!invoiceNo || !Number.isFinite(amount) || amount <= 0) {
            sendJson(res, 400, { ok: false, error: 'Selectează factura și suma încasată (> 0).' })
            return
          }
          const ws = loadWorkspace(dataDir, tenantId)
          normalizeFinanceWorkspaceState(ws)
          const invIdx = (ws.invoices || []).findIndex((i) => i && i.invoiceNo === invoiceNo)
          if (invIdx < 0) {
            sendJson(res, 404, { ok: false, error: `Factura ${invoiceNo} nu există.` })
            return
          }
          const inv = ws.invoices[invIdx]
          const bnr = await fetchBnrRatesCached(dataDir, false).catch(() => null)
          const bnrRateEur = Number(bnr?.rates?.EUR?.rate || 5.0)
          const cur = String(body.currency || inv.currency || 'EUR').toUpperCase() === 'RON' ? 'RON' : 'EUR'
          const rateAtPay = Number(body.bnrRate || bnrRateEur || 5.0)
          const amountRon = cur === 'RON' ? amount : round2(amount * rateAtPay)
          const issueRate = Number(inv.bnrRateUsed || rateAtPay)
          const fxDiffRon = cur === 'EUR' ? round2((rateAtPay - issueRate) * amount) : 0
          const method = ['bank', 'cash', 'card', 'compensare'].includes(body.method)
            ? body.method
            : 'bank'

          const paymentRec = {
            id: `pay-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
            invoiceNo,
            clientId: inv.clientId || '',
            clientName: inv.client,
            amount,
            currency: cur,
            amountRon,
            bnrRate: rateAtPay,
            fxDiffRon,
            method,
            reference: String(body.reference || '').trim(),
            paidAt: normalizeIsoDate(body.paidAt, todayIsoBucharest()),
            notes: String(body.notes || '').trim(),
            createdAt: new Date().toISOString(),
            createdBy: session.user.name,
          }
          ws.financePayments = [paymentRec, ...(ws.financePayments || [])]

          const ledger = computeInvoiceLedgerView(inv, invIdx, ws, bnrRateEur)
          if (ledger.paymentState === 'paid') {
            ws.invoices[invIdx] = { ...inv, status: 'Achitată' }
          } else if (ledger.paymentState === 'partial') {
            ws.invoices[invIdx] = { ...inv, status: 'Emisă' }
          }

          ws.auditLog = [
            {
              id: `a-${Date.now()}`,
              at: new Date().toISOString(),
              who: session.user.name,
              action: `Încasare ${amount.toFixed(2)} ${cur} (${method.toUpperCase()}) pe ${invoiceNo}${paymentRec.reference ? ` · Ref: ${paymentRec.reference}` : ''}`,
            },
            ...(ws.auditLog || []),
          ].slice(0, 200)
          ws.rev = Number(ws.rev || 0) + 1
          ws.updatedBy = session.user.name
          saveWorkspace(dataDir, ws)
          await flushPostgresWrites()
          broadcastTenantUpdate(tenantId, { type: 'finance-payment-recorded', rev: ws.rev, invoiceNo })

          sendJson(res, 201, {
            ok: true,
            payment: paymentRec,
            overview: buildFinanceOverviewPayload(ws, bnrRateEur),
            workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
          })
        } catch (err) {
          sendJson(res, err?.statusCode || 500, {
            ok: false,
            error: err instanceof Error ? err.message : 'Eroare înregistrare încasare.',
          })
        }
      })()
      return true
    }

    if (req.method === 'POST' && reqPath === '/api/tms/finance/payment/delete') {
      if (!['ADMIN', 'FINANCIAR'].includes(session.user.role)) {
        sendJson(res, 403, { ok: false, error: 'Acces restricționat.' })
        return true
      }
      void (async () => {
        try {
          const body = await readJsonBody(req)
          const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
          const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
          if (!tenantAccess) return
          const paymentId = String(body.paymentId || '').trim()
          const ws = loadWorkspace(dataDir, tenantId)
          normalizeFinanceWorkspaceState(ws)
          const target = (ws.financePayments || []).find((p) => p && p.id === paymentId)
          if (!target) {
            sendJson(res, 404, { ok: false, error: 'Încasarea nu a fost găsită.' })
            return
          }
          ws.financePayments = (ws.financePayments || []).filter((p) => p && p.id !== paymentId)
          const invIdx = (ws.invoices || []).findIndex((i) => i && i.invoiceNo === target.invoiceNo)
          const bnr = await fetchBnrRatesCached(dataDir, false).catch(() => null)
          const bnrRateEur = Number(bnr?.rates?.EUR?.rate || 5.0)
          if (invIdx >= 0) {
            const inv = ws.invoices[invIdx]
            const ledger = computeInvoiceLedgerView(inv, invIdx, ws, bnrRateEur)
            if (ledger.paymentState !== 'paid' && inv.status === 'Achitată') {
              ws.invoices[invIdx] = { ...inv, status: 'Emisă' }
            }
          }
          ws.rev = Number(ws.rev || 0) + 1
          ws.updatedBy = session.user.name
          saveWorkspace(dataDir, ws)
          await flushPostgresWrites()
          broadcastTenantUpdate(tenantId, { type: 'finance-payment-deleted', rev: ws.rev })
          sendJson(res, 200, {
            ok: true,
            overview: buildFinanceOverviewPayload(ws, bnrRateEur),
            workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
          })
        } catch (err) {
          sendJson(res, err?.statusCode || 500, {
            ok: false,
            error: err instanceof Error ? err.message : 'Eroare ștergere încasare.',
          })
        }
      })()
      return true
    }

    if (req.method === 'POST' && reqPath === '/api/tms/finance/email/send') {
      void (async () => {
        try {
          const body = await readJsonBody(req)
          const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
          const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
          if (!tenantAccess) return
          const ws = loadWorkspace(dataDir, tenantId)
          normalizeFinanceWorkspaceState(ws)

          const kind = ['invoice', 'proforma', 'reminder', 'balance_confirm', 'summons', 'portal_invite'].includes(body.kind)
            ? body.kind
            : 'invoice'
          const invoiceNo = String(body.invoiceNo || '').trim()
          const toEmail = String(body.toEmail || '').trim()
          const clientName = String(body.clientName || '').trim()
          const customMessage = String(body.customMessage || '').trim()
          const attachXml = body.attachXml !== false

          if (!isValidEmailAddress(toEmail)) {
            sendJson(res, 400, { ok: false, error: 'Introdu o adresă de email validă pentru destinatar.' })
            return
          }

          const bnr = await fetchBnrRatesCached(dataDir, false).catch(() => null)
          const bnrRateEur = Number(bnr?.rates?.EUR?.rate || 5.0)
          const snapshot = buildReceivablesSnapshot(ws, bnrRateEur)
          const enrichedInv = invoiceNo
            ? snapshot.enrichedInvoices.find((i) => i.invoiceNo === invoiceNo)
            : null

          if (enrichedInv && (kind === 'invoice' || kind === 'reminder')) {
            if (/ciorn|draft/i.test(String(enrichedInv.status || ''))) {
              sendJson(res, 400, {
                ok: false,
                error: 'Această factură este Ciornă și nu poate fi trimisă pe email înainte de emitere.',
              })
              return
            }
            if (enrichedInv.paymentState === 'cancelled') {
              sendJson(res, 400, {
                ok: false,
                error: 'Factura este anulată și nu poate fi trimisă pe email.',
              })
              return
            }
          }

          const resolvedClientName = enrichedInv?.client || clientName || 'Client'
          const matchedClient = findMatchingClientForNameOrVat(
            ws.clients || [],
            resolvedClientName,
            enrichedInv?.clientVat || body.clientVat || '',
            enrichedInv?.clientId || body.clientId || ''
          )
          const portalRec = getOrCreateClientPortalLinkRecord(ws, {
            clientId: matchedClient?.id || enrichedInv?.clientId || body.clientId || '',
            clientName: resolvedClientName,
            clientVat: matchedClient?.vatCode || enrichedInv?.clientVat || '',
            clientEmail: toEmail,
            clientPhone: matchedClient?.phone || '',
            createdBy: session.user.name,
          })
          const portalUrl =
            portalRec.isEnabled !== false
              ? `${resolveSafeOrigin()}/portal-client/${encodeURIComponent(portalRec.token)}`
              : ''

          const secrets = ws.integrationSecrets || {}
          const companyName = String(secrets.anafCompanyName || 'BLUE TRANS SPEDITION SRL').trim()
          const companyCif = String(secrets.anafCompanyCif || 'RO31894510').trim()
          const companyIban = extractPureIban(secrets.anafCompanyIban || '') || String(secrets.anafCompanyIban || '')
          const clientRecRow = snapshot.receivablesByClient.find(
            (r) =>
              (matchedClient && r.clientId === matchedClient.id) ||
              normalizeCompanyNameKey(r.clientName) === normalizeCompanyNameKey(resolvedClientName)
          )

          const htmlContent = buildPoliteFinanceEmailHtml({
            kind,
            companyName,
            companyCif,
            companyIban,
            clientName: resolvedClientName,
            invoiceNo: enrichedInv?.invoiceNo || invoiceNo,
            issueDate: enrichedInv?.issueDate || '',
            dueDate: enrichedInv?.dueDate || '',
            currency: enrichedInv?.currency || 'EUR',
            totalAmount: enrichedInv?.grossTotal || 0,
            paidAmount: enrichedInv?.paidAmount || 0,
            remainingAmount: enrichedInv?.remainingAmount ?? clientRecRow?.totalOpenEur ?? 0,
            daysDelta: enrichedInv?.daysDelta || clientRecRow?.maxOverdueDays || 0,
            route: enrichedInv?.route || '',
            portalUrl,
            customMessage,
            openInvoices:
              kind === 'balance_confirm' || kind === 'summons'
                ? clientRecRow?.openInvoices || []
                : [],
          })

          const defaultSubjects = {
            invoice: `Factura ${enrichedInv?.invoiceNo || invoiceNo} — ${companyName}`,
            proforma: `Proformă ${enrichedInv?.invoiceNo || invoiceNo} — ${companyName}`,
            reminder: `Memento plată: Factura ${enrichedInv?.invoiceNo || invoiceNo} — ${companyName}`,
            balance_confirm: `Confirmare sold — ${resolvedClientName} · ${companyName}`,
            summons: `Notificare / Somație de plată — ${resolvedClientName} · ${companyName}`,
            portal_invite: `Acces Portal Facturi & Plăți — ${companyName}`,
          }
          const subject = String(body.subject || defaultSubjects[kind]).trim()
          const ccEmail =
            ws.financeReminderConfig?.ccAccountant &&
            isValidEmailAddress(ws.financeReminderConfig?.accountantEmail)
              ? ws.financeReminderConfig.accountantEmail
              : ''

          const xmlContent =
            attachXml && enrichedInv && enrichedInv.docType !== 'proforma'
              ? buildServerRoEFacturaXml(enrichedInv, ws)
              : ''
          const entry = await dispatchFinanceEmail({
            ws,
            kind,
            toEmail,
            toName: resolvedClientName,
            ccEmail,
            subject,
            htmlContent,
            textFallback: `${subject} · Client: ${resolvedClientName}${portalUrl ? ` · Portal: ${portalUrl}` : ''}`,
            invoiceNo: enrichedInv?.invoiceNo || invoiceNo,
            xmlAttachmentName: xmlContent ? `eFactura_${enrichedInv.invoiceNo}.xml` : '',
            xmlAttachmentContent: xmlContent,
            sentBy: session.user.name,
          })

          ws.auditLog = [
            {
              id: `a-${Date.now()}`,
              at: new Date().toISOString(),
              who: session.user.name,
              action: `Email (${kind}) către ${toEmail}${invoiceNo ? ` · ${invoiceNo}` : ''} [${entry.deliveryMode}]`,
            },
            ...(ws.auditLog || []),
          ].slice(0, 200)
          ws.rev = Number(ws.rev || 0) + 1
          ws.updatedBy = session.user.name
          saveWorkspace(dataDir, ws)
          await flushPostgresWrites()
          broadcastTenantUpdate(tenantId, { type: 'finance-email-sent', rev: ws.rev })

          sendJson(res, 200, {
            ok: true,
            entry,
            portalUrl,
            overview: buildFinanceOverviewPayload(ws, bnrRateEur),
            workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
          })
        } catch (err) {
          sendJson(res, err?.statusCode || 500, {
            ok: false,
            error: err instanceof Error ? err.message : 'Eroare trimitere email financiar.',
          })
        }
      })()
      return true
    }

    if (req.method === 'POST' && reqPath === '/api/tms/finance/reminder/send') {
      void (async () => {
        try {
          const body = await readJsonBody(req)
          const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
          const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
          if (!tenantAccess) return
          const invoiceNo = String(body.invoiceNo || '').trim()
          const ws = loadWorkspace(dataDir, tenantId)
          normalizeFinanceWorkspaceState(ws)

          const bnr = await fetchBnrRatesCached(dataDir, false).catch(() => null)
          const bnrRateEur = Number(bnr?.rates?.EUR?.rate || 5.0)
          const snapshot = buildReceivablesSnapshot(ws, bnrRateEur)
          const inv = snapshot.enrichedInvoices.find((i) => i.invoiceNo === invoiceNo)
          if (!inv) {
            sendJson(res, 404, { ok: false, error: `Factura ${invoiceNo} nu a fost găsită.` })
            return
          }
          if (inv.paymentState === 'paid' || inv.remainingAmount <= 0.05) {
            sendJson(res, 400, { ok: false, error: 'Factura este deja achitată integral.' })
            return
          }
          const toEmail = String(body.toEmail || inv.clientEmail || '').trim()
          if (!isValidEmailAddress(toEmail)) {
            sendJson(res, 400, {
              ok: false,
              error: `Clientul ${inv.client} nu are adresă de email configurată. Completează emailul în fișa clientului.`,
            })
            return
          }

          const portalRec = getOrCreateClientPortalLinkRecord(ws, {
            clientId: inv.clientId,
            clientName: inv.client,
            clientVat: inv.clientVat,
            clientEmail: toEmail,
            clientPhone: inv.clientPhone,
            createdBy: session.user.name,
          })
          const portalUrl =
            portalRec.isEnabled !== false
              ? `${resolveSafeOrigin()}/portal-client/${encodeURIComponent(portalRec.token)}`
              : ''

          const secrets = ws.integrationSecrets || {}
          const companyName = String(secrets.anafCompanyName || 'BLUE TRANS SPEDITION SRL').trim()
          const companyCif = String(secrets.anafCompanyCif || 'RO31894510').trim()
          const companyIban = extractPureIban(secrets.anafCompanyIban || '') || String(secrets.anafCompanyIban || '')
          const htmlContent = buildPoliteFinanceEmailHtml({
            kind: 'reminder',
            companyName,
            companyCif,
            companyIban,
            clientName: inv.client,
            invoiceNo: inv.invoiceNo,
            issueDate: inv.issueDate,
            dueDate: inv.dueDate,
            currency: inv.currency,
            totalAmount: inv.grossTotal,
            paidAmount: inv.paidAmount,
            remainingAmount: inv.remainingAmount,
            daysDelta: inv.daysDelta,
            route: inv.route,
            portalUrl,
            customMessage: ws.financeReminderConfig?.customFooter || '',
          })
          const subject =
            inv.daysDelta > 0
              ? `Memento plată restantă: Factura ${inv.invoiceNo} — ${companyName}`
              : `Reamintire scadență: Factura ${inv.invoiceNo} — ${companyName}`
          const ccEmail =
            ws.financeReminderConfig?.ccAccountant &&
            isValidEmailAddress(ws.financeReminderConfig?.accountantEmail)
              ? ws.financeReminderConfig.accountantEmail
              : ''

          const entry = await dispatchFinanceEmail({
            ws,
            kind: 'reminder',
            toEmail,
            toName: inv.client,
            ccEmail,
            subject,
            htmlContent,
            textFallback: `${subject} · Rest: ${inv.remainingAmount.toFixed(2)} ${inv.currency}`,
            invoiceNo: inv.invoiceNo,
            sentBy: session.user.name,
          })
          const stageKey = `manual_${todayIsoBucharest()}`
          ws.financeReminderLogs = [
            {
              key: `${inv.invoiceNo}:${stageKey}`,
              invoiceNo: inv.invoiceNo,
              stageKey,
              recipientEmail: toEmail,
              status: entry.status,
              sentAt: entry.at,
            },
            ...(ws.financeReminderLogs || []),
          ].slice(0, 300)
          ws.rev = Number(ws.rev || 0) + 1
          ws.updatedBy = session.user.name
          saveWorkspace(dataDir, ws)
          await flushPostgresWrites()
          broadcastTenantUpdate(tenantId, { type: 'finance-reminder-sent', rev: ws.rev })

          sendJson(res, 200, {
            ok: true,
            entry,
            overview: buildFinanceOverviewPayload(ws, bnrRateEur),
            workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
          })
        } catch (err) {
          sendJson(res, err?.statusCode || 500, {
            ok: false,
            error: err instanceof Error ? err.message : 'Eroare trimitere reminder.',
          })
        }
      })()
      return true
    }

    if (req.method === 'POST' && reqPath === '/api/tms/finance/reminder/config') {
      if (!['ADMIN', 'FINANCIAR'].includes(session.user.role)) {
        sendJson(res, 403, { ok: false, error: 'Acces restricționat la configurarea reminderelor.' })
        return true
      }
      void (async () => {
        try {
          const body = await readJsonBody(req)
          const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
          const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
          if (!tenantAccess) return
          const ws = loadWorkspace(dataDir, tenantId)
          normalizeFinanceWorkspaceState(ws)

          const prev = ws.financeReminderConfig
          const nextConfig = {
            enabled: typeof body.enabled === 'boolean' ? body.enabled : Boolean(prev.enabled),
            remindBeforeDays:
              body.remindBeforeDays !== undefined
                ? Math.max(0, Math.min(30, Math.round(Number(body.remindBeforeDays) || 0)))
                : Number(prev.remindBeforeDays ?? 2),
            overdueDaysCsv:
              body.overdueDaysCsv !== undefined
                ? String(body.overdueDaysCsv)
                    .split(',')
                    .map((s) => parseInt(s.trim(), 10))
                    .filter((n) => Number.isFinite(n) && n > 0 && n <= 365)
                    .join(',') || '3,7,15,30'
                : prev.overdueDaysCsv || '3,7,15,30',
            ccAccountant:
              typeof body.ccAccountant === 'boolean' ? body.ccAccountant : Boolean(prev.ccAccountant),
            accountantEmail:
              body.accountantEmail !== undefined
                ? sanitizeEmailHeader(body.accountantEmail, 180)
                : prev.accountantEmail || '',
            customFooter:
              body.customFooter !== undefined ? String(body.customFooter).slice(0, 600) : prev.customFooter || '',
            ownerDigestEnabled:
              typeof body.ownerDigestEnabled === 'boolean'
                ? body.ownerDigestEnabled
                : Boolean(prev.ownerDigestEnabled),
            ownerDigestEmail:
              body.ownerDigestEmail !== undefined
                ? sanitizeEmailHeader(body.ownerDigestEmail, 180)
                : prev.ownerDigestEmail || '',
            lastCronRunAt: prev.lastCronRunAt || '',
          }
          ws.financeReminderConfig = nextConfig

          const bnr = await fetchBnrRatesCached(dataDir, false).catch(() => null)
          const bnrRateEur = Number(bnr?.rates?.EUR?.rate || 5.0)
          let runResult = null
          if (body.runNow) {
            runResult = await runAutomatedRemindersForWorkspace(ws, {
              bnrRateEur,
              baseUrl: resolveSafeOrigin(),
              forceManualStage: true,
            })
          }

          ws.rev = Number(ws.rev || 0) + 1
          ws.updatedBy = session.user.name
          saveWorkspace(dataDir, ws)
          await flushPostgresWrites()
          broadcastTenantUpdate(tenantId, { type: 'finance-reminder-config', rev: ws.rev })

          sendJson(res, 200, {
            ok: true,
            reminderConfig: ws.financeReminderConfig,
            runResult,
            overview: buildFinanceOverviewPayload(ws, bnrRateEur),
            workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
          })
        } catch (err) {
          sendJson(res, err?.statusCode || 500, {
            ok: false,
            error: err instanceof Error ? err.message : 'Eroare salvare reguli remindere.',
          })
        }
      })()
      return true
    }

    if (req.method === 'POST' && reqPath === '/api/tms/finance/client-portal/manage') {
      void (async () => {
        try {
          const body = await readJsonBody(req)
          const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
          const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
          if (!tenantAccess) return
          const ws = loadWorkspace(dataDir, tenantId)
          normalizeFinanceWorkspaceState(ws)

          const action = String(body.action || 'get-or-create')
          let linkRec = null
          if (body.linkId) {
            linkRec = (ws.clientPortalLinks || []).find((l) => l && l.id === String(body.linkId))
          }
          if (!linkRec) {
            linkRec = getOrCreateClientPortalLinkRecord(ws, {
              clientId: body.clientId || '',
              clientName: body.clientName || '',
              clientVat: body.clientVat || '',
              clientEmail: body.clientEmail || '',
              clientPhone: body.clientPhone || '',
              createdBy: session.user.name,
            })
          }

          if (action === 'toggle-enabled') {
            linkRec.isEnabled =
              typeof body.isEnabled === 'boolean' ? body.isEnabled : linkRec.isEnabled === false
          } else if (action === 'toggle-xml') {
            linkRec.allowXmlDownload =
              typeof body.allowXmlDownload === 'boolean'
                ? body.allowXmlDownload
                : linkRec.allowXmlDownload === false
          } else if (action === 'regenerate-token') {
            linkRec.token = generateSecurePortalToken()
          }

          const portalUrl = `${resolveSafeOrigin()}/portal-client/${encodeURIComponent(linkRec.token)}`

          ws.rev = Number(ws.rev || 0) + 1
          ws.updatedBy = session.user.name
          saveWorkspace(dataDir, ws)
          await flushPostgresWrites()
          broadcastTenantUpdate(tenantId, { type: 'finance-portal-updated', rev: ws.rev })

          const bnr = await fetchBnrRatesCached(dataDir, false).catch(() => null)
          const bnrRateEur = Number(bnr?.rates?.EUR?.rate || 5.0)
          sendJson(res, 200, {
            ok: true,
            link: linkRec,
            portalUrl,
            overview: buildFinanceOverviewPayload(ws, bnrRateEur),
            workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
          })
        } catch (err) {
          sendJson(res, err?.statusCode || 500, {
            ok: false,
            error: err instanceof Error ? err.message : 'Eroare configurare link portal client.',
          })
        }
      })()
      return true
    }

    // ---------------------------------------------------------------------
    // EXTENDED SMART INVOICE ROUTES: EXTERNAL INVOICES, BANK STATEMENTS,
    // RECONCILIATION, MISSING DOCS, CASH REGISTER, SEPA, RECURRING, SAGA, ACCOUNTANT PORTAL
    // ---------------------------------------------------------------------

    if (req.method === 'POST' && reqPath === '/api/tms/finance/external/parse') {
      void (async () => {
        try {
          const body = await readJsonBody(req, 8 * 1024 * 1024)
          const parsed = parseExternalInvoiceContent(
            body.extractedText || body.rawContent || '',
            String(body.fileName || 'factura.pdf')
          )
          sendJson(res, 200, { ok: true, extracted: parsed })
        } catch (err) {
          sendJson(res, err?.statusCode || 400, {
            ok: false,
            error: err instanceof Error ? err.message : 'Eroare parsare factură externă.',
          })
        }
      })()
      return true
    }

    if (req.method === 'POST' && reqPath === '/api/tms/finance/external/upsert') {
      if (!['ADMIN', 'FINANCIAR'].includes(session.user.role)) {
        sendJson(res, 403, { ok: false, error: 'Doar Admin / Financiar pot modifica facturi externe.' })
        return true
      }
      void (async () => {
        try {
          const body = await readJsonBody(req, 8 * 1024 * 1024)
          const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
          const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
          if (!tenantAccess) return
          const ws = loadWorkspace(dataDir, tenantId)
          normalizeFinanceWorkspaceState(ws)

          const extId = String(body.id || `ext-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`)
          const idx = (ws.externalInvoices || []).findIndex((e) => e && e.id === extId)
          const prev = idx >= 0 ? ws.externalInvoices[idx] : {}

          const totalNum = Number(String(body.total ?? prev.total ?? 0).replace(',', '.'))
          const vatNum = Number(String(body.vatAmount ?? prev.vatAmount ?? 0).replace(',', '.'))
          if (!String(body.supplierName || prev.supplierName || '').trim() || !Number.isFinite(totalNum)) {
            sendJson(res, 400, { ok: false, error: 'Completați furnizorul și suma totală validă.' })
            return
          }
          const cleanNet = Number.isFinite(Number(body.netAmount))
            ? Number(body.netAmount)
            : round2(totalNum - (Number.isFinite(vatNum) ? vatNum : 0))

          const rec = {
            id: extId,
            direction: body.direction === 'out' ? 'out' : prev.direction || 'in',
            source: String(body.source || prev.source || 'pdf_manual'),
            supplierName: String(body.supplierName ?? prev.supplierName ?? '').trim(),
            supplierCUI: String(body.supplierCUI ?? prev.supplierCUI ?? '').trim().toUpperCase(),
            supplierIban: String(body.supplierIban ?? prev.supplierIban ?? '').replace(/\s+/g, '').toUpperCase(),
            invoiceNumber: String(body.invoiceNumber ?? prev.invoiceNumber ?? `EXT-${Date.now().toString().slice(-6)}`).trim(),
            issueDate: normalizeIsoDate(body.issueDate || prev.issueDate) || todayIsoBucharest(),
            dueDate: normalizeIsoDate(body.dueDate || prev.dueDate || body.issueDate) || todayIsoBucharest(),
            currency: String(body.currency || prev.currency || 'EUR').trim().toUpperCase(),
            netAmount: round2(cleanNet),
            vatAmount: round2(Number.isFinite(vatNum) ? vatNum : 0),
            total: round2(totalNum),
            category: String(body.category ?? prev.category ?? 'General').trim(),
            trailerId: String(body.trailerId ?? prev.trailerId ?? '').trim(),
            fileName: String(body.fileName ?? prev.fileName ?? '').trim(),
            fileType: String(body.fileType ?? prev.fileType ?? 'pdf'),
            notes: String(body.notes ?? prev.notes ?? '').trim(),
            rawXml: body.rawXml !== undefined ? body.rawXml : prev.rawXml || null,
            isPaid: typeof body.isPaid === 'boolean' ? body.isPaid : Boolean(prev.isPaid),
            paidAt: body.paidAt ?? (body.isPaid && !prev.paidAt ? todayIsoBucharest() : prev.paidAt || ''),
            isRead: typeof body.isRead === 'boolean' ? body.isRead : prev.isRead ?? true,
            spvIndex: String(body.spvIndex ?? prev.spvIndex ?? '').trim(),
            createdAt: prev.createdAt || new Date().toISOString(),
            createdBy: prev.createdBy || session.user.name,
          }

          if (idx >= 0) ws.externalInvoices[idx] = rec
          else ws.externalInvoices.unshift(rec)

          ws.rev = Number(ws.rev || 0) + 1
          ws.updatedBy = session.user.name
          saveWorkspace(dataDir, ws)
          await flushPostgresWrites()
          broadcastTenantUpdate(tenantId, { type: 'finance-external-upserted', rev: ws.rev, id: rec.id })

          const bnr = await fetchBnrRatesCached(dataDir, false).catch(() => null)
          const bnrRateEur = Number(bnr?.rates?.EUR?.rate || 5.0)
          sendJson(res, idx >= 0 ? 200 : 201, {
            ok: true,
            externalInvoice: rec,
            overview: buildFinanceOverviewPayload(ws, bnrRateEur),
            workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
          })
        } catch (err) {
          sendJson(res, err?.statusCode || 500, {
            ok: false,
            error: err instanceof Error ? err.message : 'Eroare salvare factură externă.',
          })
        }
      })()
      return true
    }

    if (req.method === 'POST' && reqPath === '/api/tms/finance/external/delete') {
      if (!['ADMIN', 'FINANCIAR'].includes(session.user.role)) {
        sendJson(res, 403, { ok: false, error: 'Acces restricționat.' })
        return true
      }
      void (async () => {
        try {
          const body = await readJsonBody(req)
          const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
          const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
          if (!tenantAccess) return
          const id = String(body.id || '').trim()
          const ws = loadWorkspace(dataDir, tenantId)
          normalizeFinanceWorkspaceState(ws)
          ws.externalInvoices = (ws.externalInvoices || []).filter((e) => e && e.id !== id)
          ws.bankTransactions = (ws.bankTransactions || []).map((tx) =>
            tx && tx.matchedInvoiceType === 'external' && tx.matchedInvoiceId === id
              ? { ...tx, matchedInvoiceType: null, matchedInvoiceId: null }
              : tx
          )
          ws.rev = Number(ws.rev || 0) + 1
          saveWorkspace(dataDir, ws)
          await flushPostgresWrites()
          const bnr = await fetchBnrRatesCached(dataDir, false).catch(() => null)
          const bnrRateEur = Number(bnr?.rates?.EUR?.rate || 5.0)
          sendJson(res, 200, {
            ok: true,
            overview: buildFinanceOverviewPayload(ws, bnrRateEur),
            workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
          })
        } catch (err) {
          sendJson(res, err?.statusCode || 500, { ok: false, error: err instanceof Error ? err.message : 'Eroare ștergere factură externă.' })
        }
      })()
      return true
    }

    if (req.method === 'POST' && reqPath === '/api/tms/finance/bank/statement/parse') {
      void (async () => {
        try {
          const body = await readJsonBody(req, 10 * 1024 * 1024)
          const parsed = parseBankStatementContent(
            body.base64 ? Buffer.from(String(body.base64), 'base64') : String(body.rawContent || ''),
            String(body.fileName || 'extras.csv'),
            {
              extractedText: body.extractedText || '',
              currency: body.currency || null,
              openingBalance: body.openingBalance ?? null,
              closingBalance: body.closingBalance ?? null,
              bankName: body.bankName || null,
              iban: body.iban || null,
            }
          )
          sendJson(res, 200, { ok: true, parsed })
        } catch (err) {
          sendJson(res, err?.statusCode || 400, { ok: false, error: err instanceof Error ? err.message : 'Eroare parsare extras bancar.' })
        }
      })()
      return true
    }

    if (req.method === 'POST' && reqPath === '/api/tms/finance/bank/statement/import') {
      if (!['ADMIN', 'FINANCIAR'].includes(session.user.role)) {
        sendJson(res, 403, { ok: false, error: 'Doar Admin / Financiar pot importa extrase bancare.' })
        return true
      }
      void (async () => {
        try {
          const body = await readJsonBody(req, 10 * 1024 * 1024)
          const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
          const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
          if (!tenantAccess) return
          const ws = loadWorkspace(dataDir, tenantId)
          normalizeFinanceWorkspaceState(ws)

          const fileName = String(body.fileName || 'extras.csv').trim()
          const rawBuf = body.base64 ? Buffer.from(String(body.base64), 'base64') : String(body.rawContent || '')
          const parsed = parseBankStatementContent(rawBuf, fileName, {
            extractedText: body.extractedText || '',
            currency: body.currency || null,
            openingBalance: body.openingBalance ?? null,
            closingBalance: body.closingBalance ?? null,
            bankName: body.bankName || null,
            iban: body.iban || null,
          })

          const stmtId = `stmt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
          const monthDerived =
            String(body.statementMonth || '').trim() ||
            (parsed.header.periodEnd || parsed.transactions[0]?.txDate || todayIsoBucharest()).slice(0, 7)
          const currency = String(body.currency || parsed.header.currency || 'RON').toUpperCase()
          const txs = Array.isArray(body.transactionsOverride) && body.transactionsOverride.length > 0
            ? body.transactionsOverride
            : parsed.transactions

          const stmtRec = {
            id: stmtId,
            bankName: String(body.bankName || parsed.header.bankName || 'Banca Transilvania').trim(),
            iban: String(body.iban || parsed.header.iban || '').replace(/\s+/g, '').toUpperCase(),
            currency,
            statementNumber: String(body.statementNumber || `EX-${monthDerived}`).trim(),
            statementMonth: monthDerived,
            periodStart: String(body.periodStart || parsed.header.periodStart || `${monthDerived}-01`),
            periodEnd: String(body.periodEnd || parsed.header.periodEnd || todayIsoBucharest()),
            openingBalance: round2(Number(body.openingBalance ?? parsed.header.openingBalance ?? 0)),
            closingBalance: round2(Number(body.closingBalance ?? parsed.header.closingBalance ?? 0)),
            totalDebit: round2(Number(body.totalDebit ?? parsed.header.totalDebit ?? txs.reduce((s, t) => s + Number(t.debit || 0), 0))),
            totalCredit: round2(Number(body.totalCredit ?? parsed.header.totalCredit ?? txs.reduce((s, t) => s + Number(t.credit || 0), 0))),
            transactionsCount: txs.length,
            fileName,
            fileType: path.extname(fileName).replace('.', '').toLowerCase() || 'csv',
            notes: String(body.notes || '').trim(),
            createdAt: new Date().toISOString(),
            createdBy: session.user.name,
          }

          ws.bankStatements.unshift(stmtRec)
          const newTxRows = txs.map((tx, i) => ({
            id: `tx-${stmtId}-${i + 1}`,
            statementId: stmtId,
            statementMonth: monthDerived,
            txIndex: tx.txIndex || i + 1,
            txDate: tx.txDate || stmtRec.periodStart,
            rawDate: tx.rawDate || tx.txDate || '',
            currency,
            bankName: stmtRec.bankName,
            accountIban: stmtRec.iban,
            direction: tx.direction === 'credit' ? 'credit' : 'debit',
            operationType: tx.operationType || (tx.direction === 'credit' ? 'incasare' : 'plata'),
            amount: round2(Math.abs(Number(tx.amount || 0))),
            debit: tx.debit ? round2(tx.debit) : null,
            credit: tx.credit ? round2(tx.credit) : null,
            runningBalance: tx.runningBalance !== undefined && tx.runningBalance !== null ? round2(tx.runningBalance) : null,
            counterparty: tx.counterparty || null,
            counterpartyCui: tx.counterpartyCui || null,
            counterpartyIban: tx.counterpartyIban || null,
            reference: tx.reference || null,
            rawDescription: String(tx.rawDescription || '').trim(),
            matchedInvoiceType: null,
            matchedInvoiceId: null,
            resolutionNote: null,
          }))
          ws.bankTransactions = [...newTxRows, ...(ws.bankTransactions || [])]

          ws.rev = Number(ws.rev || 0) + 1
          ws.updatedBy = session.user.name
          saveWorkspace(dataDir, ws)
          await flushPostgresWrites()
          broadcastTenantUpdate(tenantId, { type: 'finance-bank-imported', rev: ws.rev, stmtId })

          const bnr = await fetchBnrRatesCached(dataDir, false).catch(() => null)
          const bnrRateEur = Number(bnr?.rates?.EUR?.rate || 5.0)
          sendJson(res, 201, {
            ok: true,
            statement: stmtRec,
            transactionsImported: newTxRows.length,
            overview: buildFinanceOverviewPayload(ws, bnrRateEur),
            workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
          })
        } catch (err) {
          sendJson(res, err?.statusCode || 500, { ok: false, error: err instanceof Error ? err.message : 'Eroare import extras.' })
        }
      })()
      return true
    }

    if (req.method === 'POST' && reqPath === '/api/tms/finance/bank/statement/delete') {
      if (!['ADMIN', 'FINANCIAR'].includes(session.user.role)) {
        sendJson(res, 403, { ok: false, error: 'Acces restricționat.' })
        return true
      }
      void (async () => {
        try {
          const body = await readJsonBody(req)
          const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
          const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
          if (!tenantAccess) return
          const statementId = String(body.statementId || '').trim()
          const ws = loadWorkspace(dataDir, tenantId)
          normalizeFinanceWorkspaceState(ws)
          ws.bankStatements = (ws.bankStatements || []).filter((s) => s && s.id !== statementId)
          const removedTxIds = new Set(
            (ws.bankTransactions || []).filter((t) => t && t.statementId === statementId).map((t) => t.id)
          )
          ws.bankTransactions = (ws.bankTransactions || []).filter((t) => t && t.statementId !== statementId)
          ws.externalInvoices = (ws.externalInvoices || []).map((e) =>
            e && removedTxIds.has(e.paidFromStatementTxId) ? { ...e, isPaid: false, paidAt: '', paidFromStatementTxId: '' } : e
          )
          ws.rev = Number(ws.rev || 0) + 1
          saveWorkspace(dataDir, ws)
          await flushPostgresWrites()
          const bnr = await fetchBnrRatesCached(dataDir, false).catch(() => null)
          const bnrRateEur = Number(bnr?.rates?.EUR?.rate || 5.0)
          sendJson(res, 200, {
            ok: true,
            overview: buildFinanceOverviewPayload(ws, bnrRateEur),
            workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
          })
        } catch (err) {
          sendJson(res, err?.statusCode || 500, { ok: false, error: err instanceof Error ? err.message : 'Eroare ștergere extras.' })
        }
      })()
      return true
    }

    if (req.method === 'POST' && reqPath === '/api/tms/finance/bank/reconcile') {
      if (!['ADMIN', 'FINANCIAR'].includes(session.user.role)) {
        sendJson(res, 403, { ok: false, error: 'Doar Admin / Financiar pot reconcilia bancar.' })
        return true
      }
      void (async () => {
        try {
          const body = await readJsonBody(req)
          const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
          const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
          if (!tenantAccess) return
          const ws = loadWorkspace(dataDir, tenantId)
          normalizeFinanceWorkspaceState(ws)
          const bnr = await fetchBnrRatesCached(dataDir, false).catch(() => null)
          const bnrRateEur = Number(bnr?.rates?.EUR?.rate || 5.0)

          let appliedCount = 0
          if (body.mode === 'auto') {
            const info = buildBankReconciliationAndBalances(ws, bnrRateEur)
            for (const tx of info.transactions) {
              if (!tx.matchedInvoiceId && tx.suggestedMatch) {
                const targetTx = (ws.bankTransactions || []).find((t) => t.id === tx.id)
                if (!targetTx) continue
                targetTx.matchedInvoiceType = tx.suggestedMatch.type
                targetTx.matchedInvoiceId = String(tx.suggestedMatch.id)
                targetTx.resolutionNote = 'Reconciliat automat'
                if (tx.suggestedMatch.type === 'emitted') {
                  const inv = (ws.invoices || []).find((i) => i.invoiceNo === tx.suggestedMatch.id)
                  const alreadyPay = (ws.financePayments || []).some((p) => p.reference === `BTX-${tx.id}`)
                  if (inv && !alreadyPay) {
                    const invCur = (inv.currency || 'EUR').toUpperCase()
                    const amtInInvCur =
                      tx.currency === invCur
                        ? Number(tx.amount)
                        : invCur === 'EUR'
                          ? round2(Number(tx.amount) / bnrRateEur)
                          : round2(Number(tx.amount) * bnrRateEur)
                    ws.financePayments.unshift({
                      id: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                      invoiceNo: inv.invoiceNo,
                      clientName: inv.client,
                      amount: amtInInvCur,
                      currency: invCur === 'RON' ? 'RON' : 'EUR',
                      amountRon: tx.currency === 'RON' ? round2(tx.amount) : round2(Number(tx.amount) * bnrRateEur),
                      bnrRate: bnrRateEur,
                      fxDiffRon: 0,
                      method: 'bank',
                      reference: `BTX-${tx.id}`,
                      paidAt: tx.txDate || todayIsoBucharest(),
                      notes: `Auto-reconciliat din extras ${tx.statementId}`,
                      createdAt: new Date().toISOString(),
                      createdBy: session.user.name,
                    })
                  }
                } else if (tx.suggestedMatch.type === 'external') {
                  const ext = (ws.externalInvoices || []).find((e) => e.id === tx.suggestedMatch.id)
                  if (ext) {
                    ext.isPaid = true
                    ext.paidAt = tx.txDate || todayIsoBucharest()
                    ext.paidFromStatementTxId = tx.id
                  }
                }
                appliedCount++
              }
            }
          } else {
            const txId = String(body.txId || '').trim()
            const targetTx = (ws.bankTransactions || []).find((t) => t && t.id === txId)
            if (!targetTx) {
              sendJson(res, 404, { ok: false, error: 'Tranzacția bancară nu există.' })
              return
            }
            const matchType = body.matchType || null
            const matchId = body.matchId ? String(body.matchId) : null
            targetTx.matchedInvoiceType = matchType
            targetTx.matchedInvoiceId = matchId || (matchType === 'exempt' ? 'EXEMPT' : null)
            targetTx.resolutionNote = String(body.resolutionNote || '').trim() || (matchType === 'exempt' ? 'Scutit de document' : 'Asociat manual')
            if (matchType === 'external' && matchId) {
              const ext = (ws.externalInvoices || []).find((e) => e.id === matchId)
              if (ext) {
                ext.isPaid = true
                ext.paidAt = targetTx.txDate || todayIsoBucharest()
                ext.paidFromStatementTxId = targetTx.id
              }
            }
            appliedCount = 1
          }

          ws.rev = Number(ws.rev || 0) + 1
          saveWorkspace(dataDir, ws)
          await flushPostgresWrites()
          sendJson(res, 200, {
            ok: true,
            appliedCount,
            overview: buildFinanceOverviewPayload(ws, bnrRateEur),
            workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
          })
        } catch (err) {
          sendJson(res, err?.statusCode || 500, { ok: false, error: err instanceof Error ? err.message : 'Eroare reconciliere bancară.' })
        }
      })()
      return true
    }

    if (req.method === 'POST' && reqPath === '/api/tms/finance/sepa/export') {
      void (async () => {
        try {
          const body = await readJsonBody(req)
          const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
          const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
          if (!tenantAccess) return
          const ws = loadWorkspace(dataDir, tenantId)
          normalizeFinanceWorkspaceState(ws)
          const ids = new Set(Array.isArray(body.externalInvoiceIds) ? body.externalInvoiceIds : [])
          const selected = (ws.externalInvoices || []).filter((e) => ids.size === 0 || ids.has(e.id))
          const xml = buildSepaPain001Xml({
            debtorName: ws.legalProfile?.companyName || 'BLUE TRANS SPEDITION SRL',
            debtorIban: ws.legalProfile?.ibanEur || body.debtorIban || '',
            debtorBic: ws.legalProfile?.swift || 'BTRLRO22',
            invoices: selected,
          })
          sendJson(res, 200, { ok: true, xml, fileName: `SEPA_LOT_${todayIsoBucharest()}.xml` })
        } catch (err) {
          sendJson(res, err?.statusCode || 500, { ok: false, error: err instanceof Error ? err.message : 'Eroare generare SEPA XML.' })
        }
      })()
      return true
    }

    if (req.method === 'POST' && reqPath === '/api/tms/finance/cash/upsert') {
      if (!['ADMIN', 'FINANCIAR'].includes(session.user.role)) {
        sendJson(res, 403, { ok: false, error: 'Acces restricționat.' })
        return true
      }
      void (async () => {
        try {
          const body = await readJsonBody(req)
          const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
          const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
          if (!tenantAccess) return
          const ws = loadWorkspace(dataDir, tenantId)
          normalizeFinanceWorkspaceState(ws)

          const kind = body.kind === 'receipt' ? 'receipt' : 'register'
          const amount = round2(Math.abs(Number(String(body.amount || 0).replace(',', '.'))))
          if (!Number.isFinite(amount) || amount <= 0) {
            sendJson(res, 400, { ok: false, error: 'Introduceți o sumă validă (> 0).' })
            return
          }
          const currency = String(body.currency || 'RON').toUpperCase()
          const entryDate = normalizeIsoDate(body.entryDate || body.receiptDate) || todayIsoBucharest()

          if (kind === 'receipt') {
            const count = (ws.cashReceipts || []).length + 1
            const receiptId = `rcp-${Date.now()}`
            const series = String(body.series || 'CH').toUpperCase()
            const number = String(body.number || String(count).padStart(4, '0'))
            const rec = {
              id: receiptId,
              series,
              number,
              invoiceNo: String(body.invoiceNo || '').trim() || null,
              clientName: String(body.clientName || 'Client Numerar').trim(),
              clientCui: String(body.clientCui || '').trim(),
              receiptDate: entryDate,
              amount,
              currency,
              description: String(body.description || `Încasare factură ${body.invoiceNo || ''}`).trim(),
              status: 'valid',
              createdAt: new Date().toISOString(),
            }
            ws.cashReceipts.unshift(rec)
            ws.cashRegisterEntries.unshift({
              id: `cash-${Date.now()}`,
              entryDate,
              direction: 'in',
              docType: 'chitanta',
              docNumber: `${series}-${number}`,
              partnerName: rec.clientName,
              partnerCui: rec.clientCui,
              description: rec.description,
              amount,
              currency,
              cashReceiptId: receiptId,
            })
            if (rec.invoiceNo) {
              const bnr = await fetchBnrRatesCached(dataDir, false).catch(() => null)
              const bnrRateEur = Number(bnr?.rates?.EUR?.rate || 5.0)
              ws.financePayments.unshift({
                id: `pay-cash-${Date.now()}`,
                invoiceNo: rec.invoiceNo,
                clientName: rec.clientName,
                amount,
                currency: currency === 'RON' ? 'RON' : 'EUR',
                amountRon: currency === 'RON' ? amount : round2(amount * bnrRateEur),
                bnrRate: bnrRateEur,
                fxDiffRon: 0,
                method: 'cash',
                reference: `${series}-${number}`,
                paidAt: entryDate,
                notes: rec.description,
                createdAt: new Date().toISOString(),
                createdBy: session.user.name,
              })
            }
          } else {
            ws.cashRegisterEntries.unshift({
              id: `cash-${Date.now()}`,
              entryDate,
              direction: body.direction === 'out' ? 'out' : 'in',
              docType: String(body.docType || 'dispozitie_plata'),
              docNumber: String(body.docNumber || `OP-${Date.now().toString().slice(-4)}`).trim(),
              partnerName: String(body.partnerName || '').trim(),
              partnerCui: String(body.partnerCui || '').trim(),
              description: String(body.description || 'Mișcare casă').trim(),
              amount,
              currency,
            })
          }

          ws.rev = Number(ws.rev || 0) + 1
          saveWorkspace(dataDir, ws)
          await flushPostgresWrites()
          const bnr = await fetchBnrRatesCached(dataDir, false).catch(() => null)
          const bnrRateEur = Number(bnr?.rates?.EUR?.rate || 5.0)
          sendJson(res, 201, {
            ok: true,
            overview: buildFinanceOverviewPayload(ws, bnrRateEur),
            workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
          })
        } catch (err) {
          sendJson(res, err?.statusCode || 500, { ok: false, error: err instanceof Error ? err.message : 'Eroare registru casă.' })
        }
      })()
      return true
    }

    if (req.method === 'POST' && reqPath === '/api/tms/finance/cash/delete') {
      if (!['ADMIN', 'FINANCIAR'].includes(session.user.role)) {
        sendJson(res, 403, { ok: false, error: 'Acces restricționat.' })
        return true
      }
      void (async () => {
        try {
          const body = await readJsonBody(req)
          const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
          const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
          if (!tenantAccess) return
          const id = String(body.id || '').trim()
          const ws = loadWorkspace(dataDir, tenantId)
          normalizeFinanceWorkspaceState(ws)
          ws.cashReceipts = (ws.cashReceipts || []).filter((r) => r.id !== id)
          ws.cashRegisterEntries = (ws.cashRegisterEntries || []).filter((e) => e.id !== id && e.cashReceiptId !== id)
          ws.rev = Number(ws.rev || 0) + 1
          saveWorkspace(dataDir, ws)
          await flushPostgresWrites()
          const bnr = await fetchBnrRatesCached(dataDir, false).catch(() => null)
          const bnrRateEur = Number(bnr?.rates?.EUR?.rate || 5.0)
          sendJson(res, 200, {
            ok: true,
            overview: buildFinanceOverviewPayload(ws, bnrRateEur),
          })
        } catch (err) {
          sendJson(res, err?.statusCode || 500, { ok: false, error: err instanceof Error ? err.message : 'Eroare ștergere casă.' })
        }
      })()
      return true
    }

    if (req.method === 'POST' && reqPath === '/api/tms/finance/recurring/upsert') {
      if (!['ADMIN', 'FINANCIAR'].includes(session.user.role)) {
        sendJson(res, 403, { ok: false, error: 'Acces restricționat.' })
        return true
      }
      void (async () => {
        try {
          const body = await readJsonBody(req)
          const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
          const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
          if (!tenantAccess) return
          const ws = loadWorkspace(dataDir, tenantId)
          normalizeFinanceWorkspaceState(ws)
          const id = String(body.id || `rec-${Date.now()}`)
          const idx = (ws.recurringTemplates || []).findIndex((r) => r.id === id)
          const template = {
            id,
            clientName: String(body.clientName || '').trim(),
            clientVat: String(body.clientVat || '').trim(),
            clientEmail: String(body.clientEmail || '').trim(),
            description: String(body.description || 'Abonament transport lunar').trim(),
            amount: round2(Number(body.amount || 0)),
            currency: String(body.currency || 'EUR').toUpperCase(),
            vatRate: Number(body.vatRate ?? 21),
            frequency: body.frequency === 'quarterly' ? 'quarterly' : 'monthly',
            nextRunDate: normalizeIsoDate(body.nextRunDate) || todayIsoBucharest(),
            active: typeof body.active === 'boolean' ? body.active : true,
            createdAt: new Date().toISOString(),
          }
          if (!template.clientName || template.amount <= 0) {
            sendJson(res, 400, { ok: false, error: 'Completați clientul și valoarea (> 0).' })
            return
          }
          if (idx >= 0) ws.recurringTemplates[idx] = template
          else ws.recurringTemplates.unshift(template)
          ws.rev = Number(ws.rev || 0) + 1
          saveWorkspace(dataDir, ws)
          await flushPostgresWrites()
          const bnr = await fetchBnrRatesCached(dataDir, false).catch(() => null)
          const bnrRateEur = Number(bnr?.rates?.EUR?.rate || 5.0)
          sendJson(res, 200, { ok: true, overview: buildFinanceOverviewPayload(ws, bnrRateEur) })
        } catch (err) {
          sendJson(res, err?.statusCode || 500, { ok: false, error: err instanceof Error ? err.message : 'Eroare salvare abonament recurent.' })
        }
      })()
      return true
    }

    if (req.method === 'POST' && reqPath === '/api/tms/finance/recurring/delete') {
      if (!['ADMIN', 'FINANCIAR'].includes(session.user.role)) {
        sendJson(res, 403, { ok: false, error: 'Acces restricționat.' })
        return true
      }
      void (async () => {
        try {
          const body = await readJsonBody(req)
          const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
          const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
          if (!tenantAccess) return
          const ws = loadWorkspace(dataDir, tenantId)
          normalizeFinanceWorkspaceState(ws)
          ws.recurringTemplates = (ws.recurringTemplates || []).filter((r) => r.id !== String(body.id || ''))
          ws.rev = Number(ws.rev || 0) + 1
          saveWorkspace(dataDir, ws)
          await flushPostgresWrites()
          const bnr = await fetchBnrRatesCached(dataDir, false).catch(() => null)
          const bnrRateEur = Number(bnr?.rates?.EUR?.rate || 5.0)
          sendJson(res, 200, { ok: true, overview: buildFinanceOverviewPayload(ws, bnrRateEur) })
        } catch (err) {
          sendJson(res, err?.statusCode || 500, { ok: false, error: err instanceof Error ? err.message : 'Eroare ștergere recurentă.' })
        }
      })()
      return true
    }

    if (req.method === 'POST' && reqPath === '/api/tms/finance/saga/export') {
      void (async () => {
        try {
          const body = await readJsonBody(req)
          const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
          const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
          if (!tenantAccess) return
          const ws = loadWorkspace(dataDir, tenantId)
          normalizeFinanceWorkspaceState(ws)
          const bnr = await fetchBnrRatesCached(dataDir, false).catch(() => null)
          const bnrRateEur = Number(bnr?.rates?.EUR?.rate || 5.0)
          const snap = buildReceivablesSnapshot(ws, bnrRateEur)
          const monthKey = String(body.monthKey || '').trim()
          const xml = buildSagaAccountingXml(ws, snap.enrichedInvoices || [], bnrRateEur, monthKey)
          sendJson(res, 200, { ok: true, xml, fileName: `SAGA_${monthKey || todayIsoBucharest().slice(0, 7)}.xml` })
        } catch (err) {
          sendJson(res, err?.statusCode || 500, { ok: false, error: err instanceof Error ? err.message : 'Eroare export XML SAGA.' })
        }
      })()
      return true
    }

    if (req.method === 'POST' && reqPath === '/api/tms/finance/accountant-portal/manage') {
      if (!['ADMIN', 'FINANCIAR'].includes(session.user.role)) {
        sendJson(res, 403, { ok: false, error: 'Doar Admin / Financiar pot gestiona portalul contabil.' })
        return true
      }
      void (async () => {
        try {
          const body = await readJsonBody(req)
          const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
          const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
          if (!tenantAccess) return
          const ws = loadWorkspace(dataDir, tenantId)
          normalizeFinanceWorkspaceState(ws)
          const action = String(body.action || 'create')
          let linkRec = null
          if (body.linkId) {
            linkRec = (ws.accountantPortalLinks || []).find((l) => l && l.id === String(body.linkId))
          }
          if (action === 'delete' && linkRec) {
            ws.accountantPortalLinks = (ws.accountantPortalLinks || []).filter((l) => l.id !== linkRec.id)
          } else if (action === 'toggle-enabled' && linkRec) {
            linkRec.isEnabled = typeof body.isEnabled === 'boolean' ? body.isEnabled : !linkRec.isEnabled
          } else {
            linkRec = {
              id: `acct-${Date.now()}`,
              label: String(body.label || 'Cabinet Contabilitate').trim(),
              email: String(body.email || '').trim(),
              token: generateSecurePortalToken(),
              isEnabled: true,
              accessCount: 0,
              lastAccessedAt: null,
              createdAt: new Date().toISOString(),
              createdBy: session.user.name,
            }
            ws.accountantPortalLinks.unshift(linkRec)
          }

          const portalUrl = linkRec ? `${resolveSafeOrigin()}/portal-contabil/${encodeURIComponent(linkRec.token)}` : ''
          ws.rev = Number(ws.rev || 0) + 1
          saveWorkspace(dataDir, ws)
          await flushPostgresWrites()
          const bnr = await fetchBnrRatesCached(dataDir, false).catch(() => null)
          const bnrRateEur = Number(bnr?.rates?.EUR?.rate || 5.0)
          sendJson(res, 200, {
            ok: true,
            link: linkRec,
            portalUrl,
            overview: buildFinanceOverviewPayload(ws, bnrRateEur),
          })
        } catch (err) {
          sendJson(res, err?.statusCode || 500, { ok: false, error: err instanceof Error ? err.message : 'Eroare portal contabil.' })
        }
      })()
      return true
    }

    sendJson(res, 404, { ok: false, error: 'Endpoint financiar inexistent.' })
    return true
  }

  // 11. Email / WhatsApp Outbound Notification Dispatcher
  if (req.method === 'POST' && reqPath === '/api/tms/notify/send') {
    if (session.user.role === 'SOFER') {
      sendJson(res, 403, { ok: false, error: 'Acces restricționat.' })
      return true
    }
    void (async () => {
      try {
        const body = await readJsonBody(req)
        const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
        const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
        if (!tenantAccess) return
        const channel = body.channel === 'whatsapp' ? 'whatsapp' : 'email'
        const to = String(body.to || '').trim()
        const subject = String(body.subject || 'Notificare Blue Trans Spedition').trim()
        const message = String(body.message || '').trim()

        if (!message) {
          sendJson(res, 400, { ok: false, error: 'Mesajul notificării este gol.' })
          return
        }
        const ws = loadWorkspace(dataDir, tenantId)
        const outboxEntry = await dispatchOutboundNotification({
          ws,
          channel,
          to,
          subject,
          message,
        })
        ws.rev = Number(ws.rev || 0) + 1
        ws.updatedBy = session.user.name
        saveWorkspace(dataDir, ws)

        sendJson(res, 200, {
          ok: true,
          entry: outboxEntry,
          integrationStatus: buildPublicIntegrationStatus(ws, dataDir),
        })
      } catch (err) {
        sendJson(res, err?.statusCode || 500, {
          ok: false,
          error: err instanceof Error ? err.message : 'Eroare notificare.',
        })
      }
    })()
    return true
  }

  // 12. Universal Multi-Model Transport Order PDF Parser (+ optional AI Vision/LLM fallback)
  if (req.method === 'POST' && reqPath === '/api/tms/parse-order-pdf') {
    if (session.user.role === 'SOFER') {
      sendJson(res, 403, { ok: false, error: 'Acces restricționat.' })
      return true
    }
    void (async () => {
      try {
        const body = await readJsonBody(req, 6 * 1024 * 1024)
        const fileName = String(body.fileName || 'comanda.pdf').slice(0, 140)
        const rawText = String(body.rawText || '').slice(0, 200000)
        const pages = Array.isArray(body.pages) ? body.pages.slice(0, 25) : []
        const pageImages = Array.isArray(body.pageImages)
          ? body.pageImages
              .filter(
                (u) =>
                  typeof u === 'string' &&
                  /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(u) &&
                  u.length <= 1_800_000
              )
              .slice(0, 3)
          : []

        const heuristic = parseOrderPdfStructured({ fileName, pages, rawText })
        const geminiKey = String(process.env.GEMINI_API_KEY || '').trim()
        const openaiKey = String(process.env.OPENAI_API_KEY || '').trim()
        const anthropicKey = String(process.env.ANTHROPIC_API_KEY || '').trim()
        const groqKey = String(process.env.GROQ_API_KEY || '').trim()
        const aiAvailable = Boolean(geminiKey || openaiKey || anthropicKey || groqKey)

        const shouldUseAi =
          aiAvailable &&
          (heuristic.isScannedLikely ||
            heuristic.confidence !== 'high' ||
            pageImages.length > 0)

        let aiResult = null
        if (shouldUseAi) {
          aiResult = await tryExtractOrderPdfWithAi({
            fileName,
            textContext: heuristic.rawTextPreview || rawText.slice(0, 12000),
            pageImages,
            geminiKey,
            openaiKey,
            anthropicKey,
            groqKey,
          })
        }

        if (aiResult && Array.isArray(aiResult.orders) && aiResult.orders.length > 0) {
          const cleanOrders = aiResult.orders.map((o, idx) =>
            sanitizeParsedOrderItem(o, idx + 1)
          )
          const mergedPrimary = cleanOrders[0]
          const basePrimary = heuristic.orders?.[0]
          const mergedResult = {
            ...heuristic,
            detectedTemplate:
              String(aiResult.detectedTemplate || '').trim() ||
              `${heuristic.detectedTemplate} (AI)`,
            language: String(aiResult.language || heuristic.language || 'EU'),
            confidence: 'high',
            parseSource: 'ai+heuristic',
            aiAvailable,
            orders:
              heuristic.orders && heuristic.orders.length > cleanOrders.length
                ? heuristic.orders
                : cleanOrders.map((aiOrder, i) => {
                    const hOrder = heuristic.orders?.[i] || basePrimary
                    if (!hOrder) return aiOrder
                    return sanitizeParsedOrderItem(
                      {
                        ...hOrder,
                        ...Object.fromEntries(
                          Object.entries(aiOrder).filter(
                            ([, v]) => v !== '' && v !== null && v !== undefined
                          )
                        ),
                      },
                      i + 1
                    )
                  }),
            combinedSummary:
              heuristic.combinedSummary ||
              (cleanOrders.length > 1 ? mergedPrimary : null),
          }
          sendJson(res, 200, mergedResult)
          return
        }

        sendJson(res, 200, {
          ...heuristic,
          parseSource: 'heuristic',
          aiAvailable,
        })
      } catch (err) {
        sendJson(res, err?.statusCode || 500, {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : 'Nu am putut analiza fișierul PDF.',
        })
      }
    })()
    return true
  }

  // 13. Client Official Intelligence & Risk Verification (portal.just.ro + ANAF v9 + Bilanț + VIES + GLEIF + commercial adapters)
  if (req.method === 'GET' && reqPath === '/api/tms/clients/verify') {
    if (!['ADMIN', 'DISPECER', 'FINANCIAR'].includes(session.user.role)) {
      sendJson(res, 403, { ok: false, error: 'Acces restricționat la verificarea oficială a clienților.' })
      return true
    }
    const tenantAccess = validateTenantAccess(dataDir, requestedTenantId, session, res)
    if (!tenantAccess) return true
    const ws = loadWorkspace(dataDir, requestedTenantId)
    const keyParam = String(queryParams.get('key') || '').trim()
    const map =
      ws.clientVerifications && typeof ws.clientVerifications === 'object'
        ? ws.clientVerifications
        : {}
    let report = keyParam && map[keyParam] ? map[keyParam] : null
    if (!report && keyParam) {
      const normIds = normalizeCompanyIdentifiers({ vatCode: keyParam, name: keyParam })
      const altKey = normIds.numericCui ? `RO${normIds.numericCui}` : normIds.vatCode
      report = (altKey && map[altKey]) || Object.values(map).find((r) => r?.clientId === keyParam) || null
    }
    if (report?.justRo?.queried && !report?.justRo?.strictPartyFilterV2) {
      report = null
    }
    sendJson(res, 200, { ok: true, report })
    return true
  }

  if (req.method === 'POST' && reqPath === '/api/tms/clients/verify') {
    if (!['ADMIN', 'DISPECER', 'FINANCIAR'].includes(session.user.role)) {
      sendJson(res, 403, { ok: false, error: 'Acces restricționat la verificarea oficială a clienților.' })
      return true
    }
    void (async () => {
      try {
        const body = await readJsonBody(req)
        const tenantId = sanitizeSafeSlug(body.tenantId || requestedTenantId)
        const tenantAccess = validateTenantAccess(dataDir, tenantId, session, res)
        if (!tenantAccess) return

        const ws = loadWorkspace(dataDir, tenantId)
        const clientId = String(body.clientId || '').trim()
        const name = String(body.name || '').trim()
        const vatCode = String(body.vatCode || '').trim()
        const countryCode = String(body.countryCode || '').trim()
        const justSearchName = String(body.justSearchName || '').trim()
        const courtFilter = String(body.courtFilter || '').trim()
        const forceRefresh = Boolean(body.forceRefresh)
        const skipJustRo = Boolean(body.skipJustRo)
        const anafOnly = Boolean(body.anafOnly)

        if (!name && !vatCode) {
          sendJson(res, 400, { ok: false, error: 'Introdu denumirea firmei sau codul CUI/VAT pentru verificare.' })
          return
        }

        const normIds = normalizeCompanyIdentifiers({ vatCode, countryCode, name })
        const expectedCacheKey = normIds.numericCui
          ? `RO${normIds.numericCui}`
          : normIds.vatCode || `NAME_${name.toUpperCase().replace(/[^A-Z0-9]+/g, '_')}`

        const verMap =
          ws.clientVerifications && typeof ws.clientVerifications === 'object'
            ? { ...ws.clientVerifications }
            : {}

        const cached = verMap[expectedCacheKey]
        const CACHE_TTL_MS = 12 * 60 * 60 * 1000
        const cachedValidFilter = !cached?.justRo?.queried || Boolean(cached?.justRo?.strictPartyFilterV2)
        if (
          cached &&
          cachedValidFilter &&
          !forceRefresh &&
          !anafOnly &&
          !justSearchName &&
          !courtFilter &&
          cached.verifiedAt &&
          Date.now() - new Date(cached.verifiedAt).getTime() < CACHE_TTL_MS
        ) {
          sendJson(res, 200, {
            ok: true,
            report: { ...cached, cached: true },
            workspace: toClientWorkspacePayload(ws, session.user.role, session.user.driverTrailerId),
          })
          return
        }

        const clientsArr = Array.isArray(ws.clients) ? [...ws.clients] : []
        const byIdCandidate = clientId ? clientsArr.find((c) => c && c.id === clientId) : null
        const candidateMatchesIdentity = (c) => {
          if (!c) return false
          const cVat = String(c.vatCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
          const qVat = String(normIds.vatCode || vatCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
          if (cVat && qVat) {
            return cVat === qVat || cVat.endsWith(qVat) || qVat.endsWith(cVat)
          }
          const cName = String(c.name || '').trim().toLowerCase()
          const qName = String(name || '').trim().toLowerCase()
          return Boolean(cName && qName && cName === qName)
        }
        const matchedClient =
          (byIdCandidate && candidateMatchesIdentity(byIdCandidate) ? byIdCandidate : null) ||
          clientsArr.find((c) => candidateMatchesIdentity(c)) ||
          null

        const searchToken = (name || matchedClient?.name || '').split(/\s+/)[0]?.toLowerCase() || ''
        const invoicesArr = Array.isArray(ws.invoices) ? ws.invoices : []
        const internalInvoices =
          searchToken.length >= 3
            ? invoicesArr.filter((inv) =>
                String(inv?.client || '').toLowerCase().includes(searchToken)
              )
            : []

        const savedAdministrator = String(
          matchedClient?.administrator ||
            (Array.isArray(matchedClient?.administrators)
              ? matchedClient.administrators.join(', ')
              : '') ||
            ''
        ).trim()

        const report = await runFullClientVerification({
          clientId: matchedClient?.id || clientId,
          name: name || matchedClient?.name || '',
          vatCode: vatCode || matchedClient?.vatCode || '',
          countryCode: countryCode || matchedClient?.countryCode || '',
          justSearchName,
          courtFilter,
          savedAdministrator,
          existingPhone: String(matchedClient?.phone || '').trim(),
          existingWebsite: String(matchedClient?.website || '').trim(),
          existingEmail: String(matchedClient?.email || '').trim(),
          secrets: ws.integrationSecrets || {},
          dataDir,
          internalInvoices,
          skipJustRo: skipJustRo || anafOnly,
          anafOnly,
        })

        // Store full report in cache & sync workspace when complete check ran (including foreign EU checks where RO just.ro is cleanly skipped)
        let responseWs = ws
        if (!anafOnly && (!skipJustRo || report.justRo?.queried || report.justRo?.skippedForeign)) {
          // Reload latest workspace after async HTTP lookups so concurrent client row refreshes do not overwrite each other
          const latestWs = loadWorkspace(dataDir, tenantId)
          const latestVerMap =
            latestWs.clientVerifications && typeof latestWs.clientVerifications === 'object'
              ? { ...latestWs.clientVerifications }
              : {}
          latestVerMap[report.cacheKey] = report
          const verEntries = Object.entries(latestVerMap)
          if (verEntries.length > 200) {
            verEntries.sort((a, b) =>
              String(b[1]?.verifiedAt || '').localeCompare(String(a[1]?.verifiedAt || ''))
            )
            latestWs.clientVerifications = Object.fromEntries(verEntries.slice(0, 200))
          } else {
            latestWs.clientVerifications = latestVerMap
          }

          const latestClientsArr = Array.isArray(latestWs.clients) ? [...latestWs.clients] : []
          const matchedInLatest = matchedClient
            ? latestClientsArr.find((c) => c && c.id === matchedClient.id)
            : latestClientsArr.find((c) => candidateMatchesIdentity(c))
          if (matchedInLatest) {
            const resolvedName =
              report.anafGeneral?.denumire ||
              report.vies?.name ||
              report.euRegistry?.legalName ||
              report.gleif?.legalName ||
              ''
            const resolvedReg =
              report.anafGeneral?.nrRegCom ||
              report.euRegistry?.regNumber ||
              report.summary?.regCom ||
              report.gleif?.registeredAs ||
              ''
            const resolvedCaen =
              report.anafGeneral?.codCaen ||
              report.euRegistry?.caenCode ||
              report.summary?.caenCode ||
              ''
            const resolvedCaenDesc = report.euRegistry?.caenDesc || report.summary?.caenDesc || ''
            const resolvedAddress = String(
              report.anafGeneral?.adresaCompleta ||
                report.anafGeneral?.sediuSocialAdresa ||
                report.euRegistry?.address ||
                report.vies?.address ||
                report.gleif?.fullAddress ||
                ''
            )
              .replace(/\s*\n+\s*/g, ', ')
              .replace(/\s+/g, ' ')
              .trim()
            const resolvedPhone = String(
              report.contactInfo?.phone || report.anafGeneral?.telefon || report.euRegistry?.phone || ''
            ).trim()
            const resolvedEmail = String(
              report.contactInfo?.email || report.euRegistry?.email || ''
            ).trim()
            const resolvedWebsite = String(
              report.contactInfo?.website || report.euRegistry?.website || ''
            ).trim()

            latestWs.clients = latestClientsArr.map((c) => {
              if (!c || c.id !== matchedInLatest.id) return c
              const nextAdmins =
                report.administrators?.length > 0
                  ? report.administrators.map((a) => a.name).filter(Boolean)
                  : c.administrators
              const adminsStr =
                Array.isArray(nextAdmins) && nextAdmins.length > 0 ? nextAdmins.join(', ') : ''
              const unifiedContact = String(
                c.contactPerson || c.administrator || adminsStr || ''
              ).trim()
              const prevCat = String(c.cargoCategory || '').trim()
              return {
                ...c,
                name: String(c.name || '').trim() ? c.name : resolvedName || c.name,
                regCom: resolvedReg || c.regCom || '',
                caenCode: resolvedCaen || c.caenCode || '',
                cargoCategory:
                  (!prevCat || prevCat.startsWith('CAEN ')) && resolvedCaen
                    ? `CAEN ${resolvedCaen}${resolvedCaenDesc ? ` · ${resolvedCaenDesc}` : ''}`
                    : c.cargoCategory,
                address: resolvedAddress || c.address || '',
                phone: String(c.phone || '').trim() || resolvedPhone,
                email: String(c.email || '').trim() || resolvedEmail,
                website: String(c.website || '').trim() || resolvedWebsite,
                administrators: nextAdmins,
                contactPerson: unifiedContact,
                administrator: unifiedContact,
                paymentTermDays: c.paymentTermDays ?? report.summary?.recommendedPaymentDays,
                verificationSummary: report.summary,
              }
            })
          }

          latestWs.rev = Number(latestWs.rev || 0) + 1
          latestWs.updatedBy = session.user.name
          saveWorkspace(dataDir, latestWs)
          await flushPostgresWrites()
          broadcastTenantUpdate(tenantId, {
            type: 'workspace-updated',
            rev: latestWs.rev,
            updatedBy: session.user.name,
          })
          responseWs = latestWs
        }

        sendJson(res, 200, {
          ok: true,
          report,
          workspace: toClientWorkspacePayload(responseWs, session.user.role, session.user.driverTrailerId),
        })
      } catch (err) {
        sendJson(res, err?.statusCode || 500, {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : 'Nu am putut finaliza verificarea oficială a clientului.',
        })
      }
    })()
    return true
  }

  // 14. Import free ONRC CSV (data.gov.ro) into local client-intel cache
  if (req.method === 'POST' && reqPath === '/api/tms/clients/import-onrc-csv') {
    if (session.user.role === 'SOFER') {
      sendJson(res, 403, { ok: false, error: 'Acces restricționat.' })
      return true
    }
    void (async () => {
      try {
        const body = await readJsonBody(req, 12 * 1024 * 1024)
        const csvText = String(body.csvText || '')
        const resImport = importOnrcCsvIntoCache(dataDir, csvText)
        sendJson(res, resImport.ok ? 200 : 400, resImport)
      } catch (err) {
        sendJson(res, 400, {
          ok: false,
          error: err instanceof Error ? err.message : 'Eroare la importul CSV ONRC.',
        })
      }
    })()
    return true
  }

  // 15. Trigger streaming ONRC Open Data (data.gov.ro) sync for ALL Romanian companies (administrators + web)
  if (req.method === 'POST' && reqPath === '/api/tms/clients/sync-onrc') {
    if (session.user.role === 'SOFER') {
      sendJson(res, 403, { ok: false, error: 'Acces restricționat.' })
      return true
    }
    void (async () => {
      try {
        const body = await readJsonBody(req).catch(() => ({}))
        const force = Boolean(body?.force)
        const wait = Boolean(body?.wait)
        if (wait) {
          const result = await syncOnrcFromDataGovRo(dataDir, { force })
          sendJson(res, result.ok ? 200 : 500, {
            ...result,
            onrcSync: getOnrcSyncStatus(dataDir),
          })
          return
        }
        void syncOnrcFromDataGovRo(dataDir, { force }).catch(() => {})
        sendJson(res, 202, {
          ok: true,
          started: true,
          onrcSync: getOnrcSyncStatus(dataDir),
        })
      } catch (err) {
        sendJson(res, 500, {
          ok: false,
          error: err instanceof Error ? err.message : 'Eroare la pornirea sincronizării ONRC.',
        })
      }
    })()
    return true
  }

  sendJson(res, 404, { ok: false, error: 'Endpoint TMS necunoscut.' })
  return true
}

async function tryExtractOrderPdfWithAi({
  fileName,
  textContext,
  pageImages,
  geminiKey,
  openaiKey,
  anthropicKey,
  groqKey,
}) {
  const prompt = [
    'Extract European refrigerated transport order details from this freight PDF into strict JSON.',
    `Filename: ${fileName}`,
    'Never return Blue Trans Spedition SRL as the client (Blue Trans is the carrier/subcontractor).',
    'Return ONLY valid JSON with shape:',
    '{"detectedTemplate":"string","language":"string","orders":[{"client":"string","fromCity":"string","fromCountry":"2-letter ISO","pickupAddress":"string","toCity":"string","toCountry":"2-letter ISO","deliveryAddress":"string","loadingDateTime":"string","deliveryDateTime":"string","ldm":number|null,"weightTons":number|null,"pallets":number|null,"palletType":"Europallet|Blokpallet|Eenmalige|CC TAG 6","colli":number|null,"tempCelsius":number|null,"revenueEur":number|null,"clientRef":"string","cargoDesc":"string","notes":"string"}]}',
    textContext ? `\nDocument text:\n${textContext.slice(0, 10000)}` : '',
  ]
    .filter(Boolean)
    .join('\n')

  try {
    if (geminiKey) {
      const parts = [{ text: prompt }]
      for (const dataUrl of pageImages) {
        const m = /^data:(image\/[a-z]+);base64,(.+)$/.exec(dataUrl)
        if (m) parts.push({ inline_data: { mime_type: m[1], data: m[2] } })
      }
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
          }),
          signal: AbortSignal.timeout(20000),
        }
      )
      if (!res.ok) return null
      const json = await res.json()
      const txt = json?.candidates?.[0]?.content?.parts?.[0]?.text || ''
      return parseAiJsonResponse(txt)
    }

    if (openaiKey) {
      const content = [{ type: 'text', text: prompt }]
      for (const dataUrl of pageImages) {
        content.push({ type: 'image_url', image_url: { url: dataUrl } })
      }
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0.1,
          response_format: { type: 'json_object' },
          messages: [{ role: 'user', content }],
        }),
        signal: AbortSignal.timeout(20000),
      })
      if (!res.ok) return null
      const json = await res.json()
      const txt = json?.choices?.[0]?.message?.content || ''
      return parseAiJsonResponse(txt)
    }

    if (anthropicKey) {
      const content = []
      for (const dataUrl of pageImages) {
        const m = /^data:(image\/[a-z]+);base64,(.+)$/.exec(dataUrl)
        if (m) {
          content.push({
            type: 'image',
            source: { type: 'base64', media_type: m[1], data: m[2] },
          })
        }
      }
      content.push({ type: 'text', text: prompt })
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': anthropicKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: 'claude-3-5-sonnet-latest',
          max_tokens: 2000,
          messages: [{ role: 'user', content }],
        }),
        signal: AbortSignal.timeout(20000),
      })
      if (!res.ok) return null
      const json = await res.json()
      const txt = json?.content?.[0]?.text || ''
      return parseAiJsonResponse(txt)
    }

    if (groqKey) {
      const hasImages = Array.isArray(pageImages) && pageImages.length > 0
      const useVision = hasImages && (!textContext || textContext.trim().length < 40)
      const content = useVision
        ? [
            { type: 'text', text: prompt },
            ...pageImages.slice(0, 2).map((url) => ({ type: 'image_url', image_url: { url } })),
          ]
        : prompt
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${groqKey}`,
        },
        body: JSON.stringify({
          model: useVision
            ? 'meta-llama/llama-4-scout-17b-16e-instruct'
            : 'llama-3.3-70b-versatile',
          temperature: 0.1,
          ...(!useVision ? { response_format: { type: 'json_object' } } : {}),
          messages: [{ role: 'user', content }],
        }),
        signal: AbortSignal.timeout(20000),
      })
      if (!res.ok) return null
      const json = await res.json()
      const txt = json?.choices?.[0]?.message?.content || ''
      return parseAiJsonResponse(txt)
    }
  } catch {
    return null
  }
  return null
}

function parseAiJsonResponse(raw = '') {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim()
  try {
    return JSON.parse(cleaned)
  } catch {
    return null
  }
}

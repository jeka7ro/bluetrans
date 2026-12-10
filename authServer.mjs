import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { promisify } from 'node:util'
import {
  flushPostgresWrites,
  syncAuthStoreToPg,
  syncHmacSecretToPg,
} from './dbPostgres.mjs'

const scryptAsync = promisify(crypto.scrypt)

const VALID_ROLES = new Set(['ADMIN', 'DISPECER', 'FINANCIAR', 'SOFER'])
const VALID_STATUSES = new Set(['ACTIVE', 'INVITED', 'DISABLED'])

const DUMMY_SALT = '000102030405060708090a0b0c0d0e0f'
const DUMMY_HASH = '0'.repeat(128)

const AUTH_RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000
const AUTH_RATE_LIMIT_MAX_ATTEMPTS = 10
const authRateLimits = new Map()

function getClientIp(req) {
  const rawXff = req.headers['x-forwarded-for']
  const firstXff = (Array.isArray(rawXff) ? rawXff[0] : String(rawXff || ''))
    .split(',')[0]
    .trim()
  return firstXff || req.socket?.remoteAddress || 'unknown'
}

function pruneRateLimits(now = Date.now()) {
  if (authRateLimits.size <= 500) return
  for (const [k, v] of authRateLimits.entries()) {
    if (!v || v.resetAt <= now) {
      authRateLimits.delete(k)
    }
  }
}

function isAuthRateLimited(key) {
  const now = Date.now()
  const entry = authRateLimits.get(key)
  if (!entry) return false
  if (entry.resetAt <= now) {
    authRateLimits.delete(key)
    return false
  }
  return entry.count >= AUTH_RATE_LIMIT_MAX_ATTEMPTS
}

function recordAuthFailure(key) {
  const now = Date.now()
  pruneRateLimits(now)
  const entry = authRateLimits.get(key)
  if (!entry || entry.resetAt <= now) {
    authRateLimits.set(key, { count: 1, resetAt: now + AUTH_RATE_LIMIT_WINDOW_MS })
  } else {
    entry.count += 1
  }
}

function resetAuthRateLimit(key) {
  authRateLimits.delete(key)
}

function writeJsonAtomic(filePath, payload) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${crypto.randomBytes(4).toString('hex')}.tmp`
  try {
    fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2) + '\n', 'utf8')
    fs.renameSync(tmpPath, filePath)
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath)
    } catch {
      // ignore cleanup failure
    }
    throw err
  }
}

function hashPassword(password, saltHex) {
  const salt = saltHex || crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex')
  return { salt, hash: derived }
}

async function hashPasswordAsync(password, saltHex) {
  const salt = saltHex || crypto.randomBytes(16).toString('hex')
  const derived = await scryptAsync(String(password), salt, 64)
  return { salt, hash: Buffer.from(derived).toString('hex') }
}

async function verifyPasswordAsync(password, salt, expectedHash) {
  if (!salt || !expectedHash) return false
  try {
    const derived = await scryptAsync(String(password), salt, 64)
    const actual = Buffer.from(derived)
    const expected = Buffer.from(String(expectedHash), 'hex')
    if (actual.length !== expected.length) return false
    return crypto.timingSafeEqual(actual, expected)
  } catch {
    return false
  }
}

function normalizeUsername(raw, fallbackEmail = '') {
  const base = String(raw || '').trim() || String(fallbackEmail || '').split('@')[0] || ''
  return base
    .toLowerCase()
    .replace(/\s+/g, '.')
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 48)
}

function createDefaultUsers() {
  const now = new Date().toISOString()
  const superAdminInitialPass =
    process.env.SUPERADMIN_INITIAL_PASSWORD || 'SuperAdmin2026!'
  const adminInitialPass = process.env.ADMIN_INITIAL_PASSWORD || 'BlueTrans2026!'
  const staffOverridePass = process.env.DEMO_STAFF_INITIAL_PASSWORD || ''
  const seeds = [
    {
      id: 'usr-superadmin-1',
      name: 'Super-Admin Platformă',
      email: process.env.SUPERADMIN_EMAIL || 'superadmin@sferletms.ro',
      username: 'superadmin',
      role: 'ADMIN',
      tenantId: 'all',
      status: 'ACTIVE',
      initialPass: superAdminInitialPass,
    },
    {
      id: 'usr-admin-1',
      name: 'Alexandru Ionescu',
      email: 'admin@bluetrans.ro',
      username: 'admin',
      role: 'ADMIN',
      tenantId: 'blue-trans',
      status: 'ACTIVE',
      initialPass: adminInitialPass,
    },
    {
      id: 'usr-disp-1',
      name: 'Elena Munteanu',
      email: 'elena.munteanu@bluetrans.ro',
      username: 'elena.munteanu',
      role: 'DISPECER',
      tenantId: 'blue-trans',
      status: 'ACTIVE',
      initialPass: staffOverridePass || 'DispecerVest26!',
    },
    {
      id: 'usr-disp-2',
      name: 'Radu Cristea',
      email: 'radu.cristea@bluetrans.ro',
      username: 'radu.cristea',
      role: 'DISPECER',
      tenantId: 'blue-trans',
      status: 'ACTIVE',
      initialPass: staffOverridePass || 'DispecerNord26!',
    },
    {
      id: 'usr-fin-1',
      name: 'Anca Marinescu',
      email: 'anca.marinescu@bluetrans.ro',
      username: 'anca.marinescu',
      role: 'FINANCIAR',
      tenantId: 'blue-trans',
      status: 'ACTIVE',
      initialPass: staffOverridePass || 'Financiar2026!',
    },
  ]

  return seeds.map((s) => {
    const { salt, hash } = hashPassword(s.initialPass)
    return {
      id: s.id,
      name: s.name,
      email: s.email,
      username: s.username,
      role: s.role,
      tenantId: s.tenantId || 'blue-trans',
      driverTrailerId: s.driverTrailerId || '',
      status: s.status,
      passwordSalt: salt,
      passwordHash: hash,
      inviteToken: '',
      inviteExpiresAt: '',
      invitedBy: 'Sistem',
      createdAt: now,
      lastLoginAt: '',
    }
  })
}

function isSuperAdminUser(u) {
  if (!u || u.role !== 'ADMIN') return false
  const t = String(u.tenantId || '').trim().toLowerCase()
  return t === 'all' || (!t && u.id === 'usr-superadmin-1')
}

function resolveUserTenantScope(u) {
  if (isSuperAdminUser(u)) return 'all'
  const t = String(u?.tenantId || '').trim().toLowerCase()
  return t && t !== 'all' ? t : 'blue-trans'
}

function migrateLegacySuperAdminSplit(store, dbFilePath) {
  if (!store || !Array.isArray(store.users)) return store
  let changed = false
  const hasDedicatedSuperAdmin = store.users.some(
    (u) =>
      u.id === 'usr-superadmin-1' ||
      (u.role === 'ADMIN' &&
        String(u.tenantId || '').trim().toLowerCase() === 'all' &&
        u.id !== 'usr-admin-1')
  )
  if (!hasDedicatedSuperAdmin) {
    const defaults = createDefaultUsers()
    const seedSuperAdmin = defaults.find((u) => u.id === 'usr-superadmin-1')
    if (seedSuperAdmin) {
      store.users.unshift(seedSuperAdmin)
      changed = true
    }
  }
  const legacyAdmin = store.users.find((u) => u.id === 'usr-admin-1')
  if (legacyAdmin && String(legacyAdmin.tenantId || '').trim().toLowerCase() === 'all') {
    legacyAdmin.tenantId = 'blue-trans'
    changed = true
  }
  if (changed && dbFilePath) {
    saveAuthStore(dbFilePath, store)
  }
  return store
}

function loadAuthStore(dbFilePath) {
  try {
    if (fs.existsSync(dbFilePath)) {
      const parsed = JSON.parse(fs.readFileSync(dbFilePath, 'utf8'))
      if (parsed && Array.isArray(parsed.users) && parsed.users.length > 0) {
        return migrateLegacySuperAdminSplit(
          {
            users: parsed.users,
            sessions:
              parsed.sessions && typeof parsed.sessions === 'object' ? parsed.sessions : {},
          },
          dbFilePath
        )
      }
    }
  } catch {
    // ignore corrupt store and recreate defaults
  }

  const initial = {
    users: createDefaultUsers(),
    sessions: {},
  }
  saveAuthStore(dbFilePath, initial)
  return initial
}

function saveAuthStore(dbFilePath, store) {
  try {
    const nowMs = Date.now()
    const cleanSessions = {}
    for (const [token, sess] of Object.entries(store.sessions || {})) {
      if (sess && sess.expiresAt && Date.parse(sess.expiresAt) > nowMs) {
        cleanSessions[token] = sess
      }
    }
    const payload = {
      users: store.users,
      sessions: cleanSessions,
    }
    writeJsonAtomic(dbFilePath, payload)
    void syncAuthStoreToPg(payload)
  } catch (err) {
    console.error('[auth] Eroare salvare auth-users.json:', err)
  }
}

function normalizeTenantScope(rawTenant, role) {
  const cleaned = String(rawTenant || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 64)
  if (cleaned === 'all' && role === 'ADMIN') return 'all'
  if (cleaned && cleaned !== 'all') return cleaned
  return role === 'ADMIN' && String(rawTenant || '').trim().toLowerCase() === 'all'
    ? 'all'
    : 'blue-trans'
}

function normalizeBnrCurrencies(raw) {
  if (!Array.isArray(raw)) return null
  const seen = new Set()
  const out = []
  for (const item of raw) {
    const code = String(item || '').trim().toUpperCase()
    if (/^[A-Z]{3}$/.test(code) && !seen.has(code)) {
      seen.add(code)
      out.push(code)
      if (out.length >= 25) break
    }
  }
  return out.length > 0 ? out : null
}

function toPublicUser(u) {
  const tenantId = resolveUserTenantScope(u)
  const bnrCurrencies = normalizeBnrCurrencies(u.bnrCurrencies)
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    username: u.username,
    role: u.role,
    tenantId,
    isSuperAdmin: u.role === 'ADMIN' && tenantId === 'all',
    driverTrailerId: u.driverTrailerId || '',
    status: u.status,
    createdAt: u.createdAt || '',
    lastLoginAt: u.lastLoginAt || '',
    ...(bnrCurrencies ? { bnrCurrencies } : {}),
  }
}

function toAdminUser(u) {
  return {
    ...toPublicUser(u),
    inviteToken: u.inviteToken || '',
    inviteExpiresAt: u.inviteExpiresAt || '',
    invitedBy: u.invitedBy || '',
  }
}

function readBearerToken(req) {
  const auth = String(req.headers.authorization || '')
  if (auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim()
  }
  return ''
}

function pruneExpiredSessions(store) {
  const nowMs = Date.now()
  let changed = false
  for (const [tok, sess] of Object.entries(store.sessions || {})) {
    if (!sess || !sess.expiresAt || Date.parse(sess.expiresAt) <= nowMs) {
      delete store.sessions[tok]
      changed = true
    }
  }
  return changed
}

function resolveSessionUser(store, req, authDbPath = '', fallbackToken = '') {
  let dirty = pruneExpiredSessions(store)
  const token = readBearerToken(req) || String(fallbackToken || '').trim()
  if (!token) {
    if (dirty && authDbPath) saveAuthStore(authDbPath, store)
    return null
  }
  const sess = store.sessions[token]
  if (!sess) {
    if (dirty && authDbPath) saveAuthStore(authDbPath, store)
    return null
  }
  const user = store.users.find((u) => u.id === sess.userId)
  if (!user || user.status !== 'ACTIVE') {
    delete store.sessions[token]
    dirty = true
    if (authDbPath) saveAuthStore(authDbPath, store)
    return null
  }
  if (dirty && authDbPath) {
    saveAuthStore(authDbPath, store)
  }
  return { user, token }
}

function createSessionToken(store, userId, remember) {
  const token = crypto.randomBytes(32).toString('hex')
  const ttlMs = remember ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000
  store.sessions[token] = {
    userId,
    remember: Boolean(remember),
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + ttlMs).toISOString(),
  }
  return token
}

function readSmallJsonBody(req, maxBytes = 256 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let total = 0
    let settled = false
    const fail = (err) => {
      if (settled) return
      settled = true
      reject(err)
    }
    req.on('data', (chunk) => {
      if (settled) return
      total += chunk.length
      if (total > maxBytes) {
        chunks.length = 0
        req.pause()
        fail(Object.assign(new Error('Payload prea mare.'), { statusCode: 413 }))
        setImmediate(() => {
          if (!req.destroyed) req.destroy()
        })
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (settled) return
      try {
        const raw = Buffer.concat(chunks).toString('utf8')
        settled = true
        resolve(JSON.parse(raw || '{}'))
      } catch {
        fail(Object.assign(new Error('JSON invalid.'), { statusCode: 400 }))
      }
    })
    req.on('error', (err) => fail(err))
    req.on('aborted', () => {
      fail(Object.assign(new Error('Cererea a fost întreruptă.'), { statusCode: 400 }))
    })
  })
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(payload))
}

function countActiveAdmins(users, scope = '', excludeId = '') {
  return users.filter(
    (u) =>
      u.role === 'ADMIN' &&
      u.status === 'ACTIVE' &&
      u.id !== excludeId &&
      (!scope || resolveUserTenantScope(u) === scope)
  ).length
}

function filterUsersForScope(users, requesterScope) {
  if (requesterScope === 'all') return users
  return users.filter((u) => resolveUserTenantScope(u) === requesterScope)
}

export function resolveDefaultAuthDbPath(rootDir) {
  if (process.env.AUTH_DB_PATH) {
    return path.resolve(process.env.AUTH_DB_PATH)
  }
  if (process.env.RAILWAY_VOLUME_MOUNT_PATH) {
    return path.resolve(process.env.RAILWAY_VOLUME_MOUNT_PATH, 'auth-users.json')
  }
  if (process.env.ACTE_FLOTA_DIR) {
    return path.resolve(path.dirname(path.resolve(process.env.ACTE_FLOTA_DIR)), 'auth-users.json')
  }
  return path.resolve(rootDir, '.data', 'auth-users.json')
}

export function handleAuthApiRequest(req, res, authDbPath) {
  const rawUrl = req.url || '/'
  const [reqPath, rawQuery = ''] = rawUrl.split('?')
  if (!reqPath.startsWith('/api/auth/')) {
    return false
  }

  // 1. POST /api/auth/login
  if (req.method === 'POST' && reqPath === '/api/auth/login') {
    void (async () => {
      try {
        const body = await readSmallJsonBody(req)
        const identifier = String(body.identifier || '').trim().toLowerCase()
        const password = String(body.password || '')
        const remember = Boolean(body.remember)

        if (!identifier || !password) {
          sendJson(res, 400, {
            ok: false,
            error: 'Introdu emailul (sau utilizatorul) și parola.',
          })
          return
        }

        const rateKey = `login:${getClientIp(req)}:${identifier}`
        if (isAuthRateLimited(rateKey)) {
          sendJson(res, 429, {
            ok: false,
            error: 'Prea multe încercări eșuate de autentificare. Încearcă din nou peste 5 minute.',
          })
          return
        }

        const store = loadAuthStore(authDbPath)
        const user = store.users.find(
          (u) =>
            String(u.email || '').toLowerCase() === identifier ||
            String(u.username || '').toLowerCase() === identifier
        )

        if (!user) {
          await verifyPasswordAsync(password, DUMMY_SALT, DUMMY_HASH)
          recordAuthFailure(rateKey)
          sendJson(res, 401, {
            ok: false,
            error: 'Email / utilizator sau parolă incorectă.',
          })
          return
        }

        if (!user.passwordHash || !user.passwordSalt) {
          await verifyPasswordAsync(password, DUMMY_SALT, DUMMY_HASH)
          recordAuthFailure(rateKey)
          if (user.status === 'DISABLED') {
            sendJson(res, 403, {
              ok: false,
              error: 'Acest cont este blocat. Contactează administratorul.',
            })
            return
          }
          if (user.status === 'INVITED') {
            sendJson(res, 403, {
              ok: false,
              error: 'Contul așteaptă activarea prin linkul de invitație.',
            })
            return
          }
          sendJson(res, 401, {
            ok: false,
            error: 'Email / utilizator sau parolă incorectă.',
          })
          return
        }

        const passwordValid = await verifyPasswordAsync(
          password,
          user.passwordSalt,
          user.passwordHash
        )
        if (!passwordValid) {
          recordAuthFailure(rateKey)
          sendJson(res, 401, {
            ok: false,
            error: 'Email / utilizator sau parolă incorectă.',
          })
          return
        }

        if (user.status === 'DISABLED') {
          recordAuthFailure(rateKey)
          sendJson(res, 403, {
            ok: false,
            error: 'Acest cont este blocat. Contactează administratorul.',
          })
          return
        }

        if (user.status === 'INVITED') {
          recordAuthFailure(rateKey)
          sendJson(res, 403, {
            ok: false,
            error: 'Contul așteaptă activarea prin linkul de invitație.',
          })
          return
        }

        resetAuthRateLimit(rateKey)
        const freshStore = loadAuthStore(authDbPath)
        const freshUser = freshStore.users.find((u) => u.id === user.id)
        if (!freshUser || freshUser.status === 'DISABLED') {
          sendJson(res, 403, {
            ok: false,
            error: 'Acest cont este blocat. Contactează administratorul.',
          })
          return
        }

        freshUser.status = 'ACTIVE'
        freshUser.lastLoginAt = new Date().toISOString()
        const token = createSessionToken(freshStore, freshUser.id, remember)
        saveAuthStore(authDbPath, freshStore)
        await flushPostgresWrites()

        sendJson(res, 200, {
          ok: true,
          token,
          user: toPublicUser(freshUser),
        })
      } catch (err) {
        const code =
          err && typeof err === 'object' && 'statusCode' in err
            ? Number(err.statusCode) || 500
            : 500
        sendJson(res, code, {
          ok: false,
          error: err instanceof Error ? err.message : 'Eroare la autentificare.',
        })
      }
    })()
    return true
  }

  // 2. GET /api/auth/me
  if (req.method === 'GET' && reqPath === '/api/auth/me') {
    const store = loadAuthStore(authDbPath)
    const found = resolveSessionUser(store, req, authDbPath)
    if (!found) {
      sendJson(res, 401, { ok: false, error: 'Sesiune expirată sau neautentificată.' })
      return true
    }
    sendJson(res, 200, { ok: true, user: toPublicUser(found.user) })
    return true
  }

  // 3. POST /api/auth/logout
  if (req.method === 'POST' && reqPath === '/api/auth/logout') {
    const store = loadAuthStore(authDbPath)
    const token = readBearerToken(req)
    if (token && store.sessions[token]) {
      delete store.sessions[token]
      saveAuthStore(authDbPath, store)
    }
    sendJson(res, 200, { ok: true })
    return true
  }

  // 4. GET /api/auth/invite?token=...
  if (req.method === 'GET' && reqPath === '/api/auth/invite') {
    const params = new URLSearchParams(rawQuery)
    const token = String(params.get('token') || '').trim()
    const rateKey = `invite:${getClientIp(req)}:${token || 'empty'}`
    if (isAuthRateLimited(rateKey)) {
      sendJson(res, 429, {
        ok: false,
        error: 'Prea multe încercări eșuate pentru invitație. Încearcă din nou peste 5 minute.',
      })
      return true
    }
    if (!token) {
      recordAuthFailure(rateKey)
      sendJson(res, 400, { ok: false, error: 'Lipsește codul invitației.' })
      return true
    }
    const store = loadAuthStore(authDbPath)
    const user = store.users.find((u) => u.inviteToken && u.inviteToken === token)
    if (!user) {
      recordAuthFailure(rateKey)
      sendJson(res, 404, { ok: false, error: 'Invitația nu există sau a fost deja folosită.' })
      return true
    }
    if (user.inviteExpiresAt && Date.parse(user.inviteExpiresAt) <= Date.now()) {
      recordAuthFailure(rateKey)
      sendJson(res, 410, { ok: false, error: 'Linkul de invitație a expirat.' })
      return true
    }
    sendJson(res, 200, {
      ok: true,
      invite: {
        name: user.name,
        email: user.email,
        username: user.username,
        role: user.role,
        driverTrailerId: user.driverTrailerId || '',
        expiresAt: user.inviteExpiresAt || '',
      },
    })
    return true
  }

  // 5. POST /api/auth/accept-invite
  if (req.method === 'POST' && reqPath === '/api/auth/accept-invite') {
    void (async () => {
      try {
        const body = await readSmallJsonBody(req)
        const token = String(body.token || '').trim()
        const password = String(body.password || '')
        const remember = Boolean(body.remember)
        const rateKey = `invite:${getClientIp(req)}:${token || 'empty'}`

        if (isAuthRateLimited(rateKey)) {
          sendJson(res, 429, {
            ok: false,
            error: 'Prea multe încercări eșuate pentru invitație. Încearcă din nou peste 5 minute.',
          })
          return
        }

        if (!token) {
          recordAuthFailure(rateKey)
          sendJson(res, 400, { ok: false, error: 'Lipsește codul invitației.' })
          return
        }
        if (password.length < 6) {
          recordAuthFailure(rateKey)
          sendJson(res, 400, {
            ok: false,
            error: 'Parola trebuie să conțină cel puțin 6 caractere.',
          })
          return
        }

        const store = loadAuthStore(authDbPath)
        const user = store.users.find((u) => u.inviteToken && u.inviteToken === token)
        if (!user) {
          recordAuthFailure(rateKey)
          sendJson(res, 404, {
            ok: false,
            error: 'Invitația nu există sau a fost deja activată.',
          })
          return
        }
        if (user.inviteExpiresAt && Date.parse(user.inviteExpiresAt) <= Date.now()) {
          recordAuthFailure(rateKey)
          sendJson(res, 410, { ok: false, error: 'Linkul de invitație a expirat.' })
          return
        }

        const desiredUsername =
          body.username !== undefined && String(body.username).trim()
            ? normalizeUsername(body.username, user.email)
            : ''
        if (desiredUsername) {
          const conflict = store.users.some(
            (other) =>
              other.id !== user.id &&
              String(other.username || '').toLowerCase() === desiredUsername
          )
          if (conflict) {
            recordAuthFailure(rateKey)
            sendJson(res, 409, {
              ok: false,
              error: 'Acest nume de utilizator este deja folosit.',
            })
            return
          }
        }

        const { salt, hash } = await hashPasswordAsync(password)

        const freshStore = loadAuthStore(authDbPath)
        const freshUser = freshStore.users.find(
          (u) => u.id === user.id && u.inviteToken && u.inviteToken === token
        )
        if (!freshUser) {
          recordAuthFailure(rateKey)
          sendJson(res, 404, {
            ok: false,
            error: 'Invitația nu există sau a fost deja activată.',
          })
          return
        }

        if (body.name !== undefined && String(body.name).trim()) {
          freshUser.name = String(body.name).trim().slice(0, 80)
        }
        if (desiredUsername) {
          const conflict = freshStore.users.some(
            (other) =>
              other.id !== freshUser.id &&
              String(other.username || '').toLowerCase() === desiredUsername
          )
          if (conflict) {
            recordAuthFailure(rateKey)
            sendJson(res, 409, {
              ok: false,
              error: 'Acest nume de utilizator este deja folosit.',
            })
            return
          }
          freshUser.username = desiredUsername
        }

        freshUser.passwordSalt = salt
        freshUser.passwordHash = hash
        freshUser.status = 'ACTIVE'
        freshUser.inviteToken = ''
        freshUser.inviteExpiresAt = ''
        freshUser.lastLoginAt = new Date().toISOString()

        const sessionToken = createSessionToken(freshStore, freshUser.id, remember)
        saveAuthStore(authDbPath, freshStore)
        await flushPostgresWrites()
        resetAuthRateLimit(rateKey)

        sendJson(res, 200, {
          ok: true,
          token: sessionToken,
          user: toPublicUser(freshUser),
        })
      } catch (err) {
        const code =
          err && typeof err === 'object' && 'statusCode' in err
            ? Number(err.statusCode) || 500
            : 500
        sendJson(res, code, {
          ok: false,
          error: err instanceof Error ? err.message : 'Eroare la activarea contului.',
        })
      }
    })()
    return true
  }

  // 5b. POST /api/auth/me/preferences (salvare preferințe personale pentru ORICE utilizator autentificat)
  if (req.method === 'POST' && reqPath === '/api/auth/me/preferences') {
    void (async () => {
      try {
        const store = loadAuthStore(authDbPath)
        const found = resolveSessionUser(store, req, authDbPath)
        if (!found) {
          sendJson(res, 401, {
            ok: false,
            error: 'Autentificare necesară pentru salvarea preferințelor.',
          })
          return
        }
        const body = await readSmallJsonBody(req)
        const nextBnr = normalizeBnrCurrencies(body?.bnrCurrencies)
        if (!nextBnr) {
          sendJson(res, 400, {
            ok: false,
            error: 'Selectează cel puțin o valută validă (ex: EUR, PLN, HUF).',
          })
          return
        }
        const freshStore = loadAuthStore(authDbPath)
        const freshUser = freshStore.users.find((u) => u.id === found.user.id)
        if (!freshUser || freshUser.status !== 'ACTIVE') {
          sendJson(res, 401, { ok: false, error: 'Cont indisponibil.' })
          return
        }
        freshUser.bnrCurrencies = nextBnr
        saveAuthStore(authDbPath, freshStore)
        await flushPostgresWrites()
        sendJson(res, 200, { ok: true, user: toPublicUser(freshUser) })
      } catch (err) {
        const code =
          err && typeof err === 'object' && 'statusCode' in err
            ? Number(err.statusCode) || 500
            : 500
        sendJson(res, code, {
          ok: false,
          error: err instanceof Error ? err.message : 'Eroare la salvarea preferințelor.',
        })
      }
    })()
    return true
  }

  // Admin-only endpoints below
  const store = loadAuthStore(authDbPath)
  const session = resolveSessionUser(store, req, authDbPath)
  if (!session || session.user.role !== 'ADMIN') {
    sendJson(res, 403, {
      ok: false,
      error: 'Acces permis exclusiv administratorilor.',
    })
    return true
  }

  // 6. GET /api/auth/users
  if (req.method === 'GET' && reqPath === '/api/auth/users') {
    const requesterScope = resolveUserTenantScope(session.user)
    sendJson(res, 200, {
      ok: true,
      users: filterUsersForScope(store.users, requesterScope).map(toAdminUser),
    })
    return true
  }

  // 7. POST /api/auth/users/invite
  if (req.method === 'POST' && reqPath === '/api/auth/users/invite') {
    void (async () => {
      try {
        const body = await readSmallJsonBody(req)
        const name = String(body.name || '').trim().slice(0, 80)
        const email = String(body.email || '').trim().toLowerCase()
        const role = String(body.role || 'DISPECER').toUpperCase()
        const requesterScope = resolveUserTenantScope(session.user)
        if (
          requesterScope !== 'all' &&
          body.tenantId !== undefined &&
          String(body.tenantId).trim().toLowerCase() !== requesterScope
        ) {
          sendJson(res, 403, {
            ok: false,
            error: 'Nu poți crea utilizatori în altă organizație.',
          })
          return
        }
        const requestedTenant =
          requesterScope === 'all'
            ? normalizeTenantScope(body.tenantId || 'blue-trans', role)
            : normalizeTenantScope(requesterScope, role)
        const driverTrailerId =
          role === 'SOFER' ? String(body.driverTrailerId || 'BH 67 STS').trim() : ''
        const initialPassword = String(body.initialPassword || '')

        if (!name || !email || !email.includes('@')) {
          sendJson(res, 400, {
            ok: false,
            error: 'Completează numele și o adresă de email validă.',
          })
          return
        }
        if (!VALID_ROLES.has(role)) {
          sendJson(res, 400, { ok: false, error: 'Rol invalid.' })
          return
        }
        if (initialPassword && initialPassword.length < 6) {
          sendJson(res, 400, {
            ok: false,
            error: 'Parola trebuie să aibă cel puțin 6 caractere.',
          })
          return
        }

        const hashed = initialPassword ? await hashPasswordAsync(initialPassword) : null

        const freshStore = loadAuthStore(authDbPath)
        if (freshStore.users.some((u) => String(u.email).toLowerCase() === email)) {
          sendJson(res, 409, {
            ok: false,
            error: 'Există deja un utilizator cu acest email.',
          })
          return
        }

        let username = normalizeUsername(body.username, email)
        if (!username) username = `user.${Date.now().toString().slice(-4)}`
        let suffix = 2
        const baseUsername = username
        while (
          freshStore.users.some((u) => String(u.username).toLowerCase() === username)
        ) {
          username = `${baseUsername}${suffix}`
          suffix += 1
        }

        const now = new Date().toISOString()
        let passwordSalt = ''
        let passwordHash = ''
        let status = 'INVITED'
        let inviteToken = ''
        let inviteExpiresAt = ''

        if (hashed) {
          passwordSalt = hashed.salt
          passwordHash = hashed.hash
          status = 'ACTIVE'
        } else {
          inviteToken = crypto.randomBytes(24).toString('hex')
          inviteExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
        }

        const newUser = {
          id: `usr-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`,
          name,
          email,
          username,
          role,
          tenantId: requestedTenant,
          driverTrailerId,
          status,
          passwordSalt,
          passwordHash,
          inviteToken,
          inviteExpiresAt,
          invitedBy: session.user.name,
          createdAt: now,
          lastLoginAt: '',
        }

        freshStore.users.unshift(newUser)
        saveAuthStore(authDbPath, freshStore)
        await flushPostgresWrites()

        sendJson(res, 200, {
          ok: true,
          user: toAdminUser(newUser),
          users: filterUsersForScope(freshStore.users, requesterScope).map(toAdminUser),
        })
      } catch (err) {
        const code =
          err && typeof err === 'object' && 'statusCode' in err
            ? Number(err.statusCode) || 500
            : 500
        sendJson(res, code, {
          ok: false,
          error: err instanceof Error ? err.message : 'Eroare la crearea invitației.',
        })
      }
    })()
    return true
  }

  // 8. POST /api/auth/users/update
  if (req.method === 'POST' && reqPath === '/api/auth/users/update') {
    void (async () => {
      try {
        const body = await readSmallJsonBody(req)
        const targetId = String(body.id || '').trim()
        const hasNewPassword =
          body.newPassword !== undefined && String(body.newPassword).length > 0
        const rawPass = hasNewPassword ? String(body.newPassword) : ''
        if (hasNewPassword && rawPass.length < 6) {
          sendJson(res, 400, {
            ok: false,
            error: 'Parola nouă trebuie să aibă cel puțin 6 caractere.',
          })
          return
        }

        const hashed = hasNewPassword ? await hashPasswordAsync(rawPass) : null

        const freshStore = loadAuthStore(authDbPath)
        const user = freshStore.users.find((u) => u.id === targetId)
        if (!user) {
          sendJson(res, 404, { ok: false, error: 'Utilizatorul nu a fost găsit.' })
          return
        }

        const prevRole = user.role
        const prevTenant = resolveUserTenantScope(user)
        const requesterScope = resolveUserTenantScope(session.user)
        if (requesterScope !== 'all' && prevTenant !== requesterScope) {
          sendJson(res, 403, {
            ok: false,
            error: 'Nu poți modifica utilizatori din altă organizație.',
          })
          return
        }
        if (
          requesterScope !== 'all' &&
          body.tenantId !== undefined &&
          String(body.tenantId).trim().toLowerCase() !== requesterScope
        ) {
          sendJson(res, 403, {
            ok: false,
            error: 'Nu poți muta utilizatori în altă organizație.',
          })
          return
        }

        const nextRole =
          body.role !== undefined ? String(body.role).toUpperCase() : user.role
        const nextStatus =
          body.status !== undefined ? String(body.status).toUpperCase() : user.status
        const nextTenant =
          body.tenantId !== undefined && requesterScope === 'all'
            ? normalizeTenantScope(body.tenantId, nextRole)
            : normalizeTenantScope(prevTenant, nextRole)

        if (!VALID_ROLES.has(nextRole)) {
          sendJson(res, 400, { ok: false, error: 'Rol invalid.' })
          return
        }
        if (!VALID_STATUSES.has(nextStatus)) {
          sendJson(res, 400, { ok: false, error: 'Status invalid.' })
          return
        }

        if (
          user.role === 'ADMIN' &&
          user.status === 'ACTIVE' &&
          (nextRole !== 'ADMIN' || nextStatus !== 'ACTIVE' || nextTenant !== prevTenant) &&
          countActiveAdmins(freshStore.users, prevTenant, user.id) === 0
        ) {
          sendJson(res, 400, {
            ok: false,
            error: 'Nu poți dezactiva sau schimba rolul ultimului administrator activ.',
          })
          return
        }

        if (body.name !== undefined && String(body.name).trim()) {
          user.name = String(body.name).trim().slice(0, 80)
        }

        if (body.email !== undefined && String(body.email).trim()) {
          const nextEmail = String(body.email).trim().toLowerCase()
          if (!nextEmail.includes('@')) {
            sendJson(res, 400, { ok: false, error: 'Adresă de email invalidă.' })
            return
          }
          const dupEmail = freshStore.users.some(
            (u) => u.id !== user.id && String(u.email).toLowerCase() === nextEmail
          )
          if (dupEmail) {
            sendJson(res, 409, { ok: false, error: 'Email deja utilizat de alt cont.' })
            return
          }
          user.email = nextEmail
        }

        if (body.username !== undefined && String(body.username).trim()) {
          const nextUsername = normalizeUsername(body.username, user.email)
          const dupUser = freshStore.users.some(
            (u) => u.id !== user.id && String(u.username).toLowerCase() === nextUsername
          )
          if (dupUser) {
            sendJson(res, 409, { ok: false, error: 'Nume de utilizator deja folosit.' })
            return
          }
          if (nextUsername) user.username = nextUsername
        }

        user.role = nextRole
        user.tenantId = nextTenant
        user.driverTrailerId =
          nextRole === 'SOFER'
            ? String(body.driverTrailerId || user.driverTrailerId || 'BH 67 STS').trim()
            : ''
        user.status = nextStatus

        if (hashed) {
          user.passwordSalt = hashed.salt
          user.passwordHash = hashed.hash
          user.inviteToken = ''
          user.inviteExpiresAt = ''
          if (user.status === 'INVITED') {
            user.status = 'ACTIVE'
          }
        } else if (body.regenerateInvite) {
          user.inviteToken = crypto.randomBytes(24).toString('hex')
          user.inviteExpiresAt = new Date(
            Date.now() + 7 * 24 * 60 * 60 * 1000
          ).toISOString()
          if (!user.passwordHash) {
            user.status = 'INVITED'
          }
        }

        if (prevRole !== user.role || prevTenant !== user.tenantId || user.status !== 'ACTIVE' || Boolean(hashed)) {
          for (const [tok, s] of Object.entries(freshStore.sessions)) {
            if (s && s.userId === user.id) {
              delete freshStore.sessions[tok]
            }
          }
        }

        saveAuthStore(authDbPath, freshStore)
        await flushPostgresWrites()
        sendJson(res, 200, {
          ok: true,
          user: toAdminUser(user),
          users: filterUsersForScope(freshStore.users, requesterScope).map(toAdminUser),
        })
      } catch (err) {
        const code =
          err && typeof err === 'object' && 'statusCode' in err
            ? Number(err.statusCode) || 500
            : 500
        sendJson(res, code, {
          ok: false,
          error: err instanceof Error ? err.message : 'Eroare la actualizarea contului.',
        })
      }
    })()
    return true
  }

  // 9. POST /api/auth/users/delete
  if (req.method === 'POST' && reqPath === '/api/auth/users/delete') {
    void (async () => {
      try {
        const body = await readSmallJsonBody(req)
        const targetId = String(body.id || '').trim()
        if (targetId === session.user.id) {
          sendJson(res, 400, {
            ok: false,
            error: 'Nu îți poți șterge propriul cont conectat.',
          })
          return
        }
        const freshStore = loadAuthStore(authDbPath)
        const target = freshStore.users.find((u) => u.id === targetId)
        if (!target) {
          sendJson(res, 404, { ok: false, error: 'Contul nu există.' })
          return
        }
        const requesterScope = resolveUserTenantScope(session.user)
        const targetScope = resolveUserTenantScope(target)
        if (requesterScope !== 'all' && targetScope !== requesterScope) {
          sendJson(res, 403, {
            ok: false,
            error: 'Nu poți șterge utilizatori din altă organizație.',
          })
          return
        }
        if (
          target.role === 'ADMIN' &&
          target.status === 'ACTIVE' &&
          countActiveAdmins(freshStore.users, targetScope, target.id) === 0
        ) {
          sendJson(res, 400, {
            ok: false,
            error: 'Nu poți șterge ultimul administrator activ.',
          })
          return
        }

        freshStore.users = freshStore.users.filter((u) => u.id !== targetId)
        for (const [tok, s] of Object.entries(freshStore.sessions)) {
          if (s && s.userId === targetId) {
            delete freshStore.sessions[tok]
          }
        }
        saveAuthStore(authDbPath, freshStore)
        await flushPostgresWrites()

        sendJson(res, 200, {
          ok: true,
          users: filterUsersForScope(freshStore.users, requesterScope).map(toAdminUser),
        })
      } catch (err) {
        const code =
          err && typeof err === 'object' && 'statusCode' in err
            ? Number(err.statusCode) || 500
            : 500
        sendJson(res, code, {
          ok: false,
          error: err instanceof Error ? err.message : 'Eroare la ștergerea contului.',
        })
      }
    })()
    return true
  }

  sendJson(res, 404, { ok: false, error: 'Endpoint necunoscut.' })
  return true
}

export function authenticateApiRequest(req, authDbPath, fallbackToken = '') {
  const store = loadAuthStore(authDbPath)
  const found = resolveSessionUser(store, req, authDbPath, fallbackToken)
  if (!found) return null
  return { user: toPublicUser(found.user), token: found.token }
}

let cachedFallbackEphemeralSecret = ''

function getOrCreateHmacSecret(authDbPath) {
  const envSecret = String(process.env.TMS_TOKEN_SECRET || '').trim()
  if (envSecret) {
    return envSecret
  }
  const resolvedDbPath = authDbPath || resolveDefaultAuthDbPath(process.cwd())
  const secretPath = path.join(path.dirname(resolvedDbPath), '.hmac-secret')
  try {
    if (fs.existsSync(secretPath)) {
      const existing = fs.readFileSync(secretPath, 'utf8').trim()
      if (existing) return existing
    }
    fs.mkdirSync(path.dirname(secretPath), { recursive: true })
    const generated = crypto.randomBytes(32).toString('hex')
    try {
      fs.writeFileSync(secretPath, generated + '\n', {
        encoding: 'utf8',
        flag: 'wx',
        mode: 0o600,
      })
      void syncHmacSecretToPg(generated)
      return generated
    } catch (err) {
      if (err && typeof err === 'object' && 'code' in err && err.code === 'EEXIST') {
        const wonRace = fs.readFileSync(secretPath, 'utf8').trim()
        if (wonRace) return wonRace
      }
      throw err
    }
  } catch {
    if (!cachedFallbackEphemeralSecret) {
      cachedFallbackEphemeralSecret = crypto.randomBytes(32).toString('hex')
    }
    return cachedFallbackEphemeralSecret
  }
}

export function issueDriverPortalToken(authDbPath, options = {}) {
  const { tenantId = 'blue-trans', plate = '', pinVerified = false } = options || {}
  const nowMs = Date.now()
  const ttlMs = 12 * 60 * 60 * 1000
  const payload = {
    tenantId: String(tenantId || 'blue-trans').trim() || 'blue-trans',
    plate: String(plate || '').trim(),
    pinVerified: Boolean(pinVerified),
    iat: nowMs,
    exp: nowMs + ttlMs,
  }
  const payloadB64Url = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  const secret = getOrCreateHmacSecret(authDbPath)
  const sigB64Url = crypto
    .createHmac('sha256', secret)
    .update(`drv.${payloadB64Url}`)
    .digest('base64url')
  return `drv.${payloadB64Url}.${sigB64Url}`
}

export function verifyDriverPortalToken(authDbPath, token) {
  if (!token || typeof token !== 'string') return null
  const trimmed = token.trim()
  if (!trimmed.startsWith('drv.')) return null
  const parts = trimmed.split('.')
  if (parts.length !== 3 || parts[0] !== 'drv' || !parts[1] || !parts[2]) {
    return null
  }
  try {
    const secret = getOrCreateHmacSecret(authDbPath)
    const expectedSig = crypto
      .createHmac('sha256', secret)
      .update(`drv.${parts[1]}`)
      .digest()
    const actualSig = Buffer.from(parts[2], 'base64url')
    if (actualSig.length !== expectedSig.length) return null
    if (!crypto.timingSafeEqual(actualSig, expectedSig)) return null
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'))
    if (!payload || typeof payload !== 'object') return null
    if (typeof payload.exp !== 'number' || payload.exp <= Date.now()) return null
    return payload
  } catch {
    return null
  }
}

export function authorizeActeFlotaRequest(
  req,
  queryParams,
  authDbPath,
  { requireWrite = false } = {}
) {
  const qp =
    queryParams && typeof queryParams.get === 'function'
      ? queryParams
      : new URLSearchParams('')
  const session = authenticateApiRequest(req, authDbPath, qp.get('token') || '')
  if (session) {
    if (
      requireWrite &&
      session.user.role !== 'ADMIN' &&
      session.user.role !== 'DISPECER'
    ) {
      return {
        ok: false,
        status: 403,
        error: 'Acces permis doar administratorilor și dispecerilor.',
      }
    }
    return {
      ok: true,
      mode: 'session',
      session,
    }
  }

  if (!requireWrite) {
    const headerToken = req.headers['x-driver-token']
    const rawDriverToken = String(
      qp.get('driverToken') ||
        (Array.isArray(headerToken) ? headerToken[0] : headerToken) ||
        ''
    ).trim()
    const driverTokenPayload = verifyDriverPortalToken(authDbPath, rawDriverToken)
    if (driverTokenPayload) {
      return {
        ok: true,
        mode: 'driver-portal',
        driverTokenPayload,
      }
    }
  }

  return {
    ok: false,
    status: 401,
    error: 'Autentificare necesară pentru accesarea documentelor flotei.',
  }
}

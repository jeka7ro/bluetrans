import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';

let pgPool = null;
let tablesReady = false;
let lastSyncAt = '';
let lastError = '';
let configuredDbUrl = '';
const writeChains = new Map();

function writeJsonAtomic(filePath, payload) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  try {
    fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
    fs.renameSync(tmpPath, filePath);
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {
      // ignore temp cleanup failure
    }
    throw err;
  }
}

function readJsonSafe(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function isPostgresBlockedForTest() {
  if (process.env.DISABLE_POSTGRES === '1') return true;
  const tmsDir = String(process.env.TMS_DATA_DIR || '');
  return /(?:^|[/\\])(pw[_-]|pw_|\.w1-verify)/i.test(tmsDir);
}

export function isPostgresConfigured() {
  if (isPostgresBlockedForTest()) return false;
  return Boolean(String(process.env.DATABASE_URL || '').trim());
}

export function getPostgresStatus() {
  const configured = isPostgresConfigured();
  return {
    configured,
    connected: Boolean(pgPool && tablesReady),
    dbMode: pgPool && tablesReady ? 'postgresql' : 'json-file',
    tablesReady,
    lastSyncAt: lastSyncAt || null,
    lastError: lastError || null,
    pendingWrites: writeChains.size,
  };
}

function resolvePgSslConfig(dbUrl) {
  try {
    const u = new URL(dbUrl);
    const host = (u.hostname || '').toLowerCase();
    const sslMode = (u.searchParams.get('sslmode') || '').toLowerCase();
    if (
      sslMode === 'disable' ||
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.endsWith('.railway.internal')
    ) {
      return false;
    }
    return { rejectUnauthorized: false };
  } catch {
    return { rejectUnauthorized: false };
  }
}

function enqueueWrite(key, taskFn) {
  if (!pgPool || !tablesReady) return Promise.resolve();
  const prev = writeChains.get(key) || Promise.resolve();
  const next = prev
    .catch(() => {})
    .then(async () => {
      await taskFn();
      lastSyncAt = new Date().toISOString();
      lastError = '';
    })
    .catch((err) => {
      lastError = err instanceof Error ? err.message : String(err);
      console.error(`[dbPostgres] Eroare sincronizare (${key}):`, lastError);
    })
    .finally(() => {
      if (writeChains.get(key) === next) {
        writeChains.delete(key);
      }
    });
  writeChains.set(key, next);
  return next;
}

export async function flushPostgresWrites() {
  if (writeChains.size === 0) return;
  await Promise.allSettled(Array.from(writeChains.values()));
}

async function ensureSchema(client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS app_tenants (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      vat_code TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      plan TEXT NOT NULL DEFAULT 'Enterprise',
      payload JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS app_workspaces (
      tenant_id TEXT PRIMARY KEY REFERENCES app_tenants(id) ON DELETE CASCADE,
      rev INTEGER NOT NULL DEFAULT 0,
      initialized BOOLEAN NOT NULL DEFAULT FALSE,
      production_mode BOOLEAN NOT NULL DEFAULT FALSE,
      clients_count INTEGER NOT NULL DEFAULT 0,
      updated_by TEXT NOT NULL DEFAULT '',
      payload JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS app_clients (
      tenant_id TEXT NOT NULL REFERENCES app_tenants(id) ON DELETE CASCADE,
      client_id TEXT NOT NULL,
      name TEXT NOT NULL,
      country_code TEXT NOT NULL DEFAULT 'RO',
      vat_code TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      rating_grade TEXT,
      risk_level TEXT,
      payload JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (tenant_id, client_id)
    );

    CREATE INDEX IF NOT EXISTS idx_app_clients_vat ON app_clients (tenant_id, vat_code);
    CREATE INDEX IF NOT EXISTS idx_app_clients_name ON app_clients (tenant_id, name);

    CREATE TABLE IF NOT EXISTS app_users (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL DEFAULT 'blue-trans',
      email TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      status TEXT NOT NULL,
      payload JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS app_kv_state (
      key TEXT PRIMARY KEY,
      payload JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

async function upsertTenantListTx(client, tenants) {
  const list = Array.isArray(tenants) ? tenants : [];
  const validIds = [];
  for (const t of list) {
    if (!t || typeof t !== 'object' || !t.id) continue;
    const id = String(t.id).trim();
    validIds.push(id);
    await client.query(
      `INSERT INTO app_tenants (id, name, vat_code, city, plan, payload, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, NOW())
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name,
         vat_code = EXCLUDED.vat_code,
         city = EXCLUDED.city,
         plan = EXCLUDED.plan,
         payload = EXCLUDED.payload,
         updated_at = NOW()`,
      [
        id,
        String(t.name || id),
        String(t.vatCode || ''),
        String(t.city || ''),
        String(t.plan || 'Enterprise'),
        JSON.stringify(t),
      ]
    );
  }
  if (validIds.length > 0) {
    await client.query('DELETE FROM app_tenants WHERE id <> ALL($1::text[])', [validIds]);
  }
}

async function upsertWorkspaceTx(client, ws) {
  if (!ws || typeof ws !== 'object' || !ws.tenantId) return;
  const tenantId = String(ws.tenantId).trim();
  const fallbackTenantPayload = {
    id: tenantId,
    name: ws.integrationSecrets?.anafCompanyName || tenantId,
    vatCode: ws.integrationSecrets?.anafCompanyCif || '',
    city: '',
    plan: 'Enterprise',
  };
  await client.query(
    `INSERT INTO app_tenants (id, name, vat_code, city, plan, payload, updated_at)
     VALUES ($1, $2, $3, '', 'Enterprise', $4::jsonb, NOW())
     ON CONFLICT (id) DO NOTHING`,
    [
      tenantId,
      fallbackTenantPayload.name,
      fallbackTenantPayload.vatCode,
      JSON.stringify(fallbackTenantPayload),
    ]
  );

  const clients = Array.isArray(ws.clients) ? ws.clients : [];
  await client.query(
    `INSERT INTO app_workspaces (
       tenant_id, rev, initialized, production_mode, clients_count, updated_by, payload, updated_at
     ) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, NOW())
     ON CONFLICT (tenant_id) DO UPDATE SET
       rev = EXCLUDED.rev,
       initialized = EXCLUDED.initialized,
       production_mode = EXCLUDED.production_mode,
       clients_count = EXCLUDED.clients_count,
       updated_by = EXCLUDED.updated_by,
       payload = EXCLUDED.payload,
       updated_at = NOW()`,
    [
      tenantId,
      Number(ws.rev || 0),
      Boolean(ws.initialized),
      Boolean(ws.productionMode),
      clients.length,
      String(ws.updatedBy || ''),
      JSON.stringify(ws),
    ]
  );

  const keptIds = [];
  for (let i = 0; i < clients.length; i += 1) {
    const c = clients[i];
    if (!c || typeof c !== 'object') continue;
    const cid = String(c.id || `cli-row-${i}`).trim();
    keptIds.push(cid);
    const vs = c.verificationSummary && typeof c.verificationSummary === 'object' ? c.verificationSummary : null;
    await client.query(
      `INSERT INTO app_clients (
         tenant_id, client_id, name, country_code, vat_code, email, phone, rating_grade, risk_level, payload, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, NOW())
       ON CONFLICT (tenant_id, client_id) DO UPDATE SET
         name = EXCLUDED.name,
         country_code = EXCLUDED.country_code,
         vat_code = EXCLUDED.vat_code,
         email = EXCLUDED.email,
         phone = EXCLUDED.phone,
         rating_grade = EXCLUDED.rating_grade,
         risk_level = EXCLUDED.risk_level,
         payload = EXCLUDED.payload,
         updated_at = NOW()`,
      [
        tenantId,
        cid,
        String(c.name || ''),
        String(c.countryCode || 'RO').toUpperCase(),
        String(c.vatCode || ''),
        String(c.email || ''),
        String(c.phone || ''),
        vs?.ratingGrade ? String(vs.ratingGrade) : null,
        vs?.riskLevel ? String(vs.riskLevel) : null,
        JSON.stringify(c),
      ]
    );
  }
  await client.query(
    'DELETE FROM app_clients WHERE tenant_id = $1 AND client_id <> ALL($2::text[])',
    [tenantId, keptIds]
  );
}

async function upsertAuthStoreTx(client, store) {
  const users = Array.isArray(store?.users) ? store.users : [];
  const sessions = store?.sessions && typeof store.sessions === 'object' ? store.sessions : {};
  const keptUserIds = [];
  for (const u of users) {
    if (!u || typeof u !== 'object' || !u.id) continue;
    const uid = String(u.id);
    keptUserIds.push(uid);
    await client.query(
      `INSERT INTO app_users (id, tenant_id, email, name, role, status, payload, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, NOW())
       ON CONFLICT (id) DO UPDATE SET
         tenant_id = EXCLUDED.tenant_id,
         email = EXCLUDED.email,
         name = EXCLUDED.name,
         role = EXCLUDED.role,
         status = EXCLUDED.status,
         payload = EXCLUDED.payload,
         updated_at = NOW()`,
      [
        uid,
        String(u.tenantId || 'blue-trans'),
        String(u.email || ''),
        String(u.name || ''),
        String(u.role || 'DISPECER'),
        String(u.status || 'ACTIVE'),
        JSON.stringify(u),
      ]
    );
  }
  if (keptUserIds.length > 0) {
    await client.query('DELETE FROM app_users WHERE id <> ALL($1::text[])', [keptUserIds]);
  }
  await client.query(
    `INSERT INTO app_kv_state (key, payload, updated_at)
     VALUES ('auth_sessions', $1::jsonb, NOW())
     ON CONFLICT (key) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
    [JSON.stringify(sessions)]
  );
}

export async function initPostgresBridge({ rootDir, authDbPath, tmsDataDir }) {
  if (!isPostgresConfigured()) {
    return { enabled: false, reason: 'no_database_url' };
  }
  const dbUrl = String(process.env.DATABASE_URL || '').trim();
  if (pgPool && tablesReady && configuredDbUrl === dbUrl) {
    return { enabled: true, alreadyReady: true };
  }

  configuredDbUrl = dbUrl;
  const pool = new Pool({
    connectionString: dbUrl,
    ssl: resolvePgSslConfig(dbUrl),
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 8000,
  });

  pool.on('error', (err) => {
    lastError = err?.message || String(err);
    console.error('[dbPostgres] Pool error:', lastError);
  });

  let connectedClient = null;
  let connectErr = null;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      connectedClient = await pool.connect();
      break;
    } catch (err) {
      connectErr = err;
      if (attempt < 3) {
        await new Promise((r) => setTimeout(r, 1000 * attempt));
      }
    }
  }

  if (!connectedClient) {
    lastError = connectErr instanceof Error ? connectErr.message : String(connectErr);
    console.error('[dbPostgres] Conexiunea PostgreSQL a eșuat (rămâne pe JSON local):', lastError);
    await pool.end().catch(() => {});
    return { enabled: false, reason: lastError };
  }

  try {
    await ensureSchema(connectedClient);
    await connectedClient.query('BEGIN');

    // 1. Hydrate or migrate Auth Users + Sessions
    const authRes = await connectedClient.query('SELECT payload FROM app_users ORDER BY id ASC');
    const sessRes = await connectedClient.query("SELECT payload FROM app_kv_state WHERE key = 'auth_sessions'");
    if (authRes.rows.length > 0) {
      const hydratedUsers = authRes.rows.map((r) => r.payload).filter(Boolean);
      const hydratedSessions = sessRes.rows[0]?.payload && typeof sessRes.rows[0].payload === 'object'
        ? sessRes.rows[0].payload
        : {};
      if (authDbPath) {
        writeJsonAtomic(authDbPath, { users: hydratedUsers, sessions: hydratedSessions });
      }
    } else if (authDbPath) {
      const diskAuth = readJsonSafe(authDbPath);
      if (diskAuth && Array.isArray(diskAuth.users) && diskAuth.users.length > 0) {
        await upsertAuthStoreTx(connectedClient, diskAuth);
      }
    }

    // 2. Hydrate or migrate HMAC Secret
    const secretDir = authDbPath ? path.dirname(authDbPath) : path.join(rootDir, '.data');
    const secretFile = path.join(secretDir, '.hmac-secret');
    const secRes = await connectedClient.query("SELECT payload FROM app_kv_state WHERE key = 'hmac_secret'");
    const pgSecret = typeof secRes.rows[0]?.payload?.secret === 'string' ? secRes.rows[0].payload.secret : '';
    if (pgSecret) {
      fs.mkdirSync(secretDir, { recursive: true });
      fs.writeFileSync(secretFile, `${pgSecret}\n`, { encoding: 'utf8', mode: 0o600 });
    } else if (fs.existsSync(secretFile)) {
      const diskSecret = fs.readFileSync(secretFile, 'utf8').trim();
      if (diskSecret) {
        await connectedClient.query(
          `INSERT INTO app_kv_state (key, payload, updated_at)
           VALUES ('hmac_secret', $1::jsonb, NOW())
           ON CONFLICT (key) DO NOTHING`,
          [JSON.stringify({ secret: diskSecret })]
        );
      }
    }

    // 3. Hydrate or migrate Tenants
    const tenantsFile = path.join(tmsDataDir, 'tenants.json');
    const tenRes = await connectedClient.query('SELECT payload FROM app_tenants ORDER BY id ASC');
    if (tenRes.rows.length > 0) {
      writeJsonAtomic(tenantsFile, tenRes.rows.map((r) => r.payload));
    } else {
      const diskTenants = readJsonSafe(tenantsFile);
      if (Array.isArray(diskTenants) && diskTenants.length > 0) {
        await upsertTenantListTx(connectedClient, diskTenants);
      }
    }

    // 4. Hydrate or migrate Workspaces & app_clients
    const wsRes = await connectedClient.query('SELECT tenant_id, payload FROM app_workspaces');
    const pgWsByTenant = new Map();
    for (const row of wsRes.rows) {
      if (row?.tenant_id && row?.payload) {
        pgWsByTenant.set(String(row.tenant_id), row.payload);
        writeJsonAtomic(path.join(tmsDataDir, `tenant_${row.tenant_id}.json`), row.payload);
      }
    }
    if (fs.existsSync(tmsDataDir)) {
      for (const entry of fs.readdirSync(tmsDataDir)) {
        const m = /^tenant_([a-zA-Z0-9_-]+)\.json$/.exec(entry);
        if (!m) continue;
        const tid = m[1];
        if (!pgWsByTenant.has(tid)) {
          const diskWs = readJsonSafe(path.join(tmsDataDir, entry));
          if (diskWs && typeof diskWs === 'object') {
            await upsertWorkspaceTx(connectedClient, { ...diskWs, tenantId: diskWs.tenantId || tid });
          }
        }
      }
    }

    // 5. Hydrate or migrate Google Places cache
    const gpFile = path.join(tmsDataDir, 'google-places-cache.json');
    const gpRes = await connectedClient.query("SELECT payload FROM app_kv_state WHERE key = 'google_places_cache'");
    if (gpRes.rows[0]?.payload && typeof gpRes.rows[0].payload === 'object') {
      writeJsonAtomic(gpFile, gpRes.rows[0].payload);
    } else {
      const diskGp = readJsonSafe(gpFile);
      if (diskGp) {
        await connectedClient.query(
          `INSERT INTO app_kv_state (key, payload, updated_at)
           VALUES ('google_places_cache', $1::jsonb, NOW())
           ON CONFLICT (key) DO NOTHING`,
          [JSON.stringify(diskGp)]
        );
      }
    }

    await connectedClient.query('COMMIT');
    pgPool = pool;
    tablesReady = true;
    lastSyncAt = new Date().toISOString();
    lastError = '';
    return {
      enabled: true,
      tenantsCount: tenRes.rows.length,
      workspacesCount: wsRes.rows.length,
      usersCount: authRes.rows.length,
    };
  } catch (err) {
    await connectedClient.query('ROLLBACK').catch(() => {});
    lastError = err instanceof Error ? err.message : String(err);
    console.error('[dbPostgres] Eroare la inițializare/migrare PostgreSQL:', lastError);
    await pool.end().catch(() => {});
    return { enabled: false, reason: lastError };
  } finally {
    connectedClient.release();
  }
}

export function syncAuthStoreToPg(store) {
  return enqueueWrite('auth', async () => {
    const client = await pgPool.connect();
    try {
      await client.query('BEGIN');
      await upsertAuthStoreTx(client, store);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  });
}

export function syncHmacSecretToPg(secret) {
  if (!secret) return Promise.resolve();
  return enqueueWrite('hmac_secret', async () => {
    await pgPool.query(
      `INSERT INTO app_kv_state (key, payload, updated_at)
       VALUES ('hmac_secret', $1::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
      [JSON.stringify({ secret: String(secret) })]
    );
  });
}

export function syncTenantsToPg(tenants) {
  return enqueueWrite('tenants', async () => {
    const client = await pgPool.connect();
    try {
      await client.query('BEGIN');
      await upsertTenantListTx(client, tenants);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  });
}

export function syncWorkspaceToPg(ws) {
  if (!ws?.tenantId) return Promise.resolve();
  return enqueueWrite(`ws:${ws.tenantId}`, async () => {
    const client = await pgPool.connect();
    try {
      await client.query('BEGIN');
      await upsertWorkspaceTx(client, ws);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  });
}

export function deleteTenantInPg(tenantId) {
  if (!tenantId) return Promise.resolve();
  return enqueueWrite(`ws:${tenantId}`, async () => {
    await pgPool.query('DELETE FROM app_tenants WHERE id = $1', [String(tenantId)]);
  });
}

export function syncGooglePlacesToPg(payload) {
  if (!payload || typeof payload !== 'object') return Promise.resolve();
  return enqueueWrite('google_places_cache', async () => {
    await pgPool.query(
      `INSERT INTO app_kv_state (key, payload, updated_at)
       VALUES ('google_places_cache', $1::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
      [JSON.stringify(payload)]
    );
  });
}

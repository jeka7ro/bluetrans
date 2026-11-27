// Blue Trans Portal PWA service worker (never caches /api/ or /acte-flota/)
const CACHE_NAME = 'bluetrans-pwa-v1';

const OFFLINE_FALLBACK_HTML =
  '<!doctype html><html lang="ro"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Blue Trans — Offline</title><style>body{margin:0;font-family:system-ui,-apple-system,sans-serif;background:#060913;color:#e2e8f0;display:grid;place-items:center;min-height:100vh;padding:24px;text-align:center}main{max-width:420px;background:#0b1326;border:1px solid rgba(148,163,184,.2);border-radius:16px;padding:28px 24px}h1{font-size:18px;margin:0 0 8px;color:#fff}p{font-size:14px;line-height:1.5;color:#94a3b8;margin:0 0 18px}button{background:#007aff;color:#fff;border:0;border-radius:10px;padding:10px 18px;font-size:14px;font-weight:600;cursor:pointer}</style></head><body><main><h1>Conexiune indisponibilă</h1><p>Aplicația Blue Trans nu poate accesa serverul momentan. Verificați conexiunea la internet și reîncercați.</p><button type="button" onclick="location.reload()">Reîncearcă</button></main></body></html>';

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (
    url.pathname === '/api' ||
    url.pathname.startsWith('/api/') ||
    url.pathname === '/acte-flota' ||
    url.pathname.startsWith('/acte-flota/')
  ) {
    return;
  }

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(() =>
        new Response(OFFLINE_FALLBACK_HTML, {
          status: 503,
          statusText: 'Service Unavailable',
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        })
      )
    );
    return;
  }

  event.respondWith(fetch(event.request).catch(() => Response.error()));
});

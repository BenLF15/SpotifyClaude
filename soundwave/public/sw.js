/* SoundWave Service Worker – installierbare App, Offline-Modus und Push-Benachrichtigungen.
   Offline: Statistiken kommen immer zuerst frisch aus dem Netz. Nur wenn das Netz fehlt, zeigt die App den
   zuletzt geladenen Stand (aus dem Cache dieses Geräts). Beim An- und Abmelden wird dieser Stand gelöscht. */
const SHELL = 'soundwave-shell-v2';
const API = 'soundwave-api-v2';
const OFFLINE_HTML = `<!doctype html><html lang="de"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>SoundWave – offline</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0a0c0b;color:#f0f2f0;
font:16px system-ui,sans-serif;text-align:center;padding:24px}p{color:#7d877f}</style></head>
<body><div><h1>Keine Verbindung</h1><p>SoundWave braucht eine Internetverbindung. Versuche es gleich noch einmal.</p></div></body></html>`;

// Nicht zwischenspeichern: Audio, Live-Daten, Downloads, Spiel-Runden
const NO_CACHE = /^\/api\/(me\/export|preview|studio|export|now-playing|nowplaying|auth|admin|push|advent|records\/(buy|open|earn))/;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil((async () => {
  const keep = [SHELL, API];
  for (const k of await caches.keys()) if (!keep.includes(k)) await caches.delete(k);
  await self.clients.claim();
})()));

const clearPrivate = () => Promise.all([caches.delete(API), caches.open(SHELL).then((c) => c.delete('/'))]);

async function networkFirst(req, cacheName, { offlineHeader = false } = {}) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(req);
    if (res.ok && res.type === 'basic') cache.put(req, res.clone()).catch(() => {});
    return res;
  } catch (err) {
    const hit = await cache.match(req);
    if (!hit) throw err;
    if (!offlineHeader) return hit;
    const h = new Headers(hit.headers); h.set('X-SoundWave-Offline', '1');
    return new Response(await hit.blob(), { status: hit.status, headers: h });
  }
}

async function staleWhileRevalidate(req) {
  const cache = await caches.open(SHELL);
  const hit = await cache.match(req);
  const net = fetch(req).then((res) => { if (res.ok && res.type === 'basic') cache.put(req, res.clone()).catch(() => {}); return res; });
  return hit || net;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.method !== 'GET') {
    // An-/Abmelden: zwischengespeicherte Daten des Kontos verwerfen (geteilte Geräte)
    if (/^\/(logout|api\/auth\/(login|register))$/.test(url.pathname)) event.waitUntil(clearPrivate());
    return;
  }
  if (req.mode === 'navigate') {
    if (url.pathname !== '/') {
      event.respondWith(fetch(req).catch(() => new Response(OFFLINE_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
      return;
    }
    event.respondWith((async () => {
      try {
        const res = await fetch(req);
        // nur die echte App-Seite merken, nicht eine Weiterleitung zum Login
        if (res.ok && !res.redirected) (await caches.open(SHELL)).put('/', res.clone()).catch(() => {});
        return res;
      } catch {
        return (await caches.match('/', { cacheName: SHELL })) || new Response(OFFLINE_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      }
    })());
    return;
  }
  if (url.pathname.startsWith('/api/')) {
    if (NO_CACHE.test(url.pathname)) return;
    event.respondWith(networkFirst(req, API, { offlineHeader: true }));
    return;
  }
  if (url.pathname.startsWith('/assets/') || url.pathname === '/app.js' || url.pathname.startsWith('/vendor/') || url.pathname.startsWith('/fonts/')) {
    event.respondWith(staleWhileRevalidate(req));
  }
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'clear-private') event.waitUntil(clearPrivate());
});

// ---------------------------------------------------------------- Push
self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch { d = { title: 'SoundWave', body: event.data?.text() || '' }; }
  event.waitUntil(self.registration.showNotification(d.title || 'SoundWave', {
    body: d.body || '', tag: d.tag || 'soundwave', renotify: false,
    icon: '/assets/icon-192.png', badge: '/assets/favicon-32.png', data: { url: d.url || '/' },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/', self.location.origin);
  const open = target.searchParams.get('open');
  event.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const win = list.find((c) => new URL(c.url).origin === self.location.origin);
    if (win) { await win.focus(); if (open) win.postMessage({ type: 'open', open }); return; }
    await self.clients.openWindow(target.href);
  })());
});

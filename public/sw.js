/* Spotlfy Service Worker – installierbare App, Offline-Modus und Push-Benachrichtigungen.
   Offline: Statistiken kommen immer zuerst frisch aus dem Netz. Nur wenn das Netz fehlt, zeigt die App den
   zuletzt geladenen Stand (aus dem Cache dieses Geräts). Bei schwachem Netz wird nicht lange gewartet: nach kurzer
   Zeit (bei 2G/Datensparmodus sofort) erscheint der gespeicherte Stand, frische Daten werden im Hintergrund geholt.
   Beim An- und Abmelden wird dieser Stand gelöscht. */
const SHELL = 'spotlfy-shell-v2'; // Cache-Namen nur ändern, wenn alte Inhalte verworfen werden sollen
const API = 'spotlfy-api-v2';
const OFFLINE_HTML = `<!doctype html><html lang="de"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Spotlfy – offline</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0a0c0b;color:#f0f2f0;
font:16px system-ui,sans-serif;text-align:center;padding:24px}p{color:#7d877f}</style></head>
<body><div><h1>Keine Verbindung</h1><p>Spotlfy braucht eine Internetverbindung. Versuche es gleich noch einmal.</p></div></body></html>`;

// Nicht zwischenspeichern: Audio, Live-Daten, Downloads, Spiel-Runden
const NO_CACHE = /^\/api\/(me\/export|preview|studio|export|now-playing|nowplaying|auth|admin|push|advent|records\/(buy|open|earn))/;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil((async () => {
  const keep = [SHELL, API];
  for (const k of await caches.keys()) if (!keep.includes(k)) await caches.delete(k);
  await self.clients.claim();
})()));

const clearPrivate = () => Promise.all([caches.delete(API), caches.open(SHELL).then((c) => c.delete('/'))]);

// ---------------------------------------------------------------- Schwaches Netz
// Antwortet das Netz nicht schnell genug, kommt sofort der gespeicherte Stand; die Anfrage läuft im Hintergrund
// weiter und legt die frischen Daten ab. Bei sehr schlechter Verbindung (2G, Datensparmodus oder mehrere sehr
// langsame/fehlgeschlagene Anfragen hintereinander) wird ohne Warten direkt der gespeicherte Stand gezeigt.
const WAIT_API = 4500;
const WAIT_PAGE = 2500;
const SLOW_MS = 7000;
const net = { slowUntil: 0, bad: [], staleServed: false, notifyT: 0 };
function poorLink() {
  const c = self.navigator.connection;
  if (c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ''))) return true;
  return Date.now() < net.slowUntil;
}
function noteFetch(ms, failed) {
  const now = Date.now();
  if (failed || ms > SLOW_MS) {
    net.bad = net.bad.filter((t) => now - t < 60_000).concat(now);
    if (net.bad.length >= 2) net.slowUntil = now + 90_000;
  } else if (ms < 1500) {
    net.bad = [];
    net.slowUntil = 0;
  }
}
// Neue Daten liegen bereit, nachdem ein gespeicherter Stand gezeigt wurde → App darf still neu laden
function notifyFresh() {
  if (!net.staleServed) return;
  clearTimeout(net.notifyT);
  net.notifyT = setTimeout(async () => {
    net.staleServed = false;
    for (const c of await self.clients.matchAll({ type: 'window' })) c.postMessage({ type: 'fresh' });
  }, 1500);
}
// Beim Speichern die Uhrzeit merken: Was gerade erst im Hintergrund geholt wurde, gilt als aktuell (kein Hinweis)
const stamped = (res) => {
  const h = new Headers(res.headers); h.set('X-Spotlfy-Saved', String(Date.now()));
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
};
const FRESH_MS = 90_000;
const withHeader = async (hit, value) => {
  const h = new Headers(hit.headers); h.set('X-Spotlfy-Offline', value);
  return new Response(await hit.blob(), { status: hit.status, headers: h });
};

async function networkFirst(event, req, cacheName, { offlineHeader = false, wait = WAIT_API } = {}) {
  const cache = await caches.open(cacheName);
  const t0 = Date.now();
  const live = fetch(req).then((res) => {
    noteFetch(Date.now() - t0, false);
    if (res.ok && res.type === 'basic') {
      const copy = res.clone();
      event.waitUntil(cache.put(req, stamped(copy)).then(notifyFresh).catch(() => {}));
    }
    return res;
  }, (err) => { noteFetch(Date.now() - t0, true); throw err; });
  event.waitUntil(live.catch(() => {}));
  const hit = await cache.match(req);
  if (!hit) return live;
  let timer;
  const timeout = new Promise((r) => { timer = setTimeout(() => r('slow'), poorLink() ? 0 : wait); });
  const first = await Promise.race([live.catch(() => 'down'), timeout]);
  clearTimeout(timer);
  if (first instanceof Response) return first;
  if (first === 'slow') {
    net.staleServed = true;
    net.slowUntil = Math.max(net.slowUntil, Date.now() + 60_000); // weitere Anfragen nicht erneut warten lassen
  }
  const age = Date.now() - Number(hit.headers.get('X-Spotlfy-Saved') || 0);
  if (!offlineHeader || (first === 'slow' && age < FRESH_MS)) return hit;
  return withHeader(hit, first === 'slow' ? 'slow' : '1');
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
      event.respondWith(fetch(req).then((res) => (res.status >= 500 ? caches.match('/', { cacheName: SHELL }).then((c) => c || res) : res)).catch(() => new Response(OFFLINE_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
      return;
    }
    // App-Seite: bei schwachem Netz nach kurzer Zeit (oder sofort) aus dem Speicher öffnen
    event.respondWith((async () => {
      const ok = (res) => res.ok && !res.redirected; // nur die echte App-Seite merken, nicht eine Weiterleitung zum Login
      const cached = await caches.match('/', { cacheName: SHELL });
      if (!cached) {
        try {
          const res = await fetch(req);
          if (ok(res)) (await caches.open(SHELL)).put('/', res.clone()).catch(() => {});
          return res;
        } catch {
          return new Response(OFFLINE_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
        }
      }
      const t0 = Date.now();
      const live = fetch(req).then((res) => {
        noteFetch(Date.now() - t0, false);
        if (ok(res)) event.waitUntil(caches.open(SHELL).then((c) => c.put('/', res.clone())).catch(() => {}));
        return res;
      }, (err) => { noteFetch(Date.now() - t0, true); throw err; });
      event.waitUntil(live.catch(() => {}));
      let timer;
      const timeout = new Promise((r) => { timer = setTimeout(() => r(null), poorLink() ? 0 : WAIT_PAGE); });
      const first = await Promise.race([live.catch(() => null), timeout]);
      clearTimeout(timer);
      if (!first) net.slowUntil = Math.max(net.slowUntil, Date.now() + 60_000);
      return first && first.status < 500 ? first : cached;
    })());
    return;
  }
  if (url.pathname.startsWith('/api/')) {
    if (NO_CACHE.test(url.pathname)) return;
    event.respondWith(networkFirst(event, req, API, { offlineHeader: true }));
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
  try { d = event.data ? event.data.json() : {}; } catch { d = { title: 'Spotlfy', body: event.data?.text() || '' }; }
  event.waitUntil(self.registration.showNotification(d.title || 'Spotlfy', {
    body: d.body || '', tag: d.tag || 'spotlfy', renotify: false,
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

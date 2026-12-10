// Konzert-Tipps: kommende Konzerte der eigenen Top-Künstler in der Nähe.
// Quelle: Ticketmaster Discovery API (TICKETMASTER_API_KEY) oder Bandsintown (BANDSINTOWN_APP_ID).
// Ohne Schlüssel ist die Funktion aus. An die Dienste gehen nur Künstlername und Ort (Stadt bzw. Koordinaten),
// keine Nutzerdaten. Ergebnisse werden je Künstler und Ort 12 Stunden zwischengespeichert.
import { query } from './db.js';
import { topArtists } from './stats.js';
import { UserError } from './users.js';

const TTL_MS = 12 * 3600e3;
const provider = () => (process.env.TICKETMASTER_API_KEY ? 'tm' : process.env.BANDSINTOWN_APP_ID ? 'bit' : null);
export const concertsEnabled = () => Boolean(provider());

const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const km = (a, b) => {
  const R = 6371; const r = (x) => (x * Math.PI) / 180;
  const dLat = r(b.lat - a.lat); const dLon = r(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

async function getJSON(url) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 9000);
  try {
    const res = await fetch(url, { signal: ctl.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) { const err = new Error(`HTTP ${res.status}`); err.status = res.status; throw err; }
    return await res.json();
  } finally { clearTimeout(timer); }
}

async function ticketmaster(artist, loc) {
  const p = new URLSearchParams({ apikey: process.env.TICKETMASTER_API_KEY, keyword: artist, classificationName: 'music', sort: 'date,asc', size: '10', locale: '*' });
  if (loc.lat != null && loc.lon != null) { p.set('latlong', `${loc.lat},${loc.lon}`); p.set('radius', String(loc.radius)); p.set('unit', 'km'); } else if (loc.city) p.set('city', loc.city);
  const d = await getJSON(`https://app.ticketmaster.com/discovery/v2/events.json?${p}`);
  const want = norm(artist);
  return (d._embedded?.events || [])
    .filter((e) => (e._embedded?.attractions || []).some((a) => norm(a.name) === want))
    .map((e) => {
      const v = e._embedded?.venues?.[0] || {};
      const img = (e.images || []).filter((i) => i.ratio === '16_9').sort((a, b) => a.width - b.width).find((i) => i.width >= 300) || e.images?.[0];
      return { id: `tm:${e.id}`, artist, name: e.name, date: e.dates?.start?.localDate || null, time: e.dates?.start?.localTime || null,
        venue: v.name || '', city: v.city?.name || '', country: v.country?.countryCode || '', url: e.url || null, image: img?.url || null,
        lat: v.location ? Number(v.location.latitude) : null, lon: v.location ? Number(v.location.longitude) : null };
    });
}

async function bandsintown(artist, loc) {
  const d = await getJSON(`https://rest.bandsintown.com/artists/${encodeURIComponent(artist)}/events?app_id=${encodeURIComponent(process.env.BANDSINTOWN_APP_ID)}&date=upcoming`);
  const list = Array.isArray(d) ? d : [];
  return list.map((e) => ({
    id: `bit:${e.id}`, artist, name: e.title || artist, date: String(e.datetime || '').slice(0, 10) || null, time: String(e.datetime || '').slice(11, 16) || null,
    venue: e.venue?.name || '', city: e.venue?.city || '', country: e.venue?.country || '', url: e.url || e.offers?.[0]?.url || null, image: null,
    lat: e.venue?.latitude != null ? Number(e.venue.latitude) : null, lon: e.venue?.longitude != null ? Number(e.venue.longitude) : null,
  })).filter((e) => {
    if (loc.lat != null && loc.lon != null && e.lat != null && e.lon != null) return km(loc, e) <= loc.radius;
    return loc.city && norm(e.city) === norm(loc.city);
  });
}

async function eventsFor(artist, loc) {
  const pv = provider();
  const locKey = loc.lat != null ? `${loc.lat.toFixed(2)},${loc.lon.toFixed(2)},${loc.radius}` : `${norm(loc.city)},${loc.radius}`;
  const key = `${pv}|${norm(artist)}|${locKey}`;
  const { rows } = await query('SELECT data, fetched_at FROM concert_cache WHERE key = $1', [key]);
  if (rows[0] && Date.now() - new Date(rows[0].fetched_at) < TTL_MS) return rows[0].data;
  let data = [];
  try { data = pv === 'tm' ? await ticketmaster(artist, loc) : await bandsintown(artist, loc); } catch (err) {
    if (rows[0]) return rows[0].data; // alter Stand ist besser als nichts
    if (err.status === 429) throw err;
    return [];
  }
  await query(
    `INSERT INTO concert_cache (key, data, fetched_at) VALUES ($1, $2, now())
     ON CONFLICT (key) DO UPDATE SET data = EXCLUDED.data, fetched_at = now()`,
    [key, JSON.stringify(data)],
  );
  return data;
}

export async function concertLocation(accountId) {
  const { rows } = await query('SELECT concert_city AS city, concert_lat AS lat, concert_lon AS lon, concert_radius AS radius FROM accounts WHERE id = $1', [accountId]);
  const r = rows[0] || {};
  if (!r.city && r.lat == null) return null;
  return { city: r.city || null, lat: r.lat != null ? Number(r.lat) : null, lon: r.lon != null ? Number(r.lon) : null, radius: r.radius || 100 };
}

export async function saveConcertLocation(accountId, { city, lat, lon, radius } = {}) {
  const c = String(city || '').trim().slice(0, 80) || null;
  const la = lat == null || lat === '' ? null : Number(lat);
  const lo = lon == null || lon === '' ? null : Number(lon);
  if ((la != null && !(la >= -90 && la <= 90)) || (lo != null && !(lo >= -180 && lo <= 180)) || (la == null) !== (lo == null)) throw new UserError('Ungültiger Ort.', 400, 'invalidSetting');
  const rad = [25, 50, 100, 200, 500].includes(Number(radius)) ? Number(radius) : 100;
  // auf ~1 km runden: genauer braucht es niemand
  await query('UPDATE accounts SET concert_city = $2, concert_lat = $3, concert_lon = $4, concert_radius = $5 WHERE id = $1',
    [accountId, c, la == null ? null : Math.round(la * 100) / 100, lo == null ? null : Math.round(lo * 100) / 100, rad]);
}

/** Kommende Konzerte der Top-Künstler (letzte 6 Monate) am gewählten Ort, nach Datum sortiert. */
export async function concertTips(account) {
  if (!concertsEnabled()) return { enabled: false };
  const loc = await concertLocation(account.id);
  if (!loc || !account.spotify_user_id) return { enabled: true, location: loc, events: [] };
  const top = await topArtists(account.spotify_user_id, 180, 15);
  const artists = top.map((a) => a.name).filter(Boolean);
  const images = new Map(top.map((a) => [norm(a.name), a.image]));
  const all = [];
  for (let i = 0; i < artists.length; i += 3) {
    const part = await Promise.all(artists.slice(i, i + 3).map((a) => eventsFor(a, loc).catch(() => [])));
    all.push(...part.flat());
  }
  const today = new Date().toISOString().slice(0, 10);
  const seen = new Set();
  const events = all
    .filter((e) => e.date && e.date >= today && !seen.has(e.id) && seen.add(e.id))
    .map((e) => ({ ...e, artistImage: images.get(norm(e.artist)) || null, distance: loc.lat != null && e.lat != null ? Math.round(km(loc, e)) : null }))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 12);
  return { enabled: true, location: loc, provider: provider(), events };
}

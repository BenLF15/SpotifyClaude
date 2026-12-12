// Musikvideos für die Now Playing Stage: Suche über die YouTube Data API (YOUTUBE_API_KEY).
// Ohne Schlüssel ist die Funktion aus. An YouTube gehen nur Interpret und Songtitel, keine Nutzerdaten.
// Treffer (und „kein Video“) werden je Song 30 Tage in der Datenbank gemerkt – eine Suche kostet
// 100 der 10.000 freien Einheiten pro Tag, also reicht das Kontingent für rund 100 neue Songs täglich.
import { query } from './db.js';

const TTL_DAYS = 30;
export const videosEnabled = () => Boolean(process.env.YOUTUBE_API_KEY);

// flat: nur Kleinbuchstaben/Ziffern; norm: zusätzlich Zusätze wie „(Remastered)“ oder „ - Radio Edit“ weg (für Spotify-Titel)
const flat = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const norm = (s) => flat(String(s || '').replace(/\s*[([].*?[)\]]\s*/g, ' ').replace(/\s+-\s+.*$/, ''));

// Höchstens 20 neue Suchen je Konto und Stunde (Schutz für das gemeinsame Tageskontingent)
const usage = new Map();
function allowed(accountId) {
  const now = Date.now();
  const list = (usage.get(accountId) || []).filter((t) => now - t < 3600e3);
  if (list.length >= 20) { usage.set(accountId, list); return false; }
  list.push(now); usage.set(accountId, list);
  if (usage.size > 5000) usage.clear();
  return true;
}
let blockedUntil = 0; // nach „Kontingent aufgebraucht“ bis zum nächsten Tag keine Suchen

const decode = (s) => String(s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

// Bestes offizielles Video wählen: Titel und Interpret müssen passen, Lyric-/Live-/Cover-Versionen nur notfalls
export function pickVideo(items, name, artist) {
  const want = norm(name); const who = flat(artist);
  let best = null; let bestScore = 0;
  for (const it of items || []) {
    const id = it.id?.videoId; if (!id) continue;
    const title = flat(decode(it.snippet?.title)); const channel = flat(decode(it.snippet?.channelTitle));
    if (!want || !title.includes(want)) continue;
    let score = 1;
    if (title.includes(who) || channel.includes(who) || channel.includes(who.replace(/ /g, ''))) score += 3;
    if (/vevo|official/.test(channel)) score += 2;
    if (/official (music )?video|music video|official video/.test(title)) score += 3;
    if (/\b(lyric|lyrics|audio|visualizer|karaoke|cover|reaction|instrumental|8d|sped up|slowed|nightcore|tutorial)\b/.test(title)) score -= 3;
    if (/\b(live|concert|session)\b/.test(title)) score -= 1;
    if (score > bestScore) { bestScore = score; best = id; }
  }
  return bestScore >= 3 ? best : null;
}

/** Liefert { enabled, videoId } für einen Spotify-Song (aus dem Speicher oder per Suche). */
export async function videoFor(account, trackId, name, artist) {
  if (!videosEnabled()) return { enabled: false, videoId: null };
  const { rows } = await query(`SELECT video_id FROM video_cache WHERE track_id = $1 AND checked_at > now() - interval '${TTL_DAYS} days'`, [trackId]);
  if (rows.length) return { enabled: true, videoId: rows[0].video_id };
  if (!name || Date.now() < blockedUntil || !allowed(account.id)) return { enabled: true, videoId: null };
  const p = new URLSearchParams({
    part: 'snippet', type: 'video', maxResults: '6', videoEmbeddable: 'true', videoSyndicated: 'true', videoCategoryId: '10',
    q: `${artist} ${name} official video`, key: process.env.YOUTUBE_API_KEY,
  });
  let videoId = null;
  try {
    const res = await fetch(`https://www.googleapis.com/youtube/v3/search?${p}`, { signal: AbortSignal.timeout(8000) });
    if (res.status === 403) {
      const body = await res.json().catch(() => ({}));
      if (/quota/i.test(JSON.stringify(body))) { const d = new Date(); d.setUTCHours(32, 0, 0, 0); blockedUntil = d.getTime(); }
      console.warn('[videos] YouTube 403', body?.error?.message || '');
      return { enabled: true, videoId: null };
    }
    if (!res.ok) { console.warn('[videos] YouTube', res.status); return { enabled: true, videoId: null }; }
    videoId = pickVideo((await res.json()).items, name, artist);
  } catch (err) {
    console.warn('[videos]', err.message);
    return { enabled: true, videoId: null };
  }
  await query(
    `INSERT INTO video_cache (track_id, video_id, checked_at) VALUES ($1, $2, now())
     ON CONFLICT (track_id) DO UPDATE SET video_id = EXCLUDED.video_id, checked_at = now()`,
    [trackId, videoId],
  );
  return { enabled: true, videoId };
}

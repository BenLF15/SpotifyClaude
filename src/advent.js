// Musik-Adventskalender (1.–24. Dezember): jeden Tag ein Türchen mit einem persönlichen Hör-Fakt,
// einem vergessenen Lieblingssong oder am 24. einem Weihnachtsgruß – dazu Noten als Belohnung.
// „Geöffnet“ wird über den eindeutigen Schlüssel advent:<Jahr>:<Tag> in note_ledger gespeichert
// (geräteübergreifend, im Export enthalten, mit dem Konto gelöscht). Verpasste Türchen lassen sich bis
// Silvester nachholen.
import { config } from './config.js';
import { query } from './db.js';
import { todayLocal } from './sync.js';
import { UserError } from './users.js';
import { worldMap } from './worldmap.js';

const R = (bronze = 0, silver = 0, gold = 0, platinum = 0) => ({ bronze, silver, gold, platinum });
const REWARD = { 6: R(0, 1), 12: R(0, 1), 18: R(0, 1), 24: R(0, 0, 1) }; // Nikolaus & jedes 6. Türchen mehr
const SONG_DAYS = new Set([3, 7, 11, 15, 19, 22]);
const SONG_FALLBACK = ['topSongYear', 'repeat', 'lastDec', 'albums', 'discovery', 'bestMonth']; // falls kein vergessener Song da ist
const FACTS = ['minutes', 'topArtist', 'firstSong', 'topHour', 'bestDay', 'artists', 'lastDec', 'topCountry', 'nightOwl',
  'topSongYear', 'weekday', 'repeat', 'albums', 'earlyBird', 'discovery', 'bestMonth', 'december'];

const TZ = () => config.timezone;
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

/** Welche Art von Inhalt hinter Türchen `day` steckt. */
export function doorKind(day) {
  if (day === 24) return { kind: 'xmas' };
  if (SONG_DAYS.has(day)) return { kind: 'song' };
  let i = 0;
  for (let d = 1; d < day; d++) if (d !== 24 && !SONG_DAYS.has(d)) i++;
  return { kind: 'fact', key: FACTS[i % FACTS.length] };
}

function calendarDate() {
  const today = todayLocal();
  const [y, m, d] = today.split('-').map(Number);
  return { year: y, active: m === 12, date: m === 12 ? d : 0 };
}

const yearStart = (y) => [`${y}-01-01`, `${y + 1}-01-01`];
const PLAYS_IN = `pl.user_id = $1 AND (pl.played_at AT TIME ZONE $2)::date >= $3::date AND (pl.played_at AT TIME ZONE $2)::date < $4::date`;

export async function fact(key, sid, year) {
  const [from, to] = yearStart(year);
  const args = [sid, TZ(), from, to];
  const one = async (sql, a = args) => (await query(sql, a)).rows[0] || null;
  switch (key) {
    case 'minutes': {
      const r = await one(`SELECT round(sum(pl.ms_played) / 60000.0)::int AS m FROM plays pl WHERE ${PLAYS_IN}`);
      return r?.m ? { hours: Math.round(r.m / 60), films: Math.round(r.m / 110) } : null;
    }
    case 'topArtist': {
      const r = await one(`SELECT min(t.artist_names[1]) AS name, count(*)::int AS plays, round(sum(pl.ms_played) / 60000.0)::int AS minutes
          FROM plays pl JOIN tracks t ON t.id = pl.track_id WHERE ${PLAYS_IN} AND t.artist_names[1] IS NOT NULL
         GROUP BY lower(t.artist_names[1]) ORDER BY count(*) DESC LIMIT 1`);
      return r ? { name: r.name, plays: r.plays, hours: Math.max(1, Math.round(r.minutes / 60)) } : null;
    }
    case 'firstSong': {
      const r = await one(`SELECT t.id, t.name, array_to_string(t.artist_names, ', ') AS artists, t.album_image AS image,
             to_char(pl.played_at AT TIME ZONE $2, 'YYYY-MM-DD"T"HH24:MI') AS at
          FROM plays pl JOIN tracks t ON t.id = pl.track_id WHERE ${PLAYS_IN} ORDER BY pl.played_at LIMIT 1`);
      return r ? { track: { id: r.id, name: r.name, artists: r.artists, image: r.image }, at: r.at } : null;
    }
    case 'topHour': {
      const r = await one(`SELECT extract(hour FROM pl.played_at AT TIME ZONE $2)::int AS h, count(*)::int AS n
          FROM plays pl WHERE ${PLAYS_IN} GROUP BY 1 ORDER BY 2 DESC LIMIT 1`);
      return r ? { h: r.h } : null;
    }
    case 'bestDay': {
      const r = await one(`SELECT to_char((pl.played_at AT TIME ZONE $2)::date, 'YYYY-MM-DD') AS day, round(sum(pl.ms_played) / 60000.0)::int AS minutes
          FROM plays pl WHERE ${PLAYS_IN} GROUP BY 1 ORDER BY 2 DESC LIMIT 1`);
      return r ? { day: r.day, minutes: r.minutes } : null;
    }
    case 'artists': {
      const r = await one(`SELECT count(DISTINCT lower(t.artist_names[1]))::int AS n FROM plays pl JOIN tracks t ON t.id = pl.track_id WHERE ${PLAYS_IN}`);
      return r?.n ? { n: r.n } : null;
    }
    case 'lastDec': {
      const r = await one(`SELECT t.id, t.name, array_to_string(t.artist_names, ', ') AS artists, t.album_image AS image, count(*)::int AS plays
          FROM plays pl JOIN tracks t ON t.id = pl.track_id WHERE ${PLAYS_IN} GROUP BY t.id ORDER BY count(*) DESC LIMIT 1`,
      [sid, TZ(), `${year - 1}-12-01`, `${year}-01-01`]);
      return r ? { track: { id: r.id, name: r.name, artists: r.artists, image: r.image }, plays: r.plays, year: year - 1 } : null;
    }
    case 'topCountry': {
      const m = await worldMap(sid);
      const c = m.countries[0];
      return c ? { code: c.code, p: Math.max(1, Math.round(c.share * 100)), n: m.countries.length } : null;
    }
    case 'nightOwl':
    case 'earlyBird': {
      const [a, b] = key === 'nightOwl' ? [0, 5] : [5, 9];
      const r = await one(`SELECT count(*) FILTER (WHERE extract(hour FROM pl.played_at AT TIME ZONE $2) >= ${a}
                                AND extract(hour FROM pl.played_at AT TIME ZONE $2) < ${b})::int AS k, count(*)::int AS n
          FROM plays pl WHERE ${PLAYS_IN}`);
      return r?.n ? { p: Math.round((r.k / r.n) * 100), k: r.k } : null;
    }
    case 'topSongYear': {
      const r = await one(`SELECT t.id, t.name, array_to_string(t.artist_names, ', ') AS artists, t.album_image AS image, count(*)::int AS plays
          FROM plays pl JOIN tracks t ON t.id = pl.track_id WHERE ${PLAYS_IN} GROUP BY t.id ORDER BY count(*) DESC LIMIT 1`);
      return r ? { track: { id: r.id, name: r.name, artists: r.artists, image: r.image }, plays: r.plays } : null;
    }
    case 'weekday': {
      const r = await one(`SELECT extract(isodow FROM pl.played_at AT TIME ZONE $2)::int AS d, round(sum(pl.ms_played) / 60000.0)::int AS m
          FROM plays pl WHERE ${PLAYS_IN} GROUP BY 1 ORDER BY 2 DESC LIMIT 1`);
      return r ? { d: r.d } : null;
    }
    case 'repeat': {
      const r = await one(`SELECT t.id, t.name, array_to_string(t.artist_names, ', ') AS artists, t.album_image AS image,
             to_char((pl.played_at AT TIME ZONE $2)::date, 'YYYY-MM-DD') AS day, count(*)::int AS n
          FROM plays pl JOIN tracks t ON t.id = pl.track_id WHERE ${PLAYS_IN} GROUP BY t.id, 5 ORDER BY count(*) DESC LIMIT 1`);
      return r && r.n >= 3 ? { track: { id: r.id, name: r.name, artists: r.artists, image: r.image }, day: r.day, n: r.n } : null;
    }
    case 'albums': {
      const r = await one(`SELECT count(DISTINCT t.album_id)::int AS n FROM plays pl JOIN tracks t ON t.id = pl.track_id WHERE ${PLAYS_IN} AND t.album_id IS NOT NULL`);
      return r?.n ? { n: r.n } : null;
    }
    case 'discovery': {
      const r = await one(`WITH firsts AS (
            SELECT lower(t.artist_names[1]) AS k, min(t.artist_names[1]) AS name, min(pl.played_at) AS first, count(*) AS plays
              FROM plays pl JOIN tracks t ON t.id = pl.track_id WHERE pl.user_id = $1 AND t.artist_names[1] IS NOT NULL GROUP BY 1)
          SELECT count(*)::int AS n, (array_agg(name ORDER BY plays DESC))[1] AS top
            FROM firsts WHERE (first AT TIME ZONE $2)::date >= $3::date AND (first AT TIME ZONE $2)::date < $4::date`);
      return r?.n ? { n: r.n, top: r.top } : null;
    }
    case 'bestMonth': {
      const r = await one(`SELECT extract(month FROM pl.played_at AT TIME ZONE $2)::int AS m, round(sum(pl.ms_played) / 60000.0)::int AS minutes
          FROM plays pl WHERE ${PLAYS_IN} GROUP BY 1 ORDER BY 2 DESC LIMIT 1`);
      return r ? { m: r.m, hours: Math.max(1, Math.round(r.minutes / 60)) } : null;
    }
    case 'december': {
      // dieser Dezember bis heute vs. derselbe Zeitraum im letzten Dezember
      const d = Number(todayLocal().slice(8, 10)) + 1;
      const mins = (f, t) => one(`SELECT round(coalesce(sum(pl.ms_played), 0) / 60000.0)::int AS m FROM plays pl WHERE ${PLAYS_IN}`, [sid, TZ(), f, t]);
      const pad = (n) => String(n).padStart(2, '0');
      const end = (y) => (d > 31 ? `${y + 1}-01-01` : `${y}-12-${pad(d)}`);
      const [now, before] = await Promise.all([mins(`${year}-12-01`, end(year)), mins(`${year - 1}-12-01`, end(year - 1))]);
      return now?.m || before?.m ? { now: now?.m || 0, before: before?.m || 0 } : null;
    }
    default: return null;
  }
}

/** Vergessener Lieblingssong: früher oft gehört, seit mindestens 60 Tagen nicht mehr. */
async function forgottenSong(sid, year, day) {
  const { rows } = await query(
    `SELECT t.id, t.name, array_to_string(t.artist_names, ', ') AS artists, t.album_image AS image, count(*)::int AS plays,
            to_char(max(pl.played_at) AT TIME ZONE $2, 'YYYY-MM-DD') AS last
       FROM plays pl JOIN tracks t ON t.id = pl.track_id
      WHERE pl.user_id = $1
      GROUP BY t.id HAVING max(pl.played_at) < now() - interval '60 days' AND count(*) >= 5
      ORDER BY count(*) DESC LIMIT 40`,
    [sid, TZ()],
  );
  if (!rows.length) return null;
  // je Türchen ein anderer Song aus den 40 meistgehörten vergessenen – über die Song-Türchen verteilt
  const idx = Math.max(0, [...SONG_DAYS].indexOf(day));
  if (idx >= rows.length) return null; // zu wenige vergessene Songs → lieber ein Fakt als eine Wiederholung
  const pick = rows.sort((a, b) => hash(`${year}${sid}${a.id}`) - hash(`${year}${sid}${b.id}`))[idx];
  return { track: { id: pick.id, name: pick.name, artists: pick.artists, image: pick.image }, plays: pick.plays, last: pick.last };
}

async function content(day, sid, year) {
  const k = doorKind(day);
  if (k.kind === 'xmas') return { kind: 'xmas', data: await fact('minutes', sid, year).catch(() => null) };
  if (k.kind === 'song') {
    const s = await forgottenSong(sid, year, day).catch(() => null);
    if (s) return { kind: 'song', data: s };
    const alt = SONG_FALLBACK[[...SONG_DAYS].indexOf(day)] || 'topSongYear';
    const data = await fact(alt, sid, year).catch(() => null);
    return data ? { kind: 'fact', key: alt, data } : { kind: 'fact', key: 'fallback', data: {} };
  }
  const data = await fact(k.key, sid, year).catch((err) => { console.warn('[advent]', k.key, err.message); return null; });
  return data ? { kind: 'fact', key: k.key, data } : { kind: 'fact', key: 'fallback', data: {} };
}

/** Kalender-Stand: aktiv nur im Dezember, welche Türchen geöffnet/verfügbar sind. */
export async function adventState(account) {
  const c = calendarDate();
  if (!c.active) return { active: false, year: c.year };
  const { rows } = await query("SELECT key FROM note_ledger WHERE account_id = $1 AND key LIKE $2", [account.id, `advent:${c.year}:%`]);
  const opened = new Set(rows.map((r) => Number(r.key.split(':')[2])));
  return {
    active: true,
    year: c.year,
    today: Math.min(c.date, 24),
    date: c.date,
    doors: Array.from({ length: 24 }, (_, i) => ({ day: i + 1, open: opened.has(i + 1), available: i + 1 <= c.date, reward: REWARD[i + 1] || R(1) })),
  };
}

/** Türchen öffnen (bzw. erneut ansehen): Inhalt + Belohnung beim ersten Öffnen. */
export async function openDoor(account, dayParam) {
  const day = Number(dayParam);
  if (!Number.isInteger(day) || day < 1 || day > 24) throw new UserError('Unbekanntes Türchen.', 400, 'notFound');
  const c = calendarDate();
  if (!c.active) throw new UserError('Der Adventskalender ist nur im Dezember geöffnet.', 409, 'adventClosed');
  if (day > c.date) throw new UserError('Dieses Türchen ist noch zu.', 409, 'adventLocked');
  const reward = REWARD[day] || R(1);
  const ins = await query(
    `INSERT INTO note_ledger (account_id, key, bronze, silver, gold, platinum) VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (account_id, key) WHERE key IS NOT NULL DO NOTHING RETURNING id`,
    [account.id, `advent:${c.year}:${day}`, reward.bronze, reward.silver, reward.gold, reward.platinum],
  );
  const sid = account.spotify_user_id;
  return { day, year: c.year, first: ins.rowCount > 0, reward, ...(sid ? await content(day, sid, c.year) : { kind: 'fact', key: 'fallback', data: {} }) };
}

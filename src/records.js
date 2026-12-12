// Plattensammlung: Musiknoten (Bronze, Silber, Gold, Platin) verdienen, im wöchentlich wechselnden
// Plattenladen Schallplatten der Lieblingskünstler kaufen und im Plattenschrank sammeln.
//
// - Der Laden zeigt jede Woche (ab Montag) eine neue Zufallsauswahl, jedes Album bzw. jeder Song höchstens einmal.
// - Noten-Gutschriften stehen in note_ledger; einmalige Belohnungen haben einen eindeutigen Schlüssel (idempotent).
import { attachFame } from './fame.js';
import { refreshCollectionImages } from './covers.js';
import { getJSON } from './apiclient.js';
import { artistLifeSpan } from './genres.js';
import crypto from 'node:crypto';
import { config } from './config.js';
import { query, withTransaction } from './db.js';
import { milestones, MINUTE_STEPS, STREAK_STEPS, wrappedYears } from './features.js';
import { UserError } from './users.js';
import { bestImage, spotifyGet } from './spotify.js';

export const TIERS = ['bronze', 'silver', 'gold', 'platinum'];
export const RARITIES = ['common', 'rare', 'epic', 'legendary', 'mythic'];
const R = (bronze = 0, silver = 0, gold = 0, platinum = 0) => ({ bronze, silver, gold, platinum });

// ================================================================ Belohnungen
const MINUTE_REWARDS = {
  500: R(2), 1000: R(3), 2500: R(0, 1), 5000: R(0, 2), 10000: R(0, 0, 1), 25000: R(0, 0, 2),
  50000: R(0, 0, 3), 100000: R(0, 0, 0, 1), 250000: R(0, 0, 0, 2), 500000: R(0, 0, 0, 3), 1000000: R(0, 0, 0, 5),
};
const STREAK_REWARDS = {
  3: R(2), 7: R(0, 1), 14: R(0, 2), 30: R(0, 0, 1), 50: R(0, 0, 2), 100: R(0, 0, 0, 1), 200: R(0, 0, 0, 2), 365: R(0, 0, 0, 3),
};
const ARTIST_STEPS = { 25: R(0, 1), 100: R(0, 0, 1), 250: R(0, 0, 2), 500: R(0, 0, 0, 1) };
const COLLECTION_STEPS = { 1: R(2), 10: R(0, 1), 25: R(0, 0, 1), 50: R(0, 0, 0, 1) };
const CD_STEPS = { 1: R(1), 10: R(2), 25: R(0, 1), 50: R(0, 0, 1), 100: R(0, 0, 0, 1) };
const ONCE = {
  starter: R(5, 2, 1), // Startguthaben beim ersten Öffnen
  spotify: R(3), // Spotify verbunden
  'birthday-set': R(0, 1), // Geburtstag eingetragen
  import: R(0, 0, 1), // Streaming-History importiert
  'friend-1': R(0, 1),
  'friend-5': R(0, 0, 1),
  'playlist-1': R(0, 1),
  'playlist-5': R(0, 0, 1),
  'legendary-1': R(0, 0, 1), // erste legendäre Platte
  'mythic-1': R(0, 0, 0, 1), // erste mythische Platte/CD
};
const RECURRING = {
  visit: R(1), // täglicher Besuch
  week: R(2), // Woche mit mindestens WEEK_GOAL Minuten
  discover: R(0, 1), // Monat mit mindestens DISCOVER_GOAL neuen Künstlern
  bday: R(0, 0, 1), // an deinem Geburtstag
  wrapped: R(0, 1), // Jahresrückblick bis zum Ende angesehen
  quiz: R(0, 1), // Tagesfrage richtig (falsch: QUIZ_CONSOLATION)
  sotd: R(0, 1), // Song des Tages heute gehört
};
export const WEEK_GOAL = 120;
const QUIZ_CONSOLATION = R(1);
export const DISCOVER_GOAL = 5;
const EXCHANGE_RATE = 4; // 4 × niedrigere Stufe = 1 × nächste Stufe

// Preise je Seltenheit (Noten-Stufe + Spanne)
const PRICE = { common: ['bronze', 2, 4], rare: ['silver', 1, 2], epic: ['gold', 1, 2], legendary: ['platinum', 1, 1], mythic: ['platinum', 3, 3] };
// Wie viele Alben es in welcher Seltenheit überhaupt gibt (Prozent)
const PRESENCE = { common: 100, rare: 100, epic: 100, legendary: 100, mythic: 100 };
// Wöchentlich neu gewürfelte Seltenheit je Platz (Prozent)
const RARITY_ODDS = { record: { common: 55, rare: 28, epic: 12, legendary: 4, mythic: 1 }, cd: { common: 58, rare: 27, epic: 11, legendary: 3, mythic: 1 } };
const SHOP_SIZE = 15;
// CD-Singles: günstiger als Schallplatten (legendär kostet Gold statt Platin)
const CD_PRICE = { common: ['bronze', 1, 2], rare: ['silver', 1, 1], epic: ['gold', 1, 1], legendary: ['gold', 3, 3], mythic: ['platinum', 2, 2] };
const CD_PRESENCE = { common: 100, rare: 100, epic: 100, legendary: 100, mythic: 100 };
const CD_SHOP_SIZE = 15;

// ================================================================ Hilfen
const hashInt = (s) => crypto.createHash('sha256').update(s).digest().readUInt32BE(0);

/** Lokales Datum (YYYY-MM-DD) in der konfigurierten Zeitzone. */
function localDate(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: config.timezone }).format(d);
}

/** ISO-Kalenderwoche eines Datums 'YYYY-MM-DD' → { year, week }. */
export function isoWeek(day) {
  const d = new Date(`${day}T12:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7; // Mo = 0
  d.setUTCDate(d.getUTCDate() - dow + 3); // Donnerstag derselben Woche
  const year = d.getUTCFullYear();
  const firstThu = new Date(Date.UTC(year, 0, 4));
  firstThu.setUTCDate(4 - ((firstThu.getUTCDay() + 6) % 7) + 3); // Donnerstag der KW 1
  const week = 1 + Math.round((d - firstThu) / (7 * 864e5));
  return { year, week };
}



// ================================================================ Platten-Pool (alle gehörten Alben)
async function albumPool(userId) {
  const { rows } = await query(
    `SELECT lower(t.artist_names[1]) || '|' || lower(t.album_name) AS key,
            min(t.artist_names[1]) AS artist, min(t.album_name) AS album,
            (array_agg(t.album_id) FILTER (WHERE t.album_id IS NOT NULL))[1] AS album_id,
            (array_agg(t.album_image) FILTER (WHERE t.album_image IS NOT NULL))[1] AS image,
            count(*) AS plays
       FROM plays pl JOIN tracks t ON t.id = pl.track_id
      WHERE pl.user_id = $1 AND t.album_name IS NOT NULL AND t.album_name <> '' AND t.artist_names[1] IS NOT NULL
      GROUP BY 1`,
    [userId],
  );
  const items = [];
  for (const a of rows) {
    for (const rarity of RARITIES) {
      const seed = `${a.key}#${rarity}`;
      if (hashInt(`${seed}#presence`) % 100 >= PRESENCE[rarity]) continue;
      const [tier, lo, hi] = PRICE[rarity];
      items.push({
        id: `${crypto.createHash('sha1').update(a.key).digest('hex').slice(0, 12)}-${rarity}`,
        kind: 'record',
        rarity,
        plays: Number(a.plays) || 0,
        artist: a.artist,
        album: a.album,
        album_id: a.album_id,
        image: a.image,
        week: (hashInt(`${seed}#week`) % 52) + 1, // feste Kalenderwoche → kehrt jährlich wieder
        hue: hashInt(`${seed}#hue`) % 360, // Farbe für farbiges Vinyl
        price: { tier, amount: lo + (hashInt(`${seed}#price`) % (hi - lo + 1)) },
        tie: hashInt(`${seed}#tie`),
      });
    }
  }
  return attachFame(items);
}

/** CD-Singles: alle gehörten Songs. */
async function trackPool(userId) {
  const { rows } = await query(
    `SELECT t.id, t.name, t.artist_names[1] AS artist, t.album_image AS image, count(*) AS plays
       FROM plays pl JOIN tracks t ON t.id = pl.track_id
      WHERE pl.user_id = $1 AND t.artist_names[1] IS NOT NULL
      GROUP BY t.id`,
    [userId],
  );
  const items = [];
  for (const tr of rows) {
    for (const rarity of RARITIES) {
      const seed = `cd#${tr.id}#${rarity}`;
      if (hashInt(`${seed}#presence`) % 100 >= CD_PRESENCE[rarity]) continue;
      const [tier, lo, hi] = CD_PRICE[rarity];
      items.push({
        id: `${crypto.createHash('sha1').update(tr.id).digest('hex').slice(0, 12)}-cd-${rarity}`,
        kind: 'cd',
        rarity,
        artist: tr.artist,
        album: tr.name, // Titel der Single
        album_id: tr.id, // Spotify-Track-ID
        image: tr.image,
        week: (hashInt(`${seed}#week`) % 52) + 1,
        hue: hashInt(`${seed}#hue`) % 360,
        price: { tier, amount: lo + (hashInt(`${seed}#price`) % (hi - lo + 1)) },
        tie: hashInt(`${seed}#tie`),
      });
    }
  }
  return attachFame(items);
}

/** Angebot der Woche: Platten dieser Kalenderwoche, bei kleiner Sammlung ergänzt aus den nächstgelegenen Wochen. */
function weeklyShop(pool, seed, size = SHOP_SIZE, { raw = false } = {}) {
  // Jeden Tag für jeden Nutzer zufällig – die Seltenheit eines Stücks steht aber fest: sie folgt seiner
  // Bekanntheit (Deezer-Fans/-Rank, Spotify-Popularität). Pro Platz wird gewürfelt, welche Seltenheit
  // drankommt (RARITY_ODDS), dann ein passendes Album/Song gezogen. Noch nicht gemessene Stücke
  // füllen Lücken mit der gewürfelten Seltenheit; sonst springt die nächstliegende Stufe ein.
  const byBase = new Map();
  for (const it of pool) {
    const base = it.id.replace(/-(cd-)?(common|rare|epic|legendary|mythic)$/, '');
    if (!byBase.has(base)) byBase.set(base, { base, variants: {}, fr: null });
    const b = byBase.get(base);
    b.variants[it.rarity] = it;
    if (it.fameRarity) b.fr = it.fameRarity;
  }
  const order = [...byBase.values()].sort((a, b) => hashInt(`${seed}#${a.base}`) - hashInt(`${seed}#${b.base}`));
  const used = new Set();
  const take = (pred) => { const b = order.find((x) => !used.has(x.base) && pred(x)); if (b) used.add(b.base); return b; };
  const picked = [];
  for (let slot = 0; slot < Math.min(size, order.length); slot++) {
    const kind = order[0].variants[Object.keys(order[0].variants)[0]].kind === 'cd' ? 'cd' : 'record';
    let roll = hashInt(`${seed}#slot${slot}#rarity`) % 100;
    let target = 'common';
    for (const r of RARITIES) { if (roll < RARITY_ODDS[kind][r]) { target = r; break; } roll -= RARITY_ODDS[kind][r]; }
    const ti = RARITIES.indexOf(target);
    let b = take((x) => x.fr === target);
    let rarity = target;
    if (!b) b = take((x) => !x.fr); // noch ungemessen → bekommt die gewürfelte Stufe
    if (!b) {
      for (let d = 1; d < RARITIES.length && !b; d++) {
        for (const r of [RARITIES[ti - d], RARITIES[ti + d]]) { if (r && !b) b = take((x) => x.fr === r); }
      }
      if (b) rarity = b.fr;
    }
    if (!b) break;
    picked.push(b.variants[rarity] || b.variants.common || Object.values(b.variants)[0]);
  }
  if (raw) return picked;
  return picked.sort((a, b) => RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity) || a.artist.localeCompare(b.artist));
}
// Angebot wechselt jeden Tag (fest innerhalb des Tages, für jeden Nutzer anders)
const shopSeed = (account, day) => `${account.id}#${day}`;

// ================================================================ Belohnungen auswerten (idempotent)
async function facts(account) {
  const uid = account.spotify_user_id;
  const [ms, misc, weeks, months, coll, sotd] = await Promise.all([
    milestones(uid, []),
    query(
      `SELECT (SELECT count(*) FROM plays WHERE user_id = $1 AND source = 'import') AS imported,
              (SELECT count(DISTINCT lower(t.artist_names[1])) FROM plays pl JOIN tracks t ON t.id = pl.track_id WHERE pl.user_id = $1) AS artists,
              (SELECT count(*) FROM friendships WHERE status = 'accepted' AND (requester_id = $2 OR addressee_id = $2)) AS friends,
              (SELECT count(*) FROM created_playlists WHERE account_id = $2) AS playlists,
              (SELECT notes_started_at FROM accounts WHERE id = $2) AS started`,
      [uid, account.id],
    ),
    // Minuten je ISO-Woche seit Start des Notensystems
    query(
      `SELECT to_char(date_trunc('week', pl.played_at AT TIME ZONE $1), 'IYYY-"W"IW') AS w,
              round(sum(pl.ms_played) / 60000.0)::int AS minutes
         FROM plays pl
        WHERE pl.user_id = $2
          AND pl.played_at >= date_trunc('week', COALESCE((SELECT notes_started_at FROM accounts WHERE id = $3), now()) AT TIME ZONE $1) AT TIME ZONE $1
        GROUP BY 1`,
      [config.timezone, uid, account.id],
    ),
    // Neue Künstler je Monat seit Start des Notensystems
    query(
      `WITH firsts AS (
         SELECT lower(t.artist_names[1]) AS k, min(pl.played_at) AS first
           FROM plays pl JOIN tracks t ON t.id = pl.track_id WHERE pl.user_id = $2 GROUP BY 1
       )
       SELECT to_char(first AT TIME ZONE $1, 'YYYY-MM') AS m, count(*) AS n FROM firsts
        WHERE first >= date_trunc('month', COALESCE((SELECT notes_started_at FROM accounts WHERE id = $3), now()) AT TIME ZONE $1) AT TIME ZONE $1
        GROUP BY 1`,
      [config.timezone, uid, account.id],
    ),
    query(`SELECT count(*) FILTER (WHERE kind = 'record') AS n, count(*) FILTER (WHERE kind = 'cd') AS cds, count(*) FILTER (WHERE rarity = 'legendary') AS legendary, count(*) FILTER (WHERE rarity = 'mythic') AS mythic FROM record_collection WHERE account_id = $1`, [account.id]),
    songOfTheDay(account),
  ]);
  return { ms, ...misc.rows[0], weeks: weeks.rows, months: months.rows, collection: coll.rows[0], sotd };
}

function eligibleAwards(account, f) {
  const out = [];
  const add = (key, reward) => out.push({ key, ...reward });
  const today = localDate();
  add('starter', ONCE.starter);
  add('spotify', ONCE.spotify);
  if (account.birthday) add('birthday-set', ONCE['birthday-set']);
  if (f.imported > 0) add('import', ONCE.import);
  if (f.friends >= 1) add('friend-1', ONCE['friend-1']);
  if (f.friends >= 5) add('friend-5', ONCE['friend-5']);
  if (f.playlists >= 1) add('playlist-1', ONCE['playlist-1']);
  if (f.playlists >= 5) add('playlist-5', ONCE['playlist-5']);
  if (f.collection.legendary >= 1) add('legendary-1', ONCE['legendary-1']);
  if (f.collection.mythic >= 1) add('mythic-1', ONCE['mythic-1']);
  for (const m of f.ms.items) {
    if (!m.achieved) continue;
    if (m.kind === 'minutes' && MINUTE_REWARDS[m.value]) add(`min-${m.value}`, MINUTE_REWARDS[m.value]);
    if (m.kind === 'streak' && STREAK_REWARDS[m.value]) add(`streak-${m.value}`, STREAK_REWARDS[m.value]);
  }
  for (const [n, r] of Object.entries(ARTIST_STEPS)) if (f.artists >= Number(n)) add(`artists-${n}`, r);
  for (const [n, r] of Object.entries(COLLECTION_STEPS)) if (f.collection.n >= Number(n)) add(`coll-${n}`, r);
  for (const [n, r] of Object.entries(CD_STEPS)) if (f.collection.cds >= Number(n)) add(`cd-${n}`, r);
  add(`visit:${today}`, RECURRING.visit);
  if (f.sotd?.done) add(`sotd:${today}`, RECURRING.sotd);
  for (const w of f.weeks) if (w.minutes >= WEEK_GOAL) add(`week:${w.w}`, RECURRING.week);
  for (const m of f.months) if (m.n >= DISCOVER_GOAL) add(`discover:${m.m}`, RECURRING.discover);
  if (account.birthday && account.birthday.slice(5) === today.slice(5)) add(`bday:${today.slice(0, 4)}`, RECURRING.bday);
  return out;
}

async function grant(accountId, awards) {
  if (!awards.length) return [];
  const { rows } = await query(
    `INSERT INTO note_ledger (account_id, key, bronze, silver, gold, platinum)
     SELECT $1, a.key, a.bronze, a.silver, a.gold, a.platinum
       FROM jsonb_to_recordset($2::jsonb) AS a(key text, bronze int, silver int, gold int, platinum int)
     ON CONFLICT (account_id, key) WHERE key IS NOT NULL DO NOTHING
     RETURNING key, bronze, silver, gold, platinum, created_at`,
    [accountId, JSON.stringify(awards)],
  );
  return rows;
}

// ================================================================ Sammel-Sets
// Pro Künstler bilden seine meistgehörten Alben (mind. 3, höchstens 6) ein Set. Ist es komplett (egal in welcher
// Seltenheit), gibt es einmalig Bonus-Noten: 1 Gold, bei 5–6 Alben 1 Platin.
const SET_MIN = 3;
const SET_MAX = 6;
const baseOfId = (id) => String(id).replace(/-(cd-)?(common|rare|epic|legendary|mythic)$/, '');
function computeSets(pool, collection) {
  const owned = new Set(collection.filter((r) => r.kind !== 'cd').map((r) => baseOfId(r.id)));
  const byArtist = new Map();
  for (const it of pool) {
    const base = baseOfId(it.id);
    const k = String(it.artist || '').toLowerCase();
    if (!byArtist.has(k)) byArtist.set(k, { artist: it.artist, albums: new Map() });
    const a = byArtist.get(k);
    if (!a.albums.has(base)) a.albums.set(base, { base, album: it.album, image: it.image, plays: it.plays || 0 });
  }
  const sets = [];
  for (const [k, a] of byArtist) {
    const albums = [...a.albums.values()].sort((x, y) => y.plays - x.plays).slice(0, SET_MAX);
    if (albums.length < SET_MIN) continue;
    const list = albums.map((x) => ({ album: x.album, image: x.image, owned: owned.has(x.base) }));
    const have = list.filter((x) => x.owned).length;
    sets.push({ key: k, artist: a.artist, total: list.length, owned: have, complete: have === list.length, albums: list,
      reward: list.length >= 5 ? { bronze: 0, silver: 0, gold: 0, platinum: 1 } : { bronze: 0, silver: 0, gold: 1, platinum: 0 } });
  }
  return sets.sort((x, y) => Number(y.complete) - Number(x.complete) || y.owned / y.total - x.owned / x.total || y.total - x.total).slice(0, 24);
}

/** Prüft alle Belohnungen und schreibt neue gut. Gibt die neu erhaltenen zurück. */
export async function evaluate(account) {
  await query('UPDATE accounts SET notes_started_at = now() WHERE id = $1 AND notes_started_at IS NULL', [account.id]);
  const f = await facts(account);
  const fresh = await grant(account.id, eligibleAwards(account, f));
  return { fresh, facts: f };
}

// ================================================================ Übersicht (Kontostand, Laden, Sammlung, Quellen)
async function balanceOf(accountId, db = { query }) {
  const { rows } = await db.query(
    `SELECT COALESCE(sum(bronze), 0)::int AS bronze, COALESCE(sum(silver), 0)::int AS silver,
            COALESCE(sum(gold), 0)::int AS gold, COALESCE(sum(platinum), 0)::int AS platinum
       FROM note_ledger WHERE account_id = $1`,
    [accountId],
  );
  return rows[0];
}

function sources(account, f, earned) {
  const has = new Map(earned.map((r) => [r.key, r.created_at]));
  const today = localDate();
  const { year, week } = isoWeek(today);
  const thisWeek = `${year}-W${String(week).padStart(2, '0')}`;
  const thisMonth = today.slice(0, 7);
  const once = (key, group, cur = null, goal = null) => ({ key, group, reward: ONCE[key], done: has.has(key), at: has.get(key) || null, cur, goal });
  const list = [
    once('starter', 'start'),
    once('spotify', 'start'),
    once('birthday-set', 'start'),
    once('import', 'start'),
    once('friend-1', 'social', Math.min(f.friends, 1), 1),
    once('friend-5', 'social', Math.min(f.friends, 5), 5),
    once('playlist-1', 'social', Math.min(f.playlists, 1), 1),
    once('playlist-5', 'social', Math.min(f.playlists, 5), 5),
    ...MINUTE_STEPS.filter((n) => MINUTE_REWARDS[n]).map((n) => ({
      key: `min-${n}`, group: 'minutes', reward: MINUTE_REWARDS[n], done: has.has(`min-${n}`), at: has.get(`min-${n}`) || null,
      cur: Math.min(f.ms.totalMinutes, n), goal: n,
    })),
    ...STREAK_STEPS.filter((n) => STREAK_REWARDS[n]).map((n) => ({
      key: `streak-${n}`, group: 'streak', reward: STREAK_REWARDS[n], done: has.has(`streak-${n}`), at: has.get(`streak-${n}`) || null,
      cur: Math.min(f.ms.bestStreak, n), goal: n,
    })),
    ...Object.entries(ARTIST_STEPS).map(([n, r]) => ({
      key: `artists-${n}`, group: 'variety', reward: r, done: has.has(`artists-${n}`), at: has.get(`artists-${n}`) || null, cur: Math.min(f.artists, Number(n)), goal: Number(n),
    })),
    ...Object.entries(COLLECTION_STEPS).map(([n, r]) => ({
      key: `coll-${n}`, group: 'collector', reward: r, done: has.has(`coll-${n}`), at: has.get(`coll-${n}`) || null, cur: Math.min(f.collection.n, Number(n)), goal: Number(n),
    })),
    ...Object.entries(CD_STEPS).map(([n, r]) => ({
      key: `cd-${n}`, group: 'collector', reward: r, done: has.has(`cd-${n}`), at: has.get(`cd-${n}`) || null, cur: Math.min(f.collection.cds, Number(n)), goal: Number(n),
    })),
    once('legendary-1', 'collector', Math.min(f.collection.legendary, 1), 1),
    once('mythic-1', 'collector', Math.min(f.collection.mythic || 0, 1), 1),
    { key: 'visit', group: 'recurring', reward: RECURRING.visit, done: has.has(`visit:${today}`), at: has.get(`visit:${today}`) || null },
    { key: 'week', group: 'recurring', reward: RECURRING.week, done: has.has(`week:${thisWeek}`), at: has.get(`week:${thisWeek}`) || null,
      cur: Math.min(f.weeks.find((w) => w.w === thisWeek)?.minutes || 0, WEEK_GOAL), goal: WEEK_GOAL },
    { key: 'discover', group: 'recurring', reward: RECURRING.discover, done: has.has(`discover:${thisMonth}`), at: has.get(`discover:${thisMonth}`) || null,
      cur: Math.min(f.months.find((m) => m.m === thisMonth)?.n || 0, DISCOVER_GOAL), goal: DISCOVER_GOAL },
    { key: 'bday', group: 'recurring', reward: RECURRING.bday, done: has.has(`bday:${today.slice(0, 4)}`), at: has.get(`bday:${today.slice(0, 4)}`) || null, birthday: account.birthday || null },
    { key: 'wrapped', group: 'recurring', reward: RECURRING.wrapped, done: earned.some((r) => r.key.startsWith('wrapped:')), at: null },
    { key: 'quiz', group: 'recurring', reward: RECURRING.quiz, done: has.has(`quiz:${today}`), at: has.get(`quiz:${today}`) || null },
    { key: 'sotd', group: 'recurring', reward: RECURRING.sotd, done: has.has(`sotd:${today}`), at: has.get(`sotd:${today}`) || null },
  ];
  return list;
}

export async function overviewFor(account) {
  await refreshCollectionImages(account.id).catch(() => {}); // fehlende Cover in der Sammlung nachtragen
  const { fresh, facts: f } = await evaluate(account);
  const today = localDate();
  const { year, week } = isoWeek(today);
  const [balance, ledger, collection, pool, tpool, freeRow] = await Promise.all([
    balanceOf(account.id),
    query(
      `SELECT key, bronze, silver, gold, platinum, created_at FROM note_ledger WHERE account_id = $1 ORDER BY created_at DESC, id DESC`,
      [account.id],
    ),
    query(
      `SELECT record_id AS id, kind, rarity, artist, album, album_id, image, hue, week, price, acquired_at
         FROM record_collection WHERE account_id = $1 ORDER BY acquired_at DESC`,
      [account.id],
    ),
    albumPool(account.spotify_user_id),
    trackPool(account.spotify_user_id),
    query('SELECT free_shop FROM accounts WHERE id = $1', [account.id]),
  ]);
  const free = Boolean(freeRow.rows[0]?.free_shop);
  const owned = new Set(collection.rows.map((r) => r.id));
  const { shopList, singleList } = await composeShop(account, year, week, pool, tpool, today, owned);
  // Sammel-Sets: komplette Sets einmalig belohnen
  const sets = computeSets(pool, collection.rows);
  const setFresh = await grant(account.id, sets.filter((s) => s.complete).map((s) => ({ key: `set:${s.key}`, ...s.reward })));
  if (setFresh.length) { fresh.push(...setFresh); Object.assign(balance, await balanceOf(account.id)); }
  const shop = shopList.map(({ tie, ...it }) => ({ ...it, owned: owned.has(it.id) }));
  const singles = singleList.map(({ tie, ...it }) => ({ ...it, owned: owned.has(it.id) }));
  return {
    balance,
    fresh,
    sets,
    week: { year, week, day: today, resetsOn: dayShift(today, 1) },
    shop,
    singles,
    free,
    poolSize: pool.length,
    collection: await attachFame(collection.rows),
    sources: sources(account, f, ledger.rows.filter((r) => r.key && !r.key.startsWith('buy:') && !r.key.startsWith('refine:'))),
    refineCost: REFINE_COST,
    exchangeRate: EXCHANGE_RATE,
    eggs: weeklyEggs(account, year, week).map((e) => ({ id: e.id, spot: e.spot, found: ledger.rows.some((r) => r.key === `egg:${e.id}`) })),
    daily: {
      quiz: await quizState(account, ledger.rows),
      sotd: f.sotd ? { ...f.sotd, rewarded: ledger.rows.some((r) => r.key === `sotd:${today}`) } : null,
    },
  };
}

// ================================================================ Kaufen & Tauschen
export async function buy(account, recordId) {
  const today = localDate();
  const { year, week } = isoWeek(today);
  const [pool, tpool, freeRow] = await Promise.all([
    albumPool(account.spotify_user_id),
    trackPool(account.spotify_user_id),
    query('SELECT free_shop FROM accounts WHERE id = $1', [account.id]),
  ]);
  const free = Boolean(freeRow.rows[0]?.free_shop);
  const { shopList, singleList } = await composeShop(account, year, week, pool, tpool, today, await ownedIds(account.id));
  const item = [...shopList, ...singleList].find((it) => it.id === String(recordId));
  if (!item) throw new UserError('Diese Platte gibt es diese Woche nicht.', 404, 'recordNotInShop');
  const result = await withTransaction(async (db) => {
    await db.query('SELECT pg_advisory_xact_lock($1)', [900000 + Number(account.id)]);
    const { rows: own } = await db.query('SELECT 1 FROM record_collection WHERE account_id = $1 AND record_id = $2', [account.id, item.id]);
    if (own.length) throw new UserError('Diese Platte hast du schon.', 409, 'recordOwned');
    const bal = await balanceOf(account.id, db);
    if (!free && bal[item.price.tier] < item.price.amount) throw new UserError('Nicht genug Noten.', 400, 'notEnoughNotes');
    const cost = R();
    if (!free) cost[item.price.tier] = -item.price.amount;
    await db.query(
      'INSERT INTO note_ledger (account_id, key, bronze, silver, gold, platinum) VALUES ($1, $2, $3, $4, $5, $6)',
      [account.id, `buy:${item.id}#${Date.now()}`, cost.bronze, cost.silver, cost.gold, cost.platinum],
    );
    await db.query(
      `INSERT INTO record_collection (account_id, record_id, kind, rarity, artist, album, album_id, image, hue, week, price)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [account.id, item.id, item.kind, item.rarity, item.artist, item.album, item.album_id, item.image, item.hue, item.week,
        JSON.stringify({ ...item.price, ...(free ? { free: true } : {}), ...(item.discover ? { discover: true } : {}) })],
    );
    return item;
  });
  // Sammler-Belohnungen sofort prüfen
  const { fresh } = await evaluate(account);
  const { tie, ...record } = result;
  return { record, fresh, balance: await balanceOf(account.id) };
}

export async function exchange(account, from) {
  const i = TIERS.indexOf(from);
  if (i < 0 || i >= TIERS.length - 1) throw new UserError('Ungültiger Tausch.', 400, 'invalidSetting');
  const to = TIERS[i + 1];
  await withTransaction(async (db) => {
    await db.query('SELECT pg_advisory_xact_lock($1)', [900000 + Number(account.id)]);
    const bal = await balanceOf(account.id, db);
    if (bal[from] < EXCHANGE_RATE) throw new UserError('Nicht genug Noten.', 400, 'notEnoughNotes');
    const d = R();
    d[from] = -EXCHANGE_RATE;
    d[to] = 1;
    await db.query(
      'INSERT INTO note_ledger (account_id, key, bronze, silver, gold, platinum) VALUES ($1, NULL, $2, $3, $4, $5)',
      [account.id, d.bronze, d.silver, d.gold, d.platinum],
    );
  });
  return { balance: await balanceOf(account.id) };
}

/** Ereignisse aus dem Frontend, z. B. Jahresrückblick bis zum Ende angesehen. */
export async function event(account, { type, year }) {
  if (type === 'wrapped') {
    const y = Number(year);
    const years = await wrappedYears(account.spotify_user_id);
    if (!years.includes(y)) throw new UserError('Ungültig.', 400, 'invalidSetting');
    return { fresh: await grant(account.id, [{ key: `wrapped:${y}`, ...RECURRING.wrapped }]), balance: await balanceOf(account.id) };
  }
  throw new UserError('Ungültig.', 400, 'invalidSetting');
}


// ================================================================ Tägliche Aufgaben: Tagesfrage & Song des Tages
const dayShift = (day, n) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

/** Song des Tages: ein früher oft gehörter Song (≥ 3 Plays), seit mindestens 30 Tagen nicht mehr gehört. */
async function songOfTheDay(account) {
  const uid = account.spotify_user_id;
  const today = localDate();
  const pick = async (minPlays, minDays) => {
    const { rows } = await query(
      `SELECT t.id, t.name, array_to_string(t.artist_names, ', ') AS artists, t.album_image AS image,
              count(*) FILTER (WHERE (pl.played_at AT TIME ZONE $2)::date < $3::date) AS plays,
              max(pl.played_at) FILTER (WHERE (pl.played_at AT TIME ZONE $2)::date < $3::date) AS last,
              bool_or((pl.played_at AT TIME ZONE $2)::date = $3::date) AS today
         FROM plays pl JOIN tracks t ON t.id = pl.track_id
        WHERE pl.user_id = $1
        GROUP BY t.id
       HAVING count(*) FILTER (WHERE (pl.played_at AT TIME ZONE $2)::date < $3::date) >= $4
          AND max(pl.played_at) FILTER (WHERE (pl.played_at AT TIME ZONE $2)::date < $3::date) < ($3::date - $5::int)::timestamp AT TIME ZONE $2
        ORDER BY t.id`,
      [uid, config.timezone, today, minPlays, minDays],
    );
    return rows;
  };
  let rows = await pick(3, 30);
  if (!rows.length) rows = await pick(2, 7); // Fallback für kurze Hörverläufe
  if (!rows.length) return null;
  const t = rows[hashInt(`${account.id}#${today}#sotd`) % rows.length];
  return {
    id: t.id, name: t.name, artists: t.artists, image: t.image, plays: t.plays, last: t.last, done: t.today,
    url: /^[0-9A-Za-z]{22}$/.test(t.id) ? `https://open.spotify.com/track/${t.id}` : null,
  };
}

// Musikwissen-Fragen zu den Künstlern, Songs und Genres, die der Nutzer hört (deutlich schwerer als die eigenen Hördaten)
const QUIZ_NEIGHBOURS = [
  ['US', 'CA', 'GB', 'AU', 'IE', 'NZ'], ['DE', 'AT', 'CH', 'NL', 'BE', 'LU'], ['SE', 'NO', 'DK', 'FI', 'IS'],
  ['FR', 'BE', 'CH', 'CA'], ['ES', 'MX', 'AR', 'CO', 'PR', 'CL'], ['KR', 'JP', 'CN', 'TW'], ['IT', 'ES', 'PT', 'FR'],
  ['BR', 'PT', 'AR'], ['JM', 'TT', 'BB', 'BS'], ['NG', 'GH', 'ZA', 'KE'], ['PL', 'CZ', 'RU', 'UA'],
];
const QUIZ_COMMON_COUNTRIES = ['US', 'GB', 'DE', 'SE', 'CA', 'AU', 'FR', 'NL', 'NO', 'IE'];
const REISSUE = /remaster|deluxe|edition|anniversary|expanded|collection|greatest|best of|hits|live|anthology|essentials|re-?issue/i;
const qNorm = (s) => String(s || '').toLowerCase().replace(/\s*[([].*?[)\]]\s*/g, ' ').replace(/\s+-\s+.*$/, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const noFeat = (s) => String(s || '').replace(/\s*[([](?:feat|ft|featuring|with|mit)\.?\s[^)\]]*[)\]]/gi, '').replace(/\s+-\s+(?:feat|ft)\.?\s.*$/i, '').trim();
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

export function knowledgeMakers({ uid, tz, today, yesterday, seed, shuffle }) {
  const yearAgo = dayShift(today, -365);
  const order = (arr, tag) => [...arr].sort((a, b) => seed(`${tag}#${a.key || a.id || a.name}`) - seed(`${tag}#${b.key || b.id || b.name}`));
  const yearOpts = (y, tag) => {
    const offs = [-4, -3, -2, -1, 1, 2, 3, 4].filter((o) => y + o <= Number(today.slice(0, 4)));
    const picked = offs.sort((a, b) => seed(`${tag}#${a}`) - seed(`${tag}#${b}`)).slice(0, 2);
    return shuffle([y, ...picked.map((o) => y + o)].map((v, i) => ({ label: String(v), correct: i === 0 })));
  };
  let poolCache = null;
  const pool = async () => (poolCache ||= (await query(
    `SELECT min(t.artist_names[1]) AS name, lower(t.artist_names[1]) AS key, sum(pl.ms_played) AS ms,
            min(g.main_genre) AS genre, min(g.country) AS country, min(g.mbid) AS mbid
       FROM plays pl JOIN tracks t ON t.id = pl.track_id
       LEFT JOIN artist_genres g ON g.name_key = lower(t.artist_names[1])
      WHERE pl.user_id = $1 AND (pl.played_at AT TIME ZONE $2)::date BETWEEN $3::date AND $4::date AND t.artist_names[1] IS NOT NULL
      GROUP BY lower(t.artist_names[1]) ORDER BY ms DESC LIMIT 60`,
    [uid, tz, yearAgo, yesterday],
  )).rows);
  // Ähnliche Künstler (gleiches Hauptgenre) als falsche Antworten – das macht die Fragen schwer
  const similar = async (artist, n, exclude = []) => {
    const ex = new Set([artist.key, ...exclude.map((x) => String(x).toLowerCase())]);
    const all = (await pool()).filter((a) => !ex.has(a.key));
    const same = order(all.filter((a) => artist.genre && a.genre === artist.genre), `sim${artist.key}`);
    const rest = order(all.filter((a) => !same.includes(a)), `sim2${artist.key}`);
    return [...same, ...rest].slice(0, n);
  };
  const myTracks = async (minPlays = 1, limit = 300) => (await query(
    `SELECT t.id, t.name, t.artist_names AS artists, t.album_name AS album, t.album_image AS image, t.release_year AS year, count(*) AS n
       FROM plays pl JOIN tracks t ON t.id = pl.track_id
      WHERE pl.user_id = $1 AND (pl.played_at AT TIME ZONE $2)::date BETWEEN $3::date AND $4::date
      GROUP BY t.id HAVING count(*) >= $5 ORDER BY n DESC, t.id LIMIT $6`,
    [uid, tz, yearAgo, yesterday, minPlays, limit],
  )).rows;

  const releaseYear = async () => {
    const { rows } = await query(
      `SELECT min(t.album_name) AS album, min(t.artist_names[1]) AS artist, min(t.release_year) AS y,
              max(t.release_year) AS y2, min(t.album_image) AS image, count(*) AS n
         FROM plays pl JOIN tracks t ON t.id = pl.track_id
        WHERE pl.user_id = $1 AND (pl.played_at AT TIME ZONE $2)::date BETWEEN $3::date AND $4::date
          AND t.release_year IS NOT NULL AND t.album_name <> '' AND t.artist_names[1] IS NOT NULL
        GROUP BY lower(t.artist_names[1]), lower(t.album_name) HAVING count(*) >= 2 ORDER BY n DESC LIMIT 60`,
      [uid, tz, yearAgo, yesterday],
    );
    const c = order(rows.filter((r) => r.y === r.y2 && !REISSUE.test(r.album)), 'ry')[0];
    if (!c) return null;
    return { type: 'releaseYear', vars: { album: c.album, artist: c.artist }, options: yearOpts(c.y, 'ry') };
  };

  const albumOf = async () => {
    const tracks = (await myTracks(2)).filter((x) => x.album && qNorm(x.album) !== qNorm(x.name) && !REISSUE.test(x.album));
    if (!tracks.length) return null;
    const keys = [...new Set(tracks.map((x) => x.artists[0]?.toLowerCase()).filter(Boolean))];
    const { rows } = await query(
      `SELECT lower(artist_names[1]) AS k, array_agg(DISTINCT album_name) AS albums FROM tracks
        WHERE lower(artist_names[1]) = ANY($1) AND album_name <> '' GROUP BY 1`, [keys],
    );
    const albums = new Map(rows.map((r) => [r.k, r.albums]));
    for (const x of order(tracks, 'ao').slice(0, 40)) {
      const others = (albums.get(x.artists[0].toLowerCase()) || [])
        .filter((a) => qNorm(a) !== qNorm(x.album) && qNorm(a) !== qNorm(x.name) && !REISSUE.test(a));
      const uniq = [...new Map(others.map((a) => [qNorm(a), a])).values()];
      if (uniq.length < 2) continue;
      const wrong = uniq.sort((a, b) => seed(`ao#${a}`) - seed(`ao#${b}`)).slice(0, 2);
      return { type: 'albumOf', vars: { song: x.name, artist: x.artists[0] },
        options: shuffle([{ label: x.album, correct: true }, ...wrong.map((a) => ({ label: a, correct: false }))]) };
    }
    return null;
  };

  const feat = async () => {
    const tracks = (await myTracks(1)).filter((x) => x.artists.length >= 2);
    const p = await pool();
    for (const x of order(tracks, 'ft').slice(0, 20)) {
      const main = p.find((a) => a.key === x.artists[0].toLowerCase()) || { key: x.artists[0].toLowerCase(), genre: null };
      const wrong = await similar(main, 2, x.artists);
      if (wrong.length < 2) return null;
      return { type: 'featWith', vars: { song: noFeat(x.name), artist: x.artists[0] },
        options: shuffle([{ label: x.artists[1], correct: true }, ...wrong.map((a) => ({ label: a.name, correct: false }))]) };
    }
    return null;
  };

  const notBy = async () => {
    const tracks = await myTracks(1, 600);
    const by = new Map();
    for (const x of tracks) {
      const k = x.artists[0]?.toLowerCase();
      if (!k || x.artists.length > 1) continue;
      if (!by.has(k)) by.set(k, []);
      if (!by.get(k).some((y) => qNorm(y.name) === qNorm(x.name))) by.get(k).push(x);
    }
    const p = await pool();
    for (const a of order(p.filter((a) => (by.get(a.key) || []).length >= 3), 'nb')) {
      const own = order(by.get(a.key), `nb${a.key}`).slice(0, 2);
      for (const o of await similar(a, 6)) {
        const cand = (by.get(o.key) || []).filter((x) => !own.some((y) => qNorm(y.name) === qNorm(x.name)));
        if (!cand.length) continue;
        const odd = order(cand, `nbo${o.key}`)[0];
        return { type: 'notBy', vars: { artist: a.name },
          options: shuffle([{ label: noFeat(odd.name), correct: true }, ...own.map((x) => ({ label: noFeat(x.name), correct: false }))]) };
      }
    }
    return null;
  };

  const country = async () => {
    const p = await pool();
    const c = order(p.slice(2).filter((a) => a.country), 'co')[0] || order(p.filter((a) => a.country), 'co')[0];
    if (!c) return null;
    const group = QUIZ_NEIGHBOURS.find((g) => g.includes(c.country)) || [];
    const mine = [...new Set(p.map((a) => a.country).filter(Boolean))];
    const cands = [...order(group.map((x) => ({ key: x })), 'cog'), ...order(mine.map((x) => ({ key: x })), 'com'), ...QUIZ_COMMON_COUNTRIES.map((x) => ({ key: x }))]
      .map((x) => x.key).filter((x, i, arr) => x !== c.country && arr.indexOf(x) === i).slice(0, 2);
    if (cands.length < 2) return null;
    return { type: 'countryOf', vars: { artist: c.name },
      options: shuffle([{ label: c.country, unit: 'country', correct: true }, ...cands.map((x) => ({ label: x, unit: 'country', correct: false }))]) };
  };

  const begin = async () => {
    const p = (await pool()).filter((a) => a.mbid);
    for (const a of order(p, 'by').slice(0, 2)) {
      const life = await artistLifeSpan(a.mbid);
      if (!life.year) continue;
      const type = life.type === 'Person' ? 'bornYear' : ['Group', 'Orchestra', 'Choir'].includes(life.type) ? 'foundedYear' : null;
      if (!type) continue;
      return { type, vars: { artist: a.name }, options: yearOpts(life.year, `by${a.key}`) };
    }
    return null;
  };

  const deezerArtist = async (name) => {
    const d = await getJSON(`https://api.deezer.com/search/artist?limit=5&q=${encodeURIComponent(name)}`, { priority: 'high' });
    return (d.data || []).find((x) => qNorm(x.name) === qNorm(name)) || null;
  };
  const topSong = async () => {
    for (const a of order((await pool()).slice(0, 40), 'ts').slice(0, 2)) {
      const dz = await deezerArtist(a.name);
      if (!dz) continue;
      const top = await getJSON(`https://api.deezer.com/artist/${dz.id}/top?limit=12`, { priority: 'high' });
      const seen = new Set();
      const songs = (top.data || []).filter((x) => { const k = qNorm(x.title); if (!k || seen.has(k)) return false; seen.add(k); return true; });
      if (songs.length < 6) continue;
      const wrong = songs.slice(3).sort((x, y) => seed(`ts#${x.id}`) - seed(`ts#${y.id}`)).slice(0, 2);
      return { type: 'topSong', vars: { artist: a.name },
        options: shuffle([{ label: songs[0].title, correct: true }, ...wrong.map((x) => ({ label: x.title, correct: false }))]) };
    }
    return null;
  };

  const fans = async () => {
    const p = order((await pool()).slice(0, 40), 'fa').slice(0, 5);
    const found = [];
    for (const a of p) {
      const dz = await deezerArtist(a.name);
      if (dz?.nb_fan) found.push({ name: a.name, fans: dz.nb_fan });
      if (found.length === 3) break;
    }
    if (found.length < 3) return null;
    found.sort((x, y) => y.fans - x.fans);
    if (found[0].fans < found[1].fans * 1.15) return null; // zu knapp → nicht eindeutig
    return { type: 'mostFans', options: shuffle(found.map((x, i) => ({ label: x.name, correct: i === 0 }))) };
  };

  const chart = async () => {
    const d = await getJSON('https://api.deezer.com/chart/0/tracks?limit=100', { priority: 'high' });
    const chartSongs = (d.data || []).filter((x) => x.title && x.artist?.name);
    if (chartSongs.length < 20) return null;
    const p = await pool();
    const keys = new Set(p.map((a) => qNorm(a.name)));
    const pick = order(chartSongs.filter((x) => keys.has(qNorm(x.artist.name))), 'ch')[0] || order(chartSongs.slice(0, 40), 'ch')[0];
    const inChart = new Set(chartSongs.map((x) => qNorm(x.title)));
    const mine = order((await myTracks(3, 200)).filter((x) => !inChart.has(qNorm(x.name)) && qNorm(x.artists[0]) !== qNorm(pick.artist.name)), 'chm');
    const wrong = [];
    for (const x of mine) if (!wrong.some((w) => w.artists[0] === x.artists[0])) { wrong.push(x); if (wrong.length === 2) break; }
    if (wrong.length < 2) return null;
    return { type: 'inCharts', options: shuffle([
      { label: pick.title, sub: pick.artist.name, correct: true },
      ...wrong.map((x) => ({ label: x.name, sub: x.artists.join(', '), correct: false })),
    ]) };
  };

  // Externe Fragen (MusicBrainz/Deezer) mit Zeitlimit; schlägt eine fehl, kommt die nächste dran
  const ext = (fn) => () => withTimeout(fn(), 9000);
  return [releaseYear, albumOf, feat, notBy, country, ext(begin), ext(topSong), ext(fans), ext(chart)];
}

/** Tagesfrage: einmal am Tag gebaut (nur Daten bis gestern) und gespeichert, damit sie über den Tag gleich bleibt. */
export async function buildQuiz(account) {
  const today = localDate();
  const saved = await query('SELECT quiz FROM daily_quiz WHERE account_id = $1 AND day = $2', [account.id, today]);
  if (saved.rows.length) return saved.rows[0].quiz;
  const q = await makeQuiz(account);
  if (!q) return null;
  await query('INSERT INTO daily_quiz (account_id, day, quiz) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [account.id, today, JSON.stringify(q)]);
  return (await query('SELECT quiz FROM daily_quiz WHERE account_id = $1 AND day = $2', [account.id, today])).rows[0]?.quiz || q;
}

async function makeQuiz(account) {
  const uid = account.spotify_user_id;
  const tz = config.timezone;
  const today = localDate();
  const yesterday = dayShift(today, -1);
  const weekStart = dayShift(today, -7);
  const seed = (x) => hashInt(`${account.id}#${today}#${x}`);
  const window = `(pl.played_at AT TIME ZONE $2)::date BETWEEN $3::date AND $4::date`;
  const shuffle = (opts) => opts
    .map((o) => ({ ...o, k: seed(o.label) }))
    .sort((a, b) => a.k - b.k)
    .map(({ k, ...o }, i) => ({ ...o, id: 'abc'[i] }));

  const topArtists = async (from, to, limit) => (await query(
    `SELECT min(t.artist_names[1]) AS name, sum(pl.ms_played) AS ms
       FROM plays pl JOIN tracks t ON t.id = pl.track_id
      WHERE pl.user_id = $1 AND ${window} AND t.artist_names[1] IS NOT NULL
      GROUP BY lower(t.artist_names[1]) ORDER BY ms DESC LIMIT $5`,
    [uid, tz, from, to, limit],
  )).rows;
  const artistQuestion = async (type, from) => {
    const top = await topArtists(from, yesterday, 1);
    if (!top.length) return null;
    const pool = (await topArtists(dayShift(today, -365), yesterday, 15)).filter((a) => a.name.toLowerCase() !== top[0].name.toLowerCase());
    if (pool.length < 2) return null;
    const others = pool.sort((a, b) => seed(a.name) - seed(b.name)).slice(0, 2);
    return { type, options: shuffle([{ label: top[0].name, correct: true }, ...others.map((a) => ({ label: a.name, correct: false }))]) };
  };
  const songQuestion = async () => {
    const q = (from, limit) => query(
      `SELECT t.id, t.name, t.artist_names[1] AS artist, t.album_image AS image, count(*) AS n
         FROM plays pl JOIN tracks t ON t.id = pl.track_id
        WHERE pl.user_id = $1 AND ${window}
        GROUP BY t.id ORDER BY n DESC, t.id LIMIT $5`,
      [uid, tz, from, yesterday, limit],
    );
    const top = (await q(weekStart, 1)).rows;
    if (!top.length) return null;
    const pool = (await q(dayShift(today, -90), 20)).rows.filter((x) => x.id !== top[0].id);
    if (pool.length < 2) return null;
    const others = pool.sort((a, b) => seed(a.id) - seed(b.id)).slice(0, 2);
    const opt = (x, correct) => ({ label: x.name, sub: x.artist, image: x.image, correct });
    return { type: 'songWeek', options: shuffle([opt(top[0], true), ...others.map((x) => opt(x, false))]) };
  };
  const minutesQuestion = async () => {
    const { rows } = await query(
      `SELECT round(COALESCE(sum(ms_played), 0) / 60000.0)::int AS m FROM plays pl WHERE pl.user_id = $1 AND ${window}`,
      [uid, tz, yesterday, yesterday],
    );
    const m = rows[0].m;
    if (m < 10) return null;
    const vals = [m, Math.max(1, Math.round(m * 0.55)), Math.round(m * 1.6)];
    if (new Set(vals).size < 3) return null;
    return { type: 'minutesYesterday', options: shuffle(vals.map((v, i) => ({ label: String(v), unit: 'min', correct: i === 0 }))) };
  };
  const hourQuestion = async () => {
    const { rows } = await query(
      `SELECT extract(hour FROM pl.played_at AT TIME ZONE $2)::int AS h, sum(ms_played) AS ms
         FROM plays pl WHERE pl.user_id = $1 AND ${window} GROUP BY 1 ORDER BY ms DESC LIMIT 1`,
      [uid, tz, dayShift(today, -30), yesterday],
    );
    if (!rows.length) return null;
    const h = rows[0].h;
    return { type: 'hourMonth', options: shuffle([h, (h + 7) % 24, (h + 15) % 24].map((x, i) => ({ label: String(x), unit: 'hour', correct: i === 0 }))) };
  };

  // Zuerst Musikwissen (reihum, täglich anders); die leichten Fragen zu den eigenen Hördaten nur noch als Rückfall
  const hard = knowledgeMakers({ uid, tz, today, yesterday, seed, shuffle });
  const start = seed('type') % hard.length;
  for (let i = 0; i < hard.length; i++) {
    try {
      const q = await hard[(start + i) % hard.length]();
      if (q) return q;
    } catch (err) {
      console.warn(`[tagesfrage] ${err.message}`);
    }
  }
  const easy = [
    () => artistQuestion('artistWeek', weekStart),
    songQuestion,
    minutesQuestion,
    hourQuestion,
  ];
  for (const make of easy) {
    const q = await make();
    if (q) return q;
  }
  return null;
}

async function quizState(account, ledgerRows) {
  const today = localDate();
  const q = await buildQuiz(account);
  if (!q) return null;
  const row = ledgerRows.find((r) => r.key === `quiz:${today}`);
  const options = q.options.map(({ correct, ...o }) => o); // Lösung erst nach dem Antworten
  if (!row) return { type: q.type, vars: q.vars || null, options, answered: false };
  return { type: q.type, vars: q.vars || null, options, answered: true, correct: row.silver > 0, answer: q.options.find((o) => o.correct).id };
}

export async function answerQuiz(account, answer) {
  const today = localDate();
  const q = await buildQuiz(account);
  if (!q) throw new UserError('Heute gibt es keine Tagesfrage.', 404, 'notFound');
  const choice = q.options.find((o) => o.id === String(answer));
  if (!choice) throw new UserError('Ungültige Antwort.', 400, 'invalidSetting');
  const reward = choice.correct ? RECURRING.quiz : QUIZ_CONSOLATION;
  const fresh = await grant(account.id, [{ key: `quiz:${today}`, ...reward }]);
  if (!fresh.length) throw new UserError('Die Tagesfrage hast du heute schon beantwortet.', 409, 'quizDone');
  return { correct: choice.correct, answer: q.options.find((o) => o.correct).id, fresh, balance: await balanceOf(account.id) };
}

/** Admin: alle Platten und CD-Singles für das eigene Konto kostenlos (zum Testen). */
export async function setFreeShop(accountId, on) {
  await query('UPDATE accounts SET free_shop = $2 WHERE id = $1', [accountId, Boolean(on)]);
}


// ================================================================ Versteckte Überraschungen (1–2 pro Woche)
// Orte in der App, an denen ein kleines Geschenk versteckt sein kann (Platzierung macht das Frontend).
export const EGG_SPOTS = ['topbar', 'kpi', 'heatmap', 'genres', 'trends', 'history', 'podium', 'cabinet', 'shop', 'profile', 'wrapped', 'friends', 'cdrack', 'earn'];

function weeklyEggs(account, year, week) {
  const base = `${account.id}#${year}-W${week}#egg`;
  const count = 1 + (hashInt(`${base}#count`) % 2);
  const spots = [...EGG_SPOTS].sort((a, b) => hashInt(`${base}#${a}`) - hashInt(`${base}#${b}`));
  return Array.from({ length: count }, (_, i) => ({ id: `${year}-W${String(week).padStart(2, '0')}#${i + 1}`, spot: spots[i] }));
}

/** Überraschung öffnen: Noten oder ein Gratis-Stück für die Sammlung (fest je Überraschung). */
export async function openEgg(account, eggId) {
  const today = localDate();
  const { year, week } = isoWeek(today);
  const egg = weeklyEggs(account, year, week).find((e) => e.id === String(eggId));
  if (!egg) throw new UserError('Diese Überraschung gibt es nicht (mehr).', 404, 'eggNotFound');
  const key = `egg:${egg.id}`;
  const roll = hashInt(`${account.id}#${key}#roll`) % 100;
  let gift = null;
  let reward = R();
  if (roll < 35) reward = R(3);
  else if (roll < 60) reward = R(0, 2);
  else if (roll < 78) reward = R(0, 0, 1);
  else if (roll < 95) {
    // Gratis-Stück: CD-Single (häufiger) oder Schallplatte, das man noch nicht hat
    const wantRecord = roll >= 89;
    const [pool, own] = await Promise.all([
      wantRecord ? albumPool(account.spotify_user_id) : trackPool(account.spotify_user_id),
      query('SELECT record_id FROM record_collection WHERE account_id = $1', [account.id]),
    ]);
    const owned = new Set(own.rows.map((r) => r.record_id));
    // Seltenheit des Geschenks auswürfeln (in Promille): legendär selten, mythisch extrem selten
    const GIFT_ODDS = { common: 520, rare: 280, epic: 155, legendary: 40, mythic: 5 };
    let pr = hashInt(`${account.id}#${key}#gift-rarity`) % 1000;
    let rarity = 'common';
    for (const r of RARITIES) { if (pr < GIFT_ODDS[r]) { rarity = r; break; } pr -= GIFT_ODDS[r]; }
    const shuffled = pool.filter((it) => !owned.has(it.id) && (!it.fameRarity || it.fameRarity === it.rarity)).sort((a, b) => hashInt(`${key}#${a.id}`) - hashInt(`${key}#${b.id}`));
    // gewürfelte Seltenheit, sonst die nächstniedrigere, die es noch gibt
    for (let i = RARITIES.indexOf(rarity); i >= 0 && !gift; i--) gift = shuffled.find((it) => it.rarity === RARITIES[i]) || null;
    if (!gift) reward = R(0, 0, 1);
  } else reward = R(0, 0, 0, 1);

  const result = await withTransaction(async (db) => {
    await db.query('SELECT pg_advisory_xact_lock($1)', [900000 + Number(account.id)]);
    const ins = await db.query(
      `INSERT INTO note_ledger (account_id, key, bronze, silver, gold, platinum) VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (account_id, key) WHERE key IS NOT NULL DO NOTHING RETURNING id`,
      [account.id, key, reward.bronze, reward.silver, reward.gold, reward.platinum],
    );
    if (!ins.rowCount) throw new UserError('Diese Überraschung hast du schon gefunden.', 409, 'eggFound');
    if (gift) {
      await db.query(
        `INSERT INTO record_collection (account_id, record_id, kind, rarity, artist, album, album_id, image, hue, week, price)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) ON CONFLICT DO NOTHING`,
        [account.id, gift.id, gift.kind, gift.rarity, gift.artist, gift.album, gift.album_id, gift.image, gift.hue, gift.week,
          JSON.stringify({ ...gift.price, free: true, gift: true })],
      );
    }
    return true;
  });
  const { fresh } = await evaluate(account);
  const eggs = weeklyEggs(account, year, week);
  const { rows } = await query('SELECT key FROM note_ledger WHERE account_id = $1 AND key = ANY($2)', [account.id, eggs.map((e) => `egg:${e.id}`)]);
  const giftOut = gift ? (({ tie, ...g }) => ({ ...g, acquired_at: new Date().toISOString(), price: { ...g.price, free: true, gift: true } }))(gift) : null;
  return { ok: result, reward, gift: giftOut, left: eggs.length - rows.length, fresh, balance: await balanceOf(account.id) };
}


// ================================================================ Höranstoß: Songs & Alben, die man noch nie gehört hat
const DISCOVER_RECORDS = 4; // von SHOP_SIZE
const DISCOVER_CDS = 4; // von CD_SHOP_SIZE

async function favouriteArtists(userId, limit) {
  const { rows } = await query(
    `SELECT min(t.artist_names[1]) AS name, (array_agg(t.artist_ids[1]) FILTER (WHERE t.artist_ids[1] IS NOT NULL))[1] AS id
       FROM plays pl JOIN tracks t ON t.id = pl.track_id
      WHERE pl.user_id = $1 AND t.artist_names[1] IS NOT NULL
      GROUP BY lower(t.artist_names[1]) ORDER BY sum(pl.ms_played) DESC LIMIT $2`,
    [userId, limit],
  );
  return rows;
}

/** Spotify-Suche nach Songs und Alben der Lieblingskünstler (einmal pro Woche, gecacht). */
async function fetchDiscover(userId) {
  const artists = await favouriteArtists(userId, 6);
  const tracks = [];
  const albums = [];
  for (const a of artists) {
    const params = new URLSearchParams({ q: `artist:"${a.name}"`, type: 'track,album', limit: '10', market: 'from_token' });
    const r = await spotifyGet(userId, `/search?${params}`, { retries: 1 });
    const same = (x) => (x?.artists?.[0]?.name || '').toLowerCase() === a.name.toLowerCase();
    for (const tr of r?.tracks?.items || []) {
      if (!same(tr) || !tr.id) continue;
      tracks.push({ id: tr.id, name: tr.name, artist: a.name, image: bestImage(tr.album?.images), album: tr.album?.name || null });
    }
    for (const al of r?.albums?.items || []) {
      if (!same(al) || !al.id || al.album_type === 'compilation') continue;
      albums.push({ id: al.id, name: al.name, artist: a.name, image: bestImage(al.images) });
    }
  }
  return { tracks, albums };
}

/** Kandidaten aus dem eigenen Katalog (z. B. von Freunden gehört), falls die Suche nicht klappt. */
async function catalogDiscover(userId) {
  const fav = (await favouriteArtists(userId, 25)).map((a) => a.name.toLowerCase());
  const { rows: tracks } = await query(
    `SELECT t.id, t.name, t.artist_names[1] AS artist, t.album_image AS image, t.album_name AS album, t.album_id
       FROM tracks t
      WHERE lower(t.artist_names[1]) = ANY($2)
        AND NOT EXISTS (SELECT 1 FROM plays pl WHERE pl.user_id = $1 AND pl.track_id = t.id)
      ORDER BY t.id LIMIT 80`,
    [userId, fav],
  );
  const { rows: albums } = await query(
    `SELECT min(t.album_id) AS id, min(t.album_name) AS name, min(t.artist_names[1]) AS artist,
            (array_agg(t.album_image) FILTER (WHERE t.album_image IS NOT NULL))[1] AS image
       FROM tracks t
      WHERE lower(t.artist_names[1]) = ANY($2) AND t.album_name IS NOT NULL
      GROUP BY lower(t.artist_names[1]), lower(t.album_name)
     HAVING NOT EXISTS (
       SELECT 1 FROM plays pl JOIN tracks t2 ON t2.id = pl.track_id
        WHERE pl.user_id = $1 AND lower(t2.artist_names[1]) = lower(min(t.artist_names[1])) AND lower(t2.album_name) = lower(min(t.album_name)))
      LIMIT 40`,
    [userId, fav],
  );
  return { tracks, albums };
}

/** Wöchentlicher Höranstoß-Pool: aus dem Cache, sonst neu (Suche, ersatzweise eigener Katalog). */
async function discoverPool(userId, year, week) {
  if (!userId) return { records: [], cds: [] };
  const wk = `${year}-W${String(week).padStart(2, '0')}`;
  const { rows } = await query('SELECT items, ok, fetched_at FROM discover_cache WHERE user_id = $1 AND week = $2', [userId, wk]);
  let data = rows[0]?.items;
  const stale = rows[0] && !rows[0].ok && Date.now() - new Date(rows[0].fetched_at) > 6 * 36e5;
  if (!rows[0] || stale) {
    let ok = true;
    let found = { tracks: [], albums: [] };
    try {
      found = await fetchDiscover(userId);
    } catch (err) {
      ok = false;
      console.warn('[discover]', userId, err.message);
    }
    // Nur wirklich Ungehörtes behalten (Stand beim Erstellen des Angebots → stabil über die Woche)
    const heard = await query(
      `SELECT array_agg(DISTINCT pl.track_id) AS ids,
              array_agg(DISTINCT lower(t.artist_names[1]) || '|' || lower(t.album_name)) AS albums
         FROM plays pl JOIN tracks t ON t.id = pl.track_id WHERE pl.user_id = $1`,
      [userId],
    );
    const heardIds = new Set(heard.rows[0].ids || []);
    const heardAlbums = new Set(heard.rows[0].albums || []);
    const fallback = found.tracks.length + found.albums.length < 6 ? await catalogDiscover(userId) : { tracks: [], albums: [] };
    const uniq = (list, key) => [...new Map(list.map((x) => [key(x), x])).values()];
    data = {
      tracks: uniq([...found.tracks, ...fallback.tracks], (x) => x.id).filter((x) => !heardIds.has(x.id)),
      albums: uniq([...found.albums, ...fallback.albums], (x) => `${x.artist}|${x.name}`.toLowerCase())
        .filter((x) => !heardAlbums.has(`${x.artist}|${x.name}`.toLowerCase())),
    };
    await query(
      `INSERT INTO discover_cache (user_id, week, items, ok, fetched_at) VALUES ($1, $2, $3, $4, now())
       ON CONFLICT (user_id, week) DO UPDATE SET items = EXCLUDED.items, ok = EXCLUDED.ok, fetched_at = now()`,
      [userId, wk, JSON.stringify(data), ok],
    );
  }
  const items = [];
  const variant = (seed, kind, base, rarityPrices, presence) => {
    for (const rarity of RARITIES) {
      if (hashInt(`${seed}#${rarity}#presence`) % 100 >= presence[rarity]) continue;
      const [tier, lo, hi] = rarityPrices[rarity];
      items.push({
        ...base,
        id: `${crypto.createHash('sha1').update(base.key).digest('hex').slice(0, 12)}-${kind === 'cd' ? 'cd-' : ''}${rarity}`,
        kind, rarity, discover: true,
        week: (hashInt(`${seed}#${rarity}#week`) % 52) + 1,
        hue: hashInt(`${seed}#${rarity}#hue`) % 360,
        price: { tier, amount: lo + (hashInt(`${seed}#${rarity}#price`) % (hi - lo + 1)) },
        tie: hashInt(`${seed}#${rarity}#tie`),
      });
      delete items[items.length - 1].key;
    }
  };
  for (const a of data.albums || []) {
    // gleiche ID-Logik wie bei gehörten Alben (Künstler|Album)
    variant(`disc#${a.artist}|${a.name}`, 'record', { key: `${a.artist.toLowerCase()}|${a.name.toLowerCase()}`, artist: a.artist, album: a.name, album_id: a.id || null, image: a.image || null }, PRICE, PRESENCE);
  }
  for (const tr of data.tracks || []) {
    variant(`disc#${tr.id}`, 'cd', { key: tr.id, artist: tr.artist, album: tr.name, album_id: tr.id, image: tr.image || null }, CD_PRICE, CD_PRESENCE);
  }
  await attachFame(items);
  return {
    records: items.filter((x) => x.kind === 'record'),
    cds: items.filter((x) => x.kind === 'cd'),
  };
}

/** Wochenangebot: gehörte Lieblinge plus ein paar ungehörte Höranstöße (je Album/Song höchstens einmal). */
const baseId = (id) => String(id).replace(/-(cd-)?(common|rare|epic|legendary|mythic)$/, '');

/** IDs (record_id) aller Stücke in der Sammlung. */
async function ownedIds(accountId) {
  const { rows } = await query('SELECT record_id FROM record_collection WHERE account_id = $1', [accountId]);
  return new Set(rows.map((r) => r.record_id));
}

async function composeShop(account, year, week, pool, tpool, day = localDate(), owned = new Set()) {
  const seed = shopSeed(account, day);
  // Was man schon besitzt (egal in welcher Seltenheit), steht nicht mehr im Laden. Gezogen wird mit Reserve in
  // fester Platz-Reihenfolge: Gekauftes fällt heraus und der nächste Kandidat rückt nach – der Rest bleibt gleich.
  const ownedBases = new Set([...owned].map(baseId));
  const pickFree = (list, s, n) => (n > 0
    ? weeklyShop(list, s, n + Math.min(ownedBases.size, 40) + 2, { raw: true }).filter((x) => !ownedBases.has(baseId(x.id))).slice(0, n)
    : []);
  const disc = await discoverPool(account.spotify_user_id, year, week);
  const dRec = pickFree(disc.records, `${seed}#disc`, DISCOVER_RECORDS);
  const dCd = pickFree(disc.cds, `${seed}#disc-cd`, DISCOVER_CDS);
  const merge = (base, extra, size) => {
    const ids = new Set(extra.map((x) => baseId(x.id)));
    const rest = pickFree(base.filter((x) => !ids.has(baseId(x.id))), seed + (size === CD_SHOP_SIZE ? '#cd' : ''), size - extra.length);
    return [...extra, ...rest].sort((a, b) => RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity) || Number(Boolean(b.discover)) - Number(Boolean(a.discover)) || a.artist.localeCompare(b.artist));
  };
  let shopList = merge(pool, dRec, SHOP_SIZE);
  let singleList = merge(tpool, dCd, CD_SHOP_SIZE);
  // Immer genau 15 + 15 – unabhängig davon, wie groß der eigene Hörverlauf ist
  if (shopList.length < SHOP_SIZE || singleList.length < CD_SHOP_SIZE) {
    const fill = await shopFill(account, day, shopList, singleList, ownedBases);
    const fresh = (l) => l.filter((x) => !ownedBases.has(baseId(x.id)));
    shopList = [...shopList, ...fresh(fill.records)].slice(0, SHOP_SIZE);
    singleList = [...singleList, ...fresh(fill.cds)].slice(0, CD_SHOP_SIZE);
  }
  return { shopList, singleList };
}

// ---------------------------------------------------------------- Auffüllen aus dem Gesamtkatalog
// Bekannte Klassiker als letzte Reserve (z. B. ganz neue Installation mit leerem Katalog)
const CLASSIC_ALBUMS = [
  ['Michael Jackson', 'Thriller'], ['Fleetwood Mac', 'Rumours'], ['Pink Floyd', 'The Dark Side of the Moon'], ['The Beatles', 'Abbey Road'],
  ['Adele', '21'], ['Taylor Swift', '1989'], ['Daft Punk', 'Random Access Memories'], ['Nirvana', 'Nevermind'], ['Amy Winehouse', 'Back to Black'],
  ['Kendrick Lamar', 'good kid, m.A.A.d city'], ['Billie Eilish', 'WHEN WE ALL FALL ASLEEP, WHERE DO WE GO?'], ['Queen', 'A Night at the Opera'],
  ['Prince', 'Purple Rain'], ['Radiohead', 'OK Computer'], ['Lauryn Hill', 'The Miseducation of Lauryn Hill'], ['ABBA', 'Arrival'],
  ['Dua Lipa', 'Future Nostalgia'], ['The Weeknd', 'After Hours'], ['Coldplay', 'A Rush of Blood to the Head'], ['Bob Marley & The Wailers', 'Legend'],
  ['Beyoncé', 'Lemonade'], ['David Bowie', 'The Rise and Fall of Ziggy Stardust and the Spiders from Mars'], ['Harry Styles', "Harry's House"], ['Frank Ocean', 'Blonde'],
];
const CLASSIC_SONGS = [
  ['Queen', 'Bohemian Rhapsody'], ['Michael Jackson', 'Billie Jean'], ['Whitney Houston', 'I Wanna Dance with Somebody'], ['a-ha', 'Take On Me'],
  ['The Weeknd', 'Blinding Lights'], ['Nirvana', 'Smells Like Teen Spirit'], ['ABBA', 'Dancing Queen'], ['Toto', 'Africa'], ['Daft Punk', 'Get Lucky'],
  ['Adele', 'Rolling in the Deep'], ['Ed Sheeran', 'Shape of You'], ['Harry Styles', 'As It Was'], ['Dua Lipa', 'Levitating'], ['Survivor', 'Eye of the Tiger'],
  ['Eminem', 'Lose Yourself'], ['Oasis', 'Wonderwall'], ['Coldplay', 'Viva La Vida'], ['Pharrell Williams', 'Happy'], ['Journey', "Don't Stop Believin'"],
  ['Mark Ronson', 'Uptown Funk'], ['Billie Eilish', 'bad guy'], ['Avicii', 'Wake Me Up'], ['Bruno Mars', 'Just the Way You Are'], ['Kate Bush', 'Running Up That Hill'],
];

function variantsOf(seedBase, kind, base, idKey) {
  const prices = kind === 'cd' ? CD_PRICE : PRICE;
  const presence = kind === 'cd' ? CD_PRESENCE : PRESENCE;
  const out = [];
  for (const rarity of RARITIES) {
    const seed = `${seedBase}#${rarity}`;
    if (hashInt(`${seed}#presence`) % 100 >= presence[rarity]) continue;
    const [tier, lo, hi] = prices[rarity];
    out.push({
      ...base,
      id: `${crypto.createHash('sha1').update(idKey).digest('hex').slice(0, 12)}-${kind === 'cd' ? 'cd-' : ''}${rarity}`,
      kind, rarity,
      week: (hashInt(`${seed}#week`) % 52) + 1,
      hue: hashInt(`${seed}#hue`) % 360,
      price: { tier, amount: lo + (hashInt(`${seed}#price`) % (hi - lo + 1)) },
      tie: hashInt(`${seed}#tie`),
    });
  }
  return out;
}

async function shopFill(account, day, shopList, singleList, ownedBases = new Set()) {
  const needRec = SHOP_SIZE - shopList.length;
  const needCd = CD_SHOP_SIZE - singleList.length;
  const saved = await query('SELECT items FROM shop_fill WHERE account_id = $1 AND day = $2', [account.id, day]);
  const have = saved.rows[0]?.items;
  const usable = (l) => (l || []).filter((x) => !ownedBases.has(baseId(x.id))).length;
  if (have && usable(have.records) >= needRec && usable(have.cds) >= needCd) return have;
  const seed = `${shopSeed(account, day)}#fill`;
  const baseOf = (id) => id.replace(/-(cd-)?(common|rare|epic|legendary|mythic)$/, '');
  const taken = new Set([...shopList, ...singleList].map((x) => baseOf(x.id)).concat([...ownedBases]));
  // Gesamtkatalog: alle Alben/Songs, die irgendein Nutzer gehört hat – pro Tag zufällig gemischt
  const [albums, tracks] = await Promise.all([
    query(
      `SELECT lower(t.artist_names[1]) || '|' || lower(t.album_name) AS key, min(t.artist_names[1]) AS artist, min(t.album_name) AS album,
              (array_agg(t.album_id) FILTER (WHERE t.album_id IS NOT NULL))[1] AS album_id,
              (array_agg(t.album_image) FILTER (WHERE t.album_image IS NOT NULL))[1] AS image
         FROM tracks t
        WHERE t.album_name IS NOT NULL AND t.album_name <> '' AND t.artist_names[1] IS NOT NULL
        GROUP BY 1 ORDER BY md5(lower(t.artist_names[1]) || '|' || lower(t.album_name) || $1) LIMIT 150`,
      [seed],
    ),
    query(
      `SELECT t.id, t.name, t.artist_names[1] AS artist, t.album_image AS image FROM tracks t
        WHERE t.artist_names[1] IS NOT NULL ORDER BY md5(t.id || $1) LIMIT 150`,
      [seed],
    ),
  ]);
  const recPool = albums.rows.flatMap((a) => variantsOf(a.key, 'record', { artist: a.artist, album: a.album, album_id: a.album_id, image: a.image }, a.key));
  const cdPool = tracks.rows.flatMap((tr) => variantsOf(`cd#${tr.id}`, 'cd', { artist: tr.artist, album: tr.name, album_id: tr.id, image: tr.image }, tr.id));
  for (const [artist, album] of CLASSIC_ALBUMS) {
    const key = `${artist.toLowerCase()}|${album.toLowerCase()}`;
    recPool.push(...variantsOf(key, 'record', { artist, album, album_id: null, image: null }, key));
  }
  for (const [artist, title] of CLASSIC_SONGS) {
    const key = `classic:${artist.toLowerCase()}|${title.toLowerCase()}`;
    cdPool.push(...variantsOf(`cd#${key}`, 'cd', { artist, album: title, album_id: null, image: null }, key));
  }
  const free = (l) => l.filter((x) => !taken.has(baseOf(x.id)));
  await attachFame([...recPool, ...cdPool]);
  const pick = (pool, s, n) => (n > 0 ? weeklyShop(free(pool), s, n).map((x) => ({ ...x, fill: true })) : []);
  // mit Reserve (+6), damit nach einem Kauf am selben Tag ein Stück nachrücken kann
  const records = pick(recPool, `${seed}#rec`, needRec > 0 ? needRec + 6 : 0);
  const recBases = new Set(records.map((x) => baseOf(x.id)));
  const cds = pick(cdPool.filter((x) => !recBases.has(baseOf(x.id))), `${seed}#cd`, needCd > 0 ? needCd + 6 : 0);
  const result = { records, cds };
  await query(
    `INSERT INTO shop_fill (account_id, day, items) VALUES ($1, $2, $3)
     ON CONFLICT (account_id, day) DO UPDATE SET items = EXCLUDED.items`,
    [account.id, day, JSON.stringify(result)],
  );
  return result;
}

// ================================================================ Studio: Platten veredeln
// Eine Platte/CD aus der eigenen Sammlung um eine Seltenheitsstufe aufwerten (gegen Noten).
export const REFINE_COST = {
  record: { common: ['silver', 2], rare: ['gold', 2], epic: ['platinum', 1], legendary: ['platinum', 3] },
  cd: { common: ['silver', 1], rare: ['gold', 1], epic: ['gold', 3], legendary: ['platinum', 2] },
};
const RARITY_SUFFIX = /-(common|rare|epic|legendary|mythic)$/;

export async function refine(account, recordId) {
  const freeRow = await query('SELECT free_shop FROM accounts WHERE id = $1', [account.id]);
  const free = Boolean(freeRow.rows[0]?.free_shop);
  const result = await withTransaction(async (db) => {
    await db.query('SELECT pg_advisory_xact_lock($1)', [900000 + Number(account.id)]);
    const { rows } = await db.query('SELECT * FROM record_collection WHERE account_id = $1 AND record_id = $2', [account.id, String(recordId)]);
    const it = rows[0];
    if (!it) throw new UserError('Diese Platte ist nicht in deiner Sammlung.', 404, 'recordNotOwned');
    const kind = it.kind === 'cd' ? 'cd' : 'record';
    const from = it.rarity;
    const to = RARITIES[RARITIES.indexOf(from) + 1];
    if (!to) throw new UserError('Mythisch ist schon die höchste Stufe.', 400, 'refineMax');
    const [tier, amount] = REFINE_COST[kind][from];
    const newId = RARITY_SUFFIX.test(it.record_id) ? it.record_id.replace(RARITY_SUFFIX, `-${to}`) : `${it.record_id}-${to}`;
    const { rows: clash } = await db.query('SELECT 1 FROM record_collection WHERE account_id = $1 AND record_id = $2', [account.id, newId]);
    if (clash.length) throw new UserError('Diese Ausführung hast du schon.', 409, 'refineOwned');
    const bal = await balanceOf(account.id, db);
    if (!free && bal[tier] < amount) throw new UserError('Nicht genug Noten.', 400, 'notEnoughNotes');
    if (!free) {
      const cost = R();
      cost[tier] = -amount;
      await db.query(
        'INSERT INTO note_ledger (account_id, key, bronze, silver, gold, platinum) VALUES ($1, $2, $3, $4, $5, $6)',
        [account.id, `refine:${newId}#${Date.now()}`, cost.bronze, cost.silver, cost.gold, cost.platinum],
      );
    }
    const price = { ...(it.price || {}), refined: [...(it.price?.refined || []), from] };
    const { rows: upd } = await db.query(
      `UPDATE record_collection SET record_id = $3, rarity = $4, price = $5
        WHERE account_id = $1 AND record_id = $2
        RETURNING record_id AS id, kind, rarity, artist, album, album_id, image, hue, week, price, acquired_at`,
      [account.id, it.record_id, newId, to, JSON.stringify(price)],
    );
    return { record: upd[0], from, to, cost: free ? null : { tier, amount } };
  });
  const { fresh } = await evaluate(account); // z. B. „erstes mythisches Stück“
  return { ...result, fresh, balance: await balanceOf(account.id) };
}

// ================================================================ Studio: Tägliche Session (Intro-Quiz)
// 5 Runden pro Tag: ein ganz kurzer Ausschnitt vom Anfang der Hörprobe eines eigenen Lieblingssongs,
// 4 Antworten. Je kürzer man hört, desto mehr Punkte. Lösung und Song-IDs bleiben auf dem Server.
export const SESSION_ROUNDS = 5;
export const SESSION_LEVELS = [1, 2, 4]; // Sekunden
const SESSION_POINTS = [3, 2, 1];
const sessionReward = (score) => (score >= 12 ? R(0, 0, 1) : score >= 8 ? R(0, 2) : score >= 4 ? R(2) : R(1));

async function buildSession(account, day) {
  const uid = account.spotify_user_id;
  const { rows: pool } = await query(
    `SELECT t.id, t.name, array_to_string(t.artist_names, ', ') AS artists, t.album_image AS image, count(*) AS n
       FROM plays pl JOIN tracks t ON t.id = pl.track_id
      WHERE pl.user_id = $1 AND pl.played_at > now() - interval '365 days' AND pl.ms_played >= 30000
      GROUP BY t.id HAVING count(*) >= 2 ORDER BY n DESC LIMIT 80`,
    [uid],
  );
  if (pool.length < 8) throw new UserError('Für die Session brauchst du noch ein paar mehr gehörte Songs.', 400, 'sessionTooFew');
  const seed = (x) => hashInt(`${account.id}#${day}#session#${x}`);
  const order = [...pool].sort((a, b) => seed(a.id) - seed(b.id));
  const { previewUrl } = await import('./preview.js');
  const rounds = [];
  let tries = 0;
  for (const t of order) {
    if (rounds.length >= SESSION_ROUNDS || tries >= 20) break;
    tries++;
    if (!(await previewUrl(t.id).catch(() => null))) continue;
    const others = pool
      .filter((o) => o.id !== t.id && o.name.toLowerCase() !== t.name.toLowerCase())
      .sort((a, b) => seed(`${t.id}#${a.id}`) - seed(`${t.id}#${b.id}`))
      .slice(0, 3);
    const options = [t, ...others].sort((a, b) => seed(`opt#${a.id}`) - seed(`opt#${b.id}`)).map((o) => ({ id: o.id, name: o.name, artists: o.artists }));
    rounds.push({ id: t.id, name: t.name, artists: t.artists, image: t.image, options, answer: options.findIndex((o) => o.id === t.id) });
  }
  if (!rounds.length) throw new UserError('Gerade gibt es keine Hörproben – versuch es später nochmal.', 503, 'sessionNoAudio');
  return rounds;
}

// Was der Browser sehen darf: Antworten ohne IDs, aufgedeckt nur bereits beantwortete Runden
function sessionView(row) {
  const progress = row.progress || [];
  return {
    day: row.day,
    total: row.rounds.length,
    score: row.score,
    maxScore: row.rounds.length * SESSION_POINTS[0],
    done: progress.filter((p) => p && p.choice !== undefined).length >= row.rounds.length,
    rewarded: row.rewarded,
    reward: sessionReward(row.score),
    levels: SESSION_LEVELS,
    points: SESSION_POINTS,
    rounds: row.rounds.map((r, i) => {
      const p = progress[i] || {};
      const answered = p.choice !== undefined;
      return {
        options: r.options.map((o) => ({ name: o.name, artists: o.artists })),
        level: p.level || 0,
        answered,
        ...(answered ? { choice: p.choice, correct: p.correct, points: p.points, answer: r.answer, track: { name: r.name, artists: r.artists, image: r.image, id: r.id } } : {}),
      };
    }),
  };
}

async function sessionRow(account, { create = false } = {}) {
  const day = localDate();
  const { rows } = await query('SELECT * FROM studio_sessions WHERE account_id = $1 AND day = $2', [account.id, day]);
  if (rows[0] || !create) return rows[0] || null;
  const rounds = await buildSession(account, day);
  const { rows: ins } = await query(
    `INSERT INTO studio_sessions (account_id, day, rounds) VALUES ($1, $2, $3)
     ON CONFLICT (account_id, day) DO UPDATE SET account_id = EXCLUDED.account_id RETURNING *`,
    [account.id, day, JSON.stringify(rounds)],
  );
  return ins[0];
}

export async function sessionState(account) {
  const row = await sessionRow(account);
  return row ? sessionView(row) : { started: false, levels: SESSION_LEVELS, points: SESSION_POINTS, total: SESSION_ROUNDS };
}

export async function sessionStart(account) {
  return sessionView(await sessionRow(account, { create: true }));
}

/** Ausschnitt einer Runde: merkt sich die längste angehörte Stufe (bestimmt die Punkte). */
export async function sessionAudioTrack(account, round, level) {
  const row = await sessionRow(account);
  const r = row?.rounds?.[round];
  if (!r) throw new UserError('Diese Runde gibt es nicht.', 404, 'notFound');
  const lv = Math.max(1, Math.min(SESSION_LEVELS.length, Number(level) || 1));
  const progress = row.progress || [];
  const p = progress[round] || {};
  if (p.choice === undefined && (p.level || 0) < lv) {
    progress[round] = { ...p, level: lv };
    await query('UPDATE studio_sessions SET progress = $3 WHERE account_id = $1 AND day = $2', [account.id, row.day, JSON.stringify(progress)]);
  }
  return { trackId: r.id, seconds: SESSION_LEVELS[(p.choice === undefined ? lv : Math.max(lv, p.level || 1)) - 1] };
}

export async function sessionAnswer(account, round, choice) {
  const fresh = [];
  const out = await withTransaction(async (db) => {
    await db.query('SELECT pg_advisory_xact_lock($1)', [910000 + Number(account.id)]);
    const day = localDate();
    const { rows } = await db.query('SELECT * FROM studio_sessions WHERE account_id = $1 AND day = $2', [account.id, day]);
    const row = rows[0];
    const r = row?.rounds?.[round];
    if (!r) throw new UserError('Diese Runde gibt es nicht.', 404, 'notFound');
    const progress = row.progress || [];
    const p = progress[round] || {};
    if (p.choice !== undefined) throw new UserError('Diese Runde hast du schon beantwortet.', 409, 'sessionAnswered');
    const c = Number(choice);
    if (!Number.isInteger(c) || c < 0 || c >= r.options.length) throw new UserError('Ungültige Antwort.', 400, 'invalidSetting');
    const level = Math.max(1, p.level || 1);
    const correct = c === r.answer;
    const points = correct ? SESSION_POINTS[level - 1] : 0;
    progress[round] = { level, choice: c, correct, points };
    const score = (row.score || 0) + points;
    await db.query('UPDATE studio_sessions SET progress = $3, score = $4 WHERE account_id = $1 AND day = $2', [account.id, day, JSON.stringify(progress), score]);
    return { ...row, progress, score };
  });
  const view = sessionView(out);
  if (view.done && !out.rewarded) {
    const got = await grant(account.id, [{ key: `session:${localDate()}`, ...sessionReward(out.score) }]);
    fresh.push(...got);
    await query('UPDATE studio_sessions SET rewarded = true WHERE account_id = $1 AND day = $2', [account.id, out.day]);
    view.rewarded = true;
  }
  return { session: view, round: view.rounds[round], fresh, balance: await balanceOf(account.id) };
}

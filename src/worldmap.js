// Musik-Weltkarte: Woher kommen die Künstler, die du hörst?
// Herkunftsland je Künstler stammt aus MusicBrainz (artist_genres.country, Hintergrund-Job in genres.js).
// Gezählt wird der Hauptkünstler jedes Songs.
import { query } from './db.js';
import { todayLocal } from './sync.js';

// Kleine Auswahl bekannter Künstler je Land für den Tipp „Noch nie etwas aus … gehört?“
const TIPS = {
  BR: ['Anitta', 'Seu Jorge', 'Caetano Veloso'],
  NG: ['Burna Boy', 'Wizkid', 'Tems'],
  ZA: ['Black Coffee', 'Tyla', 'Miriam Makeba'],
  JP: ['Hikaru Utada', 'YOASOBI', 'Ryuichi Sakamoto'],
  KR: ['BTS', 'NewJeans', 'IU'],
  IN: ['A. R. Rahman', 'Arijit Singh', 'Prateek Kuhad'],
  MX: ['Natalia Lafourcade', 'Peso Pluma', 'Café Tacvba'],
  CO: ['Shakira', 'Karol G', 'J Balvin'],
  AR: ['Gustavo Cerati', 'Bizarrap', 'Nathy Peluso'],
  CU: ['Buena Vista Social Club', 'Celia Cruz', 'Daymé Arocena'],
  PR: ['Bad Bunny', 'Daddy Yankee', 'Rauw Alejandro'],
  JM: ['Bob Marley & The Wailers', 'Sean Paul', 'Protoje'],
  ML: ['Ali Farka Touré', 'Amadou & Mariam', 'Fatoumata Diawara'],
  SN: ['Youssou N\'Dour', 'Baaba Maal', 'Orchestra Baobab'],
  GH: ['Black Sherif', 'Sarkodie', 'Ebo Taylor'],
  EG: ['Umm Kulthum', 'Amr Diab', 'Wegz'],
  TR: ['Tarkan', 'Barış Manço', 'Altın Gün'],
  IS: ['Björk', 'Sigur Rós', 'Of Monsters and Men'],
  NO: ['a-ha', 'Aurora', 'Kygo'],
  SE: ['ABBA', 'Robyn', 'Avicii'],
  FI: ['Nightwish', 'HIM', 'Alma'],
  FR: ['Daft Punk', 'Christine and the Queens', 'Édith Piaf'],
  IT: ['Måneskin', 'Ennio Morricone', 'Laura Pausini'],
  ES: ['Rosalía', 'Paco de Lucía', 'C. Tangana'],
  PT: ['Amália Rodrigues', 'Mariza', 'Buraka Som Sistema'],
  IE: ['U2', 'Hozier', 'Sinéad O\'Connor'],
  AU: ['Tame Impala', 'Sia', 'AC/DC'],
  NZ: ['Lorde', 'Crowded House', 'Benee'],
  CA: ['Drake', 'The Weeknd', 'Joni Mitchell'],
  GB: ['The Beatles', 'Adele', 'Arctic Monkeys'],
  US: ['Beyoncé', 'Kendrick Lamar', 'Taylor Swift'],
  DE: ['Kraftwerk', 'Peter Fox', 'Rammstein'],
  AT: ['Falco', 'Bilderbuch', 'Wanda'],
  NL: ['Tiësto', 'Davina Michelle', 'Golden Earring'],
  BE: ['Stromae', 'Angèle', 'Soulwax'],
  PL: ['Frédéric Chopin', 'Daria Zawiałow', 'Taco Hemingway'],
  UA: ['Go_A', 'DakhaBrakha', 'Jamala'],
  GR: ['Vangelis', 'Mikis Theodorakis', 'Marina Satti'],
  IL: ['Ofra Haza', 'Infected Mushroom', 'Noa Kirel'],
  CD: ['Franco', 'Fally Ipupa', 'Papa Wemba'],
  CV: ['Cesária Évora', 'Mayra Andrade', 'Lura'],
  MN: ['The HU', 'Altan Urag', 'Enji'],
  ID: ['Rich Brian', 'NIKI', 'Weird Genius'],
  PH: ['Ben&Ben', 'SB19', 'Apo Hiking Society'],
};

const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

export async function worldMap(userId) {
  const { rows } = await query(
    `SELECT g.country, (g.country_at IS NOT NULL) AS checked,
            min(t.artist_names[1]) AS artist, count(*)::int AS plays, sum(p.ms_played)::bigint AS ms,
            min(p.played_at) AS first, max(p.played_at) AS last
       FROM plays p JOIN tracks t ON t.id = p.track_id
       LEFT JOIN artist_genres g ON g.name_key = lower(t.artist_names[1])
      WHERE p.user_id = $1 AND t.artist_names[1] IS NOT NULL
      GROUP BY lower(t.artist_names[1]), g.country, g.country_at`,
    [userId],
  );
  const map = new Map();
  let plays = 0; let known = 0; let pending = 0;
  for (const r of rows) {
    plays += r.plays;
    if (!r.country) { if (!r.checked) pending += r.plays; continue; }
    known += r.plays;
    let c = map.get(r.country);
    if (!c) { c = { code: r.country, plays: 0, ms: 0, artists: [], first: r.first, last: r.last }; map.set(r.country, c); }
    c.plays += r.plays; c.ms += Number(r.ms || 0);
    if (r.first < c.first) c.first = r.first;
    if (r.last > c.last) c.last = r.last;
    c.artists.push({ name: r.artist, plays: r.plays });
  }
  const since = Date.now() - 30 * 864e5;
  const countries = [...map.values()]
    .sort((a, b) => b.plays - a.plays)
    .map((c) => ({
      code: c.code,
      plays: c.plays,
      minutes: Math.round(c.ms / 60000),
      artistCount: c.artists.length,
      artists: c.artists.sort((a, b) => b.plays - a.plays).slice(0, 5),
      share: known ? c.plays / known : 0,
      isNew: new Date(c.first).getTime() >= since,
      first: c.first,
    }));

  // Tipps: drei Länder, aus denen noch nichts lief – wechseln einmal pro Woche (montags)
  const t = new Date(`${todayLocal()}T12:00:00Z`);
  const week = new Date(t.getTime() - ((t.getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10);
  const open = Object.keys(TIPS).filter((k) => !map.has(k)).sort((a, b) => hash(`${week}${userId}${a}`) - hash(`${week}${userId}${b}`));
  const tips = open.slice(0, 3).map((code) => ({
    code,
    artists: TIPS[code].map((name) => ({ name, url: `https://open.spotify.com/search/${encodeURIComponent(name)}` })),
  }));

  return {
    countries,
    tips,
    totalPlays: plays,
    knownShare: plays ? known / plays : 0,
    pendingShare: plays ? pending / plays : 0,
  };
}

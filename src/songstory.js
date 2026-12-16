// Song der Woche als Story: Wie der meistgehörte Song der letzten 7 Tage entstand.
// Quellen: Spotify (ISRC, Album), MusicBrainz (Credits, Studio, Samples), Wikipedia (Geschichte, Bedeutung),
// Deezer (Hörproben auch der gesampelten Songs). An die Dienste gehen nur Songtitel, Künstler und ISRC.
import { config } from './config.js';
import { query } from './db.js';
import { getJSON } from './apiclient.js';
import { spotifyGet, bestImage } from './spotify.js';

const UA = { 'User-Agent': 'Spotlfy/1.0 (private music statistics app)' };
const MB = 'https://musicbrainz.org/ws/2';
const LANGS = ['de', 'en', 'fr', 'es', 'it', 'sv', 'da'];
const norm = (s) => String(s || '').toLowerCase().replace(/\s*[([].*?[)\]]\s*/g, ' ').replace(/\s+-\s+.*$/, '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

let mbLast = 0;
async function mb(path) {
  const wait = mbLast + 1200 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  mbLast = Date.now();
  return getJSON(`${MB}/${path}${path.includes('?') ? '&' : '?'}fmt=json`, { headers: UA, timeout: 12_000 });
}

// ---------------------------------------------------------------- MusicBrainz: Credits, Studio, Samples
const ROLE = {
  producer: 'producer', 'co-producer': 'producer', engineer: 'engineer', mix: 'mix', mastering: 'mastering',
  vocal: 'vocals', instrument: 'instrument', programming: 'programming', arranger: 'arranger',
};
async function musicbrainz(isrc, title, artist) {
  // Kandidaten: Aufnahme zur ISRC und passende Suchtreffer; Credits hängen oft nur an der „Haupt“-Aufnahme
  const cands = [];
  if (isrc) for (const r of (await mb(`isrc/${encodeURIComponent(isrc)}`).catch(() => null))?.recordings || []) cands.push(r.id);
  const q = encodeURIComponent(`recording:"${title.replace(/"/g, '')}" AND artist:"${artist.replace(/"/g, '')}"`);
  const found = ((await mb(`recording?query=${q}&limit=25`).catch(() => null))?.recordings || [])
    .filter((r) => norm(r.title) === norm(title) && norm(r['artist-credit']?.[0]?.name) === norm(artist) && !r.video)
    .sort((x, y) => String(x['first-release-date'] || '9999').localeCompare(String(y['first-release-date'] || '9999')));
  for (const r of found) if (!cands.includes(r.id)) cands.push(r.id);
  let full = null;
  for (const id of cands.slice(0, 4)) {
    const f = await mb(`recording/${id}?inc=artist-rels+place-rels+recording-rels+work-rels+work-level-rels+releases`).catch(() => null);
    if (f && (!full || (f.relations || []).length > (full.relations || []).length)) full = f;
    if ((full?.relations || []).length >= 8) break;
  }
  if (!full) return null;
  const credits = [];
  const add = (role, name, detail) => { if (name && !credits.some((c) => c.role === role && c.name === name)) credits.push({ role, name, detail: detail || null }); };
  let studio = null;
  let recorded = null;
  const samples = [];
  for (const r of full.relations || []) {
    if (r['target-type'] === 'artist' && ROLE[r.type]) add(ROLE[r.type], r.artist?.name, (r.attributes || []).join(', '));
    if (r['target-type'] === 'place' && /recorded at|mixed at/.test(r.type) && !studio) { studio = r.place?.name; recorded = r.begin || null; }
    if (r['target-type'] === 'recording' && r.type === 'samples material' && r.direction === 'forward' && r.recording) {
      samples.push({ title: r.recording.title, artist: r.recording['artist-credit']?.map((a) => a.name).join(', ') || null });
    }
    if (r['target-type'] === 'work' && r.work) {
      for (const w of r.work.relations || []) {
        if (w['target-type'] === 'artist' && ['composer', 'lyricist', 'writer'].includes(w.type)) add(w.type, w.artist?.name);
      }
    }
  }
  const dates = (full.releases || []).map((x) => x.date).filter(Boolean).sort();
  return { credits, studio, recorded, samples: samples.slice(0, 4), firstRelease: dates[0] || null };
}

// ---------------------------------------------------------------- Wikipedia: Geschichte und Bedeutung
const SECTION_KIND = [
  ['background', /^(background|hintergrund|entstehung|historique|genèse|antecedentes|contexto|storia|bakgrund|baggrund|history|origin|conception|writing|development)/i],
  ['recording', /^(recording|production|aufnahme|produktion|enregistrement|grabación|producción|registrazione|produzione|inspelning|indspilning)/i],
  ['composition', /^(composition|music|musik|komposition|composición|composizione|musikalisch)/i],
  ['meaning', /^(lyrics|meaning|theme|songtext|text|inhalt|bedeutung|paroles|thème|letra|significado|testo|significato|låttext|tema)/i],
  ['release', /^(release|veröffentlichung|sortie|lanzamiento|pubblicazione|utgivning|udgivelse)/i],
  ['reception', /^(reception|critical|rezeption|kritik|accueil|recepción|crítica|accoglienza|mottagande|modtagelse)/i],
];
const wikiApi = (lang, params) => getJSON(`https://${lang}.wikipedia.org/w/api.php?format=json&origin=*&${params}`, { headers: UA, timeout: 10_000 });

async function wikiFind(lang, title, artist) {
  const d = await wikiApi(lang, `action=query&list=search&srlimit=6&srsearch=${encodeURIComponent(`"${title}" ${artist}`)}`);
  const t = norm(title);
  const hit = (d.query?.search || []).find((x) => norm(x.title).startsWith(t) && (norm(x.snippet).includes(norm(artist).split(' ')[0]) || /song|single|lied|chanson|canción|canzone|låt|sang/i.test(x.title + x.snippet)));
  return hit?.title || null;
}
const sentences = (txt, max) => {
  const parts = txt.replace(/\s+/g, ' ').match(/[^.!?]+[.!?]+(\s|$)/g) || [txt];
  let out = '';
  for (const p of parts) { if ((out + p).length > max && out) break; out += p; }
  return out.trim();
};
// Welche Samples stecken im Song? Aus dem Artikeltext: „samples "X" by Y“, „interpolates …“, „Sample aus „X“ von Y“
const SAMPLE_RE = {
  en: /\b(?:samples?|sampling|sampled|interpolat(?:es|ion of|ed)|borrows? from)\b[^.]{0,80}?["“]([^"”]{2,60})["”],?\s*(?:\([^)]*\)\s*)?(?:(?:a|the)\s+(?:\d{4}\s+)?(?:song|track|single|recording)\s+)?(?:(?:written|recorded|performed|composed)(?: and \w+)?\s+)?by\s+([A-Z][\w'’&.\- ]{1,40}?)(?=[,.;:()]|\s(?:and|from|which|as|in|on|for|that|with)\b)/g,
  de: /\bSample[sn]?\b[^.]{0,60}?„([^“]{2,60})“\s*(?:\([^)]*\)\s*)?(?:von|der Band|des Musikers|der Sängerin|des Sängers|der Gruppe)\s+([A-ZÄÖÜ][\w'’&.\- ]{1,40}?)(?=[,.;:()]|\s(?:und|aus|von|der|im|auf)\b)/g,
};
const LIST_RE = {
  en: /["“]([^"”]{2,60})["”],?\s*(?:\([^)]*\)\s*)?(?:(?:written|recorded|performed|composed)(?: and \w+)?\s+)?by\s+([A-Z][\w'’&.\- ]{1,40}?)(?=[,.;:()]|\s(?:and|from|which|as|in|on|for|that|with)\b)/g,
  de: /„([^“]{2,60})“\s*(?:\([^)]*\)\s*)?(?:von|der Band|des Musikers|der Sängerin|des Sängers|der Gruppe)\s+([A-ZÄÖÜ][\w'’&.\- ]{1,40}?)(?=[,.;:()]|\s(?:und|aus|von|der|im|auf)\b)/g,
};
function sampleMentions(text, lang) {
  const out = [];
  for (const m of String(text || '').matchAll(SAMPLE_RE[lang])) {
    const sentence = (text.slice(Math.max(0, text.lastIndexOf('.', m.index) + 1), text.indexOf('.', m.index + m[0].length) + 1) || m[0]).replace(/\s+/g, ' ').trim();
    const kind = /interpolat/i.test(m[0]) ? 'interpolation' : 'sample';
    // Aufzählungen im selben Satz („"A" by X, "B" by Y and "C" by Z“) mitnehmen
    const pairs = [...sentence.matchAll(LIST_RE[lang])].map((x) => [x[1].trim(), x[2].trim()]);
    if (!pairs.length) pairs.push([m[1].trim(), m[2].trim()]);
    for (const [title, artist] of pairs) {
      if (!out.some((x) => norm(x.title) === norm(title))) out.push({ title, artist, how: pairs.length === 1 && sentence.length <= 160 ? sentence : null, kind });
    }
  }
  return out.slice(0, 4);
}

const pageText = async (l, page) => {
  const d = await wikiApi(l, `action=query&prop=extracts&explaintext=1&redirects=1&titles=${encodeURIComponent(page)}`);
  return Object.values(d.query?.pages || {})[0]?.extract || '';
};
// Texte nur in der App-Sprache: Artikel direkt suchen, sonst über den englischen Artikel und seine Sprachlinks
async function wikipedia(lang, title, artist) {
  const enPage = await wikiFind('en', title, artist).catch(() => null);
  const enText = enPage ? await pageText('en', enPage).catch(() => '') : '';
  let page = lang === 'en' ? enPage : await wikiFind(lang, title, artist).catch(() => null);
  if (!page && enPage && lang !== 'en') {
    const d = await wikiApi('en', `action=query&prop=langlinks&lllang=${lang}&redirects=1&titles=${encodeURIComponent(enPage)}`).catch(() => null);
    page = Object.values(d?.query?.pages || {})[0]?.langlinks?.[0]?.['*'] || null;
  }
  const text = page ? (lang === 'en' ? enText : await pageText(lang, page).catch(() => '')) : '';
  const sections = [];
  if (text.length >= 300) {
    const chunks = text.split(/\n={2,3}\s*(.+?)\s*={2,3}\n/);
    sections.push({ kind: 'intro', text: sentences(chunks[0], 380) });
    for (let i = 1; i < chunks.length; i += 2) {
      const kind = SECTION_KIND.find(([, re]) => re.test(chunks[i].trim()))?.[0];
      const body = (chunks[i + 1] || '').trim();
      if (kind && body.length > 120 && !sections.some((x) => x.kind === kind)) sections.push({ kind, text: sentences(body, 400) });
    }
  }
  const samples = [...sampleMentions(enText, 'en'), ...(lang === 'de' ? sampleMentions(text, 'de') : [])];
  if (!sections.length && !samples.length) return null;
  return { lang, sections, samples };
}

// ---------------------------------------------------------------- Deezer: Hörproben und Cover der Samples
async function deezerHit(title, artist) {
  const d = await getJSON(`https://api.deezer.com/search?limit=8&q=${encodeURIComponent(`artist:"${artist}" track:"${title}"`)}`, { priority: 'high' }).catch(() => null);
  const hit = (d?.data || []).find((x) => norm(x.title) === norm(title)) || d?.data?.[0];
  if (!hit) return null;
  const al = hit.album?.id ? await getJSON(`https://api.deezer.com/album/${hit.album.id}`, { priority: 'high' }).catch(() => null) : null;
  return { id: hit.id, cover: hit.album?.cover_medium || null, year: Number(String(al?.release_date || '').slice(0, 4)) || null };
}

// ---------------------------------------------------------------- Zusammenbauen
// Kandidaten: die meistgehörten Songs der Woche, sonst der letzten 30 Tage, sonst insgesamt
async function candidates(account) {
  for (const range of ['7 days', '30 days', '100 years']) {
    const { rows } = await query(
      `SELECT t.id, t.name, t.artist_names AS artists, t.album_name AS album, t.album_image AS image, count(*)::int AS plays,
              sum(p.ms_played)::bigint AS ms
         FROM plays p JOIN tracks t ON t.id = p.track_id
        WHERE p.user_id = $1 AND p.played_at > now() - $2::interval
        GROUP BY t.id ORDER BY plays DESC, ms DESC LIMIT 6`,
      [account.spotify_user_id, range],
    );
    if (rows.length) return rows;
  }
  return [];
}

async function build(account, tr, lang) {
  const artist = tr.artists?.[0] || '';
  let isrc = null;
  let release = null;
  let image = tr.image;
  if (/^[0-9A-Za-z]{22}$/.test(tr.id)) {
    const sp = await spotifyGet(account.spotify_user_id, `/tracks/${tr.id}`).catch(() => null);
    isrc = sp?.external_ids?.isrc || null;
    release = sp?.album?.release_date || null;
    image = bestImage(sp?.album?.images) || image;
  }
  const [mbData, wiki] = await Promise.all([
    musicbrainz(isrc, tr.name, artist).catch((e) => { console.warn('[songstory] MusicBrainz', e.message); return null; }),
    wikipedia(lang, tr.name, artist).catch((e) => { console.warn('[songstory] Wikipedia', e.message); return null; }),
  ]);
  // Samples aus MusicBrainz und dem Artikeltext zusammenführen
  const found = [...(mbData?.samples || [])];
  for (const w of wiki?.samples || []) {
    const same = found.find((x) => norm(x.title) === norm(w.title));
    if (same) Object.assign(same, { how: same.how || w.how, kind: w.kind });
    else found.push(w);
  }
  const samples = [];
  for (const s of found.slice(0, 4)) {
    const dz = s.artist ? await deezerHit(s.title, s.artist) : null;
    samples.push({ ...s, deezer: dz?.id || null, cover: dz?.cover || null, year: dz?.year || null });
  }
  if (wiki) delete wiki.samples;
  const story = {
    track: { id: tr.id, name: tr.name, artists: tr.artists, album: tr.album, image, release: release || mbData?.firstRelease || null },
    credits: mbData?.credits || [], studio: mbData?.studio || null, recorded: mbData?.recorded || null,
    samples, wiki,
  };
  // „wenn passend“: nur zeigen, wenn es wirklich etwas zu erzählen gibt
  story.v = 4;
  story.ok = Boolean(wiki?.sections?.length || samples.length || story.credits.length);
  return story;
}

/** Story zum meistgehörten Song der Woche (je Song und Sprache 14 Tage gespeichert). */
// Persönliches zum Song: seit wann gehört, wie oft insgesamt, zu welcher Tageszeit; Genre und Herkunft des Künstlers
async function personal(account, tr) {
  const { rows } = await query(
    `SELECT min(played_at) AS first, count(*)::int AS total,
            mode() WITHIN GROUP (ORDER BY extract(hour FROM played_at AT TIME ZONE $3)::int) AS hour,
            mode() WITHIN GROUP (ORDER BY extract(isodow FROM played_at AT TIME ZONE $3)::int) AS dow
       FROM plays WHERE user_id = $1 AND track_id = $2`,
    [account.spotify_user_id, tr.id, config.timezone],
  );
  const g = tr.artists?.[0] ? (await query('SELECT main_genre, country FROM artist_genres WHERE name_key = lower($1)', [tr.artists[0]])).rows[0] : null;
  const r = rows[0] || {};
  return { first: r.first, total: r.total || tr.plays, hour: r.hour ?? null, dow: r.dow ?? null, genre: g?.main_genre || null, country: g?.country || null };
}

export async function songStory(account, reqLang) {
  const list = await candidates(account);
  if (!list.length) return { available: false };
  const lang = LANGS.includes(reqLang) ? reqLang : LANGS.includes(account.lang) ? account.lang : 'de';
  // Erster Song mit genug Material; höchstens 2 neue Abfragen pro Aufruf (der Rest beim nächsten Laden)
  let built = 0;
  let first = null;
  for (const tr of list) {
    const hit = await query(`SELECT data FROM song_story WHERE track_id = $1 AND lang = $2 AND checked_at > now() - interval '14 days'`, [tr.id, lang]);
    let story = hit.rows[0]?.data;
    if (story && story.v !== 4) story = null; // ältere Fassung (lange Texte, ohne Samples aus dem Artikel) neu bauen
    if (!story) {
      if (built >= 2) break;
      built++;
      story = await build(account, tr, lang);
      await query(
        `INSERT INTO song_story (track_id, lang, data, checked_at) VALUES ($1, $2, $3, now())
         ON CONFLICT (track_id, lang) DO UPDATE SET data = EXCLUDED.data, checked_at = now()`,
        [tr.id, lang, JSON.stringify(story)],
      );
    }
    first ||= { tr, story };
    if (story.ok) return { available: true, plays: tr.plays, minutes: Math.round(Number(tr.ms) / 60000), me: await personal(account, tr), ...story };
  }
  // Immer zeigen: notfalls der meistgehörte Song mit kurzer Story (Cover, Hörprobe, Steckbrief)
  const { tr, story } = first || { tr: list[0], story: null };
  return {
    available: true, plays: tr.plays, minutes: Math.round(Number(tr.ms) / 60000), me: await personal(account, tr),
    ...(story || { track: { id: tr.id, name: tr.name, artists: tr.artists, album: tr.album, image: tr.image, release: null }, credits: [], studio: null, recorded: null, samples: [], wiki: null }),
  };
}

/** Hörprobe eines gesampelten Songs (Deezer-ID aus der gespeicherten Story). */
export async function samplePreviewUrl(deezerId) {
  const d = await getJSON(`https://api.deezer.com/track/${Number(deezerId)}`, { priority: 'high' });
  return d?.preview || null;
}



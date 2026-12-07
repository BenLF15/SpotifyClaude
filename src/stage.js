// Now Playing Stage: Claude stimmt die Bühne auf den laufenden Song ein.
// Eingabe sind nur Titel, Interpret, Album und Länge – keine Nutzer- oder Kontodaten.
// Die Antwort ist kurzes JSON, das gestreamt an den Browser weitergereicht wird
// (Farben zuerst, damit die Bühne schon nach dem ersten Bruchteil umfärben kann).
// Ohne ANTHROPIC_API_KEY bleibt die Stage im Sofort-Modus (Farben aus Hash und Cover).
import Anthropic from '@anthropic-ai/sdk';

const MODEL = process.env.STAGE_MODEL || 'claude-opus-5-5';
// Server-seitige Ausweichmodelle gibt es nur für einige Modellfamilien
const FALLBACK_OK = /^claude-(opus-5|fable-5|sonnet-5-5)/.test(MODEL);

export const SCENES = {
  aurora: 'calm, floating', pulse: 'danceable, powerful', synthwave: '80s, electronic', rain: 'melancholic',
  nebula: 'ambient, dreamy', tunnel: 'driving, techno', bars: 'pop, hip-hop', warp: 'fast, euphoric',
  embers: 'warm, rock', ocean: 'wide, calm, night', kaleido: 'psychedelic', lasers: 'drop, festival, EDM',
  sphere: 'minimal electronic', lava: 'soul, slow', confetti: 'party, feel-good', tiles: 'house, beat-driven',
  vinyl: 'jazz, retro, soul', mountains: 'epic, indie, folk', snow: 'quiet, acoustic', fireflies: 'tender, romantic',
  spiral: 'big, cinematic', scope: 'electro, experimental',
};
const SECTION_IDS = ['intro', 'verse', 'prechorus', 'chorus', 'bridge', 'drop', 'solo', 'outro'];
const LANGS = { de: 'German', en: 'English', fr: 'French', es: 'Spanish', it: 'Italian', sv: 'Swedish', da: 'Danish' };

let client = null;
export const stageEnabled = () => Boolean(process.env.ANTHROPIC_API_KEY);
function anthropic() {
  if (!client) client = new Anthropic({ maxRetries: 1, timeout: 20_000 });
  return client;
}

// Kleiner Speicher für fertige Antworten (gleicher Song bei mehreren Nutzern)
const done = new Map();
// Höchstens 30 Analysen je Konto in 10 Minuten
const usage = new Map();
function allowed(accountId) {
  const now = Date.now();
  const list = (usage.get(accountId) || []).filter((t) => now - t < 600_000);
  if (list.length >= 30) { usage.set(accountId, list); return false; }
  list.push(now);
  usage.set(accountId, list);
  if (usage.size > 2000) usage.clear();
  return true;
}

const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);

function prompt({ title, artist, album, seconds, lang }) {
  const song = `"${title}" by ${artist || 'unknown'}${album ? ` (album: ${album})` : ''}, ${seconds}s long`;
  return `Song: ${song}
You set up a music visualizer for this song. Reply ONLY with one line of compact JSON, keys in exactly this order:
{"colors":["#hex very dark background","#hex main colour","#hex second colour","#hex light/accent"],"bpm":int,"energy":0-1,"sections":[[start_seconds,"label",energy0-1,"scene"]],"scene":"scene","mood":"1-2 words","line":"own short sentence, max 8 words"}
- colors fit the song's feeling and cover era; first one near-black.
- sections: 4-8 entries covering 0..${seconds}s, first starts at 0. label one of: ${SECTION_IDS.join('|')}. Estimate the song's real structure.
- scene ids (pick per section, louder parts get livelier scenes): ${Object.entries(SCENES).map(([k, v]) => `${k}=${v}`).join('; ')}.
- mood and line in ${LANGS[lang] || 'German'}. The line must be your own words, never song lyrics.`;
}

/**
 * Streamt die Analyse als Text an `res`. Antwortet 204, wenn kein Schlüssel konfiguriert ist,
 * 429 bei zu vielen Anfragen. Bricht ab, sobald der Browser die Verbindung schließt.
 */
export async function streamStage(account, body, req, res) {
  if (!stageEnabled()) return res.status(204).end();
  const title = clean(body?.title, 200);
  const artist = clean(body?.artist, 200);
  const album = clean(body?.album, 200);
  const seconds = Math.max(30, Math.min(3600, Math.round(Number(body?.duration_ms) / 1000) || 210));
  const lang = LANGS[body?.lang] ? body.lang : 'de';
  if (!title) return res.status(400).json({ error: 'title' });
  const key = `${title}|${artist}|${album}|${seconds}|${lang}`.toLowerCase();

  res.set({ 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store, no-transform', 'X-Accel-Buffering': 'no' });
  const send = (txt) => { res.write(txt); res.flush?.(); };

  const cached = done.get(key);
  if (cached) { send(cached); return res.end(); }
  if (!allowed(account.id)) return res.status(429).json({ error: 'rate' });

  const params = {
    model: MODEL,
    max_tokens: 2000,
    output_config: { effort: 'low' },
    messages: [{ role: 'user', content: prompt({ title, artist, album, seconds, lang }) }],
  };
  const stream = FALLBACK_OK
    ? anthropic().beta.messages.stream({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' })
    : anthropic().messages.stream(params);
  let closed = false;
  res.on('close', () => { if (!res.writableFinished) { closed = true; stream.abort(); } });

  let text = '';
  try {
    for await (const ev of stream) {
      if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') {
        text += ev.delta.text;
        send(ev.delta.text);
      }
    }
    const msg = await stream.finalMessage();
    if (msg.stop_reason === 'end_turn') {
      try {
        JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
        done.set(key, text);
        if (done.size > 1000) done.delete(done.keys().next().value);
      } catch { /* unvollständiges JSON nicht merken */ }
    }
  } catch (err) {
    if (!closed) {
      if (err instanceof Anthropic.RateLimitError) console.warn('[stage] Claude ausgelastet');
      else if (err instanceof Anthropic.AuthenticationError) console.warn('[stage] ANTHROPIC_API_KEY ungültig');
      else if (err instanceof Anthropic.APIError) console.warn('[stage]', err.status, err.message);
      else console.warn('[stage]', err.message);
    }
  }
  if (!closed) res.end();
}

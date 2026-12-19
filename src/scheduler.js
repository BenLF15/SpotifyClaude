// Interner Zeitplan: ersetzt einen separaten Cron Job.
// - Für jeden Nutzer alle 30 Min. (SYNC_INTERVAL_MINUTES): Recently Played speichern,
//   1× täglich Top-Snapshot, Cover/Genres nachladen (runCron).
// - Der Zeitpunkt des letzten Laufs steht in der DB → nach Neustart/Aufwachen wird sofort nachgeholt.
// - Optionales Keep-Alive, damit ein Render-Free-Service nicht einschläft.
import { config } from './config.js';
import { query } from './db.js';
import { enrichMetadata, runCron } from './sync.js';
import { classifyPendingArtists, fillArtistCountries } from './genres.js';
import { pushJob } from './push.js';

const running = new Map();
const enriching = new Set();
let enrichQueue = Promise.resolve();

/**
 * Cover/Genres nachladen läuft im Hintergrund (bei ENRICH_LIMIT 2000 bis zu ~10 Min.),
 * damit Sync-Button und Zeitplan nicht darauf warten. Alle Nutzer teilen sich eine
 * Warteschlange, damit das Spotify-Rate-Limit der App geschont wird.
 */
export const isEnriching = (userId) => enriching.has(userId);

export function triggerEnrich(userId) {
  if (enriching.has(userId)) return;
  enriching.add(userId);
  enrichQueue = enrichQueue
    .then(() => enrichMetadata(userId))
    .then((r) => {
      if (r?.tracks || r?.artists || r?.covers) console.log(`[enrich] ${userId}: ${r.covers || 0} Cover, ${r.tracks} Songs, ${r.artists} Künstler`);
      return r;
    })
    .catch((err) => { console.warn('[enrich]', userId, err.message); return null; })
    .then((r) => {
      enriching.delete(userId);
      // volles Limit ausgeschöpft → es gibt wohl noch mehr: direkt den nächsten Durchgang starten
      if (r && (r.tracks >= config.enrichLimit || r.covers >= 100) && !r.note) setTimeout(() => triggerEnrich(userId), 2000);
    });
}

/** Startet einen Sync-Lauf für einen Nutzer; läuft schon einer, wird dessen Ergebnis zurückgegeben. */
export function triggerSync(userId, opts = {}) {
  if (!running.has(userId)) {
    running.set(
      userId,
      runCron(userId, { ...opts, enrich: false })
        .then(
          (summary) => { triggerEnrich(userId); return { ...summary, enrich: 'background' }; },
          (err) => { triggerEnrich(userId); throw err; }, // Cover trotzdem weiter laden
        )
        .finally(() => running.delete(userId)),
    );
  }
  return running.get(userId);
}

/** Nutzer, deren letzter Sync älter als das Intervall ist (oder die noch nie synchronisiert wurden). */
async function dueUsers() {
  const { rows } = await query(
    `SELECT u.id FROM users u
       LEFT JOIN LATERAL (
         SELECT max(started_at) AS last FROM sync_log WHERE user_id = u.id AND job = 'recently_played'
       ) s ON true
      WHERE u.auth_error IS NULL
        AND (s.last IS NULL OR s.last < now() - make_interval(secs => $1::int * 60 - 30))
      ORDER BY s.last NULLS FIRST`,
    [config.syncIntervalMinutes],
  );
  return rows.map((r) => r.id);
}

/** Synchronisiert alle fälligen Nutzer nacheinander (schont das Spotify-Rate-Limit). */
export async function syncAllDue() {
  const results = {};
  for (const userId of await dueUsers()) {
    try {
      results[userId] = await triggerSync(userId);
    } catch (err) {
      results[userId] = { error: err.message };
      console.error(`[scheduler] Sync für ${userId} fehlgeschlagen:`, err.message);
    }
  }
  return results;
}

let ticking = false;
async function tick() {
  if (ticking) return;
  ticking = true;
  try {
    const results = await syncAllDue();
    const n = Object.keys(results).length;
    if (n) console.log(`[scheduler] ${new Date().toISOString()} ${n} Nutzer synchronisiert`);
  } catch (err) {
    console.error('[scheduler] Fehler:', err.message);
  }
  try {
    // Datensparsamkeit: Login-Protokoll (Zeit + Browser) nur 90 Tage aufbewahren
    await query("DELETE FROM login_events WHERE at < now() - interval '90 days'");
  } catch (err) {
    console.error('[logins] Fehler:', err.message);
  }
  try {
    await pushJob(); // Benachrichtigungen (Serie in Gefahr, Tagesangebot, Rückblick)
  } catch (err) {
    console.error('[push] Fehler:', err.message);
  }
  try {
    // Eigene Genre-Einordnung: pro Lauf bis zu 120 neue Künstler (MusicBrainz: 1 Anfrage/s)
    const g = await classifyPendingArtists({ limit: 120 });
    if (g.checked) console.log(`[genres] ${g.checked} Künstler geprüft, ${g.classified} eingeordnet`);
    // Musik-Weltkarte: Herkunftsländer nachtragen, wenn noch Luft ist
    if (g.checked < 60) {
      const c = await fillArtistCountries({ limit: 120 - g.checked });
      if (c.checked) console.log(`[weltkarte] ${c.checked} Künstler geprüft, ${c.found} mit Land`);
    }
  } catch (err) {
    console.error('[genres] Fehler:', err.message);
  } finally {
    ticking = false;
  }
}

export function startScheduler() {
  if (!config.internalScheduler) {
    console.log('[scheduler] deaktiviert (INTERNAL_SCHEDULER=false)');
    return;
  }
  console.log(`[scheduler] aktiv – Sync alle ${config.syncIntervalMinutes} Minuten`);
  setTimeout(tick, 5_000); // direkt nach dem Start nachholen
  // Nur alle SYNC_INTERVAL_MINUTES an die Datenbank: dazwischen darf sie (z. B. Neon) schlafen,
  // sonst läuft sie rund um die Uhr und das Rechenzeit-Kontingent ist schnell aufgebraucht.
  setInterval(tick, config.syncIntervalMinutes * 60_000).unref?.();

  if (config.keepAliveUrl) {
    // Render-Free-Services schlafen nach ~15 Min. ohne Anfragen ein. Ein Ping über die
    // öffentliche URL hält den Service (und damit den Zeitplan) wach.
    console.log(`[keep-alive] Ping alle 10 Minuten an ${config.keepAliveUrl}`);
    setInterval(() => {
      fetch(config.keepAliveUrl, { signal: AbortSignal.timeout(15_000) }).catch((err) =>
        console.warn('[keep-alive] Ping fehlgeschlagen:', err.message),
      );
    }, 10 * 60_000);
  }
}

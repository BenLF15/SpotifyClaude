// Push-Benachrichtigungen (Web Push mit VAPID).
// Schlüssel: VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY aus der Umgebung, sonst einmalig erzeugt und in app_meta gespeichert.
// Arten: Serie in Gefahr (20 Uhr), neues Tagesangebot im Plattenladen (10 Uhr), Freundschaftsanfragen (sofort),
// Rückblick ist da (Dezember, einmal pro Jahr). Jede Nachricht wird über push_log höchstens einmal gesendet.
import webpush from 'web-push';
import { query } from './db.js';
import { config } from './config.js';

export const PUSH_TYPES = ['streak', 'shop', 'friends', 'wrapped'];
const DEFAULT_PREFS = { streak: true, shop: false, friends: true, wrapped: true };

let keys = null;
async function vapid() {
  if (keys) return keys;
  let pub = process.env.VAPID_PUBLIC_KEY; let priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) {
    const { rows } = await query("SELECT value FROM app_meta WHERE key = 'vapid_keys'");
    if (rows[0]) ({ pub, priv } = JSON.parse(rows[0].value));
    else {
      const k = webpush.generateVAPIDKeys(); pub = k.publicKey; priv = k.privateKey;
      await query("INSERT INTO app_meta (key, value) VALUES ('vapid_keys', $1) ON CONFLICT (key) DO NOTHING", [JSON.stringify({ pub, priv })]);
      const again = await query("SELECT value FROM app_meta WHERE key = 'vapid_keys'"); // falls parallel erzeugt
      ({ pub, priv } = JSON.parse(again.rows[0].value));
    }
  }
  const base = (process.env.RENDER_EXTERNAL_URL || '').replace(/\/$/, '');
  const subject = process.env.VAPID_SUBJECT || (base.startsWith('https://') ? base : 'mailto:push@soundwave.invalid');
  keys = { pub, priv, subject };
  return keys;
}

export async function publicKey() { return (await vapid()).pub; }

const MSG = {
  streak: { t: ['🔥 Deine Serie ist in Gefahr', '🔥 Your streak is at risk', '🔥 Ta série est en danger', '🔥 Tu racha está en peligro', '🔥 La tua serie è a rischio', '🔥 Din svit är i fara', '🔥 Din stime er i fare'],
    b: ['{n} Tage am Stück – hör heute noch einen Song, damit sie weiterläuft.', '{n} days in a row – play a song today to keep it going.', '{n} jours d’affilée – écoute un titre aujourd’hui pour la garder.', '{n} días seguidos: escucha una canción hoy para mantenerla.', '{n} giorni di fila – ascolta un brano oggi per mantenerla.', '{n} dagar i rad – lyssna på en låt i dag för att hålla den vid liv.', '{n} dage i træk – lyt til en sang i dag for at holde den i live.'] },
  shop: { t: ['💿 Neues Tagesangebot', '💿 New daily offers', '💿 Nouvelles offres du jour', '💿 Nuevas ofertas del día', '💿 Nuove offerte del giorno', '💿 Nya dagserbjudanden', '💿 Nye dagstilbud'],
    b: ['Im Plattenladen liegen neue Platten und CDs für dich bereit.', 'New records and CDs are waiting for you in the record store.', 'De nouveaux vinyles et CD t’attendent chez le disquaire.', 'Nuevos vinilos y CD te esperan en la tienda de discos.', 'Nuovi vinili e CD ti aspettano nel negozio di dischi.', 'Nya skivor och cd-skivor väntar i skivbutiken.', 'Nye plader og cd’er venter på dig i pladebutikken.'] },
  friends: { t: ['👋 Neue Freundschaftsanfrage', '👋 New friend request', '👋 Nouvelle demande d’ami', '👋 Nueva solicitud de amistad', '👋 Nuova richiesta di amicizia', '👋 Ny vänförfrågan', '👋 Ny venneanmodning'],
    b: ['{u} möchte mit dir befreundet sein.', '{u} wants to be your friend.', '{u} veut être ton ami·e.', '{u} quiere ser tu amigo/a.', '{u} vuole essere tuo amico/a.', '{u} vill bli din vän.', '{u} vil gerne være din ven.'] },
  wrapped: { t: ['🎁 Dein Rückblick {y} ist da', '🎁 Your {y} Wrapped is here', '🎁 Ton bilan {y} est là', '🎁 Tu resumen {y} ya está aquí', '🎁 Il tuo riepilogo {y} è qui', '🎁 Din återblick {y} är här', '🎁 Dit tilbageblik {y} er her'],
    b: ['Deine Top-Künstler, Songs und Momente des Jahres warten.', 'Your top artists, songs and moments of the year are waiting.', 'Tes artistes, titres et moments de l’année t’attendent.', 'Tus artistas, canciones y momentos del año te esperan.', 'I tuoi artisti, brani e momenti dell’anno ti aspettano.', 'Årets toppartister, låtar och ögonblick väntar.', 'Årets topkunstnere, sange og øjeblikke venter.'] },
  test: { t: ['🔔 Benachrichtigungen sind an', '🔔 Notifications are on', '🔔 Notifications activées', '🔔 Notificaciones activadas', '🔔 Notifiche attive', '🔔 Aviseringar är på', '🔔 Notifikationer er slået til'],
    b: ['So sehen Hinweise von SoundWave aus.', 'This is what SoundWave alerts look like.', 'Voici à quoi ressemblent les alertes SoundWave.', 'Así se ven los avisos de SoundWave.', 'Ecco come appaiono gli avvisi di SoundWave.', 'Så här ser aviseringar från SoundWave ut.', 'Sådan ser beskeder fra SoundWave ud.'] },
};
const LANGS = ['de', 'en', 'fr', 'es', 'it', 'sv', 'da'];
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => (v[k] ?? ''));
function message(type, lang, vars = {}) {
  const i = Math.max(0, LANGS.indexOf(lang || 'de'));
  return { title: fill(MSG[type].t[i], vars), body: fill(MSG[type].b[i], vars) };
}

export async function prefs(accountId) {
  const { rows } = await query('SELECT push_prefs FROM accounts WHERE id = $1', [accountId]);
  return { ...DEFAULT_PREFS, ...(rows[0]?.push_prefs || {}) };
}
export async function savePrefs(accountId, body = {}) {
  const cur = await prefs(accountId);
  for (const k of PUSH_TYPES) if (typeof body[k] === 'boolean') cur[k] = body[k];
  await query('UPDATE accounts SET push_prefs = $2 WHERE id = $1', [accountId, JSON.stringify(cur)]);
  return cur;
}

export async function subscribe(accountId, sub) {
  const endpoint = String(sub?.endpoint || '');
  const p256dh = String(sub?.keys?.p256dh || ''); const auth = String(sub?.keys?.auth || '');
  if (!/^https:\/\//.test(endpoint) || endpoint.length > 1000 || !p256dh || !auth || p256dh.length > 200 || auth.length > 100) {
    const err = new Error('Ungültiges Abo.'); err.status = 400; throw err;
  }
  await query(
    `INSERT INTO push_subscriptions (account_id, endpoint, p256dh, auth) VALUES ($1, $2, $3, $4)
     ON CONFLICT (endpoint) DO UPDATE SET account_id = EXCLUDED.account_id, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth`,
    [accountId, endpoint, p256dh, auth],
  );
  const { rows } = await query('SELECT count(*)::int AS n FROM push_subscriptions WHERE account_id = $1', [accountId]);
  if (rows[0].n > 10) { // ältere Geräte aufräumen
    await query(`DELETE FROM push_subscriptions WHERE id IN (SELECT id FROM push_subscriptions WHERE account_id = $1 ORDER BY created_at DESC OFFSET 10)`, [accountId]);
  }
}
export async function unsubscribe(accountId, endpoint) {
  await query('DELETE FROM push_subscriptions WHERE account_id = $1 AND endpoint = $2', [accountId, String(endpoint || '')]);
}

/** Schickt eine Nachricht an alle Geräte eines Kontos. `key` verhindert doppelte Sendungen. */
export async function notify(accountId, type, { key = null, vars = {}, url = '/' } = {}) {
  if (type !== 'test' && !(await prefs(accountId))[type]) return 0;
  const { rows: subs } = await query(
    'SELECT s.id, s.endpoint, s.p256dh, s.auth, a.lang FROM push_subscriptions s JOIN accounts a ON a.id = s.account_id WHERE s.account_id = $1',
    [accountId],
  );
  if (!subs.length) return 0;
  if (key) {
    const ins = await query('INSERT INTO push_log (account_id, key) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING 1', [accountId, key]);
    if (!ins.rowCount) return 0;
  }
  const k = await vapid();
  const payload = JSON.stringify({ ...message(type, subs[0].lang, vars), url, tag: type });
  let sent = 0;
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload,
        { vapidDetails: { subject: k.subject, publicKey: k.pub, privateKey: k.priv }, TTL: 6 * 3600, urgency: 'normal', timeout: 10000 });
      sent++;
    } catch (err) {
      if (err.statusCode === 404 || err.statusCode === 410) await query('DELETE FROM push_subscriptions WHERE id = $1', [s.id]);
      else console.warn('[push] Senden fehlgeschlagen:', err.statusCode || err.message);
    }
  }));
  return sent;
}

// ---------------------------------------------------------------- Zeitgesteuerte Hinweise
function localNow() {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: config.timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false })
    .formatToParts(new Date()).map((p) => [p.type, p.value]));
  return { day: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) % 24, month: Number(parts.month), year: Number(parts.year) };
}

async function streakAtRisk(userId, today) {
  const { rows } = await query(
    `SELECT DISTINCT (played_at AT TIME ZONE $1)::date::text AS d FROM plays
      WHERE user_id = $2 AND played_at > now() - interval '400 days' ORDER BY d DESC`,
    [config.timezone, userId],
  );
  const days = rows.map((r) => r.d);
  if (!days.length || days[0] === today) return 0; // heute schon gehört (oder nie)
  let n = 0; let cur = Date.parse(`${today}T12:00:00Z`) - 864e5;
  for (const d of days) {
    if (d !== new Date(cur).toISOString().slice(0, 10)) break;
    n++; cur -= 864e5;
  }
  return n;
}

let running = false;
export async function pushJob() {
  if (running) return;
  running = true;
  try {
    const { day, hour, month, year } = localNow();
    const { rows } = await query(
      `SELECT DISTINCT a.id, a.spotify_user_id FROM accounts a JOIN push_subscriptions s ON s.account_id = a.id WHERE a.spotify_user_id IS NOT NULL`,
    );
    for (const a of rows) {
      try {
        const p = await prefs(a.id);
        if (p.streak && hour >= 20 && hour < 23) {
          const n = await streakAtRisk(a.spotify_user_id, day);
          if (n >= 3) await notify(a.id, 'streak', { key: `streak:${day}`, vars: { n }, url: '/' });
        }
        if (p.shop && hour >= 10 && hour < 20) await notify(a.id, 'shop', { key: `shop:${day}`, url: '/#records' });
        if (p.wrapped && month === 12 && hour >= 17 && hour < 22) await notify(a.id, 'wrapped', { key: `wrapped:${year}`, vars: { y: year }, url: '/#wrapped' });
      } catch (err) { console.warn('[push] Konto', a.id, err.message); }
    }
    await query("DELETE FROM push_log WHERE sent_at < now() - interval '400 days'");
  } finally { running = false; }
}

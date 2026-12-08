// Android-Widget („Läuft gerade“ mit ⏮ ⏯ ⏭): Die Begleit-App meldet sich mit einem eigenen Geräte-Schlüssel an,
// nicht mit dem Session-Cookie. Der Schlüssel entsteht in den Einstellungen der Web-App („Widget koppeln“),
// wird nur einmal im Klartext gezeigt bzw. per Deep Link an die App übergeben und hier nur als SHA-256-Hash gespeichert.
// Er darf ausschließlich die Widget-Endpunkte nutzen (aktueller Song, nächster Song, Steuern).
import crypto from 'node:crypto';
import { query } from './db.js';
import { UserError } from './users.js';

const MAX_DEVICES = 5;
// Download der Widget-App (APK); baut GitHub Actions bei jeder Änderung unter android/ als Release „widget-latest“
export const APK_URL = process.env.WIDGET_APK_URL || 'https://github.com/BenLF15/SpotifyClaude/releases/download/widget-latest/spotlfy-widget.apk';
const hash = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');

export async function pair(accountId, label) {
  const token = `slw_${crypto.randomBytes(32).toString('base64url')}`;
  const name = String(label || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 60) || null;
  await query('INSERT INTO widget_tokens (account_id, token_hash, label) VALUES ($1, $2, $3)', [accountId, hash(token), name]);
  // Höchstens 5 Geräte: die ältesten fallen heraus
  await query(
    `DELETE FROM widget_tokens WHERE account_id = $1 AND id NOT IN (
       SELECT id FROM widget_tokens WHERE account_id = $1 ORDER BY created_at DESC LIMIT ${MAX_DEVICES})`,
    [accountId],
  );
  return token;
}

export async function devices(accountId) {
  const { rows } = await query(
    'SELECT id, label, created_at, last_used_at FROM widget_tokens WHERE account_id = $1 ORDER BY created_at DESC',
    [accountId],
  );
  return rows;
}

export async function unpair(accountId, id) {
  const { rowCount } = await query('DELETE FROM widget_tokens WHERE account_id = $1 AND id = $2', [accountId, id]);
  if (!rowCount) throw new UserError('Nicht gefunden.', 404, 'notFound');
}

// Bearer-Schlüssel → Konto-ID (oder null)
const touched = new Map();
export async function accountForToken(token) {
  if (!/^slw_[A-Za-z0-9_-]{40,60}$/.test(String(token || ''))) return null;
  const h = hash(token);
  const { rows } = await query('SELECT id, account_id FROM widget_tokens WHERE token_hash = $1', [h]);
  if (!rows[0]) return null;
  // „Zuletzt benutzt“ höchstens alle 10 Minuten schreiben
  const now = Date.now();
  if (!touched.get(h) || now - touched.get(h) > 600_000) {
    touched.set(h, now);
    if (touched.size > 5000) touched.clear();
    query('UPDATE widget_tokens SET last_used_at = now() WHERE id = $1', [rows[0].id]).catch(() => {});
  }
  return rows[0].account_id;
}

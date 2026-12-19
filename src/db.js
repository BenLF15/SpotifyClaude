import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { config, requireEnv } from './config.js';

// bigint/count als Number statt String zurückgeben
pg.types.setTypeParser(20, (v) => Number.parseInt(v, 10));
pg.types.setTypeParser(1700, (v) => Number.parseFloat(v));
// date ohne Zeitzonen-Verschiebung als 'YYYY-MM-DD'
pg.types.setTypeParser(1082, (v) => v);

requireEnv('DATABASE_URL');

function sslOption(url) {
  if (process.env.PGSSL === 'false') return false;
  if (process.env.PGSSL === 'true') return { rejectUnauthorized: false };
  // Interne Render-Hosts (z. B. "dpg-xxxx-a") und localhost brauchen kein TLS.
  // Externe Anbieter (Neon, Supabase, Render External URL, …) verlangen TLS.
  try {
    const host = new URL(url).hostname;
    const local = !host.includes('.') || host === 'localhost' || /^(127\.|10\.|192\.168\.|::1)/.test(host);
    return local ? false : { rejectUnauthorized: false };
  } catch {
    return false;
  }
}

// sslmode/channel_binding aus der URL entfernen – TLS steuert sslOption() (sonst überschreibt
// der Connection-String die Einstellung, und je nach Version wird strenger geprüft).
function cleanUrl(url) {
  try {
    const u = new URL(url);
    for (const p of ['sslmode', 'channel_binding', 'sslrootcert']) u.searchParams.delete(p);
    return u.toString();
  } catch {
    return url;
  }
}

export const pool = new pg.Pool({
  connectionString: cleanUrl(config.databaseUrl),
  ssl: sslOption(config.databaseUrl),
  max: Number.parseInt(process.env.PG_POOL_MAX || '5', 10),
  idleTimeoutMillis: 20_000, // Neon & Co. schließen ruhende Verbindungen – nicht lange offen halten
  connectionTimeoutMillis: 15_000,
  keepAlive: true,
});

pool.on('error', (err) => console.error('[db] idle client error', err.message));

// Abgebrochene/kalte Verbindung (z. B. Datenbank war im Ruhezustand) → einmal kurz neu versuchen
const TRANSIENT = /terminat|ECONNRESET|ETIMEDOUT|ECONNREFUSED|EPIPE|timeout|Connection|57P01|57P03|08006|08003|08001/i;
export async function query(text, params) {
  for (let i = 0; ; i++) {
    try {
      return await pool.query(text, params);
    } catch (err) {
      if (i >= 2 || !TRANSIENT.test(`${err.code || ''} ${err.message || ''}`)) throw err;
      await new Promise((r) => setTimeout(r, 400 * (i + 1)));
    }
  }
}

let migrated;
export function migrate() {
  if (!migrated) {
    const file = path.join(path.dirname(fileURLToPath(import.meta.url)), 'schema.sql');
    migrated = pool.query(fs.readFileSync(file, 'utf8')).catch((err) => {
      migrated = undefined;
      throw err;
    });
  }
  return migrated;
}

export async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

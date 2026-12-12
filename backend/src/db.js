const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
const { Pool, types } = require('pg');

// Return DATE columns as 'YYYY-MM-DD' strings (avoid timezone shifts) and NUMERIC as numbers
types.setTypeParser(1082, (v) => v);
types.setTypeParser(1700, (v) => (v === null ? null : parseFloat(v)));
types.setTypeParser(20, (v) => parseInt(v, 10));

/*
 * Parse DATABASE_URL into explicit pg Pool options so unencoded '#', '?', '@', ':'
 * in passwords, accidental 'DATABASE_URL=' prefixes, or '?sslmode=require' never
 * throw ERR_INVALID_URL or override ssl: { rejectUnauthorized: false }.
 */
function parseDbConfig(raw) {
  if (!raw) return {};
  const s = String(raw)
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .replace(/^DATABASE_URL\s*=\s*/i, '')
    .trim();

  if (/^postgres(?:ql)?:\/\//i.test(s)) {
    const rest = s.replace(/^postgres(?:ql)?:\/\//i, '');
    const atIdx = rest.lastIndexOf('@');
    if (atIdx !== -1) {
      const userinfo = rest.slice(0, atIdx);
      const hostAndDb = rest.slice(atIdx + 1).split('?')[0].split('#')[0];
      const colonIdx = userinfo.indexOf(':');
      const user = colonIdx === -1 ? userinfo : userinfo.slice(0, colonIdx);
      let password = colonIdx === -1 ? undefined : userinfo.slice(colonIdx + 1);
      if (password && /%[0-9A-Fa-f]{2}/.test(password)) {
        try { password = decodeURIComponent(password); } catch (_) { /* keep raw */ }
      }
      const slashIdx = hostAndDb.indexOf('/');
      const hostPort = slashIdx === -1 ? hostAndDb : hostAndDb.slice(0, slashIdx);
      const database = (slashIdx === -1 ? 'postgres' : hostAndDb.slice(slashIdx + 1)) || 'postgres';
      const hpColon = hostPort.lastIndexOf(':');
      const host = hpColon === -1 ? hostPort : hostPort.slice(0, hpColon);
      const port = hpColon === -1 ? 5432 : parseInt(hostPort.slice(hpColon + 1), 10) || 5432;
      const isLocal = /^(localhost|127\.0\.0\.1)$/i.test(host);
      return { host, port, database, user, password, ssl: isLocal ? false : { rejectUnauthorized: false } };
    }
  }

  if (/\bhost\s*=/i.test(s)) {
    const kv = {};
    for (const m of s.matchAll(/(\w+)\s*=\s*([^\s]+)/g)) {
      kv[m[1].toLowerCase()] = m[2];
    }
    const host = kv.host;
    const isLocal = /^(localhost|127\.0\.0\.1)$/i.test(host || '');
    return {
      host,
      port: parseInt(kv.port, 10) || 5432,
      database: kv.database || kv.dbname || 'postgres',
      user: kv.user,
      password: kv.password,
      ssl: isLocal ? false : { rejectUnauthorized: false },
    };
  }

  return { connectionString: s, ssl: { rejectUnauthorized: false } };
}

if (process.env.JWT_SECRET) {
  process.env.JWT_SECRET = process.env.JWT_SECRET.trim();
}

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set (see .env.example)');
}

const pool = new Pool({
  ...parseDbConfig(process.env.DATABASE_URL),
  max: Number(process.env.PG_POOL_MAX || 10),
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 15000,
});

pool.on('error', (err) => console.error('pg pool error', err.message));

const query = (text, params) => pool.query(text, params);

// Run fn(client) inside BEGIN/COMMIT; ROLLBACK on any error.
async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) { /* ignore */ }
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { pool, query, tx, parseDbConfig };

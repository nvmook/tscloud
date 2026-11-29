import { createClient } from '@libsql/client/web';
import bcrypt from 'bcryptjs';
export const CH = 512 * 1024; // размер куска аудио в БД
const c = createClient({ url: process.env.TURSO_DATABASE_URL, authToken: process.env.TURSO_AUTH_TOKEN });
let ready;
export function db() {
  ready ||= (async () => {
    await c.batch([
      `CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, username TEXT UNIQUE COLLATE NOCASE, hash TEXT, role TEXT DEFAULT 'user')`,
      `CREATE TABLE IF NOT EXISTS images(id INTEGER PRIMARY KEY, mime TEXT, data BLOB)`,
      `CREATE TABLE IF NOT EXISTS artists(id INTEGER PRIMARY KEY, name TEXT, image_id INTEGER)`,
      `CREATE TABLE IF NOT EXISTS albums(id INTEGER PRIMARY KEY, title TEXT, artist_id INTEGER, genre TEXT, release_date TEXT, label TEXT, cover_id INTEGER)`,
      `CREATE TABLE IF NOT EXISTS tracks(id INTEGER PRIMARY KEY, title TEXT, album_id INTEGER, artist_id INTEGER, duration INTEGER, size INTEGER, mime TEXT, blocked INTEGER DEFAULT 0)`,
      `CREATE TABLE IF NOT EXISTS chunks(track_id INTEGER, idx INTEGER, data BLOB, PRIMARY KEY(track_id, idx))`,
    ], 'write');
    const { ADMIN_USER: u, ADMIN_PASS: p } = process.env;
    if (u && p) {
      const r = await c.execute({ sql: 'SELECT id FROM users WHERE username=?', args: [u] });
      if (!r.rows.length) await c.execute({ sql: 'INSERT INTO users(username,hash,role) VALUES(?,?,?)', args: [u, await bcrypt.hash(p, 10), 'admin'] });
    }
  })();
  return ready.then(() => c);
}
export const all = async (sql, args = []) => {
  const rs = await (await db()).execute({ sql, args });
  return rs.rows.map(r => Object.fromEntries(rs.columns.map(k => [k, r[k]])));
};

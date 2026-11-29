import { db } from '@/lib/db';
import { getUser } from '@/lib/auth';
export const dynamic = 'force-dynamic';
export async function POST(req, { params }) {
  const u = await getUser();
  if (u?.role !== 'admin') return Response.json({ error: 'Только для админа' }, { status: 403 });
  const c = await db(), op = params.op;
  const run = (sql, args) => c.execute({ sql, args });
  const ok = r => Response.json({ id: Number(r?.lastInsertRowid || 0) });
  try {
    if (op === 'image') return ok(await run('INSERT INTO images(mime,data) VALUES(?,?)', ['image/jpeg', await req.arrayBuffer()]));
    if (op === 'chunk') {
      const q = new URL(req.url).searchParams;
      return ok(await run('INSERT OR REPLACE INTO chunks(track_id,idx,data) VALUES(?,?,?)', [+q.get('track'), +q.get('i'), await req.arrayBuffer()]));
    }
    const b = await req.json();
    if (op === 'artist') return ok(await run('INSERT INTO artists(name,image_id) VALUES(?,?)', [b.name, b.image_id]));
    if (op === 'album') return ok(await run('INSERT INTO albums(title,artist_id,genre,release_date,label,cover_id) VALUES(?,?,?,?,?,?)', [b.title, b.artist_id, b.genre, b.release_date, b.label, b.cover_id]));
    if (op === 'track') return ok(await run('INSERT INTO tracks(title,album_id,artist_id,duration,size,mime) VALUES(?,?,?,?,?,?)', [b.title, b.album_id, b.artist_id, b.duration, b.size, b.mime || 'audio/mpeg']));
    if (op === 'block') return ok(await run('UPDATE tracks SET blocked=? WHERE id=?', [b.blocked ? 1 : 0, b.id]));
    if (op === 'delete') { await run('DELETE FROM chunks WHERE track_id=?', [b.id]); return ok(await run('DELETE FROM tracks WHERE id=?', [b.id])); }
    if (op === 'rename') return ok(await run('UPDATE tracks SET title=? WHERE id=?', [String(b.title).trim().slice(0, 200), b.id]));
    if (op === 'delalbum') {
      const a = (await run('SELECT cover_id FROM albums WHERE id=?', [b.id])).rows[0];
      const st = [
        { sql: 'DELETE FROM chunks WHERE track_id IN (SELECT id FROM tracks WHERE album_id=?)', args: [b.id] },
        { sql: 'DELETE FROM tracks WHERE album_id=?', args: [b.id] },
        { sql: 'DELETE FROM albums WHERE id=?', args: [b.id] },
      ];
      if (a?.cover_id) st.push({ sql: 'DELETE FROM images WHERE id=?', args: [a.cover_id] });
      await c.batch(st, 'write');
      return ok();
    }
    return Response.json({ error: 'unknown op' }, { status: 400 });
  } catch (e) { return Response.json({ error: String(e.message || e) }, { status: 500 }); }
}

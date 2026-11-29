import { db, dropAlbum } from '@/lib/db';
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
    if (op === 'album') return ok(await run('INSERT INTO albums(title,artist_id,genre,release_date,label,cover_id,created_at) VALUES(?,?,?,?,?,?,?)', [b.title, b.artist_id, b.genre, b.release_date, b.label, b.cover_id, Date.now()]));
    if (op === 'track') return ok(await run('INSERT INTO tracks(title,album_id,artist_id,duration,size,mime) VALUES(?,?,?,?,?,?)', [b.title, b.album_id, b.artist_id, b.duration, b.size, b.mime || 'audio/mpeg']));
    if (op === 'block') return ok(await run('UPDATE tracks SET blocked=? WHERE id=?', [b.blocked ? 1 : 0, b.id]));
    if (op === 'delete') {
      const t = (await run('SELECT album_id FROM tracks WHERE id=?', [b.id])).rows[0];
      await run('DELETE FROM chunks WHERE track_id=?', [b.id]);
      await run('DELETE FROM tracks WHERE id=?', [b.id]);
      // удалили последний трек - релиз удаляется целиком
      if (t && !(await run('SELECT 1 FROM tracks WHERE album_id=?', [t.album_id])).rows.length) await dropAlbum(t.album_id);
      return ok();
    }
    if (op === 'rename') return ok(await run('UPDATE tracks SET title=? WHERE id=?', [String(b.title).trim().slice(0, 200), b.id]));
    if (op === 'delalbum') { await dropAlbum(b.id); return ok(); }
    return Response.json({ error: 'unknown op' }, { status: 400 });
  } catch (e) { return Response.json({ error: String(e.message || e) }, { status: 500 }); }
}

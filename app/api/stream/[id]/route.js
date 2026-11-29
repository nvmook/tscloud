import { db, CH } from '@/lib/db';
export const dynamic = 'force-dynamic';
// Vercel ограничивает ответ ~4.5MB, поэтому всегда отдаём кусок (206) до 2MB
export async function GET(req, { params }) {
  const c = await db(), id = +params.id;
  const t = (await c.execute({ sql: 'SELECT size,mime,blocked FROM tracks WHERE id=?', args: [id] })).rows[0];
  if (!t) return new Response('Not found', { status: 404 });
  if (t.blocked) return Response.json({ error: 'blocked' }, { status: 403 });
  const size = t.size, m = /bytes=(\d*)-(\d*)/.exec(req.headers.get('range') || '');
  const s = m && m[1] ? +m[1] : 0;
  const e = Math.min(m && m[2] ? +m[2] : size - 1, s + 4 * CH - 1, size - 1);
  const a = Math.floor(s / CH);
  const rs = await c.execute({ sql: 'SELECT data FROM chunks WHERE track_id=? AND idx BETWEEN ? AND ? ORDER BY idx', args: [id, a, Math.floor(e / CH)] });
  const buf = Buffer.concat(rs.rows.map(r => Buffer.from(r.data)));
  const body = buf.subarray(s - a * CH, s - a * CH + (e - s + 1));
  return new Response(body, { status: 206, headers: {
    'Content-Type': t.mime, 'Content-Range': `bytes ${s}-${e}/${size}`, 'Accept-Ranges': 'bytes',
    'Content-Length': String(body.length), 'Cache-Control': 'private, no-store' } });
}

import { all } from '@/lib/db';
export const dynamic = 'force-dynamic';
export async function GET(_, { params }) {
  const [r] = await all('SELECT mime,data FROM images WHERE id=?', [+params.id]);
  if (!r) return new Response('404', { status: 404 });
  return new Response(r.data, { headers: { 'Content-Type': r.mime, 'Cache-Control': 'public, max-age=31536000, immutable' } });
}

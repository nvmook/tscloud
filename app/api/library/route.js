import { all, cleanupEmpty } from '@/lib/db';
import { getUser } from '@/lib/auth';
export const dynamic = 'force-dynamic';
export async function GET() {
  await cleanupEmpty();
  const [artists, albums, tracks, me] = await Promise.all([
    all('SELECT id,name,image_id FROM artists ORDER BY name'),
    all('SELECT id,title,artist_id,genre,release_date,label,cover_id FROM albums ORDER BY id DESC'),
    all('SELECT id,title,album_id,artist_id,duration,blocked FROM tracks ORDER BY id'),
    getUser(),
  ]);
  return Response.json({ artists, albums, tracks, me: me && { name: me.name, role: me.role } });
}

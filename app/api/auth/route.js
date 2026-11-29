import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { db, all } from '@/lib/db';
import { setSession } from '@/lib/auth';
export const dynamic = 'force-dynamic';
export async function POST(req) {
  const { action, username, password } = await req.json();
  if (action === 'logout') { cookies().delete('tsc'); return Response.json({ ok: 1 }); }
  const c = await db();
  if (!username || !password) return Response.json({ error: 'Введи ник и пароль' }, { status: 400 });
  if (action === 'register') {
    if (!/^[\w.-]{3,20}$/.test(username) || password.length < 6) return Response.json({ error: 'Ник 3-20 символов, пароль от 6' }, { status: 400 });
    try {
      const r = await c.execute({ sql: 'INSERT INTO users(username,hash) VALUES(?,?)', args: [username, await bcrypt.hash(password, 10)] });
      await setSession({ id: Number(r.lastInsertRowid), username, role: 'user' });
      return Response.json({ ok: 1 });
    } catch { return Response.json({ error: 'Ник занят' }, { status: 400 }); }
  }
  const [u] = await all('SELECT * FROM users WHERE username=?', [username]);
  if (!u || !(await bcrypt.compare(password, u.hash))) return Response.json({ error: 'Неверный ник или пароль' }, { status: 401 });
  await setSession(u);
  return Response.json({ ok: 1 });
}

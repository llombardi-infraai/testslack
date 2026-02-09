import { NextResponse } from 'next/server';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { getStore, newId } from '@/lib/store';

export async function POST(req: Request) {
  const body = z.object({ email: z.string().email(), password: z.string().min(1) }).parse(await req.json());

  const store = getStore();
  const userId = store.usersByEmail.get(body.email);
  if (!userId) return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
  const user = store.users.get(userId);
  if (!user) return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });

  const ok = await bcrypt.compare(body.password, user.passwordHash);
  if (!ok) return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });

  const session = newId();
  store.sessions.set(session, user.id);

  const res = NextResponse.json({ user: { id: user.id, email: user.email, displayName: user.displayName, createdAt: user.createdAt } });
  res.cookies.set('sr_session', session, {
    httpOnly: true,
    sameSite: 'lax',
    secure: true,
    path: '/',
  });
  return res;
}

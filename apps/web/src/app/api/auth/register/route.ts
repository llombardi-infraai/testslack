import { NextResponse } from 'next/server';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { getStore, newId, type User } from '@/lib/store';

export async function POST(req: Request) {
  const body = z
    .object({
      email: z.string().email(),
      password: z.string().min(8),
      displayName: z.string().min(1).max(48),
    })
    .parse(await req.json());

  const store = getStore();
  if (store.usersByEmail.has(body.email)) {
    return NextResponse.json({ error: 'Email already registered' }, { status: 409 });
  }

  const now = new Date().toISOString();
  const user: User = {
    id: newId(),
    email: body.email,
    displayName: body.displayName,
    passwordHash: await bcrypt.hash(body.password, 10),
    createdAt: now,
  };

  store.users.set(user.id, user);
  store.usersByEmail.set(user.email, user.id);

  const session = newId();
  store.sessions.set(session, user.id);

  const res = NextResponse.json({
    user: { id: user.id, email: user.email, displayName: user.displayName, createdAt: user.createdAt },
  });
  res.cookies.set('sr_session', session, {
    httpOnly: true,
    sameSite: 'lax',
    secure: true,
    path: '/',
  });
  return res;
}

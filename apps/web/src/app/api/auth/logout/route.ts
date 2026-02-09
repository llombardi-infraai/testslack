import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getStore } from '@/lib/store';

export async function POST() {
  const jar = await cookies();
  const token = jar.get('sr_session')?.value;
  if (token) {
    const store = getStore();
    store.sessions.delete(token);
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set('sr_session', '', { path: '/', httpOnly: true, expires: new Date(0) });
  return res;
}

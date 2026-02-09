import { cookies } from 'next/headers';
import { getStore } from './store';

export async function getSessionUserId(): Promise<string | null> {
  const jar = await cookies();
  const token = jar.get('sr_session')?.value;
  if (!token) return null;
  const store = getStore();
  return store.sessions.get(token) ?? null;
}

export async function requireUserId(): Promise<string> {
  const uid = await getSessionUserId();
  if (!uid) throw new Error('UNAUTHORIZED');
  return uid;
}

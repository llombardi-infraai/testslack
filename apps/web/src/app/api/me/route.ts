import { NextResponse } from 'next/server';
import { requireUserId } from '@/lib/serverAuth';
import { getStore } from '@/lib/store';

export async function GET() {
  try {
    const uid = await requireUserId();
    const store = getStore();
    const user = store.users.get(uid);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    return NextResponse.json({ id: user.id, email: user.email, displayName: user.displayName, createdAt: user.createdAt });
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
}

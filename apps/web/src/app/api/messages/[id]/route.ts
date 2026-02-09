import { NextResponse } from 'next/server';
import { requireUserId } from '@/lib/serverAuth';
import { getStore, type Message } from '@/lib/store';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireUserId();
    const { id } = await params;
    const store = getStore();
    const m = store.messages.get(id);
    if (!m || m.deletedAt) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(enrichMessage(m));
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
}

function enrichMessage(m: Message) {
  const store = getStore();
  const user = store.users.get(m.userId);
  const reactions = Array.from(store.reactions.values()).filter((r) => r.messageId === m.id);
  const repliesCount = Array.from(store.messages.values()).filter((x) => x.parentId === m.id && !x.deletedAt).length;

  return {
    ...m,
    user: user ? { id: user.id, displayName: user.displayName } : { id: m.userId, displayName: 'Unknown' },
    reactions,
    _count: { replies: repliesCount },
  };
}

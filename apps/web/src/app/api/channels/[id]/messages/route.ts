import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUserId } from '@/lib/serverAuth';
import { getStore, newId, type Message } from '@/lib/store';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireUserId();
    const { id } = await params;
    const url = new URL(req.url);
    const parentId = url.searchParams.get('parentId');
    const limit = Math.min(Number(url.searchParams.get('limit') ?? '50'), 100);

    const store = getStore();
    const items = Array.from(store.messages.values())
      .filter((m) => m.channelId === id)
      .filter((m) => (parentId ? m.parentId === parentId : m.parentId === null))
      .filter((m) => !m.deletedAt)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
      .slice(0, limit)
      .map((m) => enrichMessage(m));

    return NextResponse.json({ items, nextCursor: null });
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const uid = await requireUserId();
    const { id } = await params;
    const body = z.object({ body: z.string().min(1).max(8000), parentId: z.string().optional() }).parse(await req.json());

    const store = getStore();
    if (!store.channels.has(id)) return NextResponse.json({ error: 'Channel not found' }, { status: 404 });

    const now = new Date().toISOString();
    const msg: Message = {
      id: newId(),
      channelId: id,
      userId: uid,
      parentId: body.parentId ?? null,
      body: body.body,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    store.messages.set(msg.id, msg);

    return NextResponse.json(enrichMessage(msg));
  } catch (e: any) {
    if (String(e?.message).includes('UNAUTHORIZED')) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    return NextResponse.json({ error: 'Bad request' }, { status: 400 });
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

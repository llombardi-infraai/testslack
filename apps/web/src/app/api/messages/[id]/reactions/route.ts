import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUserId } from '@/lib/serverAuth';
import { getStore, newId, type Reaction } from '@/lib/store';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const uid = await requireUserId();
    const { id } = await params;
    const body = z.object({ emoji: z.string().min(1).max(32) }).parse(await req.json());

    const store = getStore();
    const msg = store.messages.get(id);
    if (!msg || msg.deletedAt) return NextResponse.json({ error: 'Message not found' }, { status: 404 });

    const exists = Array.from(store.reactions.values()).some((r) => r.messageId === id && r.userId === uid && r.emoji === body.emoji);
    if (!exists) {
      const reaction: Reaction = {
        id: newId(),
        messageId: id,
        userId: uid,
        emoji: body.emoji,
        createdAt: new Date().toISOString(),
      };
      store.reactions.set(reaction.id, reaction);
    }

    const reactions = Array.from(store.reactions.values()).filter((r) => r.messageId === id);
    return NextResponse.json({ ok: true, reactions });
  } catch (e: any) {
    if (String(e?.message).includes('UNAUTHORIZED')) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    return NextResponse.json({ error: 'Bad request' }, { status: 400 });
  }
}

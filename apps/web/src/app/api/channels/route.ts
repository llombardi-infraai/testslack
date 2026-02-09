import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUserId } from '@/lib/serverAuth';
import { getStore, newId, type Channel } from '@/lib/store';

export async function GET() {
  try {
    await requireUserId();
    const store = getStore();
    return NextResponse.json(Array.from(store.channels.values()));
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
}

export async function POST(req: Request) {
  try {
    await requireUserId();
    const body = z.object({ name: z.string().min(1).max(40), isPrivate: z.boolean().optional() }).parse(await req.json());
    const store = getStore();

    const exists = Array.from(store.channels.values()).some(
      (c) => c.name.toLowerCase() === body.name.toLowerCase() && c.isPrivate === Boolean(body.isPrivate)
    );
    if (exists) return NextResponse.json({ error: 'Channel already exists' }, { status: 409 });

    const now = new Date().toISOString();
    const channel: Channel = { id: newId(), name: body.name, isPrivate: body.isPrivate ?? false, createdAt: now };
    store.channels.set(channel.id, channel);

    return NextResponse.json(channel);
  } catch (e: any) {
    if (String(e?.message).includes('UNAUTHORIZED')) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    return NextResponse.json({ error: 'Bad request' }, { status: 400 });
  }
}

'use client';

import { useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
// realtime disabled on Vercel MVP

type Message = {
  id: string;
  channelId: string;
  userId: string;
  parentId: string | null;
  body: string;
  createdAt: string;
  updatedAt: string;
  user: { id: string; displayName: string };
  reactions: { id: string; messageId: string; userId: string; emoji: string }[];
  _count: { replies: number };
};

export default function ThreadPage() {
  const [channelId, setChannelId] = useState<string | null>(null);
  const [parentId, setParentId] = useState<string | null>(null);
  const [parent, setParent] = useState<Message | null>(null);
  const [replies, setReplies] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setChannelId(params.get('channelId'));
    setParentId(params.get('parentId'));
  }, []);

  const ready = useMemo(() => Boolean(channelId && parentId), [channelId, parentId]);

  useEffect(() => {
    if (!ready) return;
    let alive = true;

    (async () => {
      try {
        const p = await api<Message>(`/api/messages/${parentId}`);
        const repliesOut = await api<{ items: Message[] }>(
          `/api/channels/${channelId}/messages?limit=100&parentId=${encodeURIComponent(parentId!)}`
        );
        if (!alive) return;
        setParent(p);
        setReplies(repliesOut.items.reverse());
      } catch (e: any) {
        setError(e?.message ?? 'Failed to load thread');
      }
    })();

    const load = async () => {
      try {
        const repliesOut = await api<{ items: Message[] }>(
          `/api/channels/${channelId}/messages?limit=100&parentId=${encodeURIComponent(parentId!)}`
        );
        if (!alive) return;
        setReplies(repliesOut.items.reverse());
      } catch (e: any) {
        setError(e?.message ?? 'Failed to load thread');
      }
    };

    const t = setInterval(load, 2000);

    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [ready, channelId, parentId]);

  return (
    <main className="min-h-screen p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">Thread</h1>
        <button className="text-sm underline" onClick={() => window.close()}>
          Close
        </button>
      </div>

      {error ? <div className="text-sm text-red-600">{error}</div> : null}

      {parent ? (
        <div className="p-3 border rounded">
          <div className="text-sm text-neutral-600">
            {parent.user.displayName} · {new Date(parent.createdAt).toLocaleString()}
          </div>
          <div className="whitespace-pre-wrap">{parent.body}</div>
        </div>
      ) : (
        <div className="text-sm text-neutral-500">Loading parent…</div>
      )}

      <div className="space-y-3">
        {replies.map((m) => (
          <div key={m.id} className="p-3 border rounded">
            <div className="text-sm text-neutral-600">
              {m.user.displayName} · {new Date(m.createdAt).toLocaleString()}
            </div>
            <div className="whitespace-pre-wrap">{m.body}</div>
          </div>
        ))}
      </div>

      <form
        className="flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!channelId || !parentId) return;
          const body = text.trim();
          if (!body) return;
          setText('');
          await api(`/api/channels/${channelId}/messages`, {
            method: 'POST',
            body: JSON.stringify({ body, parentId }),
          });
        }}
      >
        <input
          className="flex-1 border rounded px-3 py-2"
          placeholder="Reply…"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button className="rounded bg-black text-white px-4">Send</button>
      </form>
    </main>
  );
}

'use client';

import { useEffect, useMemo, useState } from 'react';
import { api, getToken, setToken } from '@/lib/api';
import { getSocket, resetSocket } from '@/lib/socket';

type Channel = { id: string; name: string; isPrivate: boolean; createdAt: string };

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

export default function AppPage() {
  const [channels, setChannels] = useState<Channel[]>([]);
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const activeChannel = useMemo(
    () => channels.find((c) => c.id === activeChannelId) ?? null,
    [channels, activeChannelId]
  );

  useEffect(() => {
    (async () => {
      try {
        if (!getToken()) throw new Error('Not logged in. Go to /login');
        const chans = await api<Channel[]>('/channels');
        setChannels(chans);
        setActiveChannelId(chans[0]?.id ?? null);
      } catch (e: any) {
        setError(e?.message ?? 'Failed to load');
      }
    })();
  }, []);

  useEffect(() => {
    if (!activeChannelId) return;
    let alive = true;

    (async () => {
      try {
        const out = await api<{ items: Message[] }>(`/channels/${activeChannelId}/messages?limit=50`);
        if (!alive) return;
        setMessages(out.items.reverse());
      } catch (e: any) {
        setError(e?.message ?? 'Failed to load messages');
      }
    })();

    const s = getSocket();
    s.connect();
    s.emit('channel:join', activeChannelId);

    const onNew = (msg: Message) => {
      if (msg.channelId !== activeChannelId) return;
      if (msg.parentId) return; // main view only
      setMessages((prev) => [...prev, msg]);
    };
    const onReactions = (payload: { messageId: string; reactions: Message['reactions'] }) => {
      setMessages((prev) => prev.map((m) => (m.id === payload.messageId ? { ...m, reactions: payload.reactions } : m)));
    };

    s.on('message:new', onNew);
    s.on('message:reactions', onReactions);

    return () => {
      alive = false;
      s.off('message:new', onNew);
      s.off('message:reactions', onReactions);
      s.emit('channel:leave', activeChannelId);
    };
  }, [activeChannelId]);

  return (
    <main className="h-screen flex">
      <aside className="w-64 border-r p-3 space-y-3">
        <div className="flex items-center justify-between">
          <div className="font-semibold">Channels</div>
          <button
            className="text-sm underline"
            onClick={() => {
              setToken(null);
              resetSocket();
              location.href = '/';
            }}
          >
            Logout
          </button>
        </div>

        <ChannelCreator
          onCreated={(c) => {
            setChannels((prev) => [...prev, c]);
            setActiveChannelId(c.id);
          }}
        />

        <div className="space-y-1">
          {channels.map((c) => (
            <button
              key={c.id}
              className={`w-full text-left px-2 py-1 rounded ${c.id === activeChannelId ? 'bg-neutral-200' : 'hover:bg-neutral-100'}`}
              onClick={() => setActiveChannelId(c.id)}
            >
              # {c.name}
            </button>
          ))}
        </div>
      </aside>

      <section className="flex-1 flex flex-col">
        <header className="border-b p-3 font-semibold">{activeChannel ? `# ${activeChannel.name}` : 'No channel'}</header>

        <div className="flex-1 overflow-auto p-4 space-y-3">
          {error ? <div className="text-sm text-red-600">{error}</div> : null}
          {messages.map((m) => (
            <div key={m.id} className="space-y-1">
              <div className="text-sm">
                <span className="font-medium">{m.user.displayName}</span>{' '}
                <span className="text-neutral-500">{new Date(m.createdAt).toLocaleString()}</span>
              </div>
              <div className="whitespace-pre-wrap">{m.body}</div>
              <div className="flex items-center gap-2 text-sm">
                <button
                  className="px-2 py-1 rounded border hover:bg-neutral-50"
                  onClick={async () => {
                    const emoji = prompt('Emoji (e.g. 👍)')?.trim();
                    if (!emoji) return;
                    await api(`/messages/${m.id}/reactions`, { method: 'POST', body: JSON.stringify({ emoji }) });
                  }}
                >
                  + reaction
                </button>
                <ThreadButton channelId={m.channelId} parent={m} />
                {m.reactions.length ? (
                  <div className="flex gap-1">
                    {groupReactions(m.reactions).map((r) => (
                      <span key={r.emoji} className="px-2 py-1 rounded bg-neutral-100">
                        {r.emoji} {r.count}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          ))}
        </div>

        <form
          className="border-t p-3 flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!activeChannelId) return;
            const body = text.trim();
            if (!body) return;
            setText('');
            await api(`/channels/${activeChannelId}/messages`, {
              method: 'POST',
              body: JSON.stringify({ body }),
            });
          }}
        >
          <input
            className="flex-1 border rounded px-3 py-2"
            placeholder={activeChannelId ? 'Message…' : 'Pick a channel'}
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={!activeChannelId}
          />
          <button className="rounded bg-black text-white px-4" disabled={!activeChannelId}>
            Send
          </button>
        </form>
      </section>
    </main>
  );
}

function groupReactions(reactions: { emoji: string }[]) {
  const map = new Map<string, number>();
  for (const r of reactions) map.set(r.emoji, (map.get(r.emoji) ?? 0) + 1);
  return Array.from(map.entries()).map(([emoji, count]) => ({ emoji, count }));
}

function ChannelCreator({ onCreated }: { onCreated: (c: Channel) => void }) {
  const [name, setName] = useState('');
  return (
    <form
      className="flex gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        const n = name.trim();
        if (!n) return;
        setName('');
        const c = await api<Channel>(`/channels`, { method: 'POST', body: JSON.stringify({ name: n }) });
        onCreated(c);
      }}
    >
      <input
        className="flex-1 border rounded px-2 py-1 text-sm"
        placeholder="new channel"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <button className="text-sm px-2 py-1 rounded border">Create</button>
    </form>
  );
}

function ThreadButton({ channelId, parent }: { channelId: string; parent: Message }) {
  return (
    <button
      className="px-2 py-1 rounded border hover:bg-neutral-50"
      onClick={() => {
        const url = `/app/thread?channelId=${encodeURIComponent(channelId)}&parentId=${encodeURIComponent(parent.id)}`;
        window.open(url, '_blank', 'width=520,height=720');
      }}
    >
      Thread ({parent._count?.replies ?? 0})
    </button>
  );
}

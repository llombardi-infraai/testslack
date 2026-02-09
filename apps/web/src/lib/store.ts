export type User = { id: string; email: string; displayName: string; passwordHash: string; createdAt: string };
export type Channel = { id: string; name: string; isPrivate: boolean; createdAt: string };
export type Reaction = { id: string; messageId: string; userId: string; emoji: string; createdAt: string };
export type Message = {
  id: string;
  channelId: string;
  userId: string;
  parentId: string | null;
  body: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

// NOTE: This is an in-memory store so the Vercel deployment can run without an external DB.
// It is NOT durable and will reset on cold starts / redeploys.

type Store = {
  users: Map<string, User>;
  usersByEmail: Map<string, string>; // email -> userId
  sessions: Map<string, string>; // sessionToken -> userId
  channels: Map<string, Channel>;
  messages: Map<string, Message>;
  reactions: Map<string, Reaction>;
};

const g = globalThis as any;

function cuidLike() {
  return (
    'c' +
    Math.random().toString(36).slice(2) +
    Date.now().toString(36) +
    Math.random().toString(36).slice(2)
  );
}

export function getStore(): Store {
  if (!g.__slackReplicaStore) {
    const store: Store = {
      users: new Map(),
      usersByEmail: new Map(),
      sessions: new Map(),
      channels: new Map(),
      messages: new Map(),
      reactions: new Map(),
    };

    // seed default channel
    const now = new Date().toISOString();
    const general: Channel = { id: cuidLike(), name: 'general', isPrivate: false, createdAt: now };
    store.channels.set(general.id, general);

    g.__slackReplicaStore = store;
    g.__slackReplicaId = cuidLike;
  }
  return g.__slackReplicaStore as Store;
}

export function newId() {
  const fn = (globalThis as any).__slackReplicaId as (() => string) | undefined;
  return fn ? fn() : cuidLike();
}

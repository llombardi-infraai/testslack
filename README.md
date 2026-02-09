# Slack Replica (MVP)

A minimal Slack-like app you can run locally:

- Workspaces: single workspace
- Channels: create + list
- Realtime messages (Socket.IO)
- Threads (opens in a small popup)
- Reactions (basic)

## Requirements

- Node.js 20+ (this repo was built on Node 22)

## Quick start

```bash
cd slack-replica

# 1) install deps
npm install

# 2) API env
cp apps/api/.env.example apps/api/.env

# 3) Web env
cp apps/web/.env.local.example apps/web/.env.local

# 4) DB migrate (SQLite)
cd apps/api
npx prisma migrate dev
cd ../..

# 5) run
npm run dev
```

Open:
- Web: http://localhost:3000
- API health: http://localhost:8787/healthz

## Remote / LAN access

By default, the web dev server binds to `0.0.0.0:3000`.

If you want to access from another device on your LAN:

1) Find the server IP, e.g. `192.168.1.50`
2) Set these:

`apps/web/.env.local`
```bash
NEXT_PUBLIC_API_URL=http://192.168.1.50:8787
NEXT_PUBLIC_WS_URL=http://192.168.1.50:8787
```

`apps/api/.env`
```bash
CORS_ORIGIN=http://192.168.1.50:3000
```

Then restart `npm run dev`.

## Notes

- This is an MVP, not a full Slack clone.
- Auth is email/password + JWT stored in localStorage.

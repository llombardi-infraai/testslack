import dotenv from 'dotenv';
import Fastify from 'fastify';

dotenv.config({ override: true });
import cors from '@fastify/cors';
import sensible from '@fastify/sensible';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { Server as SocketIOServer } from 'socket.io';

import { prisma } from './prisma.js';
import { authPlugin } from './auth.js';

const app = Fastify({ logger: true });

const PORT = Number(process.env.PORT ?? 8787);
const HOST = process.env.HOST ?? '0.0.0.0';
const CORS_ORIGIN = process.env.CORS_ORIGIN ?? 'http://localhost:3000';

await app.register(cors, {
  origin: (origin, cb) => {
    // allow non-browser tools (no origin) + configured origin
    if (!origin) return cb(null, true);
    if (origin === CORS_ORIGIN) return cb(null, true);
    return cb(new Error('Not allowed by CORS'), false);
  },
  credentials: true,
});
await app.register(sensible);
await app.register(authPlugin);

app.get('/healthz', async () => ({ ok: true }));

// --- Auth ---
app.post('/auth/register', async (req, reply) => {
  const body = z
    .object({
      email: z.string().email(),
      password: z.string().min(8),
      displayName: z.string().min(1).max(48),
    })
    .parse(req.body);

  const existing = await prisma.user.findUnique({ where: { email: body.email } });
  if (existing) return reply.conflict('Email already registered');

  const passwordHash = await bcrypt.hash(body.password, 10);
  const user = await prisma.user.create({
    data: { email: body.email, displayName: body.displayName, passwordHash },
    select: { id: true, email: true, displayName: true, createdAt: true },
  });

  // seed a default channel + membership
  const general = await prisma.channel.upsert({
    where: { name_isPrivate: { name: 'general', isPrivate: false } },
    update: {},
    create: { name: 'general', isPrivate: false },
  });
  await prisma.channelMember.upsert({
    where: { userId_channelId: { userId: user.id, channelId: general.id } },
    update: {},
    create: { userId: user.id, channelId: general.id, role: 'member' },
  });

  const token = app.jwt.sign({ sub: user.id, email: user.email });
  return reply.send({ token, user });
});

app.post('/auth/login', async (req, reply) => {
  const body = z.object({ email: z.string().email(), password: z.string().min(1) }).parse(req.body);

  const user = await prisma.user.findUnique({ where: { email: body.email } });
  if (!user) return reply.unauthorized('Invalid email or password');

  const ok = await bcrypt.compare(body.password, user.passwordHash);
  if (!ok) return reply.unauthorized('Invalid email or password');

  const token = app.jwt.sign({ sub: user.id, email: user.email });
  return reply.send({
    token,
    user: { id: user.id, email: user.email, displayName: user.displayName, createdAt: user.createdAt },
  });
});

// --- Channels ---
app.get('/me', { preHandler: (req) => app.auth(req) }, async (req) => {
  return prisma.user.findUnique({
    where: { id: req.user.sub },
    select: { id: true, email: true, displayName: true, createdAt: true },
  });
});

app.get('/channels', { preHandler: (req) => app.auth(req) }, async (req) => {
  const memberships = await prisma.channelMember.findMany({
    where: { userId: req.user.sub },
    include: { channel: true },
    orderBy: { createdAt: 'asc' },
  });
  return memberships.map((m) => m.channel);
});

app.post('/channels', { preHandler: (req) => app.auth(req) }, async (req, reply) => {
  const body = z.object({ name: z.string().min(1).max(40), isPrivate: z.boolean().optional() }).parse(req.body);
  const isPrivate = body.isPrivate ?? false;

  const channel = await prisma.channel.create({ data: { name: body.name, isPrivate } }).catch((e) => {
    if (String(e?.code) === 'P2002') return null;
    throw e;
  });
  if (!channel) return reply.conflict('Channel already exists');

  await prisma.channelMember.create({ data: { userId: req.user.sub, channelId: channel.id, role: 'member' } });
  return channel;
});

app.post('/channels/:id/join', { preHandler: (req) => app.auth(req) }, async (req) => {
  const params = z.object({ id: z.string() }).parse(req.params);
  const channel = await prisma.channel.findUnique({ where: { id: params.id } });
  if (!channel) throw app.httpErrors.notFound('Channel not found');

  const member = await prisma.channelMember.upsert({
    where: { userId_channelId: { userId: req.user.sub, channelId: channel.id } },
    update: {},
    create: { userId: req.user.sub, channelId: channel.id, role: 'member' },
  });
  return member;
});

// --- Messages ---
app.get('/channels/:id/messages', { preHandler: (req) => app.auth(req) }, async (req) => {
  const params = z.object({ id: z.string() }).parse(req.params);
  const query = z
    .object({
      cursor: z.string().optional(),
      limit: z.coerce.number().min(1).max(100).optional(),
      parentId: z.string().optional(),
    })
    .parse(req.query);

  const limit = query.limit ?? 50;
  const where = { channelId: params.id, parentId: query.parentId ?? null, deletedAt: null as Date | null };

  const items = await prisma.message.findMany({
    where,
    take: limit,
    ...(query.cursor
      ? {
          skip: 1,
          cursor: { id: query.cursor },
        }
      : {}),
    orderBy: { createdAt: 'desc' },
    include: {
      user: { select: { id: true, displayName: true } },
      reactions: true,
      _count: { select: { replies: true } },
    },
  });

  return { items, nextCursor: items.length === limit ? items[items.length - 1]?.id : null };
});

app.post('/channels/:id/messages', { preHandler: (req) => app.auth(req) }, async (req) => {
  const params = z.object({ id: z.string() }).parse(req.params);
  const body = z.object({ body: z.string().min(1).max(8000), parentId: z.string().optional() }).parse(req.body);

  // check membership
  const member = await prisma.channelMember.findUnique({
    where: { userId_channelId: { userId: req.user.sub, channelId: params.id } },
  });
  if (!member) throw app.httpErrors.forbidden('Not a member of this channel');

  const msg = await prisma.message.create({
    data: {
      channelId: params.id,
      userId: req.user.sub,
      body: body.body,
      parentId: body.parentId,
    },
    include: { user: { select: { id: true, displayName: true } }, reactions: true, _count: { select: { replies: true } } },
  });

  // emit to channel room
  io.to(`channel:${params.id}`).emit('message:new', msg);
  if (msg.parentId) io.to(`thread:${msg.parentId}`).emit('thread:reply', msg);

  return msg;
});

app.get('/messages/:id', { preHandler: (req) => app.auth(req) }, async (req) => {
  const params = z.object({ id: z.string() }).parse(req.params);
  const message = await prisma.message.findUnique({
    where: { id: params.id },
    include: { user: { select: { id: true, displayName: true } }, reactions: true, _count: { select: { replies: true } } },
  });
  if (!message) throw app.httpErrors.notFound('Message not found');

  const member = await prisma.channelMember.findUnique({
    where: { userId_channelId: { userId: req.user.sub, channelId: message.channelId } },
  });
  if (!member) throw app.httpErrors.forbidden('Not a member of this channel');

  return message;
});

app.post('/messages/:id/reactions', { preHandler: (req) => app.auth(req) }, async (req) => {
  const params = z.object({ id: z.string() }).parse(req.params);
  const body = z.object({ emoji: z.string().min(1).max(32) }).parse(req.body);

  const message = await prisma.message.findUnique({ where: { id: params.id } });
  if (!message) throw app.httpErrors.notFound('Message not found');

  // check membership in that channel
  const member = await prisma.channelMember.findUnique({
    where: { userId_channelId: { userId: req.user.sub, channelId: message.channelId } },
  });
  if (!member) throw app.httpErrors.forbidden('Not a member of this channel');

  const reaction = await prisma.reaction
    .create({ data: { messageId: message.id, userId: req.user.sub, emoji: body.emoji } })
    .catch(() => null);

  const reactions = await prisma.reaction.findMany({ where: { messageId: message.id } });
  io.to(`channel:${message.channelId}`).emit('message:reactions', { messageId: message.id, reactions });
  if (message.parentId) io.to(`thread:${message.parentId}`).emit('message:reactions', { messageId: message.id, reactions });

  return { ok: true, created: Boolean(reaction), reactions };
});

// --- Socket.IO ---
await app.listen({ port: PORT, host: HOST });

const io = new SocketIOServer(app.server, {
  cors: {
    origin: CORS_ORIGIN,
    credentials: true,
  },
});

io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('missing token'));
    const decoded = app.jwt.verify(token) as { sub: string; email: string };
    socket.data.user = decoded;
    return next();
  } catch {
    return next(new Error('invalid token'));
  }
});

io.on('connection', (socket) => {
  const user = socket.data.user as { sub: string; email: string };
  app.log.info({ userId: user.sub }, 'socket connected');

  socket.on('channel:join', (channelId: string) => {
    socket.join(`channel:${channelId}`);
  });
  socket.on('channel:leave', (channelId: string) => {
    socket.leave(`channel:${channelId}`);
  });

  socket.on('thread:join', (parentId: string) => {
    socket.join(`thread:${parentId}`);
  });
  socket.on('thread:leave', (parentId: string) => {
    socket.leave(`thread:${parentId}`);
  });
});

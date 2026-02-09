import type { FastifyInstance, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import jwt from '@fastify/jwt';

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: { sub: string; email: string };
    user: { sub: string; email: string };
  }
}

export const authPlugin = fp(async (app: FastifyInstance) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET missing');

  await app.register(jwt, { secret });

  app.decorate('auth', async (req: FastifyRequest) => {
    await req.jwtVerify();
  });
});

declare module 'fastify' {
  interface FastifyInstance {
    auth: (req: FastifyRequest) => Promise<void>;
  }
}

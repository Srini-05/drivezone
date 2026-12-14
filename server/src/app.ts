import { Server, matchMaker } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import express, { type ErrorRequestHandler } from 'express';
import { z, ZodError } from 'zod';
import { Database, AVATARS } from './database.ts';
import { createCityRoom, type ActiveSession } from './CityRoom.ts';
import { initializePhysics } from './movement.ts';
import { RateLimit } from './rateLimit.ts';
import type { Config } from './config.ts';

const credentials = z.strictObject({
  username: z.string().trim().regex(/^[a-zA-Z0-9_]{3,24}$/, 'Use 3-24 letters, numbers or underscores.'),
  password: z.string().min(12, 'Use a password of at least 12 characters.').max(128),
});
const registration = credentials.extend({ avatar: z.enum(AVATARS).default('lime') });

export async function createGameServer(config: Config) {
  const database = new Database(config.DATABASE_URL);
  try { await database.ready(); await initializePhysics(); }
  catch (error) { await database.close(); throw error; }
  const active = new Map<string, ActiveSession>();
  const requests = new RateLimit(180, 60000);
  const logins = new RateLimit(20, 60000);
  const transport = new WebSocketTransport({
    maxPayload: 2048,
    pingInterval: 2000,
    pingMaxRetries: 2,
    beforeUpgrade: (_request, context) => {
      const origin = context.headers.get('origin');
      if (origin && !config.origins.includes(origin)) return new Response('Origin not allowed', { status: 403 });
    },
  });
  const server = new Server({
    transport, greet: false, gracefullyShutdown: false,
    express: (app) => {
      app.disable('x-powered-by');
      app.set('trust proxy', config.TRUST_PROXY === 'true' ? 1 : false);
      app.use((req, res, next) => {
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Vary', 'Origin');
        const origin = req.headers.origin;
        if (origin && !config.origins.includes(origin)) { res.status(403).json({ error: 'Origin not allowed.' }); return; }
        res.setHeader('Access-Control-Allow-Origin', origin ?? config.origins[0]!);
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        if (!requests.take(req.ip ?? 'unknown')) { res.status(429).json({ error: 'Too many requests. Wait one minute.' }); return; }
        next();
      });
      app.use(express.json({ limit: '2kb' }));
      app.get('/health', async (_req, res) => { await database.ready(); res.json({ status: 'ready' }); });
      app.use('/api/auth', (req, res, next) => {
        if (!logins.take(req.ip ?? 'unknown')) { res.status(429).json({ error: 'Too many sign-in attempts. Wait one minute.' }); return; }
        next();
      });
      app.post('/api/auth/register', async (req, res) => {
        const input = registration.parse(req.body);
        const account = await database.register(input.username, input.password, input.avatar);
        res.status(201).json({ profile: account, token: await database.session(account.id) });
      });
      app.post('/api/auth/login', async (req, res) => {
        const input = credentials.parse(req.body);
        const account = await database.login(input.username, input.password);
        if (!account) { res.status(401).json({ error: 'Incorrect username or password.' }); return; }
        res.json({ profile: account, token: await database.session(account.id) });
      });
      app.use('/api', async (req, res, next) => {
        const token = req.headers.authorization?.replace(/^Bearer /, '');
        const account = await database.authenticate(token);
        if (!account) { res.status(401).json({ error: 'Session expired. Sign in again.' }); return; }
        res.locals.profile = account;
        res.locals.token = token;
        next();
      });
      app.get('/api/me', (_req, res) => { res.json({ profile: res.locals.profile }); });
      app.post('/api/logout', async (_req, res) => {
        await database.logout(res.locals.token);
        active.get(res.locals.profile.id)?.client.leave(4000);
        res.status(204).end();
      });
      app.get('/api/rooms', async (_req, res) => {
        const rooms = await matchMaker.query({ name: 'city', private: false });
        res.json({
          rooms: rooms.slice(0, 100).map((room) => ({
            roomId: room.roomId, clients: room.clients, maxClients: room.maxClients, locked: room.locked,
          })),
          online: [...active.values()].length,
        });
      });
      const errors: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
        if (error instanceof ZodError) { res.status(400).json({ error: error.issues[0]?.message ?? 'Invalid request.' }); return; }
        if (error && typeof error === 'object' && 'code' in error && error.code === '23505') {
          res.status(409).json({ error: 'Username is already registered.' }); return;
        }
        if (error && typeof error === 'object' && 'status' in error && (error.status === 400 || error.status === 413)) {
          res.status(error.status).json({ error: 'Invalid or oversized request body.' }); return;
        }
        console.error('DriveZone API request failed:', error instanceof Error ? error.message : 'Unknown error');
        res.status(503).json({ error: 'The server is unavailable. Please retry.' });
      };
      app.use(errors);
    },
  });
  server.define('city', createCityRoom(database, config, active));
  return {
    server, database, active,
    async close() { await server.gracefullyShutdown(false); await database.close(); },
  };
}

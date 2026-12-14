import test from 'node:test';
import assert from 'node:assert/strict';
import { Client, type Room } from '@colyseus/sdk';
import { setTimeout as delay } from 'node:timers/promises';
import type { CityState } from '../src/state.ts';
import { fixture } from './fixture.ts';
import { z } from 'zod';

async function until(check: () => boolean, description: string, timeout = 6000) {
  const deadline = Date.now() + timeout;
  while (!check()) {
    if (Date.now() > deadline) throw new Error(`Timed out: ${description}`);
    await delay(30);
  }
}

test('real PostgreSQL accounts and independent WebSocket clients share authoritative rooms', { timeout: 45000 }, async (t) => {
  const game = await fixture();
  const rooms: Room<unknown, CityState>[] = [];
  t.after(async () => {
    for (const room of rooms) await room.leave();
    await game.close();
  });
  async function request(path: string, body?: object, token?: string, origin?: string) {
    return fetch(`${game.endpoint}/api${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(origin ? { Origin: origin } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  }
  async function register(username: string) {
    const response = await request('/auth/register', { username, password: 'Test-only-password-927!', avatar: 'blue' });
    assert.equal(response.status, 201);
    return await response.json() as { token: string; profile: { id: string; wallet: number; xp: number } };
  }
  const alice = await register('AliceTest'), bob = await register('BobTest'), charlie = await register('CharlieTest'), dana = await register('DanaTest');
  assert.notEqual(alice.profile.id, bob.profile.id);
  assert.equal(alice.profile.wallet, 3500);
  assert.equal((await request('/auth/register', { username: 'AliceTest', password: 'Test-only-password-927!' })).status, 409);
  assert.equal((await request('/auth/login', { username: 'AliceTest', password: 'Wrong-password-927!' })).status, 401);
  assert.equal((await request('/auth/register', { username: 'CheatTest', password: 'Test-only-password-927!', wallet: 99999 })).status, 400);
  assert.equal((await request('/me', undefined, alice.token, 'https://untrusted.invalid')).status, 403);
  const db = await game.database.pool.query('SELECT password_hash FROM dz_accounts WHERE id=$1', [alice.profile.id]);
  assert.notEqual(db.rows[0].password_hash, 'Test-only-password-927!');
  const login = await request('/auth/login', { username: 'alicetest', password: 'Test-only-password-927!' });
  assert.equal(login.status, 200);

  await assert.rejects(new Client(game.endpoint).joinOrCreate('city', { token: '0'.repeat(64) }), /Session expired/);
  const a = await new Client(game.endpoint).joinOrCreate<CityState>('city', { token: alice.token }); rooms.push(a);
  a.onMessage('notice', () => {}); a.onMessage('settings', () => {});
  const b = await new Client(game.endpoint).joinById<CityState>(a.roomId, { token: bob.token }); rooms.push(b);
  b.onMessage('notice', () => {}); b.onMessage('settings', () => {});
  const problems: string[] = []; a.onMessage('problem', (message: string) => problems.push(message));
  await until(() => a.state?.players.size === 2 && b.state?.players.size === 2 && b.state.poses.has(a.sessionId), 'both clients see both players');
  await assert.rejects(new Client(game.endpoint).joinById(a.roomId, { token: alice.token }), /already/);
  const initial = a.state.poses.get(a.sessionId)!;
  assert.ok(Number.isFinite(initial.yaw));
  assert.ok(Number.isInteger(initial.seq));
  const start = { x: initial.x, z: initial.z };
  a.send('move', { seq: 1, x: 1000, z: 0, run: true });
  await until(() => problems.length > 0, 'invalid movement is reported');
  assert.ok(Math.abs(a.state.poses.get(a.sessionId)!.x - start.x) < 0.01);
  let seq = 1;
  const move = setInterval(() => a.send('move', { seq: ++seq, x: 0, z: -1, run: true }), 50);
  try {
    await until(() => b.state.poses.get(a.sessionId)!.z < start.z - 3, 'second client receives movement');
    assert.equal(b.state.poses.get(a.sessionId)!.animation, 'run');
    await until(() => !b.state.poses.has(a.sessionId), 'far player pose is removed by interest management', 6000);
    assert.equal(b.state.players.size, 2, 'roster remains visible without distant transforms');
  } finally { clearInterval(move); }
  a.send('move', { seq: ++seq, x: 0, z: 0, run: false });
  const moved = a.state.poses.get(a.sessionId)!;
  assert.ok(Math.hypot(moved.x - start.x, moved.z - start.z) < 30);
  const account = z.object({ profile: z.object({ wallet: z.number(), xp: z.number() }) }).parse(
    await (await request('/me', undefined, alice.token)).json(),
  );
  assert.equal(account.profile.wallet, 3500); assert.equal(account.profile.xp, 0);
  const sessionId = a.sessionId;
  let reconnected = false;
  a.onReconnect(() => { reconnected = true; });
  a.reconnection.minUptime = 0;
  a.connection.close();
  await until(() => reconnected, 'automatic reconnection');
  assert.equal(a.sessionId, sessionId);
  await until(() => b.state.players.get(sessionId)?.connected === true, 'peer sees recovery');

  const c = await new Client(game.endpoint).joinById<CityState>(a.roomId, { token: charlie.token }); rooms.push(c);
  c.onMessage('notice', () => {}); c.onMessage('settings', () => {});
  await assert.rejects(new Client(game.endpoint).joinById(a.roomId, { token: dana.token }), /locked|full|maxClients/i);
  await c.leave();
  await until(() => b.state.players.size === 2, 'leave removes player');
  const listing = z.object({ rooms: z.array(z.object({ roomId: z.string() })) }).parse(
    await (await request('/rooms', undefined, bob.token)).json(),
  );
  assert.equal(listing.rooms[0]?.roomId, a.roomId);
  const logout = await request('/logout', {}, bob.token);
  assert.equal(logout.status, 204);
  assert.equal((await request('/me', undefined, bob.token)).status, 401);
  await until(() => !a.state.players.has(b.sessionId), 'logout disconnects online account');
});

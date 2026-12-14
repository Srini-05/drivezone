import { Room, ServerError, type Client, type AuthContext } from '@colyseus/core';
import { StateView } from '@colyseus/schema';
import { z } from 'zod';
import type { Config } from './config.ts';
import type { Database, Profile } from './database.ts';
import { CityState, Player, Pose } from './state.ts';
import { WalkingWorld, STOP_INPUT, movementInput, type MovementInput } from './movement.ts';
import { RateLimit } from './rateLimit.ts';
import { createLivingWorld, type SharedLivingWorld } from './livingWorld.ts';

type CityClient = Client<{ auth: Profile }>;
interface HeldInput { input: MovementInput; received: number }
export interface ActiveSession { roomId: string; sessionId: string; client: CityClient }
const joinOptions = z.strictObject({ token: z.string().regex(/^[a-f0-9]{64}$/) });

export function createCityRoom(database: Database, config: Config, active: Map<string, ActiveSession>) {
  const joinLimit = new RateLimit(30, 60000);
  return class CityRoom extends Room<{ state: CityState; client: CityClient }> {
    state = new CityState();
    physics!: WalkingWorld;
    private heldInputs = new Map<string, HeldInput>();
    private slots = new Map<string, number>();
    private shuttingDown = false;
    private living!: SharedLivingWorld;

    static async onAuth(_token: string, options: unknown, context: AuthContext) {
      const origin = context.headers.get('origin');
      if (origin && !config.origins.includes(origin)) throw new ServerError(403, 'Browser origin is not allowed.');
      if (!joinLimit.take(context.ip ?? 'unknown')) throw new ServerError(429, 'Too many room requests. Wait one minute.');
      const parsed = joinOptions.safeParse(options);
      if (!parsed.success) throw new ServerError(400, 'A valid account session is required.');
      const account = await database.authenticate(parsed.data.token);
      if (!account) throw new ServerError(401, 'Session expired. Sign in again.');
      if (active.has(account.id)) throw new ServerError(409, 'This account is already in a city. Leave it first or wait for recovery to expire.');
      return account;
    }
    onCreate() {
      this.maxClients = config.ROOM_CAPACITY;
      this.maxMessagesPerSecond = 50;
      this.patchRate = 1000 / config.PATCH_HZ;
      this.physics = new WalkingWorld();
      this.living = createLivingWorld(this.state.npcs, this.state.traffic, this.state.events);
      this.onMessage('move', (client, message: unknown) => {
        const parsed = movementInput.safeParse(message);
        if (!parsed.success) { client.send('problem', 'Invalid movement input.'); return; }
        const previous = this.heldInputs.get(client.sessionId);
        if (previous && parsed.data.seq <= previous.input.seq) {
          client.send('problem', 'Movement sequence must increase.'); return;
        }
        this.heldInputs.set(client.sessionId, { input: parsed.data, received: performance.now() });
      });
      this.onMessage('*', (client) => { client.send('problem', 'Unsupported online action.'); });
      this.setFixedTimestep(({ dt }) => this.step(dt), config.SIMULATION_HZ);
    }
    onJoin(client: CityClient) {
      const account = client.auth;
      if (!account) throw new ServerError(401, 'Sign in to enter the city.');
      if (active.has(account.id)) throw new ServerError(409, 'This account is already online.');
      const player = new Player();
      player.id = account.id; player.username = account.username; player.avatar = account.avatar;
      let slot = 0;
      while ([...this.slots.values()].includes(slot)) slot++;
      const pose = new Pose();
      pose.x = -4.5 + (slot % 4) * 2.5;
      pose.z = 62 + Math.floor(slot / 4) * 2.5;
      this.physics.add(client.sessionId, pose.x, pose.z);
      this.slots.set(client.sessionId, slot);
      this.state.players.set(client.sessionId, player);
      this.state.poses.set(client.sessionId, pose);
      this.heldInputs.set(client.sessionId, { input: { ...STOP_INPUT }, received: 0 });
      active.set(account.id, { roomId: this.roomId, sessionId: client.sessionId, client });
      client.view = new StateView();
      this.updateViews();
      client.send('settings', { inputHz: 20, reconnectSeconds: config.RECONNECT_SECONDS, interestRadius: config.INTEREST_RADIUS });
      this.broadcast('notice', `${player.username} joined the city.`);
    }
    private step(dt: number) {
      this.living.step(dt);
      this.state.worldHour = this.living.time / 3600;
      this.state.populationDensity = this.state.worldHour >= 7 && this.state.worldHour < 10 || this.state.worldHour >= 17 && this.state.worldHour < 20 ? 1.35 :
        this.state.worldHour >= 22 || this.state.worldHour < 5 ? 0.55 : 1;
      this.state.weather = this.living.time % 9000 < 200 ? 'light-rain' : 'clear';
      for (const [id, pose] of this.state.poses) {
        const held = this.heldInputs.get(id);
        const input = held && performance.now() - held.received < 250 && this.state.players.get(id)?.connected
          ? held.input : STOP_INPUT;
        const result = this.physics.move(id, input, dt);
        pose.x = result.x; pose.z = result.z;
        if (result.moved) pose.yaw = Math.atan2(-input.x, -input.z);
        pose.animation = result.moved ? input.run ? 'run' : 'walk' : 'idle';
        pose.seq = held?.input.seq ?? 0;
      }
      this.physics.step(dt);
    }
    private updateViews() {
      for (const client of this.clients) {
        const origin = this.state.poses.get(client.sessionId);
        if (!origin || !client.view) continue;
        for (const [id, npc] of this.state.npcs) {
          const visible = Math.hypot(npc.x - origin.x, npc.z - origin.z) <= config.INTEREST_RADIUS;
          if (visible && !client.view.has(npc)) client.view.add(npc);
          else if (!visible && client.view.has(npc)) client.view.remove(npc);
        }
        for (const [id, car] of this.state.traffic) {
          const visible = Math.hypot(car.x - origin.x, car.z - origin.z) <= config.INTEREST_RADIUS;
          if (visible && !client.view.has(car)) client.view.add(car);
          else if (!visible && client.view.has(car)) client.view.remove(car);
        }
        for (const [id, event] of this.state.events) {
          const visible = Math.hypot(event.x - origin.x, event.z - origin.z) <= config.INTEREST_RADIUS;
          if (visible && !client.view.has(event)) client.view.add(event);
          else if (!visible && client.view.has(event)) client.view.remove(event);
        }
        for (const [id, pose] of this.state.poses) {
          const visible = id === client.sessionId || Math.hypot(pose.x - origin.x, pose.z - origin.z) <= config.INTEREST_RADIUS;
          if (visible && !client.view.has(pose)) client.view.add(pose);
          else if (!visible && client.view.has(pose)) client.view.remove(pose);
        }
      }
    }
    onBeforePatch() { this.updateViews(); }
    onDrop(client: CityClient) {
      const player = this.state.players.get(client.sessionId);
      if (player) player.connected = false;
      const held = this.heldInputs.get(client.sessionId);
      if (held) held.received = 0;
      if (!this.shuttingDown) {
        this.broadcast('notice', `${player?.username ?? 'Player'} lost connection. Holding their place.`);
        void this.allowReconnection(client, config.RECONNECT_SECONDS).catch(() => {
          console.info(`Room ${this.roomId}: recovery window ended for ${client.sessionId}.`);
        });
      }
    }
    onReconnect(client: CityClient) {
      const player = this.state.players.get(client.sessionId);
      if (player) {
        player.connected = true;
        const session = active.get(player.id);
        if (session) session.client = client;
        client.view = new StateView();
        this.updateViews();
        this.broadcast('notice', `${player.username} reconnected.`);
      }
    }
    onLeave(client: CityClient) {
      const player = this.state.players.get(client.sessionId);
      if (player) {
        const session = active.get(player.id);
        if (session?.sessionId === client.sessionId) active.delete(player.id);
        this.broadcast('notice', `${player.username} left the city.`);
      }
      this.state.players.delete(client.sessionId);
      this.state.poses.delete(client.sessionId);
      this.heldInputs.delete(client.sessionId);
      this.slots.delete(client.sessionId);
      this.physics.remove(client.sessionId);
    }
    onBeforeShutdown() {
      this.shuttingDown = true;
      this.broadcast('notice', 'Server is restarting. Return to the lobby to join again.');
      void this.disconnect();
    }
    onDispose() {
      for (const [id, session] of active) if (session.roomId === this.roomId) active.delete(id);
      this.physics.dispose();
    }
  };
}

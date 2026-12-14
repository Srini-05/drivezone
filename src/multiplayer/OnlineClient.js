import { Client } from '@colyseus/sdk';

const SESSION_KEY = 'drivezone.online.session';
export const AVATAR_COLORS = { lime: '#d0f57a', blue: '#6bb9e8', coral: '#ef937e', gold: '#e6c767' };
const emptyMovement = () => ({ x: 0, z: 0, run: false });

export class OnlineClient {
  constructor() {
    this.endpoint = (import.meta.env.VITE_MULTIPLAYER_URL || `${location.origin}/online`).replace(/\/$/, '');
    this.sdk = new Client(this.endpoint);
    this.listeners = new Set();
    this.room = null;
    this.token = '';
    this.recoveryToken = '';
    this.seq = 0;
    this.generation = 0;
    this.frames = new Map();
    this.controls = emptyMovement();
    this.snapshot = {
      status: 'signed-out', profile: null, error: '', warning: '', rooms: [], online: 0,
      players: [], nearby: [], notices: [], roomId: '', sessionId: '', ping: null,
      npcs: [], traffic: [], events: [], worldHour: 9, weather: 'clear', populationDensity: 1,
    };
  }
  subscribe = (listener) => { this.listeners.add(listener); return () => this.listeners.delete(listener); };
  getSnapshot = () => this.snapshot;
  publish(patch) {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const listener of this.listeners) listener();
  }
  notice(text) { this.publish({ notices: [...this.snapshot.notices.slice(-4), text] }); }
  saveSession() {
    try {
      if (this.token) sessionStorage.setItem(SESSION_KEY, JSON.stringify({ token: this.token, recovery: this.recoveryToken }));
      else sessionStorage.removeItem(SESSION_KEY);
    } catch (error) {
      console.error('Online session storage failed:', error);
      this.publish({ warning: 'Browser session storage is blocked. Refreshing will require signing in again.' });
    }
  }
  async api(path, body) {
    const response = await fetch(`${this.endpoint}/api${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(10000),
    });
    if (response.status === 204) return null;
    if (!response.headers.get('content-type')?.includes('application/json')) {
      throw new Error(`Multiplayer backend unavailable (HTTP ${response.status}). Check that the server and database are running.`);
    }
    const data = await response.json();
    if (!response.ok) {
      const error = new Error(data.error || `Server returned HTTP ${response.status}.`);
      error.status = response.status;
      throw error;
    }
    return data;
  }
  async restore() {
    const generation = this.generation;
    let saved;
    try { saved = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null'); }
    catch (error) {
      console.error('Cannot restore online session:', error);
      this.publish({ error: 'Saved online session is unreadable. Sign in again.' });
      return;
    }
    if (!saved?.token) return;
    this.token = saved.token;
    this.recoveryToken = saved.recovery || '';
    this.publish({ status: 'connecting' });
    try {
      const { profile } = await this.api('/me');
      if (generation !== this.generation) return;
      this.publish({ profile, status: 'lobby' });
      if (this.recoveryToken) {
        try { await this.connect(() => this.sdk.reconnect(this.recoveryToken)); }
        catch (error) {
          this.recoveryToken = ''; this.saveSession();
          this.publish({ status: 'lobby', error: `Previous room could not be recovered: ${error.message}` });
        }
      }
      if (!this.room) await this.refreshRooms();
    } catch (error) {
      if (error.status === 401) { this.token = ''; this.recoveryToken = ''; this.saveSession(); }
      this.publish({ status: 'signed-out', error: `Online session unavailable: ${error.message}` });
    }
  }
  async authenticate(mode, values) {
    const result = await this.api(`/auth/${mode}`, values);
    this.token = result.token; this.recoveryToken = ''; this.saveSession();
    this.publish({ profile: result.profile, status: 'lobby', error: '' });
    await this.refreshRooms();
  }
  async refreshRooms() {
    const result = await this.api('/rooms');
    this.publish({ rooms: result.rooms, online: result.online });
  }
  join(roomId) {
    return this.connect(() => roomId
      ? this.sdk.joinById(roomId, { token: this.token })
      : this.sdk.joinOrCreate('city', { token: this.token }));
  }
  async connect(join) {
    const generation = ++this.generation;
    this.publish({ status: 'connecting', error: '' });
    let room;
    try { room = await join(); }
    catch (error) { this.publish({ status: 'lobby' }); throw error; }
    if (generation !== this.generation) { await room.leave(); return; }
    this.room = room;
    this.recoveryToken = room.reconnectionToken; this.saveSession();
    this.seq = 0; this.frames.clear(); this.clearControls();
    room.reconnection.maxRetries = 12;
    room.reconnection.minDelay = 400; room.reconnection.maxDelay = 2000; room.reconnection.minUptime = 0;
    room.onStateChange((state) => {
      if (this.room !== room) return;
      const now = performance.now();
      const nearby = [];
      state.poses.forEach((pose, id) => {
        const next = { x: pose.x, z: pose.z, yaw: pose.yaw, animation: pose.animation, time: now };
        const frames = this.frames.get(id) ?? [];
        frames.push(next);
        this.frames.set(id, frames.slice(-12));
        nearby.push(id);
        if (id === room.sessionId) this.seq = Math.max(this.seq, pose.seq);
      });
      for (const id of this.frames.keys()) if (!nearby.includes(id)) this.frames.delete(id);
      const players = [];
      state.players.forEach((player, sessionId) => players.push({ ...player.toJSON(), sessionId }));
      const npcs = [], traffic = [], events = [];
      state.npcs?.forEach((npc, id) => npcs.push({ ...npc.toJSON(), id }));
      state.traffic?.forEach((car, id) => traffic.push({ ...car.toJSON(), id }));
      state.events?.forEach((event, id) => events.push({ ...event.toJSON(), id }));
      this.lastState = now;
      this.publish({
        players, nearby, npcs, traffic, events,
        worldHour: state.worldHour ?? 9, weather: state.weather ?? 'clear',
        populationDensity: state.populationDensity ?? 1,
      });
    });
    room.onMessage('notice', (text) => this.notice(text));
    room.onMessage('problem', (error) => this.publish({ error }));
    room.onMessage('settings', (settings) => { this.reconnectSeconds = settings.reconnectSeconds; });
    room.onError((_code, message) => this.publish({ error: message || 'Multiplayer connection error.' }));
    room.onDrop(() => { this.clearControls(); this.publish({ status: 'reconnecting', ping: null }); });
    room.onReconnect(() => {
      this.frames.clear(); this.clearControls();
      // The SDK rotates its recovery token after dispatching onReconnect.
      queueMicrotask(() => {
        if (this.room !== room) return;
        this.recoveryToken = room.reconnectionToken; this.saveSession();
        this.publish({ status: 'online', error: '' });
      });
    });
    room.onLeave((code) => {
      if (this.room !== room) return;
      this.stopTimers(); this.room = null; this.frames.clear(); this.clearControls();
      this.recoveryToken = ''; this.saveSession();
      this.publish({
        status: 'lobby', players: [], nearby: [], roomId: '', sessionId: '',
        error: code === 4000 ? '' : 'Connection ended. Your account is saved; join a city again.',
      });
    });
    this.publish({ status: 'online', roomId: room.roomId, sessionId: room.sessionId, notices: [] });
    this.lastState = performance.now();
    this.sendTimer = setInterval(() => {
      if (this.snapshot.status === 'online' && !room.reconnection.isReconnecting) {
        room.send('move', { ...this.controls, seq: ++this.seq });
      }
    }, 50);
    this.pingTimer = setInterval(() => {
      if (this.snapshot.status === 'online') {
        room.ping((ping) => { if (this.room === room) this.publish({ ping: Math.round(ping) }); });
      }
    }, 2000);
  }
  pose(id, now = performance.now()) {
    const frames = this.frames.get(id);
    if (!frames?.length) return null;
    const time = now - 100;
    let before = frames[0], after = frames.at(-1);
    for (const frame of frames) {
      if (frame.time <= time) before = frame;
      if (frame.time >= time) { after = frame; break; }
    }
    const t = Math.max(0, Math.min(1, (time - before.time) / Math.max(1, after.time - before.time)));
    const turn = Math.atan2(Math.sin(after.yaw - before.yaw), Math.cos(after.yaw - before.yaw));
    return {
      x: before.x + (after.x - before.x) * t, z: before.z + (after.z - before.z) * t,
      yaw: before.yaw + turn * t,
      animation: now - frames.at(-1).time > 400 || this.snapshot.status !== 'online' ? 'idle' : after.animation,
    };
  }
  clearControls() { this.controls = emptyMovement(); }
  stopTimers() { clearInterval(this.sendTimer); clearInterval(this.pingTimer); }
  async leave() {
    ++this.generation;
    const room = this.room;
    this.room = null; this.stopTimers(); this.clearControls(); this.frames.clear();
    this.recoveryToken = ''; this.saveSession();
    this.publish({ status: this.snapshot.profile ? 'lobby' : 'signed-out', roomId: '', sessionId: '', players: [], nearby: [] });
    if (room) await room.leave();
  }
  async logout() {
    await this.leave();
    await this.api('/logout', {});
    this.token = ''; this.saveSession();
    this.publish({ profile: null, status: 'signed-out', rooms: [], error: '' });
  }
}

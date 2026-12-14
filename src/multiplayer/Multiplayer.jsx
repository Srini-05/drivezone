import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { ArrowLeft, ArrowRight, Users, Wifi } from 'lucide-react';
import { Brand } from '../components/Menus/Menus.jsx';
import { OnlineClient, AVATAR_COLORS } from './OnlineClient.js';
import { OnlineScene } from './OnlineScene.jsx';
import './multiplayer.css';

function MovementControls({ client, enabled }) {
  const [running, setRunning] = useState(false);
  useEffect(() => {
    const held = new Set(), pointers = new Map();
    const publish = () => {
      const pressed = (key) => held.has(key) || [...pointers.values()].includes(key);
      client.controls = {
        x: Number(pressed('right')) - Number(pressed('left')),
        z: Number(pressed('back')) - Number(pressed('forward')),
        run: running || pressed('run'),
      };
    };
    const keys = { KeyW: 'forward', ArrowUp: 'forward', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', ShiftLeft: 'run', ShiftRight: 'run' };
    const keyDown = (event) => {
      if (!enabled || /INPUT|TEXTAREA|SELECT/.test(event.target.tagName) || !keys[event.code]) return;
      event.preventDefault(); held.add(keys[event.code]); publish();
    };
    const keyUp = (event) => { if (keys[event.code]) { held.delete(keys[event.code]); publish(); } };
    const clear = () => { held.clear(); pointers.clear(); client.clearControls(); };
    const pointerDown = (event) => {
      const action = event.target.closest('[data-online-move]')?.dataset.onlineMove;
      if (!enabled || !action) return;
      event.preventDefault(); event.target.setPointerCapture(event.pointerId); pointers.set(event.pointerId, action); publish();
    };
    const pointerUp = (event) => { pointers.delete(event.pointerId); publish(); };
    const visibility = () => { if (document.hidden) clear(); };
    window.addEventListener('keydown', keyDown); window.addEventListener('keyup', keyUp);
    window.addEventListener('blur', clear); document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pointerdown', pointerDown); window.addEventListener('pointerup', pointerUp);
    window.addEventListener('pointercancel', pointerUp); window.addEventListener('lostpointercapture', pointerUp);
    return () => {
      clear();
      window.removeEventListener('keydown', keyDown); window.removeEventListener('keyup', keyUp);
      window.removeEventListener('blur', clear); document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pointerdown', pointerDown); window.removeEventListener('pointerup', pointerUp);
      window.removeEventListener('pointercancel', pointerUp); window.removeEventListener('lostpointercapture', pointerUp);
    };
  }, [client, enabled, running]);
  return <div className="online-controls" aria-label="Walking controls">
    <p>WASD / arrows: walk · Shift: run<br />Online city has no pause. Focus loss stops movement.</p>
    <div>{[['left', 'Left'], ['forward', 'Forward'], ['back', 'Back'], ['right', 'Right']].map(([action, label]) =>
      <button key={action} data-online-move={action} disabled={!enabled}>{label}</button>)}
    <button aria-pressed={running} disabled={!enabled} onClick={() => setRunning(!running)}>Run {running ? 'on' : 'off'}</button></div>
  </div>;
}

export default function Multiplayer({ onExit }) {
  const [client] = useState(() => new OnlineClient());
  const snapshot = useSyncExternalStore(client.subscribe, client.getSnapshot);
  const [mode, setMode] = useState('login');
  const [busy, setBusy] = useState(false);
  const [avatar, setAvatar] = useState('lime');
  const reportError = useCallback((error) => client.publish({ error: typeof error === 'string' ? error : error.message }), [client]);
  const perform = async (action) => {
    setBusy(true); client.publish({ error: '' });
    try { await action(); } catch (error) { reportError(error); } finally { setBusy(false); }
  };
  useEffect(() => {
    void client.restore();
    return () => { void client.leave().catch(reportError); };
  }, [client, reportError]);
  useEffect(() => {
    if (snapshot.status !== 'lobby') return;
    const refresh = () => { void client.refreshRooms().catch(reportError); };
    refresh();
    const timer = setInterval(refresh, 10000);
    return () => clearInterval(timer);
  }, [client, snapshot.status, reportError]);
  const inCity = ['online', 'reconnecting'].includes(snapshot.status);
  return <main className={`online-page ${inCity ? 'in-city' : ''}`}>
    {inCity && <OnlineScene client={client} snapshot={snapshot} onError={reportError} />}
    <header className="online-header">
      <Brand /><span><Wifi size={16} /> <strong role="status">{snapshot.status}</strong>{snapshot.ping !== null && ` · ${snapshot.ping} ms`}</span>
      <button disabled={busy} onClick={() => perform(async () => { await client.leave(); onExit(); })}><ArrowLeft size={16} /> Offline game</button>
    </header>
    {snapshot.error && <p className="online-alert" role="alert">{snapshot.error}<button aria-label="Dismiss online error" onClick={() => client.publish({ error: '' })}>×</button></p>}
    {snapshot.warning && <p className="online-alert" role="alert">{snapshot.warning}</p>}
    {snapshot.status === 'connecting' && <section className="online-card"><h1>Connecting to the city...</h1><p>The game requires a running multiplayer backend and PostgreSQL database.</p></section>}
    {snapshot.status === 'signed-out' && <section className="online-card auth-card">
      <span className="eyebrow">DRIVEZONE / ONLINE FOUNDATIONS</span><h1>Meet in the same city.</h1>
      <p>Real accounts. Real players. Walk and run together in Chennai Central.</p>
      <div className="online-tabs"><button aria-pressed={mode === 'login'} onClick={() => setMode('login')}>Sign in</button><button aria-pressed={mode === 'register'} onClick={() => setMode('register')}>Create account</button></div>
      <form onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const values = { username: data.get('username'), password: data.get('password'), ...(mode === 'register' ? { avatar } : {}) };
        void perform(() => client.authenticate(mode, values));
      }}>
        <label>Username<input name="username" autoComplete="username" required pattern="[a-zA-Z0-9_]{3,24}" minLength={3} maxLength={24} placeholder="3–24 letters, numbers, underscores" /></label>
        <label>Password<input name="password" type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} required minLength={12} maxLength={128} placeholder="At least 12 characters" /></label>
        {mode === 'register' && <fieldset><legend>Avatar colour</legend><div className="online-swatches">{Object.entries(AVATAR_COLORS).map(([id, color]) =>
          <button key={id} type="button" aria-label={`Avatar ${id}`} aria-pressed={avatar === id} style={{ background: color }} onClick={() => setAvatar(id)} />)}</div></fieldset>}
        <button disabled={busy} className="primary-button">{busy ? 'Please wait...' : mode === 'register' ? 'Register and continue' : 'Sign in to lobby'}<ArrowRight size={17} /></button>
      </form>
      <p className="online-small">Online accounts are separate from offline saves. Local credits, XP and vehicles cannot be imported into online play.</p>
    </section>}
    {snapshot.status === 'lobby' && snapshot.profile && <section className="online-card lobby-card">
      <span className="eyebrow">PUBLIC MULTIPLAYER / CHENNAI CENTRAL</span>
      <h1>Welcome, {snapshot.profile.username}.</h1>
      <p><Users size={18} /> {snapshot.online} online · Server-owned profile</p>
      <dl className="online-profile"><div><dt>Player ID</dt><dd>{snapshot.profile.id}</dd></div><div><dt>Level / XP</dt><dd>{snapshot.profile.level} / {snapshot.profile.xp}</dd></div><div><dt>Wallet</dt><dd>{snapshot.profile.wallet.toLocaleString()} CR</dd></div><div><dt>Owned vehicles</dt><dd>{snapshot.profile.ownedVehicles.join(', ')} (online driving: next phase)</dd></div></dl>
      <div className="online-actions"><button className="primary-button" disabled={busy} onClick={() => perform(() => client.join())}>Join public city <ArrowRight size={17} /></button><button disabled={busy} onClick={() => perform(() => client.refreshRooms())}>Refresh rooms</button><button disabled={busy} onClick={() => perform(() => client.logout())}>Sign out</button></div>
      <h2>Public server browser</h2>
      <ul className="online-rooms">{snapshot.rooms.map((room) => <li key={room.roomId}><span>City {room.roomId}<small>{room.clients} / {room.maxClients} seats</small></span><button disabled={busy || room.locked} onClick={() => perform(() => client.join(room.roomId))}>{room.locked ? 'Full' : `Join ${room.roomId}`}</button></li>)}</ul>
      {!snapshot.rooms.length && <p>No cities yet. Join public city to open the first one.</p>}
      <p className="online-small">This release implements multiplayer phases 1–3: accounts, public rooms, reconnecting and synchronized avatars. Driving/passengers, private rooms, friends/chat, races and missions are not enabled yet.</p>
    </section>}
    {inCity && <>
      <aside className="online-roster"><h2>City {snapshot.roomId}</h2><p>{snapshot.players.length} players · {Math.max(0, snapshot.nearby.length - 1)} nearby</p>
        <ul>{snapshot.players.map((player) => <li key={player.sessionId} data-player-id={player.id}>
          <span className="avatar-dot" style={{ background: AVATAR_COLORS[player.avatar] }} />
          <span>{player.username}{player.sessionId === snapshot.sessionId ? ' (you)' : ''}<small>{!player.connected ? 'Reconnecting' : snapshot.nearby.includes(player.sessionId) ? 'Nearby' : 'Elsewhere in the city'}</small></span>
        </li>)}</ul><button disabled={busy} onClick={() => perform(() => client.leave())}>Leave city</button>
      </aside>
      {snapshot.status === 'reconnecting' && <div className="online-reconnecting" role="alert">Connection lost. Trying to recover your place. Movement is disabled.</div>}
      <div className="online-notices" role="log" aria-live="polite">{snapshot.notices.map((text, i) => <p key={`${i}-${text}`}>{text}</p>)}</div>
      <MovementControls client={client} enabled={snapshot.status === 'online'} />
    </>}
  </main>;
}

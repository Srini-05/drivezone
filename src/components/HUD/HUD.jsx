import { Camera, Flag, MapPin, Pause, RotateCcw, Volume2, VolumeX, Trophy, Navigation, CircleHelp, Power } from 'lucide-react';
import { useState } from 'react';
import { MODES, CAMERA_NAMES } from '../../game/environment/world.js';
import { Brand } from '../Menus/Menus.jsx';
import { RoadMap } from '../Menus/WorldMap.jsx';

export const formatTime = (seconds) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
export const formatWorldTime = (seconds) => `${String(Math.floor(seconds / 3600)).padStart(2, '0')}:${String(Math.floor((seconds % 3600) / 60)).padStart(2, '0')}`;

function Minimap({ snapshot }) {
  const highway = snapshot.mode === 'highway' || snapshot.x > 245;
  return <div className="minimap-panel">
    <div className="map-heading"><Navigation size={12} /><span>{snapshot.region.name.toUpperCase()}</span><strong>N ↑</strong></div>
    <RoadMap snapshot={snapshot} bounds={[snapshot.x - 160, snapshot.z - 160, 320, 320]} compact />
    <div className="map-footer"><MapPin size={11} /> {highway ? 'NORTHBOUND' : 'DOWNTOWN DISTRICT'}<span>01</span></div>
  </div>;
}

function Speedometer({ snapshot }) {
  return <div className="speedometer" aria-label={`Speed ${snapshot.speed} kilometres per hour, gear ${snapshot.gear}`}>
    <svg viewBox="0 0 160 160" aria-hidden="true"><circle className="speed-track" cx="80" cy="80" r="65" /><circle className="speed-progress" cx="80" cy="80" r="65" strokeDasharray={`${Math.min(snapshot.speed / 152, 1) * 306} 409`} />{Array.from({ length: 25 }, (_, i) => {
      const angle = (135 + i * 270 / 24) * Math.PI / 180;
      return <line key={i} x1={80 + Math.cos(angle) * 55} y1={80 + Math.sin(angle) * 55} x2={80 + Math.cos(angle) * (i % 4 ? 52 : 48)} y2={80 + Math.sin(angle) * (i % 4 ? 52 : 48)} stroke={i / 24 < snapshot.speed / 152 ? '#d2f980' : '#7d8b8a'} strokeWidth="1" />;
    })}</svg>
    <div className="speed-value"><strong data-testid="speed">{snapshot.speed}</strong><span>KM/H</span></div>
    <div className="gear-indicator"><span>GEAR</span><strong data-testid="gear">{snapshot.gear}</strong></div>
    <div className="car-name">{snapshot.vehicle.name.toUpperCase()} <span> / </span> {snapshot.vehicle.drivetrain}</div>
  </div>;
}

export function HUD({ engine, snapshot, onOpen }) {
  const [help, setHelp] = useState(false);
  return <div className={`hud ${snapshot.crashFlash ? 'collision-flash' : ''}`}>
    <header className="hud-header"><Brand /><div className="session-stats">
      <div><span>DISTANCE</span><strong data-testid="distance">{(snapshot.distance / 1000).toFixed(2)} <small>KM</small></strong></div>
      <div><span>DRIVE TIME</span><strong data-testid="timer">{formatTime(snapshot.time)}</strong></div>
      <div><span>SCORE</span><strong className="lime" data-testid="score">{snapshot.score.toLocaleString()}</strong></div>
    </div><div className="hud-actions">
      <button className="icon-button" title={`Camera: ${CAMERA_NAMES[snapshot.cameraMode]} (C)`} aria-label="Change camera" onClick={() => engine.changeCamera()}><Camera size={19} /></button>
      <button className="icon-button" title="Restart drive" aria-label="Restart drive" onClick={() => engine.restart()}><RotateCcw size={18} /></button>
      <button className="icon-button sound-button" title="Toggle sound" aria-label={snapshot.settings.sound ? 'Mute sound' : 'Enable sound'} onClick={() => engine.updateSettings({ sound: !snapshot.settings.sound })}>{snapshot.settings.sound ? <Volume2 size={19} /> : <VolumeX size={19} />}</button>
      <button className="icon-button pause-button" title="Pause (Esc)" aria-label="Pause game" onClick={() => engine.pause()}><Pause size={19} /></button>
      <button className="icon-button engine-button" title="Engine (E)" aria-label={snapshot.engineOn ? 'Stop engine' : 'Start engine'} onClick={() => engine.toggleEngine()}><Power size={17} /></button>
      <button className="icon-button" title="World map (M)" aria-label="Open world map" onClick={() => onOpen('map')}><MapPin size={18} /></button>
    </div></header>
    <section className="mode-banner"><span className="mode-symbol">{snapshot.mode === 'free' ? <Navigation size={18} /> : <Flag size={18} />}</span><div><span className="tiny-label">{MODES[snapshot.mode].label}</span><h2>{MODES[snapshot.mode].name}</h2></div><span className="mode-live">LIVE</span></section>
    <div className="player-hud"><span>LV {snapshot.level.level}</span><div className="xp-track"><span style={{ width: `${snapshot.level.progress * 100}%` }} /></div><strong>{snapshot.player.balance.toLocaleString()} CR</strong></div>
    {snapshot.mission && ['ACCEPTED', 'IN_PROGRESS'].includes(snapshot.mission.status) && <section className="mission-hud">
      <span className="tiny-label">{snapshot.mission.category.toUpperCase()} / {snapshot.mission.stage.toUpperCase()}</span><h3>{snapshot.mission.name}</h3>
      <p>{snapshot.mission.category === 'collection' ? `${snapshot.mission.collected.length} / ${snapshot.mission.items.length} tokens collected` : snapshot.mission.category === 'parking' ? `North-facing stop: ${Math.min(2, snapshot.mission.hold).toFixed(1)} / 2.0s` : `${snapshot.mission.target.name}${snapshot.mission.stopCount > 1 ? ` · Stop ${snapshot.mission.stopIndex + 1}/${snapshot.mission.stopCount}` : ''}`}</p>
      <div><strong>{formatTime(snapshot.mission.remaining)}</strong><span>{snapshot.mission.reward.toLocaleString()} CR · +{snapshot.mission.xp} XP</span></div>
      {snapshot.mission.category === 'cargo' && <p>Cargo integrity: {100 - Math.round(snapshot.mission.damage)}%</p>}
      {['passenger', 'package', 'cargo'].includes(snapshot.mission.category) && <button disabled={!snapshot.mission.canInteract || snapshot.status !== 'playing'} onClick={() => engine.interactMission()}>{snapshot.mission.canInteract ? snapshot.mission.interaction : 'Stop inside the marked zone'} <kbd>F</kbd></button>}
    </section>}
    {snapshot.mode === 'parking' && <div className="objective"><Flag size={18} /><div><strong>Find the highlighted bay</strong><p>Face north. Stop inside the lines for 2 seconds.</p><div className="parking-progress"><span style={{ width: `${Math.min(100, snapshot.parkingHold * 50)}%` }} /></div></div></div>}
    {snapshot.mode === 'highway' && <div className="objective"><Flag size={18} /><div><strong>Coast run · {Math.max(0, (snapshot.z + 1120) / 1000).toFixed(2)} km to finish</strong><p>Head north. Pass traffic. +5 points per metre.</p></div></div>}
    <div className="drive-notices" role="status">{snapshot.crashFlash ? <span className="notice danger">CONTACT · -100 POINTS</span> : snapshot.offroad ? <span className="notice">OFF ROAD · REDUCED GRIP</span> : null}</div>
    {!snapshot.engineOn && <div className="engine-off">ENGINE OFF · PRESS E TO START</div>}
    {snapshot.navigation.destination && snapshot.navigation.enabled && <div className="navigation-card"><Navigation size={18} /><div><strong>{snapshot.navigation.instruction}</strong><span>{snapshot.navigation.destination.name}</span><small>{Math.round(snapshot.navigation.remaining)} m · {formatTime(snapshot.navigation.eta)} ETA · {snapshot.navigation.checkpoints} checkpoints</small></div><button aria-label="Hide navigation" onClick={() => engine.toggleNavigation()}>N</button></div>}
    <div className="hud-bottom-left"><Minimap snapshot={snapshot} /><div className="drive-condition"><span className="live-dot" /> {snapshot.worldTime.weather.replace('-', ' ').toUpperCase()} <span>{formatWorldTime(snapshot.worldTime.seconds)} · {snapshot.worldTime.rush ? 'RUSH HOUR' : 'NORMAL FLOW'}</span></div></div>
    <div className="hud-bottom-right"><div className="best-chip"><Trophy size={12} /> BEST {Math.max(snapshot.records.bestScore, snapshot.score).toLocaleString()}</div><Speedometer snapshot={snapshot} /><span className="camera-label"><Camera size={12} /><span data-testid="camera">{CAMERA_NAMES[snapshot.cameraMode]}</span> <kbd>C</kbd></span></div>
    <div className="keyboard-strip"><span><kbd>W A S D</kbd> DRIVE</span><span><kbd>SPACE</kbd> HANDBRAKE</span><span><kbd>R</kbd> RESET</span><span><kbd>H</kbd> HORN</span><span className="contacts">{snapshot.collisions} CONTACTS</span></div>
    <button className="help-button icon-button" aria-label="Show driving controls" aria-expanded={help} onClick={() => setHelp(!help)}><CircleHelp size={18} /></button>
    {help && <div className="help-popover"><strong>Take the wheel</strong><p>W / ↑ Accelerate<br />S / ↓ Brake, then reverse<br />A D / ← → Steer<br />Space Handbrake · H Horn<br />C Camera · R Reset car<br />Escape Pause</p><p>Hold brake after stopping to reverse. Hold both pedals to brake. Stay on roads for full grip.</p></div>}
  </div>;
}

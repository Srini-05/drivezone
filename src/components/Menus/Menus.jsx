import { useEffect, useRef } from 'react';
import { ArrowRight, ArrowUpRight, ChevronRight, Compass, Gauge, MapPin, ParkingSquare, Play, RotateCcw, Settings2, SlidersHorizontal, Trophy, Volume2, X, Camera, Home as HomeIcon } from 'lucide-react';
import { CAMERA_NAMES, MODES } from '../../game/environment/world.js';

export function Brand() {
  return <div className="brand"><span className="brand-mark"><Gauge size={22} strokeWidth={2.5} /></span><span>DRIVE<span className="brand-light">ZONE</span><small>OPEN WORLD DRIVING</small></span></div>;
}

export function Home({ engine, snapshot, onStart, onSettings, onOpen, onOnline }) {
  const { records } = snapshot;
  return <main className="home-screen">
    <header className="home-header"><Brand /><div className="header-meta"><span className="live-dot" /> ALL ROADS OPEN <span className="divider" /><span>VOL. 02 / CHENNAI REGION</span></div><button className="icon-button" aria-label="Settings" onClick={onSettings}><Settings2 size={20} /></button></header>
    <nav className="expansion-nav" aria-label="Game menu"><button onClick={() => onStart('free')}>FREE ROAM</button><button onClick={onOnline}>ONLINE CITY</button><button onClick={() => onOpen('career')}>CAREER MODE</button><button onClick={() => onOpen('missions')}>MISSIONS</button><button onClick={() => onOpen('garage')}>VEHICLE GARAGE</button><button onClick={() => onOpen('map')}>WORLD MAP</button><button onClick={() => onOpen('profile')}>PLAYER PROFILE</button><button onClick={() => onOpen('leaderboard')}>LEADERBOARD</button><span>LV {snapshot.level.level} · {snapshot.player.balance.toLocaleString()} CR</span></nav>
    <section className="home-intro">
      <div className="eyebrow"><span /> NO DESTINATION REQUIRED</div>
      <h1>YOUR ROAD.<br /><span>YOUR RULES.</span></h1>
      <p>A city to get lost in. A car to make it yours.<br />Buckle up, take the wheel, and find your own way.</p>
      <button className="start-button" onClick={() => onStart('free')}><span><Play size={18} fill="currentColor" /> START DRIVING</span><ArrowRight size={23} /></button>
      <div className="start-caption"><span className="live-dot" /> FREE DRIVE <span>NO LIMITS. JUST DRIVE.</span></div>
      {snapshot.player.activeJob && <button className="resume-job" onClick={() => engine.resumeSavedMission()}>Resume saved mission <ArrowRight size={14} /></button>}
    </section>
    <div className="vehicle-caption"><span className="tiny-label">YOUR RIDE</span><strong>{snapshot.vehicle.name.toUpperCase()}</strong><p>{snapshot.vehicle.drivetrain} <i /> {Math.round(snapshot.vehicle.hp)} HP <i /> GAME-BALANCED SPEC</p><div className="swatch" style={{ background: snapshot.color }} /><span className="vehicle-line" /></div>
    <section className="home-bottom">
      <div className="records-panel"><div className="section-label"><Trophy size={14} /> PERSONAL BESTS <span>LOCAL GARAGE</span></div>
        <div className="records-grid"><div><strong>{(records.bestDistance / 1000).toFixed(2)}<small> KM</small></strong><span>LONGEST DRIVE</span></div><div><strong>{Math.floor(records.bestScore).toLocaleString()}</strong><span>HIGH SCORE</span></div><div><strong>{records.drives.toLocaleString()}</strong><span>DRIVES TAKEN</span></div></div>
        <p className="lifetime">{(records.totalDistance / 1000).toFixed(1)} km explored · {Math.floor(records.totalTime / 60)} min driven · {records.collisions} contacts · {records.bestParking}% best parking</p>
      </div>
      <div className="challenge-cards">
        <button className="challenge-card" onClick={() => onStart('highway')}><div className="card-icon"><Compass size={23} /></div><div><span className="tiny-label">01 / GO THE DISTANCE</span><h2>Highway Challenge</h2><p>Open it up. Keep it clean.</p></div><ArrowUpRight className="card-arrow" size={21} /></button>
        <button className="challenge-card" onClick={() => onStart('parking')}><div className="card-icon"><ParkingSquare size={23} /></div><div><span className="tiny-label">02 / FIND YOUR PRECISION</span><h2>Parking Challenge</h2><p>Slow down. Make it perfect.</p></div><ArrowUpRight className="card-arrow" size={21} /></button>
      </div>
    </section>
    <footer className="home-footer"><span><MapPin size={12} /> CHENNAI REGION <span className="footer-time">/ 09:41 AM</span></span><span>BUILT FOR THE DRIVE. <span className="footer-version">v2.0</span></span></footer>
  </main>;
}

export function Modal({ title, eyebrow, children, onClose, className = '' }) {
  const ref = useRef();
  useEffect(() => {
    const previous = document.activeElement;
    const first = ref.current?.querySelector('button, input, select');
    first?.focus();
    const trap = (event) => {
      if (event.key !== 'Tab') return;
      const focusables = [...ref.current.querySelectorAll('button, input, select, [tabindex="0"]')].filter((el) => !el.disabled);
      const firstEl = focusables[0], lastEl = focusables.at(-1);
      if (event.shiftKey && document.activeElement === firstEl) { event.preventDefault(); lastEl?.focus(); }
      if (!event.shiftKey && document.activeElement === lastEl) { event.preventDefault(); firstEl?.focus(); }
    };
    const element = ref.current;
    element.addEventListener('keydown', trap);
    return () => { element.removeEventListener('keydown', trap); if (previous?.isConnected) previous.focus(); };
  }, []);
  return <div className="modal-backdrop"><section ref={ref} className={`modal ${className}`} role="dialog" aria-modal="true" aria-label={title}>
    {onClose && <button className="icon-button modal-close" aria-label={title === 'Make it your drive.' ? 'Close settings' : 'Close panel'} onClick={onClose}><X size={20} /></button>}
    <span className="eyebrow">{eyebrow}</span><h2>{title}</h2>{children}
  </section></div>;
}

export function PauseMenu({ engine, snapshot, onSettings, onOpen }) {
  return <Modal title="Take a breather." eyebrow="ENGINE IDLING / GAME PAUSED">
    <p className="modal-copy">Your road will be right here.</p>
    <div className="menu-actions">
      <button className="primary-button" onClick={() => engine.resume()}><Play size={18} /> Resume drive <ArrowRight size={19} /></button>
      <button onClick={() => engine.restart()}><RotateCcw size={18} /> Restart drive</button>
      <button onClick={() => engine.changeCamera()}><Camera size={18} /> Change camera <span>{CAMERA_NAMES[snapshot.cameraMode]}</span></button>
      <button onClick={onSettings}><SlidersHorizontal size={18} /> Settings</button>
      <button onClick={() => onOpen('garage')}><Gauge size={18} /> Vehicle garage</button>
      <button onClick={() => onOpen('map')}><MapPin size={18} /> World map</button>
      <button onClick={() => onOpen('missions')}><Compass size={18} /> Missions</button>
      <button onClick={() => onOpen('profile')}><Trophy size={18} /> Player profile</button>
      <button onClick={() => engine.toggleEngine()}><Gauge size={18} /> {snapshot.engineOn ? 'Stop engine' : 'Start engine'}</button>
      <button onClick={() => engine.menu()}><HomeIcon size={18} /> Back to main menu</button>
    </div>
    <p className="modal-footnote">ESC TO RESUME</p>
  </Modal>;
}

export function Settings({ engine, snapshot, onClose }) {
  const { settings } = snapshot;
  return <Modal title="Make it your drive." eyebrow="SETTINGS / SAVED LOCALLY" onClose={onClose}>
    <div className="setting-row"><label htmlFor="sound"><Volume2 size={18} /><span>Game audio<small>Engine, tyres, horn & ambience</small></span></label><button id="sound" role="switch" aria-checked={settings.sound} className={`switch ${settings.sound ? 'on' : ''}`} onClick={() => engine.updateSettings({ sound: !settings.sound })}><span /></button></div>
    <div className="setting-row"><label htmlFor="quality"><Gauge size={18} /><span>Graphics<small>Low is recommended on mobile</small></span></label><select id="quality" value={settings.quality} onChange={(e) => engine.updateSettings({ quality: e.target.value })}><option value="high">High · shadows</option><option value="low">Low · performance</option></select></div>
    <div className="setting-row range-row"><label htmlFor="camera-distance"><Camera size={18} /><span>Chase distance<small>{settings.cameraDistance} metres behind your car</small></span></label><input id="camera-distance" type="range" min="6" max="16" step="1" value={settings.cameraDistance} onChange={(e) => engine.updateSettings({ cameraDistance: Number(e.target.value) })} /></div>
    <div className="setting-row"><label htmlFor="touch"><Settings2 size={18} /><span>Show touch controls<small>Automatic on touch devices</small></span></label><button id="touch" role="switch" aria-checked={settings.touch} className={`switch ${settings.touch ? 'on' : ''}`} onClick={() => engine.updateSettings({ touch: !settings.touch })}><span /></button></div>
    <div className="controls-reference"><span className="tiny-label">KEYBOARD CONTROLS</span><p><kbd>W A S D</kbd> / <kbd>↑ ← ↓ →</kbd> Drive & reverse</p><p><kbd>SPACE</kbd> Handbrake <kbd>C</kbd> Camera <kbd>H</kbd> Horn</p><p><kbd>R</kbd> Reset car <kbd>ESC</kbd> Pause</p><p><kbd>M</kbd> World map <kbd>N</kbd> GPS <kbd>F</kbd> Mission action <kbd>E</kbd> Engine</p></div>
    <button className="primary-button full-width" onClick={onClose}>Back to the road <ChevronRight size={18} /></button>
  </Modal>;
}

export function Results({ engine, snapshot }) {
  return <Modal title={snapshot.result.title} eyebrow={`${MODES[snapshot.mode].name.toUpperCase()} / COMPLETE`}>
    <div className="result-medal"><Trophy size={34} /></div><p className="modal-copy">{snapshot.result.description}</p>
    <div className="result-stats"><div><strong>{snapshot.score.toLocaleString()}</strong><span>POINTS</span></div><div><strong>{Math.floor(snapshot.time)}s</strong><span>TIME</span></div><div><strong>{snapshot.collisions}</strong><span>CONTACTS</span></div></div>
    <div className="menu-actions"><button className="primary-button" onClick={() => engine.restart()}><RotateCcw size={18} /> Drive it again <ArrowRight size={18} /></button><button onClick={() => engine.start('free')}><Compass size={18} /> Continue in free roam</button><button onClick={() => engine.menu()}><HomeIcon size={18} /> Back to main menu</button></div>
  </Modal>;
}

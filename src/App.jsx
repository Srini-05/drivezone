import { Component, Suspense, lazy, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AlertTriangle, Gauge, RotateCcw } from 'lucide-react';
import { Simulation } from './game/physics/Simulation.js';
import { AudioEngine } from './game/audio/AudioEngine.js';
import { bindKeyboard } from './game/engine/input.js';
import { GameScene } from './game/engine/GameScene.jsx';
import { Home, PauseMenu, Settings, Results } from './components/Menus/Menus.jsx';
import { HUD } from './components/HUD/HUD.jsx';
import { TouchControls } from './components/Controls/TouchControls.jsx';
import { Garage } from './components/Menus/Garage.jsx';
import { WorldMap } from './components/Menus/WorldMap.jsx';
import { MissionBoard } from './components/Menus/MissionBoard.jsx';
import { PlayerProfile, Leaderboard } from './components/Menus/PlayerProfile.jsx';
const Multiplayer = lazy(() => import('./multiplayer/Multiplayer.jsx'));

function Loading() {
  return <div className="loading-screen" role="status"><div className="loading-mark"><Gauge size={40} /></div><h1>DRIVEZONE</h1><p>GETTING YOUR CITY READY</p><div className="loading-bar"><span /></div></div>;
}

function ErrorScreen({ message }) {
  return <div className="error-screen" role="alert"><AlertTriangle size={36} /><h1>We hit a roadblock.</h1><p>{message}</p><p>Use a current browser with WebGL 2 and hardware acceleration enabled.</p><button className="primary-button" onClick={() => location.reload()}><RotateCcw size={17} /> Reload game</button></div>;
}

class GameBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error) { console.error('DriveZone rendering error:', error); this.props.engine.pause(); }
  render() { return this.state.error ? <ErrorScreen message={this.state.error.message} /> : this.props.children; }
}

function Game({ engine, onOnline }) {
  const snapshot = useSyncExternalStore(engine.subscribe, engine.getSnapshot);
  const [panel, setPanel] = useState(null);
  const panelRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [graphicsError, setGraphicsError] = useState('');
  const [audio] = useState(() => new AudioEngine());
  const onReady = useCallback(() => setReady(true), []);
  const closePanel = useCallback(() => { panelRef.current = null; setPanel(null); }, []);
  const openPanel = useCallback((name) => { engine.pause(); panelRef.current = name; setPanel(name); }, [engine]);
  const openSettings = () => openPanel('settings');
  useEffect(() => {
    if (snapshot.status !== 'playing') audio.update(engine, { throttle: 0, brake: false, handbrake: false, horn: false });
  }, [audio, engine, snapshot.status]);
  useEffect(() => {
    const unbind = bindKeyboard(engine, () => audio.unlock(), {
      isModalOpen: () => Boolean(panelRef.current),
      onEscape: closePanel,
      onMap: () => openPanel('map'),
    });
    const save = () => engine.checkpoint();
    window.addEventListener('pagehide', save);
    return () => { unbind(); window.removeEventListener('pagehide', save); audio.dispose(); };
  }, [engine, audio, closePanel, openPanel]);
  if (graphicsError) return <ErrorScreen message={graphicsError} />;
  return <div className={`app ${snapshot.status === 'home' ? 'at-home' : 'in-game'} ${snapshot.settings.touch ? 'touch-enabled' : ''}`}
    onPointerDownCapture={() => audio.unlock()}>
    <GameScene engine={engine} audio={audio} snapshot={snapshot} onReady={onReady} onGraphicsError={setGraphicsError} />
    {snapshot.status === 'home' ? <Home engine={engine} snapshot={snapshot} onStart={(mode) => engine.start(mode)} onSettings={openSettings} onOpen={openPanel} onOnline={onOnline} /> : <HUD engine={engine} snapshot={snapshot} onOpen={openPanel} />}
    {snapshot.status === 'playing' && <TouchControls force={snapshot.settings.touch} />}
    {snapshot.status === 'paused' && !panel && <PauseMenu engine={engine} snapshot={snapshot} onSettings={openSettings} onOpen={openPanel} />}
    {snapshot.status === 'complete' && !panel && <Results engine={engine} snapshot={snapshot} />}
    {panel === 'settings' && <Settings engine={engine} snapshot={snapshot} onClose={closePanel} />}
    {panel === 'garage' && <Garage engine={engine} snapshot={snapshot} onClose={closePanel} onDrive={closePanel} />}
    {panel === 'map' && <WorldMap engine={engine} snapshot={snapshot} onClose={closePanel} />}
    {(panel === 'missions' || panel === 'career') && <MissionBoard engine={engine} snapshot={snapshot} onClose={closePanel} career={panel === 'career'} />}
    {panel === 'profile' && <PlayerProfile engine={engine} snapshot={snapshot} onClose={closePanel} />}
    {panel === 'leaderboard' && <Leaderboard snapshot={snapshot} onClose={closePanel} />}
    {snapshot.notice && <div className="game-toast" role="status">{snapshot.notice}<button aria-label="Dismiss notification" onClick={() => { engine.notice = ''; engine.publish(); }}>×</button></div>}
    {snapshot.warning && <div className="storage-warning" role="alert"><AlertTriangle size={16} />{snapshot.warning}</div>}
    {!ready && <Loading />}
  </div>;
}

export default function App() {
  const [engine, setEngine] = useState(null);
  const [online, setOnline] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let cancelled = false;
    let simulation;
    Simulation.create().then((result) => {
      simulation = result;
      if (cancelled) result.dispose();
      else setEngine(result);
    }).catch((reason) => {
      console.error('DriveZone initialization failed:', reason);
      if (!cancelled) setError(reason.message);
    });
    return () => { cancelled = true; simulation?.dispose(); };
  }, []);
  if (error) return <ErrorScreen message={error} />;
  if (!engine) return <Loading />;
  return <GameBoundary engine={engine}>{online
    ? <Suspense fallback={<Loading />}><Multiplayer onExit={() => setOnline(false)} /></Suspense>
    : <Game engine={engine} onOnline={() => setOnline(true)} />}</GameBoundary>;
}

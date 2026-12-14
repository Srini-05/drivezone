export const input = {
  keys: new Set(),
  pointers: new Map(),
  clear() { this.keys.clear(); this.pointers.clear(); },
  pressed(action) { return this.keys.has(action) || [...this.pointers.values()].includes(action); },
  read() {
    return {
      throttle: Number(this.pressed('throttle')),
      brake: Number(this.pressed('brake')),
      steer: Number(this.pressed('left')) - Number(this.pressed('right')),
      handbrake: this.pressed('handbrake'),
      horn: this.pressed('horn'),
    };
  },
};

const actions = {
  KeyW: 'throttle', ArrowUp: 'throttle', KeyS: 'brake', ArrowDown: 'brake',
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  Space: 'handbrake', KeyH: 'horn',
};

export function bindKeyboard(engine, unlockAudio, { isModalOpen, onEscape, onMap }) {
  const held = new Map();
  const clear = () => { held.clear(); input.clear(); };
  let lastReset = engine.resetVersion;
  const unsubscribe = engine.subscribe(() => {
    if (engine.status !== 'playing' || lastReset !== engine.resetVersion) clear();
    lastReset = engine.resetVersion;
  });
  const down = (event) => {
    if (isModalOpen()) {
      if (event.code === 'Escape') { event.preventDefault(); onEscape(); }
      return;
    }
    if (event.target instanceof HTMLElement && /INPUT|SELECT|TEXTAREA/.test(event.target.tagName)) return;
    if (actions[event.code] || ['KeyC', 'KeyR', 'Escape'].includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    unlockAudio();
    if (engine.status === 'playing' && actions[event.code]) {
      held.set(event.code, actions[event.code]);
      input.keys.add(actions[event.code]);
    }
    if (event.code === 'Escape') engine.status === 'playing' ? engine.pause() : engine.resume();
    if (event.code === 'KeyC' && engine.status !== 'home') engine.changeCamera();
    if (event.code === 'KeyR' && engine.status === 'playing') engine.resetVehicle();
    if (event.code === 'KeyE' && engine.status === 'playing') engine.toggleEngine();
    if (event.code === 'KeyM') onMap();
    if (event.code === 'KeyN') engine.toggleNavigation();
    if (event.code === 'KeyF' && engine.status === 'playing') engine.interactMission();
  };
  const up = (event) => {
    held.delete(event.code);
    input.keys = new Set(held.values());
  };
  const blur = () => { clear(); engine.pause(); };
  const visibility = () => { if (document.hidden) blur(); };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', blur);
  document.addEventListener('visibilitychange', visibility);
  return () => {
    unsubscribe();
    clear();
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
    window.removeEventListener('blur', blur);
    document.removeEventListener('visibilitychange', visibility);
  };
}

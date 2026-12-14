import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Hand, Volume2 } from 'lucide-react';
import { input } from '../../game/engine/input.js';

function TouchButton({ action, label, children, className = '' }) {
  const release = (event) => {
    input.pointers.delete(event.pointerId);
    event.currentTarget.classList.remove('pressed');
  };
  return <button className={`touch-button ${className}`} aria-label={label}
    onContextMenu={(event) => event.preventDefault()}
    onPointerDown={(event) => {
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      input.pointers.set(event.pointerId, action);
      event.currentTarget.classList.add('pressed');
    }}
    onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>{children}</button>;
}

export function TouchControls({ force }) {
  return <div className={`touch-controls ${force ? 'force-touch' : ''}`} aria-label="Touch driving controls">
    <div className="touch-steering"><TouchButton action="left" label="Steer left"><ChevronLeft /></TouchButton><TouchButton action="right" label="Steer right"><ChevronRight /></TouchButton></div>
    <div className="touch-utility"><TouchButton action="horn" label="Horn"><Volume2 size={18} /></TouchButton><TouchButton action="handbrake" label="Handbrake"><Hand size={19} /></TouchButton></div>
    <div className="touch-pedals"><TouchButton action="brake" label="Brake and reverse"><ArrowDown /><span>BRAKE</span></TouchButton><TouchButton action="throttle" label="Accelerate" className="accelerator"><ArrowUp /><span>GAS</span></TouchButton></div>
  </div>;
}

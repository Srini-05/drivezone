import { useState } from 'react';
import { ArrowRight, Check, Flag, Lock, Package, Star, Trophy, Users } from 'lucide-react';
import { Modal } from './Menus.jsx';
import { MISSIONS, missionEligibility } from '../../services/MissionService.js';
import { ROUNDS, roundProgress } from '../../services/LevelService.js';
import { vehiclePerformance } from '../../services/VehiclePhysicsService.js';

const categories = [['all', 'All jobs'], ['passenger', 'Passengers'], ['package', 'Deliveries'], ['collection', 'Collection'], ['timed', 'Time trials'], ['parking', 'Parking'], ['cargo', 'Cargo']];
export function MissionBoard({ engine, snapshot, onClose, career = false, initialCategory = 'all' }) {
  const [category, setCategory] = useState(initialCategory);
  const [round, setRound] = useState(1);
  const [error, setError] = useState('');
  const active = snapshot.mission && ['ACCEPTED', 'IN_PROGRESS'].includes(snapshot.mission.status);
  const missionVehicle = vehiclePerformance(snapshot.player.selectedVehicle, snapshot.player.upgrades[snapshot.player.selectedVehicle]);
  const missions = MISSIONS.filter((m) => career ? m.round === round : m.round === 0 && (category === 'all' || m.category === category));
  return <Modal title={career ? 'Build your driving career.' : 'A reason to take the long way.'} eyebrow={career ? 'FIVE ROUNDS / SEVEN DRIVER LEVELS' : 'MISSION BOARD / OPTIONAL JOBS'} onClose={onClose} className="wide-modal mission-board">
    <div className="panel-wallet"><Trophy size={15} /><span>{snapshot.level.name} · {snapshot.player.xp.toLocaleString()} XP</span><strong>{snapshot.player.balance.toLocaleString()} CR</strong></div>
    {career ? <div className="round-tabs">{ROUNDS.map((r) => {
      const progress = roundProgress(snapshot.player, r);
      return <button key={r.id} className={round === r.id ? 'selected' : ''} onClick={() => setRound(r.id)}>{progress.complete ? <Check size={16} /> : progress.unlocked ? <Flag size={16} /> : <Lock size={16} />}<strong>{r.id}. {r.name}</strong><span>{progress.done}/{progress.total} completed · Lv {r.level}</span></button>;
    })}</div> : <div className="filter-tabs">{categories.map(([id, label]) => <button key={id} className={category === id ? 'selected' : ''} onClick={() => setCategory(id)}>{label}</button>)}</div>}
    {active && <div className="active-job"><div><strong>{snapshot.mission.name}</strong><span>{snapshot.mission.stage.toUpperCase()} · {Math.ceil(snapshot.mission.remaining)} seconds left</span></div><button onClick={() => { engine.resume(); onClose(); }}>Resume mission</button><button onClick={() => engine.cancelMission()}>Abandon mission</button></div>}
    <div className="mission-grid">{missions.map((mission) => {
      const reason = missionEligibility(mission, snapshot.player, missionVehicle);
      return <article key={mission.id} className="mission-card">
        <div className="mission-type">{mission.category === 'passenger' ? <Users size={22} /> : mission.category === 'package' || mission.category === 'cargo' ? <Package size={22} /> : <Flag size={22} />}<span>{mission.category.toUpperCase()} · LEVEL {mission.level}</span><span className="stars">{'★'.repeat(snapshot.player.missionBests[mission.id] ?? 0)}</span></div>
        <h3>{mission.name}</h3><p>{mission.description}</p>
        <dl><div><dt>START</dt><dd>{mission.pickupCoordinates?.name ?? mission.startingCoordinates.name}</dd></div><div><dt>DESTINATION</dt><dd>{mission.destinationCoordinates.name}{mission.stops.length > 1 ? ` + ${mission.stops.length - 1} stops` : ''}</dd></div><div><dt>TIME LIMIT</dt><dd>{Math.floor(mission.timeLimit / 60)}m {mission.timeLimit % 60}s</dd></div></dl>
        <div className="mission-reward"><strong>{mission.reward.toLocaleString()} CR <small>+ time bonus</small></strong><span>+{mission.xp} XP</span></div>
        {reason && <p className="eligibility"><Lock size={12} />{reason}</p>}
        <button className="primary-button" disabled={Boolean(reason) || Boolean(active)} onClick={() => {
          try { engine.acceptMission(mission.id, career); onClose(); } catch (failure) { setError(failure.message); }
        }}>Accept mission <ArrowRight size={16} /></button>
      </article>;
    })}</div>
    {error && <p className="inline-error" role="alert">{error}</p>}
    <p className="panel-footnote"><Star size={13} /> Stop in a marked zone and press F or the on-screen action. Mission timers freeze while paused. Recovering your vehicle or abandoning the job fails it without a reward.</p>
  </Modal>;
}

import { useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { ArrowRight, Check, Lock, RotateCw, Wrench } from 'lucide-react';
import { Modal } from './Menus.jsx';
import { VehicleModel } from '../../game/vehicle/VehicleModel.jsx';
import { VEHICLES, PAINTS } from '../../services/VehicleService.js';
import { vehiclePerformance, UPGRADE_TYPES, upgradePrice } from '../../services/VehiclePhysicsService.js';
import { levelFor } from '../../services/LevelService.js';
import { vehicleColor } from '../../services/VehicleGarageService.js';

function Stats({ vehicle, comparison }) {
  const specs = [
    ['Power', vehicle.hp.toFixed(vehicle.bicycle ? 2 : 0), 'hp', comparison?.hp.toFixed(0)],
    ['Torque', vehicle.torque.toFixed(0), 'Nm', comparison?.torque.toFixed(0)],
    ['Top speed', vehicle.maxSpeed.toFixed(0), 'km/h', comparison?.maxSpeed.toFixed(0)],
    ['0–100 km/h', vehicle.zeroToHundred?.toFixed(1) ?? 'N/A', 's', comparison?.zeroToHundred?.toFixed(1)],
    ['100–0 braking', vehicle.maxSpeed < 100 ? 'N/A' : vehicle.brakingDistance.toFixed(1), 'm', comparison?.brakingDistance.toFixed(1)],
    ['Handling / grip', vehicle.grip.toFixed(1), '', comparison?.grip.toFixed(1)],
    ['Steering', (vehicle.steering * 180 / Math.PI).toFixed(1), '°', comparison && (comparison.steering * 180 / Math.PI).toFixed(1)],
    ['Steering response', (1000 / vehicle.response).toFixed(0), 'ms', comparison && (1000 / comparison.response).toFixed(0)],
    ['Weight', vehicle.mass.toLocaleString(), 'kg'], ['Fuel tank', vehicle.fuel || 'Human', vehicle.fuel ? 'L' : 'power'],
    ['Drivetrain', vehicle.drivetrain, ''], ['Length / width', `${vehicle.length} / ${vehicle.width}`, 'm'],
    ['Centre of gravity', vehicle.centerOfGravity.toFixed(2), 'm', comparison?.centerOfGravity.toFixed(2)],
  ];
  return <div className="vehicle-specs">{specs.map(([label, value, unit, next]) => <div key={label}><span>{label}</span><strong>{value}{next && next !== value && <em> → {next}</em>} <small>{unit}</small></strong></div>)}</div>;
}
export function Garage({ engine, snapshot, onClose, onDrive }) {
  const [selected, setSelected] = useState(snapshot.player.selectedVehicle);
  const [category, setCategory] = useState('All');
  const [rotate, setRotate] = useState(true);
  const [error, setError] = useState('');
  const [upgrade, setUpgrade] = useState('engine');
  const vehicle = useMemo(() => vehiclePerformance(selected, snapshot.player.upgrades[selected]), [selected, snapshot.player.upgrades]);
  const owned = snapshot.player.owned.includes(selected);
  const unlocked = levelFor(snapshot.player.xp).level >= vehicle.level;
  const paintId = snapshot.player.paints[selected];
  const color = vehicleColor(snapshot.player, selected);
  const level = snapshot.player.upgrades[selected]?.[upgrade] ?? 0;
  const next = level < 3 ? vehiclePerformance(selected, { ...snapshot.player.upgrades[selected], [upgrade]: level + 1 }) : null;
  const action = (callback) => { try { callback(); setError(''); } catch (reason) { setError(reason.message); } };
  return <Modal title="Your collection." eyebrow="VEHICLE GARAGE / ALL SPECS ARE FICTIONAL GAME VALUES" onClose={onClose} className="wide-modal garage">
    <div className="panel-wallet">WALLET <strong>{snapshot.player.balance.toLocaleString()} CR</strong><span>LEVEL {snapshot.level.level}</span></div>
    <div className="filter-tabs">{['All', 'Cars', 'Commercial', 'Two-wheelers'].map((group) => <button key={group} className={category === group ? 'selected' : ''} onClick={() => setCategory(group)}>{group}</button>)}</div>
    <div className="garage-layout">
      <div className="vehicle-list">{VEHICLES.filter((v) => category === 'All' || v.group === category).map((v) => <button key={v.id} className={selected === v.id ? 'selected' : ''} onClick={() => { setSelected(v.id); setError(''); }}><div><strong>{v.name}</strong><small>{v.category}</small></div>{snapshot.player.owned.includes(v.id) ? <Check size={15} /> : <Lock size={14} />}</button>)}</div>
      <div className="garage-detail">
        <div className="vehicle-preview" aria-label={`3D preview of ${vehicle.name}`}>
          <Canvas camera={{ position: [9, 5, 10], fov: 42 }} dpr={[1, 1.5]}>
            <color attach="background" args={['#1e3037']} /><ambientLight intensity={2} /><directionalLight position={[5, 8, 5]} intensity={4} />
            <VehicleModel key={selected} vehicle={vehicle} color={color} />
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}><circleGeometry args={[9, 48]} /><meshStandardMaterial color="#314951" roughness={0.7} /></mesh>
            <gridHelper args={[18, 18, '#607d7d', '#3e555b']} />
            <OrbitControls makeDefault autoRotate={rotate} autoRotateSpeed={0.8} target={[0, vehicle.height * 0.45, 0]} minDistance={3} maxDistance={22} maxPolarAngle={Math.PI / 2 - 0.04} enablePan={false} />
          </Canvas>
          <button className="preview-rotate" aria-pressed={rotate} onClick={() => setRotate(!rotate)}><RotateCw size={15} /> {rotate ? 'Stop rotation' : 'Rotate preview'}</button>
          <span className="preview-hint">DRAG TO ORBIT · SCROLL TO ZOOM</span>
        </div>
        <div className="vehicle-heading"><div><span className="tiny-label">{vehicle.category.toUpperCase()}</span><h3>{vehicle.name}</h3></div><strong>{owned ? 'OWNED' : `${vehicle.price.toLocaleString()} CR`}<small>LEVEL {vehicle.level}{owned ? ` · VALUE ${vehicle.price.toLocaleString()} CR` : ''}</small></strong></div>
        <Stats vehicle={vehicle} comparison={owned ? next : null} />
        <div className="paint-picker">{PAINTS.map((paint) => <button key={paint.id} aria-label={`Paint ${paint.name}`} aria-pressed={paintId === paint.id} title={`${paint.name} · ${snapshot.player.ownedPaints.includes(paint.id) ? 'Owned' : `${paint.price} CR`}`} style={{ background: paint.color }} className={paintId === paint.id ? 'selected' : ''} disabled={!owned} onClick={() => action(() => engine.garageAction('paint', selected, paint.id))} />)}<span>Paints: 0–300 CR · one-time unlock</span></div>
        {owned && <div className="upgrade-row"><Wrench size={17} /><select aria-label="Upgrade category" value={upgrade} onChange={(e) => setUpgrade(e.target.value)}>{UPGRADE_TYPES.map((type) => <option key={type} value={type}>{type} · {snapshot.player.upgrades[selected]?.[type] ?? 0}/3</option>)}</select><button disabled={!next} onClick={() => action(() => engine.garageAction('upgrade', selected, upgrade))}>{next ? `Upgrade · ${upgradePrice(upgrade, level)} CR` : 'Max level'}</button></div>}
        {error && <p className="inline-error" role="alert">{error}</p>}
        {snapshot.mission && ['ACCEPTED', 'IN_PROGRESS'].includes(snapshot.mission.status) && <p className="inline-error">Finish or cancel your mission before changing vehicles.</p>}
        <div className="garage-actions"><button className="primary-button" onClick={() => action(() => engine.garageAction(owned ? 'select' : 'buy', selected))} disabled={!owned && !unlocked}>{owned ? snapshot.player.selectedVehicle === selected ? 'Selected for driving' : 'Select vehicle' : unlocked ? `Unlock · ${vehicle.price.toLocaleString()} CR` : `Requires level ${vehicle.level}`}<Check size={16} /></button><button onClick={() => action(() => { engine.startTestDrive(selected); onDrive(); })}>Test drive <ArrowRight size={15} /></button></div>
      </div>
    </div>
  </Modal>;
}

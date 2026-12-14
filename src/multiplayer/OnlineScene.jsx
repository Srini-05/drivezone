import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Vector3 } from 'three';
import { City } from '../game/environment/City.jsx';
import { TrafficFleet } from '../game/traffic/TrafficFleet.jsx';
import { AVATAR_COLORS } from './OnlineClient.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { useLoader } from '@react-three/fiber';
import { CHARACTER_MODELS } from '../services/NPCManager.js';
import { CharacterAnimationService } from '../services/CharacterAnimationService.js';

const parkedFleet = { traffic: [] };

function Avatar({ player, client }) {
  const root = useRef(), leftLeg = useRef(), rightLeg = useRef(), leftArm = useRef(), rightArm = useRef();
  useFrame(({ clock }) => {
    const pose = client.pose(player.sessionId);
    if (!root.current || !pose) return;
    root.current.position.set(pose.x, 0.15, pose.z);
    root.current.rotation.y = pose.yaw;
    const swing = pose.animation === 'idle' ? 0 : Math.sin(clock.elapsedTime * (pose.animation === 'run' ? 14 : 8)) * 0.6;
    leftLeg.current.rotation.x = swing; rightLeg.current.rotation.x = -swing;
    leftArm.current.rotation.x = -swing; rightArm.current.rotation.x = swing;
  });
  const color = AVATAR_COLORS[player.avatar];
  return <group ref={root}>
    <mesh position={[0, 1.08, 0]} castShadow><boxGeometry args={[0.58, 0.68, 0.32]} /><meshStandardMaterial color={color} /></mesh>
    <mesh position={[0, 1.62, 0]} castShadow><sphereGeometry args={[0.24, 12, 10]} /><meshStandardMaterial color="#c99470" /></mesh>
    <mesh position={[0, 1.65, -0.205]}><boxGeometry args={[0.28, 0.055, 0.08]} /><meshStandardMaterial color="#172b32" /></mesh>
    {[-1, 1].map((side) => <group key={side}>
      <group ref={side < 0 ? leftLeg : rightLeg} position={[side * 0.16, 0.78, 0]}>
        <mesh position={[0, -0.34, 0]} castShadow><boxGeometry args={[0.22, 0.68, 0.25]} /><meshStandardMaterial color="#283c48" /></mesh>
        <mesh position={[0, -0.7, -0.07]}><boxGeometry args={[0.24, 0.14, 0.4]} /><meshStandardMaterial color="#142630" /></mesh>
      </group>
      <group ref={side < 0 ? leftArm : rightArm} position={[side * 0.39, 1.35, 0]}>
        <mesh position={[0, -0.27, 0]} castShadow><boxGeometry args={[0.18, 0.56, 0.22]} /><meshStandardMaterial color={color} /></mesh>
      </group>
    </group>)}
  </group>;
}

function NameTags({ client, labels }) {
  const projected = useRef(new Vector3());
  useFrame(({ camera, size }) => {
    camera.updateMatrixWorld();
    for (const [id, element] of labels.current) {
      const pose = client.pose(id);
      if (!pose) { element.style.visibility = 'hidden'; continue; }
      projected.current.set(pose.x, 2.4, pose.z).project(camera);
      const visible = projected.current.z > -1 && projected.current.z < 1 && Math.abs(projected.current.x) < 1.2 && Math.abs(projected.current.y) < 1.2;
      element.style.visibility = visible ? 'visible' : 'hidden';
      element.style.transform = `translate(${(projected.current.x + 1) * size.width / 2}px, ${(1 - projected.current.y) * size.height / 2}px) translate(-50%, -50%)`;
    }
  });
  return null;
}

function FollowCamera({ client }) {
  const target = useRef(new Vector3());
  const initialized = useRef(false);
  useFrame(({ camera }, dt) => {
    const pose = client.pose(client.snapshot.sessionId);
    if (!pose) return;
    target.current.set(pose.x, 9, pose.z + 12);
    if (!initialized.current) { camera.position.copy(target.current); initialized.current = true; }
    camera.position.lerp(target.current, 1 - Math.exp(-8 * Math.min(dt, 0.1)));
    camera.lookAt(pose.x, 1.1, pose.z);
  });
  return null;
}
function GraphicsStatus({ onError }) {
  useEffect(() => {
    const canvas = document.querySelector('.online-world canvas');
    const lost = (event) => { event.preventDefault(); onError('Graphics context lost. Leave the city and reload to restore rendering.'); };
    canvas?.addEventListener('webglcontextlost', lost);
    return () => canvas?.removeEventListener('webglcontextlost', lost);
  }, [onError]);
  return null;
}

function SharedPedestrians({ npcs }) {
  const models = useLoader(GLTFLoader, CHARACTER_MODELS);
  const actors = useMemo(() => npcs.map((npc) => {
    const animation = new CharacterAnimationService(models[npc.variant ?? 0], 1.7, npcs.indexOf(npc) / 16);
    animation.model.position.set(npc.x, 0.1, npc.z);
    return { npcId: npc.id, actor: animation, elapsed: 0 };
  }), [models, npcs.length]);
  useEffect(() => () => actors.forEach(({ actor }) => actor.dispose()), [actors]);
  useFrame((_, dt) => {
    for (const entry of actors) {
      const npc = npcs.find((item) => item.id === entry.npcId);
      if (!npc) continue;
      entry.actor.model.position.set(npc.x, 0.1, npc.z);
      entry.actor.model.rotation.y = npc.yaw;
      entry.elapsed += dt;
      if (entry.elapsed >= 1 / 30) {
        entry.actor.update(entry.elapsed, npc.animation === 'idle' ? 0 : 1.35);
        entry.elapsed = 0;
      }
    }
  });
  return <group>{actors.map(({ npcId, actor }) => <primitive key={npcId} object={actor.model} />)}</group>;
}

function SharedEvents({ events }) {
  return <group>{events.map((event) => <group key={event.id} position={[event.x, 0.25, event.z]}>
    <mesh position={[0, 0.6, 0]}><sphereGeometry args={[0.55, 12, 8]} /><meshStandardMaterial color="#ed8b45" emissive="#9b3f24" emissiveIntensity={0.7} /></mesh>
    <pointLight color="#f0a05f" intensity={1.5} distance={12} />
  </group>)}</group>;
}

export function OnlineScene({ client, snapshot, onError }) {
  const labels = useRef(new Map());
  const players = snapshot.players.filter((player) => snapshot.nearby.includes(player.sessionId));
  const trafficEngine = useMemo(() => ({ traffic: snapshot.traffic.map((car) => ({
    x: car.x, z: car.z, yaw: car.yaw, width: car.model === 'bus' ? 2.5 : 1.9,
    length: car.model === 'bus' ? 10 : car.model === 'truck' ? 7 : 4.3,
    height: car.model === 'bus' ? 2.8 : 1.5, model: car.model, color: car.color,
  })) }), [snapshot.traffic]);
  return <div className="online-world"><Canvas dpr={[1, 1.5]} camera={{ position: [-4.5, 9, 74], fov: 55, far: 700 }}>
    <color attach="background" args={['#bbd4d8']} /><fog attach="fog" args={['#bbd4d8', 80, 240]} />
    <hemisphereLight args={['#d3eafa', '#7a8262', 2.4]} /><directionalLight position={[-35, 65, -25]} intensity={3} />
    <City mode="online" />
    <TrafficFleet engine={trafficEngine} />
    {snapshot.npcs.length > 0 && <SharedPedestrians npcs={snapshot.npcs} />}
    <SharedEvents events={snapshot.events} />
    {players.map((player) => <Avatar key={player.sessionId} player={player} client={client} />)}
    <FollowCamera client={client} /><NameTags client={client} labels={labels} /><GraphicsStatus onError={onError} />
  </Canvas><div className="online-tags">{players.map((player) =>
    <span key={player.sessionId} ref={(element) => { if (element) labels.current.set(player.sessionId, element); else labels.current.delete(player.sessionId); }}
      className={`online-name ${player.sessionId === snapshot.sessionId ? 'self' : ''}`} data-avatar-id={player.id}>
      {player.username}{player.sessionId === snapshot.sessionId ? ' (you)' : ''}{!player.connected ? ' · reconnecting' : ''}
    </span>)}</div></div>;
}

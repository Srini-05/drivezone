import { Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Sky } from '@react-three/drei';
import { ACESFilmicToneMapping, Object3D } from 'three';
import { VehicleModel } from '../vehicle/VehicleModel.jsx';
import { City } from '../environment/City.jsx';
import { TrafficFleet } from '../traffic/TrafficFleet.jsx';
import { CameraRig } from '../camera/CameraRig.js';
import { FIXED_STEP } from '../physics/Simulation.js';
import { input } from './input.js';
import { Regions } from '../environment/Regions.jsx';
import { RouteMarkers } from '../environment/RouteMarkers.jsx';
import { roadHeight } from '../../services/MapService.js';
import { MissionObjects } from '../modes/MissionObjects.jsx';
import { TrafficSignals } from '../traffic/TrafficSignals.jsx';
import { PedestrianPopulation } from '../npc/PedestrianPopulation.jsx';

function CityEvents({ events = [] }) {
  return <group name="city-events">{events.map((event) => <group key={event.id} position={[event.x, 0.45, event.z]}>
    <mesh position={[0, 0.8, 0]} castShadow>
      <octahedronGeometry args={[0.55, 0]} />
      <meshStandardMaterial color={event.type === 'minor-collision' ? '#d9a54f' : '#ed7454'} emissive="#783629" emissiveIntensity={0.8} />
    </mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.42, 0]}>
      <ringGeometry args={[2.8, 3.15, 24]} />
      <meshBasicMaterial color="#e8a15b" transparent opacity={0.55} />
    </mesh>
  </group>)}</group>;
}

function Scene({ engine, audio, snapshot, onReady }) {
  const car = useRef();
  const sun = useRef();
  const cameraRig = useMemo(() => new CameraRig(), []);
  const sunTarget = useMemo(() => new Object3D(), []);
  useEffect(() => { onReady(); }, [onReady]);
  useFrame(({ camera }, dt) => {
    const controls = input.read();
    engine.advance(dt, controls);
    const blend = engine.status === 'playing' ? Math.max(0, engine.accumulator / FIXED_STEP) : 1;
    const yawDelta = Math.atan2(Math.sin(engine.yaw - engine.previous.yaw), Math.cos(engine.yaw - engine.previous.yaw));
    const pose = engine.status === 'home' ? { x: 35, z: 62, yaw: -0.12 } : {
      x: engine.previous.x + (engine.position.x - engine.previous.x) * blend,
      z: engine.previous.z + (engine.position.z - engine.previous.z) * blend,
      yaw: engine.previous.yaw + yawDelta * blend,
    };
    if (car.current) {
      car.current.root.position.set(pose.x, roadHeight(pose.x, pose.z) + 0.08, pose.z);
      car.current.root.rotation.order = 'YXZ';
      car.current.root.rotation.y = pose.yaw;
      const fx = -Math.sin(pose.yaw), fz = -Math.cos(pose.yaw);
      car.current.root.rotation.x = Math.atan2(roadHeight(pose.x + fx * 1.5, pose.z + fz * 1.5) - roadHeight(pose.x - fx * 1.5, pose.z - fz * 1.5), 3);
      car.current.animate(engine.steering, engine.wheelSpin, controls.brake || controls.handbrake, engine.speed);
    }
    cameraRig.update(camera, engine, pose, Math.min(dt, 0.1));
    const elevation = roadHeight(pose.x, pose.z);
    sun.current.position.set(pose.x - 35, elevation + 65, pose.z - 25);
    sunTarget.position.set(pose.x, elevation, pose.z);
    sunTarget.updateMatrixWorld();
    audio.update(engine, controls);
  }, -1);
  return <>
    <color attach="background" args={['#bbd4d8']} />
    <fog attach="fog" args={['#bbd4d8', 110, snapshot.settings.quality === 'high' ? 420 : 270]} />
    <Sky distance={450000} sunPosition={[-35, 65, -25]} inclination={0.5} azimuth={0.25} turbidity={5} rayleigh={0.55} />
    <hemisphereLight args={['#d3eafa', '#7a8262', 2.4]} />
    <ambientLight intensity={0.35} />
    <primitive object={sunTarget} />
    <directionalLight ref={sun} target={sunTarget} intensity={3.2} color="#fff0cd"
      castShadow={snapshot.settings.quality === 'high'}
      shadow-mapSize={[2048, 2048]} shadow-camera-left={-65} shadow-camera-right={65}
      shadow-camera-top={65} shadow-camera-bottom={-65} shadow-camera-near={1} shadow-camera-far={170}
      shadow-normalBias={0.04} shadow-bias={-0.0001} />
    <City mode={snapshot.mode === 'missionParking' || snapshot.mission?.category === 'parking' ? 'parking' : snapshot.mode} />
    <Regions />
    <RouteMarkers navigation={snapshot.navigation} />
    <MissionObjects mission={snapshot.mission} />
    <TrafficFleet engine={engine} />
    <PedestrianPopulation engine={engine} quality={snapshot.settings.quality} />
    <VehicleModel key={snapshot.vehicle.id} ref={car} vehicle={snapshot.vehicle} color={snapshot.color} cockpit={snapshot.cameraMode === 1 && snapshot.status !== 'home'} />
    <TrafficSignals engine={engine} />
    <CityEvents events={snapshot.cityEvents} />
  </>;
}

export function GameScene(props) {
  return <Canvas className="game-canvas" shadows={props.snapshot.settings.quality === 'high'}
    dpr={props.snapshot.settings.quality === 'high' ? [1, 1.5] : 1}
    camera={{ position: [-3, 4, 53], fov: 58, near: 0.08, far: 1400 }}
    gl={{ antialias: true, alpha: false, powerPreference: 'high-performance', toneMapping: ACESFilmicToneMapping }}
    onCreated={({ gl }) => {
      gl.domElement.addEventListener('webglcontextlost', (event) => {
        event.preventDefault();
        props.engine.pause();
        props.onGraphicsError('The graphics context was lost. Reload the page to restore the city.');
      });
    }}>
    <Suspense fallback={null}><Scene {...props} /></Suspense>
  </Canvas>;
}

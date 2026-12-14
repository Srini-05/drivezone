import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, Object3D } from 'three';
import { SIGNALS, trafficLight } from '../../services/TrafficService.js';
import { Instances } from '../environment/City.jsx';

const colors = { red: '#ed5d47', amber: '#f0bf51', green: '#81e594' };
export function TrafficSignals({ engine }) {
  const bulbs = useRef(), lastPhase = useRef('');
  const data = useMemo(() => {
    const poles = [], housings = [], lights = [];
    for (const signal of SIGNALS) for (const direction of [
      { dx: -11, dz: 11, nx: 0, nz: 1, axis: 'z' }, { dx: 11, dz: -11, nx: 0, nz: -1, axis: 'z' },
      { dx: -11, dz: -11, nx: -1, nz: 0, axis: 'x' }, { dx: 11, dz: 11, nx: 1, nz: 0, axis: 'x' },
    ]) {
      const x = signal.x + direction.dx, z = signal.z + direction.dz;
      poles.push({ x, z, y: 2.2, w: 0.13, h: 4.4, d: 0.13, color: '#4b6063' });
      housings.push({ x, z, y: 4.15, w: direction.axis === 'x' ? 0.35 : 0.5, h: 1.25, d: direction.axis === 'x' ? 0.5 : 0.35, color: '#243941' });
      ['red', 'amber', 'green'].forEach((color, i) => lights.push({ x: x + direction.nx * 0.21, z: z + direction.nz * 0.21, y: 4.55 - i * 0.4, axis: direction.axis, color,
        pedestrians: Math.abs(signal.x) <= 90 && Math.abs(signal.z) <= 90 }));
    }
    return { poles, housings, lights, transform: new Object3D(), color: new Color() };
  }, []);
  useLayoutEffect(() => {
    data.lights.forEach((light, i) => {
      data.transform.position.set(light.x, light.y, light.z);
      data.transform.updateMatrix();
      bulbs.current.setMatrixAt(i, data.transform.matrix);
    });
    bulbs.current.instanceMatrix.needsUpdate = true;
    bulbs.current.computeBoundingSphere();
  }, [data]);
  useFrame(() => {
    const phase = [false, true].map((pedestrians) => `${trafficLight('x', engine.time, pedestrians)}/${trafficLight('z', engine.time, pedestrians)}`).join('/');
    if (phase === lastPhase.current) return;
    data.lights.forEach((light, i) => {
      const lit = trafficLight(light.axis, engine.time, light.pedestrians) === light.color;
      bulbs.current.setColorAt(i, data.color.set(lit ? colors[light.color] : '#283c3a'));
    });
    bulbs.current.instanceColor.needsUpdate = true;
    lastPhase.current = phase;
  });
  return <group><Instances items={data.poles} /><Instances items={data.housings} /><instancedMesh ref={bulbs} args={[undefined, undefined, data.lights.length]}><sphereGeometry args={[0.14, 8, 6]} /><meshBasicMaterial toneMapped={false} /></instancedMesh></group>;
}

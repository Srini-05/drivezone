import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, Matrix4, Object3D } from 'three';
import { parkedCars } from '../environment/world.js';
import { roadHeight } from '../../services/MapService.js';

const parts = [
  { at: [0, 0.65, 0], size: [1.9, 0.65, 4.3], color: null },
  { at: [0, 1.15, 0.12], size: [1.58, 0.6, 1.9], color: '#294450' },
  { at: [0, 1.49, 0.15], size: [1.6, 0.08, 1.7], color: null },
  { at: [0, 0.42, -2.15], size: [1.85, 0.14, 0.14], color: '#26343a' },
  { at: [0, 0.42, 2.15], size: [1.85, 0.14, 0.14], color: '#26343a' },
  { at: [0, 0.83, -2.16], size: [1.55, 0.08, 0.025], color: '#edf5dc' },
  { at: [0, 0.83, 2.16], size: [1.55, 0.08, 0.025], color: '#bb4d40' },
  ...[-0.95, 0.95].flatMap((x) => [-1.3, 1.3].map((z) => ({ at: [x, 0.4, z], size: [0.33, 0.77, 0.77], color: '#20282c', wheel: true }))),
  ...[-1.4, -0.7, 0, 0.7, 1.4].map((z) => ({ at: [0, 1.17, z], size: [1.94, 0.54, 0.06], color: null, only: 'bus' })),
  { at: [0, 1.06, 0.6], size: [1.9, 0.86, 2.75], color: '#b8c1be', only: 'truck' },
];

export function TrafficFleet({ engine }) {
  const refs = useRef([]);
  const work = useMemo(() => ({ car: new Object3D(), part: new Object3D(), matrix: new Matrix4(), color: new Color() }), []);
  useFrame(() => {
    const fleet = [...engine.traffic, ...parkedCars];
    fleet.forEach((car, i) => {
      work.car.position.set(car.x, roadHeight(car.x, car.z), car.z);
      work.car.rotation.set(0, car.yaw, 0);
      work.car.scale.set((car.width ?? 1.9) / 1.9, (car.height ?? 1.5) / 1.5, (car.length ?? 4.3) / 4.3);
      work.car.updateMatrix();
      parts.forEach((part, j) => {
        const mesh = refs.current[j];
        work.part.position.set(...part.at);
        work.part.scale.set(...part.size);
        if (car.model === 'bus' && j === 0) { work.part.position.y = 0.85; work.part.scale.set(1.9, 1.2, 4.3); }
        if (car.model === 'bus' && j === 1) { work.part.position.set(0, 1.17, 0); work.part.scale.set(1.92, 0.54, 3.8); }
        if (car.model === 'truck' && j === 1) { work.part.position.z = -1.5; work.part.scale.z = 0.9; }
        if (part.only && part.only !== car.model) work.part.scale.setScalar(0);
        work.part.rotation.set(0, 0, part.wheel ? Math.PI / 2 : 0);
        if (part.wheel) work.part.scale.set(part.size[1], part.size[0], part.size[2]);
        work.part.updateMatrix();
        work.matrix.multiplyMatrices(work.car.matrix, work.part.matrix);
        mesh.setMatrixAt(i, work.matrix);
        mesh.setColorAt(i, work.color.set(part.color ?? car.color));
      });
    });
    refs.current.forEach((mesh) => {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    });
  });
  return <group>{parts.map((part, j) => <instancedMesh key={j} ref={(node) => { refs.current[j] = node; }} args={[undefined, undefined, engine.traffic.length + parkedCars.length]} frustumCulled={false} castShadow>
    {part.wheel ? <cylinderGeometry args={[0.5, 0.5, 1, 12]} /> : <boxGeometry />}
    <meshStandardMaterial roughness={part.wheel ? 0.9 : 0.35} metalness={part.wheel ? 0 : 0.35} />
  </instancedMesh>)}</group>;
}

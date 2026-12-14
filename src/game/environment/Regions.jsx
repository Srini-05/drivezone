import { useMemo, useEffect } from 'react';
import { BufferGeometry, Float32BufferAttribute } from 'three';
import { Instances } from './City.jsx';
import { roads, MAPS, PLACES, roadHeight } from '../../services/MapService.js';
import { RoadSign } from './City.jsx';

const box = (x, y, z, w, h, d, color, yaw = 0) => ({ x, y, z, w, h, d, color, yaw });
export function Regions() {
  const geometry = useMemo(() => {
    const asphalt = [], paint = [], soil = [], trunks = [], crowns = [], lights = [], details = [];
    for (const map of MAPS.filter((m) => ['village', 'countryside', 'industrial', 'mountain'].includes(m.id))) {
      soil.push(box(map.x, -0.23, map.z, map.bounds[2], 0.3, map.bounds[3], map.id === 'industrial' ? '#98988a' : map.id === 'mountain' ? '#899279' : '#8b9f63'));
    }
    for (const segment of roads.filter((r) => !['city', 'parking', 'highway'].includes(r.region))) {
      const dx = segment.b.x - segment.a.x, dz = segment.b.z - segment.a.z;
      const length = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz);
      const slope = Math.atan2(segment.b.y - segment.a.y, length);
      const mid = { x: (segment.a.x + segment.b.x) / 2, z: (segment.a.z + segment.b.z) / 2, y: (segment.a.y + segment.b.y) / 2 };
      asphalt.push({ ...box(mid.x, mid.y - 0.02, mid.z, segment.width, 0.12, Math.hypot(length, segment.b.y - segment.a.y), '#455256', yaw), pitch: -slope });
      soil.push(box(mid.x, -0.18, mid.z, segment.width + 12, 0.22, length + 14, '#8f9e78', yaw));
      for (let d = 8; d < length - 8; d += 12) {
        const t = d / length, x = segment.a.x + dx * t, z = segment.a.z + dz * t, y = segment.a.y + (segment.b.y - segment.a.y) * t;
        paint.push({ ...box(x, y + 0.052, z, 0.18, 0.025, 5, '#e6d895', yaw), pitch: -slope });
      }
      for (let d = 25; d < length - 20; d += 70) {
        const t = d / length, x = segment.a.x + dx * t, z = segment.a.z + dz * t, y = segment.a.y + (segment.b.y - segment.a.y) * t;
        const rx = Math.cos(yaw), rz = -Math.sin(yaw);
        lights.push(box(x + rx * 11, y + 3.5, z + rz * 11, 0.15, 7, 0.15, '#536466'));
        details.push(box(x + rx * 10, y + 7, z + rz * 10, 2, 0.12, 0.3, '#e6e2bd', yaw));
        for (const side of [-1, 1]) {
          const tx = x + rx * 17 * side, tz = z + rz * 17 * side, ty = roadHeight(tx, tz);
          trunks.push(box(tx, ty + 1.5, tz, 0.45, 3, 0.45, '#736654'));
          crowns.push(box(tx, ty + 4.1, tz, 4, 5, 4, segment.region === 'coastal' ? '#6f8b57' : '#5c7e4f'));
        }
        if (segment.region === 'mountain' && y > 3) details.push(box(x, y / 2 - 0.1, z, 1.2, y, 1.2, '#8a9290'));
      }
      if (segment.region === 'mountain') {
        for (const side of [-1, 1]) {
          details.push({ ...box(mid.x + Math.cos(yaw) * side * 9.2, mid.y + 0.65, mid.z - Math.sin(yaw) * side * 9.2, 0.22, 1.2, length - 25, '#b3b7a2', yaw), pitch: -slope });
        }
      }
    }
    for (const map of MAPS.filter((m) => m.id !== 'city')) {
      const x = map.id === 'highway' ? 250 : map.id === 'mountain' ? -907 : map.x + 25;
      const z = map.id === 'mountain' ? -640 : map.z + 25, y = roadHeight(x, z);
      asphalt.push(box(x, y - 0.01, z, 31, 0.1, 20, '#667470'));
      asphalt.push(box(x - 14, y, z, 28, 0.09, 10, '#667470'));
      for (let dx = -10; dx <= 10; dx += 5) paint.push(box(x + dx, y + 0.06, z - 3, 0.13, 0.02, 7, '#d8ded0'));
      paint.push(box(x, y + 0.06, z - 6.5, 20, 0.02, 0.13, '#d8ded0'));
    }
    for (let x = -790; x < -420; x += 30) {
      for (const z of [-740, -680, -560, -490]) {
        if ([-600, -780, -420].some((r) => Math.abs(x - r) < 16)) continue;
        details.push(box(x, 0.08, z, 2, 0.2, 35, '#648b46'));
      }
    }
    return { asphalt, paint, soil, trunks, crowns, lights, details };
  }, []);
  return <group>
    <MountainTerrain />
    <Instances items={geometry.soil} />
    <Instances items={geometry.asphalt} />
    <Instances items={geometry.paint} />
    <Instances items={geometry.lights} />
    <Instances items={geometry.details} />
    <Instances items={geometry.trunks} shape="cylinder" />
    <Instances items={geometry.crowns} shape="tree" castShadow />
    {PLACES.filter((p) => p.region !== 'city').map((place) => <RoadSign key={place.id} position={[place.x + 12, roadHeight(place.x, place.z) + 4.5, place.z]} title={place.name.toUpperCase().slice(0, 21)} subtitle={place.kind.toUpperCase()} width={7} />)}
    {[-1350, -1160, -1010].map((x, i) => <mesh key={x} position={[x, 18, -1120 - i * 12]} castShadow><coneGeometry args={[100, 120 + i * 20, 7]} /><meshStandardMaterial color={['#809075', '#788b78', '#8c9c88'][i]} /></mesh>)}
    <group position={[-1290, 48, -1043]}><mesh position={[0, 3, 0]} castShadow><boxGeometry args={[15, 6, 10]} /><meshStandardMaterial color="#c5ae89" /></mesh><mesh position={[0, 8, 0]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[11, 5, 4]} /><meshStandardMaterial color="#947461" /></mesh></group>
    <RoadSign position={[101, 4, 149]} title="MYLAI" subtitle="TEMPLE STREET / KEEP LEFT" width={5} />
  </group>;
}

function MountainTerrain() {
  const terrain = useMemo(() => {
    const geometry = new BufferGeometry(), positions = [], indices = [];
    const cols = 62, rows = 60;
    for (let z = 0; z <= rows; z++) for (let x = 0; x <= cols; x++) {
      const wx = -1450 + x * 10, wz = -1100 + z * 10;
      positions.push(wx, roadHeight(wx, wz) - 0.18, wz);
    }
    for (let z = 0; z < rows; z++) for (let x = 0; x < cols; x++) {
      const a = z * (cols + 1) + x, b = a + cols + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices); geometry.computeVertexNormals();
    return geometry;
  }, []);
  useEffect(() => () => terrain.dispose(), [terrain]);
  return <mesh geometry={terrain} receiveShadow><meshStandardMaterial color="#7f9273" roughness={1} /></mesh>;
}

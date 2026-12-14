import { roadHeight } from '../../services/MapService.js';

export function MissionObjects({ mission }) {
  if (!mission || !['ACCEPTED', 'IN_PROGRESS'].includes(mission.status)) return null;
  if (mission.category === 'collection') return <group>{mission.items.map((point, i) => mission.collected.includes(i) ? null : <group key={i} position={[point.x, roadHeight(point.x, point.z), point.z]}>
    <mesh position={[0, 1.25, 0]} rotation={[0, Math.PI / 4, 0]}><octahedronGeometry args={[0.8]} /><meshStandardMaterial color="#efd272" emissive="#d2a52b" emissiveIntensity={0.4} metalness={0.6} roughness={0.25} /></mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.1, 0]}><ringGeometry args={[1.3, 1.5, 20]} /><meshBasicMaterial color="#efd272" /></mesh>
  </group>)}</group>;
  if (mission.stage !== 'pickup') return null;
  const point = mission.target;
  return <group position={[point.x, roadHeight(point.x, point.z), point.z]}>
    {mission.category === 'passenger' ? <group position={[2.7, 0, 0]}>
      <mesh position={[0, 1.7, 0]}><sphereGeometry args={[0.2, 10, 8]} /><meshStandardMaterial color="#b48560" /></mesh>
      <mesh position={[0, 1.1, 0]}><boxGeometry args={[0.46, 0.8, 0.25]} /><meshStandardMaterial color="#62a5b2" /></mesh>
      {[-0.13, 0.13].map((x) => <mesh key={x} position={[x, 0.35, 0]}><boxGeometry args={[0.16, 0.7, 0.2]} /><meshStandardMaterial color="#314852" /></mesh>)}
    </group> : <group position={[2.5, 0.55, 0]}><mesh castShadow><boxGeometry args={mission.category === 'cargo' ? [1.5, 1.1, 1.7] : [0.65, 0.65, 0.65]} /><meshStandardMaterial color="#c4a376" /></mesh><mesh position={[0, 0.01, 0]}><boxGeometry args={[0.12, mission.category === 'cargo' ? 1.12 : 0.67, mission.category === 'cargo' ? 1.72 : 0.67]} /><meshStandardMaterial color="#e8d5aa" /></mesh></group>}
  </group>;
}

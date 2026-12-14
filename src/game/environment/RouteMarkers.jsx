import { useMemo } from 'react';
import { Instances } from './City.jsx';

export function RouteMarkers({ navigation }) {
  const markers = useMemo(() => {
    if (!navigation.enabled) return [];
    const result = [];
    for (let i = 1; i < navigation.points.length; i++) {
      const a = navigation.points[i - 1], b = navigation.points[i];
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      for (let d = 0; d < length; d += 6) {
        const t = d / Math.max(length, 0.001);
        result.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, y: a.y + (b.y - a.y) * t + 0.15, w: 0.45, h: 0.045, d: 2.3, yaw: Math.atan2(b.x - a.x, b.z - a.z), color: '#c6f777' });
      }
    }
    return result;
  }, [navigation.enabled, navigation.points]);
  const destination = navigation.destination;
  return <group>
    {markers.length > 0 && <Instances key={markers.length} items={markers} />}
    {destination && navigation.enabled && <group position={[destination.x, destination.y, destination.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.2, 0]}><ringGeometry args={[3.5, 4, 32]} /><meshBasicMaterial color="#d0f57a" transparent opacity={0.8} /></mesh>
      <mesh position={[0, 4.5, 0]}><cylinderGeometry args={[0.18, 0.18, 9, 8]} /><meshBasicMaterial color="#d0f57a" transparent opacity={0.3} depthWrite={false} /></mesh>
      <mesh position={[0, 9, 0]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[1.3, 2, 4]} /><meshBasicMaterial color="#d0f57a" /></mesh>
    </group>}
  </group>;
}

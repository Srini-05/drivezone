import { PARKING } from '../environment/world.js';

export function parkingEvaluation(position, yaw, speed, vehicle = { width: 1.9, length: 4.3 }) {
  const angle = Math.abs(Math.atan2(Math.sin(yaw - PARKING.yaw), Math.cos(yaw - PARKING.yaw)));
  const dx = Math.abs(position.x - PARKING.x);
  const dz = Math.abs(position.z - PARKING.z);
  const halfWidth = Math.abs(Math.cos(angle)) * vehicle.width / 2 + Math.abs(Math.sin(angle)) * vehicle.length / 2;
  const halfLength = Math.abs(Math.cos(angle)) * vehicle.length / 2 + Math.abs(Math.sin(angle)) * vehicle.width / 2;
  const inside = dx + halfWidth <= PARKING.width / 2 && dz + halfLength <= PARKING.length / 2;
  return {
    valid: inside && angle < 0.18 && Math.abs(speed) < 0.2,
    accuracy: Math.round(Math.max(0, 1 - dx * 0.35 - dz * 0.12 - angle) * 100),
  };
}

export function scoreFor(mode, distance, collisions) {
  return Math.max(0, Math.floor(distance * (mode === 'highway' ? 5 : 2)) - collisions * 100);
}

import { getVehicle } from './VehicleService.js';

export const UPGRADE_TYPES = ['engine', 'brakes', 'tires', 'suspension', 'handling', 'acceleration'];
export function upgradePrice(type, level) {
  if (!UPGRADE_TYPES.includes(type) || !Number.isInteger(level) || level < 0 || level >= 3) throw new Error('This upgrade is unavailable.');
  return (type === 'engine' ? 600 : 350) * (level + 1);
}
export function vehiclePerformance(id, upgrades = {}) {
  const base = getVehicle(id);
  const level = (type) => upgrades[type] ?? 0;
  const vehicle = {
    ...base,
    hp: base.hp * (1 + level('engine') * 0.08),
    torque: base.torque * (1 + level('engine') * 0.08),
    maxSpeed: base.maxSpeed * (1 + level('engine') * 0.045),
    acceleration: base.acceleration * (1 + level('acceleration') * 0.09 + level('engine') * 0.035),
    braking: base.braking * (1 + level('brakes') * 0.1),
    grip: base.grip * (1 + level('tires') * 0.1 + level('suspension') * 0.045),
    steering: base.steering * (1 + level('handling') * 0.055),
    centerOfGravity: base.centerOfGravity * (1 - level('suspension') * 0.05),
    response: 7 * (1 + level('handling') * 0.12),
    offroad: Math.min(0.9, base.offroad + level('suspension') * 0.04 + level('tires') * 0.025),
  };
  vehicle.zeroToHundred = vehicle.maxSpeed < 100 ? null : 27.778 / (vehicle.acceleration * 0.91);
  vehicle.brakingDistance = 27.778 ** 2 / (2 * vehicle.braking);
  return vehicle;
}

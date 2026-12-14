import { getVehicle, PAINTS } from './VehicleService.js';
import { levelFor } from './LevelService.js';
import { upgradePrice } from './VehiclePhysicsService.js';
import { transact } from './RewardService.js';
import { activity } from './PlayerProfileService.js';

export function buyVehicle(player, id) {
  const vehicle = getVehicle(id);
  if (player.owned.includes(id)) throw new Error('You already own this vehicle.');
  if (levelFor(player.xp).level < vehicle.level) throw new Error(`Reach level ${vehicle.level} to unlock this vehicle.`);
  if (vehicle.price) transact(player, -vehicle.price, `Purchased ${vehicle.name}`);
  player.owned.push(id);
  activity(player, `Added ${vehicle.name} to the garage`);
}
export function selectVehicle(player, id) {
  getVehicle(id);
  if (!player.owned.includes(id)) throw new Error('Unlock this vehicle before selecting it.');
  player.selectedVehicle = id;
}
export function applyPaint(player, id, paintId) {
  if (!player.owned.includes(id)) throw new Error('You can only paint owned vehicles.');
  const paint = PAINTS.find((p) => p.id === paintId);
  if (!paint) throw new Error('Unknown paint.');
  if (!player.ownedPaints.includes(paintId)) {
    transact(player, -paint.price, `Paint: ${paint.name}`);
    player.ownedPaints.push(paintId);
  }
  player.paints[id] = paintId;
}
export function upgradeVehicle(player, id, type) {
  if (!player.owned.includes(id)) throw new Error('You can only upgrade owned vehicles.');
  const current = player.upgrades[id]?.[type] ?? 0;
  const cost = upgradePrice(type, current);
  transact(player, -cost, `${getVehicle(id).name}: ${type} ${current + 1}`);
  player.upgrades[id] ??= {};
  player.upgrades[id][type] = current + 1;
}

export function vehicleColor(player, id) {
  const paint = player.paints[id];
  return paint ? PAINTS.find((item) => item.id === paint).color : getVehicle(id).color;
}

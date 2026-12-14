import { VEHICLES, PAINTS } from './VehicleService.js';
import { UPGRADE_TYPES } from './VehiclePhysicsService.js';
import { levelFor, ROUNDS } from './LevelService.js';

export const MAP_IDS = ['city', 'highway', 'village', 'mountain', 'countryside', 'industrial', 'coastal'];
export function createPlayer() {
  return {
    name: 'Driver', xp: 0, balance: 3500, totalEarnings: 3500, totalSpending: 0,
    owned: ['volt', 'mountainbike'], selectedVehicle: 'volt', selectedMap: 'city',
    paints: { volt: 'lime', mountainbike: 'lime' }, ownedPaints: ['lime'], upgrades: {},
    missionsCompleted: 0, completed: [], missionBests: {}, achievements: [],
    discoveries: [], safeDistance: 0, rewardSequence: 0,
    transactions: [{ id: 0, label: 'Welcome to DriveZone', amount: 3500, time: 0 }],
    activities: [], challengeBests: {}, activeJob: null,
  };
}

const number = (value, max = 1e12) => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= max;
const list = (value, allowed) => Array.isArray(value) && value.length <= 1000 && value.every((x) => typeof x === 'string' && x.length <= 80 && (!allowed || allowed.includes(x)));
export function validatePlayer(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid player profile.');
  const base = createPlayer();
  const player = { ...base, ...value };
  const ids = VEHICLES.map((v) => v.id), paints = PAINTS.map((p) => p.id);
  if (typeof player.name !== 'string' || !player.name.trim() || player.name.length > 24) throw new Error('Player name must contain 1–24 characters.');
  for (const key of ['xp', 'balance', 'totalEarnings', 'totalSpending', 'missionsCompleted', 'safeDistance', 'rewardSequence']) {
    if (!number(player[key]) || (key !== 'safeDistance' && !Number.isInteger(player[key]))) throw new Error(`Invalid profile field: ${key}`);
  }
  if (!list(player.owned, ids) || !player.owned.includes('volt') || !player.owned.includes(player.selectedVehicle)) throw new Error('Invalid vehicle ownership.');
  if (!MAP_IDS.includes(player.selectedMap)) throw new Error('Invalid selected map.');
  if (!list(player.ownedPaints, paints) || !player.ownedPaints.includes('lime')) throw new Error('Invalid paint collection.');
  for (const key of ['completed', 'achievements', 'discoveries']) if (!list(player[key])) throw new Error(`Invalid ${key}.`);
  for (const key of ['paints', 'upgrades', 'missionBests', 'challengeBests']) {
    if (!player[key] || typeof player[key] !== 'object' || Array.isArray(player[key]) || Object.keys(player[key]).length > 1000) throw new Error(`Invalid ${key}.`);
  }
  for (const [id, paint] of Object.entries(player.paints)) if (!ids.includes(id) || !player.ownedPaints.includes(paint)) throw new Error('Invalid saved paint.');
  for (const [id, levels] of Object.entries(player.upgrades)) {
    if (!player.owned.includes(id) || !levels || typeof levels !== 'object' || Array.isArray(levels)) throw new Error('Invalid vehicle upgrades.');
    for (const [type, amount] of Object.entries(levels)) {
      if (!UPGRADE_TYPES.includes(type) || !Number.isInteger(amount) || amount < 0 || amount > 3) throw new Error('Invalid upgrade level.');
    }
  }
  for (const scores of [player.missionBests, player.challengeBests]) {
    for (const score of Object.values(scores)) if (!number(score)) throw new Error('Invalid saved score.');
  }
  if (!Array.isArray(player.transactions) || player.transactions.length > 30 || !player.transactions.every((item) => item && number(item.id) && typeof item.label === 'string' && item.label.length <= 100 && Number.isInteger(item.amount) && Math.abs(item.amount) <= 1e12 && number(item.time, 8.64e15))) throw new Error('Invalid wallet history.');
  if (!Array.isArray(player.activities) || player.activities.length > 30 || !player.activities.every((item) => item && typeof item.text === 'string' && item.text.length <= 180 && number(item.time, 8.64e15))) throw new Error('Invalid activity history.');
  if (player.activeJob !== null) {
    const job = player.activeJob, run = job?.runtime;
    if (!job || typeof job.id !== 'string' || !/^(open|r[1-5])-(passenger|package|collection|timed|parking|cargo)$/.test(job.id) ||
      !['career', 'passenger', 'package', 'collection', 'timed', 'missionParking', 'cargo'].includes(job.mode) ||
      !player.owned.includes(job.vehicleId) || !job.position || ![job.position.x, job.position.z, job.yaw].every((n) => Number.isFinite(n) && Math.abs(n) < 10000) ||
      !run || !['ACCEPTED', 'IN_PROGRESS'].includes(run.status) || !['pickup', 'delivery', 'collection', 'timed', 'parking'].includes(run.stage) ||
      !number(run.elapsed, 1200) || !number(run.damage, 100) || !number(run.contacts, 100000) || !Number.isInteger(run.stopIndex) || run.stopIndex < 0 || run.stopIndex > 2 ||
      !Array.isArray(run.collected) || run.collected.length > 4 || !run.collected.every((i) => Number.isInteger(i) && i >= 0 && i < 4) || run.hold !== 0) throw new Error('Invalid saved mission.');
    const [round, category] = job.id.split('-');
    const allowedStages = ['passenger', 'package', 'cargo'].includes(category) ? ['pickup', 'delivery'] : [category];
    if (!allowedStages.includes(run.stage) || (round !== 'open' && !ROUNDS[Number(round.slice(1)) - 1].types.includes(category)) ||
      new Set(run.collected).size !== run.collected.length ||
      (job.mode !== 'career' && job.mode !== (category === 'parking' ? 'missionParking' : category)) ||
      (round !== 'r5' && run.stopIndex !== 0)) throw new Error('Saved mission progress is inconsistent.');
    player.activeJob = {
      id: job.id, mode: job.mode, vehicleId: job.vehicleId, position: { x: job.position.x, z: job.position.z }, yaw: job.yaw,
      runtime: { status: run.status, stage: run.stage, elapsed: run.elapsed, damage: run.damage, contacts: run.contacts, stopIndex: run.stopIndex, collected: [...run.collected], hold: 0 },
    };
  }
  return structuredClone(player);
}

export function activity(player, text) {
  player.activities.unshift({ text, time: Date.now() });
  player.activities = player.activities.slice(0, 30);
}
export function addXP(player, amount, reason) {
  const before = levelFor(player.xp).level;
  player.xp += Math.max(0, Math.floor(amount));
  const after = levelFor(player.xp).level;
  if (after > before) activity(player, `Level ${after}: ${levelFor(player.xp).name}`);
  if (reason) activity(player, reason);
}

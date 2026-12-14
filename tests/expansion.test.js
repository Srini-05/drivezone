import test from 'node:test';
import assert from 'node:assert/strict';
import { VEHICLES } from '../src/services/VehicleService.js';
import { vehiclePerformance } from '../src/services/VehiclePhysicsService.js';
import { createPlayer } from '../src/services/PlayerProfileService.js';
import { buyVehicle, selectVehicle, applyPaint, upgradeVehicle } from '../src/services/VehicleGarageService.js';
import { serializeSave, parseBackup } from '../src/services/SaveGameService.js';
import { defaultSettings, defaultRecords, loadProfile } from '../src/services/storage.js';
import { roadHeight } from '../src/services/MapService.js';
import { Simulation } from '../src/game/physics/Simulation.js';

test('garage transactions enforce level, ownership, funds, paint and upgrade limits', () => {
  const player = createPlayer();
  assert.throws(() => buyVehicle(player, 'apex'), /level/);
  assert.throws(() => selectVehicle(player, 'cargo'), /Unlock/);
  buyVehicle(player, 'van');
  assert.equal(player.balance, 1700);
  selectVehicle(player, 'van');
  applyPaint(player, 'van', 'pearl');
  assert.equal(player.balance, 1600);
  applyPaint(player, 'van', 'pearl');
  assert.equal(player.balance, 1600);
  upgradeVehicle(player, 'van', 'brakes');
  assert.equal(player.balance, 1250);
  assert.ok(vehiclePerformance('van', player.upgrades.van).braking > vehiclePerformance('van').braking);
  assert.throws(() => buyVehicle(player, 'van'), /already own/);
  assert.equal(player.totalSpending, 2250);
});

test('all 17 vehicles have distinct playable physics and six upgrades affect performance', () => {
  assert.equal(VEHICLES.length, 17);
  assert.equal(new Set(VEHICLES.map((v) => `${v.mass}/${v.acceleration}/${v.steering}`)).size, 17);
  const base = vehiclePerformance('volt');
  const upgraded = vehiclePerformance('volt', { engine: 1, brakes: 1, tires: 1, suspension: 1, handling: 1, acceleration: 1 });
  for (const key of ['hp', 'maxSpeed', 'braking', 'grip', 'steering', 'acceleration', 'offroad']) assert.ok(upgraded[key] > base[key], key);
  assert.ok(upgraded.centerOfGravity < base.centerOfGravity);
});

test('selected vehicle changes actual collider and acceleration; test drive does not grant ownership', async (t) => {
  const simulation = await Simulation.create({ settings: { ...defaultSettings }, records: { ...defaultRecords }, player: createPlayer(), warning: '' }, () => '');
  t.after(() => simulation.dispose());
  simulation.startTestDrive('citybus');
  assert.equal(simulation.vehicle.id, 'citybus');
  assert.ok(simulation.body.mass() > 10000);
  for (let i = 0; i < 60; i++) simulation.advance(1 / 60, { throttle: 1, brake: 0, steer: 0 });
  assert.ok(simulation.speed < 3);
  assert.equal(simulation.player.owned.includes('citybus'), false);
  simulation.menu();
  assert.equal(simulation.vehicle.id, 'volt');
});

test('versioned backup round-trip validates ownership, numeric fields and upgrades', () => {
  const player = createPlayer();
  const backup = serializeSave(defaultSettings, defaultRecords, player);
  assert.deepEqual(parseBackup(backup).player, player);
  const tampered = JSON.parse(backup);
  tampered.player.selectedVehicle = 'apex';
  assert.throws(() => parseBackup(JSON.stringify(tampered)), /ownership/);
  tampered.player.selectedVehicle = 'volt';
  tampered.player.upgrades = { volt: { engine: 99 } };
  assert.throws(() => parseBackup(JSON.stringify(tampered)), /upgrade/);
});

test('legacy saves retain records and corrupt saves are not overwritten until explicit reset', async (t) => {
  const legacy = loadProfile({ getItem: () => JSON.stringify({ settings: defaultSettings, records: { ...defaultRecords, bestScore: 321 } }) });
  assert.equal(legacy.records.bestScore, 321);
  assert.deepEqual(legacy.player.owned, ['volt', 'mountainbike']);
  const warnings = [];
  t.mock.method(console, 'warn', (...args) => warnings.push(args));
  const corrupt = loadProfile({ getItem: () => '{bad json' });
  assert.equal(corrupt.recoveryRequired, true);
  assert.ok(warnings.length > 0);
  let writes = 0;
  const engine = await Simulation.create(corrupt, () => { writes++; return ''; });
  t.after(() => engine.dispose());
  engine.checkpoint();
  assert.equal(writes, 0);
  engine.resetProfile();
  assert.equal(writes, 1);
  const before = engine.player.balance;
  assert.throws(() => engine.importSave('{}'), /version/);
  assert.equal(engine.player.balance, before);
});

test('mountain driving follows elevation instead of floating or flying', async (t) => {
  const engine = await Simulation.create({ settings: { ...defaultSettings }, records: { ...defaultRecords }, player: createPlayer(), warning: '' }, () => '');
  t.after(() => engine.dispose());
  engine.selectMap('mountain');
  const initialY = engine.body.translation().y;
  for (let i = 0; i < 180; i++) engine.advance(1 / 60, { throttle: 1, brake: 0, steer: 0 });
  assert.ok(engine.body.translation().y > initialY + 1);
  assert.ok(Math.abs(engine.body.translation().y - roadHeight(engine.position.x, engine.position.z) - engine.vehicle.height / 2) < 0.001);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { Simulation, FIXED_STEP } from '../src/game/physics/Simulation.js';
import { defaultRecords, defaultSettings, loadProfile, saveProfile } from '../src/services/storage.js';
import { parkingEvaluation } from '../src/game/modes/scoring.js';
import { stepTraffic } from '../src/game/traffic/traffic.js';

const neutral = { throttle: 0, brake: 0, steer: 0, handbrake: false };
const profile = () => ({ settings: { ...defaultSettings }, records: { ...defaultRecords }, warning: '' });
async function create(t) {
  const game = await Simulation.create(profile(), () => '');
  t.after(() => game.dispose());
  return game;
}
function run(game, seconds, controls = neutral) {
  for (let i = 0; i < Math.round(seconds / FIXED_STEP); i++) game.advance(FIXED_STEP, { ...neutral, ...controls });
}
function place(game, x, z, yaw = 0) {
  game.body.setTranslation({ x, y: 0.75, z }, true);
  game.body.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true);
  game.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
  game.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  game.position = { x, z };
  game.previous = { x, z, yaw };
  game.yaw = yaw;
}

test('accelerates, brakes, reverses and resets without adding teleport distance', async (t) => {
  const game = await create(t);
  game.start('free');
  run(game, 2, { throttle: 1 });
  assert.ok(game.speed > 15 && game.speed < 20);
  assert.ok(game.position.z < 46);
  assert.equal(game.body.translation().y, 0.75);
  run(game, 1, { brake: 1 });
  assert.ok(game.speed < 1);
  run(game, 2, { brake: 1 });
  assert.ok(game.speed < -5);
  const distance = game.distance;
  game.resetVehicle();
  run(game, 0.2);
  assert.ok(Math.abs(game.distance - distance) < 0.01);
  assert.equal(Math.abs(game.speed), 0);
});

test('steering changes heading and handbrake reduces speed', async (t) => {
  const game = await create(t);
  game.start('free');
  run(game, 1, { throttle: 1 });
  const initial = game.speed;
  run(game, 0.4, { steer: 1 });
  assert.ok(game.yaw > 0.1);
  assert.ok(game.position.x < 4.5);
  run(game, 0.5, { handbrake: true });
  assert.ok(Math.abs(game.speed) < initial * 0.7);
});

test('pause freezes physics, traffic and timer; restart clears run stats', async (t) => {
  const game = await create(t);
  game.start('free');
  run(game, 1, { throttle: 1 });
  game.pause();
  const before = { time: game.time, position: { ...game.position }, traffic: game.traffic[0].z, pedestrian: game.npcs.people[0].z };
  run(game, 3, { throttle: 1 });
  assert.deepEqual({ time: game.time, position: game.position, traffic: game.traffic[0].z, pedestrian: game.npcs.people[0].z }, before);
  game.resume();
  run(game, 0.5, { throttle: 1 });
  assert.ok(game.time > before.time);
  game.changeCamera(); game.changeCamera(); game.changeCamera();
  assert.equal(game.cameraMode, 0);
  game.restart();
  assert.equal(game.time, 0);
  assert.equal(game.score, 0);
  assert.equal(game.distance, 0);
  assert.equal(game.collisions, 0);
});

test('fixed steps give equivalent results at 30 and 60 render FPS', async (t) => {
  const first = await create(t), second = await create(t);
  first.start('free'); second.start('free');
  for (let i = 0; i < 120; i++) first.advance(1 / 60, { ...neutral, throttle: 1 });
  for (let i = 0; i < 60; i++) second.advance(1 / 30, { ...neutral, throttle: 1 });
  assert.ok(Math.abs(first.position.z - second.position.z) < 0.001);
  assert.ok(Math.abs(first.speed - second.speed) < 0.001);
});

test('world boundaries physically block the player and count contacts', async (t) => {
  const game = await create(t);
  game.start('free');
  place(game, 90, -218);
  run(game, 3, { throttle: 1 });
  assert.ok(game.position.z > -227);
  assert.ok(game.collisions >= 1);
});

test('player contacts with kinematic traffic are detected', async (t) => {
  const game = await create(t);
  game.start('highway');
  place(game, 280, 910);
  run(game, 6, { throttle: 1 });
  assert.ok(game.collisions >= 1);
  assert.ok(Number.isFinite(game.speed));
});

test('pedestrian physics prevents driving through a resident and restart restores their paths', async (t) => {
  const game = await create(t);
  game.start('free');
  const initial = game.npcs.people[0].z;
  place(game, -12, 60);
  run(game, 4, { throttle: 1 });
  assert.ok(game.collisions > 0);
  assert.ok(game.position.z > game.npcs.people[0].z + 1.5);
  game.restart();
  assert.equal(game.npcs.people[0].z, initial);
  assert.equal(game.npcs.completedCrossings, 0);
  assert.ok(Math.abs(game.pedestrianBodies[0].translation().z - initial) < 0.001);
});

test('speed stays capped and long render gaps do not advance the whole gap', async (t) => {
  const game = await create(t);
  game.start('highway');
  place(game, 270, 1100);
  run(game, 25, { throttle: 1 });
  assert.ok(game.speed > 40 && game.speed <= 42.01);
  const before = game.time;
  game.advance(30, { ...neutral, throttle: 1 });
  assert.ok(game.time - before < 0.14);
});

test('parking requires the whole vehicle, correct heading and a two-second stop', async (t) => {
  assert.equal(parkingEvaluation({ x: 35, z: 32 }, 0, 0).valid, true);
  assert.equal(parkingEvaluation({ x: 36.2, z: 32 }, 0, 0).valid, false);
  assert.equal(parkingEvaluation({ x: 35, z: 32 }, Math.PI / 2, 0).valid, false);
  assert.equal(parkingEvaluation({ x: 35, z: 32 }, 0, 1).valid, false);
  const game = await create(t);
  game.start('parking');
  place(game, 35, 32);
  run(game, 1.8);
  assert.equal(game.status, 'playing');
  run(game, 0.3);
  assert.equal(game.status, 'complete');
  assert.ok(game.score > 3000);
  assert.equal(game.records.bestParking, 100);
});

test('highway finish awards distance score and a clean-drive bonus', async (t) => {
  const game = await create(t);
  game.start('highway');
  place(game, 280, -1110);
  run(game, 3, { throttle: 1 });
  assert.equal(game.status, 'complete');
  assert.ok(game.distance > 10);
  assert.ok(game.score >= 2500);
});

test('traffic slows for a vehicle ahead and follows its lane', () => {
  const car = { type: 'highway', x: 280, z: 0, yaw: 0, speed: 15 };
  for (let i = 0; i < 120; i++) stepTraffic([car], FIXED_STEP, { x: 280, z: -15 });
  assert.equal(car.x, 280);
  assert.ok(car.z > -15);
  assert.ok(car.speed < 0.1);
});

test('checkpoints persist bests and do not double-count lifetime statistics', async (t) => {
  const game = await create(t);
  const storage = { value: '', getItem() { return this.value || null; }, setItem(key, value) { this.value = value; } };
  game.persist = (settings, records) => saveProfile(settings, records, storage);
  game.start('free');
  run(game, 2, { throttle: 1 });
  game.checkpoint(); game.checkpoint();
  const restored = loadProfile(storage);
  assert.equal(restored.records.totalDistance, game.distance);
  assert.equal(restored.records.bestScore, game.score);
  assert.ok(restored.records.bestDistance > 15);
  game.updateSettings({ cameraDistance: 12, sound: false });
  assert.equal(loadProfile(storage).settings.cameraDistance, 12);
  assert.equal(loadProfile(storage).settings.sound, false);
});

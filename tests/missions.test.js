import test from 'node:test';
import assert from 'node:assert/strict';
import { getMission, missionEligibility, MISSIONS } from '../src/services/MissionService.js';
import { MissionProgressService } from '../src/services/MissionProgressService.js';
import { vehiclePerformance } from '../src/services/VehiclePhysicsService.js';
import { createPlayer } from '../src/services/PlayerProfileService.js';
import { Simulation } from '../src/game/physics/Simulation.js';
import { defaultSettings, defaultRecords } from '../src/services/storage.js';
import { ROUNDS, roundProgress } from '../src/services/LevelService.js';
import { parseBackup } from '../src/services/SaveGameService.js';

const vehicle = vehiclePerformance('volt');
const state = (position, extras = {}) => ({ position, speed: 0, yaw: 0, vehicle, collisions: 0, ...extras });
async function game(t) {
  const engine = await Simulation.create({ settings: { ...defaultSettings }, records: { ...defaultRecords }, player: createPlayer(), warning: '' }, () => '');
  t.after(() => engine.dispose());
  return engine;
}
function arrive(engine, position) {
  engine.body.setTranslation({ x: position.x, y: engine.vehicle.height / 2, z: position.z }, true);
  engine.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
  engine.position = { x: position.x, z: position.z };
  engine.previous = { ...engine.position, yaw: 0 };
  engine.advance(1 / 60, { throttle: 0, brake: 0, steer: 0 });
}

test('passenger and package missions require stopped pickup before delivery', () => {
  for (const type of ['passenger', 'package']) {
    const definition = getMission(`open-${type}`), mission = new MissionProgressService(definition);
    assert.throws(() => mission.interact(), /Stop/);
    mission.step(state(definition.pickupCoordinates, { speed: 5 }), 0.1);
    assert.equal(mission.canInteract, false);
    mission.step(state(definition.pickupCoordinates), 0.1);
    mission.interact();
    assert.equal(mission.status, 'IN_PROGRESS');
    assert.equal(mission.stage, 'delivery');
    mission.step(state(definition.destinationCoordinates), 0.1);
    mission.interact();
    assert.equal(mission.status, 'COMPLETED');
    assert.ok(mission.earned >= definition.reward);
  }
});

test('collection, timed failure and parking use real completion rules', () => {
  const collection = new MissionProgressService(getMission('open-collection'));
  for (const point of collection.items) collection.step(state(point), 0.1);
  assert.equal(collection.status, 'COMPLETED');
  assert.equal(collection.collected.length, 4);
  const timed = new MissionProgressService(getMission('open-timed'));
  timed.step(state({ x: 0, z: 0 }), timed.timeLimit);
  assert.equal(timed.status, 'FAILED');
  const parking = new MissionProgressService(getMission('open-parking'));
  parking.step(state({ x: 35, z: 32 }, { yaw: Math.PI / 2 }), 3);
  assert.notEqual(parking.status, 'COMPLETED');
  parking.step(state({ x: 35, z: 32 }), 1);
  assert.notEqual(parking.status, 'COMPLETED');
  parking.step(state({ x: 35, z: 32 }), 1.1);
  assert.equal(parking.status, 'COMPLETED');
  assert.equal(parking.stars, 3);
});

test('cargo damage fails the job and final round requires every delivery stop', () => {
  const cargo = new MissionProgressService(getMission('open-cargo'));
  cargo.step(state(cargo.pickupCoordinates), 0.1); cargo.interact();
  cargo.step(state({ x: 0, z: 0 }, { collisions: 4, speed: 20 }), 0.1);
  assert.equal(cargo.status, 'FAILED');
  assert.equal(cargo.damage, 100);
  const master = new MissionProgressService(getMission('r5-package'));
  master.step(state(master.pickupCoordinates), 0.1); master.interact();
  master.stops.forEach((point, i) => {
    master.step(state(point), 0.1); master.interact();
    assert.equal(master.status, i === master.stops.length - 1 ? 'COMPLETED' : 'IN_PROGRESS');
  });
});

test('mission economy pays exactly once and saves completion, stars and XP', async (t) => {
  const engine = await game(t);
  engine.acceptMission('open-package');
  arrive(engine, engine.mission.pickupCoordinates);
  engine.interactMission();
  arrive(engine, engine.mission.destinationCoordinates);
  engine.interactMission();
  assert.equal(engine.status, 'complete');
  const credits = engine.player.balance, xp = engine.player.xp;
  engine.finishMission(); engine.finishMission(); engine.checkpoint();
  assert.equal(engine.player.balance, credits);
  assert.equal(engine.player.xp, xp);
  assert.equal(engine.player.missionsCompleted, 1);
  assert.ok(engine.player.completed.includes('open-package'));
  assert.equal(engine.player.missionBests['open-package'], 3);
  const backup = parseBackup(engine.exportSave());
  assert.equal(backup.player.balance, credits);
});

test('active mission survives backup/restore; pause freezes its deadline; recovery fails without reward', async (t) => {
  const engine = await game(t);
  engine.acceptMission('open-passenger');
  arrive(engine, engine.mission.pickupCoordinates); engine.interactMission();
  engine.menu();
  assert.equal(engine.player.activeJob.runtime.stage, 'delivery');
  engine.resumeSavedMission();
  const saved = engine.exportSave();
  engine.importSave(saved);
  assert.ok(engine.player.activeJob);
  engine.resumeSavedMission();
  assert.equal(engine.mission.stage, 'delivery');
  engine.pause();
  const elapsed = engine.mission.elapsed, credits = engine.player.balance;
  engine.advance(5, { throttle: 1, steer: 0, brake: 0 });
  assert.equal(engine.mission.elapsed, elapsed);
  engine.resume(); engine.resetVehicle();
  assert.equal(engine.mission.status, 'FAILED');
  assert.equal(engine.player.balance, credits);
  assert.equal(engine.player.activeJob, null);
});

test('career rounds and vehicle requirements are enforced', () => {
  const player = createPlayer();
  player.xp = 9000;
  assert.equal(roundProgress(player, ROUNDS[1]).unlocked, false);
  player.completed = ['r1-parking', 'r1-package'];
  assert.equal(roundProgress(player, ROUNDS[1]).unlocked, true);
  assert.match(missionEligibility(getMission('open-passenger'), player, vehiclePerformance('mountainbike')), /car, van or bus/);
  assert.match(missionEligibility(getMission('open-cargo'), player, vehicle), /Cargo requires/);
  assert.match(missionEligibility(getMission('open-parking'), player, vehiclePerformance('citybus')), /shorter/);
  assert.equal(MISSIONS.filter((mission) => mission.round === 0).length, 6);
});

test('abandoning a job returns to free roam without paying or resurrecting it on restart', async (t) => {
  const engine = await game(t);
  engine.acceptMission('open-package');
  const balance = engine.player.balance;
  engine.pause(); engine.cancelMission();
  assert.equal(engine.mode, 'free');
  assert.equal(engine.mission, null);
  assert.equal(engine.player.activeJob, null);
  engine.restart();
  assert.equal(engine.mode, 'free');
  assert.equal(engine.mission, null);
  assert.equal(engine.player.balance, balance);
});

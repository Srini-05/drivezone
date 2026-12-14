import test from 'node:test';
import assert from 'node:assert/strict';
import { NPCManager } from '../src/services/NPCManager.js';
import { NPC_ROLES, scheduleForRole, roleAt } from '../src/services/NPCScheduleService.js';
import { createWorldTime, stepWorldTime, populationBudget } from '../src/services/WorldTimeService.js';
import { NPCInteractionService } from '../src/services/NPCInteractionService.js';
import { CityEventService } from '../src/services/CityEventService.js';
import { WorldPopulationService } from '../src/services/WorldPopulationService.js';
import { vehicleProfile } from '../src/services/VehicleAIService.js';

test('role profiles and schedules produce real work, lunch, commute and rest activities', () => {
  assert.ok(Object.keys(NPC_ROLES).length >= 10);
  assert.equal(scheduleForRole('office', 7).activity, 'COMMUTE');
  assert.equal(scheduleForRole('student', 12).activity, 'LUNCH');
  assert.equal(scheduleForRole('shop', 14).activity, 'WORK');
  assert.equal(scheduleForRole('delivery', 18).activity, 'COMMUTE');
  assert.equal(scheduleForRole('security', 22).activity, 'REST');
  assert.equal(roleAt(0), 'office');
  assert.equal(roleAt(Object.keys(NPC_ROLES).length), 'office');
});

test('world time changes rush density, rest density and weather deterministically', () => {
  const world = createWorldTime(7 * 3600);
  stepWorldTime(world, 1, 1);
  assert.equal(world.rush, true);
  assert.ok(world.density >= 1.35);
  assert.equal(populationBudget(64, world), 86);
  world.seconds = 23 * 3600;
  stepWorldTime(world, 1, 1);
  assert.equal(world.density, 0.55);
  assert.equal(world.rush, false);
  assert.equal(world.weather, 'clear');
});

test('social interactions escalate, react, recover and never remain permanently stuck', () => {
  let index = 0;
  const random = () => [0.0005, 0.01, 0.05][index++] ?? 0.5;
  const interactions = new NPCInteractionService(random);
  const people = [
    { id: 0, x: 0, z: 0, state: 'WALKING', speed: 1.2, interaction: null },
    { id: 1, x: 1, z: 0, state: 'WALKING', speed: 1.2, interaction: null },
  ];
  assert.equal(interactions.pairMeet(people[0], people[1]), true);
  assert.equal(people[0].state, 'ARGUING');
  assert.equal(interactions.escalate(people[0]), true);
  assert.equal(people[0].state, 'FIGHTING');
  interactions.step(0.1, people);
  for (let i = 0; i < 100; i++) interactions.step(0.1, people);
  assert.equal(people[0].state, 'WALKING');
  interactions.reactToVehicle(people[0], { x: 0.5, z: 0, speed: 10, horn: true, player: true }, true);
  assert.equal(people[0].state, 'FLEEING');
  assert.ok(people[0].fleeTimer > 0);
});

test('city events create, age and clear incidents and influence nearby traffic and pedestrians', () => {
  const events = new CityEventService();
  events.nextEvent = 0;
  const traffic = [{ x: 0, z: 0, eventBlocked: false }];
  const pedestrians = [{ x: 2, z: 0, state: 'WALKING', reactionTimer: 0 }];
  events.step(1, 3600, traffic, pedestrians);
  assert.equal(events.events.length, 1);
  traffic[0].x = events.events[0].x;
  traffic[0].z = events.events[0].z;
  pedestrians[0].x = events.events[0].x;
  pedestrians[0].z = events.events[0].z;
  events.step(1, 3601, traffic, pedestrians);
  assert.ok(['vehicle-breakdown', 'minor-collision'].includes(events.events[0].type));
  assert.equal(traffic[0].eventBlocked, true);
  assert.equal(pedestrians[0].state, 'CALLING_FOR_HELP');
  for (let i = 0; i < 90; i++) events.step(1, 3600 + i, traffic, pedestrians);
  assert.equal(events.events.length, 0);
});

test('population partitioning returns nearby residents and excludes distant cells', () => {
  const population = new WorldPopulationService(20);
  population.rebuild([{ id: 1, x: 5, z: 5 }, { id: 2, x: 100, z: 100 }]);
  assert.deepEqual(population.nearby(0, 0, 10).map((item) => item.id), [1]);
  assert.equal(population.nearby(100, 100, 10).length, 1);
});

test('schedules add role and destination state without breaking pedestrian movement', () => {
  const manager = new NPCManager();
  assert.equal(manager.people.length, 64);
  for (const person of manager.people) assert.ok(NPC_ROLES[person.role]);
  const world = createWorldTime(7 * 3600);
  for (let i = 0; i < 60; i++) manager.step(1 / 60, i / 60, [], world);
  assert.ok(manager.people.every((person) => typeof person.activity === 'string'));
  const profiles = ['bus', 'truck', 'van', 'motorcycle', 'metro'].map(vehicleProfile);
  assert.ok(profiles.every((profile) => profile.acceleration > 0 && profile.cruise > 0));
});

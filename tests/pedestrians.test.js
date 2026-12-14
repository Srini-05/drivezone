import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Box3 } from 'three';
import { buildings, parkedCars, trees, ROADS } from '../src/game/environment/world.js';
import { pedestrianGraph as graph, pedestrianRoute, vehicleBlocksPath } from '../src/services/PedestrianNavigationService.js';
import { NPCManager, canCross } from '../src/services/NPCManager.js';
import { trafficLight, pedestrianTimeRemaining } from '../src/services/TrafficService.js';
import { CharacterAnimationService } from '../src/services/CharacterAnimationService.js';
import { createTraffic, stepTraffic } from '../src/game/traffic/traffic.js';

test('all sidewalk routes are connected, clear of static obstacles, and only cross marked roads', () => {
  const obstacles = [...buildings, ...parkedCars.map((c) => ({ ...c, w: 1.95, d: 4.4 })), ...trees.map((t) => ({ ...t, w: 0.48, d: 0.48 }))];
  for (const node of graph.nodes) {
    const route = pedestrianRoute(0, node.id);
    assert.equal(route.at(-1), node.id);
    for (let i = 1; i < route.length; i++) assert.ok(graph.nodes[route[i - 1]].edges.some((e) => e.a === route[i] || e.b === route[i]));
  }
  for (const edge of graph.edges) {
    const a = graph.nodes[edge.a], b = graph.nodes[edge.b];
    for (let step = 0; step <= edge.length; step++) {
      const x = a.x + (b.x - a.x) * step / edge.length, z = a.z + (b.z - a.z) * step / edge.length;
      assert.ok(!obstacles.some((o) => Math.abs(x - o.x) < o.w / 2 + 0.35 && Math.abs(z - o.z) < o.d / 2 + 0.35), `Obstructed edge ${edge.id} at ${x},${z}`);
      if (!edge.crossing) assert.ok(ROADS.every((road) => Math.abs(road - x) >= 9 && Math.abs(road - z) >= 9));
    }
    if (edge.crossing) {
      assert.ok(edge.length >= 24 && edge.length <= 25.5);
      assert.ok(a.x === b.x || a.z === b.z);
    }
  }
});

const crossing = graph.edges.find((edge) => edge.crossing && graph.nodes[edge.a].x === -12 && graph.nodes[edge.b].x === 12 && graph.nodes[edge.a].z === 78);
const a = graph.nodes[crossing.a], b = graph.nodes[crossing.b];

test('crossings wait for an exclusive safe phase, sufficient clearance, and vehicles including reversing players', () => {
  assert.equal(canCross(crossing, a, b, 0, 1.8, []), false);
  assert.equal(canCross(crossing, a, b, 24, 1.8, []), false);
  assert.equal(canCross(crossing, a, b, 26, 1.8, []), true);
  assert.equal(canCross(crossing, a, b, 35, 1.8, []), false);
  assert.equal(canCross(crossing, a, b, 26, 1.8, [{ x: -4.5, z: 110, yaw: 0, speed: 12, player: true }]), false);
  assert.equal(canCross(crossing, a, b, 26, 1.8, [{ x: -4.5, z: 40, yaw: 0, speed: -8, player: true }]), false);
  assert.equal(canCross(crossing, a, b, 26, 1.8, [{ x: -4.5, z: 78, speed: 0 }]), false);
  assert.equal(canCross(crossing, a, b, 26, 1.8, [{ x: 50, z: 78, speed: 0 }]), true);
  for (let time = 0; time < 92; time += 0.25) {
    if (pedestrianTimeRemaining(time) > 0) {
      assert.equal(trafficLight('x', time, true), 'red');
      assert.equal(trafficLight('z', time, true), 'red');
    }
  }
});

test('pedestrians actually finish crossings; a blocked path waits and resumes without teleporting', () => {
  const manager = new NPCManager(), person = manager.people[0];
  manager.people = [person];
  Object.assign(person, { from: crossing.a, to: crossing.b, x: a.x, z: a.z, progress: 0, edge: crossing, route: [], idle: 0 });
  manager.step(0.1, 0, []);
  assert.equal(person.state, 'WAITING');
  assert.deepEqual([person.x, person.z], [a.x, a.z]);
  for (let i = 0; i < 145; i++) {
    const before = { x: person.x, z: person.z };
    manager.step(0.1, 26 + i / 10, []);
    assert.ok(Math.hypot(person.x - before.x, person.z - before.z) <= 0.201);
  }
  assert.equal(manager.completedCrossings, 1);
  assert.equal(manager.reservations().length, 0);
  const parked = { x: person.x, z: person.z, width: 2, length: 4 };
  manager.step(0.1, 41, [parked]);
  // Complete any brief arrival idle before evaluating the blocked sidewalk.
  person.idle = 0;
  const position = [person.x, person.z];
  manager.step(0.1, 41, [parked]);
  assert.equal(person.state, 'WAITING');
  assert.deepEqual([person.x, person.z], position);
  manager.step(0.1, 72, []);
  assert.ok(person.actualSpeed > 0);
});

test('continuous traffic and pedestrians run together, yield at occupied crossings, and do not overlap', () => {
  const manager = new NPCManager(), traffic = createTraffic();
  const player = { x: 999, z: 999 };
  let moving = false, waits = 0;
  for (let tick = 0; tick < 60 * 180; tick++) {
    const dt = 1 / 60, time = tick * dt;
    manager.step(dt, time, traffic);
    stepTraffic(traffic, dt, player, time, manager);
    moving ||= manager.people.some((p) => p.actualSpeed > 0);
    waits += manager.people.filter((p) => p.state === 'WAITING').length;
    if (tick % 15 === 0) for (const p of manager.people) {
      assert.ok(traffic.every((car) => !vehicleBlocksPath(p, p, { ...car, width: car.width - 1.2, length: car.length - 1.2 })), `Traffic overlaps resident ${p.id} at ${time}`);
    }
  }
  assert.ok(moving && waits > 0);
  assert.ok(manager.completedCrossings >= 10, `Only ${manager.completedCrossings} crossings completed`);
  const car = { type: 'city', distance: 64.5, outer: false, x: -94.5, z: 30, yaw: 0, speed: 8, length: 4.3, width: 2 };
  const reservation = { reservations: () => [{ a: { x: -102, z: 12 }, b: { x: -78, z: 12 } }] };
  for (let i = 0; i < 240; i++) stepTraffic([car], 1 / 60, player, 0, reservation);
  assert.ok(car.z > 16 && car.speed < 0.1, `Did not yield: z=${car.z}, speed=${car.speed}`);
});

test('a parked vehicle on the sidewalk causes a safe retreat rather than permanent deadlock', () => {
  const manager = new NPCManager(), person = manager.people[0];
  manager.people = [person];
  const start = person.z;
  const parked = { x: person.x, z: start - 1.5, length: 4, width: 2, speed: 0 };
  for (let i = 0; i < 40; i++) manager.step(0.1, i / 10, [parked]);
  assert.equal(person.state, 'WAITING');
  assert.equal(person.z, start);
  for (let i = 40; i < 65; i++) manager.step(0.1, i / 10, [parked]);
  assert.ok(person.z > start + 1, 'Resident retreats along the sidewalk away from the obstruction');
  assert.equal(person.state, 'WALKING');
});

test('all four local GLBs have real skinning and changing walk/idle poses with independent cloned skeletons', async () => {
  const loader = new GLTFLoader();
  for (let i = 0; i < 4; i++) {
    const data = await readFile(new URL(`../public/models/pedestrians/${i}.glb`, import.meta.url));
    const gltf = await loader.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), '');
    const actor = new CharacterAnimationService(gltf, 1.75, 0.2);
    const other = new CharacterAnimationService(gltf, 1.75, 0.6);
    let skin, otherSkin;
    actor.model.traverse((object) => { if (object.isSkinnedMesh) skin = object; });
    other.model.traverse((object) => { if (object.isSkinnedMesh) otherSkin = object; });
    assert.ok(skin?.skeleton.bones.length > 15);
    assert.notEqual(skin.skeleton.bones[0], otherSkin.skeleton.bones[0]);
    const otherPose = otherSkin.skeleton.bones.flatMap((bone) => bone.quaternion.toArray());
    const pose = () => skin.skeleton.bones.map((bone) => bone.quaternion.toArray()).flat();
    actor.update(0.3, 1.35);
    const before = pose();
    actor.update(0.3, 1.35);
    assert.notDeepEqual(pose(), before);
    actor.update(0.3, 0);
    assert.deepEqual(otherSkin.skeleton.bones.flatMap((bone) => bone.quaternion.toArray()), otherPose);
    assert.equal(actor.current, 'Idle_Neutral');
    assert.equal(other.current, 'Idle_Neutral');
    assert.notEqual(actor.model, other.model);
    actor.model.updateMatrixWorld(true);
    const bounds = new Box3().setFromObject(actor.model);
    assert.ok(bounds.max.y - bounds.min.y > 1.4 && bounds.max.y - bounds.min.y < 2.1);
    actor.dispose();
    other.dispose();
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createTraffic, cityPose, stepTraffic } from '../src/game/traffic/traffic.js';
import { trafficLight, laneLoop, loopPose } from '../src/services/TrafficService.js';
import { nearestRoad, regionAt } from '../src/services/MapService.js';

test('city traffic follows left-side lanes and stops for red, then resumes at green', () => {
  const pose = cityPose(64.5);
  assert.equal(pose.x, -94.5);
  const car = { type: 'city', distance: 64.5, outer: false, ...pose, speed: 8, length: 4.3 };
  for (let i = 0; i < 180; i++) stepTraffic([car], 1 / 60, { x: 999, z: 999 }, 13);
  assert.ok(car.z >= 11, `Stop line overrun: ${car.z}`);
  assert.ok(car.speed < 0.1);
  for (let i = 0; i < 120; i++) stepTraffic([car], 1 / 60, { x: 999, z: 999 }, 0);
  assert.ok(car.speed > 4);
  for (let second = 0; second < 48; second++) assert.ok(!(trafficLight('x', second) === 'green' && trafficLight('z', second) === 'green'));
});

test('traffic populates all environments and stays on road lanes around complete circuits', () => {
  const traffic = createTraffic();
  assert.ok(traffic.some((car) => car.model === 'bus'));
  assert.ok(traffic.some((car) => car.model === 'truck'));
  const regions = new Set(traffic.map((car) => regionAt(car.x, car.z).id));
  for (const id of ['city', 'highway', 'village', 'countryside', 'industrial', 'mountain', 'coastal']) assert.ok(regions.has(id), id);
  for (const car of traffic.filter((c) => c.path)) {
    for (let distance = 0; distance < 2500; distance += 13) {
      const pose = loopPose(car.path, distance);
      assert.ok(nearestRoad(pose).distance <= 7, `${car.type} left its road`);
    }
  }
  assert.equal(laneLoop([{ x: 0, z: 0 }, { x: 0, z: -100 }, { x: 100, z: -100 }, { x: 100, z: 0 }])[0].x, -4.5);
});

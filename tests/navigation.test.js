import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPS, PLACES, nearestRoad, ROAD_GRAPH, roadHeight } from '../src/services/MapService.js';
import { calculateRoute, NavigationService } from '../src/services/NavigationService.js';
import { buildings, boundarySegments } from '../src/game/environment/world.js';

test('all seven environments and every landmark connect through drivable roads', () => {
  const start = { x: -4.5, z: 62 };
  for (const destination of [...PLACES, ...MAPS.map((m) => ({ x: m.spawn[0], z: m.spawn[1], name: m.name }))]) {
    const route = calculateRoute(start, destination);
    assert.ok(route.points.length >= 1, destination.name);
    for (let i = 1; i < route.points.length; i++) {
      const a = route.points[i - 1], b = route.points[i];
      for (let t = 0; t <= 1; t += 0.05) {
        const point = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
        assert.ok(nearestRoad(point).distance < 0.01, `${destination.name}: route left the road`);
        assert.ok(!buildings.some((building) => Math.abs(point.x - building.x) < building.w / 2 + 1.25 && Math.abs(point.z - building.z) < building.d / 2 + 1.25), `${destination.name}: blocked by building`);
        assert.ok(!boundarySegments().some(([x, z, w, d]) => Math.abs(point.x - x) < w / 2 + 1.25 && Math.abs(point.z - z) < d / 2 + 1.25), `${destination.name}: blocked by boundary`);
      }
    }
  }
  assert.ok(ROAD_GRAPH.nodes.size > 50);
});

test('routing handles same-edge destinations, rejects inaccessible points, and detects arrival', () => {
  const route = calculateRoute({ x: 280, z: 1010 }, { x: 280, z: 1070 });
  assert.ok(Math.abs(route.distance - 60) < 0.01);
  assert.throws(() => calculateRoute({ x: 0, z: 0 }, { x: 900, z: 0 }), /closer to a road/);
  const nav = new NavigationService();
  nav.setDestination({ x: 0, z: 62 }, { x: 0, z: 100, name: 'Test' });
  nav.step({ x: 0, z: 100 }, 0, 0, 0.1);
  assert.equal(nav.arrived, true);
  assert.equal(nav.snapshot(150).instruction, 'Destination reached');
  nav.clear();
  assert.equal(nav.destination, null);
});

test('mountain roads have continuous climb and remain connected to ground-level roads', () => {
  assert.equal(roadHeight(-930, -600), 0);
  assert.ok(roadHeight(-930, -750) > 7);
  assert.equal(roadHeight(-1290, -1020), 48);
  assert.ok(roadHeight(-1290, -1080) < 48);
});

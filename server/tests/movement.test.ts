import test from 'node:test';
import assert from 'node:assert/strict';
import { movementInput, initializePhysics, WalkingWorld, STOP_INPUT, RUN_SPEED } from '../src/movement.ts';
import { RateLimit } from '../src/rateLimit.ts';

test('movement rejects transforms, currency, invalid axes, and malformed input', () => {
  for (const input of [
    { seq: 1, x: 999, z: 0, run: false },
    { seq: 1, x: NaN, z: 0, run: false },
    { seq: 1, x: 0, z: 0, run: false, wallet: 9999 },
    { seq: 1, x: 0, z: 0, run: false, position: [100, 100] },
    { seq: 0, x: 0, z: 0, run: false },
    { seq: 1, x: 0, z: 0, run: 'true' },
  ]) assert.equal(movementInput.safeParse(input).success, false);
});

test('server character physics caps diagonal movement and blocks buildings and boundaries', async () => {
  await initializePhysics();
  const world = new WalkingWorld();
  try {
    world.add('diagonal', -4.5, 62);
    const diagonal = world.move('diagonal', { seq: 1, x: 1, z: -1, run: true }, 1 / 30);
    assert.ok(Math.hypot(diagonal.x + 4.5, diagonal.z - 62) <= RUN_SPEED / 30 + 0.001);
    world.step(1 / 30);
    const stopped = world.move('diagonal', STOP_INPUT, 1 / 30);
    assert.ok(Math.hypot(stopped.x - diagonal.x, stopped.z - diagonal.z) < 0.001);
    world.add('wall', -90, -117);
    let position = { x: -90, z: -117 };
    for (let i = 0; i < 300; i++) {
      position = world.move('wall', { seq: i + 1, x: -1, z: 0, run: true }, 1 / 30);
      world.step(1 / 30);
    }
    assert.ok(position.x > -108, `Walked inside a building: ${position.x}`);
    world.add('edge', 219, 0);
    for (let i = 0; i < 60; i++) {
      position = world.move('edge', { seq: i + 1, x: 1, z: 0, run: true }, 1 / 30);
      world.step(1 / 30);
    }
    assert.ok(position.x <= 220.001);
  } finally { world.dispose(); }
});

test('request limits expire without allowing bursts beyond the configured allowance', () => {
  const limit = new RateLimit(2, 1000);
  assert.equal(limit.take('same-ip', 0), true);
  assert.equal(limit.take('same-ip', 1), true);
  assert.equal(limit.take('same-ip', 2), false);
  assert.equal(limit.take('other-ip', 3), true);
  assert.equal(limit.take('same-ip', 1001), true);
});

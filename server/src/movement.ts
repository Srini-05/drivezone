import RAPIER from '@dimforge/rapier3d-compat';
import { z } from 'zod';
import { buildings, trees, parkedCars, boundarySegments } from '../../src/game/environment/world.js';

export const movementInput = z.strictObject({
  seq: z.number().int().min(1).max(4294967295),
  x: z.number().finite().min(-1).max(1),
  z: z.number().finite().min(-1).max(1),
  run: z.boolean(),
});
export type MovementInput = z.infer<typeof movementInput>;
export const WALK_SPEED = 3;
export const RUN_SPEED = 6;
export const CITY_BOUND = 220;
export const STOP_INPUT: MovementInput = { seq: 0, x: 0, z: 0, run: false };
let initialization: Promise<void> | undefined;
export async function initializePhysics() {
  initialization ??= RAPIER.init();
  await initialization;
}
interface Walker { body: RAPIER.RigidBody; collider: RAPIER.Collider }

export class WalkingWorld {
  readonly world = new RAPIER.World({ x: 0, y: 0, z: 0 });
  readonly controller = this.world.createCharacterController(0.02);
  readonly walkers = new Map<string, Walker>();
  constructor() {
    for (const b of buildings) this.obstacle(b.x, b.z, b.w, b.d, b.h);
    for (const tree of trees) this.obstacle(tree.x, tree.z, 0.48, 0.48, tree.scale * 3);
    for (const car of parkedCars) this.obstacle(car.x, car.z, 1.95, 4.4, 1.5);
    for (const [x, z, w, d] of boundarySegments()) {
      if (x !== undefined && z !== undefined && w !== undefined && d !== undefined) this.obstacle(x, z, w, d, 2);
    }
    this.obstacle(66, 45, 15, 15, 3);
    this.world.step();
  }
  private obstacle(x: number, z: number, w: number, d: number, h: number) {
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x, h / 2, z));
  }
  add(id: string, x: number, z: number) {
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, 1.05, z));
    const collider = this.world.createCollider(RAPIER.ColliderDesc.capsule(0.55, 0.35), body);
    this.walkers.set(id, { body, collider });
    this.world.step();
  }
  move(id: string, controls: MovementInput, dt: number) {
    const walker = this.walkers.get(id);
    if (!walker) throw new Error('Cannot move an unknown player.');
    const p = walker.body.translation();
    const scale = (controls.run ? RUN_SPEED : WALK_SPEED) * dt / Math.max(1, Math.hypot(controls.x, controls.z));
    const x = Math.max(-CITY_BOUND, Math.min(CITY_BOUND, p.x + controls.x * scale));
    const z = Math.max(-CITY_BOUND, Math.min(CITY_BOUND, p.z + controls.z * scale));
    this.controller.computeColliderMovement(walker.collider, { x: x - p.x, y: 0, z: z - p.z });
    const move = this.controller.computedMovement();
    const next = { x: p.x + move.x, y: p.y, z: p.z + move.z };
    walker.body.setNextKinematicTranslation(next);
    return { x: next.x, z: next.z, moved: Math.hypot(move.x, move.z) > 0.001 };
  }
  step(dt: number) { this.world.timestep = dt; this.world.step(); }
  remove(id: string) {
    const walker = this.walkers.get(id);
    if (walker) { this.world.removeRigidBody(walker.body); this.walkers.delete(id); }
  }
  dispose() { this.world.free(); this.walkers.clear(); }
}

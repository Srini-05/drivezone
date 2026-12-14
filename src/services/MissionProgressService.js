import { parkingEvaluation } from '../game/modes/scoring.js';

export const activeMission = (mission) => Boolean(mission && ['ACCEPTED', 'IN_PROGRESS'].includes(mission.status));
export class MissionProgressService {
  constructor(definition, collisions = 0) {
    Object.assign(this, structuredClone(definition));
    this.status = 'ACCEPTED';
    this.stage = definition.pickupCoordinates ? 'pickup' : definition.category;
    this.elapsed = 0;
    this.damage = 0;
    this.lastCollisions = collisions;
    this.contacts = 0;
    this.stopIndex = 0;
    this.collected = [];
    this.hold = 0;
    this.accuracy = 0;
    this.canInteract = false;
    this.rewardPaid = false;
    this.message = '';
  }
  target() {
    if (this.stage === 'pickup') return this.pickupCoordinates;
    if (this.category === 'collection') return this.items.find((_, i) => !this.collected.includes(i)) ?? this.destinationCoordinates;
    return this.stops[this.stopIndex] ?? this.destinationCoordinates;
  }
  interactionLabel() {
    if (this.stage === 'pickup') return this.category === 'passenger' ? 'Pick up passenger' : this.category === 'cargo' ? 'Load cargo' : 'Collect package';
    return this.category === 'passenger' ? 'Drop off passenger' : 'Deliver load';
  }
  interact() {
    if (!activeMission(this) || !this.canInteract) throw new Error('Stop inside the marked interaction zone first.');
    this.canInteract = false;
    if (this.stage === 'pickup') { this.stage = 'delivery'; this.status = 'IN_PROGRESS'; }
    else if (this.stopIndex < this.stops.length - 1) this.stopIndex++;
    else this.complete();
  }
  fail(message) {
    if (!activeMission(this)) return;
    this.status = 'FAILED';
    this.message = message;
    this.canInteract = false;
  }
  complete() {
    this.status = 'COMPLETED';
    this.canInteract = false;
    const quality = Math.max(0.2, 1 - this.contacts * 0.08 - this.damage * 0.006);
    const timeBonus = Math.max(0, 1 - this.elapsed / this.timeLimit) * 0.2;
    this.stars = this.category === 'parking' ? this.accuracy >= 90 ? 3 : this.accuracy >= 70 ? 2 : 1 : quality > 0.9 ? 3 : quality > 0.65 ? 2 : 1;
    this.earned = Math.floor(this.reward * (quality + timeBonus) * (this.category === 'parking' ? 0.5 + this.accuracy / 200 : 1));
    this.message = `${this.stars} stars · ${Math.floor(this.elapsed)} seconds · ${this.contacts} contacts`;
  }
  step({ position, speed, yaw, vehicle, collisions }, dt) {
    if (!activeMission(this)) return;
    this.elapsed += dt;
    if (this.elapsed >= this.timeLimit) { this.fail('Time ran out. Try a cleaner, faster route.'); return; }
    const newContacts = Math.max(0, collisions - this.lastCollisions);
    this.contacts += newContacts;
    this.lastCollisions = collisions;
    if (this.category === 'cargo' && this.stage === 'delivery') {
      this.damage = Math.min(100, this.damage + newContacts * (18 + Math.min(22, Math.abs(speed))));
      if (this.damage >= 100) { this.fail('Your cargo was damaged beyond repair.'); return; }
    }
    if (['collection', 'parking', 'timed'].includes(this.category)) this.status = 'IN_PROGRESS';
    if (this.category === 'collection') {
      this.items.forEach((item, i) => { if (!this.collected.includes(i) && Math.hypot(position.x - item.x, position.z - item.z) < 4) this.collected.push(i); });
      if (this.collected.length === this.items.length) this.complete();
    } else if (this.category === 'parking') {
      const result = parkingEvaluation(position, yaw, speed, vehicle);
      this.accuracy = result.accuracy;
      this.hold = result.valid ? this.hold + dt : 0;
      if (this.hold >= 2) this.complete();
    } else {
      const target = this.target();
      const inZone = Math.hypot(position.x - target.x, position.z - target.z) < 9;
      this.canInteract = inZone && Math.abs(speed) < 0.8;
      if (this.category === 'timed' && inZone && Math.abs(speed) < 2) this.complete();
    }
  }
  snapshot() {
    return {
      id: this.id, name: this.name, category: this.category, round: this.round, status: this.status,
      stage: this.stage, elapsed: this.elapsed, remaining: Math.max(0, this.timeLimit - this.elapsed),
      reward: this.reward, xp: this.xp, damage: this.damage, target: this.target(), hold: this.hold,
      items: this.items, collected: [...this.collected], canInteract: this.canInteract,
      interaction: this.interactionLabel(), stopIndex: this.stopIndex, stopCount: this.stops.length,
      accuracy: this.accuracy, message: this.message, stars: this.stars, earned: this.earned,
    };
  }
}

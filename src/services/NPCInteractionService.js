export const NPC_STATES = ['IDLE', 'WALKING', 'TALKING', 'ARGuing'.toUpperCase(), 'FIGHTING', 'FLEEING', 'CALLING_FOR_HELP', 'RESPONDING', 'RECOVERING', 'RETURNING_TO_ACTIVITY'];

export class NPCInteractionService {
  constructor(random = Math.random) { this.random = random; this.interactions = new Map(); this.incidents = []; }

  pairMeet(a, b) {
    if (Math.hypot(a.x - b.x, a.z - b.z) > 3.5 || a.state === 'FIGHTING' || b.state === 'FIGHTING') return false;
    if (this.random() > 0.0015) return false;
    const arg = this.random() < 0.04;
    a.state = arg ? 'ARGUING' : 'TALKING';
    b.state = arg ? 'ARGUING' : 'TALKING';
    a.interaction = b.interaction = { partner: arg ? b.id : a.id, remaining: arg ? 8 : 4 };
    this.interactions.set(a.id, b.id);
    return arg;
  }

  escalate(a) {
    if (a.state !== 'ARGUING') return false;
    if (this.random() > 0.08) return false;
    a.state = 'FIGHTING';
    a.interaction.remaining = 5;
    this.incidents.push({ type: 'fight', x: a.x, z: a.z, age: 0 });
    return true;
  }

  step(dt, people) {
    for (const incident of this.incidents) incident.age += dt;
    this.incidents = this.incidents.filter((incident) => incident.age < 25);
    for (const person of people) {
      if (!person.interaction) continue;
      person.interaction.remaining -= dt;
      if (person.interaction.remaining <= 0) {
        if (person.state === 'FIGHTING') {
          person.state = 'RECOVERING';
          person.interaction.remaining = 4;
        } else if (person.state === 'RECOVERING') {
          person.state = 'RETURNING_TO_ACTIVITY';
          person.interaction.remaining = 1;
        } else if (person.state === 'RETURNING_TO_ACTIVITY') {
          person.interaction = null;
          person.state = 'WALKING';
          person.actualSpeed = person.speed;
        } else {
          person.state = 'RETURNING_TO_ACTIVITY';
          person.interaction.remaining = 1;
        }
      }
    }
  }

  reactToVehicle(person, vehicle, player) {
    if (!player) return;
    const speed = Math.abs(vehicle.speed ?? 0);
    const distance = Math.hypot(person.x - vehicle.x, person.z - vehicle.z);
    if (vehicle.horn && distance < 18) {
      person.state = 'FLEEING';
      person.fleeTimer = Math.max(person.fleeTimer ?? 0, 2);
      person.danger = { x: vehicle.x, z: vehicle.z };
    }
    if (speed > 7 && distance < 12) {
      person.state = 'FLEEING';
      person.fleeTimer = Math.max(person.fleeTimer ?? 0, 3);
      person.danger = { x: vehicle.x, z: vehicle.z };
    }
  }
}

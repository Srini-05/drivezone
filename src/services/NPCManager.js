import { pedestrianGraph, pedestrianRoute, vehicleBlocksPath } from './PedestrianNavigationService.js';
import { pedestrianTimeRemaining } from './TrafficService.js';
import { roleAt, scheduleForRole, CITY_DESTINATIONS } from './NPCScheduleService.js';
import { NPCInteractionService } from './NPCInteractionService.js';
import { WorldPopulationService } from './WorldPopulationService.js';

const BASE_URL = import.meta.env?.BASE_URL ?? '/';
export const CHARACTER_MODELS = [0, 1, 2, 3].map((id) => `${BASE_URL}models/pedestrians/${id}.glb`);

export function canCross(edge, from, to, time, speed, vehicles) {
  const duration = edge.length / speed;
  return pedestrianTimeRemaining(time) >= duration + 2 &&
    !vehicles.some((vehicle) => vehicleBlocksPath(from, to, vehicle, vehicle.player ? duration + 2 : 3));
}

export class NPCManager {
  constructor() {
    this.seed = 718;
    this.completedCrossings = 0;
    this.interactions = new NPCInteractionService(() => this.random());
    this.population = new WorldPopulationService(80);
    this.people = pedestrianGraph.nodes.map((node, id) => {
      const edge = node.edges.find((item) => !item.crossing);
      const to = pedestrianGraph.nodes[edge.a === id ? edge.b : edge.a];
      const progress = 8 + this.random() * (edge.length - 16);
      return {
        id, variant: id % CHARACTER_MODELS.length, height: 1.62 + this.random() * 0.2,
        x: node.x + (to.x - node.x) * progress / edge.length,
        z: node.z + (to.z - node.z) * progress / edge.length,
        yaw: Math.atan2(to.x - node.x, to.z - node.z),
        from: id, to: to.id, edge, progress, route: [], state: 'WALKING',
        speed: 1.2 + this.random() * 0.4, crossingSpeed: 1.8 + this.random() * 0.2,
        actualSpeed: 0, wait: 0, idle: 0, role: roleAt(id),
        activity: 'DAWN', scheduleDestination: 'bus-stop', scheduleRemaining: 360,
        interaction: null, fleeTimer: 0, reactionTimer: 0,
      };
    });
    // A few residents start along the free-roam arrival street, not on the carriageway.
    for (const [index, x, z] of [[0, -12, 54], [1, 12, 42], [2, -12, 28], [3, 12, 67]]) {
      const from = pedestrianGraph.nodes.find((n) => n.x === x && n.z === 78);
      const to = pedestrianGraph.nodes.find((n) => n.x === x && n.z === 12);
      Object.assign(this.people[index], { from: from.id, to: to.id, edge: from.edges.find((e) => e.a === to.id || e.b === to.id), progress: 78 - z, x, z, yaw: Math.PI });
    }
  }

  random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  plan(person, blockedEdge = null) {
    let destination;
    do { destination = Math.floor(this.random() * pedestrianGraph.nodes.length); } while (destination === person.from);
    person.route = pedestrianRoute(person.from, destination, blockedEdge).slice(1);
    person.to = person.route.shift();
    person.edge = pedestrianGraph.nodes[person.from].edges.find((e) => e.a === person.to || e.b === person.to);
    if (!person.edge) {
      const candidate = pedestrianGraph.nodes[person.from].edges.find((e) => e.id !== blockedEdge);
      if (candidate) {
        person.edge = candidate;
        person.to = candidate.a === person.from ? candidate.b : candidate.a;
      }
    }
    person.progress = 0;
  }

  reservations() {
    return this.people.filter((p) => p.edge && p.edge.crossing && p.progress > 0).map((p) => ({
      a: pedestrianGraph.nodes[p.from], b: pedestrianGraph.nodes[p.to],
    }));
  }

  step(dt, time, vehicles, worldTime = null) {
    this.worldDensity = worldTime?.density ?? 1;
    this.population.rebuild(this.people);
    if (worldTime) {
      const hour = worldTime.seconds / 3600;
      for (const person of this.people) {
        const schedule = scheduleForRole(person.role, hour);
        if (schedule.activity !== person.activity) {
          person.activity = schedule.activity;
          person.scheduleDestination = schedule.destination;
          person.scheduleRemaining = schedule.duration;
          const destination = CITY_DESTINATIONS.find((item) => item.id === schedule.destination) ??
            CITY_DESTINATIONS.find((item) => item.kind === 'home');
          if (destination) {
            const candidates = pedestrianGraph.nodes.filter((node) =>
              Math.hypot(node.x - destination.x, node.z - destination.z) < 45);
            if (candidates.length) {
              const nearest = candidates.reduce((best, node) =>
                Math.hypot(node.x - destination.x, node.z - destination.z) <
                Math.hypot(best.x - destination.x, best.z - destination.z) ? node : best);
              person.route = pedestrianRoute(person.from, nearest.id).slice(1);
            }
          }
        }
      }
    }
    this.interactions.step(dt, this.people);
    for (const person of this.people) {
      if (person.reactionTimer > 0) {
        person.reactionTimer -= dt;
        person.state = 'CALLING_FOR_HELP';
        person.actualSpeed = 0;
        continue;
      }
      if (person.fleeTimer > 0) {
        person.fleeTimer -= dt;
        person.state = 'FLEEING';
        const danger = person.danger;
        if (danger) {
          const dx = person.x - danger.x, dz = person.z - danger.z;
          const length = Math.max(1, Math.hypot(dx, dz));
          person.x += dx / length * person.speed * dt * 1.5;
          person.z += dz / length * person.speed * dt * 1.5;
          person.actualSpeed = person.speed * 1.5;
          person.yaw = Math.atan2(dx, dz);
        }
        continue;
      }
      if (person.interaction) {
        person.actualSpeed = 0;
        continue;
      }
      person.actualSpeed = 0;
      if (person.idle > 0) {
        person.idle -= dt;
        person.state = 'IDLE';
        continue;
      }
      const from = pedestrianGraph.nodes[person.from], to = pedestrianGraph.nodes[person.to];
      if (!person.edge || !from || !to) {
        this.plan(person);
        continue;
      }
      if (!person.edge || !Number.isFinite(person.edge.length)) {
        this.plan(person);
        continue;
      }
      const speed = person.edge?.crossing ? person.crossingSpeed : person.speed;
      if (person.edge?.crossing && person.progress === 0 && !canCross(person.edge, from, to, time, speed, vehicles)) {
        person.state = 'WAITING';
        person.wait += dt;
        if (person.wait > 60) { this.plan(person, person.edge.id); person.wait = 0; }
        continue;
      }
      const progress = Math.min(person.edge.length, person.progress + speed * dt);
      const next = {
        x: from.x + (to.x - from.x) * progress / person.edge.length,
        z: from.z + (to.z - from.z) * progress / person.edge.length,
      };
      if (vehicles.some((v) => {
        if (!vehicleBlocksPath(person, next, v, 0.5)) return false;
        // Allow escape from an already occupied safety margin, but never a step toward the vehicle.
        const movingAway = Math.hypot(next.x - v.x, next.z - v.z) > Math.hypot(person.x - v.x, person.z - v.z);
        return !(movingAway && vehicleBlocksPath(person, person, v));
      })) {
        person.state = 'WAITING';
        person.wait += dt;
        // Retreat along the known safe path instead of remaining trapped behind a parked vehicle.
        if (person.wait > 5 && person.progress > 1) {
          [person.from, person.to] = [person.to, person.from];
          person.progress = person.edge.length - person.progress;
          person.route = [];
          person.wait = 0;
        }
        continue;
      }
      person.wait = 0;
      person.actualSpeed = (progress - person.progress) / dt;
      person.progress = progress;
      person.x = next.x;
      person.z = next.z;
      person.yaw = Math.atan2(to.x - from.x, to.z - from.z);
      person.state = person.edge?.crossing ? 'CROSSING' : 'WALKING';
      if (progress === person.edge.length) {
        if (person.edge?.crossing) this.completedCrossings++;
        person.from = person.to;
        if (!person.route.length) {
          person.idle = 1 + this.random() * 3;
          this.plan(person);
        } else {
          person.to = person.route.shift();
          person.edge = to.edges.find((e) => e.a === person.to || e.b === person.to);
          person.progress = 0;
        }
      }
      for (const person of this.people) {
        for (const partner of this.population.nearby(person.x, person.z, 5)) {
          if (partner.id <= person.id) continue;
          this.interactions.pairMeet(person, partner);
        }
      }
      for (const person of this.people) {
        for (const vehicle of vehicles) {
          this.interactions.reactToVehicle(person, vehicle, vehicle.player);
        }
      }
    }
  }
}

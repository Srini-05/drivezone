import { ROAD_GRAPH, nearestRoad, projectPoint } from './MapService.js';

export function calculateRoute(start, destination, graph = ROAD_GRAPH) {
  if (![start.x, start.z, destination.x, destination.z].every(Number.isFinite)) throw new Error('Destination coordinates must be finite numbers.');
  const from = nearestRoad(start, graph.edges), to = nearestRoad(destination, graph.edges);
  if (!from || !to) throw new Error('No drivable road is available.');
  if (to.distance > 60) throw new Error('Choose a destination closer to a road.');
  const links = new Map([...graph.nodes].map(([id, node]) => [id, [...node.links]]));
  links.set('@start', []);
  links.set('@goal', []);
  const connect = (id, nearest) => {
    for (const end of [nearest.segment.a, nearest.segment.b]) {
      const distance = Math.hypot(end.x - nearest.x, end.z - nearest.z);
      links.get(id).push({ id: end.id, distance });
      links.get(end.id).push({ id, distance });
    }
  };
  connect('@start', from); connect('@goal', to);
  if (from.segment === to.segment) {
    const distance = Math.hypot(to.x - from.x, to.z - from.z);
    links.get('@start').push({ id: '@goal', distance });
  }
  const distance = new Map([['@start', 0]]), previous = new Map(), visited = new Set();
  while (visited.size < links.size) {
    let current = null, best = Infinity;
    for (const [id, value] of distance) if (!visited.has(id) && value < best) { current = id; best = value; }
    if (!current || current === '@goal') break;
    visited.add(current);
    for (const link of links.get(current)) {
      const cost = best + link.distance;
      if (cost < (distance.get(link.id) ?? Infinity)) { distance.set(link.id, cost); previous.set(link.id, current); }
    }
  }
  if (!distance.has('@goal')) throw new Error('This destination is not connected to the road network.');
  const ids = ['@goal'];
  while (ids[0] !== '@start') ids.unshift(previous.get(ids[0]));
  const points = ids.map((id) => id === '@start' ? { x: from.x, z: from.z, y: from.y } : id === '@goal' ? { x: to.x, z: to.z, y: to.y } : graph.nodes.get(id))
    .map(({ x, z, y }) => ({ x, z, y }))
    .filter((point, i, list) => i === 0 || Math.hypot(point.x - list[i - 1].x, point.z - list[i - 1].z) > 0.01);
  return { points, distance: distance.get('@goal'), destination: { ...destination, x: to.x, z: to.z, y: to.y } };
}

export class NavigationService {
  constructor() { this.clear(); this.enabled = true; }
  clear() { this.destination = null; this.points = []; this.index = 0; this.remaining = 0; this.arrived = false; this.rerouteClock = 0; this.instruction = ''; }
  setDestination(position, destination) {
    const route = calculateRoute(position, destination);
    this.destination = route.destination;
    this.points = route.points;
    this.index = Math.min(1, this.points.length - 1);
    this.remaining = route.distance;
    this.arrived = false;
    this.rerouteClock = 0;
    this.enabled = true;
  }
  step(position, yaw, speed, dt) {
    if (!this.destination) return;
    this.rerouteClock += dt;
    const target = this.points[this.index];
    if (!target) return;
    while (this.index < this.points.length - 1 && Math.hypot(position.x - this.points[this.index].x, position.z - this.points[this.index].z) < 13) this.index++;
    const segment = this.index > 0 ? { a: this.points[this.index - 1], b: this.points[this.index] } : null;
    const deviation = segment ? projectPoint(position, segment).distance : 0;
    if (deviation > 24 && this.rerouteClock > 1.5) this.setDestination(position, this.destination);
    const next = this.points[this.index];
    this.remaining = Math.hypot(next.x - position.x, next.z - position.z);
    for (let i = this.index + 1; i < this.points.length; i++) this.remaining += Math.hypot(this.points[i].x - this.points[i - 1].x, this.points[i].z - this.points[i - 1].z);
    this.arrived = Math.hypot(position.x - this.destination.x, position.z - this.destination.z) < 9 && Math.abs(speed) < 2;
    const desired = Math.atan2(-(next.x - position.x), -(next.z - position.z));
    const delta = Math.atan2(Math.sin(desired - yaw), Math.cos(desired - yaw));
    this.instruction = this.arrived ? 'Destination reached' : Math.abs(delta) > 2.4 ? 'Make a safe U-turn' : delta > 0.4 ? 'Turn left' : delta < -0.4 ? 'Turn right' : 'Continue ahead';
  }
  snapshot(maxSpeed) {
    return {
      enabled: this.enabled, destination: this.destination, points: this.points, index: this.index,
      remaining: this.remaining, eta: Math.ceil(this.remaining / Math.max(4, Math.min(14, maxSpeed / 7.2))),
      checkpoints: Math.max(0, this.points.length - this.index - 1), instruction: this.instruction || 'Follow the highlighted road',
      arrived: this.arrived,
    };
  }
}

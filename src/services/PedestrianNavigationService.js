import { ROADS, ROAD_WIDTH, trees } from '../game/environment/world.js';
import { SIGNALS } from './TrafficService.js';

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function createPedestrianGraph() {
  const nodes = [], edges = [];
  const inset = ROAD_WIDTH / 2 + 3;
  function connect(a, b, crossing = false) {
    const edge = { id: edges.length, a: a.id, b: b.id, length: distance(a, b), crossing };
    edges.push(edge);
    a.edges.push(edge);
    b.edges.push(edge);
  }
  for (let x = 0; x < ROADS.length - 1; x++) for (let z = 0; z < ROADS.length - 1; z++) {
    let east = ROADS[x + 1] - inset;
    if (trees.some((tree) => tree.x === east && tree.z > ROADS[z] + inset && tree.z < ROADS[z + 1] - inset)) east -= 1.5;
    const corners = [
      [ROADS[x] + inset, ROADS[z] + inset], [east, ROADS[z] + inset],
      [east, ROADS[z + 1] - inset], [ROADS[x] + inset, ROADS[z + 1] - inset],
    ].map(([px, pz]) => {
      const node = { id: nodes.length, x: px, z: pz, edges: [] };
      nodes.push(node);
      return node;
    });
    corners.forEach((node, i) => connect(node, corners[(i + 1) % 4]));
  }
  for (const a of nodes) for (const b of nodes.slice(a.id + 1)) {
    if (distance(a, b) < inset * 2 || distance(a, b) > inset * 2 + 1.5 || (a.x !== b.x && a.z !== b.z)) continue;
    const middle = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    if (SIGNALS.some((s) => distance(s, middle) >= inset && distance(s, middle) < inset + 1)) connect(a, b, true);
  }
  return { nodes, edges };
}

export const pedestrianGraph = createPedestrianGraph();

export function pedestrianRoute(start, goal, blockedEdge = null, graph = pedestrianGraph) {
  if (!graph.nodes[start] || !graph.nodes[goal]) throw new Error('Unknown pedestrian destination.');
  const costs = new Map([[start, 0]]), previous = new Map(), pending = new Set([start]);
  while (pending.size) {
    const current = [...pending].reduce((best, id) => costs.get(id) < costs.get(best) ? id : best);
    pending.delete(current);
    if (current === goal) {
      const path = [goal];
      while (path[0] !== start) path.unshift(previous.get(path[0]));
      return path;
    }
    for (const edge of graph.nodes[current].edges) {
      if (edge.id === blockedEdge) continue;
      const next = edge.a === current ? edge.b : edge.a;
      const cost = costs.get(current) + edge.length + (edge.crossing ? 18 : 0);
      if (cost < (costs.get(next) ?? Infinity)) {
        costs.set(next, cost);
        previous.set(next, current);
        pending.add(next);
      }
    }
  }
  throw new Error('No pedestrian route connects these destinations.');
}

export function vehicleBlocksPath(a, b, vehicle, horizon = 0) {
  const yaw = vehicle.yaw ?? 0, speed = vehicle.speed ?? 0;
  const vx = vehicle.vx ?? -Math.sin(yaw) * speed;
  const vz = vehicle.vz ?? -Math.cos(yaw) * speed;
  const halfX = Math.abs(Math.sin(yaw)) * (vehicle.length ?? 4.3) / 2 + Math.abs(Math.cos(yaw)) * (vehicle.width ?? 2) / 2 + 0.65;
  const halfZ = Math.abs(Math.cos(yaw)) * (vehicle.length ?? 4.3) / 2 + Math.abs(Math.sin(yaw)) * (vehicle.width ?? 2) / 2 + 0.65;
  return Math.max(a.x, b.x) >= Math.min(vehicle.x, vehicle.x + vx * horizon) - halfX &&
    Math.min(a.x, b.x) <= Math.max(vehicle.x, vehicle.x + vx * horizon) + halfX &&
    Math.max(a.z, b.z) >= Math.min(vehicle.z, vehicle.z + vz * horizon) - halfZ &&
    Math.min(a.z, b.z) <= Math.max(vehicle.z, vehicle.z + vz * horizon) + halfZ;
}

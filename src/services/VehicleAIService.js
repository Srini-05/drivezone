import { ROAD_GRAPH, nearestRoad } from './MapService.js';

export function roadRoute(start, goal) {
  const first = nearestRoad(start).segment;
  const last = nearestRoad(goal).segment;
  const startPoint = nearestRoad(start);
  const goalPoint = nearestRoad(goal);
  const startNode = startPoint.segment.a;
  const goalNode = goalPoint.segment.b;
  const costs = new Map([[`${startNode.x},${startNode.z}`, 0]]);
  const previous = new Map();
  const pending = new Set([`${startNode.x},${startNode.z}`]);
  const key = (point) => `${point.x},${point.z}`;
  while (pending.size) {
    const currentKey = [...pending].reduce((best, id) => (costs.get(id) ?? Infinity) < (costs.get(best) ?? Infinity) ? id : best);
    pending.delete(currentKey);
    if (currentKey === key(goalNode)) break;
    const [x, z] = currentKey.split(',').map(Number);
    for (const link of ROAD_GRAPH.nodes.values()) {
      if (Math.abs(link.x - x) > 0.001 || Math.abs(link.z - z) > 0.001) continue;
      for (const edge of link.links) {
        const next = ROAD_GRAPH.nodes.get(edge.id);
        if (!next) continue;
        const nextKey = key(next);
        const cost = costs.get(currentKey) + edge.distance;
        if (cost < (costs.get(nextKey) ?? Infinity)) {
          costs.set(nextKey, cost);
          previous.set(nextKey, currentKey);
          pending.add(nextKey);
        }
      }
    }
  }
  const path = [];
  let current = key(goalNode);
  while (current) {
    const [x, z] = current.split(',').map(Number);
    path.unshift({ x, z });
    if (current === key(startNode)) break;
    current = previous.get(current);
  }
  return path.length > 1 ? path : [first.a, goalPoint.segment.b];
}

export function vehicleProfile(model) {
  const profiles = {
    bus: { acceleration: 2.2, braking: 5, cruise: 7, following: 9, size: 'large' },
    truck: { acceleration: 2.4, braking: 5.5, cruise: 8, following: 8, size: 'large' },
    van: { acceleration: 3.2, braking: 7, cruise: 10, following: 6, size: 'medium' },
    motorcycle: { acceleration: 5.5, braking: 11, cruise: 12, following: 3.5, size: 'small' },
    metro: { acceleration: 4.2, braking: 8.5, cruise: 10, following: 5, size: 'medium' },
  };
  return profiles[model] ?? profiles.metro;
}

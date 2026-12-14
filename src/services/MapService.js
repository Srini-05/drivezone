export const MAPS = [
  { id: 'city', name: 'Chennai Central', subtitle: 'Fictional Chennai-inspired city', x: 0, z: 0, spawn: [-4.5, 62], color: '#749d95', bounds: [-235, -235, 470, 470] },
  { id: 'highway', name: 'Coast Expressway', subtitle: 'Long straights and heavy traffic', x: 280, z: 450, spawn: [280, 1090], color: '#7895a1', bounds: [245, -1210, 65, 2420] },
  { id: 'village', name: 'Tamarind Village', subtitle: 'Low-rise homes, market and bus stop', x: -600, z: 0, spawn: [-604.5, 100], color: '#c6b48b', bounds: [-815, -215, 430, 430] },
  { id: 'mountain', name: 'Eastern Ghats Road', subtitle: 'Elevated switchbacks and hill cabins', x: -1160, z: -800, spawn: [-934.5, -640], color: '#8c9c90', bounds: [-1430, -1070, 550, 530] },
  { id: 'countryside', name: 'Paddy Country', subtitle: 'Farm lanes and open fields', x: -600, z: -600, spawn: [-604.5, -520], color: '#91ad6f', bounds: [-815, -815, 430, 430] },
  { id: 'industrial', name: 'North Port Works', subtitle: 'Warehouses, freight and logistics', x: 0, z: -600, spawn: [-4.5, -520], color: '#a49987', bounds: [-215, -815, 430, 430] },
  { id: 'coastal', name: 'Marina Coast', subtitle: 'Sea breeze and a seaside promenade', x: 240, z: -600, spawn: [235.5, -500], color: '#6fadb2', bounds: [205, -940, 105, 680] },
];
export const WORLD_BOUNDS = [-1450, -1230, 1770, 2460];
export function getMap(id) {
  const map = MAPS.find((item) => item.id === id);
  if (!map) throw new Error(`Unknown map: ${id}`);
  return map;
}
export function regionAt(x, z) {
  return MAPS.find((map) => x >= map.bounds[0] && x <= map.bounds[0] + map.bounds[2] && z >= map.bounds[1] && z <= map.bounds[1] + map.bounds[3]) ?? MAPS[0];
}

export const roads = [];
function road(x1, z1, x2, z2, region = 'city', y1 = 0, y2 = 0, width = 18) {
  roads.push({ id: `road-${roads.length}`, a: { x: x1, z: z1, y: y1 }, b: { x: x2, z: z2, y: y2 }, width, region });
}
for (const r of [-180, -90, 0, 90, 180]) {
  road(r, -224, r, 224);
  road(-224, r, 224, r);
}
road(0, 62, 35, 62, 'parking', 0, 0, 12);
road(35, 62, 35, 32, 'parking', 0, 0, 10);
road(224, 0, 280, 0, 'connector');
road(280, -1200, 280, 1200, 'highway', 0, 0, 28);
for (const map of MAPS.filter((m) => ['village', 'countryside', 'industrial'].includes(m.id))) {
  for (const offset of [-180, 0, 180]) {
    road(map.x + offset, map.z - 190, map.x + offset, map.z + 190, map.id);
    road(map.x - 190, map.z + offset, map.x + 190, map.z + offset, map.id);
  }
}
road(-420, 0, -224, 0, 'connector');
road(-600, -180, -600, -420, 'connector');
road(0, -224, 0, -420, 'connector');
road(-420, -600, -180, -600, 'connector');
road(180, -600, 280, -600, 'connector');
road(240, -900, 240, -300, 'coastal');
road(240, -900, 280, -900, 'coastal');
road(240, -300, 280, -300, 'coastal');
road(216, -900, 216, -300, 'coastal');
road(216, -900, 240, -900, 'coastal');
road(216, -300, 240, -300, 'coastal');
const mountain = [[-780, -600, 0], [-930, -600, 0], [-930, -900, 15], [-1050, -900, 20], [-1050, -720, 28], [-1200, -720, 35], [-1200, -1020, 48], [-1380, -1020, 48], [-1380, -600, 10], [-930, -600, 0]];
for (let i = 1; i < mountain.length; i++) {
  const a = mountain[i - 1], b = mountain[i];
  road(a[0], a[1], b[0], b[1], 'mountain', a[2], b[2]);
}

export const PLACES = [
  { id: 'central', name: 'Central Station', region: 'city', x: -90, z: -140, kind: 'station' },
  { id: 'market', name: 'T. Nagar Market', region: 'city', x: -90, z: 100, kind: 'market' },
  { id: 'marina', name: 'Marina Promenade', region: 'coastal', x: 240, z: -730, kind: 'coast' },
  { id: 'park', name: 'Guindy Garden Parking', region: 'city', x: 35, z: 32, kind: 'parking' },
  { id: 'temple', name: 'Mylai Temple Street', region: 'city', x: 90, z: 140, kind: 'landmark' },
  { id: 'village-market', name: 'Tamarind Market', region: 'village', x: -600, z: 90, kind: 'market' },
  { id: 'village-stop', name: 'Village Bus Terminus', region: 'village', x: -740, z: 0, kind: 'station' },
  { id: 'farm', name: 'Paddy Farm', region: 'countryside', x: -600, z: -690, kind: 'farm' },
  { id: 'mill', name: 'Country Grain Mill', region: 'countryside', x: -690, z: -600, kind: 'depot' },
  { id: 'depot', name: 'Port Logistics Depot', region: 'industrial', x: 90, z: -600, kind: 'depot' },
  { id: 'factory', name: 'Foundry Gate', region: 'industrial', x: -180, z: -690, kind: 'factory' },
  { id: 'summit', name: 'Ghats Viewpoint', region: 'mountain', x: -1290, z: -1020, kind: 'viewpoint' },
  { id: 'hill-stop', name: 'Hill Road Café', region: 'mountain', x: -1050, z: -810, kind: 'cafe' },
  { id: 'service', name: 'Coast Service Area', region: 'highway', x: 280, z: 650, kind: 'service' },
  { id: 'finish', name: 'North Coast Gate', region: 'highway', x: 280, z: -1120, kind: 'gate' },
];
export function getPlace(id) {
  const place = PLACES.find((item) => item.id === id);
  if (!place) throw new Error(`Unknown destination: ${id}`);
  return place;
}

export function projectPoint(point, segment) {
  const dx = segment.b.x - segment.a.x, dz = segment.b.z - segment.a.z;
  const t = Math.max(0, Math.min(1, ((point.x - segment.a.x) * dx + (point.z - segment.a.z) * dz) / (dx * dx + dz * dz)));
  const result = { x: segment.a.x + dx * t, z: segment.a.z + dz * t, y: segment.a.y + (segment.b.y - segment.a.y) * t };
  return { ...result, t, distance: Math.hypot(point.x - result.x, point.z - result.z) };
}
export function nearestRoad(point, source = roads) {
  let best = null;
  for (const segment of source) {
    const projected = projectPoint(point, segment);
    if (!best || projected.distance < best.distance) best = { ...projected, segment };
  }
  return best;
}
export function roadHeight(x, z) {
  const nearest = nearestRoad({ x, z });
  return Math.max(0, nearest.y - Math.max(0, nearest.distance - nearest.segment.width / 2) * 0.3);
}
export function onWorldRoad(x, z) {
  return roads.some((segment) => projectPoint({ x, z }, segment).distance <= segment.width / 2);
}
export const regionBuildings = [];
for (const map of MAPS.filter((m) => ['village', 'countryside', 'industrial'].includes(m.id))) {
  for (const dx of [-90, 90]) for (const dz of [-90, 90]) {
    for (const side of [-1, 1]) {
      const industrial = map.id === 'industrial', farm = map.id === 'countryside';
      regionBuildings.push({
        x: map.x + dx + side * 34, z: map.z + dz, w: industrial ? 48 : farm ? 23 : 18,
        d: industrial ? 57 : farm ? 28 : 20, h: industrial ? 13 : farm ? 7 : 5 + (side + 1) * 2,
        color: industrial ? '#9eabb0' : farm ? '#bb9f76' : side > 0 ? '#d2b889' : '#b8c1b0',
        region: map.id,
      });
    }
  }
}

function createGraph() {
  const nodes = new Map(), edges = [];
  const key = (point) => `${point.x.toFixed(3)},${point.z.toFixed(3)}`;
  roads.forEach((segment) => {
    const points = [segment.a, segment.b];
    for (const other of roads) {
      for (const p of [other.a, other.b]) if (projectPoint(p, segment).distance < 0.001) points.push(p);
      const horizontal = segment.a.z === segment.b.z;
      const crossing = horizontal ? { x: other.a.x, z: segment.a.z } : { x: segment.a.x, z: other.a.z };
      if ((other.a.z === other.b.z) !== horizontal && projectPoint(crossing, segment).distance < 0.001 && projectPoint(crossing, other).distance < 0.001) points.push(crossing);
    }
    const unique = [...new Map(points.map((p) => [key(p), projectPoint(p, segment)])).values()].sort((a, b) => a.t - b.t);
    for (const p of unique) if (!nodes.has(key(p))) nodes.set(key(p), { id: key(p), x: p.x, z: p.z, y: p.y, links: [] });
    for (let i = 1; i < unique.length; i++) {
      const a = nodes.get(key(unique[i - 1])), b = nodes.get(key(unique[i]));
      const length = Math.hypot(a.x - b.x, a.z - b.z);
      if (length < 0.001) continue;
      a.links.push({ id: b.id, distance: length });
      b.links.push({ id: a.id, distance: length });
      edges.push({ a, b, length, width: segment.width, region: segment.region });
    }
  });
  return { nodes, edges };
}
export const ROAD_GRAPH = createGraph();

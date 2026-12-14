import { regionBuildings, onWorldRoad } from '../../services/MapService.js';

export const ROADS = [-180, -90, 0, 90, 180];
export const ROAD_WIDTH = 18;
export const CITY_LIMIT = 226;
export const HIGHWAY_X = 280;
export const HIGHWAY_END = 1200;
export const PARKING = { x: 35, z: 32, width: 3.5, length: 6.4, yaw: 0 };
export const MODES = {
  free: { name: 'Free Roam', label: 'THE CITY IS YOURS', spawn: [-4.5, 62], yaw: 0 },
  highway: { name: 'Highway Challenge', label: 'FIND YOUR FLOW', spawn: [280, 1090], yaw: 0 },
  parking: { name: 'Parking Challenge', label: 'PRECISION OVER SPEED', spawn: [23, 62], yaw: 0 },
  test: { name: 'Vehicle Test Drive', label: 'TRY IT BEFORE YOU BUY IT', spawn: [270, 1090], yaw: 0 },
  career: { name: 'Career Mode', label: 'BUILD YOUR DRIVING LEGACY', spawn: [-4.5, 62], yaw: 0 },
  passenger: { name: 'Passenger Missions', label: 'EVERY JOURNEY HAS A STORY', spawn: [-4.5, 62], yaw: 0 },
  package: { name: 'Delivery Missions', label: 'DELIVER SOMETHING GOOD', spawn: [-4.5, 62], yaw: 0 },
  collection: { name: 'Object Collection', label: 'EXPLORE AND COLLECT', spawn: [-4.5, 62], yaw: 0 },
  timed: { name: 'Time Challenge', label: 'MAKE EVERY SECOND COUNT', spawn: [-4.5, 62], yaw: 0 },
  cargo: { name: 'Cargo Delivery', label: 'HANDLE WITH CARE', spawn: [-4.5, 62], yaw: 0 },
  missionParking: { name: 'Parking Mission', label: 'PRECISION PAYS', spawn: [23, 62], yaw: 0 },
};
export const CAMERA_NAMES = ['Chase', 'Cockpit', 'Overhead'];

function random(seed) {
  let n = seed;
  return () => {
    n = (n * 1664525 + 1013904223) >>> 0;
    return n / 4294967296;
  };
}

const rng = random(72);
export const buildings = [];
for (let bx = 0; bx < 4; bx++) {
  for (let bz = 0; bz < 4; bz++) {
    const cx = -135 + bx * 90;
    const cz = -135 + bz * 90;
    if (cx === 45 && cz === 45) continue;
    for (const dx of [-18, 18]) {
      for (const dz of [-18, 18]) {
        buildings.push({
          x: cx + dx, z: cz + dz,
          w: 21 + rng() * 7, d: 21 + rng() * 7, h: 13 + rng() * 52,
          color: ['#84999d', '#a3b2b0', '#c8c5b5', '#718a91', '#d3cabb'][Math.floor(rng() * 5)],
        });
      }
    }
  }
}

buildings.push(...regionBuildings);

export const trees = [];
for (const x of [-212, -165, -105, -75, -15, 15, 75, 105, 165, 212]) {
  for (const z of [-210, -152, -118, -62, -28, 118, 152, 210]) {
    if (!buildings.some((b) => Math.abs(x - b.x) < b.w / 2 + 3 && Math.abs(z - b.z) < b.d / 2 + 3)) {
      trees.push({ x, z, scale: 0.8 + rng() * 0.55 });
    }
  }
}
for (const x of [57, 70, 78]) {
  for (const z of [22, 45, 68]) trees.push({ x, z, scale: 1 + rng() * 0.3 });
}

export const lamps = [];
for (const road of ROADS) {
  for (let p = -210; p <= 210; p += 30) {
    if (ROADS.some((r) => Math.abs(r - p) < 13)) continue;
    lamps.push({ x: road + 11, z: p, yaw: 0 });
    lamps.push({ x: p, z: road - 11, yaw: Math.PI / 2 });
  }
}

export const parkedCars = [
  { x: 25, z: 32, yaw: 0, color: '#e6c77b' },
  { x: 45, z: 32, yaw: 0, color: '#718ba6' },
  { x: 25, z: 44, yaw: Math.PI, color: '#e4e5da' },
];

export function isOnRoad(x, z) {
  return onWorldRoad(x, z) || (Math.abs(x - HIGHWAY_X) < 14 && Math.abs(z) < HIGHWAY_END) ||
    (Math.abs(z) < 9 && x >= 180 && x <= HIGHWAY_X) ||
    (Math.abs(x) <= CITY_LIMIT && Math.abs(z) <= CITY_LIMIT &&
      (ROADS.some((r) => Math.abs(x - r) < 9) || ROADS.some((r) => Math.abs(z - r) < 9))) ||
    (x > 10 && x < 51 && z > 16 && z < 76);
}

export function boundarySegments() {
  return [
    [-228, -119, 2, 218], [-228, 119, 2, 218],
    [-119, -228, 218, 2], [119, -228, 218, 2], [0, 228, 456, 2],
    [228, -119, 2, 218], [228, 119, 2, 218],
    [247, -10, 40, 2], [247, 10, 40, 2],
    [295, 0, 2, 2400], [280, -1202, 30, 2], [280, 1202, 30, 2],
    [-1445, -500, 2, 1500], [-560, -1220, 1770, 2], [-560, 1240, 1770, 2],
  ];
}


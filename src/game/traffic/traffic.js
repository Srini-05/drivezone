import { MAPS } from '../../services/MapService.js';
import { getVehicle } from '../../services/VehicleService.js';
import { laneLoop, loopPose, signalSpeedLimit } from '../../services/TrafficService.js';
import { vehicleProfile } from '../../services/VehicleAIService.js';

const LOOP = 756;
const colors = ['#bac8c9', '#e1a87d', '#647e97', '#e7e5cf', '#977b71', '#657e6d'];

export function cityPose(distance, outer = false) {
  const half = outer ? 184.5 : 94.5;
  const side = half * 2;
  const d = ((distance % (side * 4)) + side * 4) % (side * 4);
  if (d < side) return { x: -half, z: half - d, yaw: 0 };
  if (d < side * 2) return { x: -half + d - side, z: -half, yaw: -Math.PI / 2 };
  if (d < side * 3) return { x: half, z: -half + d - side * 2, yaw: Math.PI };
  return { x: half - d + side * 3, z: half, yaw: Math.PI / 2 };
}

export function createTraffic() {
  const traffic = [
    ...Array.from({ length: 10 }, (_, i) => ({
      type: 'city', distance: (i % 5) * (i < 5 ? LOOP : 1476) / 5 + 30,
      outer: i >= 5, speed: 8, color: colors[i % colors.length],
      ...cityPose((i % 5) * (i < 5 ? LOOP : 1476) / 5 + 30, i >= 5),
    })),
    ...Array.from({ length: 6 }, (_, i) => ({
      type: 'highway', x: i % 2 ? 292 : 268, z: 1050 - i * 220,
      yaw: i % 2 ? Math.PI : 0, speed: 11 + (i % 3) * 2,
      color: i % 2 ? '#c96f45' : '#668fa2',
    })),
    ...Array.from({ length: 10 }, (_, i) => ({
      type: 'highway', x: i % 2 ? 290 : 280, z: 900 - i * 195,
      yaw: 0, speed: 15 + (i % 2) * 3, color: colors[i % colors.length],
    })),
  ];
  for (const region of MAPS.filter((m) => ['village', 'countryside', 'industrial'].includes(m.id))) {
    const path = laneLoop([[-180, 180], [-180, -180], [180, -180], [180, 180]].map(([x, z]) => ({ x: x + region.x, z: z + region.z })));
    for (const distance of [70, 800]) traffic.push({ type: 'regional', path, distance, speed: 6, ...loopPose(path, distance), color: colors[traffic.length % colors.length] });
  }
  const mountain = laneLoop([[-930, -600], [-930, -900], [-1050, -900], [-1050, -720], [-1200, -720], [-1200, -1020], [-1380, -1020], [-1380, -600]].map(([x, z]) => ({ x, z })));
  const coast = laneLoop([[216, -300], [216, -900], [240, -900], [240, -300]].map(([x, z]) => ({ x, z })));
  for (const path of [mountain, coast]) for (const distance of [100, 650]) traffic.push({ type: 'regional', path, distance, speed: 6, ...loopPose(path, distance), color: colors[traffic.length % colors.length] });
  return traffic.map((car, i) => {
    const model = i >= 26 ? getVehicle(i % 2 ? 'motorcycle' : 'scooter') :
      getVehicle(i % 9 === 0 ? 'citybus' : i % 7 === 0 ? 'cargo' : i % 4 === 0 ? 'van' : 'metro');
    return { ...car, width: model.width, length: model.length, height: model.height, model: model.shape };
  });
}

export function stepTraffic(traffic, dt, player, time = 0, pedestrians = null) {
  const vehicles = [player, ...traffic];
  const reservations = pedestrians?.reservations() ?? [];
  for (const car of traffic) {
    const profile = vehicleProfile(car.model);
    const fx = -Math.sin(car.yaw);
    const fz = -Math.cos(car.yaw);
    let followingSpeed = Infinity;
    for (const other of vehicles) {
      if (other === car) continue;
      const dx = other.x - car.x;
      const dz = other.z - car.z;
      const ahead = dx * fx + dz * fz;
      const clearance = (car.length ?? 4.3) / 2 + (other.length ?? 4.3) / 2 + 4;
      if (ahead > 0 && ahead < 35 && Math.abs(dx * fz - dz * fx) < 2.8) followingSpeed = Math.min(followingSpeed, Math.sqrt(Math.max(0, 2 * profile.braking * (ahead - clearance))));
    }
    for (const crossing of reservations) {
      const points = [crossing.a, crossing.b].map((p) => {
        const dx = p.x - car.x, dz = p.z - car.z;
        return { ahead: dx * fx + dz * fz, lateral: dx * fz - dz * fx };
      });
      if (Math.min(...points.map((p) => p.lateral)) > car.width / 2 + 0.7 ||
        Math.max(...points.map((p) => p.lateral)) < -car.width / 2 - 0.7) continue;
      const ahead = Math.min(...points.map((p) => p.ahead));
      if (ahead > 0 && ahead < 45) followingSpeed = Math.min(followingSpeed,
        Math.sqrt(Math.max(0, 2 * 7 * (ahead - car.length / 2 - 2))));
    }
    const densityFactor = pedestrians?.worldDensity ? 1 - Math.max(0, pedestrians.worldDensity - 1) * 0.12 : 1;
    const cruise = (car.type === 'highway' ? profile.cruise * (car.x === 290 ? 1.1 : 1) : car.type === 'city' ? profile.cruise : profile.cruise * 0.75) * densityFactor;
    const desired = Math.min(cruise, followingSpeed, car.type === 'highway' ? Infinity : signalSpeedLimit(car, time, Boolean(pedestrians)));
    if (car.eventBlocked) car.speed *= 0.2;
    car.speed += Math.max(-14 * dt, Math.min(3 * dt, desired - car.speed));
    if (car.type === 'city') {
      car.distance += car.speed * dt;
      Object.assign(car, cityPose(car.distance, car.outer));
    } else if (car.type === 'regional') {
      car.distance += car.speed * dt;
      Object.assign(car, loopPose(car.path, car.distance));
    } else {
      car.z -= car.speed * dt;
      if (car.z < -1170) {
        const spawnClear = [player, ...traffic].every((other) => other === car || Math.abs(other.x - car.x) > 3 || Math.abs(other.z - 1170) > 20);
        if (spawnClear) car.z = 1170;
        else car.speed = 0;
      }
    }
  }
}

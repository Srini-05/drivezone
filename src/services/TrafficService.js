export const SIGNALS = [
  ...[-90, 0, 90].flatMap((x) => [-90, 0, 90].map((z) => ({ x, z }))),
  ...[[-600, 0], [-600, -600], [0, -600]].flatMap(([cx, cz]) => [-180, 0, 180].flatMap((x) => [-180, 0, 180].map((z) => ({ x: cx + x, z: cz + z })))),
];
export function trafficLight(axis, time, pedestrians = false) {
  const cycle = pedestrians ? 46 : 24;
  const phase = ((time % cycle) + cycle) % cycle;
  if (axis === 'z') return phase < 10 ? 'green' : phase < 12 ? 'amber' : 'red';
  return phase >= 12 && phase < 22 ? 'green' : phase >= 22 && phase < 24 ? 'amber' : 'red';
}
export function pedestrianTimeRemaining(time) {
  const phase = ((time % 46) + 46) % 46;
  // Two seconds clear the junction before walkers enter; the final two protect late arrivals.
  return phase >= 26 && phase < 44 ? 44 - phase : 0;
}
export function signalSpeedLimit(car, time, pedestrians = false) {
  const fx = -Math.sin(car.yaw), fz = -Math.cos(car.yaw);
  const axis = Math.abs(fx) > Math.abs(fz) ? 'x' : 'z';
  let speed = Infinity;
  for (const signal of SIGNALS) {
    const crossing = pedestrians && Math.abs(signal.x) <= 90 && Math.abs(signal.z) <= 90;
    if (trafficLight(axis, time, crossing) === 'green') continue;
    const dx = signal.x - car.x, dz = signal.z - car.z;
    const ahead = dx * fx + dz * fz;
    const lateral = Math.abs(dx * fz - dz * fx);
    const stopLine = (crossing ? 14.5 : 10) + (car.length ?? 4.3) / 2;
    if (lateral < 6 && ahead > stopLine - 1 && ahead < 45) {
      speed = Math.min(speed, Math.sqrt(Math.max(0, 2 * 7 * (ahead - stopLine))));
    }
  }
  return speed;
}

export function laneLoop(centerline) {
  return centerline.map((point, i) => {
    const previous = centerline[(i - 1 + centerline.length) % centerline.length];
    const next = centerline[(i + 1) % centerline.length];
    const incoming = Math.hypot(point.x - previous.x, point.z - previous.z);
    const outgoing = Math.hypot(next.x - point.x, next.z - point.z);
    const nx = (point.z - previous.z) / incoming + (next.z - point.z) / outgoing;
    const nz = -(point.x - previous.x) / incoming - (next.x - point.x) / outgoing;
    return { x: point.x + nx * 4.5, z: point.z + nz * 4.5 };
  });
}
export function loopPose(points, distance) {
  const lengths = points.map((p, i) => Math.hypot(p.x - points[(i + 1) % points.length].x, p.z - points[(i + 1) % points.length].z));
  const total = lengths.reduce((a, b) => a + b, 0);
  let d = ((distance % total) + total) % total;
  for (let i = 0; i < points.length; i++) {
    if (d <= lengths[i]) {
      const a = points[i], b = points[(i + 1) % points.length], t = d / lengths[i];
      return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, yaw: Math.atan2(-(b.x - a.x), -(b.z - a.z)) };
    }
    d -= lengths[i];
  }
  throw new Error('Traffic loop has invalid geometry.');
}

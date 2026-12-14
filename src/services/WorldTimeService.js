export function createWorldTime(startSeconds = 9 * 60 * 60) {
  return { seconds: startSeconds, acceleration: 1, weather: 'clear', density: 1 };
}

export function stepWorldTime(world, dt, acceleration = 1) {
  world.acceleration = acceleration;
  world.seconds = (world.seconds + dt * 60 * acceleration) % (24 * 60 * 60);
  const hour = worldHour(world);
  world.rush = (hour >= 7 && hour < 10) || (hour >= 17 && hour < 20);
  world.density = world.rush ? 1.35 : hour >= 22 || hour < 5 ? 0.55 : 1;
  world.weather = world.seconds % 9000 < 200 ? 'light-rain' : 'clear';
  return world;
}

export function worldHour(world) {
  return world.seconds / 3600;
}

export function populationBudget(base, world) {
  return Math.round(base * world.density);
}

export const LEVELS = [
  { level: 1, name: 'Beginner Driver', xp: 0 },
  { level: 2, name: 'City Explorer', xp: 300 },
  { level: 3, name: 'Skilled Driver', xp: 900 },
  { level: 4, name: 'Professional Driver', xp: 1900 },
  { level: 5, name: 'Expert Driver', xp: 3400 },
  { level: 6, name: 'Master Driver', xp: 5500 },
  { level: 7, name: 'Driving Legend', xp: 8500 },
];
export function levelFor(xp) {
  const current = LEVELS.findLast((level) => xp >= level.xp) ?? LEVELS[0];
  const next = LEVELS[current.level];
  return { ...current, next: next?.xp ?? current.xp, progress: next ? (xp - current.xp) / (next.xp - current.xp) : 1 };
}
export const ROUNDS = [
  { id: 1, name: 'Beginner', level: 1, types: ['parking', 'package'] },
  { id: 2, name: 'City Driver', level: 2, types: ['passenger', 'collection'] },
  { id: 3, name: 'Professional', level: 3, types: ['timed', 'package', 'parking'] },
  { id: 4, name: 'Expert', level: 4, types: ['cargo', 'timed'] },
  { id: 5, name: 'Master', level: 5, types: ['passenger', 'package', 'cargo'] },
];
export function roundProgress(player, round) {
  const done = round.types.filter((type) => player.completed.includes(`r${round.id}-${type}`)).length;
  const previous = ROUNDS[round.id - 2];
  const previousComplete = !previous || previous.types.every((type) => player.completed.includes(`r${previous.id}-${type}`));
  return { done, total: round.types.length, unlocked: levelFor(player.xp).level >= round.level && previousComplete, complete: done === round.types.length };
}

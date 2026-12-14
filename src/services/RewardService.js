import { activity, addXP } from './PlayerProfileService.js';

export function transact(player, amount, label) {
  if (!Number.isSafeInteger(amount) || amount === 0) throw new Error('Invalid transaction.');
  if (player.balance + amount < 0) throw new Error('Not enough credits.');
  player.balance += amount;
  if (amount > 0) player.totalEarnings += amount;
  else player.totalSpending -= amount;
  player.rewardSequence++;
  player.transactions.unshift({ id: player.rewardSequence, label, amount, time: Date.now() });
  player.transactions = player.transactions.slice(0, 30);
}
export function awardMission(player, mission, reward, xp, stars) {
  transact(player, Math.max(1, Math.floor(reward)), mission.name);
  addXP(player, xp, `${mission.name} completed: ${stars} stars, +${Math.floor(reward)} credits`);
  player.missionsCompleted++;
  if (!player.completed.includes(mission.id)) player.completed.push(mission.id);
  player.missionBests[mission.id] = Math.max(stars, player.missionBests[mission.id] ?? 0);
}
export function achievement(player, id, text, reward = 150, xp = 60) {
  if (player.achievements.includes(id)) return false;
  player.achievements.push(id);
  transact(player, reward, text);
  addXP(player, xp);
  activity(player, `Achievement: ${text}`);
  return true;
}

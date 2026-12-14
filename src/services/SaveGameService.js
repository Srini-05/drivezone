import { createPlayer, validatePlayer } from './PlayerProfileService.js';

export const SAVE_VERSION = 2;
export function parseBackup(text) {
  if (typeof text !== 'string' || text.length > 500_000) throw new Error('Choose a DriveZone JSON backup smaller than 500 KB.');
  const data = JSON.parse(text);
  if (data.version !== SAVE_VERSION) throw new Error('This backup uses an unsupported save version.');
  const player = validatePlayer(data.player);
  if (!data.settings || !data.records) throw new Error('Backup settings or records are missing.');
  if (typeof data.settings.sound !== 'boolean' || typeof data.settings.touch !== 'boolean' ||
    !['high', 'low'].includes(data.settings.quality) || !Number.isFinite(data.settings.cameraDistance) ||
    data.settings.cameraDistance < 6 || data.settings.cameraDistance > 16) throw new Error('Invalid backup settings.');
  for (const key of ['bestDistance', 'bestScore', 'totalDistance', 'totalTime', 'collisions', 'drives', 'bestParking']) {
    if (!Number.isFinite(data.records[key]) || data.records[key] < 0 || data.records[key] > 1e12) throw new Error(`Invalid backup record: ${key}`);
  }
  return { player, settings: { ...data.settings }, records: { ...data.records } };
}
export function serializeSave(settings, records, player = createPlayer()) {
  return JSON.stringify({ version: SAVE_VERSION, settings, records, player });
}

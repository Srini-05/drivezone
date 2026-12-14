import { createPlayer, validatePlayer } from './PlayerProfileService.js';
import { serializeSave } from './SaveGameService.js';

const KEY = 'drivezone.v1';
export const defaultSettings = { sound: true, quality: 'high', cameraDistance: 9, touch: false };
export const defaultRecords = { bestDistance: 0, bestScore: 0, totalDistance: 0, totalTime: 0, collisions: 0, drives: 0, bestParking: 0 };

export function loadProfile(storage) {
  try {
    if (storage === undefined) storage = globalThis.localStorage;
    const text = storage?.getItem(KEY);
    if (!text) return { settings: { ...defaultSettings }, records: { ...defaultRecords }, player: createPlayer(), warning: '' };
    const data = JSON.parse(text);
    const settings = { ...defaultSettings };
    for (const key of ['sound', 'touch']) if (typeof data.settings?.[key] === 'boolean') settings[key] = data.settings[key];
    if (['high', 'low'].includes(data.settings?.quality)) settings.quality = data.settings.quality;
    if (Number.isFinite(data.settings?.cameraDistance)) settings.cameraDistance = Math.min(16, Math.max(6, data.settings.cameraDistance));
    const records = { ...defaultRecords };
    for (const key of Object.keys(records)) {
      if (Number.isFinite(data.records?.[key]) && data.records[key] >= 0) records[key] = data.records[key];
    }
    if (data.version !== undefined && data.version !== 2) throw new Error('Unsupported save version');
    return { settings, records, player: data.player ? validatePlayer(data.player) : createPlayer(), warning: '' };
  } catch (error) {
    console.warn('DriveZone could not read local progress:', error);
    return { settings: { ...defaultSettings }, records: { ...defaultRecords }, player: createPlayer(), recoveryRequired: true, warning: 'The existing save could not be read and will not be overwritten. Import a backup or reset your profile to enable saving.' };
  }
}

export function saveProfile(settings, records, storage, player) {
  try {
    if (storage === undefined) storage = globalThis.localStorage;
    if (!storage) throw new Error('Browser storage unavailable');
    storage.setItem(KEY, serializeSave(settings, records, player));
    return '';
  } catch (error) {
    console.warn('DriveZone could not save local progress:', error);
    return 'Progress could not be saved. Check browser storage permissions.';
  }
}


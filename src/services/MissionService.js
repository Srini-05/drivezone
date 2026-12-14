import { getPlace } from './MapService.js';
import { levelFor, ROUNDS, roundProgress } from './LevelService.js';

const point = (x, z, name) => ({ x, z, name });
const descriptions = {
  passenger: 'Stop at the pickup marker, board your passenger, then drive to the drop-off and stop.',
  package: 'Collect the parcel at the marked depot and deliver it safely.',
  collection: 'Drive through each golden token along the marked roads.',
  timed: 'Reach the destination and slow below 7.2 km/h before the countdown expires.',
  parking: 'Face north and park completely inside the green bay for two seconds.',
  cargo: 'Load the cargo and deliver it carefully. Contacts damage the load; 100% damage fails the job.',
};
const names = { passenger: 'Station Shuttle', package: 'Market Parcel', collection: 'City Explorer Tokens', timed: 'Temple Street Sprint', parking: 'Garden Precision', cargo: 'Port Supply Run' };
function makeMission(type, round = 0) {
  const tier = Math.max(1, round);
  const pickup = type === 'passenger' ? point(0, 40, 'Passenger pickup') : type === 'package' ? point(0, 25, 'Parcel collection') : type === 'cargo' ? getPlace('depot') : null;
  const destination = type === 'passenger' ? getPlace('central') : type === 'package' ? getPlace('market') : type === 'cargo' ? getPlace(round >= 4 ? 'hill-stop' : 'farm') : type === 'parking' ? getPlace('park') : getPlace('temple');
  const stops = round === 5 && ['passenger', 'package', 'cargo'].includes(type) ? [getPlace('village-market'), getPlace('marina'), destination] : [destination];
  return {
    id: round ? `r${round}-${type}` : `open-${type}`,
    name: round ? `${ROUNDS[round - 1].name}: ${names[type]}` : names[type],
    description: descriptions[type], category: type, round,
    level: round ? ROUNDS[round - 1].level : type === 'cargo' ? 2 : 1,
    startingCoordinates: type === 'parking' ? point(23, 62, 'Parking approach') : point(-4.5, 62, 'Central departure'),
    pickupCoordinates: pickup, destinationCoordinates: destination, stops,
    reward: ({ passenger: 420, package: 350, collection: 400, timed: 600, parking: 300, cargo: 850 }[type]) * tier,
    xp: ({ passenger: 140, package: 170, collection: 160, timed: 180, parking: 150, cargo: 250 }[type]) * tier,
    timeLimit: type === 'timed' ? 100 + round * 20 : type === 'cargo' || round === 5 ? 1200 : 480,
    completionConditions: type === 'collection' ? 'Collect every token' : type === 'parking' ? 'Fit and stop for 2 seconds' : type === 'timed' ? 'Arrive before time expires' : 'Collect and complete every drop-off',
    failureConditions: ['Time limit exceeded', 'Mission abandoned', 'Vehicle recovered', ...(type === 'cargo' ? ['Cargo damage reaches 100%'] : [])],
    status: 'AVAILABLE',
    items: type === 'collection' ? [
      point(-4.5, 45, 'Token 1'), point(-4.5, 5, 'Token 2'), point(-60, 4.5, 'Token 3'), point(-94.5, -50, 'Token 4'),
    ] : [],
  };
}
export const MISSIONS = [
  ...['passenger', 'package', 'collection', 'timed', 'parking', 'cargo'].map((type) => makeMission(type)),
  ...ROUNDS.flatMap((round) => round.types.map((type) => makeMission(type, round.id))),
];
export function getMission(id) {
  const mission = MISSIONS.find((m) => m.id === id);
  if (!mission) throw new Error(`Unknown mission: ${id}`);
  return mission;
}
export function missionEligibility(mission, player, vehicle) {
  if (levelFor(player.xp).level < mission.level) return `Requires level ${mission.level}.`;
  if (mission.round && !roundProgress(player, ROUNDS[mission.round - 1]).unlocked) return 'Complete the previous career round first.';
  if (mission.category === 'passenger' && vehicle.wheels === 2) return 'Choose a car, van or bus for passenger missions.';
  if (mission.category === 'cargo' && !['van', 'pickup', 'truck'].includes(vehicle.shape)) return 'Cargo requires a delivery van, pickup or cargo truck.';
  if (mission.category === 'parking' && (vehicle.length > 5.6 || vehicle.width > 2.2)) return 'This bay requires a vehicle shorter than 5.6 m and narrower than 2.2 m.';
  return '';
}

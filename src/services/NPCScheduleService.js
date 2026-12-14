export const NPC_ROLES = {
  office: { label: 'Office employee', home: 16, work: 3, evening: 20, speed: 1.25, tone: '#d6b88b' },
  shop: { label: 'Shopkeeper', home: 17, work: 4, evening: 21, speed: 1.05, tone: '#c98062' },
  student: { label: 'Student', home: 12, work: 2, evening: 22, speed: 1.35, tone: '#80a88f' },
  customer: { label: 'Customer', home: 15, work: 1, evening: 23, speed: 1.15, tone: '#879caa' },
  delivery: { label: 'Delivery worker', home: 18, work: 5, evening: 24, speed: 1.5, tone: '#e0b46c' },
  construction: { label: 'Construction worker', home: 14, work: 6, evening: 19, speed: 1.1, tone: '#cb8b56' },
  security: { label: 'Security guard', home: 13, work: 7, evening: 25, speed: 1.18, tone: '#657d72' },
  vendor: { label: 'Street vendor', home: 19, work: 8, evening: 26, speed: 1.0, tone: '#ca9c69' },
  tourist: { label: 'Tourist', home: 9, work: 0, evening: 27, speed: 1.05, tone: '#83adb2' },
  maintenance: { label: 'Maintenance worker', home: 11, work: 10, evening: 28, speed: 1.12, tone: '#8e9a75' },
};

export const CITY_DESTINATIONS = [
  { id: 'station', x: -90, z: -140, kind: 'station' },
  { id: 'market', x: -90, z: 100, kind: 'market' },
  { id: 'office', x: 135, z: 135, kind: 'office' },
  { id: 'school', x: -135, z: 135, kind: 'school' },
  { id: 'restaurant', x: 135, z: -135, kind: 'restaurant' },
  { id: 'park', x: 35, z: 32, kind: 'park' },
  { id: 'bus-stop', x: -12, z: 78, kind: 'transport' },
  { id: 'home-west', x: -78, z: -78, kind: 'home' },
  { id: 'home-east', x: 78, z: 78, kind: 'home' },
  { id: 'construction', x: 135, z: 45, kind: 'construction' },
];

export function scheduleForRole(role, hour) {
  const profile = NPC_ROLES[role] ?? NPC_ROLES.office;
  if (hour >= 6 && hour < 9) return { activity: 'COMMUTE', destination: 'office', duration: 45 };
  if (hour >= 9 && hour < 12) return { activity: 'WORK', destination: role === 'shop' || role === 'vendor' ? 'market' : 'office', duration: 180 };
  if (hour >= 12 && hour < 13) return { activity: 'LUNCH', destination: 'restaurant', duration: 60 };
  if (hour >= 13 && hour < 17) return { activity: 'WORK', destination: role === 'student' ? 'school' : role === 'construction' ? 'construction' : 'office', duration: 240 };
  if (hour >= 17 && hour < 20) return { activity: 'COMMUTE', destination: 'home-east', duration: 180 };
  if (hour >= 20) return { activity: 'REST', destination: 'home-west', duration: 600 };
  return { activity: 'DAWN', destination: 'bus-stop', duration: 360 };
}

export function roleAt(index) {
  return Object.keys(NPC_ROLES)[index % Object.keys(NPC_ROLES).length];
}

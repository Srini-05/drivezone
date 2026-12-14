import { schema, t, type SchemaType } from '@colyseus/schema';

export const Player = schema({
  id: t.string(),
  username: t.string(),
  avatar: t.string().default('lime'),
  connected: t.boolean().default(true),
}, 'Player');

export const Pose = schema({
  x: t.float32().default(0),
  z: t.float32().default(0),
  yaw: t.float32().default(0),
  animation: t.string().default('idle'),
  seq: t.uint32().default(0),
}, 'Pose');

export const NPCPose = schema({
  x: t.float32().default(0),
  z: t.float32().default(0),
  yaw: t.float32().default(0),
  animation: t.string().default('walk'),
  state: t.string().default('WALKING'),
  role: t.string().default('office'),
  variant: t.uint8().default(0),
}, 'NPCPose');

export const TrafficPose = schema({
  x: t.float32().default(0),
  z: t.float32().default(0),
  yaw: t.float32().default(0),
  speed: t.float32().default(0),
  model: t.string().default('metro'),
  color: t.string().default('#647e97'),
}, 'TrafficPose');

export const CityEventState = schema({
  id: t.string(),
  type: t.string().default('vehicle-breakdown'),
  x: t.float32().default(0),
  z: t.float32().default(0),
  status: t.string().default('active'),
}, 'CityEventState');

export const CityState = schema({
  players: t.map(Player),
  poses: t.map(Pose).view(),
  npcs: t.map(NPCPose).view(),
  traffic: t.map(TrafficPose).view(),
  events: t.map(CityEventState).view(),
  worldHour: t.float32().default(9),
  weather: t.string().default('clear'),
  populationDensity: t.float32().default(1),
}, 'CityState');
export type CityState = SchemaType<typeof CityState>;

import { CityEventState, NPCPose, TrafficPose } from './state.ts';

export interface SharedLivingWorld {
  npcs: Map<string, any>;
  traffic: Map<string, any>;
  events: Map<string, any>;
  time: number;
  nextEvent: number;
  step(dt: number): void;
}

export function createLivingWorld(npcs: Map<string, any>, traffic: Map<string, any>, events: Map<string, any>): SharedLivingWorld {
  const roles = ['office', 'shop', 'student', 'customer', 'delivery', 'construction', 'security', 'vendor', 'tourist', 'maintenance'];
  for (let i = 0; i < 16; i++) {
    const npc = new NPCPose();
    npc.x = -102 + (i % 8) * 28;
    npc.z = i < 8 ? 102 : -102;
    npc.yaw = i < 8 ? Math.PI : 0;
    npc.variant = i % 4;
    npc.role = roles[i % roles.length] ?? 'office';
    npc.animation = 'walk';
    npc.state = i % 9 === 0 ? 'TALKING' : 'WALKING';
    npcs.set(`npc-${i}`, npc);
  }
  const colors = ['#bac8c9', '#e1a87d', '#647e97', '#e7e5cf', '#977b71'];
  for (let i = 0; i < 12; i++) {
    const car = new TrafficPose();
    car.model = i % 7 === 0 ? 'bus' : i % 4 === 0 ? 'truck' : i % 3 === 0 ? 'van' : 'metro';
    car.color = colors[i % colors.length] ?? '#647e97';
    car.speed = car.model === 'bus' ? 5 : car.model === 'truck' ? 6 : 8;
    car.x = -94.5 + i * 17;
    car.z = i % 2 ? 94.5 : -94.5;
    car.yaw = i % 2 ? Math.PI : 0;
    traffic.set(`traffic-${i}`, car);
  }
  return {
    npcs, traffic, events, time: 9 * 3600, nextEvent: 35,
    step(dt: number) {
      this.time = (this.time + dt * 60) % (24 * 3600);
      const hour = this.time / 3600;
      const density = hour >= 7 && hour < 10 || hour >= 17 && hour < 20 ? 1.35 : hour >= 22 || hour < 5 ? 0.55 : 1;
      for (const [id, npc] of npcs) {
        const index = Number(id.split('-')[1]);
        const lane = index % 4;
        const phase = this.time / 3600 + index * 0.7;
        if (npc.state === 'TALKING') {
          npc.animation = 'idle';
          continue;
        }
        const speed = (1.1 + (index % 3) * 0.15) * dt;
        npc.x += Math.cos(phase) * speed * 0.35;
        npc.z += Math.sin(phase) * speed;
        npc.x = Math.max(-102, Math.min(102, npc.x));
        npc.z = Math.max(-102, Math.min(102, npc.z));
        npc.yaw = Math.atan2(Math.cos(phase) * 0.35, Math.sin(phase));
        npc.animation = 'walk';
      }
      for (const [id, car] of traffic) {
        const index = Number(id.split('-')[1]);
        const side = index % 4;
        car.x += Math.cos(side * Math.PI / 2) * car.speed * dt;
        car.z += Math.sin(side * Math.PI / 2) * car.speed * dt;
        car.yaw = side * Math.PI / 2;
        if (Math.abs(car.x) > 94.5) car.x = -Math.sign(car.x) * 94.5;
        if (Math.abs(car.z) > 94.5) car.z = -Math.sign(car.z) * 94.5;
      }
      this.nextEvent -= dt;
      if (this.nextEvent <= 0 && events.size === 0) {
        const event = new CityEventState();
        event.id = `event-${Math.floor(this.time)}`;
        event.type = 'vehicle-breakdown';
        event.x = 12;
        event.z = -90;
        event.status = 'active';
        events.set(event.id, event);
        this.nextEvent = 90;
      }
      for (const [id, event] of events) {
        event.status = this.nextEvent > 55 ? 'active' : 'cleared';
        if (event.status === 'cleared') events.delete(id);
      }
    },
  };
}

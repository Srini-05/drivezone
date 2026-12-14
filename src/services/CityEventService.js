export class CityEventService {
  constructor() { this.events = []; this.nextEvent = 120 + Math.random() * 120; }

  step(dt, worldTime, traffic, pedestrians) {
    this.nextEvent -= dt;
    if (this.nextEvent <= 0 && this.events.length === 0) {
      const angle = Math.random() * Math.PI * 2;
      const x = Math.cos(angle) * 80, z = Math.sin(angle) * 80;
      const type = Math.random() < 0.5 ? 'vehicle-breakdown' : 'minor-collision';
      this.events.push({ id: `event-${worldTime.toFixed(0)}-${this.events.length}`, type, x, z, age: 0, duration: type === 'minor-collision' ? 40 : 70, status: 'active' });
      this.nextEvent = 180 + Math.random() * 240;
    }
    for (const event of this.events) {
      event.age += dt;
      if (event.age > event.duration) event.status = 'cleared';
      for (const car of traffic) {
        const distance = Math.hypot(car.x - event.x, car.z - event.z);
        car.eventBlocked = event.status === 'active' && distance < 12;
        car.eventYield = car.eventBlocked ? 1.5 : car.eventYield ?? 0;
      }
      for (const person of pedestrians) {
        if (event.status === 'active' && Math.hypot(person.x - event.x, person.z - event.z) < 18) {
          person.state = person.state === 'WALKING' ? 'CALLING_FOR_HELP' : person.state;
          person.reactionTimer = 8;
        }
      }
    }
    this.events = this.events.filter((event) => event.status !== 'cleared');
  }

  snapshot() {
    return this.events.map(({ id, type, x, z, status }) => ({ id, type, x, z, status }));
  }
}

export class WorldPopulationService {
  constructor(gridSize = 80) { this.gridSize = gridSize; this.buckets = new Map(); }

  rebuild(items) {
    this.buckets.clear();
    for (const item of items) {
      const gx = Math.floor(item.x / this.gridSize), gz = Math.floor(item.z / this.gridSize);
      const key = `${gx}:${gz}`;
      if (!this.buckets.has(key)) this.buckets.set(key, []);
      this.buckets.get(key).push(item);
    }
  }

  nearby(x, z, radius) {
    const result = [];
    const cells = Math.ceil(radius / this.gridSize);
    const cx = Math.floor(x / this.gridSize), cz = Math.floor(z / this.gridSize);
    for (let gx = cx - cells; gx <= cx + cells; gx++) for (let gz = cz - cells; gz <= cz + cells; gz++) {
      for (const item of this.buckets.get(`${gx}:${gz}`) ?? []) {
        if (Math.hypot(item.x - x, item.z - z) <= radius) result.push(item);
      }
    }
    return result;
  }
}

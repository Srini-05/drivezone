export class RateLimit {
  private entries = new Map<string, { count: number; expires: number }>();
  private nextSweep = 0;
  constructor(privateLimit: number, windowMs: number) {
    this.limit = privateLimit; this.windowMs = windowMs;
  }
  private readonly limit: number;
  private readonly windowMs: number;
  take(key: string, now = Date.now()): boolean {
    if (now >= this.nextSweep) {
      for (const [id, item] of this.entries) if (item.expires <= now) this.entries.delete(id);
      this.nextSweep = now + this.windowMs;
    }
    const item = this.entries.get(key);
    if (!item || item.expires <= now) {
      if (this.entries.size >= 10000) return false;
      this.entries.set(key, { count: 1, expires: now + this.windowMs });
      return true;
    }
    return ++item.count <= this.limit;
  }
}

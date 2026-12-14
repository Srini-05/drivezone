export class AudioEngine {
  constructor() { this.context = null; this.lastCollision = 0; }

  unlock() {
    if (!this.context) {
      const AudioContext = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AudioContext) return;
      this.context = new AudioContext();
      const ctx = this.context;
      this.master = ctx.createGain();
      this.master.gain.value = 0;
      this.master.connect(ctx.destination);
      this.engine = ctx.createOscillator();
      this.engine.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 450;
      this.engineGain = ctx.createGain();
      this.engineGain.gain.value = 0.035;
      this.engine.connect(filter).connect(this.engineGain).connect(this.master);
      this.engine.start();
      this.noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const wind = ctx.createBufferSource();
      wind.buffer = this.noiseBuffer;
      wind.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'lowpass';
      windFilter.frequency.value = 300;
      this.windGain = ctx.createGain();
      this.windGain.gain.value = 0.006;
      wind.connect(windFilter).connect(this.windGain).connect(this.master);
      wind.start();
      const brake = ctx.createBufferSource();
      brake.buffer = this.noiseBuffer;
      brake.loop = true;
      const brakeFilter = ctx.createBiquadFilter();
      brakeFilter.type = 'bandpass';
      brakeFilter.frequency.value = 1800;
      this.brakeGain = ctx.createGain();
      this.brakeGain.gain.value = 0;
      brake.connect(brakeFilter).connect(this.brakeGain).connect(this.master);
      brake.start();
      this.hornGain = ctx.createGain();
      this.hornGain.gain.value = 0;
      this.hornGain.connect(this.master);
      for (const frequency of [349, 440]) {
        const horn = ctx.createOscillator();
        horn.type = 'triangle';
        horn.frequency.value = frequency;
        horn.connect(this.hornGain);
        horn.start();
      }
    }
    if (this.context.state === 'suspended') {
      this.context.resume().catch((error) => console.warn('DriveZone audio could not resume:', error));
    }
  }

  update(engine, controls) {
    if (!this.context) return;
    const t = this.context.currentTime;
    const active = engine.settings.sound && engine.status === 'playing';
    this.master.gain.setTargetAtTime(active ? 0.8 : 0, t, 0.08);
    const vehicle = engine.vehicle;
    this.engineGain.gain.setTargetAtTime(engine.engineOn && !vehicle.bicycle ? 0.035 : 0, t, 0.08);
    this.engine.frequency.setTargetAtTime(Math.max(20, vehicle.pitch + Math.abs(engine.speed) * (vehicle.wheels === 2 ? 5 : 3.2) + controls.throttle * 18), t, 0.12);
    this.windGain.gain.setTargetAtTime(0.008 + Math.abs(engine.speed) * 0.0006, t, 0.15);
    this.brakeGain.gain.setTargetAtTime((controls.handbrake || controls.brake) && Math.abs(engine.speed) > 4 ? 0.035 : 0, t, 0.05);
    this.hornGain.gain.setTargetAtTime(controls.horn ? 0.09 : 0, t, 0.025);
    if (engine.collisions > this.lastCollision && active) {
      const sound = this.context.createBufferSource();
      const gain = this.context.createGain();
      sound.buffer = this.noiseBuffer;
      gain.gain.setValueAtTime(0.25, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      sound.connect(gain).connect(this.master);
      sound.start(t);
      sound.stop(t + 0.22);
      sound.onended = () => { sound.disconnect(); gain.disconnect(); };
    }
    this.lastCollision = engine.collisions;
  }

  dispose() {
    this.context?.close().catch((error) => console.warn('DriveZone audio cleanup failed:', error));
  }
}

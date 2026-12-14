import { Vector3 } from 'three';
import { roadHeight } from '../../services/MapService.js';

export class CameraRig {
  constructor() {
    this.position = new Vector3();
    this.target = new Vector3();
    this.look = new Vector3();
    this.mode = null;
    this.reset = -1;
  }

  update(camera, engine, pose, dt) {
    const { x, z, yaw } = pose;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const home = engine.status === 'home';
    const mode = home ? 'home' : engine.cameraMode;
    if (home) {
      const scale = Math.max(1, engine.vehicle.length / 6);
      this.position.set(x - 7.5 * scale, 3.5 * scale, z - 9.2 * scale);
      this.target.set(x + 4.8 * scale, engine.vehicle.height * 0.5, z);
    } else if (mode === 1) {
      const seat = engine.vehicle.wheels === 2 ? 0 : engine.vehicle.width * 0.22;
      const front = engine.vehicle.group === 'Commercial' ? engine.vehicle.wheelbase * 0.18 : 0.08;
      this.position.set(x + Math.cos(yaw) * seat + fx * front, engine.vehicle.wheels === 2 ? engine.vehicle.height + 0.6 : engine.vehicle.height * 0.88, z - Math.sin(yaw) * seat + fz * front);
      this.target.set(this.position.x + fx * 30, this.position.y - 0.14, this.position.z + fz * 30);
    } else if (mode === 2) {
      this.position.set(x, 48, z + 13);
      this.target.set(x + fx * 3, 0, z + fz * 3);
    } else {
      const distance = engine.settings.cameraDistance + Math.max(0, engine.vehicle.length - 4.3) * 0.6 + Math.min(3, Math.abs(engine.speed) * 0.07);
      this.position.set(x - fx * distance, 3.3 + engine.vehicle.height + distance * 0.12, z - fz * distance);
      this.target.set(x + fx * 5, 1, z + fz * 5);
    }
    const snap = this.mode !== mode || this.reset !== engine.resetVersion || mode === 1;
    const elevation = roadHeight(x, z);
    this.position.y += elevation;
    this.target.y += elevation;
    const smoothing = snap ? 1 : 1 - Math.exp(-6 * dt);
    camera.position.lerp(this.position, smoothing);
    this.look.lerp(this.target, smoothing);
    camera.lookAt(this.look);
    const fov = mode === 1 ? 78 : home ? 48 : 58 + Math.min(7, Math.abs(engine.speed) * 0.17);
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov += (fov - camera.fov) * (snap ? 1 : 0.07);
      camera.updateProjectionMatrix();
    }
    this.mode = mode;
    this.reset = engine.resetVersion;
  }
}

import { AnimationMixer, Box3 } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

export class CharacterAnimationService {
  constructor(gltf, height, phase) {
    this.model = clone(gltf.scene);
    this.model.updateMatrixWorld(true);
    const bounds = new Box3().setFromObject(this.model);
    const scale = height / (bounds.max.y - bounds.min.y);
    this.model.scale.multiplyScalar(scale);
    this.model.position.y -= bounds.min.y * scale;
    this.model.traverse((object) => {
      if (object.isMesh) {
        object.castShadow = true;
        object.receiveShadow = true;
        object.frustumCulled = false;
      }
    });
    this.mixer = new AnimationMixer(this.model);
    this.actions = Object.fromEntries(['Idle_Neutral', 'Walk', 'Run'].map((name) => {
      const clip = gltf.animations.find((item) => item.name === name);
      if (!clip) throw new Error(`Pedestrian model is missing the ${name} animation.`);
      const action = this.mixer.clipAction(clip);
      action.time = phase * clip.duration;
      return [name, action];
    }));
    this.phase = phase;
    this.current = 'Idle_Neutral';
    this.actions.Idle_Neutral.play();
    this.mixer.update(0);
  }

  update(dt, speed) {
    const name = speed < 0.05 ? 'Idle_Neutral' : speed > 1.7 ? 'Run' : 'Walk';
    const action = this.actions[name];
    if (this.current !== name) {
      if (this.current) this.actions[this.current].fadeOut(0.2);
      action.reset();
      action.time = this.phase * action.getClip().duration;
      action.fadeIn(0.2).play();
      this.current = name;
    }
    action.setEffectiveTimeScale(name === 'Idle_Neutral' ? 1 : speed / (name === 'Run' ? 2.8 : 1.35));
    this.mixer.update(dt);
  }

  dispose() {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.model);
    this.model.traverse((object) => { if (object.isSkinnedMesh) object.skeleton.dispose(); });
  }
}

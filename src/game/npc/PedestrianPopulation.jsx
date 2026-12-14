import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import { Group } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CHARACTER_MODELS } from '../../services/NPCManager.js';
import { CharacterAnimationService } from '../../services/CharacterAnimationService.js';

export function PedestrianPopulation({ engine, quality }) {
  const models = useLoader(GLTFLoader, CHARACTER_MODELS);
  const root = useRef(), selectionClock = useRef(1);
  const actors = useMemo(() => engine.npcs.people.map((person) => {
    const animation = new CharacterAnimationService(models[person.variant], person.height, person.id / engine.npcs.people.length);
    const group = new Group();
    group.name = `resident-${person.id}`;
    group.userData = { npcId: person.id, variant: person.variant };
    group.add(animation.model);
    return { group, animation, elapsed: 0, selected: false };
  }), [engine, models]);
  useEffect(() => () => actors.forEach((actor) => actor.animation.dispose()), [actors]);
  useFrame(({ camera }, dt) => {
    selectionClock.current += dt;
    if (selectionClock.current >= 0.25) {
      selectionClock.current = 0;
      const radius = quality === 'high' ? 160 : 100, budget = quality === 'high' ? 24 : 12;
      const nearby = engine.npcs.people.map((person) => ({ id: person.id, distance: Math.hypot(person.x - camera.position.x, person.z - camera.position.z) }))
        .filter((person) => person.distance < radius).sort((a, b) => a.distance - b.distance).slice(0, budget);
      for (const actor of actors) actor.selected = false;
      for (const person of nearby) actors[person.id].selected = true;
      root.current.userData.rendered = nearby.length;
    }
    actors.forEach((actor, id) => {
      const person = engine.npcs.people[id];
      actor.group.visible = actor.selected;
      if (!actor.selected) return;
      actor.group.position.set(person.x, person.edge?.crossing && person.progress > 3 && person.progress < person.edge.length - 3 ? 0.06 : 0.1, person.z);
      const turn = Math.atan2(Math.sin(person.yaw - actor.group.rotation.y), Math.cos(person.yaw - actor.group.rotation.y));
      actor.group.rotation.y += turn * Math.min(1, dt * 12);
      if (engine.status !== 'playing') return;
      actor.elapsed += dt;
      const distance = Math.hypot(person.x - camera.position.x, person.z - camera.position.z);
      if (actor.elapsed >= (distance < 65 ? 1 / 30 : 1 / 10)) {
        actor.animation.update(Math.min(actor.elapsed, 0.15), person.actualSpeed);
        actor.elapsed = 0;
      }
      actor.group.userData.state = person.state;
      actor.group.userData.animation = actor.animation.current;
    });
    root.current.userData.crossings = engine.npcs.completedCrossings;
  });
  return <group ref={root} name="pedestrians" dispose={null}>
    {actors.map((actor, id) => <primitive key={id} object={actor.group} />)}
  </group>;
}

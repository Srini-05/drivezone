import RAPIER from '@dimforge/rapier3d-compat';
import { MODES, buildings, boundarySegments, parkedCars, trees, isOnRoad } from '../environment/world.js';
import { createTraffic, stepTraffic } from '../traffic/traffic.js';
import { parkingEvaluation, scoreFor } from '../modes/scoring.js';
import { loadProfile, saveProfile } from '../../services/storage.js';
import { input } from '../engine/input.js';
import { createPlayer, addXP, activity } from '../../services/PlayerProfileService.js';
import { vehiclePerformance } from '../../services/VehiclePhysicsService.js';
import { buyVehicle, selectVehicle, applyPaint, upgradeVehicle, vehicleColor } from '../../services/VehicleGarageService.js';
import { levelFor } from '../../services/LevelService.js';
import { getMap, regionAt, roadHeight } from '../../services/MapService.js';
import { NavigationService } from '../../services/NavigationService.js';
import { getMission, missionEligibility } from '../../services/MissionService.js';
import { MissionProgressService, activeMission } from '../../services/MissionProgressService.js';
import { awardMission, achievement, transact } from '../../services/RewardService.js';
import { PLACES } from '../../services/MapService.js';
import { parseBackup, serializeSave } from '../../services/SaveGameService.js';
import { defaultSettings, defaultRecords } from '../../services/storage.js';
import { NPCManager } from '../../services/NPCManager.js';
import { createWorldTime, stepWorldTime, populationBudget } from '../../services/WorldTimeService.js';
import { CityEventService } from '../../services/CityEventService.js';

export const FIXED_STEP = 1 / 60;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const rotation = (yaw) => ({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) });
let initialization;

export class Simulation {
  static async create(profile = loadProfile(), persist = (settings, records, player) => saveProfile(settings, records, undefined, player)) {
    initialization ??= RAPIER.init();
    await initialization;
    return new Simulation(profile, persist);
  }

  constructor(profile, persist) {
    this.settings = profile.settings;
    this.records = profile.records;
    this.player = profile.player ?? createPlayer();
    this.vehicle = vehiclePerformance(this.player.selectedVehicle, this.player.upgrades[this.player.selectedVehicle]);
    this.engineOn = true;
    this.navigation = new NavigationService();
    this.mission = null;
    this.notice = '';
    this.warning = profile.warning;
    this.storageBlocked = Boolean(profile.recoveryRequired);
    this.persist = persist;
    this.listeners = new Set();
    this.status = 'home';
    this.mode = 'free';
    this.cameraMode = 0;
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    this.world.timestep = FIXED_STEP;
    this.events = new RAPIER.EventQueue(true);
    for (const b of buildings) this.addObstacle(b.x, b.z, b.w, b.d, b.h);
    for (const [x, z, w, d] of boundarySegments()) this.addObstacle(x, z, w, d, x < -1000 || Math.abs(z) > 1210 ? 150 : 1.2);
    for (const car of parkedCars) this.addObstacle(car.x, car.z, 1.95, 4.4, 1.5);
    for (const tree of trees) this.addObstacle(tree.x, tree.z, 0.48, 0.48, tree.scale * 3);
    this.body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(4.5, 0.75, 62)
        .enabledTranslations(true, false, true)
        .enabledRotations(false, true, false)
        .setCcdEnabled(true)
        .setCanSleep(false),
    );
    this.collider = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(this.vehicle.width / 2, this.vehicle.height * 0.42, this.vehicle.length / 2)
        .setMass(this.vehicle.mass + (this.vehicle.wheels === 2 ? 75 : 0)).setFriction(0.15).setRestitution(0.08)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      this.body,
    );
    this.traffic = createTraffic();
    this.trafficBodies = this.traffic.map((car) => {
      const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased()
        .setTranslation(car.x, roadHeight(car.x, car.z) + car.height / 2, car.z).setRotation(rotation(car.yaw)));
      this.world.createCollider(RAPIER.ColliderDesc.cuboid(car.width / 2, car.height * 0.42, car.length / 2).setFriction(0.1), body);
      return body;
    });
    this.npcs = new NPCManager();
    this.worldTime = createWorldTime();
    this.cityEvents = new CityEventService();
    this.pedestrianBodies = this.npcs.people.map((person) => {
      const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased()
        .setTranslation(person.x, 0.93, person.z));
      this.world.createCollider(RAPIER.ColliderDesc.capsule(0.55, 0.28).setFriction(0), body);
      return body;
    });
    this.resetRun();
    this.publish();
  }

  addObstacle(x, z, w, d, h) {
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2)
      .setTranslation(x, h / 2, z).setFriction(0.2));
  }

  subscribe = (listener) => { this.listeners.add(listener); return () => this.listeners.delete(listener); };
  getSnapshot = () => this.snapshot;

  publish() {
    this.snapshot = {
      status: this.status, mode: this.mode, cameraMode: this.cameraMode,
      speed: Math.round(Math.abs(this.speed) * 3.6),
      gear: this.status !== 'playing' ? 'P' : this.speed < -0.3 ? 'R' : Math.abs(this.speed) < 0.15 ? 'N' : 'D',
      distance: this.distance, time: this.time, score: this.score, collisions: this.collisions,
      parkingHold: this.parkingHold, accuracy: this.accuracy,
      x: this.position.x, z: this.position.z, yaw: this.yaw,
      records: { ...this.records }, settings: { ...this.settings },
      warning: this.warning, result: this.result, crashFlash: this.crashCooldown > 0.65,
      player: structuredClone(this.player), vehicle: this.vehicle, level: levelFor(this.player.xp),
      color: vehicleColor(this.player, this.vehicle.id),
      engineOn: this.engineOn,
      navigation: this.navigation.snapshot(this.vehicle.maxSpeed), region: regionAt(this.position.x, this.position.z),
      mission: this.mission?.snapshot() ?? null, notice: this.notice,
      offroad: !isOnRoad(this.position.x, this.position.z),
      worldTime: {
        seconds: this.worldTime.seconds,
        rush: this.worldTime.rush,
        density: this.worldTime.density,
        weather: this.worldTime.weather,
        population: populationBudget(this.npcs.people.length, this.worldTime),
      },
      cityEvents: this.cityEvents.snapshot(),
    };
    for (const listener of this.listeners) listener();
  }

  resetRun() {
    this.engineOn = true;
    this.distance = 0;
    this.time = 0;
    this.score = 0;
    this.collisions = 0;
    this.saved = { distance: 0, time: 0, collisions: 0 };
    this.saveClock = 0;
    this.parkingHold = 0;
    this.accuracy = 0;
    this.result = null;
    this.mission = null;
    this.notice = '';
    this.crashCooldown = 0;
    this.accumulator = 0;
    this.uiClock = 0;
    this.wheelSpin = 0;
    this.resetVehicle(false);
    this.traffic = createTraffic();
    this.traffic.forEach((car, i) => {
      this.trafficBodies[i].setTranslation({ x: car.x, y: roadHeight(car.x, car.z) + car.height / 2, z: car.z }, true);
      this.trafficBodies[i].setRotation(rotation(car.yaw), true);
      this.trafficBodies[i].setNextKinematicTranslation({ x: car.x, y: roadHeight(car.x, car.z) + car.height / 2, z: car.z });
      this.trafficBodies[i].setNextKinematicRotation(rotation(car.yaw));
    });
    this.npcs = new NPCManager();
    this.worldTime = createWorldTime();
    this.cityEvents = new CityEventService();
    this.npcs.people.forEach((person, i) => {
      const position = { x: person.x, y: 0.93, z: person.z };
      this.pedestrianBodies[i].setTranslation(position, true);
      this.pedestrianBodies[i].setNextKinematicTranslation(position);
    });
  }

  resetVehicle(publish = true) {
    if (publish && activeMission(this.mission)) {
      this.mission.fail('Vehicle recovered. Restart the mission to try again.');
      this.finishMission();
    }
    const mode = this.mode === 'free' ? { ...MODES.free, spawn: getMap(this.player.selectedMap).spawn } : MODES[this.mode];
    this.body.setTranslation({ x: mode.spawn[0], y: roadHeight(...mode.spawn) + this.vehicle.height / 2, z: mode.spawn[1] }, true);
    this.body.setRotation(rotation(mode.yaw), true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.position = { x: mode.spawn[0], z: mode.spawn[1] };
    this.previous = { ...this.position, yaw: mode.yaw };
    this.yaw = mode.yaw;
    this.speed = 0;
    this.steering = 0;
    this.parkingHold = 0;
    this.accumulator = 0;
    this.resetVersion = (this.resetVersion ?? 0) + 1;
    input.clear();
    if (publish) this.publish();
  }

  start(mode) {
    if (!MODES[mode]) throw new Error(`Unknown game mode: ${mode}`);
    const selected = vehiclePerformance(this.player.selectedVehicle, this.player.upgrades[this.player.selectedVehicle]);
    if (mode === 'parking' && (selected.length > 5.6 || selected.width > 2.2)) {
      this.notice = 'Choose a vehicle shorter than 5.6 m and narrower than 2.2 m for this parking bay.';
      this.publish();
      return false;
    }
    if (activeMission(this.mission)) this.cancelMission();
    this.player.activeJob = null;
    this.checkpoint();
    if (mode !== 'test') this.configureVehicle(this.player.selectedVehicle);
    this.mode = mode;
    this.resetRun();
    this.status = 'playing';
    this.records.drives++;
    this.checkpoint();
    this.publish();
    return true;
  }

  pause() {
    if (this.status !== 'playing') return;
    this.status = 'paused';
    this.accumulator = 0;
    input.clear();
    this.checkpoint();
    this.publish();
  }

  resume() {
    if (this.status !== 'paused') return;
    input.clear();
    this.status = 'playing';
    this.publish();
  }

  restart() {
    if (this.mission) {
      const id = this.mission.id, career = this.mode === 'career';
      if (activeMission(this.mission)) this.cancelMission();
      this.acceptMission(id, career);
    } else this.start(this.mode);
  }
  menu() {
    this.checkpoint();
    this.status = 'home';
    this.mode = 'free';
    this.configureVehicle(this.player.selectedVehicle);
    this.resetRun();
    this.publish();
  }
  changeCamera() { this.cameraMode = (this.cameraMode + 1) % 3; this.publish(); }
  updateSettings(patch) {
    this.settings = { ...this.settings, ...patch };
    this.checkpoint();
    this.publish();
  }

  configureVehicle(id) {
    this.vehicle = vehiclePerformance(id, this.player.upgrades[id]);
    this.collider.setShape(new RAPIER.Cuboid(this.vehicle.width / 2, this.vehicle.height * 0.42, this.vehicle.length / 2));
    this.collider.setMass(this.vehicle.mass + (this.vehicle.wheels === 2 ? 75 : 0));
    this.body.recomputeMassPropertiesFromColliders();
  }

  garageAction(action, id, value) {
    if (this.mission && ['ACCEPTED', 'IN_PROGRESS'].includes(this.mission.status)) throw new Error('Finish or cancel your active mission first.');
    if (this.status === 'playing') throw new Error('Pause before changing your vehicle.');
    if (action === 'buy') buyVehicle(this.player, id);
    else if (action === 'select') selectVehicle(this.player, id);
    else if (action === 'paint') applyPaint(this.player, id, value);
    else if (action === 'upgrade') upgradeVehicle(this.player, id, value);
    else throw new Error('Unknown garage action.');
    this.configureVehicle(this.player.selectedVehicle);
    this.resetVehicle(false);
    this.checkpoint();
    this.publish();
  }

  startTestDrive(id) {
    if (this.mission && ['ACCEPTED', 'IN_PROGRESS'].includes(this.mission.status)) throw new Error('Finish or cancel your active mission first.');
    this.configureVehicle(id);
    this.start('test');
  }

  toggleEngine() {
    this.engineOn = !this.engineOn;
    this.publish();
  }

  setDestination(destination) {
    this.navigation.setDestination(this.position, destination);
    this.publish();
  }
  clearDestination() { this.navigation.clear(); this.publish(); }
  toggleNavigation() { this.navigation.enabled = !this.navigation.enabled; this.publish(); }
  selectMap(id) {
    getMap(id);
    if (this.mission && ['ACCEPTED', 'IN_PROGRESS'].includes(this.mission.status)) throw new Error('Finish or cancel your mission before changing maps.');
    this.player.selectedMap = id;
    this.navigation.clear();
    this.start('free');
  }

  acceptMission(id, career = false) {
    if (activeMission(this.mission)) throw new Error('Finish or abandon your current mission first.');
    const definition = getMission(id);
    const selected = vehiclePerformance(this.player.selectedVehicle, this.player.upgrades[this.player.selectedVehicle]);
    const reason = missionEligibility(definition, this.player, selected);
    if (reason) throw new Error(reason);
    this.player.selectedMap = 'city';
    this.start(career ? 'career' : definition.category === 'parking' ? 'missionParking' : definition.category);
    const start = definition.startingCoordinates;
    this.body.setTranslation({ x: start.x, y: roadHeight(start.x, start.z) + this.vehicle.height / 2, z: start.z }, true);
    this.position = { x: start.x, z: start.z };
    this.previous = { ...this.position, yaw: 0 };
    this.mission = new MissionProgressService(definition, this.collisions);
    this.navigation.setDestination(this.position, this.mission.target());
    activity(this.player, `Accepted ${definition.name}`);
    this.checkpoint();
    this.publish();
  }

  interactMission() {
    if (!activeMission(this.mission)) return;
    if (!this.mission.canInteract) {
      this.notice = 'Stop inside the marked interaction zone to pick up or deliver.';
      this.publish();
      return;
    }
    this.mission.interact();
    if (this.mission.status === 'COMPLETED') this.finishMission();
    else this.navigation.setDestination(this.position, this.mission.target());
    this.checkpoint();
    this.publish();
  }

  cancelMission() {
    if (!activeMission(this.mission)) return;
    this.mission.fail('Mission abandoned. No credits or XP awarded.');
    activity(this.player, `Abandoned ${this.mission.name}`);
    this.mode = 'free';
    this.mission = null;
    this.player.activeJob = null;
    this.navigation.clear();
    this.checkpoint();
    this.publish();
  }

  finishMission() {
    if (!this.mission || this.mission.rewardPaid || activeMission(this.mission)) return;
    this.mission.rewardPaid = true;
    this.player.activeJob = null;
    if (this.mission.status === 'COMPLETED') {
      awardMission(this.player, this.mission, this.mission.earned, this.mission.xp, this.mission.stars);
      achievement(this.player, 'first-job', 'First job complete', 200, 60);
      if (this.player.missionsCompleted >= 10) achievement(this.player, 'professional', 'Ten jobs delivered', 750, 200);
      this.score += this.mission.earned;
      if (this.mission.category === 'parking') this.records.bestParking = Math.max(this.records.bestParking, this.mission.accuracy);
      this.complete('Mission complete', `${this.mission.message}. +${this.mission.earned} CR · +${this.mission.xp} XP.`);
    } else {
      activity(this.player, `${this.mission.name}: ${this.mission.message}`);
      this.complete('Mission failed', this.mission.message);
      this.result.failed = true;
    }
  }

  updatePlayerName(name) {
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 24) throw new Error('Enter a player name with 1–24 characters.');
    this.player.name = name.trim();
    this.checkpoint();
    this.publish();
  }

  exportSave() { this.checkpoint(); return serializeSave(this.settings, this.records, this.player); }
  importSave(text) {
    const data = parseBackup(text);
    this.checkpoint();
    this.mission = null;
    this.settings = data.settings;
    this.records = data.records;
    this.player = data.player;
    this.storageBlocked = false;
    this.mode = 'free';
    this.status = 'home';
    this.navigation.clear();
    this.configureVehicle(this.player.selectedVehicle);
    this.resetRun();
    this.checkpoint();
    this.publish();
  }

  resetProfile() {
    this.mission = null;
    this.player = createPlayer();
    this.storageBlocked = false;
    this.records = { ...defaultRecords };
    this.settings = { ...defaultSettings };
    this.mode = 'free';
    this.status = 'home';
    this.navigation.clear();
    this.configureVehicle('volt');
    this.resetRun();
    this.checkpoint();
    this.publish();
  }

  resumeSavedMission() {
    const saved = this.player.activeJob;
    if (!saved) throw new Error('There is no saved mission to resume.');
    const definition = getMission(saved.id);
    const reason = missionEligibility(definition, this.player, vehiclePerformance(saved.vehicleId, this.player.upgrades[saved.vehicleId]));
    if (reason) throw new Error(reason);
    this.player.selectedVehicle = saved.vehicleId;
    this.start(saved.mode);
    this.mission = new MissionProgressService(definition);
    Object.assign(this.mission, saved.runtime);
    this.mission.lastCollisions = 0;
    this.position = { ...saved.position };
    this.yaw = saved.yaw;
    this.previous = { ...this.position, yaw: this.yaw };
    this.body.setTranslation({ ...this.position, y: roadHeight(this.position.x, this.position.z) + this.vehicle.height / 2 }, true);
    this.body.setRotation(rotation(this.yaw), true);
    this.navigation.setDestination(this.position, this.mission.target());
    this.checkpoint();
    this.publish();
  }

  checkpoint() {
    this.records.bestDistance = Math.max(this.records.bestDistance, this.distance);
    this.records.bestScore = Math.max(this.records.bestScore, this.score);
    this.records.totalDistance += this.distance - this.saved.distance;
    this.records.totalTime += this.time - this.saved.time;
    this.records.collisions += this.collisions - this.saved.collisions;
    this.saved = { distance: this.distance, time: this.time, collisions: this.collisions };
    if (activeMission(this.mission)) {
      const m = this.mission;
      this.player.activeJob = {
        id: m.id, mode: this.mode, vehicleId: this.vehicle.id, position: { ...this.position }, yaw: this.yaw,
        runtime: { status: m.status, stage: m.stage, elapsed: m.elapsed, damage: m.damage, contacts: m.contacts, stopIndex: m.stopIndex, collected: [...m.collected], hold: 0 },
      };
    }
    if (!this.storageBlocked) this.warning = this.persist(this.settings, this.records, this.player);
  }

  advance(delta, controls = input.read()) {
    if (this.status !== 'playing') return;
    this.accumulator += Math.min(delta, 0.133);
    while (this.accumulator >= FIXED_STEP && this.status === 'playing') {
      this.step(FIXED_STEP, controls);
      this.accumulator -= FIXED_STEP;
    }
    this.uiClock += delta;
    if (this.uiClock > 0.09 || this.status === 'complete') {
      this.uiClock = 0;
      this.publish();
    }
  }

  step(dt, controls) {
    this.previous = { ...this.position, yaw: this.yaw };
    const velocity = this.body.linvel();
    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    const rx = Math.cos(this.yaw);
    const rz = -Math.sin(this.yaw);
    let forward = velocity.x * fx + velocity.z * fz;
    let lateral = velocity.x * rx + velocity.z * rz;
    const road = isOnRoad(this.position.x, this.position.z);
    const vehicle = this.vehicle;
    let acceleration = controls.throttle && this.engineOn ? (forward < -0.2 ? vehicle.braking : vehicle.acceleration) : 0;
    if (controls.brake) acceleration = forward > 0.3 ? -vehicle.braking : this.engineOn ? -Math.min(5.8, vehicle.acceleration * 0.65) : 0;
    const drag = (road ? 0.32 : 1.1) + forward * forward * Math.min(0.0038, vehicle.acceleration * 0.45 / (vehicle.maxSpeed / 3.6) ** 2);
    forward += acceleration * dt;
    forward = Math.sign(forward) * Math.max(0, Math.abs(forward) - drag * dt);
    if (controls.handbrake) forward *= Math.exp(-1.25 * dt);
    forward = clamp(forward, -Math.min(9, vehicle.maxSpeed / 12), vehicle.maxSpeed / 3.6 * (road ? 1 : vehicle.offroad));
    lateral *= Math.exp(-(controls.handbrake ? 1.6 : road ? vehicle.grip : vehicle.grip * vehicle.offroad) * dt);
    const targetSteering = controls.steer * vehicle.steering / (1 + Math.abs(forward) * (vehicle.wheels === 2 ? 0.07 : 0.045));
    this.steering += (targetSteering - this.steering) * (1 - Math.exp(-vehicle.response * dt));
    const stability = 1 / (1 + Math.max(0, vehicle.centerOfGravity - 0.57) * Math.abs(forward) * 0.02);
    const angular = forward * Math.tan(this.steering) / vehicle.wheelbase * stability * (controls.handbrake ? 1.5 : 1);
    this.body.setLinvel({ x: fx * forward + rx * lateral, y: 0, z: fz * forward + rz * lateral }, true);
    const currentAngular = this.body.angvel().y;
    this.body.setAngvel({ x: 0, y: currentAngular + (angular - currentAngular) * (1 - Math.exp(-9 * dt)), z: 0 }, true);

    const playerVehicle = { ...this.position, length: vehicle.length, width: vehicle.width,
      yaw: this.yaw, speed: forward, vx: fx * forward + rx * lateral, vz: fz * forward + rz * lateral,
      player: true, horn: controls.horn };
    stepWorldTime(this.worldTime, dt);
    this.npcs.step(dt, this.time, [playerVehicle, ...this.traffic], this.worldTime);
    this.cityEvents.step(dt, this.worldTime.seconds, this.traffic, this.npcs.people);
    stepTraffic(this.traffic, dt, playerVehicle, this.time, this.npcs);
    this.npcs.people.forEach((person, i) => {
      this.pedestrianBodies[i].setNextKinematicTranslation({ x: person.x, y: 0.93, z: person.z });
    });
    this.traffic.forEach((car, i) => {
      this.trafficBodies[i].setNextKinematicTranslation({ x: car.x, y: roadHeight(car.x, car.z) + car.height / 2, z: car.z });
      this.trafficBodies[i].setNextKinematicRotation(rotation(car.yaw));
    });
    this.world.step(this.events);
    this.crashCooldown = Math.max(0, this.crashCooldown - dt);
    this.events.drainCollisionEvents((a, b, started) => {
      if (started && (a === this.collider.handle || b === this.collider.handle) && this.crashCooldown <= 0) {
        this.collisions++;
        this.crashCooldown = 1.4;
        this.player.safeDistance = 0;
      }
    });
    const p = this.body.translation();
    this.position = { x: p.x, z: p.z };
    this.body.setTranslation({ x: p.x, y: roadHeight(p.x, p.z) + vehicle.height / 2, z: p.z }, true);
    const q = this.body.rotation();
    this.yaw = 2 * Math.atan2(q.y, q.w);
    const v = this.body.linvel();
    this.speed = -Math.sin(this.yaw) * v.x - Math.cos(this.yaw) * v.z;
    this.wheelSpin += this.speed * dt / 0.38;
    const travel = Math.hypot(p.x - this.previous.x, p.z - this.previous.z);
    this.distance += travel;
    this.time += dt;
    this.navigation.step(this.position, this.yaw, this.speed, dt);
    this.score = scoreFor(this.mode, this.distance, this.collisions);
    if (this.mode !== 'test') {
      if (this.crashCooldown <= 0) this.player.safeDistance += travel;
      if (this.player.safeDistance >= 500) {
        this.player.safeDistance -= 500;
        transact(this.player, 75, '500 m of safe driving');
        addXP(this.player, 35);
        this.notice = 'Safe driving · +75 CR · +35 XP';
      }
      for (const place of PLACES) {
        if (!this.player.discoveries.includes(place.id) && Math.hypot(p.x - place.x, p.z - place.z) < 18) {
          this.player.discoveries.push(place.id);
          transact(this.player, 75, `Discovered ${place.name}`);
          addXP(this.player, 40, `Discovered ${place.name}`);
          this.notice = `${place.name} discovered · +75 CR · +40 XP`;
        }
      }
      if (this.player.discoveries.length >= PLACES.length) achievement(this.player, 'world-explorer', 'Every landmark discovered', 1500, 500);
    }
    if (activeMission(this.mission)) {
      const previousTarget = this.mission.target();
      this.mission.step({ position: this.position, speed: this.speed, yaw: this.yaw, vehicle, collisions: this.collisions }, dt);
      if (this.mission.target() !== previousTarget) this.navigation.setDestination(this.position, this.mission.target());
      if (!activeMission(this.mission)) this.finishMission();
    }
    if (this.mode === 'parking') {
      const parking = parkingEvaluation(this.position, this.yaw, this.speed, vehicle);
      this.accuracy = parking.accuracy;
      this.parkingHold = parking.valid ? this.parkingHold + dt : 0;
      if (this.parkingHold >= 2) {
        this.score += Math.max(0, 1500 - Math.floor(this.time) * 5) + this.accuracy * 20;
        this.records.bestParking = Math.max(this.records.bestParking, this.accuracy);
        this.rewardChallenge('parking', Math.round(250 + this.accuracy * 3), 100);
        this.complete('Perfectly placed', `${this.accuracy}% accuracy. Smooth hands, clean finish.`);
      }
    }
    if (this.mode === 'highway' && this.position.z < -1120) {
      this.score += Math.max(0, 2500 - this.collisions * 250);
      this.rewardChallenge('highway', Math.max(200, 1000 - this.collisions * 100), 200);
      this.complete('Highway complete', 'The coast-to-city run is in the books.');
    }
    this.saveClock += dt;
    if (this.saveClock >= 5) { this.saveClock = 0; this.checkpoint(); }
  }

  complete(title, description) {
    this.status = 'complete';
    this.result = { title, description };
    input.clear();
    this.checkpoint();
  }

  rewardChallenge(id, credits, xp) {
    transact(this.player, credits, `${id} challenge finished`);
    addXP(this.player, xp, `Completed ${id} challenge`);
    this.player.challengeBests[id] = Math.max(this.player.challengeBests[id] ?? 0, this.score);
    achievement(this.player, `challenge-${id}`, `First ${id} finish`, 150, 50);
  }

  dispose() {
    this.checkpoint();
    this.events.free();
    this.world.free();
    this.listeners.clear();
  }
}

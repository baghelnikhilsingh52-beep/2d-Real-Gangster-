import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyBankTransaction,
  computeAvoidanceVelocity,
  computeJobReward,
  deserializeSaveData,
  evaluateWantedLevel,
  formatClock,
  getDistrictAt,
  getRelationshipTier,
  getSunAndSkyState,
  getWaterDepthAt,
  groundHeightAt,
  isOnRiverBridge,
  resolveCircleSeparation,
  resolveCollisionAABB,
  resolveVehicleVehicleCollision,
  serializeSaveData,
  stepAircraftPhysics,
  stepVehiclePhysics,
  stepVehicleWaterState,
} from './worldLogic';
import { createInitialSaveData, WORLD_RADIUS } from './worldData';

test('formatClock formats 24h hours cleanly across wrap-around', () => {
  assert.equal(formatClock(9.5), '09:30');
  assert.equal(formatClock(0), '00:00');
  assert.equal(formatClock(23.75), '23:45');
  assert.equal(formatClock(25.25), '01:15');
});

test('getSunAndSkyState transitions daylight, sunset, night, and storm lighting', () => {
  const noon = getSunAndSkyState(12, 'clear');
  const night = getSunAndSkyState(23, 'clear');
  const storm = getSunAndSkyState(12, 'thunderstorm');

  assert.equal(noon.phaseLabel, 'Morning');
  assert.equal(noon.streetLightsOn, false);
  assert.ok(noon.sunIntensity > night.sunIntensity);

  assert.equal(night.phaseLabel, 'Night');
  assert.equal(night.streetLightsOn, true);
  assert.ok(night.starOpacity > 0.5);

  assert.equal(storm.streetLightsOn, true);
  assert.ok(storm.sunIntensity < noon.sunIntensity);
});

test('2x expanded map supports bridges over Narmada River, deep river water, and new districts', () => {
  assert.ok(WORLD_RADIUS >= 250);

  // On Central Bridge (z = 0, x = 103): dry drivable deck above water
  assert.equal(isOnRiverBridge(103, 0), true);
  assert.ok(groundHeightAt(103, 0) > 0);
  assert.equal(getWaterDepthAt(103, 0), 0);

  // In Narmada River away from bridges (z = 30, x = 103): deep swimmable water
  assert.equal(isOnRiverBridge(103, 30), false);
  assert.ok(groundHeightAt(103, 30) < -3);
  assert.ok(getWaterDepthAt(103, 30) > 3);

  // New expanded districts
  assert.equal(getDistrictAt(34, -118), 'Downtown Financial Core');
  assert.equal(getDistrictAt(164, -56), 'Indrapur Int. Airport');
  assert.equal(getDistrictAt(156, 88), 'Narmada Cargo Port');
  assert.equal(getDistrictAt(-138, -98), 'Heavy Industrial Zone');
  assert.equal(getDistrictAt(-128, 116), 'Greenview Suburbs');
  assert.equal(getDistrictAt(103, 30), 'Narmada River');
});

test('resolveCollisionAABB pushes ground actors outside buildings while high-flying aircraft clear roofs', () => {
  const colliders = [{ id: 'b1', minX: -5, maxX: 5, minZ: -5, maxZ: 5, height: 12 }];
  const hit = resolveCollisionAABB(4.6, 0, 1.0, colliders, WORLD_RADIUS - 10, 0);
  assert.equal(hit.collided, true);
  assert.ok(hit.x >= 5.99);

  // Flying at y = 20 above 12m building clears cleanly
  const flyOver = resolveCollisionAABB(0, 0, 2.0, colliders, WORLD_RADIUS - 10, 20);
  assert.equal(flyOver.collided, false);
});

test('rigid-body vehicle-to-vehicle collision prevents pass-through and transfers momentum by mass', () => {
  // Fast sedan colliding with parked motorcycle
  const res = resolveVehicleVehicleCollision(
    { x: 0, z: 0, vx: 20, vz: 0, radius: 2.0, mass: 1.5 },
    { x: 2.5, z: 0, vx: 0, vz: 0, radius: 1.2, mass: 0.6 },
    0.45
  );
  assert.equal(res.collided, true);
  assert.ok(res.impactSpeed >= 19.9);
  // Vehicles must be separated >= sum of radii (3.2)
  const sepDist = Math.hypot(res.bx - res.ax, res.bz - res.az);
  assert.ok(sepDist >= 3.19);
  // Lighter bike gets pushed forward strongly; heavier car slows down
  assert.ok(res.bvx > 15);
  assert.ok(res.avx < 20);
});

test('pedestrians separate cleanly from vehicles and steer around obstacles', () => {
  const sep = resolveCircleSeparation(1.0, 0, 0.5, 0, 0, 2.0);
  assert.equal(sep.collided, true);
  assert.ok(Math.hypot(sep.x, sep.z) >= 2.5);

  const avoid = computeAvoidanceVelocity(0, 0, 10, 0, 3.0, [{ x: 2.0, z: 0, radius: 1.8 }]);
  // Should deflect laterally (vz !== 0) rather than walking straight into obstacle
  assert.ok(Math.abs(avoid.vz) > 0.2);
});

test('stepVehiclePhysics supports rocket boost, braking, steering, and high-speed stability', () => {
  const specs = { maxSpeed: 30, acceleration: 20, handling: 2.5 };
  let state = { x: 0, z: 0, yaw: 0, speed: 0, steerAngle: 0 };

  for (let i = 0; i < 30; i++) {
    state = stepVehiclePhysics(
      state,
      { throttle: 1, brake: 0, steer: 0.4, handbrake: false, boost: true },
      specs,
      0.05
    );
  }
  assert.ok(state.speed > 30); // Exceeds normal maxSpeed under rocket boost
  assert.ok(state.yaw > 0);

  const beforeBrake = state.speed;
  state = stepVehiclePhysics(
    state,
    { throttle: 0, brake: 0, steer: 0, handbrake: true },
    specs,
    0.05
  );
  assert.ok(state.speed < beforeBrake);
});

test('stepAircraftPhysics lifts helicopters vertically and flies airplanes forward at runway speed', () => {
  const heliSpecs = { maxSpeed: 44, acceleration: 24, handling: 2.6 };
  let heli = { x: 164, y: 0, z: -56, yaw: 0, pitch: 0, roll: 0, speed: 0, vy: 0 };
  for (let i = 0; i < 20; i++) {
    heli = stepAircraftPhysics(
      heli,
      { throttle: 0.5, brake: 0, steer: 0, ascend: true, descend: false },
      heliSpecs,
      true,
      0,
      0.05
    );
  }
  assert.ok(heli.y > 5, 'Helicopter should ascend vertically from standstill');

  const jetSpecs = { maxSpeed: 62, acceleration: 30, handling: 2.2 };
  let jet = { x: 164, y: 0, z: -100, yaw: 0, pitch: 0, roll: 0, speed: 24, vy: 0 };
  for (let i = 0; i < 20; i++) {
    jet = stepAircraftPhysics(
      jet,
      { throttle: 1, brake: 0, steer: 0.2, ascend: true, descend: false },
      jetSpecs,
      false,
      0,
      0.05
    );
  }
  assert.ok(jet.y > 4, 'Airplane should lift off at runway speed');
  assert.ok(jet.z > -100);
});

test('stepVehicleWaterState gradually floods and sinks vehicles based on buoyancy', () => {
  let heavy = { submerged: 0, health: 100, y: 0, speedMultiplier: 1, sunk: false };
  let light = { submerged: 0, health: 100, y: 0, speedMultiplier: 1, sunk: false };

  for (let i = 0; i < 40; i++) {
    heavy = stepVehicleWaterState(heavy.submerged, heavy.health, heavy.y, 4.0, -4.5, 0.18, 0.05);
    light = stepVehicleWaterState(light.submerged, light.health, light.y, 4.0, -4.5, 0.65, 0.05);
  }
  assert.ok(heavy.submerged > light.submerged, 'Heavy low-buoyancy vehicle sinks faster');
  assert.ok(heavy.speedMultiplier < 0.7);
  assert.ok(heavy.y < -0.5);
});

test('applyBankTransaction, police search/decay, companion tiers, and backward-compatible v1 save migration', () => {
  const dep = applyBankTransaction(5000, 10000, 'deposit', 2000, 'Day 1 · 10:00');
  assert.equal(dep.ok, true);
  assert.equal(dep.cash, 3000);
  assert.equal(dep.bankBalance, 12000);

  const overWithdraw = applyBankTransaction(500, 1000, 'withdraw', 5000, 'Day 1 · 10:05');
  assert.equal(overWithdraw.ok, false);

  assert.equal(computeJobReward(1000, 80, true), 1560);

  const wChase = evaluateWantedLevel(0, 0, 2, true, 0.05);
  assert.equal(wChase.stars, 2);
  assert.equal(wChase.policeState, 'chasing');

  const wSearch = evaluateWantedLevel(2, 5.0, 0, false, 0.5);
  assert.equal(wSearch.policeState, 'searching');
  assert.equal(wSearch.stars, 2);

  const wClear = evaluateWantedLevel(1, 0.2, 0, false, 0.5);
  assert.equal(wClear.stars, 0);
  assert.equal(wClear.policeState, 'none');

  assert.equal(getRelationshipTier(85, true), 'Partner');
  assert.equal(getRelationshipTier(85, false), 'Close Friend');

  // Backward compatibility with v1 save JSON lacking new fields
  const v1Raw = JSON.stringify({ version: 1, cash: 8888, completedJobs: 3 });
  const migrated = deserializeSaveData(v1Raw);
  assert.equal(migrated.cash, 8888);
  assert.equal(migrated.completedJobs, 3);
  assert.equal(migrated.pedestrianDensity, 'medium');
  assert.equal(migrated.completedMissions, 0);
  assert.ok(Array.isArray(migrated.npcFriends));

  const save = createInitialSaveData();
  save.cash = 9876;
  const restored = deserializeSaveData(serializeSaveData(save));
  assert.equal(restored.cash, 9876);
  assert.equal(deserializeSaveData('invalid-json').cash, createInitialSaveData().cash);
});

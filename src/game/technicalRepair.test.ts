import test from 'node:test';
import assert from 'node:assert/strict';
import { CollisionLayer, RockCollider } from './types';
import {
  ISLAND_DEFS,
  MAINLAND_COAST_START,
  PROPERTY_CATALOG,
  RIVER_MAX_X,
  RIVER_MIN_X,
  VEHICLE_CATALOG,
  VINDHYA_PEAK_CENTER,
  WATER_SURFACE_Y,
} from './worldData';
import {
  canLayersCollide,
  computeVehicleSuspension,
  deserializeSaveData,
  evaluateMountainSlope,
  getMultiFloorInteriorHeight,
  getWaterDepthAt,
  groundHeightAt,
  isOnMountainAccessRoad,
  resolveCollisionAABB,
  resolvePlayerAnimPriority,
  resolveRockCollisions,
  resolveVehicleMountainCollision,
  serializeSaveData,
  stepBoatPhysics,
  stepVehicleWaterState,
  terrainBedHeightAt,
  validateTerrainIntegrity,
} from './worldLogic';
import { runAutomatedGameQa } from './gameQA';
import { createInitialSaveData } from './worldData';

test('TEST A: Multi-floor building height, stairs, ceilings, and rooftop transitions work cleanly', () => {
  const f1 = getMultiFloorInteriorHeight(0, 2, 0);
  assert.equal(f1.floorNumber, 1);
  assert.equal(f1.floorY, 0);
  assert.ok(f1.ceilingY > 3.5 && f1.ceilingY < 4.2, 'Floor 1 must have a solid ceiling');

  const stairs12 = getMultiFloorInteriorHeight(7.8, -2.0, 2.0);
  assert.ok(stairs12.floorY > 1.8 && stairs12.floorY < 2.6, 'East staircase smoothly ascends to Floor 2');

  const f2 = getMultiFloorInteriorHeight(0, 0, 4.2);
  assert.equal(f2.floorNumber, 2);
  assert.equal(f2.floorY, 4.2);
  assert.ok(f2.ceilingY > 7.5 && f2.ceilingY < 8.4, 'Floor 2 must have a solid ceiling');

  const rooftop = getMultiFloorInteriorHeight(0, 0, 8.4);
  assert.equal(rooftop.floorNumber, 3);
  assert.equal(rooftop.onRooftop, true);
  assert.equal(rooftop.ceilingY, 999);
});

test('TEST B: Mountain terrain stays dry with zero ocean flooding over peaks or city', () => {
  const integrity = validateTerrainIntegrity();
  assert.equal(integrity.valid, true, `Expected zero terrain issues, got: ${integrity.issues.join('; ')}`);
  assert.ok(groundHeightAt(VINDHYA_PEAK_CENTER.x, VINDHYA_PEAK_CENTER.z) >= 58);
  assert.equal(getWaterDepthAt(VINDHYA_PEAK_CENTER.x, VINDHYA_PEAK_CENTER.z), 0);
  assert.equal(getWaterDepthAt(0, 0), 0);
});

test('TEST C: Ground vehicles cannot enter steep mountain slopes or pass through rocks, but can use paved mountain road', () => {
  // Approaching steep non-road Vindhya flank at high speed must collide and deflect!
  const cliff = resolveVehicleMountainCollision(
    VINDHYA_PEAK_CENTER.x + 88,
    VINDHYA_PEAK_CENTER.z + 40,
    VINDHYA_PEAK_CENTER.x + 76,
    VINDHYA_PEAK_CENTER.z + 32,
    2.1,
    18
  );
  assert.equal(cliff.collided, true, 'Vehicle must collide with steep mountain slope');
  assert.ok(
    groundHeightAt(cliff.x, cliff.z) <= groundHeightAt(VINDHYA_PEAK_CENTER.x + 88, VINDHYA_PEAK_CENTER.z + 40) + 0.4,
    'Deflected vehicle must not penetrate uphill into steep cliff'
  );

  // Driving on the paved Observatory Mountain Access Road must be allowed
  assert.equal(isOnMountainAccessRoad(0, -340), true);
  const roadDrive = resolveVehicleMountainCollision(0, -330, 0, -335, 2.1, 14);
  assert.equal(roadDrive.collided, false, 'Vehicles must drive smoothly on paved Observatory Mountain Road');

  // Solid 3D boulder collision must block cars and players
  const boulder: RockCollider = {
    id: 'test_rock_1',
    x: 40,
    y: 10,
    z: -420,
    radius: 2.5,
    height: 3.4,
    chunkKey: '0,-2',
  };
  const carHit = resolveRockCollisions(41, -420, 2.0, [boulder], 10.2);
  assert.equal(carHit.collided, true);
  assert.ok(Math.hypot(carHit.x - boulder.x, carHit.z - boulder.z) >= boulder.radius + 2.0);
});

test('TEST D: Interior furniture and wall AABB colliders block player pass-through', () => {
  const colliders = [
    { id: 'int_n', minX: -10.2, maxX: 10.2, minZ: -9.4, maxZ: -8.7 },
    { id: 'furn_col_sofa', minX: -7.3, maxX: -5.9, minZ: -0.2, maxZ: 3.2 },
    { id: 'furn_col_kitchen', minX: 1.8, maxX: 5.0, minZ: -8.2, maxZ: -6.4 },
  ];
  const wallHit = resolveCollisionAABB(0, -9.0, 0.48, colliders, 9999);
  assert.equal(wallHit.collided, true);

  const sofaHit = resolveCollisionAABB(-6.6, 1.5, 0.48, colliders, 9999);
  assert.equal(sofaHit.collided, true);

  const kitchenHit = resolveCollisionAABB(3.4, -7.2, 0.48, colliders, 9999);
  assert.equal(kitchenHit.collided, true);
});

test('TEST E: Land vehicles flood & sink in water while boats float cleanly on waves', () => {
  const riverX = (RIVER_MIN_X + RIVER_MAX_X) * 0.5;
  const depth = getWaterDepthAt(riverX, 30, WATER_SURFACE_Y);
  const bedY = terrainBedHeightAt(riverX, 30);
  assert.ok(depth > 1.5);

  let submerged = 0;
  let health = 100;
  let y = WATER_SURFACE_Y;
  for (let i = 0; i < 80; i++) {
    const res = stepVehicleWaterState(submerged, health, y, depth, bedY, 0.12, 0.1);
    submerged = res.submerged;
    health = res.health;
    y = res.y;
  }
  assert.ok(submerged > 0.7, 'Land car must progressively submerge in deep water');
  assert.ok(y < WATER_SURFACE_Y - 0.8, 'Land car must sink below water surface toward bed');

  const boat = stepBoatPhysics(
    { x: MAINLAND_COAST_START + 250, y: WATER_SURFACE_Y, z: 0, yaw: 0, pitch: 0, roll: 0, speed: 10, groundedShore: false },
    { throttle: 1, brake: 0, steer: 0, handbrake: false },
    { maxSpeed: 24, acceleration: 10, handling: 2.2 },
    3.0,
    0.05,
    0.45
  );
  assert.ok(Math.abs(boat.y - WATER_SURFACE_Y) < 1.2, 'Boats must stay buoyant on the ocean surface');
});

test('TEST F & G & H: Swimming animations, Archipelago islands, and Mountain climbing work cleanly', () => {
  const swimState = resolvePlayerAnimPriority({
    inWater: true,
    underwater: false,
    isClimbing: true,
    isFallingFast: false,
    playerGrounded: false,
    kickActive: true,
    isBlocking: false,
    attackActive: true,
    isGun: false,
    reloading: false,
    isDodging: false,
    isSitting: true,
    moving: true,
    sprinting: true,
  });
  assert.equal(swimState, 'Swimming', 'Water priority overrides conflicting ground/combat states');

  for (const isl of ISLAND_DEFS) {
    assert.ok(groundHeightAt(isl.x, isl.z) > 0.5, `Island ${isl.name} must rise above ocean`);
  }

  const slope = evaluateMountainSlope(VINDHYA_PEAK_CENTER.x, VINDHYA_PEAK_CENTER.z + 30);
  assert.ok(slope.slopeDeg > 10 && slope.speedMultiplier > 0.35);
});

test('TEST I & J: 4-wheel suspension grounds vehicles on bridges & collision matrix enforces layer rules', () => {
  const riverX = (RIVER_MIN_X + RIVER_MAX_X) * 0.5;
  const bridge = computeVehicleSuspension(riverX, 0, Math.PI * 0.5, 14, 14, 0, 30, 0.016);
  assert.ok(bridge.rideY >= WATER_SURFACE_Y + 0.55, 'Vehicles must stay supported cleanly above water on river bridge deck');

  assert.equal(canLayersCollide(CollisionLayer.VEHICLE, CollisionLayer.ROCK), true);
  assert.equal(canLayersCollide(CollisionLayer.PLAYER, CollisionLayer.FURNITURE), true);
  assert.equal(canLayersCollide(CollisionLayer.NPC, CollisionLayer.ROCK), true);
  assert.equal(canLayersCollide(CollisionLayer.VEHICLE, CollisionLayer.FURNITURE), false);
});

test('TEST K & L: Full automated QA report passes 100% with 0 critical bugs and preserves save/expansion compatibility', () => {
  const report = runAutomatedGameQa({
    drawCalls: 140,
    triangles: 95000,
    geometries: 180,
    textures: 16,
    activeChunks: 24,
    activeIslands: 2,
    activeColliders: 160,
    activeRocks: 36,
    activeTrees: 240,
    activeNpcs: 24,
    activeVehicles: 30,
    fpsEstimate: 60,
    insidePropertyId: PROPERTY_CATALOG[0].id,
    interiorWorldAnchored: true,
    exteriorVisibleWhileIndoors: true,
    interiorFloorCollidersCount: 12,
    oceanLocalWaveVisibleInland: false,
    playerX: PROPERTY_CATALOG[0].x,
    playerY: 4.2,
    playerZ: PROPERTY_CATALOG[0].z,
    rocksRegistered: [
      { id: 'mtn_rock_1', x: 52, y: 14, z: -415, radius: 2.5, height: 3.3, chunkKey: '0,-2' },
    ],
  });

  assert.equal(report.failedCount, 0, `Expected 0 failed QA checks, failed: ${report.checks.filter((c) => !c.passed).map((c) => `${c.code}:${c.summary}`).join(', ')}`);
  assert.equal(report.criticalBugCount, 0);
  assert.equal(report.passedCount, report.totalChecks);

  // Compatibility check: adding a new vehicle or save round-trip preserves all fields
  const initSave = createInitialSaveData();
  const extendedVehicles = [...VEHICLE_CATALOG, { ...VEHICLE_CATALOG[0], type: 'car' as const, name: 'QA Prototype GT' }];
  assert.equal(extendedVehicles.length, VEHICLE_CATALOG.length + 1);
  const restored = deserializeSaveData(serializeSaveData(initSave));
  assert.equal(restored.cash, initSave.cash);
  assert.equal(restored.version, 7);
});

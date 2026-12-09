import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyArmorAndDamage,
  applyBankTransaction,
  computeAvoidanceVelocity,
  computeBailCost,
  computeElectionOutcome,
  computeFallDamage,
  computeJobReward,
  computeTerritoryTribute,
  computeVehicleNpcImpact,
  deserializeSaveData,
  evaluateMountainSlope,
  evaluateWantedLevel,
  formatClock,
  getActiveStreamChunks,
  getDistrictAt,
  getIslandAt,
  getMultiFloorInteriorHeight,
  getNearestPort,
  getOceanRegionAt,
  getOceanWaveHeight,
  getRelationshipTier,
  getSunAndSkyState,
  getWantedTierLabel,
  getWaterDepthAt,
  groundHeightAt,
  isInsideRestrictedZone,
  isOnRiverBridge,
  resolveCameraCollision,
  resolveCircleSeparation,
  resolveCollisionAABB,
  resolveTreeCollisions,
  resolveVehicleVehicleCollision,
  serializeSaveData,
  stepAircraftPhysics,
  stepBoatPhysics,
  stepHealthRegeneration,
  stepSpacecraftFlight,
  stepVehiclePhysics,
  stepVehicleWaterState,
} from './worldLogic';
import {
  createInitialSaveData,
  INITIAL_TERRITORIES,
  ISLAND_DEFS,
  OCEAN_REGIONS,
  OCEAN_WORLD_LIMIT,
  PORT_DEFS,
  SHIPPING_ROUTES,
  VINDHYA_PEAK_HEIGHT,
  WATER_SURFACE_Y,
  WORLD_RADIUS,
} from './worldData';
import {
  blendRigScalar,
  computeBusinessEmpireSummary,
  computeFootSlopeIK,
  createInitialDynamicWorldState,
  evaluateNpcSchedule,
  getSeasonAtmosphere,
  getSeasonForDay,
  NpcScheduleProfile,
  solveTwoBoneIK,
  stepDynamicWorldHour,
} from './worldSim';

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
  assert.equal(restored.version, 7);
  assert.ok(restored.megaWorld && Array.isArray(restored.megaWorld.discoveredDistricts));
  assert.ok(restored.weapons.length >= 4);
  assert.ok(Array.isArray(restored.completedMissionIds));
  assert.ok(Array.isArray(restored.missionHistory));
  assert.equal(restored.worldSim.businesses.length, 8);
  assert.equal(restored.worldSim.constructionProjects.length, 5);
  assert.equal(deserializeSaveData('invalid-json').cash, createInitialSaveData().cash);
});

test('applyArmorAndDamage and stepHealthRegeneration enforce dodge, block, helmet, armor, and passive regen', () => {
  const dodged = applyArmorAndDamage(100, 50, 50, 40, false, true, 1);
  assert.equal(dodged.evaded, true);
  assert.equal(dodged.health, 100);
  assert.equal(dodged.armor, 50);

  const blocked = applyArmorAndDamage(100, 50, 50, 40, true, false, 1);
  const unblocked = applyArmorAndDamage(100, 50, 50, 40, false, false, 1);
  assert.ok(blocked.healthLost < unblocked.healthLost, 'Blocking mitigates damage significantly');
  assert.ok(unblocked.armor < 50 && unblocked.helmetDurability < 50, 'Armor & helmet absorb impact');

  const ko = applyArmorAndDamage(10, 0, 0, 35, false, false, 1);
  assert.equal(ko.knockedOut, true);
  assert.equal(ko.health, 0);

  assert.equal(stepHealthRegeneration(60, 2.0, 1, 1.0), 60, 'No regen while recently in combat');
  assert.ok(stepHealthRegeneration(60, 6.0, 2, 1.0) > 63, 'Passive health regen activates out of combat');
});

test('6-star wanted levels, bail calculation, territory tribute, and elections behave accurately', () => {
  const w6 = evaluateWantedLevel(5, 10, 6, true, 0.05);
  assert.equal(w6.stars, 6);
  assert.equal(getWantedTierLabel(6), '6★ Maximum Gov Response');

  const normalBail = computeBailCost(4, false, 50);
  const mayorBail = computeBailCost(4, true, 50);
  assert.ok(mayorBail < normalBail, 'Mayor status lowers bail cost');

  const baseTribute = computeTerritoryTribute(INITIAL_TERRITORIES, false);
  const bonusTribute = computeTerritoryTribute(INITIAL_TERRITORIES, true);
  assert.ok(baseTribute > 0 && bonusTribute > baseTribute);

  const win = computeElectionOutcome(75, 70, 6, 1500);
  assert.equal(win.won, true);
  assert.ok(win.voteShare >= 51);
});

test('resolveCameraCollision pulls third-person camera forward in front of skyscrapers', () => {
  const wall = [{ id: 'tower', minX: -5, maxX: 5, minZ: 5, maxZ: 15, height: 40 }];
  const res = resolveCameraCollision(0, 2, 0, 0, 3, 12, wall);
  assert.equal(res.clipped, true);
  assert.ok(res.z < 6, 'Camera pulled in front of building wall');

  const clear = resolveCameraCollision(0, 2, 0, 0, 3, -8, wall);
  assert.equal(clear.clipped, false);
  assert.equal(clear.z, -8);
});

test('resolveTreeCollisions blocks both player and vehicles from passing through trees', () => {
  const trees = [
    { id: 'tree_1', x: 10, z: 10, radius: 0.85, height: 8, chunkKey: '0,0' },
  ];
  const playerHit = resolveTreeCollisions(10.5, 10, 0.55, trees, 0);
  assert.equal(playerHit.collided, true);
  assert.equal(playerHit.hitTreeId, 'tree_1');
  assert.ok(Math.hypot(playerHit.x - 10, playerHit.z - 10) >= 1.4, 'Player pushed outside trunk radius');

  const carHit = resolveTreeCollisions(11.2, 10, 1.9, trees, 0);
  assert.equal(carHit.collided, true);
  assert.ok(Math.hypot(carHit.x - 10, carHit.z - 10) >= 2.75, 'Vehicle pushed outside trunk radius');

  const highAircraft = resolveTreeCollisions(10, 10, 2.0, trees, 16);
  assert.equal(highAircraft.collided, false, 'Aircraft flying above canopy clears tree');
});

test('computeFallDamage scales accurately across safe, light, heavy, and critical fall heights', () => {
  const safe = computeFallDamage(2.5);
  assert.equal(safe.damage, 0);
  assert.equal(safe.severity, 'none');

  const roofFall = computeFallDamage(8.4);
  assert.ok(roofFall.damage >= 26 && roofFall.damage <= 40, 'Rooftop 8.4m drop deals meaningful fall damage');
  assert.equal(roofFall.severity, 'heavy');
  assert.ok(roofFall.impairmentSec >= 2.0);

  const skyFall = computeFallDamage(28);
  assert.equal(skyFall.damage, 100);
  assert.equal(skyFall.severity, 'critical');
});

test('computeVehicleNpcImpact launches NPC with knockback, knockout timer, and police alert', () => {
  const slowTouch = computeVehicleNpcImpact(1.2, 0, 0, 0, 0, 1.5, 2.2);
  assert.equal(slowTouch.hit, false, 'Very slow vehicle touch does not launch NPC');

  const fastHit = computeVehicleNpcImpact(18, 0, 0, 0, 0.2, 1.6, 2.4);
  assert.equal(fastHit.hit, true);
  assert.ok(fastHit.knockVz > 8, 'NPC launched forward along vehicle heading');
  assert.ok(fastHit.knockVy >= 4, 'NPC lifted slightly upward into tumble');
  assert.ok(fastHit.knockoutSec >= 10);
  assert.equal(fastHit.wantedSeverity, 2);
});

test('getMultiFloorInteriorHeight handles Floor 1, Stairs, Floor 2, Rooftop, and Roof Jump Ledge', () => {
  assert.equal(getMultiFloorInteriorHeight(0, 0, 0).floorNumber, 1);
  const midStair1 = getMultiFloorInteriorHeight(7.5, -2.0, 1.5);
  assert.ok(midStair1.floorY > 1.8 && midStair1.floorY < 2.6, 'Staircase 1->2 ramps smoothly');

  const floor2 = getMultiFloorInteriorHeight(0, 0, 4.2);
  assert.equal(floor2.floorNumber, 2);
  assert.equal(floor2.floorY, 4.2);

  const rooftop = getMultiFloorInteriorHeight(0, 0, 8.4);
  assert.equal(rooftop.floorNumber, 3);
  assert.equal(rooftop.onRooftop, true);
  assert.equal(rooftop.floorY, 8.4);

  const jumpOff = getMultiFloorInteriorHeight(0, 10.5, 8.4);
  assert.equal(jumpOff.offLedge, true);
  assert.equal(jumpOff.floorY, 0, 'Jumping off rooftop ledge drops to ground level');
});

test('5x Indian State expansion has ~5x area, new regions, lake, mountain, restricted base, and chunk streaming', () => {
  assert.ok(WORLD_RADIUS >= 550, '5x state radius >= 550m (~5x area vs 260m)');
  assert.equal(getDistrictAt(-360, -240), 'Ujjainpur Town');
  assert.equal(getDistrictAt(360, -310), 'Sanchi Hill Town');
  assert.equal(getDistrictAt(-380, 260), 'Riverbend Village');
  assert.equal(getDistrictAt(410, 220), 'ISRA Vikram Spaceport');
  assert.equal(getDistrictAt(-410, -30), 'Garuda Restricted Base');
  assert.equal(isInsideRestrictedZone(-410, -30), true);
  assert.ok(getWaterDepthAt(-245, 375) > 2.5, 'Satpura Lake is deep and swimmable');
  assert.ok(groundHeightAt(0, -435) > 20, 'Vindhya Mountain peak rises above 20m');

  const chunks = getActiveStreamChunks(0, 0, 180, 320);
  assert.ok(chunks.length >= 9 && chunks.length <= 25, 'Chunk streamer returns localized active chunks');
  assert.ok(chunks.includes('0,0'));
});

test('stepSpacecraftFlight moves spacecraft in 3D zero-G and manages fuel & energy', () => {
  let ship = { x: 0, y: 2600, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, fuel: 100, energy: 100 };
  for (let i = 0; i < 20; i++) {
    ship = stepSpacecraftFlight(
      ship,
      { thrust: 1, strafe: 0, yawDelta: 0.2, vertical: 0.5, boost: true },
      0.05
    );
  }
  assert.ok(ship.z > 5, 'Spacecraft accelerates forward in zero-G');
  assert.ok(ship.y > 2602, 'Vertical thrusters climb in 3D space');
  assert.ok(ship.fuel < 100 && ship.energy < 100, 'Thrusters and boost consume fuel & energy');
});

test('climbable Vindhya Mountain reaches 62m peak with smooth trail & climbing slope detection', () => {
  const baseH = groundHeightAt(0, -315);
  const obsH = groundHeightAt(0, -378);
  const midSlope = evaluateMountainSlope(0, -408);
  const peakH = groundHeightAt(0, -435);

  assert.ok(obsH > baseH + 8, 'Observatory plateau sits above foothills on drivable road');
  assert.ok(peakH >= VINDHYA_PEAK_HEIGHT - 0.5, 'Vindhya Summit Peak reaches 62m');
  assert.equal(midSlope.isClimbing, true, 'Steep mountain face activates climbing mode');
  assert.ok(midSlope.speedMultiplier >= 0.5 && midSlope.speedMultiplier < 1.0, 'Climbing applies steady upward grip speed without blocking');
});

test('continuous ocean surrounds all four sides of 10x mainland and defines 5 interconnected 5x ocean regions & 13 visitable islands', () => {
  // All 4 cardinal sides outside expanded 1765m mainland coastline are deep navigable ocean
  assert.ok(getWaterDepthAt(0, -2100) > 6, 'Northern Ocean surrounds north coast');
  assert.ok(getWaterDepthAt(0, 2100) > 6, 'Southern Ocean surrounds south coast');
  assert.ok(getWaterDepthAt(2100, 0) > 6, 'Eastern Ocean surrounds east coast');
  assert.ok(getWaterDepthAt(-2100, 0) > 6, 'Western Ocean surrounds west coast');

  // All 5 Ocean Regions identified cleanly
  assert.equal(OCEAN_REGIONS.length, 5);
  assert.equal(getOceanRegionAt(0, -2400).id, 'northern_ocean');
  assert.equal(getOceanRegionAt(0, 2400).id, 'southern_ocean');
  assert.equal(getOceanRegionAt(2400, 0).id, 'eastern_ocean');
  assert.equal(getOceanRegionAt(-2400, 0).id, 'western_ocean');
  assert.equal(getOceanRegionAt(2980, 2880).id, 'central_ocean');

  // Every island in all 5 regions has dry playable ground & port
  assert.equal(ISLAND_DEFS.length, 13);
  for (const isl of ISLAND_DEFS) {
    assert.ok(groundHeightAt(isl.x, isl.z) > 1.5, `${isl.name} has solid dry land`);
    assert.equal(getIslandAt(isl.x, isl.z)?.id, isl.id);
  }
  // Sahyadri Peak Island has a climbable island mountain peak (>40m)
  const sahyadri = ISLAND_DEFS.find((i) => i.id === 'isl_sahyadri_peak')!;
  assert.ok(
    groundHeightAt(sahyadri.x - sahyadri.radius * 0.14, sahyadri.z - sahyadri.radius * 0.24) > 40,
    'Sahyadri Peak Island has >40m climbable peak'
  );
  // Mahasagar Grand Island bridge spans its harbour channel cleanly
  const mahasagar = ISLAND_DEFS.find((i) => i.id === 'isl_mahasagar_grand')!;
  assert.ok(groundHeightAt(mahasagar.x, mahasagar.z + 120) >= 4.0, 'Mahasagar Grand Island bridge deck is solid');
  assert.ok(PORT_DEFS.length >= 17 && SHIPPING_ROUTES.length >= 14);
});

test('stepBoatPhysics floats on waves, steers/accelerates across ocean, and stops cleanly at beaches', () => {
  const wave = getOceanWaveHeight(2250, 2250, 2.5);
  assert.ok(Math.abs(wave) <= 1.2, 'Ocean wave height stays realistic');

  let boat = { x: 2200, y: WATER_SURFACE_Y, z: 100, yaw: Math.PI * 0.5, pitch: 0, roll: 0, speed: 0, groundedShore: false };
  const specs = { maxSpeed: 36, acceleration: 20, handling: 2.2 };
  for (let i = 0; i < 20; i++) {
    boat = stepBoatPhysics(boat, { throttle: 1, brake: 0, steer: 0.2, handbrake: false }, specs, i * 0.05, 0.05);
  }
  assert.ok(boat.speed > 10, 'Boat accelerates smoothly across open ocean');
  assert.ok(boat.x > 2210, 'Boat sails eastward toward Eastern Ocean islands');
  assert.ok(Math.abs(boat.y - WATER_SURFACE_Y) < 1.0, 'Boat floats cleanly at ocean surface');

  // Driving directly toward expanded mainland beach stops cleanly at shore without sailing onto land
  let shoreBoat = { x: 1785, y: WATER_SURFACE_Y, z: 0, yaw: -Math.PI * 0.5, pitch: 0, roll: 0, speed: 12, groundedShore: false };
  for (let i = 0; i < 30; i++) {
    shoreBoat = stepBoatPhysics(shoreBoat, { throttle: 1, brake: 0, steer: 0, handbrake: false }, specs, i * 0.05, 0.05);
  }
  assert.ok(shoreBoat.x > 1705, 'Boat cannot sail up onto dry mainland city');
  assert.ok(OCEAN_WORLD_LIMIT >= 4500, 'Defined 5x expanded ocean playable boundary exists');
  assert.ok(getNearestPort(180, 1720, 35)?.port.id === 'port_main_south');
});

test('analytic 2-bone IK solver and foot-slope grounding stay finite and bend naturally on mountain slopes', () => {
  const ik = solveTwoBoneIK(0.44, 0.43, -0.75, 0.14, 1);
  assert.ok(Number.isFinite(ik.upperAngle) && Number.isFinite(ik.lowerAngle));
  assert.ok(ik.lowerAngle > 0.1, 'Knee flexes forward when foot raises');

  const flat = computeFootSlopeIK(0, 0, false);
  const steep = computeFootSlopeIK(28, Math.PI * 0.5, true);
  assert.ok(steep.pelvisDrop > flat.pelvisDrop, 'Pelvis drops slightly to keep feet grounded on steep slopes');
  assert.ok(steep.leftAnklePitch < -0.2, 'Ankle tilts to match upward incline');

  const blended = blendRigScalar(0, 1.0, 12, 0.05);
  assert.ok(blended > 0.3 && blended < 0.8, 'Exponential rig pose blending interpolates smoothly');
});

test('independent 24h NPC scheduler handles full daily routine plus festival, protest, and panic reactions', () => {
  const profile: NpcScheduleProfile = {
    id: 'npc_test',
    personality: 'Streetwise',
    occupation: 'Merchant',
    homePos: { x: -60, z: -12 },
    workPos: { x: -34, z: -18 },
    shopPos: { x: 40, z: -24 },
    diningPos: { x: -36, z: 18 },
    socialPos: { x: 0, z: 20 },
    wakeHour: 6.5,
    workStartHour: 8.5,
    lunchHour: 13.0,
    workEndHour: 17.5,
    sleepHour: 22.5,
  };

  assert.equal(evaluateNpcSchedule(profile, 2.0).activity, 'sleeping');
  assert.equal(evaluateNpcSchedule(profile, 6.8).activity, 'waking');
  assert.equal(evaluateNpcSchedule(profile, 7.8).activity, 'commuting');
  assert.equal(evaluateNpcSchedule(profile, 10.5).activity, 'working');
  assert.equal(evaluateNpcSchedule(profile, 13.5).activity, 'dining');
  assert.equal(evaluateNpcSchedule(profile, 18.0).activity, 'shopping');
  assert.equal(evaluateNpcSchedule(profile, 20.0).activity, 'socializing');
  assert.equal(evaluateNpcSchedule(profile, 21.8).activity, 'returning_home');

  assert.equal(evaluateNpcSchedule(profile, 18.0, { festivalActive: true }).activity, 'cheering');
  assert.equal(evaluateNpcSchedule(profile, 18.0, { citizenMood: 'Restless' }).activity, 'protesting');
  assert.equal(evaluateNpcSchedule(profile, 12.0, { panicActive: true }).activity, 'fleeing');
});

test('dynamic world simulation cycles 4 seasons, computes business empire P&L, advances 3D construction, and updates mood', () => {
  assert.equal(getSeasonForDay(1), 'summer');
  assert.equal(getSeasonForDay(4), 'monsoon');
  assert.equal(getSeasonForDay(7), 'autumn');
  assert.equal(getSeasonForDay(10), 'winter');
  assert.ok(getSeasonAtmosphere('monsoon').rainChance > getSeasonAtmosphere('summer').rainChance);

  const world = createInitialDynamicWorldState();
  world.businesses[0].owned = true;
  world.businesses[0].level = 3;
  world.businesses[0].employees = 8;

  const pnl = computeBusinessEmpireSummary(world.businesses, world.economicGrowthRate, false);
  const pnlTaxCut = computeBusinessEmpireSummary(world.businesses, world.economicGrowthRate, true);
  assert.equal(pnl.ownedCount, 1);
  assert.ok(pnl.grossRevenuePerHour > pnl.totalExpensesPerHour);
  assert.ok(pnlTaxCut.netProfitPerHour > pnl.netProfitPerHour, 'Mayor tax cut increases business net profit');

  const initSave = createInitialSaveData();
  const step1 = stepDynamicWorldHour(world, { ...initSave.politics, publicReputation: 88, festivalActive: true }, 4);
  assert.equal(step1.nextWorld.season, 'monsoon');
  assert.equal(step1.nextWorld.citizenMood, 'Thriving');
  assert.ok(step1.nextWorld.cityPopulation > world.cityPopulation);
  assert.ok(
    step1.nextWorld.constructionProjects[0].progress > world.constructionProjects[0].progress,
    'Active construction project advances automatically each hour'
  );
  assert.ok(step1.hourlyBusinessNet > 0);
});



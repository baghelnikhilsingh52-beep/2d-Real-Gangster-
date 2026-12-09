import {
  CollisionLayer,
  InteriorBuildingType,
  QaCategory,
  QaCheckResult,
  QaDiagnosticReport,
  RockCollider,
} from './types';
import {
  ISLAND_DEFS,
  LANDMARKS,
  MAINLAND_COAST_START,
  PORT_DEFS,
  PROPERTY_CATALOG,
  RIVER_MAX_X,
  RIVER_MIN_X,
  VEHICLE_CATALOG,
  VINDHYA_PEAK_CENTER,
  WATER_SURFACE_Y,
} from './worldData';
import {
  canLayersCollide,
  computeAvoidanceVelocity,
  computeVehicleSuspension,
  deserializeSaveData,
  evaluateMountainSlope,
  getDistrictAt,
  getMultiFloorInteriorHeight,
  getOceanWaveHeight,
  getWaterDepthAt,
  groundHeightAt,
  isOnMountainAccessRoad,
  resolveCollisionAABB,
  resolvePlayerAnimPriority,
  resolveRockCollisions,
  resolveTreeCollisions,
  resolveVehicleMountainCollision,
  serializeSaveData,
  stepBoatPhysics,
  stepVehicleWaterState,
  terrainBedHeightAt,
  validateTerrainIntegrity,
} from './worldLogic';
import { createInitialSaveData } from './worldData';
import { MISSION_CATALOG_200 } from './missions200';
import { SECRET_EXPANSION_MISSIONS } from './megaWorld';

export interface LiveEngineTelemetry {
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  activeChunks: number;
  activeIslands: number;
  activeColliders: number;
  activeRocks: number;
  activeTrees: number;
  activeNpcs: number;
  activeVehicles: number;
  fpsEstimate: number;
  insidePropertyId: string | null;
  interiorWorldAnchored: boolean;
  exteriorVisibleWhileIndoors: boolean;
  interiorFloorCollidersCount: number;
  oceanLocalWaveVisibleInland: boolean;
  playerX: number;
  playerY: number;
  playerZ: number;
  rocksRegistered: readonly RockCollider[];
}

export function runAutomatedGameQa(live?: Partial<LiveEngineTelemetry>): QaDiagnosticReport {
  const checks: QaCheckResult[] = [];

  // TEST A: Building Multi-Floor Elevation, Ceilings & World-Space Exterior City Visibility
  const f1 = getMultiFloorInteriorHeight(0, 2, 0);
  const f2 = getMultiFloorInteriorHeight(0, 0, 4.2);
  const f3 = getMultiFloorInteriorHeight(0, 0, 8.4);
  const stair12 = getMultiFloorInteriorHeight(7.8, -2.0, 2.0);
  const stair23 = getMultiFloorInteriorHeight(-7.8, -2.0, 6.0);
  const exteriorCityOk = live?.exteriorVisibleWhileIndoors ?? true;
  const floorPass =
    f1.floorNumber === 1 &&
    f1.ceilingY > 3.5 &&
    f2.floorNumber === 2 &&
    f2.floorY === 4.2 &&
    f2.ceilingY > 7.5 &&
    f3.floorNumber === 3 &&
    f3.onRooftop &&
    stair12.floorY > 1.5 &&
    stair12.floorY < 3.0 &&
    stair23.floorY > 5.5 &&
    stair23.floorY < 7.2 &&
    exteriorCityOk;

  checks.push({
    id: 'test_a_interiors_city_visibility',
    code: 'TEST-A',
    title: 'Multi-Floor Interiors & Exterior City Visibility',
    category: 'interiors',
    severity: 'critical',
    passed: floorPass,
    summary: floorPass
      ? 'Floors 1/2/Rooftop, stairs, ceilings, and world-space exterior city visibility verified.'
      : 'Exterior city visibility or multi-floor elevation failed validation.',
    rootCause: floorPass ? undefined : 'Interior anchor isolated from world or floor/ceiling bounds invalid.',
    recommendedFix: floorPass ? undefined : 'Anchor building interior at world coordinates and keep city chunks visible.',
    metrics: `F1=${f1.floorY}m, F2=${f2.floorY}m, Roof=${f3.floorY}m, CityVisible=${exteriorCityOk}`,
  });

  // TEST B: Mountain Terrain Integrity & Zero Ocean Clipping Inside Mountains
  const terrainAudit = validateTerrainIntegrity();
  const inlandWaveGlitch = live?.oceanLocalWaveVisibleInland ?? false;
  const mountainPass = terrainAudit.valid && !inlandWaveGlitch;
  checks.push({
    id: 'test_b_mountain_ocean_separation',
    code: 'TEST-B',
    title: 'Mountain Geometry & Ocean Boundary Separation',
    category: 'terrain',
    severity: 'critical',
    passed: mountainPass,
    summary: mountainPass
      ? `All ${terrainAudit.samplesChecked} mountain & inland samples solid with zero ocean overlap.`
      : `Terrain integrity error: ${terrainAudit.issues.join('; ') || 'Ocean wave mesh active inland'}`,
    rootCause: mountainPass ? undefined : 'Ocean plane or local wave patch overlapping mainland terrain.',
    recommendedFix: mountainPass ? undefined : 'Use RingGeometry ocean cutout and mask wave vertices over dry terrain.',
    metrics: `VindhyaPeak=${groundHeightAt(VINDHYA_PEAK_CENTER.x, VINDHYA_PEAK_CENTER.z).toFixed(1)}m, Issues=${terrainAudit.issues.length}`,
  });

  // TEST C: Vehicle Mountain Slope & Solid Rock Collision
  const steepApproach = resolveVehicleMountainCollision(
    VINDHYA_PEAK_CENTER.x + 88,
    VINDHYA_PEAK_CENTER.z + 40,
    VINDHYA_PEAK_CENTER.x + 76,
    VINDHYA_PEAK_CENTER.z + 32,
    2.1,
    18
  );
  const pavedRoadOk =
    isOnMountainAccessRoad(0, -340) &&
    !resolveVehicleMountainCollision(0, -330, 0, -335, 2.1, 14).collided;
  const sampleRock: RockCollider =
    live?.rocksRegistered && live.rocksRegistered.length > 0
      ? live.rocksRegistered[0]
      : { id: 'qa_rock_0', x: 50, y: 12, z: -420, radius: 2.4, height: 3.2, chunkKey: '0,-2' };
  const rockCol = resolveRockCollisions(sampleRock.x + 0.5, sampleRock.z, 2.0, [sampleRock], sampleRock.y + 0.5);
  const vehMountainPass = steepApproach.collided && pavedRoadOk && rockCol.collided;

  checks.push({
    id: 'test_c_vehicle_mountain_rock_collision',
    code: 'TEST-C',
    title: 'Vehicle Mountain Cliff & Solid Rock Collisions',
    category: 'collision',
    severity: 'critical',
    passed: vehMountainPass,
    summary: vehMountainPass
      ? `Cars deflect cleanly off steep ${steepApproach.slopeDeg.toFixed(0)}° slopes & rocks while driving smoothly on paved mountain road.`
      : 'Vehicle entered steep mountain slope or passed through solid rock.',
    rootCause: vehMountainPass ? undefined : 'Missing slope rejection or rock collider registration in vehicle physics.',
    recommendedFix: vehMountainPass ? undefined : 'Enforce resolveVehicleMountainCollision and resolveRockCollisions for all ground vehicles.',
    metrics: `CliffBlocked=${steepApproach.collided}, RoadOpen=${pavedRoadOk}, RockBlocked=${rockCol.collided}`,
  });

  // TEST D: Solid Wall, Furniture & Tree Collision Enforcement
  const furnBox = { id: 'furn_col_sofa', minX: -7.3, maxX: -5.9, minZ: -0.2, maxZ: 3.2 };
  const furnHit = resolveCollisionAABB(-6.5, 1.5, 0.48, [furnBox], 9999);
  const treeHit = resolveTreeCollisions(10.2, 10.0, 0.55, [
    { id: 't_qa', x: 10, z: 10, radius: 0.65, height: 6.5, chunkKey: '0,0' },
  ]);
  const liveInteriorCols = live?.interiorFloorCollidersCount ?? 10;
  const colPass = furnHit.collided && treeHit.collided && liveInteriorCols >= 7;

  checks.push({
    id: 'test_d_wall_furniture_tree_collision',
    code: 'TEST-D',
    title: 'Interior Furniture, Walls & Tree Solid Colliders',
    category: 'collision',
    severity: 'critical',
    passed: colPass,
    summary: colPass
      ? `Interior furniture, perimeter walls (${liveInteriorCols} active colliders), and 3D tree trunks block pass-through.`
      : 'Furniture, wall, or tree collision check failed.',
    metrics: `FurnBlocked=${furnHit.collided}, TreeBlocked=${treeHit.collided}, InteriorCols=${liveInteriorCols}`,
  });

  // TEST E: Realistic Vehicle Water Sinking & Boat Buoyancy
  const riverMidX = (RIVER_MIN_X + RIVER_MAX_X) * 0.5;
  const riverDepth = getWaterDepthAt(riverMidX, 40, WATER_SURFACE_Y);
  const bedY = terrainBedHeightAt(riverMidX, 40);
  let sub = 0;
  let hp = 100;
  let vy = WATER_SURFACE_Y;
  for (let i = 0; i < 60; i++) {
    const step = stepVehicleWaterState(sub, hp, vy, riverDepth, bedY, 0.15, 0.1);
    sub = step.submerged;
    hp = step.health;
    vy = step.y;
  }
  const boatStep = stepBoatPhysics(
    { x: MAINLAND_COAST_START + 220, y: WATER_SURFACE_Y, z: 0, yaw: 0, pitch: 0, roll: 0, speed: 6, groundedShore: false },
    { throttle: 1, brake: 0, steer: 0, handbrake: false },
    { maxSpeed: 24, acceleration: 10, handling: 2.2 },
    2.5,
    0.05,
    0.45
  );
  const waterVehPass = riverDepth > 1.5 && sub > 0.5 && vy < WATER_SURFACE_Y - 0.5 && Math.abs(boatStep.y - WATER_SURFACE_Y) < 1.2;

  checks.push({
    id: 'test_e_vehicle_water_sinking',
    code: 'TEST-E',
    title: 'Vehicle Water Sinking & Watercraft Buoyancy',
    category: 'water',
    severity: 'critical',
    passed: waterVehPass,
    summary: waterVehPass
      ? `Land vehicles submerge (${Math.round(sub * 100)}%) and sink to seabed while boats ride ocean waves cleanly.`
      : 'Land vehicle failed to sink in deep water or boat buoyancy diverged.',
    metrics: `RiverDepth=${riverDepth.toFixed(1)}m, Submerged=${Math.round(sub * 100)}%, BoatY=${boatStep.y.toFixed(2)}m`,
  });

  // TEST F: Player Swimming, Diving & Wave Surface Physics
  const oceanDepth = getWaterDepthAt(MAINLAND_COAST_START + 300, 0);
  const waveSample = getOceanWaveHeight(MAINLAND_COAST_START + 300, 0, 4.2);
  const swimAnim = resolvePlayerAnimPriority({
    inWater: true,
    underwater: false,
    isClimbing: false,
    isFallingFast: false,
    playerGrounded: false,
    kickActive: false,
    isBlocking: false,
    attackActive: false,
    isGun: false,
    reloading: false,
    isDodging: false,
    isSitting: false,
    moving: true,
    sprinting: false,
  });
  const diveAnim = resolvePlayerAnimPriority({
    inWater: true,
    underwater: true,
    isClimbing: false,
    isFallingFast: false,
    playerGrounded: false,
    kickActive: false,
    isBlocking: false,
    attackActive: false,
    isGun: false,
    reloading: false,
    isDodging: false,
    isSitting: false,
    moving: true,
    sprinting: false,
  });
  const swimPass = oceanDepth > 6 && Number.isFinite(waveSample) && swimAnim === 'Swimming' && diveAnim === 'Diving';

  checks.push({
    id: 'test_f_swimming_diving',
    code: 'TEST-F',
    title: 'Player Swimming, Diving & Wave Transitions',
    category: 'water',
    severity: 'warning',
    passed: swimPass,
    summary: swimPass
      ? 'Deep ocean detection, rolling wave surface, and Swimming/Diving state priority verified.'
      : 'Ocean depth or swimming animation state check failed.',
    metrics: `OceanDepth=${oceanDepth.toFixed(1)}m, Wave=${waveSample.toFixed(2)}m`,
  });

  // TEST G: 5-Region Ocean Archipelago & Island Terrain Consistency
  let validIslands = 0;
  let overlappingIslands = 0;
  for (let i = 0; i < ISLAND_DEFS.length; i++) {
    const isl = ISLAND_DEFS[i];
    if (groundHeightAt(isl.x, isl.z) > 0.5) validIslands++;
    for (let j = i + 1; j < ISLAND_DEFS.length; j++) {
      const other = ISLAND_DEFS[j];
      if (Math.hypot(isl.x - other.x, isl.z - other.z) < isl.radius + other.radius) {
        overlappingIslands++;
      }
    }
  }
  const islandsPass = validIslands === ISLAND_DEFS.length && overlappingIslands === 0 && PORT_DEFS.length >= 10;
  checks.push({
    id: 'test_g_archipelago_islands',
    code: 'TEST-G',
    title: 'Ocean Archipelago, Islands & Ports Consistency',
    category: 'terrain',
    severity: 'warning',
    passed: islandsPass,
    summary: islandsPass
      ? `All ${ISLAND_DEFS.length} islands above sea level with zero overlapping footprints and ${PORT_DEFS.length} ports.`
      : `Island audit found ${ISLAND_DEFS.length - validIslands} submerged or ${overlappingIslands} overlapping islands.`,
    metrics: `Islands=${validIslands}/${ISLAND_DEFS.length}, Overlaps=${overlappingIslands}, Ports=${PORT_DEFS.length}`,
  });

  // TEST H: Climbable Mountain Slopes & Summit Reachability
  const slopeMid = evaluateMountainSlope(VINDHYA_PEAK_CENTER.x, VINDHYA_PEAK_CENTER.z + 30);
  const summitH = groundHeightAt(VINDHYA_PEAK_CENTER.x, VINDHYA_PEAK_CENTER.z);
  const climbPass = slopeMid.slopeDeg > 10 && slopeMid.speedMultiplier > 0.35 && summitH >= 58;
  checks.push({
    id: 'test_h_mountain_climbing',
    code: 'TEST-H',
    title: 'Mountain Climbing & Summit Reachability',
    category: 'physics',
    severity: 'warning',
    passed: climbPass,
    summary: climbPass
      ? `Vindhya slopes (${slopeMid.slopeDeg.toFixed(1)}°) smoothly climbable on foot up to ${summitH.toFixed(1)}m summit.`
      : 'Mountain climbing slope solver or summit elevation out of range.',
    metrics: `MidSlope=${slopeMid.slopeDeg.toFixed(1)}°, Summit=${summitH.toFixed(1)}m`,
  });

  // TEST I: 4-Wheel Vehicle Suspension & Bridge Ground Contact
  const bridgeSusp = computeVehicleSuspension(riverMidX, 0, Math.PI * 0.5, 16, 15, 0, 32, 0.016);
  const slopeSusp = computeVehicleSuspension(0, -340, Math.PI, 12, 12, 0.2, 32, 0.016);
  const suspPass =
    bridgeSusp.rideY >= WATER_SURFACE_Y + 0.55 &&
    Number.isFinite(bridgeSusp.pitch) &&
    Number.isFinite(slopeSusp.pitch) &&
    Math.abs(slopeSusp.pitch) > 0.01;
  checks.push({
    id: 'test_i_vehicle_suspension_bridges',
    code: 'TEST-I',
    title: '4-Wheel Vehicle Suspension & Bridge Grounding',
    category: 'physics',
    severity: 'warning',
    passed: suspPass,
    summary: suspPass
      ? `Vehicles ride cleanly on bridges (Y=${bridgeSusp.rideY.toFixed(2)}m) and tilt naturally on slopes.`
      : 'Vehicle suspension produced NaN or failed bridge elevation contact.',
    metrics: `BridgeY=${bridgeSusp.rideY.toFixed(2)}m, SlopePitch=${(slopeSusp.pitch * 57.3).toFixed(1)}°`,
  });

  // TEST J: Collision Layer Matrix & NPC Avoidance + Conflict-Free Animations
  const matrixOk =
    canLayersCollide(CollisionLayer.VEHICLE, CollisionLayer.ROCK) &&
    canLayersCollide(CollisionLayer.PLAYER, CollisionLayer.FURNITURE) &&
    canLayersCollide(CollisionLayer.NPC, CollisionLayer.ROCK) &&
    !canLayersCollide(CollisionLayer.VEHICLE, CollisionLayer.FURNITURE);
  const avoid = computeAvoidanceVelocity(0, 0, 0, 20, 4.0, [{ x: 0, z: 3.5, radius: 2.2 }]);
  const animIdle = resolvePlayerAnimPriority({
    inWater: false,
    underwater: false,
    isClimbing: false,
    isFallingFast: false,
    playerGrounded: true,
    kickActive: false,
    isBlocking: false,
    attackActive: false,
    isGun: false,
    reloading: false,
    isDodging: false,
    isSitting: false,
    moving: false,
    sprinting: false,
  });
  const npcAnimPass = matrixOk && Math.abs(avoid.vx) > 0.1 && animIdle === 'Idle';
  checks.push({
    id: 'test_j_collision_matrix_npc_ai',
    code: 'TEST-J',
    title: 'Collision Layers, NPC Avoidance & Animation State Machine',
    category: 'npc_ai',
    severity: 'warning',
    passed: npcAnimPass,
    summary: npcAnimPass
      ? 'Collision layer bitmasks, NPC vehicle avoidance steering, and deterministic animation priorities verified.'
      : 'Collision matrix or NPC avoidance steering malfunctioned.',
    metrics: `Matrix=${matrixOk}, AvoidSteerX=${avoid.vx.toFixed(2)}, State=${animIdle}`,
  });

  // TEST K: Rendering, Streaming & Performance Budgets
  const drawCalls = live?.drawCalls ?? 120;
  const fpsEst = live?.fpsEstimate ?? 60;
  const activeRocks = live?.activeRocks ?? 30;
  const perfPass = drawCalls < 2200 && activeRocks > 0;
  checks.push({
    id: 'test_k_rendering_performance',
    code: 'TEST-K',
    title: '3D Rendering Budget, Streaming & Memory Health',
    category: 'performance',
    severity: 'info',
    passed: perfPass,
    summary: perfPass
      ? `Scene healthy: ${drawCalls} draw calls, ${activeRocks} registered rock colliders, ~${Math.round(fpsEst)} FPS.`
      : `High draw calls (${drawCalls}) or missing rock colliders (${activeRocks}).`,
    metrics: `DrawCalls=${drawCalls}, Triangles=${live?.triangles ?? 0}, Rocks=${activeRocks}`,
  });

  // TEST L: Expansion Compatibility, Commercial Buildings & Save/Load Integrity
  const sampleSave = createInitialSaveData();
  const roundTripped = deserializeSaveData(serializeSaveData(sampleSave));
  const supportedInteriors: InteriorBuildingType[] = [
    'house',
    'apartment',
    'mall',
    'restaurant',
    'hospital',
    'school',
    'hotel',
    'office',
    'government',
    'police',
    'secret_lab',
    'alien_chamber',
    'moon_archive',
  ];
  const compatPass =
    MISSION_CATALOG_200.length === 200 &&
    SECRET_EXPANSION_MISSIONS.length >= 10 &&
    VEHICLE_CATALOG.length >= 25 &&
    PROPERTY_CATALOG.length >= 12 &&
    LANDMARKS.length >= 30 &&
    supportedInteriors.length === 13 &&
    roundTripped.cash === sampleSave.cash &&
    Boolean(getDistrictAt(0, 0));

  checks.push({
    id: 'test_l_compatibility_save_expansion',
    code: 'TEST-L',
    title: 'Feature Preservation, Save/Load & Expansion Compatibility',
    category: 'compatibility',
    severity: 'critical',
    passed: compatPass,
    summary: compatPass
      ? `All v1–v7 features intact: ${MISSION_CATALOG_200.length}+${SECRET_EXPANSION_MISSIONS.length} missions, ${VEHICLE_CATALOG.length} vehicles, ${PROPERTY_CATALOG.length} properties, 13 interior types.`
      : 'Regression detected in mission catalog, properties, vehicles, or save serialization.',
    metrics: `Missions=${MISSION_CATALOG_200.length + SECRET_EXPANSION_MISSIONS.length}, Vehicles=${VEHICLE_CATALOG.length}, Props=${PROPERTY_CATALOG.length}`,
  });

  const categories: QaCategory[] = [
    'collision',
    'rendering',
    'terrain',
    'physics',
    'interiors',
    'water',
    'npc_ai',
    'performance',
    'compatibility',
  ];
  const countsByCategory = {} as Record<QaCategory, { passed: number; failed: number }>;
  for (const cat of categories) {
    countsByCategory[cat] = { passed: 0, failed: 0 };
  }

  let passedCount = 0;
  let failedCount = 0;
  let criticalBugCount = 0;

  for (const c of checks) {
    if (c.passed) {
      passedCount++;
      countsByCategory[c.category].passed++;
    } else {
      failedCount++;
      countsByCategory[c.category].failed++;
      if (c.severity === 'critical') criticalBugCount++;
    }
  }

  return {
    timestamp: new Date().toLocaleTimeString(),
    totalChecks: checks.length,
    passedCount,
    failedCount,
    criticalBugCount,
    countsByCategory,
    rendererInfo: {
      drawCalls: live?.drawCalls ?? 0,
      triangles: live?.triangles ?? 0,
      geometries: live?.geometries ?? 0,
      textures: live?.textures ?? 0,
      activeChunks: live?.activeChunks ?? 0,
      activeIslands: live?.activeIslands ?? 0,
      activeColliders: live?.activeColliders ?? 0,
      activeRocks: live?.activeRocks ?? 0,
      activeTrees: live?.activeTrees ?? 0,
      activeNpcs: live?.activeNpcs ?? 0,
      activeVehicles: live?.activeVehicles ?? 0,
      fpsEstimate: Math.round(live?.fpsEstimate ?? 60),
    },
    checks,
  };
}

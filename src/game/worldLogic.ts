import {
  BankTransaction,
  ColliderAABB,
  CollisionLayer,
  CompanionState,
  DistrictTerritoryState,
  IslandDef,
  OceanRegionId,
  PersistentSaveData,
  PortDef,
  RockCollider,
  TreeCollider,
  WeatherType,
} from './types';
import {
  createInitialSaveData,
  GARUDA_BASE_BOUNDS,
  ISLAND_DEFS,
  MAINLAND_COAST_END,
  MAINLAND_COAST_START,
  OCEAN_FLOOR_Y,
  OCEAN_REGIONS,
  OCEAN_WORLD_LIMIT,
  PORT_DEFS,
  RIVER_BED_Y,
  RIVER_BRIDGE_HALF_WIDTH,
  RIVER_BRIDGE_ZS,
  RIVER_MAX_X,
  RIVER_MIN_X,
  SATPURA_LAKE_CENTER,
  VINDHYA_PEAK_CENTER,
  VINDHYA_PEAK_HEIGHT,
  WATER_SURFACE_Y,
  WORLD_CHUNK_SIZE,
  WORLD_RADIUS,
} from './worldData';
import { getMegaDistrictAt } from './megaWorld';

export interface SkyLightingState {
  sunElevation: number;
  sunAngleRad: number;
  sunIntensity: number;
  hemiIntensity: number;
  skyColorHex: number;
  fogColorHex: number;
  sunColorHex: number;
  starOpacity: number;
  streetLightsOn: boolean;
  phaseLabel: 'Dawn' | 'Morning' | 'Afternoon' | 'Sunset' | 'Night';
}

export interface VehiclePhysicsState {
  x: number;
  z: number;
  yaw: number;
  speed: number;
  steerAngle: number;
}

export interface VehicleControlInput {
  throttle: number;
  brake: number;
  steer: number;
  handbrake: boolean;
  boost?: boolean;
}

export interface VehicleSpecs {
  maxSpeed: number;
  acceleration: number;
  handling: number;
}

export interface AircraftPhysicsState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;
  vy: number;
}

export interface AircraftControlInput {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1..1 (left positive)
  ascend: boolean;
  descend: boolean;
}

export interface RigidBodyCircle {
  x: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  mass: number;
}

export interface VehicleCollisionResult {
  collided: boolean;
  impactSpeed: number;
  ax: number;
  az: number;
  avx: number;
  avz: number;
  bx: number;
  bz: number;
  bvx: number;
  bvz: number;
}

export interface VehicleWaterState {
  submerged: number; // 0..1
  health: number; // 0..100
  y: number;
  speedMultiplier: number;
  sunk: boolean;
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function lerpColorHex(hexA: number, hexB: number, t: number): number {
  const ct = Math.max(0, Math.min(1, t));
  const rA = (hexA >> 16) & 255;
  const gA = (hexA >> 8) & 255;
  const bA = hexA & 255;
  const rB = (hexB >> 16) & 255;
  const gB = (hexB >> 8) & 255;
  const bB = hexB & 255;
  const r = Math.round(lerpNum(rA, rB, ct));
  const g = Math.round(lerpNum(gA, gB, ct));
  const b = Math.round(lerpNum(bA, bB, ct));
  return (r << 16) | (g << 8) | b;
}

export function formatClock(hour: number): string {
  const normalized = ((hour % 24) + 24) % 24;
  const h = Math.floor(normalized);
  const m = Math.floor((normalized - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function getSunAndSkyState(hour: number, weather: WeatherType = 'clear'): SkyLightingState {
  const h = ((hour % 24) + 24) % 24;
  const sunAngleRad = ((h - 6) / 24) * Math.PI * 2;
  const sunElevation = Math.sin(sunAngleRad);

  let phaseLabel: SkyLightingState['phaseLabel'] = 'Morning';
  if (h >= 5 && h < 7.5) phaseLabel = 'Dawn';
  else if (h >= 7.5 && h < 12.5) phaseLabel = 'Morning';
  else if (h >= 12.5 && h < 17) phaseLabel = 'Afternoon';
  else if (h >= 17 && h < 19.5) phaseLabel = 'Sunset';
  else phaseLabel = 'Night';

  const daySky = 0x7cb7e8;
  const duskSky = 0xe88a55;
  const nightSky = 0x10182b;

  let skyColorHex: number;
  if (sunElevation > 0.25) {
    skyColorHex = daySky;
  } else if (sunElevation > -0.1) {
    const t = (sunElevation + 0.1) / 0.35;
    skyColorHex = lerpColorHex(duskSky, daySky, t);
  } else {
    const t = Math.min(1, (-0.1 - sunElevation) / 0.35);
    skyColorHex = lerpColorHex(duskSky, nightSky, t);
  }

  let sunIntensity = Math.max(0.18, sunElevation * 1.9 + 0.25);
  let hemiIntensity = Math.max(0.35, sunElevation * 0.7 + 0.55);
  const sunColorHex = sunElevation < 0.2 ? 0xffa65e : 0xfff0d4;
  let fogColorHex = lerpColorHex(skyColorHex, 0xead7bf, sunElevation > 0 ? 0.22 : 0.05);

  if (weather === 'rain' || weather === 'thunderstorm') {
    skyColorHex = lerpColorHex(skyColorHex, 0x3b4859, 0.58);
    fogColorHex = lerpColorHex(fogColorHex, 0x455262, 0.62);
    sunIntensity *= weather === 'thunderstorm' ? 0.45 : 0.6;
    hemiIntensity *= 0.85;
  } else if (weather === 'fog') {
    skyColorHex = lerpColorHex(skyColorHex, 0xc7c2b8, 0.55);
    fogColorHex = lerpColorHex(fogColorHex, 0xc8c0b4, 0.72);
    sunIntensity *= 0.7;
  }

  const starOpacity = sunElevation < -0.05 ? Math.min(1, (-sunElevation - 0.05) * 2.2) : 0;
  const streetLightsOn = h < 6.4 || h > 18.0 || weather === 'thunderstorm';

  return {
    sunElevation,
    sunAngleRad,
    sunIntensity,
    hemiIntensity,
    skyColorHex,
    fogColorHex,
    sunColorHex,
    starOpacity,
    streetLightsOn,
    phaseLabel,
  };
}

/**
 * Checks whether (x, z) lies on one of the 3 solid drivable bridges crossing Narmada River.
 */
export function isOnRiverBridge(x: number, z: number): boolean {
  if (x < RIVER_MIN_X - 4 || x > RIVER_MAX_X + 4) return false;
  for (let i = 0; i < RIVER_BRIDGE_ZS.length; i++) {
    if (Math.abs(z - RIVER_BRIDGE_ZS[i]) <= RIVER_BRIDGE_HALF_WIDTH) {
      return true;
    }
  }
  return false;
}

/**
 * Checks whether (x, z) lies on the Mahasagar Grand Island Harbour Bridge (Central Ocean).
 */
export function isOnIslandBridge(x: number, z: number): boolean {
  const grand = ISLAND_DEFS.find((isl) => isl.id === 'isl_mahasagar_grand');
  if (!grand) return false;
  const lx = x - grand.x;
  const lz = z - grand.z;
  return Math.abs(lx) <= 28 && Math.abs(lz - 120) <= 12;
}

/**
 * Continuous terrain bed elevation covering:
 * - Mainland Indrapur Pradesh Island State (r <= 524m) with Narmada River, Satpura Lake & Climbable 62m Vindhya Mountain Range
 * - Smooth sandy coastlines & beaches surrounding all 4 sides of the mainland (r in 524..576m)
 * - Continuous deep ocean floor (-12.5m) up to OCEAN_WORLD_LIMIT (1580m)
 * - All 9 visitable, fully developed Islands across the 5 Ocean Regions (including 48m climbable Sahyadri Peak Island!)
 */
export function terrainBedHeightAt(x: number, z: number): number {
  const distFromOrigin = Math.hypot(x, z);

  // 1) MAINLAND ISLAND STATE + 4-SIDED COASTLINE & BEACHES
  if (distFromOrigin < MAINLAND_COAST_END) {
    // Coastline falloff factor (1.0 inland -> 0.0 at ocean dropoff)
    let coastBlend = 1.0;
    if (distFromOrigin > MAINLAND_COAST_START) {
      const t = (distFromOrigin - MAINLAND_COAST_START) / (MAINLAND_COAST_END - MAINLAND_COAST_START);
      // Smooth S-curve creating gentle sandy beach around y=0..-0.35 before dropping into ocean
      coastBlend = 1 - t * t * (3 - 2 * t);
    }

    let baseH = 0;

    // Evaluate Vindhya Climbable Mountain Range first so the river channel NEVER carves through mountain rock!
    const mtnDist = Math.hypot(x - VINDHYA_PEAK_CENTER.x, z - VINDHYA_PEAK_CENTER.z);
    let mtnH = 0;
    if (mtnDist < VINDHYA_PEAK_CENTER.radius) {
      const norm = 1 - mtnDist / VINDHYA_PEAK_CENTER.radius;
      const smoothPeak = norm * norm * (3 - 2 * norm);
      mtnH =
        smoothPeak * VINDHYA_PEAK_HEIGHT +
        Math.sin(x * 0.052) * Math.cos(z * 0.052) * 2.4 * norm * (1 - norm * 0.65);

      // Flat scenic summit viewpoint plateau matching the 9m stone pavilion deck top (zero foot sinking!)
      if (mtnDist <= 9.2) {
        mtnH = VINDHYA_PEAK_HEIGHT + 0.45;
      } else if (mtnDist < 16.5) {
        const pBlend = 1 - (mtnDist - 9.2) / 7.3;
        mtnH = lerpNum(mtnH, VINDHYA_PEAK_HEIGHT + 0.45, pBlend * pBlend * (3 - 2 * pBlend));
      }

      // Smooth flat Observatory plateau at (0, -378) so cars & players can park & admire the view
      const obsDist = Math.hypot(x - 0, z - -378);
      if (obsDist < 24) {
        const oBlend = Math.min(1, Math.max(0, (24 - obsDist) / 8));
        mtnH = lerpNum(mtnH, 14.5, oBlend);
      }

      // Gentle drivable mountain access road corridor from z = -305 up to Observatory (-378)
      if (Math.abs(x) < 11 && z <= -305 && z >= -378) {
        const roadT = Math.max(0, Math.min(1, (-305 - z) / 73));
        const roadY = roadT * 14.5;
        const sideBlend = Math.max(0, 1 - Math.abs(x) / 11);
        mtnH = lerpNum(mtnH, roadY, sideBlend * 0.85);
      }
    }

    if (mtnH > 0.45) {
      baseH = mtnH;
    } else if (x > RIVER_MIN_X && x < RIVER_MAX_X && mtnDist >= VINDHYA_PEAK_CENTER.radius - 6) {
      // Narmada River channel running North-South through East Indrapur (outside Vindhya massif!)
      const bankWidth = 6.5;
      const distFromLeft = x - RIVER_MIN_X;
      const distFromRight = RIVER_MAX_X - x;
      const bankFactor = Math.min(1, Math.min(distFromLeft, distFromRight) / bankWidth);
      baseH = RIVER_BED_Y * bankFactor;
    } else {
      // Satpura Lake basin in the southwest forest reserve
      const lakeDist = Math.hypot(x - SATPURA_LAKE_CENTER.x, z - SATPURA_LAKE_CENTER.z);
      if (lakeDist < SATPURA_LAKE_CENTER.radius) {
        const t = Math.min(1, (SATPURA_LAKE_CENTER.radius - lakeDist) / 14);
        baseH = -4.2 * t;
      } else {
        baseH = mtnH;
      }
    }

    if (coastBlend < 1.0) {
      // Beach shelf -> shallow surf -> deep ocean floor
      const oceanEdgeY = OCEAN_FLOOR_Y;
      return lerpNum(oceanEdgeY, Math.max(baseH, 0.35), coastBlend);
    }
    return baseH;
  }

  // 2) CHECK ALL 9 VISITABLE ISLANDS ACROSS THE 5 OCEAN REGIONS
  for (let i = 0; i < ISLAND_DEFS.length; i++) {
    const isl = ISLAND_DEFS[i];
    const dx = x - isl.x;
    const dz = z - isl.z;
    const d = Math.hypot(dx, dz);
    const outerSpan = isl.radius + 28;
    if (d < outerSpan) {
      const innerFlat = isl.radius * 0.78;
      let h = isl.maxElevation;
      if (d > innerFlat) {
        const t = Math.max(0, Math.min(1, (d - innerFlat) / (outerSpan - innerFlat)));
        const smooth = 1 - t * t * (3 - 2 * t);
        h = lerpNum(OCEAN_FLOOR_Y, isl.maxElevation, smooth);
      }

      // Climbable island mountain peaks (Region 4 Western Ocean: Sahyadri Peak Island 48m & Vanadev Forest 24m)
      if (isl.hasMountainPeak && isl.peakHeight) {
        const peakX = isl.x - isl.radius * 0.14;
        const peakZ = isl.z - isl.radius * 0.24;
        const peakR = isl.radius * 0.56;
        const pd = Math.hypot(x - peakX, z - peakZ);
        if (pd < peakR) {
          const norm = 1 - pd / peakR;
          const sp = norm * norm * (3 - 2 * norm);
          const extra = sp * isl.peakHeight + Math.sin(x * 0.06) * Math.cos(z * 0.06) * 1.8 * norm;
          h = Math.max(h, isl.maxElevation + extra);
          if (pd < 9) {
            h = lerpNum(h, isl.maxElevation + isl.peakHeight, (9 - pd) / 9);
          }
        }
      }

      // Mahasagar Grand Island southern harbour canal (spanned by Grand Island Bridge)
      if (isl.hasBridge && Math.abs(dx) < 16 && dz > 45 && dz < isl.radius + 14) {
        const bank = Math.min(1, (16 - Math.abs(dx)) / 5);
        h = lerpNum(h, -4.8, bank);
      }

      return h;
    }
  }

  // 3) DEEP OCEAN FLOOR (Continuous seabed with subtle reefs and underwater contours)
  const undulation = Math.sin(x * 0.014) * Math.cos(z * 0.014) * 2.1 + Math.sin((x + z) * 0.008) * 1.1;
  return OCEAN_FLOOR_Y + undulation;
}

/**
 * Effective walkable/drivable ground elevation including the 5 Narmada River bridges and Island bridges.
 */
export function groundHeightAt(x: number, z: number): number {
  if (isOnRiverBridge(x, z)) {
    const mid = (RIVER_MIN_X + RIVER_MAX_X) * 0.5;
    const spanHalf = (RIVER_MAX_X - RIVER_MIN_X) * 0.5 + 4;
    const t = Math.max(0, 1 - Math.abs(x - mid) / spanHalf);
    return 0.25 + t * 0.55;
  }
  if (isOnIslandBridge(x, z)) {
    return 4.6;
  }
  return terrainBedHeightAt(x, z);
}

/**
 * Water depth (> 0 means submerged in the Narmada River, Satpura Lake, or Surrounding Ocean; 0 means dry land or bridge deck).
 */
export function getWaterDepthAt(x: number, z: number, actorY?: number): number {
  if (isOnRiverBridge(x, z) && (actorY === undefined || actorY >= -0.1)) {
    return 0;
  }
  if (isOnIslandBridge(x, z) && (actorY === undefined || actorY >= 3.2)) {
    return 0;
  }
  const bedY = terrainBedHeightAt(x, z);
  if (bedY < WATER_SURFACE_Y) {
    return Math.max(0, WATER_SURFACE_Y - bedY);
  }
  return 0;
}

/**
 * Multi-wave realistic ocean wave height at (x, z, timeSec).
 * Smoothly calms down inside inland rivers/lakes and rises into rolling ocean swells offshore.
 */
export function getOceanWaveHeight(x: number, z: number, timeSec: number): number {
  const dist = Math.hypot(x, z);
  const offshoreFactor = Math.max(0.18, Math.min(1.0, (dist - MAINLAND_COAST_START) / 140));
  const swellA = Math.sin(x * 0.028 + timeSec * 1.35) * 0.32;
  const swellB = Math.cos(z * 0.034 - timeSec * 1.05) * 0.24;
  const chop = Math.sin((x + z) * 0.075 + timeSec * 2.4) * 0.11;
  return (swellA + swellB + chop) * offshoreFactor;
}

export interface MountainSlopeInfo {
  elevation: number;
  slopeDeg: number;
  gradX: number;
  gradZ: number;
  isClimbing: boolean;
  speedMultiplier: number;
}

/**
 * Evaluates terrain slope and mountain climbing mechanics at (x, z).
 * Ensures players can ALWAYS climb rocky mountain slopes all the way to peaks with zero invisible walls.
 */
export function evaluateMountainSlope(x: number, z: number): MountainSlopeInfo {
  const eps = 1.1;
  const hCenter = groundHeightAt(x, z);
  const hRight = groundHeightAt(x + eps, z);
  const hLeft = groundHeightAt(x - eps, z);
  const hFwd = groundHeightAt(x, z + eps);
  const hBack = groundHeightAt(x, z - eps);
  const gradX = (hRight - hLeft) / (eps * 2);
  const gradZ = (hFwd - hBack) / (eps * 2);
  const slopeMag = Math.hypot(gradX, gradZ);
  const slopeDeg = (Math.atan(slopeMag) * 180) / Math.PI;
  const isClimbing = hCenter >= 3.8 && slopeDeg >= 20;
  const speedMultiplier = isClimbing
    ? Math.max(0.52, 1.0 - (slopeDeg - 18) * 0.011)
    : slopeDeg >= 12
      ? 0.88
      : 1.0;

  return {
    elevation: hCenter,
    slopeDeg: Math.round(slopeDeg * 10) / 10,
    gradX,
    gradZ,
    isClimbing,
    speedMultiplier,
  };
}

/**
 * Identifies which of the 5 interconnected Ocean Regions (or Mainland) contains (x, z).
 */
export function getOceanRegionAt(x: number, z: number): { id: OceanRegionId; name: string } {
  const dist = Math.hypot(x, z);
  if (dist < MAINLAND_COAST_END) {
    return { id: 'mainland', name: 'Indrapur Pradesh Mainland' };
  }
  // Region 5: Central Ocean Grand Archipelago (SE quadrant)
  if (x > 1650 && z > 1650) {
    return { id: 'central_ocean', name: 'Central Ocean' };
  }
  // Cardinal ocean quadrants
  if (Math.abs(z) >= Math.abs(x)) {
    return z < 0
      ? { id: 'northern_ocean', name: 'Northern Ocean' }
      : { id: 'southern_ocean', name: 'Southern Ocean' };
  }
  return x >= 0
    ? { id: 'eastern_ocean', name: 'Eastern Ocean' }
    : { id: 'western_ocean', name: 'Western Ocean' };
}

/**
 * Returns the IslandDef if (x, z) is on or immediately bordering one of the 9 visitable ocean islands.
 */
export function getIslandAt(x: number, z: number, margin = 24): IslandDef | null {
  for (let i = 0; i < ISLAND_DEFS.length; i++) {
    const isl = ISLAND_DEFS[i];
    if (Math.hypot(x - isl.x, z - isl.z) <= isl.radius + margin) {
      return isl;
    }
  }
  return null;
}

/**
 * Finds the nearest Mainland Harbour or Island Port within maxRange meters.
 */
export function getNearestPort(x: number, z: number, maxRange = 42): { port: PortDef; distance: number } | null {
  let best: PortDef | null = null;
  let bestD = maxRange;
  for (let i = 0; i < PORT_DEFS.length; i++) {
    const p = PORT_DEFS[i];
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best ? { port: best, distance: bestD } : null;
}

export interface BoatPhysicsState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;
  groundedShore: boolean;
}

/**
 * Realistic water & buoyancy simulation for all 8 boats and ships.
 * Floats cleanly on dynamic ocean waves, tilts with wave pitch/roll, steers via rudder, and prevents sailing onto dry land.
 */
export function stepBoatPhysics(
  state: BoatPhysicsState,
  input: VehicleControlInput,
  specs: VehicleSpecs,
  timeSec: number,
  dt: number,
  hullDraft = 0.45
): BoatPhysicsState {
  const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
  let speed = state.speed;
  const maxFwd = specs.maxSpeed * (input.boost ? 1.25 : 1.0);
  const maxRev = -Math.min(10, specs.maxSpeed * 0.32);

  if (input.throttle > 0) {
    speed += specs.acceleration * input.throttle * safeDt;
  } else if (input.brake > 0) {
    if (speed > 1.2) {
      speed -= specs.acceleration * 1.65 * input.brake * safeDt;
    } else {
      speed -= specs.acceleration * 0.72 * input.brake * safeDt;
    }
  } else {
    // Hydrodynamic water drag brings vessel to a smooth glide stop
    speed *= Math.exp(-1.15 * safeDt);
    if (Math.abs(speed) < 0.08) speed = 0;
  }

  if (input.handbrake) {
    speed *= Math.exp(-3.4 * safeDt);
  }

  speed = Math.max(maxRev, Math.min(maxFwd, speed));

  // Rudder turn rate (boats can still pivot gently at low speed with thruster/rudder)
  const steerFactor = Math.max(0.32, Math.min(1.0, Math.abs(speed) / 6.5));
  const dirSign = speed >= -0.15 ? 1 : -1;
  const yaw = state.yaw + input.steer * specs.handling * steerFactor * dirSign * safeDt;

  const nextX = Math.max(
    -(OCEAN_WORLD_LIMIT - 28),
    Math.min(OCEAN_WORLD_LIMIT - 28, state.x + Math.sin(yaw) * speed * safeDt)
  );
  const nextZ = Math.max(
    -(OCEAN_WORLD_LIMIT - 28),
    Math.min(OCEAN_WORLD_LIMIT - 28, state.z + Math.cos(yaw) * speed * safeDt)
  );

  // Solid shoreline/beach grounding check — boats float in water and never drive up onto dry land!
  const nextBed = terrainBedHeightAt(nextX, nextZ);
  let outX = nextX;
  let outZ = nextZ;
  let groundedShore = false;
  if (nextBed > WATER_SURFACE_Y - hullDraft) {
    groundedShore = true;
    // Allow backing out into deeper water if reversing or moving toward deeper bed
    const currBed = terrainBedHeightAt(state.x, state.z);
    if (nextBed < currBed) {
      outX = nextX;
      outZ = nextZ;
    } else {
      outX = state.x;
      outZ = state.z;
      speed *= -0.18;
    }
  }

  // Dynamic buoyancy & wave pitch/roll
  const waveCenter = getOceanWaveHeight(outX, outZ, timeSec);
  const waveFront = getOceanWaveHeight(outX + Math.sin(yaw) * 2.8, outZ + Math.cos(yaw) * 2.8, timeSec);
  const waveSide = getOceanWaveHeight(outX + Math.cos(yaw) * 2.2, outZ - Math.sin(yaw) * 2.2, timeSec);
  const targetY = WATER_SURFACE_Y + waveCenter;
  const y = state.y + (targetY - state.y) * Math.min(1, safeDt * 9);
  const pitch = Math.max(-0.22, Math.min(0.22, (waveFront - waveCenter) * 0.16 + (speed / Math.max(12, specs.maxSpeed)) * 0.08));
  const roll = Math.max(-0.24, Math.min(0.24, (waveSide - waveCenter) * 0.18 - input.steer * Math.min(1, Math.abs(speed) / 14) * 0.14));

  return {
    x: outX,
    y,
    z: outZ,
    yaw,
    pitch,
    roll,
    speed,
    groundedShore,
  };
}

export function isInsideRestrictedZone(x: number, z: number): boolean {
  return (
    x >= GARUDA_BASE_BOUNDS.minX &&
    x <= GARUDA_BASE_BOUNDS.maxX &&
    z >= GARUDA_BASE_BOUNDS.minZ &&
    z <= GARUDA_BASE_BOUNDS.maxZ
  );
}

/**
 * Solid AABB building/wall collision resolution across the Mainland + 5 Ocean Regions.
 */
export function resolveCollisionAABB(
  x: number,
  z: number,
  radius: number,
  colliders: ColliderAABB[],
  worldLimit = OCEAN_WORLD_LIMIT - 16,
  actorY = 0
): { x: number; z: number; collided: boolean; hitId?: string } {
  let outX = Math.max(-worldLimit, Math.min(worldLimit, x));
  let outZ = Math.max(-worldLimit, Math.min(worldLimit, z));
  let collided = outX !== x || outZ !== z;
  let hitId: string | undefined;

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    // Aircraft flying above building roof clear the collider cleanly
    if (c.height !== undefined && actorY > c.height + 1.0) continue;

    const closestX = Math.max(c.minX, Math.min(outX, c.maxX));
    const closestZ = Math.max(c.minZ, Math.min(outZ, c.maxZ));
    const dx = outX - closestX;
    const dz = outZ - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      collided = true;
      hitId = c.id;
      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const overlap = radius - dist;
        outX += (dx / dist) * overlap;
        outZ += (dz / dist) * overlap;
      } else {
        const dLeft = Math.abs(outX - c.minX);
        const dRight = Math.abs(c.maxX - outX);
        const dTop = Math.abs(outZ - c.minZ);
        const dBottom = Math.abs(c.maxZ - outZ);
        const minD = Math.min(dLeft, dRight, dTop, dBottom);
        if (minD === dLeft) outX = c.minX - radius;
        else if (minD === dRight) outX = c.maxX + radius;
        else if (minD === dTop) outZ = c.minZ - radius;
        else outZ = c.maxZ + radius;
      }
    }
  }

  return { x: outX, z: outZ, collided, hitId };
}

/**
 * Rigid-body elastic collision between two vehicles (cars, motorcycles, trucks, police, etc.).
 * Prevents vehicles from ever passing through each other, applies positional separation and impulse exchange.
 */
export function resolveVehicleVehicleCollision(
  a: RigidBodyCircle,
  b: RigidBodyCircle,
  restitution = 0.42
): VehicleCollisionResult {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const minDist = a.radius + b.radius;
  const distSq = dx * dx + dz * dz;

  if (distSq >= minDist * minDist) {
    return {
      collided: false,
      impactSpeed: 0,
      ax: a.x,
      az: a.z,
      avx: a.vx,
      avz: a.vz,
      bx: b.x,
      bz: b.z,
      bvx: b.vx,
      bvz: b.vz,
    };
  }

  const dist = Math.sqrt(Math.max(distSq, 1e-6));
  const nx = dist > 1e-4 ? dx / dist : 1;
  const nz = dist > 1e-4 ? dz / dist : 0;
  const overlap = minDist - dist;

  const invMassA = 1 / Math.max(0.1, a.mass);
  const invMassB = 1 / Math.max(0.1, b.mass);
  const totalInvMass = invMassA + invMassB;

  // Positional separation weighted by inverse mass (heavier truck barely moves, light bike bounces more)
  const sepA = overlap * (invMassA / totalInvMass) * 1.02;
  const sepB = overlap * (invMassB / totalInvMass) * 1.02;
  const ax = a.x - nx * sepA;
  const az = a.z - nz * sepA;
  const bx = b.x + nx * sepB;
  const bz = b.z + nz * sepB;

  // Relative velocity along collision normal
  const rvx = b.vx - a.vx;
  const rvz = b.vz - a.vz;
  const velAlongNormal = rvx * nx + rvz * nz;

  let avx = a.vx;
  let avz = a.vz;
  let bvx = b.vx;
  let bvz = b.vz;
  let impactSpeed = 0;

  if (velAlongNormal < 0) {
    impactSpeed = -velAlongNormal;
    const j = (-(1 + restitution) * velAlongNormal) / totalInvMass;
    avx -= j * invMassA * nx;
    avz -= j * invMassA * nz;
    bvx += j * invMassB * nx;
    bvz += j * invMassB * nz;
  }

  return { collided: true, impactSpeed, ax, az, avx, avz, bx, bz, bvx, bvz };
}

/**
 * Separates a pedestrian or on-foot player cleanly outside a solid circle obstacle (vehicle or NPC).
 */
export function resolveCircleSeparation(
  actorX: number,
  actorZ: number,
  actorRadius: number,
  obsX: number,
  obsZ: number,
  obsRadius: number
): { x: number; z: number; collided: boolean } {
  const dx = actorX - obsX;
  const dz = actorZ - obsZ;
  const minDist = actorRadius + obsRadius;
  const distSq = dx * dx + dz * dz;
  if (distSq >= minDist * minDist) {
    return { x: actorX, z: actorZ, collided: false };
  }
  const dist = Math.sqrt(Math.max(distSq, 1e-6));
  const nx = dist > 1e-4 ? dx / dist : 1;
  const nz = dist > 1e-4 ? dz / dist : 0;
  return {
    x: obsX + nx * (minDist + 0.02),
    z: obsZ + nz * (minDist + 0.02),
    collided: true,
  };
}

/**
 * Solid 3D tree trunk circle-collision resolver for both players and vehicles.
 * Guarantees neither players nor vehicles can ever pass through trees.
 */
export function resolveTreeCollisions(
  x: number,
  z: number,
  actorRadius: number,
  trees: readonly TreeCollider[],
  actorY = 0
): {
  x: number;
  z: number;
  collided: boolean;
  hitTreeId?: string;
  hitTreeIndex: number;
  normalX: number;
  normalZ: number;
} {
  let outX = x;
  let outZ = z;
  let collided = false;
  let hitTreeId: string | undefined;
  let hitTreeIndex = -1;
  let normalX = 0;
  let normalZ = 0;

  for (let i = 0; i < trees.length; i++) {
    const t = trees[i];
    if (actorY > t.height + 1.0) continue;
    const dx = outX - t.x;
    const dz = outZ - t.z;
    const minDist = actorRadius + t.radius;
    const distSq = dx * dx + dz * dz;
    if (distSq < minDist * minDist) {
      const dist = Math.sqrt(Math.max(distSq, 1e-6));
      const nx = dist > 1e-4 ? dx / dist : 1;
      const nz = dist > 1e-4 ? dz / dist : 0;
      outX = t.x + nx * (minDist + 0.03);
      outZ = t.z + nz * (minDist + 0.03);
      collided = true;
      hitTreeId = t.id;
      hitTreeIndex = i;
      normalX = nx;
      normalZ = nz;
    }
  }

  return { x: outX, z: outZ, collided, hitTreeId, hitTreeIndex, normalX, normalZ };
}

export interface FallDamageResult {
  damage: number;
  impairmentSec: number;
  severity: 'none' | 'light' | 'heavy' | 'critical';
}

/**
 * Realistic multi-floor / mountain / rooftop fall damage calculation.
 */
export function computeFallDamage(fallHeightMeters: number): FallDamageResult {
  if (!Number.isFinite(fallHeightMeters) || fallHeightMeters < 4.5) {
    return { damage: 0, impairmentSec: 0, severity: 'none' };
  }
  if (fallHeightMeters < 8.0) {
    const damage = Math.round(10 + (fallHeightMeters - 4.5) * 4.5);
    return { damage, impairmentSec: 1.1, severity: 'light' };
  }
  if (fallHeightMeters < 18.0) {
    const damage = Math.round(26 + (fallHeightMeters - 8.0) * 5.2);
    return { damage: Math.min(82, damage), impairmentSec: 2.2, severity: 'heavy' };
  }
  const damage = Math.min(100, Math.round(78 + (fallHeightMeters - 18.0) * 4.0));
  return { damage, impairmentSec: 3.4, severity: 'critical' };
}

export interface VehicleNpcImpactResult {
  hit: boolean;
  knockVx: number;
  knockVy: number;
  knockVz: number;
  knockoutSec: number;
  wantedSeverity: 0 | 1 | 2;
}

/**
 * Physics-based knockback and non-graphic knockout calculation when a moving vehicle hits an NPC.
 */
export function computeVehicleNpcImpact(
  vehicleSpeed: number,
  vehicleYaw: number,
  vehicleX: number,
  vehicleZ: number,
  npcX: number,
  npcZ: number,
  combinedRadius: number
): VehicleNpcImpactResult {
  const dx = npcX - vehicleX;
  const dz = npcZ - vehicleZ;
  const dist = Math.hypot(dx, dz);
  const absSpeed = Math.abs(vehicleSpeed);

  if (dist > combinedRadius || absSpeed < 3.2) {
    return { hit: false, knockVx: 0, knockVy: 0, knockVz: 0, knockoutSec: 0, wantedSeverity: 0 };
  }

  const nx = dist > 0.01 ? dx / dist : Math.sin(vehicleYaw);
  const nz = dist > 0.01 ? dz / dist : Math.cos(vehicleYaw);
  const fwdX = Math.sin(vehicleYaw) * Math.sign(vehicleSpeed || 1);
  const fwdZ = Math.cos(vehicleYaw) * Math.sign(vehicleSpeed || 1);

  const launchDirX = nx * 0.55 + fwdX * 0.85;
  const launchDirZ = nz * 0.55 + fwdZ * 0.85;
  const len = Math.hypot(launchDirX, launchDirZ) || 1;
  const impulse = Math.min(18, 5.5 + absSpeed * 0.52);

  return {
    hit: true,
    knockVx: (launchDirX / len) * impulse,
    knockVy: Math.min(7.8, 3.2 + absSpeed * 0.16),
    knockVz: (launchDirZ / len) * impulse,
    knockoutSec: absSpeed > 14 ? 11 : 7.5,
    wantedSeverity: absSpeed > 14 ? 2 : 1,
  };
}

/**
 * Multi-floor 3D interior walkable surface elevation solver.
 * Floor 1 = y 0.0, Floor 2 = y 4.2, Rooftop = y 8.4.
 * Staircase 1->2 sits at localX in [6.2..9.4], localZ in [-6.5..2.5].
 * Staircase 2->3 sits at localX in [-9.4..-6.2], localZ in [-6.5..2.5].
 * Jumping off the Rooftop south edge (localZ > 9.4) drops cleanly to ground level (y = 0) so fall physics trigger!
 */
export function getMultiFloorInteriorHeight(
  localX: number,
  localZ: number,
  currentY: number
): { floorY: number; ceilingY: number; floorNumber: 1 | 2 | 3; onRooftop: boolean; offLedge: boolean } {
  // Off the exterior rooftop ledge (south/east/west drop zone outside the 20x18m building footprint)
  if (Math.abs(localX) > 10.2 || localZ > 9.2 || localZ < -9.2) {
    return { floorY: 0, ceilingY: 999, floorNumber: 1, onRooftop: false, offLedge: true };
  }

  // Staircase 1 -> 2 (East stairwell: ascending as localZ goes from +2.5 toward -6.5)
  if (localX >= 6.0 && localX <= 9.6 && localZ >= -6.8 && localZ <= 2.8 && currentY < 5.2) {
    const t = Math.max(0, Math.min(1, (2.5 - localZ) / 9.0));
    const stairY = t * 4.2;
    return {
      floorY: stairY,
      ceilingY: 8.15,
      floorNumber: stairY > 2.2 ? 2 : 1,
      onRooftop: false,
      offLedge: false,
    };
  }

  // Staircase 2 -> 3 (West stairwell: ascending from Floor 2 (4.2) to Rooftop (8.4) as localZ goes from +2.5 toward -6.5)
  if (localX >= -9.6 && localX <= -6.0 && localZ >= -6.8 && localZ <= 2.8 && currentY >= 3.0) {
    const t = Math.max(0, Math.min(1, (2.5 - localZ) / 9.0));
    const stairY = 4.2 + t * 4.2;
    return {
      floorY: stairY,
      ceilingY: 999,
      floorNumber: stairY > 6.8 ? 3 : 2,
      onRooftop: stairY >= 8.1,
      offLedge: false,
    };
  }

  // Rooftop sky deck (open air above)
  if (currentY >= 7.2) {
    return { floorY: 8.4, ceilingY: 999, floorNumber: 3, onRooftop: true, offLedge: false };
  }

  // Floor 2 deck
  if (currentY >= 3.2) {
    return { floorY: 4.2, ceilingY: 8.15, floorNumber: 2, onRooftop: false, offLedge: false };
  }

  // Ground Floor
  return { floorY: 0, ceilingY: 3.95, floorNumber: 1, onRooftop: false, offLedge: false };
}

/**
 * Spatial chunk streaming calculator for the 5x Indrapur Pradesh open world.
 */
export function getChunkKey(x: number, z: number, chunkSize = WORLD_CHUNK_SIZE): string {
  const cx = Math.floor(x / chunkSize);
  const cz = Math.floor(z / chunkSize);
  return `${cx},${cz}`;
}

export function getActiveStreamChunks(
  playerX: number,
  playerZ: number,
  chunkSize = WORLD_CHUNK_SIZE,
  viewRadius = 320
): string[] {
  const pcx = Math.floor(playerX / chunkSize);
  const pcz = Math.floor(playerZ / chunkSize);
  const span = Math.max(1, Math.ceil(viewRadius / chunkSize));
  const keys: string[] = [];
  for (let dx = -span; dx <= span; dx++) {
    for (let dz = -span; dz <= span; dz++) {
      const cx = pcx + dx;
      const cz = pcz + dz;
      const centerX = (cx + 0.5) * chunkSize;
      const centerZ = (cz + 0.5) * chunkSize;
      if (Math.hypot(centerX - playerX, centerZ - playerZ) <= viewRadius + chunkSize * 0.72) {
        keys.push(`${cx},${cz}`);
      }
    }
  }
  return keys;
}

export interface SpacecraftFlightState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  fuel: number; // 0..100
  energy: number; // 0..100
}

export interface SpacecraftFlightInput {
  thrust: number; // -1..1
  strafe: number; // -1..1
  yawDelta: number; // -1..1
  vertical: number; // -1..1
  boost: boolean;
}

/**
 * Zero-gravity 3D spacecraft flight physics with fuel & energy management.
 */
export function stepSpacecraftFlight(
  state: SpacecraftFlightState,
  input: SpacecraftFlightInput,
  rawDt: number
): SpacecraftFlightState {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  let { x, y, z, vx, vy, vz, yaw, pitch, fuel, energy } = state;

  yaw += input.yawDelta * 1.45 * dt;
  const targetPitch = Math.max(-0.45, Math.min(0.45, input.vertical * 0.35));
  pitch = lerpNum(pitch, targetPitch, Math.min(1, dt * 4));

  const hasThrust = Math.abs(input.thrust) > 0.05 || Math.abs(input.vertical) > 0.05 || Math.abs(input.strafe) > 0.05;
  const canBurn = fuel > 0.2;
  const accel = (input.boost && energy > 5 ? 42 : 22) * (canBurn ? 1 : 0.25);

  if (hasThrust) {
    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);

    vx += (fwdX * input.thrust + rightX * input.strafe) * accel * dt;
    vz += (fwdZ * input.thrust + rightZ * input.strafe) * accel * dt;
    vy += input.vertical * accel * 0.85 * dt;

    if (canBurn) {
      fuel = Math.max(0, fuel - (input.boost ? 2.4 : 0.9) * dt);
    }
    if (input.boost) {
      energy = Math.max(0, energy - 6.5 * dt);
    }
  } else {
    // Solar array passive energy recharge in orbit
    energy = Math.min(100, energy + 3.2 * dt);
  }

  // Gentle zero-G inertial dampener so ship stays controllable on mobile touchscreens
  const damp = Math.pow(0.55, dt);
  vx *= damp;
  vy *= damp;
  vz *= damp;

  const maxSpd = input.boost ? 56 : 34;
  const spd = Math.hypot(vx, vy, vz);
  if (spd > maxSpd) {
    const s = maxSpd / spd;
    vx *= s;
    vy *= s;
    vz *= s;
  }

  x += vx * dt;
  y += vy * dt;
  z += vz * dt;

  return { x, y, z, vx, vy, vz, yaw, pitch, fuel, energy };
}

/**
 * Computes obstacle-avoiding steering vector for NPCs walking around vehicles or buildings.
 */
export function computeAvoidanceVelocity(
  npcX: number,
  npcZ: number,
  goalX: number,
  goalZ: number,
  speed: number,
  obstacles: { x: number; z: number; radius: number }[]
): { vx: number; vz: number } {
  const gx = goalX - npcX;
  const gz = goalZ - npcZ;
  const gDist = Math.hypot(gx, gz);
  let dirX = gDist > 0.01 ? gx / gDist : 0;
  let dirZ = gDist > 0.01 ? gz / gDist : 0;

  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    const ox = npcX - o.x;
    const oz = npcZ - o.z;
    const d = Math.hypot(ox, oz);
    const avoidRange = o.radius + 2.4;
    if (d < avoidRange && d > 0.01) {
      const weight = ((avoidRange - d) / avoidRange) * 2.2;
      // Push outward + tangent sidestep so NPCs smoothly walk around vehicles
      const nx = ox / d;
      const nz = oz / d;
      dirX += (nx - nz * 0.45) * weight;
      dirZ += (nz + nx * 0.45) * weight;
    }
  }

  const mag = Math.hypot(dirX, dirZ);
  if (mag < 0.001) return { vx: 0, vz: 0 };
  return { vx: (dirX / mag) * speed, vz: (dirZ / mag) * speed };
}

export function stepVehiclePhysics(
  state: VehiclePhysicsState,
  input: VehicleControlInput,
  specs: VehicleSpecs,
  rawDt: number
): VehiclePhysicsState {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  let speed = state.speed;
  const boostFactor = input.boost ? 1.48 : 1.0;
  const maxSpd = specs.maxSpeed * boostFactor;
  const accel = specs.acceleration * (input.boost ? 1.85 : 1.0);
  const reverseMax = specs.maxSpeed * 0.42;

  if (input.handbrake) {
    const decel = 28 * dt;
    if (Math.abs(speed) <= decel) speed = 0;
    else speed -= Math.sign(speed) * decel;
  } else {
    if (input.throttle > 0 || input.boost) {
      speed += Math.max(input.throttle, input.boost ? 1 : 0) * accel * dt;
    }
    if (input.brake > 0) {
      if (speed > 0.6) {
        speed -= input.brake * specs.acceleration * 2.1 * dt;
      } else {
        speed -= input.brake * specs.acceleration * 0.85 * dt;
      }
    }
    if (input.throttle === 0 && input.brake === 0 && !input.boost) {
      // Rolling friction + aerodynamic drag
      const drag = (4.8 + Math.abs(speed) * 0.06) * dt;
      if (Math.abs(speed) <= drag) speed = 0;
      else speed -= Math.sign(speed) * drag;
    }
  }

  speed = Math.max(-reverseMax, Math.min(maxSpd, speed));

  const targetSteer = Math.max(-1, Math.min(1, input.steer)) * 0.65;
  const steerAngle = lerpNum(state.steerAngle, targetSteer, Math.min(1, dt * 10));

  let yaw = state.yaw;
  if (Math.abs(speed) > 0.25) {
    const speedFactor = Math.min(1, Math.abs(speed) / 6);
    const highSpeedStability = 1 / (1 + Math.abs(speed) * 0.012);
    const dirSign = speed >= 0 ? 1 : -1;
    const handbrakeBoost = input.handbrake ? 1.38 : 1;
    yaw += steerAngle * specs.handling * speedFactor * highSpeedStability * handbrakeBoost * dirSign * dt;
  }

  const x = state.x + Math.sin(yaw) * speed * dt;
  const z = state.z + Math.cos(yaw) * speed * dt;

  return { x, z, yaw, speed, steerAngle };
}

/**
 * 3D flight physics for Helicopters (VTOL hover/ascent/descent) and Airplanes (runway lift + cruise + bank).
 */
export function stepAircraftPhysics(
  state: AircraftPhysicsState,
  input: AircraftControlInput,
  specs: VehicleSpecs,
  isHelicopter: boolean,
  groundY: number,
  rawDt: number
): AircraftPhysicsState {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  let { x, y, z, yaw, pitch, roll, speed, vy } = state;

  if (isHelicopter) {
    // Helicopter: full VTOL hover, forward/reverse thrust, yaw rotation, and vertical lift
    if (input.throttle > 0) speed += input.throttle * specs.acceleration * dt;
    else if (input.brake > 0) speed -= input.brake * specs.acceleration * 0.85 * dt;
    else speed = lerpNum(speed, 0, Math.min(1, dt * 2.2));
    speed = Math.max(-14, Math.min(specs.maxSpeed, speed));

    yaw += input.steer * specs.handling * 0.85 * dt;

    if (input.ascend) vy = lerpNum(vy, 11.5, Math.min(1, dt * 4.5));
    else if (input.descend) vy = lerpNum(vy, -9.5, Math.min(1, dt * 4.5));
    else vy = lerpNum(vy, 0, Math.min(1, dt * 5.0));

    y = Math.max(groundY, Math.min(95, y + vy * dt));
    if (y <= groundY + 0.05) {
      y = groundY;
      vy = Math.max(0, vy);
    }

    const targetPitch = (speed / specs.maxSpeed) * 0.24;
    const targetRoll = -input.steer * 0.28;
    pitch = lerpNum(pitch, targetPitch, Math.min(1, dt * 6));
    roll = lerpNum(roll, targetRoll, Math.min(1, dt * 6));

    x += Math.sin(yaw) * speed * dt;
    z += Math.cos(yaw) * speed * dt;
  } else {
    // Fixed-wing airplane / private jet: needs forward runway speed for lift!
    if (input.throttle > 0) speed += input.throttle * specs.acceleration * dt;
    else if (input.brake > 0) speed -= input.brake * specs.acceleration * 1.15 * dt;
    else speed = lerpNum(speed, y > groundY + 1 ? 18 : 0, Math.min(1, dt * 0.8));

    speed = Math.max(0, Math.min(specs.maxSpeed, speed));

    const airborne = y > groundY + 0.35;
    const liftSpeed = specs.maxSpeed * 0.28;
    const steerRate = airborne ? specs.handling * 0.72 : specs.handling * 0.55 * Math.min(1, speed / 8);
    yaw += input.steer * steerRate * dt;

    if (input.ascend && speed >= liftSpeed) {
      vy = lerpNum(vy, 12.5 * Math.min(1.4, speed / liftSpeed), Math.min(1, dt * 3.5));
    } else if (input.descend) {
      vy = lerpNum(vy, -11.0, Math.min(1, dt * 3.5));
    } else if (airborne && speed < liftSpeed * 0.7) {
      // Stall sink when too slow
      vy = lerpNum(vy, -7.5, Math.min(1, dt * 2.5));
    } else {
      vy = lerpNum(vy, 0, Math.min(1, dt * 3.2));
    }

    y = Math.max(groundY, Math.min(125, y + vy * dt));
    if (y <= groundY + 0.05) {
      y = groundY;
      vy = Math.max(0, vy);
    }

    const targetPitch = airborne ? Math.max(-0.32, Math.min(0.32, -vy * 0.022)) : 0;
    const targetRoll = airborne ? -input.steer * 0.42 : 0;
    pitch = lerpNum(pitch, targetPitch, Math.min(1, dt * 5));
    roll = lerpNum(roll, targetRoll, Math.min(1, dt * 5));

    x += Math.sin(yaw) * speed * dt;
    z += Math.cos(yaw) * speed * dt;
  }

  return { x, y, z, yaw, pitch, roll, speed, vy };
}

/**
 * Water buoyancy & gradual sinking physics for vehicles entering deep Narmada River water.
 */
export function stepVehicleWaterState(
  currentSubmerged: number,
  currentHealth: number,
  currentY: number,
  waterDepth: number,
  bedY: number,
  buoyancy: number,
  rawDt: number
): VehicleWaterState {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  if (waterDepth <= 0.35) {
    return {
      submerged: Math.max(0, currentSubmerged - dt * 1.5),
      health: currentHealth,
      y: Math.max(bedY, currentY),
      speedMultiplier: 1.0,
      sunk: false,
    };
  }

  // Heavier / lower-buoyancy vehicles take on water and sink faster
  const sinkRate = (1.15 - Math.max(0.1, Math.min(0.95, buoyancy))) * 0.24;
  const submerged = Math.min(1, currentSubmerged + sinkRate * dt);
  const floodDamage = submerged > 0.25 ? (14 + submerged * 26) * dt : 0;
  const health = Math.max(0, currentHealth - floodDamage);

  // Float near water surface initially, then sink toward riverbed as submerged approaches 1
  const floatY = WATER_SURFACE_Y - 0.35;
  const targetY = lerpNum(floatY, bedY + 0.25, submerged);
  const y = lerpNum(currentY, targetY, Math.min(1, dt * 3.5));

  // Progressive loss of engine power in deep water
  const speedMultiplier = Math.max(0.08, 1 - submerged * 0.92);
  const sunk = submerged >= 0.96 || health <= 0;

  return { submerged, health, y, speedMultiplier, sunk };
}

export function computeJobReward(basePay: number, distanceMeters: number, isQuickBonus: boolean): number {
  const distBonus = Math.round(Math.max(0, distanceMeters) * 4.5);
  const speedBonus = isQuickBonus ? Math.round(basePay * 0.2) : 0;
  return Math.max(200, Math.round(basePay + distBonus + speedBonus));
}

export function applyBankTransaction(
  cash: number,
  bankBalance: number,
  kind: 'deposit' | 'withdraw',
  amount: number,
  timeStr: string
): { cash: number; bankBalance: number; ok: boolean; transaction?: BankTransaction; error?: string } {
  const cleanAmount = Math.floor(amount);
  if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
    return { cash, bankBalance, ok: false, error: 'Enter a valid amount greater than ₹0.' };
  }
  if (kind === 'deposit') {
    if (cleanAmount > cash) {
      return { cash, bankBalance, ok: false, error: 'Not enough cash in wallet.' };
    }
    return {
      cash: cash - cleanAmount,
      bankBalance: bankBalance + cleanAmount,
      ok: true,
      transaction: {
        id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        label: 'Cash Deposit to Bank',
        amount: cleanAmount,
        type: 'credit',
        timeStr,
      },
    };
  } else {
    if (cleanAmount > bankBalance) {
      return { cash, bankBalance, ok: false, error: 'Insufficient bank balance.' };
    }
    return {
      cash: cash + cleanAmount,
      bankBalance: bankBalance - cleanAmount,
      ok: true,
      transaction: {
        id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        label: 'ATM Cash Withdrawal',
        amount: cleanAmount,
        type: 'debit',
        timeStr,
      },
    };
  }
}

export function getWantedTierLabel(stars: number): string {
  const s = Math.max(0, Math.min(6, Math.round(stars)));
  switch (s) {
    case 1:
      return '1★ Local Investigation';
    case 2:
      return '2★ Police Pursuit';
    case 3:
      return '3★ Tactical Response';
    case 4:
      return '4★ Special Units + Chopper';
    case 5:
      return '5★ Citywide Emergency';
    case 6:
      return '6★ Maximum Gov Response';
    default:
      return 'Clear';
  }
}

export function evaluateWantedLevel(
  currentStars: number,
  cooldownSec: number,
  offenseSeverity: 0 | 1 | 2 | 3 | 4 | 5 | 6,
  inPoliceSight: boolean,
  dt: number
): { stars: number; cooldownSec: number; policeState: 'none' | 'chasing' | 'searching' } {
  let stars = Math.max(0, Math.min(6, currentStars));
  let cd = Math.max(0, cooldownSec);

  if (offenseSeverity > 0) {
    stars = Math.min(6, Math.max(stars, offenseSeverity) + (stars >= offenseSeverity ? 1 : 0));
    cd = 16 + stars * 6;
    return { stars: Math.min(6, stars), cooldownSec: cd, policeState: 'chasing' };
  }

  if (stars > 0) {
    if (inPoliceSight) {
      cd = Math.max(cd, 11);
      return { stars, cooldownSec: cd, policeState: 'chasing' };
    } else {
      cd = Math.max(0, cd - dt);
      if (cd <= 0) {
        stars = Math.max(0, stars - 1);
        cd = stars > 0 ? 11 : 0;
      }
      return { stars, cooldownSec: cd, policeState: stars > 0 ? 'searching' : 'none' };
    }
  }

  return { stars: 0, cooldownSec: 0, policeState: 'none' };
}

export interface DamageResolution {
  health: number;
  armor: number;
  helmetDurability: number;
  healthLost: number;
  armorLost: number;
  knockedOut: boolean;
  evaded: boolean;
}

export function applyArmorAndDamage(
  health: number,
  armor: number,
  helmetDurability: number,
  incomingDamage: number,
  isBlocking: boolean,
  isDodging: boolean,
  protectionLevel = 1
): DamageResolution {
  if (incomingDamage <= 0 || isDodging) {
    return {
      health,
      armor,
      helmetDurability,
      healthLost: 0,
      armorLost: 0,
      knockedOut: health <= 0,
      evaded: isDodging && incomingDamage > 0,
    };
  }

  let dmg = incomingDamage;
  if (isBlocking) dmg *= 0.35;

  let nextHelmet = Math.max(0, helmetDurability);
  if (nextHelmet > 0) {
    const helmetAbsorb = Math.min(nextHelmet, dmg * 0.25);
    nextHelmet = Math.max(0, nextHelmet - helmetAbsorb);
    dmg -= helmetAbsorb;
  }

  const eff = Math.min(0.82, 0.58 + (Math.max(1, protectionLevel) - 1) * 0.1);
  let nextArmor = Math.max(0, armor);
  let armorLost = 0;
  if (nextArmor > 0) {
    const absorbed = Math.min(nextArmor, dmg * eff);
    armorLost = absorbed;
    nextArmor = Math.max(0, nextArmor - absorbed);
    dmg -= absorbed;
  }

  const nextHealth = Math.max(0, health - dmg);
  return {
    health: nextHealth,
    armor: nextArmor,
    helmetDurability: nextHelmet,
    healthLost: Math.max(0, health - nextHealth),
    armorLost,
    knockedOut: nextHealth <= 0,
    evaded: false,
  };
}

export function stepHealthRegeneration(
  health: number,
  outOfCombatSec: number,
  protectionLevel: number,
  dt: number
): number {
  if (health <= 0 || health >= 100 || outOfCombatSec < 4.5) return health;
  const rate = 2.4 + (Math.max(1, protectionLevel) - 1) * 1.4;
  return Math.min(100, health + rate * Math.max(0, dt));
}

export function computeBailCost(
  wantedStars: number,
  playerIsMayor: boolean,
  commissionerOpinion: number
): number {
  const base = Math.max(1, wantedStars) * 350;
  let mult = 1.0;
  if (playerIsMayor) mult *= 0.45;
  else if (commissionerOpinion >= 70) mult *= 0.7;
  return Math.max(150, Math.round(base * mult));
}

export function computeTerritoryTribute(
  territories: DistrictTerritoryState[],
  taxDiscountActive: boolean
): number {
  const base = territories
    .filter((t) => t.owner === 'player')
    .reduce((sum, t) => sum + t.hourlyIncome + t.securityLevel * 120 + (t.hasHq ? 250 : 0), 0);
  return Math.round(base * (taxDiscountActive ? 1.25 : 1.0));
}

export function computeElectionOutcome(
  politicalInfluence: number,
  publicReputation: number,
  councilSeats: number,
  campaignSpend: number
): { won: boolean; voteShare: number; seatsGained: number } {
  const spendBonus = Math.min(22, Math.floor(campaignSpend / 450) * 3);
  const score =
    politicalInfluence * 0.45 +
    publicReputation * 0.35 +
    councilSeats * 2.5 +
    spendBonus;
  const voteShare = Math.max(12, Math.min(89, Math.round(score)));
  const won = voteShare >= 51;
  const seatsGained = won ? Math.max(2, Math.min(4, Math.floor(voteShare / 20))) : 1;
  return { won, voteShare, seatsGained };
}

/**
 * Pulls third-person camera smoothly forward when a building collider sits between player & desired camera.
 */
export function resolveCameraCollision(
  targetX: number,
  targetY: number,
  targetZ: number,
  desiredX: number,
  desiredY: number,
  desiredZ: number,
  colliders: ColliderAABB[]
): { x: number; y: number; z: number; clipped: boolean } {
  const steps = 10;
  const margin = 0.65;
  let safeT = 1.0;
  let clipped = false;

  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const px = targetX + (desiredX - targetX) * t;
    const py = targetY + (desiredY - targetY) * t;
    const pz = targetZ + (desiredZ - targetZ) * t;

    let hit = false;
    for (let c = 0; c < colliders.length; c++) {
      const b = colliders[c];
      const maxH = b.height ?? 28;
      if (py > maxH + 0.5) continue;
      if (
        px > b.minX - margin &&
        px < b.maxX + margin &&
        pz > b.minZ - margin &&
        pz < b.maxZ + margin
      ) {
        hit = true;
        break;
      }
    }
    if (hit) {
      safeT = Math.max(0.24, (i - 1) / steps);
      clipped = true;
      break;
    }
  }

  return {
    x: targetX + (desiredX - targetX) * safeT,
    y: targetY + (desiredY - targetY) * safeT,
    z: targetZ + (desiredZ - targetZ) * safeT,
    clipped,
  };
}

export function getRelationshipTier(affinity: number, romanceUnlocked: boolean): CompanionState['relationship'] {
  if (romanceUnlocked && affinity >= 80) return 'Partner';
  if (affinity >= 65) return 'Close Friend';
  if (affinity >= 30) return 'Friend';
  return 'Acquaintance';
}

export function getDistrictAt(x: number, z: number): string {
  // Check Ocean Islands & 5 Ocean Regions first when outside mainland
  const isl = getIslandAt(x, z, 28);
  if (isl) return `${isl.name} (${isl.regionName})`;

  const dist = Math.hypot(x, z);
  if (dist >= MAINLAND_COAST_END) {
    const reg = getOceanRegionAt(x, z);
    return reg.name;
  }
  if (dist >= MAINLAND_COAST_START) {
    const nearPort = getNearestPort(x, z, 95);
    if (nearPort) return nearPort.port.name;
    return 'Indrapur Coastline & Beaches';
  }

  // v7 10X Expanded Outer Metropolitan Districts (r > 520m)
  if (dist > 520) {
    const mega = getMegaDistrictAt(x, z);
    if (mega) return mega.name;
    if (x >= RIVER_MIN_X && x <= RIVER_MAX_X) return 'Narmada River Corridor';
    if (z < -600) return 'Northern Metro Expressway';
    if (z > 600) return 'Southern Coastal Boulevard';
    return x > 0 ? 'Eastern Metro Ring' : 'Western Heritage Ring';
  }

  // Preserved Core Indrapur & 5x State Inner Regions (r <= 520m)
  if (isInsideRestrictedZone(x, z)) return 'Garuda Restricted Base';
  if (x > 290 && z > 120) return 'ISRA Vikram Spaceport';
  if (x > 250 && z < -200) return 'Sanchi Hill Town';
  if (x < -250 && z < -150) return 'Ujjainpur Town';
  if (x < -275 && z > 175) return 'Riverbend Village';
  if (Math.hypot(x - SATPURA_LAKE_CENTER.x, z - SATPURA_LAKE_CENTER.z) < SATPURA_LAKE_CENTER.radius + 45) {
    return 'Satpura Forest & Lake';
  }
  if (Math.hypot(x - VINDHYA_PEAK_CENTER.x, z - VINDHYA_PEAK_CENTER.z) < 28) {
    return 'Vindhya Summit Peak (62m)';
  }
  if (z < -280) return 'Vindhya Mountain Range';

  // East bank across the Narmada River
  if (x >= RIVER_MIN_X && x <= RIVER_MAX_X) return 'Narmada River';
  if (x > RIVER_MAX_X && z < -15) return 'Indrapur Int. Airport';
  if (x > RIVER_MAX_X && z > 45) return 'Narmada Cargo Port';
  if (x > RIVER_MAX_X) return 'East Marina & Promenade';

  // Northern expanded Downtown & Industrial
  if (x < -90 && z < -40) return 'Heavy Industrial Zone';
  if (z < -76) return 'Downtown Financial Core';

  // Western Suburbs & Countryside
  if (x < -95 && z > 70) return 'Greenview Suburbs';
  if (x < -82 && z >= -40 && z <= 70) return 'Krishi Gram Countryside';

  // Core Indrapur districts
  if (x > 64) return 'Narmada Riverfront';
  if (x < -50 && z <= -8) return 'Shanti Nagar Colony';
  if (x > 22 && z < -10) return 'Mall Road & Showrooms';
  if (x > 20 && z >= 12 && z < 46) return 'Indrapur Station Road';
  if (x > 22 && z >= 46) return 'Heritage Pink Enclave';
  if (x < -16 && z > 32) return 'Civil Lines & Hospital';
  if (x < -16 && z <= 32) return 'Sarafa Old Bazaar';
  if (z < -42) return 'Highway Bypass';
  if (z > 30) return 'Bhopal Lake Park';
  return 'Rajwada Chowk';
}

export const SAVE_STORAGE_KEY = 'real_world_gangster_save_v1';

export function serializeSaveData(data: PersistentSaveData): string {
  return JSON.stringify(data);
}

export function deserializeSaveData(raw: string | null): PersistentSaveData {
  const fallback = createInitialSaveData();
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw) as Partial<PersistentSaveData>;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.cash !== 'number') {
      return fallback;
    }
    const fallbackWorldSim = fallback.worldSim!;
    const parsedWorldSim = parsed.worldSim;
    const fallbackMega = fallback.megaWorld!;
    const parsedMega = parsed.megaWorld;
    return {
      ...fallback,
      ...parsed,
      version: 7,
      cash: Number.isFinite(parsed.cash) ? Math.max(0, Math.round(parsed.cash)) : fallback.cash,
      bankBalance: Number.isFinite(parsed.bankBalance ?? NaN)
        ? Math.max(0, Math.round(parsed.bankBalance!))
        : fallback.bankBalance,
      health: Number.isFinite(parsed.health ?? NaN) ? Math.max(10, Math.min(100, parsed.health!)) : 100,
      armor: Number.isFinite(parsed.armor ?? NaN) ? Math.max(0, Math.min(100, parsed.armor!)) : fallback.armor,
      helmetDurability: Number.isFinite(parsed.helmetDurability ?? NaN)
        ? Math.max(0, Math.min(100, parsed.helmetDurability!))
        : fallback.helmetDurability,
      protectionLevel: Number.isFinite(parsed.protectionLevel ?? NaN)
        ? Math.max(1, Math.min(3, Math.floor(parsed.protectionLevel!)))
        : fallback.protectionLevel,
      energy: Number.isFinite(parsed.energy ?? NaN) ? Math.max(10, Math.min(100, parsed.energy!)) : 100,
      stamina: Number.isFinite(parsed.stamina ?? NaN) ? Math.max(10, Math.min(100, parsed.stamina!)) : 100,
      hour: Number.isFinite(parsed.hour ?? NaN) ? ((parsed.hour! % 24) + 24) % 24 : fallback.hour,
      day: Number.isFinite(parsed.day ?? NaN) ? Math.max(1, Math.floor(parsed.day!)) : 1,
      pedestrianDensity:
        parsed.pedestrianDensity === 'low' ||
        parsed.pedestrianDensity === 'medium' ||
        parsed.pedestrianDensity === 'high'
          ? parsed.pedestrianDensity
          : fallback.pedestrianDensity,
      completedMissions: Number.isFinite(parsed.completedMissions ?? NaN)
        ? Math.max(0, Math.floor(parsed.completedMissions!))
        : 0,
      completedMissionIds: Array.isArray(parsed.completedMissionIds) ? parsed.completedMissionIds : [],
      missionHistory: Array.isArray(parsed.missionHistory) ? parsed.missionHistory : [],
      npcFriends: Array.isArray(parsed.npcFriends) ? parsed.npcFriends : [],
      appearance: {
        ...fallback.appearance,
        ...(parsed.appearance || {}),
      },
      ownedOutfits:
        Array.isArray(parsed.ownedOutfits) && parsed.ownedOutfits.length > 0
          ? parsed.ownedOutfits
          : fallback.ownedOutfits,
      ownedVehicles:
        Array.isArray(parsed.ownedVehicles) && parsed.ownedVehicles.length > 0
          ? parsed.ownedVehicles
          : fallback.ownedVehicles,
      ownedProperties: Array.isArray(parsed.ownedProperties)
        ? parsed.ownedProperties
        : fallback.ownedProperties,
      ownedFurniture: Array.isArray(parsed.ownedFurniture)
        ? parsed.ownedFurniture
        : fallback.ownedFurniture,
      ownedBusinesses: Array.isArray(parsed.ownedBusinesses)
        ? parsed.ownedBusinesses
        : fallback.ownedBusinesses,
      equippedWeapon: parsed.equippedWeapon || fallback.equippedWeapon,
      weapons:
        Array.isArray(parsed.weapons) && parsed.weapons.length > 0
          ? parsed.weapons
          : fallback.weapons,
      narmadaUnlocked: Boolean(parsed.narmadaUnlocked),
      spacecraftUnlocked: Boolean(parsed.spacecraftUnlocked),
      completedSpaceMissions: Array.isArray(parsed.completedSpaceMissions) ? parsed.completedSpaceMissions : [],
      organizationName:
        typeof parsed.organizationName === 'string' && parsed.organizationName.trim().length > 0
          ? parsed.organizationName
          : fallback.organizationName,
      orgMembers: Array.isArray(parsed.orgMembers) ? parsed.orgMembers : fallback.orgMembers,
      territories:
        Array.isArray(parsed.territories) && parsed.territories.length > 0
          ? parsed.territories
          : fallback.territories,
      politics: {
        ...fallback.politics,
        ...(parsed.politics || {}),
      },
      destruction: {
        ...fallback.destruction,
        ...(parsed.destruction || {}),
      },
      worldSim: parsedWorldSim
        ? {
            ...fallbackWorldSim,
            ...parsedWorldSim,
            budgetAllocation: {
              ...fallbackWorldSim.budgetAllocation,
              ...(parsedWorldSim.budgetAllocation || {}),
            },
            businesses:
              Array.isArray(parsedWorldSim.businesses) && parsedWorldSim.businesses.length > 0
                ? parsedWorldSim.businesses
                : fallbackWorldSim.businesses,
            constructionProjects:
              Array.isArray(parsedWorldSim.constructionProjects) && parsedWorldSim.constructionProjects.length > 0
                ? parsedWorldSim.constructionProjects
                : fallbackWorldSim.constructionProjects,
            districtsCampaigned: Array.isArray(parsedWorldSim.districtsCampaigned)
              ? parsedWorldSim.districtsCampaigned
              : [],
            activePolicies: Array.isArray(parsedWorldSim.activePolicies) ? parsedWorldSim.activePolicies : [],
          }
        : fallbackWorldSim,
      megaWorld: parsedMega
        ? {
            ...fallbackMega,
            ...parsedMega,
            clearanceLevel:
              parsedMega.clearanceLevel === 0 ||
              parsedMega.clearanceLevel === 1 ||
              parsedMega.clearanceLevel === 2 ||
              parsedMega.clearanceLevel === 3 ||
              parsedMega.clearanceLevel === 4
                ? parsedMega.clearanceLevel
                : fallbackMega.clearanceLevel,
            discoveredSecrets: Array.isArray(parsedMega.discoveredSecrets) ? parsedMega.discoveredSecrets : [],
            discoveredDistricts: Array.isArray(parsedMega.discoveredDistricts)
              ? parsedMega.discoveredDistricts
              : fallbackMega.discoveredDistricts,
            collectedDocuments: Array.isArray(parsedMega.collectedDocuments) ? parsedMega.collectedDocuments : [],
            leasedProperties: Array.isArray(parsedMega.leasedProperties) ? parsedMega.leasedProperties : [],
            propertyCustomizations: {
              ...fallbackMega.propertyCustomizations,
              ...(parsedMega.propertyCustomizations || {}),
            },
            cityReputations: {
              ...fallbackMega.cityReputations,
              ...(parsedMega.cityReputations || {}),
            },
            homeStorage: Array.isArray(parsedMega.homeStorage) ? parsedMega.homeStorage : fallbackMega.homeStorage,
          }
        : fallbackMega,
    };
  } catch {
    return fallback;
  }
}

// ---- Phase 2, 6, 7, 10: Unified Collision Matrix, Rock/Mountain Vehicle Physics, Suspension & Integrity ----

export const COLLISION_MASK: Record<CollisionLayer, number> = {
  [CollisionLayer.PLAYER]:
    CollisionLayer.BUILDING |
    CollisionLayer.TREE |
    CollisionLayer.ROCK |
    CollisionLayer.VEHICLE |
    CollisionLayer.NPC |
    CollisionLayer.FURNITURE |
    CollisionLayer.INTERIOR_WALL |
    CollisionLayer.TERRAIN,
  [CollisionLayer.VEHICLE]:
    CollisionLayer.BUILDING |
    CollisionLayer.TREE |
    CollisionLayer.ROCK |
    CollisionLayer.VEHICLE |
    CollisionLayer.TERRAIN,
  [CollisionLayer.NPC]:
    CollisionLayer.BUILDING |
    CollisionLayer.TREE |
    CollisionLayer.ROCK |
    CollisionLayer.VEHICLE |
    CollisionLayer.TERRAIN,
  [CollisionLayer.BUILDING]: CollisionLayer.PLAYER | CollisionLayer.VEHICLE | CollisionLayer.NPC,
  [CollisionLayer.TREE]: CollisionLayer.PLAYER | CollisionLayer.VEHICLE | CollisionLayer.NPC,
  [CollisionLayer.ROCK]: CollisionLayer.PLAYER | CollisionLayer.VEHICLE | CollisionLayer.NPC,
  [CollisionLayer.FURNITURE]: CollisionLayer.PLAYER | CollisionLayer.NPC,
  [CollisionLayer.INTERIOR_WALL]: CollisionLayer.PLAYER | CollisionLayer.NPC,
  [CollisionLayer.TERRAIN]: CollisionLayer.PLAYER | CollisionLayer.VEHICLE | CollisionLayer.NPC,
  [CollisionLayer.WATER]: CollisionLayer.PLAYER | CollisionLayer.VEHICLE,
};

export function canLayersCollide(a: CollisionLayer, b: CollisionLayer): boolean {
  return (COLLISION_MASK[a] & b) !== 0;
}

/**
 * Solid 3D boulder / mountain rock collision resolver for players, vehicles, and NPCs.
 * Respects vertical clearance so players jumping or climbing onto high boulders stand cleanly on top
 * while never walking or driving through solid rock volumes.
 */
export function resolveRockCollisions(
  x: number,
  z: number,
  actorRadius: number,
  rocks: readonly RockCollider[],
  actorY = 0
): {
  x: number;
  z: number;
  collided: boolean;
  hitRockId?: string;
  normalX: number;
  normalZ: number;
} {
  let outX = x;
  let outZ = z;
  let collided = false;
  let hitRockId: string | undefined;
  let normalX = 0;
  let normalZ = 0;

  for (let i = 0; i < rocks.length; i++) {
    const r = rocks[i];
    // Vertical overlap check: if actor is well above the rock crown or far below its base, skip
    if (actorY > r.y + r.height - 0.25 || actorY + 2.0 < r.y - 1.2) continue;
    const dx = outX - r.x;
    const dz = outZ - r.z;
    const minDist = actorRadius + r.radius;
    const distSq = dx * dx + dz * dz;
    if (distSq < minDist * minDist) {
      const dist = Math.sqrt(Math.max(distSq, 1e-6));
      const nx = dist > 1e-4 ? dx / dist : 1;
      const nz = dist > 1e-4 ? dz / dist : 0;
      outX = r.x + nx * (minDist + 0.04);
      outZ = r.z + nz * (minDist + 0.04);
      collided = true;
      hitRockId = r.id;
      normalX = nx;
      normalZ = nz;
    }
  }

  return { x: outX, z: outZ, collided, hitRockId, normalX, normalZ };
}

/**
 * Checks whether (x, z) lies on the paved vehicle-accessible mountain access road up to Vindhya Observatory.
 */
export function isOnMountainAccessRoad(x: number, z: number): boolean {
  return Math.abs(x) <= 11.5 && z <= -290 && z >= -394;
}

/**
 * Prevents ground vehicles (cars, bikes, trucks, buses) from entering or clipping into steep
 * non-road mountain slopes (Vindhya 62m Peak, Sahyadri 48m Peak, Vanadev Peak).
 * Allows smooth driving on gentle terrain (< 21 deg) and on the paved Observatory Mountain Access Road.
 */
export function resolveVehicleMountainCollision(
  prevX: number,
  prevZ: number,
  nextX: number,
  nextZ: number,
  vehicleRadius: number,
  speed: number
): {
  x: number;
  z: number;
  collided: boolean;
  slopeDeg: number;
  impactSpeed: number;
} {
  // Always allow driving on the designated paved mountain observatory road
  if (isOnMountainAccessRoad(nextX, nextZ)) {
    const slopeInfo = evaluateMountainSlope(nextX, nextZ);
    return { x: nextX, z: nextZ, collided: false, slopeDeg: slopeInfo.slopeDeg, impactSpeed: 0 };
  }

  const nextH = groundHeightAt(nextX, nextZ);
  const prevH = groundHeightAt(prevX, prevZ);
  const slopeInfo = evaluateMountainSlope(nextX, nextZ);
  const stepDist = Math.max(0.05, Math.hypot(nextX - prevX, nextZ - prevZ));
  const stepClimbDeg = (Math.atan2(Math.max(0, nextH - prevH), stepDist) * 180) / Math.PI;

  // Steep mountain cliff/rock face check: block ground vehicles trying to climb >= 21 deg slopes above 2.4m elevation
  const isSteepMountain = nextH > 2.4 && (slopeInfo.slopeDeg >= 21 || stepClimbDeg >= 23) && nextH > prevH - 0.05;
  if (!isSteepMountain) {
    return { x: nextX, z: nextZ, collided: false, slopeDeg: slopeInfo.slopeDeg, impactSpeed: 0 };
  }

  // Compute downhill gradient normal so the vehicle slides/deflects cleanly off the mountain flank instead of penetrating!
  const eps = Math.max(1.5, vehicleRadius * 0.75);
  const gx = (groundHeightAt(nextX + eps, nextZ) - groundHeightAt(nextX - eps, nextZ)) / (2 * eps);
  const gz = (groundHeightAt(nextX, nextZ + eps) - groundHeightAt(nextX, nextZ - eps)) / (2 * eps);
  const gLen = Math.hypot(gx, gz) || 1;
  // Downhill unit normal points away from the mountain peak
  const downX = -gx / gLen;
  const downZ = -gz / gLen;

  // Slide component along contour tangent (damped) + slight pushback downhill
  const moveX = nextX - prevX;
  const moveZ = nextZ - prevZ;
  const intoMountain = -(moveX * downX + moveZ * downZ);
  const tangentX = moveX + downX * Math.max(0, intoMountain);
  const tangentZ = moveZ + downZ * Math.max(0, intoMountain);

  const safeX = prevX + tangentX * 0.35 + downX * 0.14;
  const safeZ = prevZ + tangentZ * 0.35 + downZ * 0.14;

  // Verify the deflected position isn't deeper into the mountain
  const finalX = groundHeightAt(safeX, safeZ) <= prevH + 0.35 ? safeX : prevX + downX * 0.12;
  const finalZ = groundHeightAt(safeX, safeZ) <= prevH + 0.35 ? safeZ : prevZ + downZ * 0.12;

  return {
    x: finalX,
    z: finalZ,
    collided: true,
    slopeDeg: Math.max(slopeInfo.slopeDeg, stepClimbDeg),
    impactSpeed: Math.abs(speed),
  };
}

export interface VehicleSuspensionResult {
  rideY: number;
  pitch: number;
  roll: number;
  wheelContacts: [number, number, number, number]; // FL, FR, RL, RR ground heights
}

/**
 * 4-wheel ground contact suspension calculator.
 * Samples exact terrain/bridge elevation under all 4 tires so vehicles never float on slopes/bridges
 * and exhibit authentic chassis pitch, roll, and suspension damping.
 */
export function computeVehicleSuspension(
  x: number,
  z: number,
  yaw: number,
  speed: number,
  prevSpeed: number,
  steer: number,
  maxSpeed: number,
  dt: number,
  halfWheelbase = 1.65,
  halfTrack = 0.85
): VehicleSuspensionResult {
  const sinY = Math.sin(yaw);
  const cosY = Math.cos(yaw);
  const rightX = cosY;
  const rightZ = -sinY;

  const fl = groundHeightAt(x + sinY * halfWheelbase - rightX * halfTrack, z + cosY * halfWheelbase - rightZ * halfTrack);
  const fr = groundHeightAt(x + sinY * halfWheelbase + rightX * halfTrack, z + cosY * halfWheelbase + rightZ * halfTrack);
  const rl = groundHeightAt(x - sinY * halfWheelbase - rightX * halfTrack, z - cosY * halfWheelbase - rightZ * halfTrack);
  const rr = groundHeightAt(x - sinY * halfWheelbase + rightX * halfTrack, z - cosY * halfWheelbase + rightZ * halfTrack);

  const frontAvg = (fl + fr) * 0.5;
  const rearAvg = (rl + rr) * 0.5;
  const leftAvg = (fl + rl) * 0.5;
  const rightAvg = (fr + rr) * 0.5;
  const centerY = groundHeightAt(x, z);
  const avgWheelY = (fl + fr + rl + rr) * 0.25;
  const rideY = Math.max(centerY, avgWheelY);

  const accelDelta = (speed - prevSpeed) / Math.max(0.01, dt);
  const terrainPitch = Math.max(-0.42, Math.min(0.42, -Math.atan2(frontAvg - rearAvg, halfWheelbase * 2)));
  const accelPitch = Math.max(-0.08, Math.min(0.08, -accelDelta * 0.004));
  const terrainRoll = Math.max(-0.28, Math.min(0.28, Math.atan2(leftAvg - rightAvg, halfTrack * 2)));
  const cornerRoll = Math.max(-0.12, Math.min(0.12, steer * (speed / Math.max(1, maxSpeed)) * 0.11));

  return {
    rideY,
    pitch: terrainPitch + accelPitch,
    roll: terrainRoll + cornerRoll,
    wheelContacts: [fl, fr, rl, rr],
  };
}

/**
 * Deterministic, conflict-free player animation state resolver.
 * Guarantees only one primary animation state is active at any instant (no overlapping/stuck states).
 */
export function resolvePlayerAnimPriority(params: {
  inWater: boolean;
  underwater: boolean;
  isClimbing: boolean;
  isFallingFast: boolean;
  playerGrounded: boolean;
  kickActive: boolean;
  isBlocking: boolean;
  attackActive: boolean;
  isGun: boolean;
  reloading: boolean;
  isDodging: boolean;
  isSitting: boolean;
  moving: boolean;
  sprinting: boolean;
}): string {
  if (params.inWater) return params.underwater ? 'Diving' : 'Swimming';
  if (params.isFallingFast) return 'Falling';
  if (params.isDodging) return 'Dodging';
  if (params.kickActive) return 'Kicking';
  if (params.isBlocking) return 'Blocking';
  if (params.attackActive) return params.isGun ? 'Firing' : 'Combat';
  if (params.reloading) return 'Reloading';
  if (params.isClimbing && params.moving && params.playerGrounded) return 'Climbing';
  if (!params.playerGrounded) return 'Jumping';
  if (params.isSitting) return 'Sitting';
  if (params.isGun) return params.moving ? (params.sprinting ? 'Sprint Armed' : 'Walk Armed') : 'Aiming';
  if (params.moving) return params.sprinting ? 'Running' : 'Walking';
  return 'Idle';
}

/**
 * Validates that no mountain peak or mainland inland district has ocean water flooding above terrain.
 */
export function validateTerrainIntegrity(): {
  valid: boolean;
  issues: string[];
  samplesChecked: number;
} {
  const issues: string[] = [];
  let samplesChecked = 0;

  // Check Vindhya Mountain massif (all 4 flanks) + inland downtown + all mountain islands dynamically from ISLAND_DEFS
  const checkPoints: { label: string; x: number; z: number; minH: number }[] = [
    { label: 'Vindhya Summit', x: VINDHYA_PEAK_CENTER.x, z: VINDHYA_PEAK_CENTER.z, minH: 50 },
    { label: 'Vindhya South Slope', x: VINDHYA_PEAK_CENTER.x, z: VINDHYA_PEAK_CENTER.z + 75, minH: 10 },
    { label: 'Vindhya East Ridge', x: VINDHYA_PEAK_CENTER.x + 85, z: VINDHYA_PEAK_CENTER.z + 15, minH: 6 },
    { label: 'Vindhya West Ridge', x: VINDHYA_PEAK_CENTER.x - 85, z: VINDHYA_PEAK_CENTER.z + 15, minH: 6 },
    { label: 'Rajwada Downtown', x: 0, z: 0, minH: -0.05 },
    { label: 'Civil Lines', x: -45, z: 45, minH: -0.05 },
  ];

  for (const isl of ISLAND_DEFS) {
    if (isl.hasMountainPeak) {
      checkPoints.push({
        label: `${isl.name} Peak`,
        x: isl.x - isl.radius * 0.14,
        z: isl.z - isl.radius * 0.24,
        minH: Math.max(12, isl.maxElevation + (isl.peakHeight || 0) * 0.6),
      });
    }
  }

  for (const pt of checkPoints) {
    samplesChecked++;
    const h = groundHeightAt(pt.x, pt.z);
    const wd = getWaterDepthAt(pt.x, pt.z);
    if (!Number.isFinite(h) || h < pt.minH) {
      issues.push(`${pt.label} elevation invalid (${h.toFixed(2)}m < ${pt.minH}m)`);
    }
    if (wd > 0.05) {
      issues.push(`${pt.label} flooded by water (depth=${wd.toFixed(2)}m)`);
    }
  }

  return { valid: issues.length === 0, issues, samplesChecked };
}

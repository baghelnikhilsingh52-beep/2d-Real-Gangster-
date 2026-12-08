import {
  BankTransaction,
  ColliderAABB,
  CompanionState,
  PersistentSaveData,
  WeatherType,
} from './types';
import {
  createInitialSaveData,
  RIVER_BED_Y,
  RIVER_BRIDGE_HALF_WIDTH,
  RIVER_BRIDGE_ZS,
  RIVER_MAX_X,
  RIVER_MIN_X,
  WATER_SURFACE_Y,
  WORLD_RADIUS,
} from './worldData';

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
 * Terrain bed elevation (ignoring bridges), used for terrain mesh sculpting and water depth.
 */
export function terrainBedHeightAt(x: number, z: number): number {
  if (x > RIVER_MIN_X && x < RIVER_MAX_X) {
    const bankWidth = 6.5;
    const distFromLeft = x - RIVER_MIN_X;
    const distFromRight = RIVER_MAX_X - x;
    const bankFactor = Math.min(1, Math.min(distFromLeft, distFromRight) / bankWidth);
    return RIVER_BED_Y * bankFactor;
  }
  const dist = Math.hypot(x, z);
  if (dist > WORLD_RADIUS - 6) {
    const hill = Math.min(34, (dist - (WORLD_RADIUS - 6)) * 0.42);
    return hill + Math.sin(x * 0.06) * Math.cos(z * 0.06) * 2.8;
  }
  return 0;
}

/**
 * Effective walkable/drivable ground elevation including the 3 Narmada River bridges.
 */
export function groundHeightAt(x: number, z: number): number {
  if (isOnRiverBridge(x, z)) {
    // Smooth slight arch across river bridges
    const mid = (RIVER_MIN_X + RIVER_MAX_X) * 0.5;
    const spanHalf = (RIVER_MAX_X - RIVER_MIN_X) * 0.5 + 4;
    const t = Math.max(0, 1 - Math.abs(x - mid) / spanHalf);
    return 0.25 + t * 0.55;
  }
  return terrainBedHeightAt(x, z);
}

/**
 * Water depth (> 0 means submerged in the Narmada River, 0 means on dry land or bridge deck).
 */
export function getWaterDepthAt(x: number, z: number, actorY?: number): number {
  if (isOnRiverBridge(x, z) && (actorY === undefined || actorY >= -0.1)) {
    return 0;
  }
  const bedY = terrainBedHeightAt(x, z);
  if (x > RIVER_MIN_X && x < RIVER_MAX_X && bedY < WATER_SURFACE_Y) {
    return Math.max(0, WATER_SURFACE_Y - bedY);
  }
  return 0;
}

/**
 * Solid AABB building/wall collision resolution across the 2x expanded open world.
 * Note: River is now open and crossable via bridges or swimming — no artificial wall at x=91!
 */
export function resolveCollisionAABB(
  x: number,
  z: number,
  radius: number,
  colliders: ColliderAABB[],
  worldLimit = WORLD_RADIUS - 10,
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

export function evaluateWantedLevel(
  currentStars: number,
  cooldownSec: number,
  offenseSeverity: 0 | 1 | 2,
  inPoliceSight: boolean,
  dt: number
): { stars: number; cooldownSec: number; policeState: 'none' | 'chasing' | 'searching' } {
  let stars = Math.max(0, Math.min(3, currentStars));
  let cd = Math.max(0, cooldownSec);

  if (offenseSeverity > 0) {
    stars = Math.min(3, Math.max(stars, offenseSeverity) + (stars >= offenseSeverity ? 1 : 0));
    cd = 18 + stars * 8;
    return { stars: Math.min(3, stars), cooldownSec: cd, policeState: 'chasing' };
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

export function getRelationshipTier(affinity: number, romanceUnlocked: boolean): CompanionState['relationship'] {
  if (romanceUnlocked && affinity >= 80) return 'Partner';
  if (affinity >= 65) return 'Close Friend';
  if (affinity >= 30) return 'Friend';
  return 'Acquaintance';
}

export function getDistrictAt(x: number, z: number): string {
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
    return {
      ...fallback,
      ...parsed,
      version: 2,
      cash: Number.isFinite(parsed.cash) ? Math.max(0, Math.round(parsed.cash)) : fallback.cash,
      bankBalance: Number.isFinite(parsed.bankBalance ?? NaN)
        ? Math.max(0, Math.round(parsed.bankBalance!))
        : fallback.bankBalance,
      health: Number.isFinite(parsed.health ?? NaN) ? Math.max(10, Math.min(100, parsed.health!)) : 100,
      energy: Number.isFinite(parsed.energy ?? NaN) ? Math.max(10, Math.min(100, parsed.energy!)) : 100,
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
    };
  } catch {
    return fallback;
  }
}

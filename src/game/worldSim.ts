import {
  BusinessEnterpriseState,
  CityConstructionProject,
  DynamicWorldState,
  FacialExpression,
  NpcActivity,
  NpcPersonality,
  PoliticalState,
  SeasonType,
} from './types';

// ============================================================================
// 1. ANALYTIC TWO-BONE INVERSE KINEMATICS & ANIMATION BLENDING (PURE MATH)
// ============================================================================

export interface TwoBoneIKResult {
  upperAngle: number; // hip / shoulder pitch (rad)
  lowerAngle: number; // knee / elbow flexion (rad)
  clampedDist: number;
}

/**
 * Analytic law-of-cosines 2-bone IK solver for human limbs (thigh+calf or upperArm+forearm).
 * Guarantees zero NaN, smooth saturation near full extension, and anatomically valid joint flexion.
 */
export function solveTwoBoneIK(
  upperLen: number,
  lowerLen: number,
  targetY: number,
  targetZ: number,
  kneeBendSign: 1 | -1 = 1
): TwoBoneIKResult {
  const minDist = Math.abs(upperLen - lowerLen) + 0.04;
  const maxDist = upperLen + lowerLen - 0.012;
  const rawDist = Math.hypot(targetY, targetZ);
  const d = Math.max(minDist, Math.min(maxDist, rawDist));

  // Law of cosines for interior knee/elbow angle
  const cosLower = (upperLen * upperLen + lowerLen * lowerLen - d * d) / (2 * upperLen * lowerLen);
  const interiorLower = Math.acos(Math.max(-1, Math.min(1, cosLower)));
  const lowerAngle = Math.max(0.03, Math.PI - interiorLower) * kneeBendSign;

  // Law of cosines for upper bone offset from target line
  const cosUpperOffset = (upperLen * upperLen + d * d - lowerLen * lowerLen) / (2 * upperLen * d);
  const upperOffset = Math.acos(Math.max(-1, Math.min(1, cosUpperOffset)));

  // Target angle relative to straight-down (-Y) axis in YZ sagittal plane
  const baseAngle = Math.atan2(targetZ, -targetY);
  const upperAngle = -(baseAngle + upperOffset * kneeBendSign);

  return { upperAngle, lowerAngle, clampedDist: d };
}

export interface FootSlopeIKResult {
  pelvisDrop: number;
  leftHipExtra: number;
  leftKneeExtra: number;
  leftAnklePitch: number;
  rightHipExtra: number;
  rightKneeExtra: number;
  rightAnklePitch: number;
}

/**
 * Computes subtle stance & foot-placement IK offsets on stairs, hills, and mountain slopes
 * so characters plant their feet naturally instead of hovering or clipping through inclines.
 */
export function computeFootSlopeIK(slopeDeg: number, gaitPhase: number, isMoving: boolean): FootSlopeIKResult {
  const clampedSlope = Math.max(-42, Math.min(42, slopeDeg));
  const rad = (clampedSlope * Math.PI) / 180;
  const strideFactor = isMoving ? Math.sin(gaitPhase) : 0.35;
  const leftElevation = Math.max(0, Math.sin(rad) * 0.24 * (0.5 + 0.5 * strideFactor));
  const rightElevation = Math.max(0, Math.sin(rad) * 0.24 * (0.5 - 0.5 * strideFactor));
  const pelvisDrop = Math.min(0.14, Math.abs(Math.sin(rad)) * 0.16);

  const leftIK = solveTwoBoneIK(0.44, 0.43, -(0.86 - leftElevation), isMoving ? Math.sin(gaitPhase) * 0.18 : 0.04, 1);
  const rightIK = solveTwoBoneIK(0.44, 0.43, -(0.86 - rightElevation), isMoving ? -Math.sin(gaitPhase) * 0.18 : -0.04, 1);

  return {
    pelvisDrop,
    leftHipExtra: Math.max(-0.45, Math.min(0.45, leftIK.upperAngle * 0.45)),
    leftKneeExtra: Math.max(0, Math.min(0.85, (leftIK.lowerAngle - 0.08) * 0.55)),
    leftAnklePitch: -rad * 0.65,
    rightHipExtra: Math.max(-0.45, Math.min(0.45, rightIK.upperAngle * 0.45)),
    rightKneeExtra: Math.max(0, Math.min(0.85, (rightIK.lowerAngle - 0.08) * 0.55)),
    rightAnklePitch: -rad * 0.65,
  };
}

export interface RigPoseTargets {
  bodyPitch: number;
  bodyY: number;
  torsoTwistY: number;
  torsoPitchX: number;
  torsoLeanZ: number;
  headYaw: number;
  headPitch: number;
  leftHipX: number;
  rightHipX: number;
  leftKneeX: number;
  rightKneeX: number;
  leftAnkleX: number;
  rightAnkleX: number;
  leftShoulderX: number;
  leftShoulderY: number;
  leftShoulderZ: number;
  rightShoulderX: number;
  rightShoulderY: number;
  rightShoulderZ: number;
  leftElbowX: number;
  rightElbowX: number;
  fingerCurlL: number;
  fingerCurlR: number;
  expression: FacialExpression;
}

/**
 * Exponential frame-rate independent pose blending between current rig angles and target pose.
 */
export function blendRigScalar(current: number, target: number, blendSpeed: number, dt: number): number {
  const t = 1 - Math.exp(-Math.max(1, blendSpeed) * Math.min(0.05, Math.max(0.001, dt)));
  return current + (target - current) * t;
}

// ============================================================================
// 2. INDEPENDENT NPC DAILY ROUTINE & PERSONALITY AI SCHEDULER
// ============================================================================

export interface NpcScheduleProfile {
  id: string;
  personality: NpcPersonality;
  occupation: string;
  homePos: { x: number; z: number };
  workPos: { x: number; z: number };
  shopPos: { x: number; z: number };
  diningPos: { x: number; z: number };
  socialPos: { x: number; z: number };
  wakeHour: number; // e.g. 5.5..8.0
  workStartHour: number; // e.g. 8.5..10.0
  lunchHour: number; // e.g. 12.5..14.0
  workEndHour: number; // e.g. 17.0..19.0
  sleepHour: number; // e.g. 22.0..23.5
}

export interface NpcScheduleDecision {
  activity: NpcActivity;
  targetX: number;
  targetZ: number;
  speedMultiplier: number;
  expression: FacialExpression;
  wantsGesture: boolean;
  label: string;
}

/**
 * Evaluates an NPC's independent daily routine based on 24h time, weather, wanted/panic events,
 * and city political mood/festival policies.
 */
export function evaluateNpcSchedule(
  profile: NpcScheduleProfile,
  hour: number,
  options: {
    isRaining?: boolean;
    panicActive?: boolean;
    festivalActive?: boolean;
    citizenMood?: DynamicWorldState['citizenMood'];
    playerX?: number;
    playerZ?: number;
    npcX?: number;
    npcZ?: number;
  } = {}
): NpcScheduleDecision {
  const h = ((hour % 24) + 24) % 24;

  // Immediate threat / emergency reaction overrides daily routine
  if (options.panicActive) {
    const dx = (options.npcX ?? profile.workPos.x) - (options.playerX ?? 0);
    const dz = (options.npcZ ?? profile.workPos.z) - (options.playerZ ?? 0);
    const len = Math.max(0.1, Math.hypot(dx, dz));
    return {
      activity: 'fleeing',
      targetX: (options.npcX ?? profile.workPos.x) + (dx / len) * 18,
      targetZ: (options.npcZ ?? profile.workPos.z) + (dz / len) * 18,
      speedMultiplier: 1.95,
      expression: 'surprised',
      wantsGesture: true,
      label: 'Seeking safety',
    };
  }

  // Sleeping at home late night / early dawn
  if (h < profile.wakeHour || h >= profile.sleepHour) {
    return {
      activity: 'sleeping',
      targetX: profile.homePos.x,
      targetZ: profile.homePos.z,
      speedMultiplier: 0.85,
      expression: 'neutral',
      wantsGesture: false,
      label: 'Resting at home',
    };
  }

  // Morning wake-up & commute to work
  if (h < profile.workStartHour) {
    const isWaking = h < profile.wakeHour + 0.65;
    return {
      activity: isWaking ? 'waking' : 'commuting',
      targetX: isWaking ? profile.homePos.x + 2 : profile.workPos.x,
      targetZ: isWaking ? profile.homePos.z + 2 : profile.workPos.z,
      speedMultiplier: isWaking ? 0.6 : 1.15,
      expression: profile.personality === 'Cheerful' ? 'happy' : 'focused',
      wantsGesture: false,
      label: isWaking ? 'Starting the morning' : `Commuting to ${profile.occupation}`,
    };
  }

  // Midday lunch at restaurant
  if (h >= profile.lunchHour && h < profile.lunchHour + 1.25) {
    return {
      activity: 'dining',
      targetX: profile.diningPos.x,
      targetZ: profile.diningPos.z,
      speedMultiplier: 1.0,
      expression: 'happy',
      wantsGesture: true,
      label: 'Visiting restaurant for lunch',
    };
  }

  // Work shift (morning & afternoon)
  if (h < profile.workEndHour) {
    const rainHurry = options.isRaining ? 1.22 : 1.0;
    return {
      activity: 'working',
      targetX: profile.workPos.x,
      targetZ: profile.workPos.z,
      speedMultiplier: (profile.personality === 'Busy' ? 1.18 : 0.95) * rainHurry,
      expression: 'focused',
      wantsGesture: profile.personality === 'Friendly',
      label: `Working (${profile.occupation})`,
    };
  }

  // Evening shopping or political/civic reaction
  if (h < profile.workEndHour + 1.8) {
    if (options.festivalActive) {
      return {
        activity: 'cheering',
        targetX: profile.socialPos.x,
        targetZ: profile.socialPos.z,
        speedMultiplier: 1.05,
        expression: 'happy',
        wantsGesture: true,
        label: 'Celebrating City Festival',
      };
    }
    if (options.citizenMood === 'Restless' && profile.personality === 'Streetwise') {
      return {
        activity: 'protesting',
        targetX: profile.socialPos.x,
        targetZ: profile.socialPos.z,
        speedMultiplier: 0.9,
        expression: 'angry',
        wantsGesture: true,
        label: 'Protesting city policies',
      };
    }
    return {
      activity: 'shopping',
      targetX: profile.shopPos.x,
      targetZ: profile.shopPos.z,
      speedMultiplier: 0.95,
      expression: 'happy',
      wantsGesture: true,
      label: 'Visiting local shops & market',
    };
  }

  // Evening socializing at chowk / park / restaurant
  if (h < profile.sleepHour - 1.1) {
    return {
      activity: 'socializing',
      targetX: profile.socialPos.x,
      targetZ: profile.socialPos.z,
      speedMultiplier: 0.88,
      expression: profile.personality === 'Cheerful' || profile.personality === 'Friendly' ? 'happy' : 'talking',
      wantsGesture: true,
      label: 'Socializing with citizens',
    };
  }

  // Returning home before nightfall sleep
  return {
    activity: 'returning_home',
    targetX: profile.homePos.x,
    targetZ: profile.homePos.z,
    speedMultiplier: 1.05,
    expression: 'neutral',
    wantsGesture: false,
    label: 'Returning home',
  };
}

// ============================================================================
// 3. DYNAMIC WORLD SIMULATION: SEASONS, BUSINESS EMPIRE, POLITICS & CONSTRUCTION
// ============================================================================

export function getSeasonForDay(day: number): SeasonType {
  const idx = Math.floor(Math.max(0, day - 1) / 3) % 4;
  return (['summer', 'monsoon', 'autumn', 'winter'] as SeasonType[])[idx];
}

export function getSeasonAtmosphere(season: SeasonType): {
  label: string;
  foliageTint: string;
  sunWarmth: number;
  rainChance: number;
  fogDensityScale: number;
} {
  switch (season) {
    case 'monsoon':
      return { label: 'Monsoon', foliageTint: '#2f855a', sunWarmth: 0.86, rainChance: 0.65, fogDensityScale: 1.25 };
    case 'autumn':
      return { label: 'Autumn', foliageTint: '#b47a32', sunWarmth: 1.08, rainChance: 0.14, fogDensityScale: 1.0 };
    case 'winter':
      return { label: 'Winter', foliageTint: '#4b7a5e', sunWarmth: 0.92, rainChance: 0.08, fogDensityScale: 1.35 };
    default:
      return { label: 'Summer', foliageTint: '#4e8a42', sunWarmth: 1.14, rainChance: 0.12, fogDensityScale: 0.92 };
  }
}

export const INITIAL_BUSINESS_ENTERPRISES: BusinessEnterpriseState[] = [
  {
    id: 'ent_spice_shop',
    name: 'Rajwada Spice & Silk Emporium',
    type: 'shop',
    district: 'Rajwada Chowk',
    x: -36,
    z: 8,
    purchaseCost: 6500,
    owned: false,
    level: 1,
    employees: 2,
    maxEmployees: 12,
    baseRevenuePerHour: 480,
    wagePerEmployee: 35,
    upkeepPerHour: 60,
    marketShare: 24,
    rivalName: 'Malwa Retail Group',
    rivalStrength: 42,
  },
  {
    id: 'ent_tandoor_bistro',
    name: 'Narmada Royal Tandoor & Cafe',
    type: 'restaurant',
    district: 'Sarafa Bazaar',
    x: 42,
    z: 18,
    purchaseCost: 11500,
    owned: false,
    level: 1,
    employees: 3,
    maxEmployees: 16,
    baseRevenuePerHour: 860,
    wagePerEmployee: 45,
    upkeepPerHour: 110,
    marketShare: 28,
    rivalName: 'Deccan Fine Dining',
    rivalStrength: 50,
  },
  {
    id: 'ent_grand_hotel',
    name: 'Indrapur Heritage Grand Hotel',
    type: 'hotel',
    district: 'Downtown Financial Core',
    x: 68,
    z: -118,
    purchaseCost: 26000,
    owned: false,
    level: 1,
    employees: 5,
    maxEmployees: 24,
    baseRevenuePerHour: 1850,
    wagePerEmployee: 65,
    upkeepPerHour: 240,
    marketShare: 22,
    rivalName: 'Surya Hospitality Corp',
    rivalStrength: 62,
  },
  {
    id: 'ent_auto_factory',
    name: 'Vikram Heavy Auto & Steel Plant',
    type: 'factory',
    district: 'Heavy Industrial Zone',
    x: -146,
    z: -68,
    purchaseCost: 34000,
    owned: false,
    level: 1,
    employees: 6,
    maxEmployees: 30,
    baseRevenuePerHour: 2550,
    wagePerEmployee: 70,
    upkeepPerHour: 340,
    marketShare: 20,
    rivalName: 'Loha Heavy Industries',
    rivalStrength: 70,
  },
  {
    id: 'ent_fintech_office',
    name: 'Mahasagar Corporate Tech Tower',
    type: 'office',
    district: 'Downtown Financial Core',
    x: -64,
    z: -126,
    purchaseCost: 42000,
    owned: false,
    level: 1,
    employees: 6,
    maxEmployees: 28,
    baseRevenuePerHour: 3200,
    wagePerEmployee: 85,
    upkeepPerHour: 410,
    marketShare: 18,
    rivalName: 'Apex Bharat FinTech',
    rivalStrength: 76,
  },
  {
    id: 'ent_maritime_shipping',
    name: 'Five-Oceans Maritime Logistics',
    type: 'shipping',
    district: 'Vikram East Shipping Port',
    x: 542,
    z: 42,
    purchaseCost: 48000,
    owned: false,
    level: 1,
    employees: 6,
    maxEmployees: 26,
    baseRevenuePerHour: 3750,
    wagePerEmployee: 90,
    upkeepPerHour: 460,
    marketShare: 25,
    rivalName: 'Kaveri Cargo Syndicate',
    rivalStrength: 74,
  },
  {
    id: 'ent_resort_island_hotel',
    name: 'Surya Bay Oceanfront Resort',
    type: 'hotel',
    district: 'Surya Bay Resort Island',
    x: 210,
    z: 1080,
    purchaseCost: 54000,
    owned: false,
    level: 1,
    employees: 6,
    maxEmployees: 30,
    baseRevenuePerHour: 4300,
    wagePerEmployee: 95,
    upkeepPerHour: 520,
    marketShare: 30,
    rivalName: 'Coral Horizon Resorts',
    rivalStrength: 68,
  },
  {
    id: 'ent_grand_island_exchange',
    name: 'Mahasagar World Trade Hub',
    type: 'office',
    district: 'Mahasagar Grand Island',
    x: 1020,
    z: 980,
    purchaseCost: 72000,
    owned: false,
    level: 1,
    employees: 8,
    maxEmployees: 40,
    baseRevenuePerHour: 5900,
    wagePerEmployee: 110,
    upkeepPerHour: 680,
    marketShare: 16,
    rivalName: 'Oceanic Capital Holdings',
    rivalStrength: 84,
  },
];

export const INITIAL_CONSTRUCTION_PROJECTS: CityConstructionProject[] = [
  {
    id: 'proj_metro_skybridge',
    name: 'Indrapur Sky-Metro Concourse',
    district: 'Rajwada Chowk',
    category: 'transit',
    x: 34,
    z: -48,
    cost: 12000,
    progress: 35,
    status: 'building',
    reputationBoost: 12,
    economyBoost: 0.14,
    description: 'Elevated transit promenade linking Rajwada Chowk with Downtown Financial Core.',
  },
  {
    id: 'proj_solar_grid',
    name: 'Narmada Smart Solar Array',
    district: 'Narmada Ghat',
    category: 'solar',
    x: 84,
    z: 48,
    cost: 16000,
    progress: 0,
    status: 'planned',
    reputationBoost: 14,
    economyBoost: 0.12,
    description: 'Clean riverside solar towers lowering energy costs across the entire state.',
  },
  {
    id: 'proj_botanical_park',
    name: 'Vindhya Botanical Eco-Park',
    district: 'Vindhya Foothills',
    category: 'park',
    x: -44,
    z: -98,
    cost: 10500,
    progress: 0,
    status: 'planned',
    reputationBoost: 16,
    economyBoost: 0.08,
    description: 'Sculpted public garden pavilion boosting citizen mood and urban ecology.',
  },
  {
    id: 'proj_cyber_spire',
    name: 'Indrapur Innovation Spire',
    district: 'Downtown Financial Core',
    category: 'skyline',
    x: 18,
    z: -124,
    cost: 28000,
    progress: 0,
    status: 'planned',
    reputationBoost: 15,
    economyBoost: 0.22,
    description: 'Landmark 48-meter glass business spire attracting global enterprises.',
  },
  {
    id: 'proj_affordable_housing',
    name: 'Sanchi Heritage Smart Homes',
    district: 'Sanchi Ridge',
    category: 'housing',
    x: -74,
    z: 68,
    cost: 14500,
    progress: 0,
    status: 'planned',
    reputationBoost: 18,
    economyBoost: 0.1,
    description: 'Modern residential terraces expanding city population capacity and citizen happiness.',
  },
];

export function createInitialDynamicWorldState(): DynamicWorldState {
  return {
    season: 'summer',
    cityDevelopmentIndex: 42,
    cityPopulation: 148500,
    citizenMood: 'Optimistic',
    economicGrowthRate: 1.08,
    publicBudget: 85000,
    budgetAllocation: {
      infrastructure: 30,
      policing: 25,
      welfare: 25,
      greenEnergy: 20,
    },
    speechesGiven: 0,
    districtsCampaigned: [],
    businesses: INITIAL_BUSINESS_ENTERPRISES.map((b) => ({ ...b })),
    constructionProjects: INITIAL_CONSTRUCTION_PROJECTS.map((p) => ({ ...p })),
    activePolicies: ['Small Business Credit'],
  };
}

export interface BusinessFinancialSummary {
  ownedCount: number;
  totalEmployees: number;
  grossRevenuePerHour: number;
  totalExpensesPerHour: number;
  netProfitPerHour: number;
  avgMarketShare: number;
}

/**
 * Pure P&L calculation for the player's Business Empire taking into account employee productivity,
 * level expansion multipliers, economic growth, tax discounts, and rival market competition.
 */
export function computeBusinessEmpireSummary(
  businesses: BusinessEnterpriseState[],
  economicGrowthRate: number,
  taxDiscountActive: boolean
): BusinessFinancialSummary {
  const owned = businesses.filter((b) => b.owned);
  if (owned.length === 0) {
    return {
      ownedCount: 0,
      totalEmployees: 0,
      grossRevenuePerHour: 0,
      totalExpensesPerHour: 0,
      netProfitPerHour: 0,
      avgMarketShare: 0,
    };
  }

  let gross = 0;
  let expenses = 0;
  let employees = 0;
  let shareSum = 0;

  for (const b of owned) {
    employees += b.employees;
    shareSum += b.marketShare;
    const levelMult = 1 + (b.level - 1) * 0.42;
    const staffMult = 0.65 + (b.employees / Math.max(1, b.maxEmployees)) * 1.15;
    const shareMult = 0.65 + (b.marketShare / 100) * 0.9;
    const rev = b.baseRevenuePerHour * levelMult * staffMult * shareMult * economicGrowthRate;
    const taxRate = taxDiscountActive ? 0.06 : 0.14;
    const exp = b.upkeepPerHour * (1 + (b.level - 1) * 0.25) + b.employees * b.wagePerEmployee + rev * taxRate;
    gross += rev;
    expenses += exp;
  }

  return {
    ownedCount: owned.length,
    totalEmployees: employees,
    grossRevenuePerHour: Math.round(gross),
    totalExpensesPerHour: Math.round(expenses),
    netProfitPerHour: Math.round(gross - expenses),
    avgMarketShare: Math.round(shareSum / owned.length),
  };
}

/**
 * Advances dynamic living world state each in-game hour:
 * updates season, advances funded construction projects, updates rival competition & market share,
 * computes citizen mood from political policies/reputation, and grows city population.
 */
export function stepDynamicWorldHour(
  world: DynamicWorldState,
  politics: PoliticalState,
  day: number
): { nextWorld: DynamicWorldState; hourlyBusinessNet: number; completedProjectName?: string } {
  const season = getSeasonForDay(day);
  let completedProjectName: string | undefined;

  const nextProjects = world.constructionProjects.map((p) => {
    if (p.status !== 'building') return p;
    const infraFactor = 0.8 + (world.budgetAllocation.infrastructure / 100) * 0.9;
    const nextProg = Math.min(100, p.progress + Math.round(14 * infraFactor));
    if (nextProg >= 100) {
      completedProjectName = p.name;
      return { ...p, progress: 100, status: 'completed' as const };
    }
    return { ...p, progress: nextProg };
  });

  const completedCount = nextProjects.filter((p) => p.status === 'completed').length;
  const buildingCount = nextProjects.filter((p) => p.status === 'building').length;

  // Rival competition shifts market share dynamically based on player business level & staffing
  const nextBusinesses = world.businesses.map((b) => {
    if (!b.owned) return b;
    const playerPower = b.level * 18 + (b.employees / Math.max(1, b.maxEmployees)) * 32 + (politics.taxDiscountActive ? 8 : 0);
    const delta = playerPower >= b.rivalStrength ? 2 : -1;
    const marketShare = Math.max(12, Math.min(92, b.marketShare + delta));
    return { ...b, marketShare };
  });

  const econBoostFromProjects = nextProjects
    .filter((p) => p.status === 'completed')
    .reduce((acc, p) => acc + p.economyBoost, 0);
  const economicGrowthRate = Number(
    Math.min(2.0, 1.04 + econBoostFromProjects + (politics.festivalActive ? 0.08 : 0) + world.budgetAllocation.greenEnergy * 0.002).toFixed(2)
  );

  const summary = computeBusinessEmpireSummary(nextBusinesses, economicGrowthRate, politics.taxDiscountActive);

  // Citizen mood reacts directly to political approval, welfare budget, and policies
  const moodScore =
    politics.publicReputation * 0.65 +
    world.budgetAllocation.welfare * 0.4 +
    world.budgetAllocation.greenEnergy * 0.25 +
    (politics.festivalActive ? 12 : 0) +
    completedCount * 5;
  const citizenMood: DynamicWorldState['citizenMood'] =
    moodScore >= 78 ? 'Thriving' : moodScore >= 56 ? 'Optimistic' : moodScore >= 36 ? 'Neutral' : 'Restless';

  const cityDevelopmentIndex = Math.min(
    100,
    Math.round(35 + completedCount * 11 + buildingCount * 3 + summary.ownedCount * 4 + world.budgetAllocation.infrastructure * 0.15)
  );

  const popDelta = citizenMood === 'Thriving' ? 420 : citizenMood === 'Optimistic' ? 180 : citizenMood === 'Neutral' ? 40 : -110;
  const cityPopulation = Math.max(120000, world.cityPopulation + popDelta + completedCount * 90);
  const publicBudget = Math.max(
    0,
    world.publicBudget + Math.round((cityPopulation * 0.012) * economicGrowthRate - (politics.festivalActive ? 400 : 0))
  );

  return {
    nextWorld: {
      ...world,
      season,
      cityDevelopmentIndex,
      cityPopulation,
      citizenMood,
      economicGrowthRate,
      publicBudget,
      businesses: nextBusinesses,
      constructionProjects: nextProjects,
    },
    hourlyBusinessNet: summary.netProfitPerHour,
    completedProjectName,
  };
}

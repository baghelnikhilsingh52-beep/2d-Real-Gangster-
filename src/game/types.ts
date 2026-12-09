export type GameScreenState = 'title' | 'playing' | 'paused' | 'gameover';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type PedestrianDensity = 'low' | 'medium' | 'high';

export type WeatherType = 'clear' | 'rain' | 'fog' | 'thunderstorm';

export type CameraMode = 'third_person' | 'first_person' | 'vehicle';

export type VehicleCategory = 'ground' | 'air' | 'rocket' | 'boat';

export type VehicleType =
  | 'autorickshaw'
  | 'scooter'
  | 'motorcycle'
  | 'bicycle'
  | 'car'
  | 'sports_car'
  | 'luxury_car'
  | 'suv'
  | 'supercar'
  | 'truck'
  | 'dump_truck'
  | 'bus'
  | 'tractor'
  | 'helicopter'
  | 'private_plane'
  | 'airliner'
  | 'rocket_car'
  | 'motorboat'
  | 'fishing_boat'
  | 'speedboat'
  | 'ferry'
  | 'cargo_ship'
  | 'yacht'
  | 'coast_guard'
  | 'cruise_ship'
  | 'police'
  | 'police_moto'
  | 'police_heli'
  | 'ambulance';

export type SmartphoneAppId =
  | 'home'
  | 'maps'
  | 'space'
  | 'jobs'
  | 'missions'
  | 'intel'
  | 'cities'
  | 'weapons'
  | 'medical'
  | 'territory'
  | 'politics'
  | 'organization'
  | 'vehicles'
  | 'properties'
  | 'wardrobe'
  | 'banking'
  | 'music'
  | 'contacts'
  | 'messages'
  | 'camera'
  | 'gallery';

export type InteriorBuildingType =
  | 'house'
  | 'shop'
  | 'hotel'
  | 'office'
  | 'apartment'
  | 'hospital'
  | 'police'
  | 'government'
  | 'mall'
  | 'restaurant'
  | 'school'
  | 'space_station'
  | 'ship_interior'
  | 'secret_lab'
  | 'alien_chamber'
  | 'moon_archive';

export type ArchitecturalStyle = 'wooden' | 'glass' | 'stone' | 'modern';

export type PropertyCategory =
  | 'village_house'
  | 'wooden_cottage'
  | 'traditional_house'
  | 'modern_apartment'
  | 'luxury_villa'
  | 'glass_penthouse'
  | 'mountain_cabin'
  | 'beach_house'
  | 'commercial_property'
  | 'large_mansion';

export type HomeLayoutPreset = 'classic' | 'minimalist' | 'royal' | 'cyber';

export interface PropertyCustomization {
  wallColor: string;
  layout: HomeLayoutPreset;
  leasedOut: boolean;
  storedItems: string[];
}

export type SecretLocationKind =
  | 'underground_gov_complex'
  | 'military_research'
  | 'classified_tech_lab'
  | 'underground_tunnel'
  | 'restricted_mountain'
  | 'hidden_island_station'
  | 'underground_command'
  | 'abandoned_gov_lab'
  | 'restricted_space_lab'
  | 'alien_underground_lab'
  | 'crashed_spacecraft'
  | 'alien_bio_facility'
  | 'alien_tech_museum'
  | 'alien_mountain_center'
  | 'alien_gov_investigation'
  | 'fictional_moon_complex';

export interface SecretLocationDef {
  id: string;
  name: string;
  kind: SecretLocationKind;
  category: 'government' | 'alien' | 'moon_fiction';
  x: number;
  z: number;
  radius: number;
  requiredClearance: 0 | 1 | 2 | 3 | 4;
  awardsClearance?: 1 | 2 | 3 | 4;
  interiorType: 'secret_lab' | 'alien_chamber' | 'moon_archive';
  documentId?: string;
  securityLevel: 'Low' | 'Medium' | 'High' | 'Maximum';
  hasSurveillance: boolean;
  hasSecretElevator: boolean;
  description: string;
  fictionalNotice?: string;
}

export interface ClassifiedDocumentDef {
  id: string;
  code: string;
  title: string;
  category: 'government' | 'alien' | 'moon_fiction';
  locationId: string;
  summary: string;
  body: string;
}

export interface CityGovernmentDef {
  id: string;
  name: string;
  regionLabel: string;
  x: number;
  z: number;
  radius: number;
  architectureStyle: ArchitecturalStyle;
  inspirationTag: string;
  mayorName: string;
  policeCommissioner: string;
  policeForceName: string;
  economyTier: 'Emerging' | 'Industrial' | 'Resort' | 'Metropolitan' | 'Global Hub';
  propertyMarketMultiplier: number;
  hasAirport: boolean;
  hasRailway: boolean;
  hasHarbour: boolean;
  hospitalName: string;
  fireStationName: string;
  color: string;
  description: string;
}

export interface MegaDistrictDef {
  id: string;
  name: string;
  cityId: string;
  x: number;
  z: number;
  radius: number;
  architectureStyle: ArchitecturalStyle;
  inspirationTag: string;
  density: 'low' | 'medium' | 'high';
  maxFloors: number;
  accentColor: string;
  wallPalette: string[];
  description: string;
}

export interface CutsceneSlide {
  speaker: string;
  role: string;
  text: string;
  locationLabel: string;
  accentColor: string;
  fictionalTag?: string;
}

export interface MegaWorldProgressState {
  clearanceLevel: 0 | 1 | 2 | 3 | 4;
  discoveredSecrets: string[];
  discoveredDistricts: string[];
  collectedDocuments: string[];
  leasedProperties: string[];
  propertyCustomizations: Record<string, PropertyCustomization>;
  cityReputations: Record<string, number>;
  homeStorage: string[];
  activeTvChannel: number;
}

export type OceanRegionId =
  | 'mainland'
  | 'northern_ocean'
  | 'southern_ocean'
  | 'eastern_ocean'
  | 'western_ocean'
  | 'central_ocean';

export interface IslandDef {
  id: string;
  name: string;
  regionId: Exclude<OceanRegionId, 'mainland'>;
  regionName: string;
  x: number;
  z: number;
  radius: number;
  maxElevation: number;
  hasMountainPeak?: boolean;
  peakHeight?: number;
  theme: 'coastal_city' | 'fishing_village' | 'resort' | 'shipyard' | 'mountain_forest' | 'metropolis' | 'secret_research';
  architectureStyle?: ArchitecturalStyle;
  inspirationTag?: string;
  hasAirport?: boolean;
  hasBridge?: boolean;
  hasHospital?: boolean;
  hasPoliceStation?: boolean;
  hasFireStation?: boolean;
  hasGovernment?: boolean;
  portOffsetX: number;
  portOffsetZ: number;
  color: string;
  description: string;
}

export interface PortDef {
  id: string;
  name: string;
  regionId: OceanRegionId;
  x: number;
  z: number;
  dockYaw: number;
  islandId?: string;
}

export interface ShippingRouteDef {
  id: string;
  fromPortId: string;
  toPortId: string;
  label: string;
}

export type SpaceLocationId = 'earth_spaceport' | 'earth_orbit' | 'moon_surface' | 'indra_station';

export type SpacePhase =
  | 'grounded'
  | 'countdown'
  | 'launching'
  | 'space_flight'
  | 'moon_walk'
  | 'station_interior'
  | 'reentry';

export interface SpaceMissionDef {
  id: string;
  title: string;
  location: SpaceLocationId;
  reward: number;
  description: string;
  objectiveLabel: string;
}

export interface TreeCollider {
  id: string;
  x: number;
  z: number;
  radius: number;
  height: number;
  chunkKey: string;
}

export enum CollisionLayer {
  PLAYER = 1 << 0,
  VEHICLE = 1 << 1,
  NPC = 1 << 2,
  BUILDING = 1 << 3,
  TREE = 1 << 4,
  ROCK = 1 << 5,
  FURNITURE = 1 << 6,
  INTERIOR_WALL = 1 << 7,
  TERRAIN = 1 << 8,
  WATER = 1 << 9,
}

export interface RockCollider {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
  chunkKey: string;
}

export type GenderOption = 'male' | 'female';

export type AgeGroup = 'youth' | 'adult' | 'elder';

export type NpcPersonality = 'Friendly' | 'Streetwise' | 'Cheerful' | 'Busy';

export type OutfitCategory = 'traditional' | 'modern' | 'casual';

export type WeaponId =
  | 'fists'
  | 'boxing_gloves'
  | 'baseball_bat'
  | 'pistol'
  | 'shotgun'
  | 'assault_rifle'
  | 'sniper_rifle'
  | 'machine_gun'
  | 'rocket_launcher'
  | 'grenade'
  | 'smoke_grenade'
  | 'plasma_blaster'
  | 'narmada_bomb';

export type WeaponCategory = 'melee' | 'handgun' | 'rifle' | 'heavy' | 'throwable' | 'futuristic' | 'superweapon';

export type WeaponRarity = 'Common' | 'Rare' | 'Epic' | 'Legendary' | 'Mythic';

export interface WeaponDefinition {
  id: WeaponId;
  name: string;
  category: WeaponCategory;
  rarity: WeaponRarity;
  price: number;
  ammoPrice: number;
  damage: number;
  fireRateSec: number;
  range: number;
  clipSize: number;
  reloadSec: number;
  explosiveRadius?: number;
  isSmoke?: boolean;
  isSuperweapon?: boolean;
  unlockMissionId?: string;
  accentColor: string;
  description: string;
}

export interface OwnedWeaponState {
  id: WeaponId;
  ammoInClip: number;
  reserveAmmo: number;
  upgradeLevel: number; // 1..3
}

export type OrgMemberRole = 'Enforcer' | 'Driver' | 'Business Manager' | 'Scout' | 'Bodyguard';

export interface OrgMemberState {
  id: string;
  name: string;
  role: OrgMemberRole;
  loyalty: number; // 0..100
  onMission: boolean;
  assignedDistrictId?: string;
}

export interface DistrictTerritoryState {
  id: string;
  name: string;
  owner: 'player' | 'rival' | 'neutral';
  rivalName: string;
  influence: number; // 0..100
  securityLevel: number; // 0..3
  hasHq: boolean;
  hourlyIncome: number;
  policePresence: 'Low' | 'Medium' | 'High';
  centerX: number;
  centerZ: number;
}

export interface PoliticalState {
  mayorName: string;
  playerIsMayor: boolean;
  rulingParty: string;
  playerParty: string;
  publicReputation: number; // 0..100
  politicalInfluence: number; // 0..100
  policeCommissionerOpinion: number; // 0..100
  councilSeats: number; // 0..12
  taxDiscountActive: boolean;
  patrolSurgeActive: boolean;
  festivalActive: boolean;
  electionsWon: number;
}

export interface DestructionStats {
  activeBlackoutSec: number;
  buildingsCollapsed: number;
  vehiclesWrecked: number;
  cityDamagePercent: number;
  narmadaDetonations: number;
  needsRebuild: boolean;
}

export interface CharacterAppearance {
  gender: GenderOption;
  skinTone: string;
  hairStyle: 'short' | 'wavy' | 'bun' | 'turban' | 'braid';
  hairColor: string;
  outfitId: string;
  primaryColor: string;
  secondaryColor: string;
  shoeColor: string;
  accessory: 'none' | 'watch' | 'sunglasses' | 'gold_chain';
}

export interface SavedOutfit {
  id: string;
  name: string;
  appearance: CharacterAppearance;
}

export interface OutfitCatalogItem {
  id: string;
  name: string;
  category: OutfitCategory;
  price: number;
  primaryColor: string;
  secondaryColor: string;
  description: string;
}

export type PlayableVehicleType = Exclude<VehicleType, 'police' | 'police_moto' | 'police_heli' | 'ambulance'>;

export interface VehicleCatalogItem {
  type: PlayableVehicleType;
  category: VehicleCategory;
  name: string;
  hindiTag: string;
  price: number;
  maxSpeed: number;
  acceleration: number;
  handling: number;
  mass: number;
  buoyancy: number;
  defaultColor: string;
  description: string;
}

export interface OwnedVehicle {
  id: string;
  type: PlayableVehicleType;
  name: string;
  color: string;
  storedInGarage: boolean;
}

export interface PropertyCatalogItem {
  id: string;
  name: string;
  district: string;
  cityId?: string;
  category: PropertyCategory;
  architectureStyle: ArchitecturalStyle;
  mode: 'rent' | 'buy';
  price: number;
  monthlyRentIncome: number;
  upkeepPerHour: number;
  rooms: string[];
  x: number;
  z: number;
  description: string;
  accentColor: string;
}

export interface FurnitureCatalogItem {
  id: string;
  name: string;
  price: number;
  color: string;
  slot: 'sofa' | 'tv' | 'table' | 'rug' | 'plant' | 'bed';
}

export type JobCategory =
  | 'delivery'
  | 'taxi'
  | 'truck'
  | 'farming'
  | 'construction'
  | 'shop'
  | 'business';

export interface JobDefinition {
  id: string;
  category: JobCategory;
  title: string;
  employer: string;
  basePay: number;
  pickupLandmarkId: string;
  dropoffLandmarkId: string;
  requiresVehicle?: PlayableVehicleType;
  isBusiness?: boolean;
  businessCost?: number;
  passiveIncome?: number;
  description: string;
}

export interface ActiveJobState {
  jobId: string;
  title: string;
  category: JobCategory;
  stage: 'pickup' | 'dropoff';
  targetX: number;
  targetZ: number;
  targetLabel: string;
  reward: number;
  startedAtHour: number;
}

export type MissionCategory =
  | 'main_story'
  | 'police_investigation'
  | 'business_empire'
  | 'politics_elections'
  | 'racing_driving'
  | 'mountain_exploration'
  | 'ocean_island'
  | 'rescue_emergency'
  | 'social_development'
  | 'space_exploration'
  | 'alien_mystery'
  | 'moon_conspiracy_fiction'
  | 'secret_ops';

export type MissionDifficulty = 'Easy' | 'Medium' | 'Hard' | 'Expert' | 'Master';

export type MissionObjectiveType =
  | 'reach'
  | 'investigate'
  | 'pursuit'
  | 'arrest'
  | 'rescue'
  | 'speech'
  | 'climb'
  | 'sail'
  | 'race'
  | 'space'
  | 'business'
  | 'develop';

export type MissionKind =
  | 'escape_chase'
  | 'retrieve_vehicle'
  | 'timed_sprint'
  | 'friend_escape'
  | 'courier_drop'
  | 'rival_challenge'
  | 'boxing_tournament'
  | 'territory_takeover'
  | 'political_mission'
  | 'partner_recruitment'
  | 'narmada_unlock'
  | 'city_rebuild'
  | 'police_investigation'
  | 'business_venture'
  | 'mountain_expedition'
  | 'ocean_voyage'
  | 'emergency_rescue'
  | 'social_project'
  | 'space_mission'
  | 'alien_investigation'
  | 'moon_fiction_mystery'
  | 'secret_infiltration';

export interface MissionCheckpoint {
  x: number;
  z: number;
  label: string;
  objectiveType?: MissionObjectiveType;
  actionHint?: string;
}

export interface MissionDefinition {
  id: string;
  number?: number;
  category?: MissionCategory;
  chapter?: number;
  chapterTitle?: string;
  difficulty?: MissionDifficulty;
  kind: MissionKind;
  title: string;
  giver: string;
  locationName?: string;
  reward: number;
  reputationReward?: number;
  timeLimitSec?: number;
  wantedStars?: number;
  unlockAfterId?: string;
  minCompletedTotal?: number;
  requiredClearance?: 0 | 1 | 2 | 3 | 4;
  awardsClearance?: 1 | 2 | 3 | 4;
  unlocksDocumentId?: string;
  introCutscene?: CutsceneSlide[];
  outroCutscene?: CutsceneSlide[];
  checkpoints: MissionCheckpoint[];
  spawnVehicleType?: PlayableVehicleType;
  companionId?: string;
  targetDistrictId?: string;
  unlocksNarmada?: boolean;
  rebuildsCity?: boolean;
  description: string;
}

export interface ActiveMissionState {
  missionId: string;
  category?: MissionCategory;
  difficulty?: MissionDifficulty;
  kind: MissionKind;
  title: string;
  description?: string;
  giver?: string;
  reward: number;
  reputationReward?: number;
  checkpointIdx: number;
  totalCheckpoints: number;
  objectives?: string[];
  targetX: number;
  targetZ: number;
  targetLabel: string;
  timeRemainingSec: number | null;
  requireEvadePolice: boolean;
  companionBonus: boolean;
  targetDistrictId?: string;
  unlocksNarmada?: boolean;
  rebuildsCity?: boolean;
}

export interface CompletedMissionRecord {
  missionId: string;
  title: string;
  category: MissionCategory;
  reward: number;
  completedDay: number;
  completedTimeStr: string;
}

export type SeasonType = 'summer' | 'monsoon' | 'autumn' | 'winter';

export type FacialExpression = 'neutral' | 'happy' | 'angry' | 'surprised' | 'focused' | 'talking';

export type BodyBuild = 'slim' | 'average' | 'athletic' | 'broad';

export type NpcActivity =
  | 'sleeping'
  | 'waking'
  | 'commuting'
  | 'working'
  | 'shopping'
  | 'dining'
  | 'socializing'
  | 'returning_home'
  | 'cheering'
  | 'protesting'
  | 'fleeing';

export interface BusinessEnterpriseState {
  id: string;
  name: string;
  type: 'shop' | 'restaurant' | 'hotel' | 'factory' | 'office' | 'shipping';
  district: string;
  x: number;
  z: number;
  purchaseCost: number;
  owned: boolean;
  level: number; // 1..5
  employees: number;
  maxEmployees: number;
  baseRevenuePerHour: number;
  wagePerEmployee: number;
  upkeepPerHour: number;
  marketShare: number; // 0..100
  rivalName: string;
  rivalStrength: number; // 20..90
}

export interface CityConstructionProject {
  id: string;
  name: string;
  district: string;
  category: 'housing' | 'transit' | 'park' | 'skyline' | 'solar';
  x: number;
  z: number;
  cost: number;
  progress: number; // 0..100
  status: 'planned' | 'building' | 'completed';
  reputationBoost: number;
  economyBoost: number;
  description: string;
}

export interface DynamicWorldState {
  season: SeasonType;
  cityDevelopmentIndex: number; // 0..100
  cityPopulation: number;
  citizenMood: 'Thriving' | 'Optimistic' | 'Neutral' | 'Restless';
  economicGrowthRate: number; // e.g. 1.0..1.85
  publicBudget: number;
  budgetAllocation: {
    infrastructure: number; // 0..100
    policing: number;
    welfare: number;
    greenEnergy: number;
  };
  speechesGiven: number;
  districtsCampaigned: string[];
  businesses: BusinessEnterpriseState[];
  constructionProjects: CityConstructionProject[];
  activePolicies: string[];
}

export interface LandmarkDef {
  id: string;
  name: string;
  district: string;
  type:
    | 'monument'
    | 'market'
    | 'mall'
    | 'railway'
    | 'restaurant'
    | 'hospital'
    | 'school'
    | 'park'
    | 'petrol'
    | 'village'
    | 'farm'
    | 'residential'
    | 'police'
    | 'ghat'
    | 'skyscraper'
    | 'airport'
    | 'port'
    | 'industrial'
    | 'parking'
    | 'tunnel'
    | 'government'
    | 'spaceport'
    | 'military'
    | 'hotel'
    | 'office'
    | 'town'
    | 'secret';
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  color: string;
  accentColor: string;
  interactLabel?: string;
  enterable?: boolean;
  interiorType?: InteriorBuildingType;
}

export interface ColliderAABB {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height?: number;
}

export interface CompanionState {
  id: string;
  name: string;
  role: string;
  district: string;
  personality: NpcPersonality;
  affinity: number;
  relationship: 'Acquaintance' | 'Friend' | 'Close Friend' | 'Partner';
  following: boolean;
  waiting: boolean;
  appearance: CharacterAppearance;
  homeX: number;
  homeZ: number;
  greetings: string[];
}

export interface ActiveDialogueState {
  entityId: string;
  kind: 'npc' | 'companion';
  name: string;
  role: string;
  personality: NpcPersonality;
  ageGroup?: AgeGroup;
  affinity: number;
  isFriend: boolean;
  following: boolean;
  waiting: boolean;
  chatsRemembered: number;
  currentLine: string;
}

export interface BankTransaction {
  id: string;
  label: string;
  amount: number;
  type: 'credit' | 'debit';
  timeStr: string;
}

export interface SmsMessage {
  id: string;
  sender: string;
  text: string;
  timeStr: string;
  read: boolean;
}

export interface GalleryPhoto {
  id: string;
  dataUrl: string;
  caption: string;
  timeStr: string;
}

export interface RadioStation {
  id: string;
  name: string;
  genre: string;
  bpm: number;
  scale: number[];
  bassFreq: number;
}

export interface PersistentSaveData {
  version: number;
  cash: number;
  bankBalance: number;
  health: number;
  armor: number;
  helmetDurability: number;
  protectionLevel: number; // 1..3
  energy: number;
  hour: number;
  day: number;
  weather: WeatherType;
  graphics: GraphicsQuality;
  pedestrianDensity: PedestrianDensity;
  appearance: CharacterAppearance;
  ownedOutfits: string[];
  savedOutfits: SavedOutfit[];
  ownedVehicles: OwnedVehicle[];
  ownedProperties: string[];
  ownedFurniture: string[];
  ownedBusinesses: string[];
  completedJobs: number;
  completedMissions: number;
  completedMissionIds: string[];
  missionHistory: CompletedMissionRecord[];
  npcFriends: string[];
  companions: { id: string; affinity: number; relationship: CompanionState['relationship'] }[];
  transactions: BankTransaction[];
  messages: SmsMessage[];
  playerX: number;
  playerZ: number;
  // v3 Action & Empire systems
  equippedWeapon: WeaponId;
  weapons: OwnedWeaponState[];
  narmadaUnlocked: boolean;
  organizationName: string;
  orgMembers: OrgMemberState[];
  territories: DistrictTerritoryState[];
  politics: PoliticalState;
  destruction: DestructionStats;
  // v4 Space Exploration & Stamina persistence
  spacecraftUnlocked: boolean;
  completedSpaceMissions: string[];
  stamina: number;
  // v6 Dynamic Living World, Seasons, Business Empire & Mayoral Management
  worldSim: DynamicWorldState;
  // v7 Mega-World Expansion: Real Estate, Secrets, Clearance Cards, City Governments & Discovery
  megaWorld: MegaWorldProgressState;
}

export interface NearbyInteraction {
  kind:
    | 'vehicle'
    | 'landmark'
    | 'property'
    | 'npc'
    | 'companion'
    | 'job'
    | 'spacecraft'
    | 'elevator'
    | 'interior_door'
    | 'dock'
    | 'ship_interior'
    | 'secret_facility';
  id: string;
  label: string;
  sublabel?: string;
}

export interface MinimapBlip {
  x: number;
  z: number;
  kind:
    | 'player'
    | 'vehicle'
    | 'boat'
    | 'port'
    | 'island'
    | 'police'
    | 'police_heli'
    | 'ambulance'
    | 'spaceport'
    | 'landmark'
    | 'waypoint'
    | 'companion'
    | 'aircraft'
    | 'hostile'
    | 'secret';
  label?: string;
}

export interface HudSnapshot {
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;
  speedKmh: number;
  altitudeMeters: number;
  inVehicle: boolean;
  vehicleName: string;
  vehicleType: VehicleType | null;
  vehicleCategory: VehicleCategory | null;
  vehicleHealth: number;
  vehicleSubmerged: number;
  inWater: boolean;
  underwater: boolean;
  oxygen: number;
  cameraMode: CameraMode;
  hour: number;
  day: number;
  weather: WeatherType;
  district: string;
  wantedLevel: number; // 0..6
  policeState: 'none' | 'chasing' | 'searching';
  policeAlertText: string | null;
  isSitting: boolean;
  insidePropertyId: string | null;
  nearbyVehicle: NearbyInteraction | null;
  nearbyInteract: NearbyInteraction | null;
  waypoint: { x: number; z: number; label: string } | null;
  blips: MinimapBlip[];
  activePedCount: number;
  sunkVehicleId: string | null;
  // v3 Combat, Weapons & Destruction live state
  equippedWeapon: WeaponId;
  ammoInClip: number;
  reserveAmmo: number;
  isReloading: boolean;
  isBlocking: boolean;
  isDodging: boolean;
  damageFlash: number; // 0..1
  narmadaCountdown: number; // 0 = inactive, >0 = cinematic countdown
  blackoutActive: boolean;
  buildingsCollapsed: number;
  vehiclesWrecked: number;
  cityDamagePercent: number;
  // v4 Stamina, Fall Physics, Multi-Floor Interiors, Streaming, Ambulance & Space Exploration
  stamina: number;
  impairmentTimer: number;
  lastFallHeight: number;
  comboStep: number;
  insideBuildingName: string | null;
  insideBuildingType: InteriorBuildingType | null;
  currentFloor: number;
  onRooftop: boolean;
  nearElevator: boolean;
  nearInteriorDoor: boolean;
  spacePhase: SpacePhase;
  spaceLocation: SpaceLocationId;
  spaceFuel: number;
  spaceEnergy: number;
  spaceAltitudeKm: number;
  nearSpacecraft: boolean;
  inRestrictedZone: boolean;
  activeChunks: number;
  ambulanceActive: boolean;
  // v5 Mountain Climbing, Surrounding Ocean, 5 Ocean Regions & Island Cities
  isClimbing: boolean;
  terrainSlopeDeg: number;
  oceanRegionId: OceanRegionId;
  oceanRegionName: string;
  currentIslandName: string | null;
  nearPortId: string | null;
  nearPortName: string | null;
  waveHeight: number;
  canEnterShipInterior: boolean;
  activeIslandCount: number;
  // v6 Dynamic Living World, Seasonal & Character Expression telemetry
  season?: SeasonType;
  cityDevIndex?: number;
  citizenMood?: string;
  activeMissionDistMeters?: number;
  playerAnimState?: string;
  // v7 Mega-World Telemetry: Jurisdiction, Clearance, Nearby Secret Facility & Room Label
  currentCityName?: string;
  activePoliceForce?: string;
  nearbySecretId?: string | null;
  nearbySecretName?: string | null;
  currentHomeRoom?: string | null;
}

export type QaCategory =
  | 'collision'
  | 'rendering'
  | 'terrain'
  | 'physics'
  | 'interiors'
  | 'water'
  | 'npc_ai'
  | 'performance'
  | 'compatibility';

export type QaSeverity = 'critical' | 'warning' | 'info';

export interface QaCheckResult {
  id: string;
  code: string;
  title: string;
  category: QaCategory;
  severity: QaSeverity;
  passed: boolean;
  summary: string;
  rootCause?: string;
  recommendedFix?: string;
  metrics?: string;
}

export interface QaDiagnosticReport {
  timestamp: string;
  totalChecks: number;
  passedCount: number;
  failedCount: number;
  criticalBugCount: number;
  countsByCategory: Record<QaCategory, { passed: number; failed: number }>;
  rendererInfo: {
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
  };
  checks: QaCheckResult[];
}

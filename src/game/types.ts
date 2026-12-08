export type GameScreenState = 'title' | 'playing' | 'paused' | 'gameover';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type PedestrianDensity = 'low' | 'medium' | 'high';

export type WeatherType = 'clear' | 'rain' | 'fog' | 'thunderstorm';

export type CameraMode = 'third_person' | 'first_person' | 'vehicle';

export type VehicleCategory = 'ground' | 'air' | 'rocket';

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
  | 'police'
  | 'police_moto'
  | 'police_heli';

export type SmartphoneAppId =
  | 'home'
  | 'maps'
  | 'jobs'
  | 'missions'
  | 'vehicles'
  | 'properties'
  | 'wardrobe'
  | 'banking'
  | 'music'
  | 'contacts'
  | 'messages'
  | 'camera'
  | 'gallery';

export type GenderOption = 'male' | 'female';

export type AgeGroup = 'youth' | 'adult' | 'elder';

export type NpcPersonality = 'Friendly' | 'Streetwise' | 'Cheerful' | 'Busy';

export type OutfitCategory = 'traditional' | 'modern' | 'casual';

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

export type PlayableVehicleType = Exclude<VehicleType, 'police' | 'police_moto' | 'police_heli'>;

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
  buoyancy: number; // 0.1 (sinks fast) .. 1.0 (stays afloat longer)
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
  mode: 'rent' | 'buy';
  price: number;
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

export type MissionKind =
  | 'escape_chase'
  | 'retrieve_vehicle'
  | 'timed_sprint'
  | 'friend_escape'
  | 'courier_drop'
  | 'rival_challenge';

export interface MissionDefinition {
  id: string;
  kind: MissionKind;
  title: string;
  giver: string;
  reward: number;
  timeLimitSec?: number;
  wantedStars?: number;
  checkpoints: { x: number; z: number; label: string }[];
  spawnVehicleType?: PlayableVehicleType;
  companionId?: string;
  description: string;
}

export interface ActiveMissionState {
  missionId: string;
  kind: MissionKind;
  title: string;
  reward: number;
  checkpointIdx: number;
  totalCheckpoints: number;
  targetX: number;
  targetZ: number;
  targetLabel: string;
  timeRemainingSec: number | null;
  requireEvadePolice: boolean;
  companionBonus: boolean;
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
    | 'tunnel';
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  color: string;
  accentColor: string;
  interactLabel?: string;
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
  npcFriends: string[];
  companions: { id: string; affinity: number; relationship: CompanionState['relationship'] }[];
  transactions: BankTransaction[];
  messages: SmsMessage[];
  playerX: number;
  playerZ: number;
}

export interface NearbyInteraction {
  kind: 'vehicle' | 'landmark' | 'property' | 'npc' | 'companion' | 'job';
  id: string;
  label: string;
  sublabel?: string;
}

export interface MinimapBlip {
  x: number;
  z: number;
  kind: 'player' | 'vehicle' | 'police' | 'police_heli' | 'landmark' | 'waypoint' | 'companion' | 'aircraft';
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
  vehicleSubmerged: number; // 0..1
  inWater: boolean;
  underwater: boolean;
  oxygen: number; // 0..100
  cameraMode: CameraMode;
  hour: number;
  day: number;
  weather: WeatherType;
  district: string;
  wantedLevel: number;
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
}

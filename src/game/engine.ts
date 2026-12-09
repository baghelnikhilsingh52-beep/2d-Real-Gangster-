import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ActiveDialogueState,
  ActiveJobState,
  ActiveMissionState,
  AgeGroup,
  BodyBuild,
  CameraMode,
  CharacterAppearance,
  ColliderAABB,
  DestructionStats,
  DynamicWorldState,
  GameScreenState,
  GraphicsQuality,
  HomeLayoutPreset,
  HudSnapshot,
  InteriorBuildingType,
  MinimapBlip,
  NearbyInteraction,
  NpcPersonality,
  PedestrianDensity,
  PlayableVehicleType,
  QaDiagnosticReport,
  RockCollider,
  SpaceLocationId,
  SpacePhase,
  TreeCollider,
  VehicleCategory,
  VehicleType,
  WeaponId,
  WeatherType,
} from './types';
import {
  FURNITURE_CATALOG,
  GARUDA_BASE_BOUNDS,
  INITIAL_COMPANIONS,
  ISLAND_DEFS,
  LANDMARKS,
  MAINLAND_COAST_END,
  MAINLAND_COAST_START,
  OCEAN_WORLD_LIMIT,
  PORT_DEFS,
  PROPERTY_CATALOG,
  RIVER_BRIDGE_HALF_WIDTH,
  RIVER_BRIDGE_ZS,
  RIVER_MAX_X,
  RIVER_MIN_X,
  SATPURA_LAKE_CENTER,
  SPACE_MISSIONS,
  SPACEPORT_POS,
  VEHICLE_CATALOG,
  WATER_SURFACE_Y,
  WEAPON_CATALOG,
  WORLD_CHUNK_SIZE,
  WORLD_RADIUS,
} from './worldData';
import {
  computeAvoidanceVelocity,
  computeFallDamage,
  computeVehicleNpcImpact,
  computeVehicleSuspension,
  evaluateMountainSlope,
  evaluateWantedLevel,
  getActiveStreamChunks,
  getChunkKey,
  getDistrictAt,
  getIslandAt,
  getMultiFloorInteriorHeight,
  getNearestPort,
  getOceanRegionAt,
  getOceanWaveHeight,
  getSunAndSkyState,
  getWantedTierLabel,
  getWaterDepthAt,
  groundHeightAt,
  isInsideRestrictedZone,
  resolveCameraCollision,
  resolveCircleSeparation,
  resolveCollisionAABB,
  resolvePlayerAnimPriority,
  resolveRockCollisions,
  resolveTreeCollisions,
  resolveVehicleMountainCollision,
  resolveVehicleVehicleCollision,
  SpacecraftFlightState,
  stepAircraftPhysics,
  stepBoatPhysics,
  stepSpacecraftFlight,
  stepVehiclePhysics,
  stepVehicleWaterState,
  terrainBedHeightAt,
} from './worldLogic';
import { runAutomatedGameQa } from './gameQA';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  ArticulatedCharacter,
  attachWeaponToCharacter,
  CompositeVehicle,
  createCharacterModel,
  createLandmarkModel,
  createVehicleModel,
} from './models';
import { soundEngine } from './audio';
import {
  INTERIOR_ORIGIN_X,
  INTERIOR_ORIGIN_Z,
  MultiFloorInteriorSystem,
} from './interiorSystem';
import {
  MOON_CENTER,
  SPACE_ORIGIN,
  SPACECRAFT_PAD_POS,
  SpaceExplorationSystem,
  STATION_CENTER,
} from './spaceSystem';
import { MountainExplorationSystem } from './mountainSystem';
import { IslandEnterableBuilding, OceanArchipelagoSystem } from './oceanSystem';
import { applyBlendedCharacterRigPose } from './characterRig';
import {
  createInitialDynamicWorldState,
  evaluateNpcSchedule,
  getSeasonAtmosphere,
  NpcScheduleProfile,
  RigPoseTargets,
} from './worldSim';
import { MegaWorldChunkStreamer } from './megaArchitecture';
import {
  getCityGovernmentAt,
  getHomeRoomAtLocalPos,
  getMegaDistrictAt,
  getNearbySecretLocation,
  SECRET_LOCATIONS,
} from './megaWorld';

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onToast: (message: string) => void;
  onLandmarkInteract: (landmarkId: string) => void;
  onPropertyEnter: (propertyId: string) => void;
  onSecretInteract?: (secretId: string) => void;
  onDiscoveryUpdate?: (districtId: string | null, secretId: string | null) => void;
  onBuildingEnter?: (buildingId: string, buildingName: string, buildingType: InteriorBuildingType) => void;
  onOpenDialogue: (dialogue: ActiveDialogueState) => void;
  onJobCheckpointReached: () => void;
  onMissionCheckpointReached: () => void;
  onMissionFailed: (reason: string) => void;
  onArrested: (fine: number, stars: number) => void;
  onClockAdvance: (hour: number, day: number) => void;
  onPlayerDamaged: (incomingDmg: number, source: string, isBlocking: boolean, isDodging: boolean) => void;
  onWeaponAmmoChanged: (weaponId: WeaponId, ammoInClip: number, reserveAmmo: number) => void;
  onDestructionUpdate: (stats: DestructionStats) => void;
  onNarmadaDetonated: (stats: DestructionStats) => void;
  onEnemyDefeated: (rewardCash: number, label: string) => void;
  onSpaceMissionComplete?: (missionId: string, reward: number, title: string) => void;
  onSpacecraftPrompt?: () => void;
}

export interface MobileInputState {
  joyX: number; // -1..1
  joyY: number; // -1..1 (forward positive)
  sprint: boolean;
  steer: number; // -1..1
  accel: boolean;
  brake: boolean;
  handbrake: boolean;
  ascend: boolean; // aircraft up / swim surface
  descend: boolean; // aircraft down / swim dive
  boost: boolean; // rocket car boost
}

interface WorldVehicleEntity {
  id: string;
  type: VehicleType;
  category: VehicleCategory;
  name: string;
  color: string;
  mesh: CompositeVehicle;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  vy: number;
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;
  steerAngle: number;
  maxSpeed: number;
  acceleration: number;
  handling: number;
  mass: number;
  buoyancy: number;
  health: number;
  submerged: number;
  sunk: boolean;
  isPolice?: boolean;
  isAmbulance?: boolean;
  ambulanceTargetNpcId?: string | null;
  isTraffic?: boolean;
  patrolAngle?: number;
  patrolRadius?: number;
  trafficRoute?: [number, number][];
  trafficWpIdx?: number;
  homeX: number;
  homeZ: number;
}

interface NpcEntity {
  id: string;
  name: string;
  role: string;
  personality: NpcPersonality;
  ageGroup: AgeGroup;
  char: ArticulatedCharacter;
  x: number;
  y?: number;
  z: number;
  vx?: number;
  vy?: number;
  vz?: number;
  knockedOutTimer?: number;
  panicTimer?: number;
  yaw: number;
  speed: number;
  waypointIdx: number;
  route: [number, number][];
  walkPhase: number;
  greetLines: string[];
  affinity: number;
  isFriend: boolean;
  following: boolean;
  waiting: boolean;
  chatsRemembered: number;
  isSittingProp?: boolean;
  densityTier: 0 | 1 | 2; // 0=low(12), 1=med(22), 2=high(32)
  schedule: NpcScheduleProfile;
  currentActivity: string;
}

interface CompanionEntity {
  id: string;
  name: string;
  role: string;
  personality: NpcPersonality;
  char: ArticulatedCharacter;
  x: number;
  z: number;
  yaw: number;
  following: boolean;
  waiting: boolean;
  walkPhase: number;
  chatsRemembered: number;
}

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
}

interface DestructibleStructure {
  id: string;
  name: string;
  group: THREE.Group;
  x: number;
  z: number;
  height: number;
  health: number;
  maxHealth: number;
  collapsed: boolean;
  collapseProgress: number;
  tiltX: number;
  tiltZ: number;
}

interface HostileEntity {
  id: string;
  name: string;
  role: string;
  char: ArticulatedCharacter;
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  yaw: number;
  hp: number;
  maxHp: number;
  weaponId: WeaponId;
  attackCooldown: number;
  attackAnimTimer: number;
  walkPhase: number;
  knockedOut: boolean;
  respawnTimer: number;
  rewardCash: number;
  isBoxer?: boolean;
}

interface ActiveProjectile {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  life: number;
  maxLife: number;
  radius: number;
  damage: number;
  isSmoke: boolean;
}

interface ActiveEffect {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  fadeOpacity: number;
  isRing?: boolean;
}

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export class IndrapurGameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextureSet;

  // Lighting & Atmosphere
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private sunMesh: THREE.Mesh;
  private moonMesh: THREE.Mesh;
  private starsPoints: THREE.Points;
  private starsMat: THREE.PointsMaterial;
  private cloudsGroup: THREE.Group;
  private birdsGroup: THREE.Group;
  private rainLines: THREE.LineSegments;
  private rainPositions: Float32Array;
  private streetLampMaterials: THREE.MeshStandardMaterial[] = [];
  private buildingWindowMaterials: THREE.MeshStandardMaterial[] = [];
  private waterMesh: THREE.Mesh;
  private foliageCanopyInstanced: THREE.InstancedMesh | null = null;
  private foliageBaseMatrices: THREE.Matrix4[] = [];
  private worldStreamGroups: { group: THREE.Object3D; x: number; z: number; chunkKey: string }[] = [];
  private activeChunkSet = new Set<string>();
  private treeColliders: TreeCollider[] = [];
  private treeChunkMap = new Map<string, TreeCollider[]>();
  private treeShakeTimers = new Map<number, number>();
  private rockColliders: RockCollider[] = [];
  private rockChunkMap = new Map<string, RockCollider[]>();
  private hiddenExteriorObjects: THREE.Object3D[] = [];
  private fpsSmooth = 60;

  // Waypoint beacon
  private beaconGroup: THREE.Group;
  private waypoint: { x: number; z: number; label: string } | null = null;
  private activeJob: ActiveJobState | null = null;
  private activeMission: ActiveMissionState | null = null;

  // Multi-floor walkable 3D Interior System & Space Exploration System (v4)
  private interiorSystem: MultiFloorInteriorSystem;
  private spaceSystem: SpaceExplorationSystem;
  // v5: Climbable Mountain Exploration & Surrounding 5-Region Ocean Archipelago
  private mountainSystem: MountainExplorationSystem;
  private oceanSystem: OceanArchipelagoSystem;
  // v7: 10x Mainland Mega-District Chunk Streamer & Secret Facilities
  private megaStreamer: MegaWorldChunkStreamer;
  private activeMegaColliders: ColliderAABB[] = [];
  private activeMegaTrees: TreeCollider[] = [];
  private activeMegaChunkCount = 0;
  private lastReportedDistrictId: string | null = null;
  private lastReportedSecretId: string | null = null;
  private activeHomeWallColor: string | undefined = undefined;
  private activeHomeLayout: HomeLayoutPreset | undefined = undefined;
  private activeIslandColliders: ColliderAABB[] = [];
  private activeIslandBuildings: IslandEnterableBuilding[] = [];
  private activeIslandCount = 0;
  private lastVisitedIslandId: string | null = null;
  private isClimbing = false;
  private terrainSlopeDeg = 0;
  private ownedFurnitureIds: string[] = ['furn_bed', 'furn_rug'];
  private insidePropertyId: string | null = null;
  private insideBuildingName: string | null = null;
  private insideBuildingType: InteriorBuildingType | null = null;
  private currentFloor: 1 | 2 | 3 = 1;
  private onRooftop = false;
  private exteriorReturnPos = { x: 0, z: 23 };

  // Space Exploration State (v4)
  private spacePhase: SpacePhase = 'grounded';
  private spaceLocation: SpaceLocationId = 'earth_spaceport';
  private spacecraftUnlocked = false;
  private spaceAltitudeKm = 0;
  private launchTimer = 0;
  private shipState: SpacecraftFlightState = {
    x: SPACE_ORIGIN.x,
    y: SPACE_ORIGIN.y,
    z: SPACE_ORIGIN.z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    pitch: 0,
    fuel: 100,
    energy: 100,
  };
  private completedSpaceMissionIds = new Set<string>();
  private restrictedWarnCooldown = 0;

  // Entities
  private colliders: ColliderAABB[] = [];
  private playerChar: ArticulatedCharacter;
  private playerAppearance: CharacterAppearance;
  private playerX = 0;
  private playerY = 0;
  private playerZ = 23;
  private playerVy = 0;
  private playerYaw = Math.PI;
  private playerWalkPhase = 0;
  private playerGrounded = true;
  private fallStartY = 0;
  private lastFallHeight = 0;
  private impairmentTimer = 0;
  private stamina = 100;
  private punchComboStep = 0;
  private comboResetTimer = 0;
  private attackBufferTimer = 0;
  private kickBufferTimer = 0;
  private dodgeBufferTimer = 0;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private squashX = 1;
  private squashY = 1;
  private isSitting = false;
  private inWater = false;
  private underwater = false;
  private oxygen = 100;
  private stepSoundCooldown = 0;
  private lastSunkVehicleId: string | null = null;

  private vehicles: WorldVehicleEntity[] = [];
  private currentVehicle: WorldVehicleEntity | null = null;
  private npcs: NpcEntity[] = [];
  private companions: CompanionEntity[] = [];
  private streetAnimals: { group: THREE.Group; baseX: number; baseZ: number; phase: number }[] = [];
  private destructibles: DestructibleStructure[] = [];
  private hostiles: HostileEntity[] = [];
  private activeProjectiles: ActiveProjectile[] = [];
  private activeEffects: ActiveEffect[] = [];
  private smokeZones: { x: number; z: number; radius: number; remaining: number }[] = [];

  // Particle ring buffer
  private particleMesh: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;

  // Combat, Weapons & Destruction State (v3)
  private equippedWeapon: WeaponId = 'fists';
  private ammoInClip = 0;
  private reserveAmmo = 0;
  private weaponUpgradeLevel = 1;
  private fireCooldown = 0;
  private reloadTimer = 0;
  private attackAnimTimer = 0;
  private kickAnimTimer = 0;
  private isBlocking = false;
  private dodgeTimer = 0;
  private dodgeDirX = 0;
  private dodgeDirZ = 0;
  private damageFlash = 0;
  private playerArmor = 0;
  private playerHelmet = 0;
  private narmadaCountdown = 0;
  private narmadaDetonationCount = 0;
  private blackoutTimer = 0;
  private buildingsCollapsedCount = 0;
  private vehiclesWreckedCount = 0;
  private needsRebuild = false;
  private policeFireCooldown = 0;

  // v6 Dynamic Living World, Seasons, 3D Construction Projects & Reusable Pose Buffers
  private worldSimState: DynamicWorldState = createInitialDynamicWorldState();
  private festivalActive = false;
  private playerAnimState = 'Idle';
  private constructionGroup = new THREE.Group();
  private constructionSiteMap = new Map<string, { scaffold: THREE.Group; completed: THREE.Group }>();
  private reusablePose: RigPoseTargets = {
    bodyPitch: 0,
    bodyY: 0,
    torsoTwistY: 0,
    torsoPitchX: 0,
    torsoLeanZ: 0,
    headYaw: 0,
    headPitch: 0,
    leftHipX: 0,
    rightHipX: 0,
    leftKneeX: 0.04,
    rightKneeX: 0.04,
    leftAnkleX: 0,
    rightAnkleX: 0,
    leftShoulderX: 0,
    leftShoulderY: 0,
    leftShoulderZ: 0.06,
    rightShoulderX: 0,
    rightShoulderY: 0,
    rightShoulderZ: -0.06,
    leftElbowX: -0.18,
    rightElbowX: -0.18,
    fingerCurlL: 0.15,
    fingerCurlR: 0.15,
    expression: 'neutral',
  };

  // Game State
  private screenState: GameScreenState = 'title';
  private graphics: GraphicsQuality = 'medium';
  private pedestrianDensity: PedestrianDensity = 'medium';
  private hour = 9.5;
  private day = 1;
  private weather: WeatherType = 'clear';
  private lightningFlash = 0;
  private nextThunderTimer = 6;
  private wantedLevel = 0;
  private wantedCooldown = 0;
  private policeState: 'none' | 'chasing' | 'searching' = 'none';
  private policeLastSeenX = 0;
  private policeLastSeenZ = 0;
  private arrestTimer = 0;
  private sirenTimer = 0;
  private hitstopTimer = 0;
  private cameraTrauma = 0;
  private titleOrbitAngle = 0.65;

  // Camera
  private cameraMode: CameraMode = 'third_person';
  private camYaw = Math.PI;
  private camPitch = 0.13;
  private camCurrentPos = new THREE.Vector3(0, 12, 34);
  private camCurrentLook = new THREE.Vector3(0, 6, 0);
  private isDraggingCamera = false;
  private dragPointerId: number | null = null;
  private lastDragX = 0;
  private lastDragY = 0;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private pointerDownTime = 0;

  // Input
  private keysHeld = new Set<string>();
  private mobileInput: MobileInputState = {
    joyX: 0,
    joyY: 0,
    sprint: false,
    steer: 0,
    accel: false,
    brake: false,
    handbrake: false,
    ascend: false,
    descend: false,
    boost: false,
  };

  // Loop management
  private frameId = 0;
  private lastFrameMs = 0;
  private lastHudPushMs = 0;
  private elapsedSec = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    initialAppearance: CharacterAppearance,
    initialGraphics: GraphicsQuality,
    initialPedDensity: PedestrianDensity,
    initialHour: number,
    initialDay: number,
    initialWeather: WeatherType,
    savedNpcFriends: string[],
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.playerAppearance = { ...initialAppearance };
    this.graphics = initialGraphics;
    this.pedestrianDensity = initialPedDensity;
    this.hour = initialHour;
    this.day = initialDay;
    this.weather = initialWeather;

    this.isSoftwareGl = (() => {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.applyGraphicsQuality(initialGraphics);

    const w = Math.max(1, container.clientWidth || window.innerWidth);
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.setAttribute('data-testid', 'game-canvas');
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x7cb7e8);
    this.scene.fog = new THREE.Fog(0xd8c9b8, 145, 960);

    this.camera = new THREE.PerspectiveCamera(62, w / h, 0.25, 1650);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());

    this.hemiLight = new THREE.HemisphereLight(0x9bd0f5, 0x8a6946, 0.88);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff0d4, 1.88);
    this.sunLight.position.set(55, 85, 45);
    this.sunLight.castShadow = !this.isSoftwareGl && this.graphics !== 'low';
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 260;
    const sd = 80;
    this.sunLight.shadow.camera.left = -sd;
    this.sunLight.shadow.camera.right = sd;
    this.sunLight.shadow.camera.top = sd;
    this.sunLight.shadow.camera.bottom = -sd;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Sky Objects: Sun, Moon, Stars, Clouds, Birds, Rain
    this.sunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(8.5, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xffe49e, fog: false })
    );
    this.moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(5.5, 14, 14),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0, fog: false })
    );
    this.scene.add(this.sunMesh, this.moonMesh);

    const starCount = 320;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.44;
      const r = 340;
      starPos[i * 3] = Math.cos(theta) * Math.sin(phi) * r;
      starPos[i * 3 + 1] = Math.cos(phi) * r + 25;
      starPos[i * 3 + 2] = Math.sin(theta) * Math.sin(phi) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starsMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 2.0,
      transparent: true,
      opacity: 0,
      fog: false,
    });
    this.starsPoints = new THREE.Points(starGeo, this.starsMat);
    this.scene.add(this.starsPoints);

    this.cloudsGroup = this.buildClouds();
    this.scene.add(this.cloudsGroup);

    this.birdsGroup = this.buildBirds();
    this.scene.add(this.birdsGroup);

    const rainDrops = 340;
    this.rainPositions = new Float32Array(rainDrops * 6);
    for (let i = 0; i < rainDrops; i++) {
      const rx = (Math.random() - 0.5) * 90;
      const ry = Math.random() * 38;
      const rz = (Math.random() - 0.5) * 90;
      this.rainPositions[i * 6] = rx;
      this.rainPositions[i * 6 + 1] = ry;
      this.rainPositions[i * 6 + 2] = rz;
      this.rainPositions[i * 6 + 3] = rx - 0.15;
      this.rainPositions[i * 6 + 4] = ry - 1.3;
      this.rainPositions[i * 6 + 5] = rz;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainLines = new THREE.LineSegments(
      rainGeo,
      new THREE.LineBasicMaterial({ color: 0xb8d4f0, transparent: true, opacity: 0.55 })
    );
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);

    // Build 5x Expanded Indian State (Indrapur Pradesh): Metro, Towns, Villages, Lake, Mountains, Base & Spaceport
    this.waterMesh = this.buildWorldEnvironment();
    this.buildLandmarksAndColonies();
    this.buildTreesAndStreetProps();
    this.buildStreetAnimals();

    // v5: Complete Climbable Vindhya Mountain System (62m peak, trails, boulders, wildlife, pine trees)
    this.mountainSystem = new MountainExplorationSystem();
    this.scene.add(this.mountainSystem.group);
    this.registerAdditionalTrees(this.mountainSystem.mountainTrees);
    this.registerAdditionalRocks(this.mountainSystem.mountainRocks);

    // v5: Surrounding 4-Sided Ocean, 5 Ocean Regions & 13 Fully Developed Visitable Islands
    this.oceanSystem = new OceanArchipelagoSystem(this.textures.waterMap);
    this.scene.add(this.oceanSystem.group);
    for (const dc of this.oceanSystem.dockColliders) {
      this.colliders.push(dc);
    }
    for (const ch of this.oceanSystem.islandChunks) {
      this.registerAdditionalTrees(ch.trees);
    }

    // v7: 10x Expanded Mainland Chunk-Streamed Districts, Global Architectures & 16 Secret Facilities
    this.megaStreamer = new MegaWorldChunkStreamer();
    this.scene.add(this.megaStreamer.group);

    // Multi-Floor 3D Walkable Interior System (Floor 1, Stairs, Floor 2, Elevator, Rooftop)
    this.interiorSystem = new MultiFloorInteriorSystem();
    this.scene.add(this.interiorSystem.group);

    // Spaceport, Indra-V1 Spacecraft & Outer Space 3D World (Earth, Moon, Indra Space Station)
    this.spaceSystem = new SpaceExplorationSystem();
    this.scene.add(
      this.spaceSystem.spaceportGroup,
      this.spaceSystem.spacecraftGroup,
      this.spaceSystem.spaceSceneGroup
    );

    // Waypoint Beacon
    this.beaconGroup = this.buildWaypointBeacon();
    this.beaconGroup.visible = false;
    this.scene.add(this.beaconGroup);

    // Pooled dust / spark / splash / smoke particles (120 instances, zero GC)
    const pGeo = new THREE.SphereGeometry(0.2, 6, 6);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xf4d39b, transparent: true, opacity: 0.78 });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, 120);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < 120; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        scale: 0,
      });
      _dummy.position.set(0, -50, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleMesh);

    // Spawn Player
    this.playerChar = createCharacterModel(this.playerAppearance, this.textures);
    this.playerChar.group.position.set(this.playerX, 0, this.playerZ);
    this.playerChar.group.rotation.y = this.playerYaw;
    this.scene.add(this.playerChar.group);

    // Spawn Complete Fleet (17 playable classes + Traffic AI + Police Cars, Moto & Helicopter)
    this.spawnInitialVehicles();
    // Spawn 32 Diverse Male/Female Pedestrians + 4 Named Companions + Rival Crew / Boxers
    this.spawnNpcsAndCompanions(savedNpcFriends);
    this.spawnHostileRivals();
    this.buildConstructionSites();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.updateSkyAndLighting();
    this.stepTitleFlyover(0);
    this.renderer.render(this.scene, this.camera);
    this.lastFrameMs = performance.now();
    this.scheduleNextFrame();
  }

  private buildClouds(): THREE.Group {
    const group = new THREE.Group();
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      metalness: 0,
      transparent: true,
      opacity: 0.85,
    });
    for (let i = 0; i < 22; i++) {
      const puff = new THREE.Group();
      const angle = (i / 22) * Math.PI * 2;
      const dist = 75 + (i % 5) * 46;
      puff.position.set(Math.cos(angle) * dist, 78 + (i % 4) * 11, Math.sin(angle) * dist);
      for (let k = 0; k < 3; k++) {
        const s = new THREE.Mesh(new THREE.SphereGeometry(5.5 + (k === 1 ? 2.5 : 0), 10, 8), cloudMat);
        s.position.set((k - 1) * 5.2, k === 1 ? 1.5 : 0, (k % 2) * 1.8);
        s.scale.set(1.5, 0.55, 1.0);
        puff.add(s);
      }
      group.add(puff);
    }
    return group;
  }

  private buildBirds(): THREE.Group {
    const group = new THREE.Group();
    const birdMat = new THREE.MeshBasicMaterial({ color: 0x262220 });
    const wingGeo = new THREE.BoxGeometry(0.95, 0.08, 0.25);
    for (let i = 0; i < 14; i++) {
      const b = new THREE.Group();
      const left = new THREE.Mesh(wingGeo, birdMat);
      left.position.x = -0.45;
      const right = new THREE.Mesh(wingGeo, birdMat);
      right.position.x = 0.45;
      b.add(left, right);
      b.userData = { angle: (i / 14) * Math.PI * 2, radius: 26 + (i % 5) * 28, y: 26 + (i % 4) * 7 };
      group.add(b);
    }
    return group;
  }

  private buildWorldEnvironment(): THREE.Mesh {
    // 1360x1360 5x Indian State terrain with sculpted Narmada River, Satpura Lake, and Vindhya Mountains
    const terrainGeo = new THREE.PlaneGeometry(1360, 1360, 108, 108);
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      pos.setY(i, terrainBedHeightAt(vx, vz));
    }
    terrainGeo.computeVertexNormals();
    const terrainMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.grassMap,
      roughness: 0.94,
      metalness: 0,
    });
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.receiveShadow = true;
    this.scene.add(terrain);

    // v7: Outer 10x Expanded Mainland Ground Ring (r = 560m .. 1,768m coastline) preserving central high-res terrain!
    const outerGrassTex = this.textures.grassMap.clone();
    outerGrassTex.needsUpdate = true;
    outerGrassTex.repeat.set(36, 36);
    const outerTerrainGeo = new THREE.RingGeometry(560, MAINLAND_COAST_END + 6, 96, 12);
    outerTerrainGeo.rotateX(-Math.PI / 2);
    const oPos = outerTerrainGeo.attributes.position;
    for (let i = 0; i < oPos.count; i++) {
      const vx = oPos.getX(i);
      const vz = oPos.getZ(i);
      oPos.setY(i, terrainBedHeightAt(vx, vz) - 0.03);
    }
    outerTerrainGeo.computeVertexNormals();
    const outerTerrain = new THREE.Mesh(
      outerTerrainGeo,
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: outerGrassTex,
        roughness: 0.95,
        metalness: 0,
      })
    );
    outerTerrain.receiveShadow = true;
    this.scene.add(outerTerrain);

    // Surrounding coastline opens cleanly onto beaches, harbours & the 5 Ocean Regions (no perimeter barrier cones)

    // Navigable 3D Narmada River running North-South across the full 10x expanded mainland state
    const waterGeo = new THREE.PlaneGeometry(RIVER_MAX_X - RIVER_MIN_X + 6, MAINLAND_COAST_START * 2 + 40, 1, 1);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshPhysicalMaterial({
      color: 0x3fa3c4,
      map: this.textures.waterMap,
      roughness: 0.14,
      metalness: 0.28,
      clearcoat: 0.85,
      transparent: true,
      opacity: 0.84,
      side: THREE.DoubleSide,
    });
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.position.set((RIVER_MIN_X + RIVER_MAX_X) * 0.5, WATER_SURFACE_Y, 0);
    this.scene.add(water);

    // Satpura Lake shimmering water surface (SW Forest Reserve)
    const lakeMesh = new THREE.Mesh(
      new THREE.CircleGeometry(SATPURA_LAKE_CENTER.radius + 2, 32),
      waterMat
    );
    lakeMesh.rotation.x = -Math.PI / 2;
    lakeMesh.position.set(SATPURA_LAKE_CENTER.x, WATER_SURFACE_Y, SATPURA_LAKE_CENTER.z);
    this.scene.add(lakeMesh);

    // Walkable stone embankments along both riverbanks
    const bankMat = new THREE.MeshStandardMaterial({
      color: '#c8b092',
      map: this.textures.sandstoneMap,
      roughness: 0.85,
    });
    [RIVER_MIN_X - 1.4, RIVER_MAX_X + 1.4].forEach((bx) => {
      const walk = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.35, MAINLAND_COAST_START * 1.92), bankMat);
      walk.position.set(bx, 0.08, 0);
      walk.receiveShadow = true;
      this.scene.add(walk);
    });

    // Helper for roads (offset +0.04 above terrain to prevent Z-fighting)
    const addRoad = (x: number, z: number, width: number, length: number, rotY = 0) => {
      const tex = this.textures.asphaltMap.clone();
      tex.needsUpdate = true;
      tex.repeat.set(1, Math.max(1, Math.round(length / 12)));
      const mat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex,
        bumpMap: this.textures.asphaltBump,
        bumpScale: 0.04,
        roughness: 0.86,
        metalness: 0.04,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, length), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = rotY;
      mesh.position.set(x, 0.04, z);
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    };

    // Core + 5x Expanded State Interconnected Highway Network
    // North-South state highways
    addRoad(0, -45, 12, 650, 0); // Main Central Rajwada -> Downtown -> Express Tunnel -> Vindhya Foothills
    addRoad(-52, 0, 10, 320, 0); // Old Bazaar / Shanti Nagar spine
    addRoad(-112, 0, 10, 420, 0); // Industrial -> Krishi Gram -> Suburbs highway
    addRoad(66, 0, 10, 420, 0); // West Riverfront Promenade
    addRoad(140, 0, 11, 560, 0); // East Airport -> Marina -> Cargo Port -> Spaceport Connector
    addRoad(-360, 10, 11, 560, 0); // Western State Highway (Ujjainpur -> Garuda Base -> Riverbend Village)
    addRoad(360, -40, 11, 580, 0); // Eastern Coastal Expressway (Sanchi Hill Town -> ISRA Vikram Spaceport)

    // East-West avenues & cross-state highways (splitting cleanly around Narmada River bridges)
    const addSplitEW = (z: number, width: number, minX = -420, maxX = 420) => {
      const wLen = Math.max(10, RIVER_MIN_X - 1 - minX);
      addRoad((minX + RIVER_MIN_X - 1) * 0.5, z, width, wLen, Math.PI / 2);
      const eLen = Math.max(10, maxX - (RIVER_MAX_X + 1));
      addRoad((RIVER_MAX_X + 1 + maxX) * 0.5, z, width, eLen, Math.PI / 2);
    };
    addSplitEW(0, 12, -380, 370); // Central State East-West Highway
    addSplitEW(-48, 13, -380, 370); // Northern Ring Highway
    addSplitEW(74, 11, -380, 370); // Southern Port-Civil Beltway
    addSplitEW(-180, 11, -380, 380); // Far-North Town Expressway (Ujjainpur <-> Sanchi Ridge)
    addSplitEW(220, 12, -390, 430); // Southern Spaceport & Riverbend Expressway
    addRoad(-20, -104, 11, 200, Math.PI / 2); // Downtown Skyscraper Boulevard
    addRoad(-24, 136, 10, 210, Math.PI / 2); // South Suburbs -> Galleria Parkway

    // Garuda Defense Base Restricted Perimeter Fence & Watchtowers
    const fenceMat = new THREE.MeshStandardMaterial({ color: '#7f1d1d', roughness: 0.6, metalness: 0.5 });
    const gcx = (GARUDA_BASE_BOUNDS.minX + GARUDA_BASE_BOUNDS.maxX) * 0.5;
    const gcz = (GARUDA_BASE_BOUNDS.minZ + GARUDA_BASE_BOUNDS.maxZ) * 0.5;
    const gw = GARUDA_BASE_BOUNDS.maxX - GARUDA_BASE_BOUNDS.minX;
    const gd = GARUDA_BASE_BOUNDS.maxZ - GARUDA_BASE_BOUNDS.minZ;
    const baseApron = new THREE.Mesh(
      new THREE.PlaneGeometry(gw, gd),
      new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.9 })
    );
    baseApron.rotation.x = -Math.PI / 2;
    baseApron.position.set(gcx, 0.05, gcz);
    this.scene.add(baseApron);
    for (const [tx, tz] of [
      [GARUDA_BASE_BOUNDS.minX + 4, GARUDA_BASE_BOUNDS.minZ + 4],
      [GARUDA_BASE_BOUNDS.maxX - 4, GARUDA_BASE_BOUNDS.minZ + 4],
      [GARUDA_BASE_BOUNDS.minX + 4, GARUDA_BASE_BOUNDS.maxZ - 4],
      [GARUDA_BASE_BOUNDS.maxX - 4, GARUDA_BASE_BOUNDS.maxZ - 4],
    ]) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(3.2, 11, 3.2), fenceMat);
      tower.position.set(tx, 5.5, tz);
      this.scene.add(tower);
    }

    // Build the 5 Grand 3D Bridges crossing Narmada River at z = -180, -48, 0, 74, 220
    const bridgeDeckMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.82 });
    const railMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.45, metalness: 0.4 });
    const pylonMat = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.5, metalness: 0.35 });
    const bridgeMidX = (RIVER_MIN_X + RIVER_MAX_X) * 0.5;
    const bridgeLen = RIVER_MAX_X - RIVER_MIN_X + 10;

    for (const bz of RIVER_BRIDGE_ZS) {
      const bGroup = new THREE.Group();
      bGroup.position.set(bridgeMidX, 0, bz);

      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(bridgeLen, 0.75, RIVER_BRIDGE_HALF_WIDTH * 2),
        bridgeDeckMat
      );
      deck.position.y = 0.25;
      deck.receiveShadow = true;
      deck.castShadow = true;
      bGroup.add(deck);

      // Center yellow stripe
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(bridgeLen - 1, 0.04, 0.35),
        new THREE.MeshBasicMaterial({ color: '#facc15' })
      );
      stripe.position.y = 0.65;
      bGroup.add(stripe);

      // Left & right guardrails + iconic suspension towers
      [-RIVER_BRIDGE_HALF_WIDTH + 0.3, RIVER_BRIDGE_HALF_WIDTH - 0.3].forEach((rz) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(bridgeLen, 1.05, 0.42), railMat);
        rail.position.set(0, 1.05, rz);
        bGroup.add(rail);

        [-11, 11].forEach((px) => {
          const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.2, 11.5, 1.2), pylonMat);
          pylon.position.set(px, 5.2, rz);
          pylon.castShadow = true;
          bGroup.add(pylon);
        });
      });

      // Underwater concrete support piers
      [-12, 0, 12].forEach((px) => {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(2.4, 5.8, RIVER_BRIDGE_HALF_WIDTH * 1.7), bridgeDeckMat);
        pier.position.set(px, -2.6, 0);
        bGroup.add(pier);
      });

      this.scene.add(bGroup);
    }

    // Indrapur International Airport Runway (East District: x = 198, z = -155..35)
    const runway = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 195),
      new THREE.MeshStandardMaterial({ color: '#272a30', roughness: 0.88 })
    );
    runway.rotation.x = -Math.PI / 2;
    runway.position.set(198, 0.05, -60);
    runway.receiveShadow = true;
    this.scene.add(runway);

    // Runway white centerline markings
    const dashMat = new THREE.MeshBasicMaterial({ color: '#f8fafc' });
    for (let rz = -148; rz <= 26; rz += 14) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 7.5), dashMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(198, 0.07, rz);
      this.scene.add(dash);
    }

    // Airport Helipad Circle ("H")
    const helipad = new THREE.Mesh(
      new THREE.CylinderGeometry(8.2, 8.2, 0.12, 24),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.8 })
    );
    helipad.position.set(164, 0.07, -26);
    this.scene.add(helipad);
    const hRing = new THREE.Mesh(
      new THREE.RingGeometry(6.4, 7.2, 24),
      new THREE.MeshBasicMaterial({ color: '#facc15', side: THREE.DoubleSide })
    );
    hRing.rotation.x = -Math.PI / 2;
    hRing.position.set(164, 0.14, -26);
    this.scene.add(hRing);

    // Central Rajwada Heritage Courtyard Plaza
    const plaza = new THREE.Mesh(
      new THREE.CylinderGeometry(16.5, 16.5, 0.08, 28),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.textures.plazaTileMap,
        roughness: 0.78,
      })
    );
    plaza.position.set(0, 0.055, 0);
    plaza.receiveShadow = true;
    this.scene.add(plaza);

    // Railway tracks + Indian Express locomotive behind Indrapur Junction
    const railMat2 = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.4, metalness: 0.8 });
    [-0.9, 0.9].forEach((off) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(72, 0.14, 0.16), railMat2);
      rail.position.set(42, 0.1, 41 + off);
      this.scene.add(rail);
    });
    const locoBody = new THREE.Mesh(
      new THREE.BoxGeometry(11, 3.2, 2.7),
      new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.42, metalness: 0.3 })
    );
    locoBody.position.set(46, 1.85, 41);
    locoBody.castShadow = true;
    const locoStripe = new THREE.Mesh(
      new THREE.BoxGeometry(11.1, 0.45, 2.74),
      new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.4 })
    );
    locoStripe.position.set(46, 1.55, 41);
    this.scene.add(locoBody, locoStripe);

    return water;
  }

  private buildLandmarksAndColonies() {
    for (const def of LANDMARKS) {
      const { group, windowMaterials } = createLandmarkModel(def, this.textures);
      this.scene.add(group);
      this.buildingWindowMaterials.push(...windowMaterials);

      // Register height-aware solid colliders (hollow tunnel & open park/ghat/farm have selective colliders)
      if (def.type === 'park') {
        this.colliders.push({
          id: def.id,
          minX: def.x - 3.6,
          maxX: def.x + 3.6,
          minZ: def.z - 3.6,
          maxZ: def.z + 3.6,
          height: 3.5,
        });
      } else if (def.type === 'tunnel') {
        // Only left & right tunnel walls collide so vehicles drive smoothly through center!
        this.colliders.push(
          {
            id: `${def.id}_L`,
            minX: def.x - def.width / 2,
            maxX: def.x - def.width / 2 + 2.4,
            minZ: def.z - def.depth / 2,
            maxZ: def.z + def.depth / 2,
            height: def.height,
          },
          {
            id: `${def.id}_R`,
            minX: def.x + def.width / 2 - 2.4,
            maxX: def.x + def.width / 2,
            minZ: def.z - def.depth / 2,
            maxZ: def.z + def.depth / 2,
            height: def.height,
          }
        );
      } else if (def.type === 'petrol' || def.type === 'ghat' || def.type === 'farm') {
        if (def.type === 'farm') {
          this.colliders.push({
            id: def.id,
            minX: def.x + 3.5,
            maxX: def.x + 9.5,
            minZ: def.z - 8.5,
            maxZ: def.z - 2.5,
            height: 6,
          });
        }
      } else {
        this.colliders.push({
          id: def.id,
          minX: def.x - def.width / 2 - 0.35,
          maxX: def.x + def.width / 2 + 0.35,
          minZ: def.z - def.depth / 2 - 0.35,
          maxZ: def.z + def.depth / 2 + 0.35,
          height: def.height,
        });
        this.destructibles.push({
          id: def.id,
          name: def.name,
          group,
          x: def.x,
          z: def.z,
          height: def.height,
          health: 180 + def.height * 6,
          maxHealth: 180 + def.height * 6,
          collapsed: false,
          collapseProgress: 0,
          tiltX: (Math.random() - 0.5) * 0.45,
          tiltZ: (Math.random() - 0.5) * 0.45,
        });
      }
    }

    // Expanded Indian Colony Houses, Downtown Skyscrapers & Suburb Villas (Distance-Streamed for Mobile LOD)
    const cityBlocks: [number, number, number, number, number, string, string, 'residential' | 'skyscraper' | 'industrial'][] = [
      // Core colonies
      [-24, -36, 9, 8, 8.5, '#e29e74', '#b45309', 'residential'],
      [-14, -22, 8, 7, 7.5, '#dfa47a', '#0f766e', 'residential'],
      [18, -20, 9, 8, 9.5, '#e6c49f', '#be123c', 'residential'],
      [22, 16, 8, 8, 8.0, '#d88c74', '#d97706', 'residential'],
      [-20, 34, 9, 8, 9.0, '#e3be92', '#1d4ed8', 'residential'],
      [20, 56, 10, 9, 9.5, '#df8a7e', '#f5e1c0', 'residential'],
      [-72, 42, 10, 8, 7.5, '#e0b083', '#b91c1c', 'residential'],
      [-74, -34, 9, 9, 8.5, '#d79b73', '#0d9488', 'residential'],
      [42, -64, 12, 9, 8.0, '#d8b48e', '#9a3412', 'residential'],
      [-42, -64, 11, 9, 7.5, '#e4ba8d', '#15803d', 'residential'],
      // Downtown International Skyscraper Skyline (North)
      [62, -124, 16, 16, 38, '#cbd5e1', '#2563eb', 'skyscraper'],
      [-64, -126, 16, 15, 34, '#e2e8f0', '#0d9488', 'skyscraper'],
      [26, -158, 18, 16, 42, '#cbd5e1', '#7c3aed', 'skyscraper'],
      [-32, -162, 17, 16, 36, '#e2e8f0', '#0284c7', 'skyscraper'],
      // Suburbs & South Residences
      [-86, 110, 11, 10, 8.5, '#e7c29e', '#15803d', 'residential'],
      [-156, 108, 12, 10, 8.0, '#f0cda8', '#b45309', 'residential'],
      [-32, 114, 12, 10, 10.5, '#e29e74', '#0f766e', 'residential'],
      [56, 116, 13, 10, 12.0, '#df8a7e', '#d97706', 'residential'],
      // Industrial Warehouses (North-West)
      [-146, -68, 18, 14, 11, '#78716c', '#f59e0b', 'industrial'],
      [-92, -138, 18, 14, 12, '#64748b', '#ea580c', 'industrial'],
      // 5x State Outer Towns & Villages (Chunk-streamed!)
      [-325, -225, 13, 11, 10, '#e5b887', '#b45309', 'residential'],
      [-392, -258, 12, 10, 9.5, '#dfa47a', '#0f766e', 'residential'],
      [-332, -268, 14, 10, 11, '#d98a5b', '#c2410c', 'residential'],
      [328, -290, 14, 11, 12, '#e2e8f0', '#0f766e', 'residential'],
      [392, -328, 13, 11, 11, '#edd5b8', '#0284c7', 'residential'],
      [-352, 244, 11, 9, 7.5, '#d6b485', '#4d7c0f', 'residential'],
      [-408, 276, 12, 9, 7.0, '#c89f6e', '#65a30d', 'residential'],
      [-386, -4, 18, 14, 11, '#57534e', '#dc2626', 'industrial'],
      [-434, -52, 18, 14, 12, '#44403c', '#b91c1c', 'industrial'],
      [372, 195, 18, 14, 14, '#e2e8f0', '#0284c7', 'skyscraper'],
    ];

    cityBlocks.forEach(([x, z, w, d, h, col, acc, bType], idx) => {
      const def = {
        id: `block_${idx}`,
        name: bType === 'skyscraper' ? 'Downtown Tower' : 'City Block',
        district: getDistrictAt(x, z),
        type: bType,
        x,
        z,
        width: w,
        depth: d,
        height: h,
        color: col,
        accentColor: acc,
      };
      const { group, windowMaterials } = createLandmarkModel(def, this.textures);
      const gy = Math.max(0, groundHeightAt(x, z));
      group.position.y = gy;
      this.scene.add(group);
      this.buildingWindowMaterials.push(...windowMaterials);
      this.worldStreamGroups.push({ group, x, z, chunkKey: getChunkKey(x, z) });
      this.colliders.push({
        id: def.id,
        minX: x - w / 2 - 0.3,
        maxX: x + w / 2 + 0.3,
        minZ: z - d / 2 - 0.3,
        maxZ: z + d / 2 + 0.3,
        height: gy + h,
      });
      this.destructibles.push({
        id: def.id,
        name: def.name,
        group,
        x,
        z,
        height: h,
        health: 140 + h * 5,
        maxHealth: 140 + h * 5,
        collapsed: false,
        collapseProgress: 0,
        tiltX: (idx % 2 === 0 ? 1 : -1) * 0.36,
        tiltZ: (idx % 3 === 0 ? 1 : -1) * 0.32,
      });
    });
  }

  private buildTreesAndStreetProps() {
    const treeCoords: [number, number][] = [];
    // Core & District Avenue Trees (Solid 3D trunk colliders!)
    const cityTrees: [number, number][] = [
      [-12, 12], [12, 12], [-12, -12], [12, -12],
      [-14, 42], [14, 42], [-14, 54], [14, 54],
      [74, -24], [74, -8], [74, 8], [74, 38],
      [-74, 0], [-74, 24], [-96, -10], [-96, 28],
      [-26, 8], [26, -8], [26, 8], [-26, -8],
      [34, -42], [-34, -42], [34, 42], [-34, 42],
      [130, -24], [130, 14], [130, 42], [130, 96],
      [-132, 86], [-104, 92], [-148, 42], [-162, -14],
      [14, -92], [-14, -92], [52, -92], [-52, -92],
    ];
    treeCoords.push(...cityTrees);

    // Outer countryside ring groves
    for (let i = 0; i < 84; i++) {
      const angle = (i / 84) * Math.PI * 2;
      const r = 210 + (i % 4) * 24;
      const tx = Math.cos(angle) * r;
      const tz = Math.sin(angle) * r;
      if (tx < RIVER_MIN_X - 8 || tx > RIVER_MAX_X + 14) {
        if (!(tx > 176 && tx < 224 && tz > -165 && tz < 45)) {
          treeCoords.push([tx, tz]);
        }
      }
    }

    // 5x State Dense Forests (Satpura Forest Reserve, Vindhya Foothills, Ujjainpur & Riverbend groves)
    for (let i = 0; i < 56; i++) {
      const a = (i / 56) * Math.PI * 2;
      const r = SATPURA_LAKE_CENTER.radius + 14 + (i % 5) * 16;
      const tx = SATPURA_LAKE_CENTER.x + Math.cos(a) * r;
      const tz = SATPURA_LAKE_CENTER.z + Math.sin(a) * r;
      if (Math.hypot(tx, tz) < WORLD_RADIUS - 28 && getWaterDepthAt(tx, tz) <= 0.05) {
        treeCoords.push([tx, tz]);
      }
    }
    for (let i = 0; i < 48; i++) {
      const angle = (i / 48) * Math.PI * 2;
      const r = 340 + (i % 4) * 44;
      const tx = Math.cos(angle) * r;
      const tz = Math.sin(angle) * r;
      const nearRoad = Math.abs(tx) < 18 || Math.abs(tz) < 18 || Math.abs(tz - 220) < 18 || Math.abs(tz + 180) < 18;
      const inRiver = tx > RIVER_MIN_X - 8 && tx < RIVER_MAX_X + 8;
      const inSpaceport = Math.hypot(tx - SPACEPORT_POS.x, tz - SPACEPORT_POS.z) < 62;
      if (!nearRoad && !inRiver && !inSpaceport && getWaterDepthAt(tx, tz) <= 0.05) {
        treeCoords.push([tx, tz]);
      }
    }

    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.42, 3.8, 8);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c4028', roughness: 0.92 });
    const canopyGeo = new THREE.DodecahedronGeometry(2.15, 0);
    const canopyMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 });
    const crownTopGeo = new THREE.DodecahedronGeometry(1.45, 0);

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
    const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCoords.length);
    const crownTops = new THREE.InstancedMesh(crownTopGeo, canopyMat, treeCoords.length);
    trunks.castShadow = true;
    canopies.castShadow = true;

    const leafPalette = [0x3b7a38, 0x4c8a3e, 0x2e6b34, 0x5d8d3b];
    const topPalette = [0x529446, 0x62a04a, 0x418242, 0x709f45];
    this.treeColliders = [];
    this.treeChunkMap.clear();

    treeCoords.forEach(([tx, tz], i) => {
      const scale = 0.85 + ((i * 17) % 30) / 100;
      const y = groundHeightAt(tx, tz);

      // Register solid 3D trunk collider into spatial chunk index!
      const cKey = getChunkKey(tx, tz);
      const tc: TreeCollider = {
        id: `tree_${i}`,
        x: tx,
        z: tz,
        radius: 0.78 * scale,
        height: y + 6.4 * scale,
        chunkKey: cKey,
      };
      this.treeColliders.push(tc);
      const bucket = this.treeChunkMap.get(cKey);
      if (bucket) bucket.push(tc);
      else this.treeChunkMap.set(cKey, [tc]);

      _dummy.position.set(tx, y + 1.85 * scale, tz);
      _dummy.rotation.set(0, i * 0.7, 0);
      _dummy.scale.set(scale, scale, scale);
      _dummy.updateMatrix();
      trunks.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(tx, y + 4.1 * scale, tz);
      _dummy.scale.set(scale * 1.18, scale * 0.76, scale * 1.12);
      _dummy.updateMatrix();
      canopies.setMatrixAt(i, _dummy.matrix);
      this.foliageBaseMatrices.push(_dummy.matrix.clone());

      _dummy.position.set(tx + 0.35 * scale, y + 5.35 * scale, tz - 0.25 * scale);
      _dummy.scale.set(scale * 1.0, scale * 0.82, scale * 1.0);
      _dummy.updateMatrix();
      crownTops.setMatrixAt(i, _dummy.matrix);

      _color.setHex(leafPalette[i % leafPalette.length]);
      canopies.setColorAt(i, _color);
      _color.setHex(topPalette[i % topPalette.length]);
      crownTops.setColorAt(i, _color);
    });
    trunks.instanceMatrix.needsUpdate = true;
    canopies.instanceMatrix.needsUpdate = true;
    crownTops.instanceMatrix.needsUpdate = true;
    if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
    if (crownTops.instanceColor) crownTops.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    canopies.computeBoundingSphere();
    crownTops.computeBoundingSphere();
    this.foliageCanopyInstanced = canopies;
    this.scene.add(trunks, canopies, crownTops);

    // Dynamic Streetlights across core, downtown, and east boulevard
    const poleMat = new THREE.MeshStandardMaterial({ color: '#27272a', roughness: 0.5, metalness: 0.75 });
    const lampMat = new THREE.MeshStandardMaterial({
      color: '#fef3c7',
      emissive: '#fbbf24',
      emissiveIntensity: 0.15,
      roughness: 0.25,
    });
    this.streetLampMaterials.push(lampMat);

    const lampPositions: [number, number][] = [
      [-8, 22], [8, 22], [-8, -22], [8, -22],
      [-28, -8], [28, -8], [-28, 8], [28, 8],
      [-46, -24], [-46, 24], [60, -20], [60, 20],
      [-16, -42], [16, -42], [-16, 68], [16, 68],
      [-8, -96], [8, -96], [132, -40], [132, 10], [132, 66],
      [-104, -40], [-104, 16], [-104, 68],
    ];
    lampPositions.forEach(([lx, lz]) => {
      const g = new THREE.Group();
      g.position.set(lx, 0, lz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 5.4, 8), poleMat);
      pole.position.y = 2.7;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), lampMat);
      bulb.position.y = 5.5;
      g.add(pole, bulb);
      this.scene.add(g);
    });
  }

  private buildStreetAnimals() {
    const spots: [number, number, boolean][] = [
      [-26, 24, true],
      [-104, 24, true],
      [-165, 16, true],
      [-44, -12, false],
      [18, 34, false],
      [148, 28, false],
    ];
    spots.forEach(([ax, az, isCow], idx) => {
      const g = new THREE.Group();
      const coatMat = new THREE.MeshStandardMaterial({
        color: isCow ? (idx % 2 === 0 ? '#ede6d8' : '#a16239') : '#b8834d',
        roughness: 0.88,
      });
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(isCow ? 0.72 : 0.34, isCow ? 0.68 : 0.32, isCow ? 1.45 : 0.68),
        coatMat
      );
      body.position.y = isCow ? 0.92 : 0.44;
      body.castShadow = true;
      const head = new THREE.Mesh(
        new THREE.BoxGeometry(isCow ? 0.42 : 0.24, isCow ? 0.4 : 0.24, isCow ? 0.48 : 0.3),
        coatMat
      );
      head.position.set(0, isCow ? 1.15 : 0.62, isCow ? 0.85 : 0.42);
      g.add(body, head);
      [
        [-0.22, 0.4, 0.45],
        [0.22, 0.4, 0.45],
        [-0.22, 0.4, -0.45],
        [0.22, 0.4, -0.45],
      ].forEach(([lx, ly, lz]) => {
        const s = isCow ? 1 : 0.5;
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14 * s, 0.75 * s, 0.14 * s), coatMat);
        leg.position.set(lx * s, ly * s, lz * s);
        g.add(leg);
      });
      g.position.set(ax, 0, az);
      this.scene.add(g);
      this.streetAnimals.push({ group: g, baseX: ax, baseZ: az, phase: idx * 1.4 });
    });
    // Legacy buildInteriorRoom replaced by MultiFloorInteriorSystem (src/game/interiorSystem.ts)
  }

  private registerAdditionalTrees(trees: TreeCollider[]) {
    for (const t of trees) {
      this.treeColliders.push(t);
      const ck = getChunkKey(t.x, t.z, WORLD_CHUNK_SIZE);
      const arr = this.treeChunkMap.get(ck);
      if (arr) arr.push(t);
      else this.treeChunkMap.set(ck, [t]);
    }
  }

  private getWorldCollidersAt(x: number, z: number): ColliderAABB[] {
    const r = Math.hypot(x, z);
    if (r < 540) return this.colliders;
    if (r < MAINLAND_COAST_END + 30) return this.activeMegaColliders;
    return this.activeIslandColliders.length > 0
      ? [...this.activeIslandColliders, ...this.activeMegaColliders]
      : this.activeMegaColliders;
  }

  private registerAdditionalRocks(rocks: RockCollider[]) {
    for (const r of rocks) {
      this.rockColliders.push(r);
      const ck = getChunkKey(r.x, r.z, WORLD_CHUNK_SIZE);
      const arr = this.rockChunkMap.get(ck);
      if (arr) arr.push(r);
      else this.rockChunkMap.set(ck, [r]);
    }
  }

  private getNearbyRocks(x: number, z: number): RockCollider[] {
    const cx = Math.floor(x / WORLD_CHUNK_SIZE);
    const cz = Math.floor(z / WORLD_CHUNK_SIZE);
    const out: RockCollider[] = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const list = this.rockChunkMap.get(`${cx + dx},${cz + dz}`);
        if (list) {
          for (let i = 0; i < list.length; i++) out.push(list[i]);
        }
      }
    }
    return out;
  }

  private getNearbyTrees(x: number, z: number): TreeCollider[] {
    const cx = Math.floor(x / WORLD_CHUNK_SIZE);
    const cz = Math.floor(z / WORLD_CHUNK_SIZE);
    const out: TreeCollider[] = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const list = this.treeChunkMap.get(`${cx + dx},${cz + dz}`);
        if (list) {
          for (let i = 0; i < list.length; i++) out.push(list[i]);
        }
      }
    }
    for (let i = 0; i < this.activeMegaTrees.length; i++) {
      out.push(this.activeMegaTrees[i]);
    }
    return out;
  }

  private buildWaypointBeacon(): THREE.Group {
    const g = new THREE.Group();
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 1.5, 34, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beam.position.y = 17;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.8, 2.5, 24),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.14;
    g.add(beam, ring);
    return g;
  }

  private spawnInitialVehicles() {
    // Starter iconic Auto-Rickshaw & GT Sedan right beside spawn vista
    this.spawnVehicleEntity('veh_starter_auto', 'autorickshaw', 'Indra Auto-Rickshaw', '#1f7a3e', -4.8, 19.4, Math.PI * 0.9);
    this.spawnVehicleEntity('veh_starter_car', 'car', 'Indrapur GT Sedan', '#c9382b', 5.0, 19.4, -Math.PI * 0.9);

    // Every single requested vehicle class placed naturally across the 2x expanded Indrapur districts
    this.spawnVehicleEntity('veh_world_bike', 'bicycle', 'Hero Urban Bicycle', '#16a34a', -8, 36, Math.PI / 2);
    this.spawnVehicleEntity('veh_world_scooter', 'scooter', 'Activa City Scooter', '#3b82f6', -24, 16, Math.PI / 2);
    this.spawnVehicleEntity('veh_world_moto', 'motorcycle', 'Royal Bullet 350', '#242426', 25, -24, Math.PI);
    this.spawnVehicleEntity('veh_world_sports', 'sports_car', 'Vayu Turbo Sports Coupe', '#f59e0b', 14, -96, Math.PI / 2);
    this.spawnVehicleEntity('veh_world_luxury', 'luxury_car', 'Maharaja Imperial Limo', '#ece7df', 30, 62, 0);
    this.spawnVehicleEntity('veh_world_suv', 'suv', 'Thar-X 4x4 SUV', '#1e293b', -116, 102, Math.PI / 2);
    this.spawnVehicleEntity('veh_world_supercar', 'supercar', 'Agni V12 Hyper-Supercar', '#dc2626', 146, 70, 0);
    this.spawnVehicleEntity('veh_world_truck', 'truck', 'Bharat Cargo Truck', '#d97706', 8, -42, Math.PI / 2);
    this.spawnVehicleEntity('veh_world_dumper', 'dump_truck', 'Titan Quarry Dump Truck', '#ca8a04', -122, -82, Math.PI / 2);
    this.spawnVehicleEntity('veh_world_bus', 'bus', 'City Express Bus', '#b91c1c', 36, 16, Math.PI);
    this.spawnVehicleEntity('veh_world_tractor', 'tractor', 'Kisan Swaraj Tractor', '#2563eb', -102, 20, Math.PI / 2);
    this.spawnVehicleEntity('veh_world_rocket', 'rocket_car', 'Vajra-X Rocket Interceptor', '#7c3aed', 18, -82, Math.PI);

    // Air Vehicles stationed at Indrapur International Airport & Helipad
    this.spawnVehicleEntity('veh_world_heli', 'helicopter', 'Garuda Sky Helicopter', '#0284c7', 164, -26, -Math.PI / 2);
    this.spawnVehicleEntity('veh_world_jet', 'private_plane', 'Indra Executive Private Jet', '#f8fafc', 182, -102, 0);
    this.spawnVehicleEntity('veh_world_airliner', 'airliner', 'Air Indrapur 787 Airliner', '#e2e8f0', 198, -124, 0);

    // Civilian AI Traffic cruising realistically along roads and across river bridges
    const trafficRoutes: { type: PlayableVehicleType; name: string; color: string; route: [number, number][] }[] = [
      {
        type: 'car',
        name: 'Traffic Sedan',
        color: '#2563eb',
        route: [[-48, -48], [140, -48], [140, 0], [-48, 0]],
      },
      {
        type: 'autorickshaw',
        name: 'City Auto Traffic',
        color: '#1f7a3e',
        route: [[0, -44], [0, 74], [-52, 74], [-52, -44]],
      },
      {
        type: 'suv',
        name: 'Highway SUV',
        color: '#475569',
        route: [[140, -48], [140, 74], [66, 74], [66, -48]],
      },
      {
        type: 'scooter',
        name: 'Bazaar Scooter',
        color: '#ec4899',
        route: [[-52, 70], [-52, -44], [0, -44], [0, 70]],
      },
      {
        type: 'truck',
        name: 'Freight Hauler',
        color: '#d97706',
        route: [[-112, -48], [140, -48], [140, 74], [-112, 74]],
      },
      {
        type: 'sports_car',
        name: 'Downtown Coupe',
        color: '#eab308',
        route: [[0, -104], [66, -104], [66, 0], [0, 0]],
      },
    ];
    trafficRoutes.forEach((tr, idx) => {
      const [sx, sz] = tr.route[0];
      const ent = this.spawnVehicleEntity(`traffic_${idx}`, tr.type, tr.name, tr.color, sx, sz, 0);
      ent.isTraffic = true;
      ent.trafficRoute = tr.route;
      ent.trafficWpIdx = 1;
    });

    // Police Fleet: 2 Patrol Cruisers, 1 Fast Police Motorcycle, and 1 Police Helicopter!
    this.spawnVehicleEntity('police_1', 'police', 'Kotwali Police Patrol', '#f3f4f6', -18, -48, Math.PI / 2, true, 0, 52);
    this.spawnVehicleEntity('police_2', 'police', 'Bridge Highway Patrol', '#f3f4f6', 66, -12, 0, true, Math.PI, 68);
    this.spawnVehicleEntity('police_moto_1', 'police_moto', 'Traffic Interceptor Bike', '#f8fafc', 18, -50, Math.PI, true, 1.5, 44);
    const heli = this.spawnVehicleEntity('police_heli_1', 'police_heli', 'Indra Police Air Unit', '#1e293b', -22, -64, 0, true, 0, 70);
    heli.y = 26;
    heli.mesh.group.position.y = 26;

    // 3D Emergency Ambulance stationed at Civil Medical Hospital (dispatches automatically to knocked-out NPCs!)
    const amb = this.spawnVehicleEntity('ambulance_1', 'ambulance', 'Indrapur 108 Ambulance', '#f8fafc', -32, 54, Math.PI / 2, false);
    amb.isAmbulance = true;
    amb.ambulanceTargetNpcId = null;

    // Outer 5x State vehicles (Ujjainpur, Sanchi, Riverbend, Spaceport)
    this.spawnVehicleEntity('veh_ujjainpur_suv', 'suv', 'Ujjainpur Safari 4x4', '#d97706', -345, -238, 0);
    this.spawnVehicleEntity('veh_riverbend_tractor', 'tractor', 'Riverbend Farm Tractor', '#16a34a', -366, 258, Math.PI / 2);
    this.spawnVehicleEntity('veh_spaceport_car', 'sports_car', 'ISRA Crew Coupe', '#0ea5e9', 388, 222, -Math.PI / 2);
    // Mountain road trail SUV at Vindhya Foothills
    this.spawnVehicleEntity('veh_vindhya_4x4', 'suv', 'Vindhya Summit 4x4', '#15803d', -6, -326, Math.PI);

    // v5: Full Maritime Fleet moored at all 4 Mainland Harbours + all 9 Ocean Islands!
    const getBerth = (p: (typeof PORT_DEFS)[number], dist = 42, lat = 0) => {
      const seaYaw = p.regionId === 'mainland' ? p.dockYaw : p.dockYaw + Math.PI;
      const sx = p.x + Math.sin(seaYaw) * dist + Math.cos(seaYaw) * lat;
      const sz = p.z + Math.cos(seaYaw) * dist - Math.sin(seaYaw) * lat;
      return { x: sx, z: sz, yaw: seaYaw };
    };

    const southPort = PORT_DEFS.find((p) => p.id === 'port_main_south');
    if (southPort) {
      const b1 = getBerth(southPort, 42, -12);
      const b2 = getBerth(southPort, 46, 14);
      const b3 = getBerth(southPort, 54, 34);
      this.spawnVehicleEntity('veh_boat_south_motor', 'motorboat', 'Coastal Motorboat', '#0284c7', b1.x, b1.z, b1.yaw);
      this.spawnVehicleEntity('veh_boat_south_speed', 'speedboat', 'Kaveri Turbo Speedboat', '#dc2626', b2.x, b2.z, b2.yaw);
      this.spawnVehicleEntity('veh_boat_south_yacht', 'yacht', 'Indra Luxury Yacht', '#f8fafc', b3.x, b3.z, b3.yaw);
    }
    const northPort = PORT_DEFS.find((p) => p.id === 'port_main_north');
    if (northPort) {
      const b1 = getBerth(northPort, 44, -14);
      const b2 = getBerth(northPort, 42, 14);
      this.spawnVehicleEntity('veh_boat_north_fishing', 'fishing_boat', 'Sagar Fishing Trawler', '#1d4ed8', b1.x, b1.z, b1.yaw);
      this.spawnVehicleEntity('veh_boat_north_motor', 'motorboat', 'Northern Explorer Boat', '#0ea5e9', b2.x, b2.z, b2.yaw);
    }
    const eastPort = PORT_DEFS.find((p) => p.id === 'port_main_east');
    if (eastPort) {
      const b1 = getBerth(eastPort, 44, -16);
      const b2 = getBerth(eastPort, 54, 22);
      this.spawnVehicleEntity('veh_boat_east_ferry', 'ferry', 'Indrapur Passenger Ferry', '#f59e0b', b1.x, b1.z, b1.yaw);
      this.spawnVehicleEntity('veh_boat_east_cargo', 'cargo_ship', 'Bharat Cargo Freighter', '#991b1b', b2.x, b2.z, b2.yaw);
    }
    const westPort = PORT_DEFS.find((p) => p.id === 'port_main_west');
    if (westPort) {
      const b1 = getBerth(westPort, 56, 22);
      const b2 = getBerth(westPort, 42, -14);
      this.spawnVehicleEntity('veh_boat_west_cruise', 'cruise_ship', 'Samrat Ocean Cruise Liner', '#f1f5f9', b1.x, b1.z, b1.yaw);
      this.spawnVehicleEntity('veh_boat_west_speed', 'speedboat', 'Sahyadri Jet Speedboat', '#ef4444', b2.x, b2.z, b2.yaw);
    }

    // Moored boats at every single visitable island port so players can freely sail between any islands
    const islandBoatTypes: PlayableVehicleType[] = ['motorboat', 'speedboat', 'fishing_boat', 'ferry', 'yacht'];
    PORT_DEFS.filter((p) => p.regionId !== 'mainland').forEach((p, idx) => {
      const bType = p.islandId === 'isl_mahasagar_grand' ? 'yacht' : islandBoatTypes[idx % islandBoatTypes.length];
      const spec = VEHICLE_CATALOG.find((v) => v.type === bType);
      const berth = getBerth(p, 40, 12);
      this.spawnVehicleEntity(
        `veh_port_${p.id}`,
        bType,
        `${spec?.name || 'Island Boat'} (${p.name.split(' ')[0]})`,
        spec?.defaultColor || '#0284c7',
        berth.x,
        berth.z,
        berth.yaw
      );
    });

    // Island street vehicles on Mahasagar Grand Island & major hub islands
    this.spawnVehicleEntity('veh_grand_island_coupe', 'sports_car', 'Mahasagar Grand Coupe', '#f59e0b', 1020 + 28, 980 - 24, 0);
    this.spawnVehicleEntity('veh_grand_island_heli', 'helicopter', 'Mahasagar Island Heli', '#0ea5e9', 1020 + 134, 980 - 38, -Math.PI / 2);
    this.spawnVehicleEntity('veh_kaveri_suv', 'suv', 'Kaveri Island 4x4', '#334155', -260 + 26, -1040 + 14, Math.PI / 2);
    this.spawnVehicleEntity('veh_surya_car', 'luxury_car', 'Surya Resort Convertible', '#f8fafc', 210 + 24, 1080 - 18, 0);

    // 2 Coast Guard Patrol Vessels enforcing maritime law across the 5 Ocean Regions
    this.spawnVehicleEntity('coast_guard_north', 'coast_guard', 'Indian Coast Guard CG-01', '#f8fafc', -120, -760, Math.PI / 2, true, 0.4, 760);
    this.spawnVehicleEntity('coast_guard_south', 'coast_guard', 'Indian Coast Guard CG-02', '#f8fafc', 420, 740, -Math.PI / 4, true, 2.8, 790);

    // 2 Ambient AI Ocean Vessels cruising real shipping lanes between Mainland & Islands
    const oceanFerry = this.spawnVehicleEntity('ocean_traffic_ferry', 'ferry', 'Mahasagar Express Ferry', '#f59e0b', 380, 680, 0.7);
    oceanFerry.isTraffic = true;
    oceanFerry.trafficRoute = [[80, 660], [520, 720], [740, 820], [420, 920], [210, 840]];
    oceanFerry.trafficWpIdx = 1;

    const oceanCargo = this.spawnVehicleEntity('ocean_traffic_cargo', 'cargo_ship', 'Loha Line Freighter', '#991b1b', 740, -240, 0);
    oceanCargo.isTraffic = true;
    oceanCargo.trafficRoute = [[680, -320], [820, -140], [780, 260], [660, 40]];
    oceanCargo.trafficWpIdx = 1;
  }

  public spawnVehicleEntity(
    id: string,
    type: VehicleType,
    name: string,
    color: string,
    x: number,
    z: number,
    yaw: number,
    isPolice = false,
    patrolAngle = 0,
    patrolRadius = 52
  ): WorldVehicleEntity {
    const existing = this.vehicles.find((v) => v.id === id);
    if (existing) {
      this.scene.remove(existing.mesh.group);
      this.vehicles = this.vehicles.filter((v) => v.id !== id);
    }

    const spec = VEHICLE_CATALOG.find((v) => v.type === type);
    const isBoatType =
      type === 'motorboat' ||
      type === 'fishing_boat' ||
      type === 'speedboat' ||
      type === 'ferry' ||
      type === 'cargo_ship' ||
      type === 'yacht' ||
      type === 'coast_guard' ||
      type === 'cruise_ship';
    const category: VehicleCategory =
      type === 'helicopter' || type === 'private_plane' || type === 'airliner' || type === 'police_heli'
        ? 'air'
        : type === 'rocket_car'
          ? 'rocket'
          : isBoatType
            ? 'boat'
            : 'ground';

    const mesh = createVehicleModel(type, color, this.textures);
    const gy = category === 'boat' ? WATER_SURFACE_Y : groundHeightAt(x, z);
    mesh.group.position.set(x, gy, z);
    mesh.group.rotation.y = yaw;
    this.scene.add(mesh.group);

    const entity: WorldVehicleEntity = {
      id,
      type,
      category,
      name,
      color,
      mesh,
      x,
      y: gy,
      z,
      vx: 0,
      vz: 0,
      vy: 0,
      yaw,
      pitch: 0,
      roll: 0,
      speed: 0,
      steerAngle: 0,
      maxSpeed: isPolice ? (type === 'police_moto' ? 35 : type === 'police_heli' ? 40 : 30) : spec?.maxSpeed || 28,
      acceleration: isPolice ? 22 : spec?.acceleration || 18,
      handling: isPolice ? 2.7 : spec?.handling || 2.4,
      mass: isPolice ? (type === 'police_moto' ? 0.8 : 1.9) : spec?.mass || 1.5,
      buoyancy: spec?.buoyancy || 0.5,
      health: 100,
      submerged: 0,
      sunk: false,
      isPolice,
      patrolAngle,
      patrolRadius,
      homeX: x,
      homeZ: z,
    };
    this.vehicles.push(entity);
    return entity;
  }

  private spawnNpcsAndCompanions(savedNpcFriends: string[]) {
    // 32 diverse male & female NPCs across ages, clothes, personalities, and all expanded districts
    const npcTemplates: {
      name: string;
      role: string;
      gender: 'male' | 'female';
      ageGroup: AgeGroup;
      personality: NpcPersonality;
      route: [number, number][];
      color: string;
      secondary: string;
      hair: CharacterAppearance['hairStyle'];
      outfit: string;
      greets: string[];
      tier: 0 | 1 | 2;
    }[] = [
      {
        name: 'Ramesh Chaiwala',
        role: 'Bazaar Tea Vendor',
        gender: 'male',
        ageGroup: 'adult',
        personality: 'Cheerful',
        route: [[-24, 10], [-24, -14], [-10, -14], [-10, 10]],
        color: '#d97706',
        secondary: '#f5ead6',
        hair: 'short',
        outfit: 'kurta_saffron',
        greets: ['Garama-garam Adrak Chai & Poha ready at Shahi Dhaba!', 'Cross Central Bridge east to see the new Airport!'],
        tier: 0,
      },
      {
        name: 'Sunita Devi',
        role: 'Sarafa Shopper',
        gender: 'female',
        ageGroup: 'adult',
        personality: 'Friendly',
        route: [[-16, -24], [-44, -24], [-44, -8], [-16, -8]],
        color: '#be185d',
        secondary: '#facc15',
        hair: 'bun',
        outfit: 'banarasi_silk',
        greets: ['Sarafa Bazaar lights up so beautifully in the evening!', 'Have you seen the skyscrapers up in Downtown?'],
        tier: 0,
      },
      {
        name: 'Vikram Singh',
        role: 'Station Porter',
        gender: 'male',
        ageGroup: 'adult',
        personality: 'Streetwise',
        route: [[26, 22], [58, 22], [58, 8], [26, 8]],
        color: '#b91c1c',
        secondary: '#e5e7eb',
        hair: 'turban',
        outfit: 'kurta_saffron',
        greets: ['Express train from Mumbai just pulled into Platform 1!', 'Watch the traffic on Riverfront Promenade!'],
        tier: 0,
      },
      {
        name: 'Ananya Patel',
        role: 'Mall Stylist',
        gender: 'female',
        ageGroup: 'youth',
        personality: 'Cheerful',
        route: [[24, -18], [56, -18], [56, -42], [24, -42]],
        color: '#0f766e',
        secondary: '#fde68a',
        hair: 'wavy',
        outfit: 'casual_denim',
        greets: ['New festive kurtas and jackets just arrived at Central Mall!', 'Want to hang out and explore the city?'],
        tier: 0,
      },
      {
        name: 'Harish Kisan',
        role: 'Krishi Village Farmer',
        gender: 'male',
        ageGroup: 'elder',
        personality: 'Friendly',
        route: [[-102, 22], [-102, -4], [-86, -4], [-86, 22]],
        color: '#ca8a04',
        secondary: '#f5f5f4',
        hair: 'turban',
        outfit: 'kurta_saffron',
        greets: ['Good monsoon rain means a bumper wheat harvest this season.', 'Take the Swaraj tractor for a spin anytime!'],
        tier: 0,
      },
      {
        name: 'Inspector Deshmukh',
        role: 'Kotwali Constable',
        gender: 'male',
        ageGroup: 'adult',
        personality: 'Busy',
        route: [[-14, -42], [14, -42], [14, -52], [-14, -52]],
        color: '#b48a4e',
        secondary: '#785a2f',
        hair: 'short',
        outfit: 'indore_blazer',
        greets: ['Drive safely across Rajwada Chowk and the bridges, citizen.', 'Our chopper patrols overhead during high-speed chases.'],
        tier: 0,
      },
      {
        name: 'Kavya Nair',
        role: 'Downtown Architect',
        gender: 'female',
        ageGroup: 'adult',
        personality: 'Busy',
        route: [[16, -96], [52, -96], [52, -112], [16, -112]],
        color: '#1e3a8a',
        secondary: '#e2e8f0',
        hair: 'wavy',
        outfit: 'indore_blazer',
        greets: ['Indra Sky Tower stands over 50 meters above Downtown!', 'Look for the futuristic Vajra-X Rocket Car near the Parking Deck.'],
        tier: 0,
      },
      {
        name: 'Rohan Malhotra',
        role: 'Airport Flight Crew',
        gender: 'male',
        ageGroup: 'youth',
        personality: 'Cheerful',
        route: [[148, -42], [176, -42], [176, -68], [148, -68]],
        color: '#0369a1',
        secondary: '#f8fafc',
        hair: 'short',
        outfit: 'indore_blazer',
        greets: ['The Garuda Helicopter is fueled on the helipad and the 787 Airliner is on the runway!', 'Clear skies for flying over Indrapur today!'],
        tier: 0,
      },
      {
        name: 'Neha Kulkarni',
        role: 'Riverfront Jogger',
        gender: 'female',
        ageGroup: 'youth',
        personality: 'Cheerful',
        route: [[72, -32], [72, 40], [64, 40], [64, -32]],
        color: '#db2777',
        secondary: '#1e293b',
        hair: 'braid',
        outfit: 'casual_denim',
        greets: ['You can swim right across the Narmada River from the Ghat!', 'Just be careful not to drive your car into deep water!'],
        tier: 0,
      },
      {
        name: 'Dada Govind',
        role: 'Park Elder',
        gender: 'male',
        ageGroup: 'elder',
        personality: 'Friendly',
        route: [[-10, 38], [10, 38], [10, 56], [-10, 56]],
        color: '#e7e2d8',
        secondary: '#d6d3d1',
        hair: 'short',
        outfit: 'kurta_saffron',
        greets: ['Morning walks in Bhopal Lake Park keep the spirit young.', 'Always happy to give directions to young travelers.'],
        tier: 0,
      },
      {
        name: 'Suresh Dockmaster',
        role: 'Port Crane Operator',
        gender: 'male',
        ageGroup: 'adult',
        personality: 'Streetwise',
        route: [[142, 66], [166, 66], [166, 98], [142, 98]],
        color: '#ea580c',
        secondary: '#334155',
        hair: 'short',
        outfit: 'mumbai_street',
        greets: ['Containers arrive daily at Narmada Cargo Port.', 'Saw a gleaming red Agni Supercar parked near the docks earlier!'],
        tier: 0,
      },
      {
        name: 'Pooja Verma',
        role: 'College Student',
        gender: 'female',
        ageGroup: 'youth',
        personality: 'Friendly',
        route: [[-10, 14], [10, 14], [10, 28], [-10, 28]],
        color: '#7c3aed',
        secondary: '#f1f5f9',
        hair: 'wavy',
        outfit: 'casual_denim',
        greets: ['Hey! Love the vibe around Rajwada Chowk today.', 'Need directions to the Airport, Downtown, or Cargo Port?'],
        tier: 0,
      },
      // Tier 1 (Medium density: 22 total)
      {
        name: 'Arjun Mehta',
        role: 'Tech Analyst',
        gender: 'male',
        ageGroup: 'adult',
        personality: 'Busy',
        route: [[-12, -96], [-46, -96], [-46, -114], [-12, -114]],
        color: '#334155',
        secondary: '#94a3b8',
        hair: 'short',
        outfit: 'indore_blazer',
        greets: ['Downtown Financial Core is booming this quarter.', 'Check the North Express Tunnel if you want a fast route.'],
        tier: 1,
      },
      {
        name: 'Lakshmi Amma',
        role: 'Flower Seller',
        gender: 'female',
        ageGroup: 'elder',
        personality: 'Cheerful',
        route: [[70, 10], [78, 10], [78, 34], [70, 34]],
        color: '#f59e0b',
        secondary: '#b91c1c',
        hair: 'bun',
        outfit: 'banarasi_silk',
        greets: ['Fresh marigold garlands for Narmada River Ghat!', 'May your journeys across Indrapur be safe and prosperous.'],
        tier: 1,
      },
      {
        name: 'Imran Khan',
        role: 'Industrial Foreman',
        gender: 'male',
        ageGroup: 'adult',
        personality: 'Streetwise',
        route: [[-122, -72], [-152, -72], [-152, -92], [-122, -92]],
        color: '#475569',
        secondary: '#eab308',
        hair: 'short',
        outfit: 'mumbai_street',
        greets: ['Heavy Dump Trucks roll out of Bharat Works all day.', 'Watch your mirrors in the Industrial Zone!'],
        tier: 1,
      },
      {
        name: 'Riya Kapoor',
        role: 'Suburb Resident',
        gender: 'female',
        ageGroup: 'adult',
        personality: 'Friendly',
        route: [[-110, 96], [-142, 96], [-142, 126], [-110, 126]],
        color: '#059669',
        secondary: '#fef3c7',
        hair: 'braid',
        outfit: 'banarasi_silk',
        greets: ['Greenview Suburbs is so peaceful compared to the Bazaar.', 'Take the 4x4 SUV out to Aravalli Countryside!'],
        tier: 1,
      },
      {
        name: 'Deepak Sharma',
        role: 'Taxi Driver',
        gender: 'male',
        ageGroup: 'adult',
        personality: 'Streetwise',
        route: [[12, 8], [40, 8], [40, -10], [12, -10]],
        color: '#2563eb',
        secondary: '#e2e8f0',
        hair: 'short',
        outfit: 'casual_denim',
        greets: ['Airport fares pay huge bonuses if you beat the traffic!', 'Use the bridges at North, Central, and South roads.'],
        tier: 1,
      },
      {
        name: 'Shruti Rao',
        role: 'Medical Intern',
        gender: 'female',
        ageGroup: 'youth',
        personality: 'Friendly',
        route: [[-34, 42], [-58, 42], [-58, 66], [-34, 66]],
        color: '#f8fafc',
        secondary: '#0f766e',
        hair: 'bun',
        outfit: 'indore_blazer',
        greets: ['Civil Hospital is open 24/7 whenever you need rest.', 'Stay hydrated when swimming in Narmada River!'],
        tier: 1,
      },
      {
        name: 'Manoj Tiwari',
        role: 'Street Musician',
        gender: 'male',
        ageGroup: 'youth',
        personality: 'Cheerful',
        route: [[-16, 16], [-34, 16], [-34, 30], [-16, 30]],
        color: '#9333ea',
        secondary: '#fde047',
        hair: 'wavy',
        outfit: 'kurta_saffron',
        greets: ['Tuning up for an evening session outside Shahi Dhaba!', 'Have you tried all 4 stations on the IndraPhone Radio?'],
        tier: 1,
      },
      {
        name: 'Farah Siddiqui',
        role: 'Gallery Curator',
        gender: 'female',
        ageGroup: 'adult',
        personality: 'Friendly',
        route: [[20, 108], [42, 108], [42, 134], [20, 134]],
        color: '#be123c',
        secondary: '#fde68a',
        hair: 'wavy',
        outfit: 'banarasi_silk',
        greets: ['Riverview Galleria hosts Indrapur art and fashion shows.', 'Snap a 3D photo with your IndraPhone Camera!'],
        tier: 1,
      },
      {
        name: 'Karan Gill',
        role: 'Bike Enthusiast',
        gender: 'male',
        ageGroup: 'youth',
        personality: 'Streetwise',
        route: [[-8, -28], [22, -28], [22, -46], [-8, -46]],
        color: '#18181b',
        secondary: '#ef4444',
        hair: 'short',
        outfit: 'mumbai_street',
        greets: ['Royal Bullet 350 sounds awesome echoing through the Express Tunnel.', 'Challenge me in the Rival Crew Rally anytime!'],
        tier: 1,
      },
      {
        name: 'Savita Joshi',
        role: 'School Teacher',
        gender: 'female',
        ageGroup: 'elder',
        personality: 'Friendly',
        route: [[-56, -42], [-82, -42], [-82, -62], [-56, -62]],
        color: '#0d9488',
        secondary: '#f5ead6',
        hair: 'bun',
        outfit: 'banarasi_silk',
        greets: ['Vidya Mandir students love watching airplanes take off across the river.', 'Good to see a respectful citizen in Shanti Nagar!'],
        tier: 1,
      },
      // Tier 2 (High density: 32 total)
      {
        name: 'Nikhil Bansal',
        role: 'Downtown Banker',
        gender: 'male',
        ageGroup: 'adult',
        personality: 'Busy',
        route: [[8, -118], [48, -118], [48, -138], [8, -138]],
        color: '#1e293b',
        secondary: '#e2e8f0',
        hair: 'short',
        outfit: 'indore_blazer',
        greets: ['Keep your earnings safe in Indrapur National Bank!', 'Business ownership pays daily profits straight to your account.'],
        tier: 2,
      },
      {
        name: 'Divya Menon',
        role: 'Marina Photographer',
        gender: 'female',
        ageGroup: 'youth',
        personality: 'Cheerful',
        route: [[136, 4], [168, 4], [168, 32], [136, 32]],
        color: '#0284c7',
        secondary: '#fef08a',
        hair: 'wavy',
        outfit: 'casual_denim',
        greets: ['East Marina Park has the best sunset view of the bridges!', 'Watch the clouds roll over the hills!'],
        tier: 2,
      },
      {
        name: 'Rajeshwari Bai',
        role: 'Haveli Caretaker',
        gender: 'female',
        ageGroup: 'elder',
        personality: 'Friendly',
        route: [[30, 52], [58, 52], [58, 76], [30, 76]],
        color: '#c2410c',
        secondary: '#fef3c7',
        hair: 'bun',
        outfit: 'banarasi_silk',
        greets: ['Jaipur Pink Haveli has the finest sandstone balconies in Indrapur.', 'Decorate your interiors through the Homes app!'],
        tier: 2,
      },
      {
        name: 'Sameer Qureshi',
        role: 'Courier Rider',
        gender: 'male',
        ageGroup: 'youth',
        personality: 'Streetwise',
        route: [[-48, -16], [-18, -16], [-18, 12], [-48, 12]],
        color: '#16a34a',
        secondary: '#f8fafc',
        hair: 'short',
        outfit: 'mumbai_street',
        greets: ['Zipping through bazaar traffic on a scooter beats everything.', 'Grab a delivery job if you want quick cash!'],
        tier: 2,
      },
      {
        name: 'Tanya Bose',
        role: 'Aviation Engineer',
        gender: 'female',
        ageGroup: 'adult',
        personality: 'Busy',
        route: [[152, -96], [182, -96], [182, -132], [152, -132]],
        color: '#0f766e',
        secondary: '#facc15',
        hair: 'braid',
        outfit: 'casual_denim',
        greets: ['Remember to build runway speed before pulling up in the Private Jet!', 'Helicopters can lift vertically right off the pad.'],
        tier: 2,
      },
      {
        name: 'Gopal Yadav',
        role: 'Countryside Rancher',
        gender: 'male',
        ageGroup: 'elder',
        personality: 'Friendly',
        route: [[-166, 12], [-192, 12], [-192, 40], [-166, 40]],
        color: '#a16207',
        secondary: '#f5ead6',
        hair: 'turban',
        outfit: 'kurta_saffron',
        greets: ['Out here by Aravalli hills the air is crisp and fresh.', 'Welcome to Krishi Countryside!'],
        tier: 2,
      },
      {
        name: 'Aditi Deshpande',
        role: 'Fitness Coach',
        gender: 'female',
        ageGroup: 'adult',
        personality: 'Cheerful',
        route: [[-16, 62], [18, 62], [18, 82], [-16, 82]],
        color: '#e11d48',
        secondary: '#1e293b',
        hair: 'wavy',
        outfit: 'casual_denim',
        greets: ['Sprinting and swimming across the Narmada River builds stamina!', 'Keep moving!'],
        tier: 2,
      },
      {
        name: 'Prakash Nair',
        role: 'Logistics Inspector',
        gender: 'male',
        ageGroup: 'adult',
        personality: 'Busy',
        route: [[132, 76], [164, 76], [164, 108], [132, 108]],
        color: '#1d4ed8',
        secondary: '#cbd5e1',
        hair: 'short',
        outfit: 'indore_blazer',
        greets: ['Cargo Port shipments connect straight to the South Bridge.', 'Heavy trucks have right of way here.'],
        tier: 2,
      },
      {
        name: 'Meenakshi Iyer',
        role: 'Boutique Owner',
        gender: 'female',
        ageGroup: 'adult',
        personality: 'Cheerful',
        route: [[18, -32], [44, -32], [44, -14], [18, -14]],
        color: '#a21caf',
        secondary: '#fde047',
        hair: 'bun',
        outfit: 'banarasi_silk',
        greets: ['Our silk collection at Mall Road is famous across Indrapur!', 'Stop by Style app to customize your outfit.'],
        tier: 2,
      },
      {
        name: 'Yashwant Rao',
        role: 'Bridge Guard',
        gender: 'male',
        ageGroup: 'elder',
        personality: 'Streetwise',
        route: [[78, -6], [78, 6], [126, 6], [126, -6]],
        color: '#3f6212',
        secondary: '#e5e7eb',
        hair: 'short',
        outfit: 'kurta_saffron',
        greets: ['Central Narmada Bridge links Old Indrapur to the Airport and Marina!', 'Enjoy the breeze over the river.'],
        tier: 2,
      },
    ];

    const bodyBuilds: BodyBuild[] = ['average', 'slim', 'athletic', 'broad'];
    const shopAnchors = [
      { x: -36, z: -16 },
      { x: 40, z: -26 },
      { x: 24, z: 112 },
      { x: -24, z: 10 },
    ];
    const diningAnchors = [
      { x: -34, z: 18 },
      { x: 42, z: -6 },
      { x: 148, z: 18 },
      { x: 0, z: 42 },
    ];
    const socialAnchors = [
      { x: 0, z: 18 },
      { x: 0, z: 44 },
      { x: 74, z: 22 },
      { x: 24, z: -88 },
    ];

    npcTemplates.forEach((cfg, idx) => {
      const id = `npc_${idx}`;
      const build = bodyBuilds[idx % bodyBuilds.length];
      const char = createCharacterModel(
        {
          gender: cfg.gender,
          skinTone: idx % 3 === 0 ? '#c68652' : idx % 3 === 1 ? '#b17445' : '#d2996a',
          hairStyle: cfg.hair,
          hairColor: '#1a1412',
          outfitId: cfg.outfit,
          primaryColor: cfg.color,
          secondaryColor: cfg.secondary,
          shoeColor: '#2d1e15',
          accessory: idx % 4 === 0 ? 'sunglasses' : idx % 5 === 0 ? 'watch' : 'none',
        },
        this.textures,
        cfg.ageGroup,
        build
      );
      const [sx, sz] = cfg.route[0];
      const [wx, wz] = cfg.route[Math.min(2, cfg.route.length - 1)];
      char.group.position.set(sx, groundHeightAt(sx, sz), sz);
      this.scene.add(char.group);

      const schedule: NpcScheduleProfile = {
        id,
        personality: cfg.personality,
        occupation: cfg.role,
        homePos: { x: sx, z: sz },
        workPos: { x: wx, z: wz },
        shopPos: shopAnchors[idx % shopAnchors.length],
        diningPos: diningAnchors[idx % diningAnchors.length],
        socialPos: socialAnchors[idx % socialAnchors.length],
        wakeHour: 5.5 + (idx % 4) * 0.5,
        workStartHour: 8.0 + (idx % 3) * 0.6,
        lunchHour: 12.2 + (idx % 4) * 0.4,
        workEndHour: 17.0 + (idx % 4) * 0.5,
        sleepHour: 22.0 + (idx % 3) * 0.5,
      };

      const isFriend = savedNpcFriends.includes(id);
      this.npcs.push({
        id,
        name: cfg.name,
        role: cfg.role,
        personality: cfg.personality,
        ageGroup: cfg.ageGroup,
        char,
        x: sx,
        z: sz,
        yaw: 0,
        speed: cfg.ageGroup === 'elder' ? 1.55 : cfg.ageGroup === 'youth' ? 2.65 : 2.15,
        waypointIdx: 1,
        route: cfg.route,
        walkPhase: idx * 0.9,
        greetLines: cfg.greets,
        affinity: isFriend ? 45 : 15,
        isFriend,
        following: false,
        waiting: false,
        chatsRemembered: 0,
        densityTier: cfg.tier,
        schedule,
        currentActivity: 'working',
      });
    });

    // Spawn 4 Named Companions in their districts
    INITIAL_COMPANIONS.forEach((c, cIdx) => {
      const char = createCharacterModel(c.appearance, this.textures, 'adult', cIdx % 2 === 0 ? 'athletic' : 'average');
      char.group.position.set(c.homeX, groundHeightAt(c.homeX, c.homeZ), c.homeZ);
      this.scene.add(char.group);
      this.companions.push({
        id: c.id,
        name: c.name,
        role: c.role,
        personality: c.personality,
        char,
        x: c.homeX,
        z: c.homeZ,
        yaw: 0,
        following: false,
        waiting: false,
        walkPhase: 0,
        chatsRemembered: 0,
      });
    });
  }

  private spawnHostileRivals() {
    const rivalDefs: {
      id: string;
      name: string;
      role: string;
      x: number;
      z: number;
      weaponId: WeaponId;
      primary: string;
      secondary: string;
      hp: number;
      reward: number;
      isBoxer?: boolean;
    }[] = [
      {
        id: 'rival_boxer_1',
        name: 'Rocky Pehalwan',
        role: 'Bazaar Boxing Challenger',
        x: -36,
        z: 18,
        weaponId: 'boxing_gloves',
        primary: '#b91c1c',
        secondary: '#18181b',
        hp: 110,
        reward: 650,
        isBoxer: true,
      },
      {
        id: 'rival_bazaar_1',
        name: 'Kalu Enforcer',
        role: 'Bazaar Syndicate Guard',
        x: -44,
        z: -20,
        weaponId: 'baseball_bat',
        primary: '#1f2937',
        secondary: '#ef4444',
        hp: 120,
        reward: 750,
      },
      {
        id: 'rival_industrial_1',
        name: 'Shankar Crusher',
        role: 'Iron Syndicate Bruiser',
        x: -124,
        z: -74,
        weaponId: 'pistol',
        primary: '#3f3f46',
        secondary: '#f97316',
        hp: 140,
        reward: 1100,
      },
      {
        id: 'rival_port_1',
        name: 'Raza Dock Boss',
        role: 'Port Cartel Striker',
        x: 146,
        z: 86,
        weaponId: 'shotgun',
        primary: '#1e1b4b',
        secondary: '#38bdf8',
        hp: 160,
        reward: 1350,
      },
      {
        id: 'rival_downtown_1',
        name: 'Vikrant Mercer',
        role: 'Downtown Rival Captain',
        x: 34,
        z: -116,
        weaponId: 'assault_rifle',
        primary: '#18181b',
        secondary: '#a855f7',
        hp: 180,
        reward: 1600,
      },
      {
        id: 'rival_airport_1',
        name: 'Zoya Viper',
        role: 'Aero Crew Sharpshooter',
        x: 162,
        z: -56,
        weaponId: 'pistol',
        primary: '#312e81',
        secondary: '#f43f5e',
        hp: 135,
        reward: 1200,
      },
    ];

    rivalDefs.forEach((r, idx) => {
      const char = createCharacterModel(
        {
          gender: idx === 5 ? 'female' : 'male',
          skinTone: idx % 2 === 0 ? '#b77b4c' : '#c98e5e',
          hairStyle: idx === 5 ? 'braid' : 'short',
          hairColor: '#151211',
          outfitId: 'mumbai_street',
          primaryColor: r.primary,
          secondaryColor: r.secondary,
          shoeColor: '#111827',
          accessory: 'sunglasses',
        },
        this.textures,
        'adult'
      );
      attachWeaponToCharacter(char, r.weaponId);
      char.armorVest.visible = r.hp >= 150;
      char.group.position.set(r.x, groundHeightAt(r.x, r.z), r.z);
      this.scene.add(char.group);

      this.hostiles.push({
        id: r.id,
        name: r.name,
        role: r.role,
        char,
        x: r.x,
        z: r.z,
        homeX: r.x,
        homeZ: r.z,
        yaw: 0,
        hp: r.hp,
        maxHp: r.hp,
        weaponId: r.weaponId,
        attackCooldown: 0.6,
        attackAnimTimer: 0,
        walkPhase: idx * 1.1,
        knockedOut: false,
        respawnTimer: 0,
        rewardCash: r.reward,
        isBoxer: r.isBoxer,
      });
    });
  }

  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const code = e.code;
    const wasHeld = this.keysHeld.has(code);
    this.keysHeld.add(code);

    if (this.screenState !== 'playing') return;

    if (!wasHeld) {
      if (code === 'Space' && !this.currentVehicle && !this.inWater) {
        this.jumpBufferTimer = 0.14;
      }
      if (code === 'KeyE') {
        this.triggerPrimaryInteract();
      }
      if (code === 'KeyF') {
        this.triggerVehicleToggle();
      }
      if (code === 'KeyV') {
        this.cycleCameraMode();
      }
      if (code === 'KeyC') {
        if (this.currentVehicle) {
          this.cycleCameraMode();
        } else {
          this.triggerDodge();
        }
      }
      if (code === 'KeyH') {
        this.triggerHorn();
      }
      if (code === 'KeyJ' && !this.currentVehicle) {
        this.triggerPrimaryAttack();
      }
      if (code === 'KeyK' && !this.currentVehicle) {
        this.triggerKick();
      }
      if (code === 'KeyB' && !this.currentVehicle) {
        this.setBlocking(true);
      }
      if (code === 'KeyR' && !this.currentVehicle) {
        this.triggerReload();
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keysHeld.delete(e.code);
    if (e.code === 'Space' && !this.inWater && this.playerVy > 2.2) {
      this.playerVy *= 0.48;
    }
    if (e.code === 'KeyB') {
      this.setBlocking(false);
    }
  };

  private onWindowBlur = () => {
    this.keysHeld.clear();
    this.mobileInput.accel = false;
    this.mobileInput.brake = false;
    this.mobileInput.handbrake = false;
    this.mobileInput.ascend = false;
    this.mobileInput.descend = false;
    this.mobileInput.boost = false;
    this.mobileInput.joyX = 0;
    this.mobileInput.joyY = 0;
    this.mobileInput.steer = 0;
    this.isBlocking = false;
    this.isDraggingCamera = false;
  };

  private onVisibilityChange = () => {
    if (document.hidden) this.onWindowBlur();
  };

  private onPointerDown = (e: PointerEvent) => {
    if (this.screenState !== 'playing') return;
    this.isDraggingCamera = true;
    this.dragPointerId = e.pointerId;
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;
    this.pointerDownX = e.clientX;
    this.pointerDownY = e.clientY;
    this.pointerDownTime = performance.now();
    soundEngine.unlock();
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.isDraggingCamera || e.pointerId !== this.dragPointerId) return;
    const dx = e.clientX - this.lastDragX;
    const dy = e.clientY - this.lastDragY;
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;

    this.camYaw -= dx * 0.0055;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0042, -0.18, 0.85);
  };

  private onPointerUp = (e: PointerEvent) => {
    if (e.pointerId === this.dragPointerId) {
      const moved = Math.hypot(e.clientX - this.pointerDownX, e.clientY - this.pointerDownY);
      const elapsed = performance.now() - this.pointerDownTime;
      if (
        e.button === 0 &&
        moved < 7 &&
        elapsed < 240 &&
        this.screenState === 'playing' &&
        !this.currentVehicle &&
        !this.insidePropertyId
      ) {
        this.triggerPrimaryAttack();
      }
      this.isDraggingCamera = false;
      this.dragPointerId = null;
    }
  };

  private handleResize() {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.renderer.render(this.scene, this.camera);
  }

  // ---- Public API for React UI ----

  public setScreenState(state: GameScreenState) {
    const prev = this.screenState;
    this.screenState = state;
    if (state === 'playing' && prev === 'title') {
      this.keysHeld.clear();
      this.camYaw = this.playerYaw;
      this.camPitch = 0.13;
      this.snapCameraToGameplay();
      this.renderer.render(this.scene, this.camera);
    }
    if (state !== 'playing') {
      this.onWindowBlur();
    }
  }

  public setMobileInput(patch: Partial<MobileInputState>) {
    Object.assign(this.mobileInput, patch);
  }

  public triggerJump() {
    if (this.screenState !== 'playing' || this.currentVehicle) return;
    if (this.inWater) {
      this.playerY = Math.min(WATER_SURFACE_Y - 0.85, this.playerY + 0.65);
      soundEngine.playSfx('splash', 0.8);
      return;
    }
    this.jumpBufferTimer = 0.14;
  }

  public toggleSit() {
    if (this.currentVehicle || this.inWater) return;
    this.isSitting = !this.isSitting;
    soundEngine.playSfx('interact');
    this.callbacks.onToast(this.isSitting ? 'Resting and catching your breath.' : 'Back on your feet.');
  }

  public triggerHorn() {
    if (!this.currentVehicle) return;
    if (this.currentVehicle.type === 'rocket_car') {
      soundEngine.playSfx('rocket');
    } else {
      soundEngine.playSfx('horn');
    }
    this.spawnBurst(this.currentVehicle.x, this.currentVehicle.y + 1.5, this.currentVehicle.z, 6);
    // Nearby pedestrians turn & react when honked at
    for (const n of this.npcs) {
      const d = Math.hypot(n.x - this.currentVehicle.x, n.z - this.currentVehicle.z);
      if (d < 10) {
        n.yaw = Math.atan2(this.currentVehicle.x - n.x, this.currentVehicle.z - n.z);
      }
    }
  }

  public cycleCameraMode(): CameraMode {
    if (this.currentVehicle) {
      this.cameraMode = this.cameraMode === 'vehicle' ? 'first_person' : 'vehicle';
    } else {
      this.cameraMode = this.cameraMode === 'third_person' ? 'first_person' : 'third_person';
    }
    this.callbacks.onToast(
      this.cameraMode === 'first_person'
        ? 'First-Person Camera'
        : this.cameraMode === 'vehicle'
          ? 'Vehicle Chase Camera'
          : 'Third-Person Camera'
    );
    return this.cameraMode;
  }

  public applyGraphicsQuality(quality: GraphicsQuality) {
    this.graphics = quality;
    const dpr = this.isSoftwareGl
      ? 1
      : quality === 'low'
        ? 1
        : quality === 'medium'
          ? Math.min(window.devicePixelRatio, 1.5)
          : Math.min(window.devicePixelRatio, 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && quality !== 'low';
    if (this.sunLight) {
      this.sunLight.castShadow = !this.isSoftwareGl && quality !== 'low';
    }
  }

  public applyPedestrianDensity(density: PedestrianDensity) {
    this.pedestrianDensity = density;
    const maxTier = density === 'low' ? 0 : density === 'medium' ? 1 : 2;
    for (const n of this.npcs) {
      n.char.group.visible = n.densityTier <= maxTier && !this.insidePropertyId;
    }
  }

  public setWeather(w: WeatherType) {
    this.weather = w;
    this.updateSkyAndLighting();
  }

  public setClock(hour: number, day?: number) {
    this.hour = ((hour % 24) + 24) % 24;
    if (day !== undefined) this.day = day;
    this.updateSkyAndLighting();
  }

  public updatePlayerAppearance(appearance: CharacterAppearance) {
    this.playerAppearance = { ...appearance };
    const wasVisible = this.playerChar.group.visible;
    this.scene.remove(this.playerChar.group);
    this.playerChar = createCharacterModel(this.playerAppearance, this.textures);
    this.playerChar.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerChar.group.rotation.y = this.playerYaw;
    this.playerChar.group.visible = wasVisible;
    this.playerChar.armorVest.visible = this.playerArmor > 0;
    this.playerChar.helmetMesh.visible = this.playerHelmet > 0;
    attachWeaponToCharacter(this.playerChar, this.equippedWeapon);
    this.scene.add(this.playerChar.group);
  }

  public syncPlayerProtection(armor: number, helmetDurability: number) {
    this.playerArmor = armor;
    this.playerHelmet = helmetDurability;
    this.playerChar.armorVest.visible = armor > 0;
    this.playerChar.helmetMesh.visible = helmetDurability > 0;
  }

  public syncEquippedWeapon(weaponId: WeaponId, ammoInClip: number, reserveAmmo: number, upgradeLevel = 1) {
    this.equippedWeapon = weaponId;
    this.ammoInClip = ammoInClip;
    this.reserveAmmo = reserveAmmo;
    this.weaponUpgradeLevel = upgradeLevel;
    this.reloadTimer = 0;
    attachWeaponToCharacter(this.playerChar, weaponId);
  }

  public triggerDamageFlash(intensity = 0.85) {
    this.damageFlash = Math.min(1, Math.max(this.damageFlash, intensity));
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.35);
  }

  public setBlocking(blocking: boolean) {
    if (this.currentVehicle || this.inWater) {
      this.isBlocking = false;
      return;
    }
    this.isBlocking = blocking;
  }

  public triggerDodge() {
    if (this.currentVehicle || this.inWater || this.spacePhase === 'space_flight') return;
    if (this.dodgeTimer > 0) {
      this.dodgeBufferTimer = 0.16;
      return;
    }
    this.dodgeBufferTimer = 0;
    this.dodgeTimer = 0.28;
    this.isSitting = false;
    this.isBlocking = false;
    this.stamina = Math.max(0, this.stamina - 12);
    // Sidestep perpendicular to camera facing
    const side = Math.random() > 0.5 ? 1 : -1;
    this.dodgeDirX = Math.cos(this.camYaw) * side;
    this.dodgeDirZ = -Math.sin(this.camYaw) * side;
    soundEngine.playSfx('jump', 0.85);
    this.spawnBurst(this.playerX, this.playerY + 0.3, this.playerZ, 5);
  }

  public triggerKick() {
    if (this.currentVehicle || this.inWater || this.spacePhase === 'space_flight') return;
    if (this.kickAnimTimer > 0.06) {
      this.kickBufferTimer = 0.16;
      return;
    }
    this.kickBufferTimer = 0;
    this.kickAnimTimer = 0.32;
    this.attackAnimTimer = 0;
    this.isSitting = false;
    this.isBlocking = false;
    this.stamina = Math.max(0, this.stamina - 8);
    this.playerYaw = this.camYaw;
    soundEngine.playSfx('kick', 1.1);
    this.applyMeleeHit(3.1, 26 + this.weaponUpgradeLevel * 5, 6.2);
  }

  public triggerReload() {
    const def = WEAPON_CATALOG.find((w) => w.id === this.equippedWeapon);
    if (!def || def.clipSize <= 0 || this.reloadTimer > 0) return;
    if (this.ammoInClip >= def.clipSize || this.reserveAmmo <= 0) return;
    this.reloadTimer = def.reloadSec;
    soundEngine.playSfx('reload');
    this.callbacks.onToast(`Reloading ${def.name}...`);
  }

  public triggerPrimaryAttack() {
    if (this.screenState !== 'playing' || this.currentVehicle || this.inWater || this.spacePhase === 'space_flight') return;
    if (this.reloadTimer > 0) return;
    if (this.fireCooldown > 0) {
      this.attackBufferTimer = 0.16;
      return;
    }

    const def = WEAPON_CATALOG.find((w) => w.id === this.equippedWeapon);
    if (!def) return;

    if (def.isSuperweapon) {
      this.triggerNarmadaBomb();
      return;
    }

    // Align player forward with camera aim direction & clear conflicting poses
    this.attackBufferTimer = 0;
    this.playerYaw = this.camYaw;
    this.isSitting = false;
    this.isBlocking = false;
    this.kickAnimTimer = 0;

    if (def.category === 'melee') {
      // Smooth 3-hit street boxing combo (Jab -> Cross -> Heavy Hook) with zero animation lock!
      this.punchComboStep = (this.punchComboStep + 1) % 3;
      this.comboResetTimer = 1.25;
      this.fireCooldown = Math.max(0.22, def.fireRateSec * 0.78);
      this.attackAnimTimer = 0.24;
      this.stamina = Math.max(0, this.stamina - 5);
    } else {
      this.fireCooldown = def.fireRateSec;
      this.attackAnimTimer = Math.min(0.28, Math.max(0.14, def.fireRateSec * 0.85));
    }

    const dmgScale = 1 + (this.weaponUpgradeLevel - 1) * 0.2;
    const comboMult = def.category === 'melee' && this.punchComboStep === 2 ? 1.35 : 1.0;
    const damage = Math.round(def.damage * dmgScale * comboMult);

    if (def.category === 'melee') {
      soundEngine.playSfx('punch', def.id === 'baseball_bat' || this.punchComboStep === 2 ? 1.25 : 1.0);
      this.applyMeleeHit(def.range, damage, def.id === 'baseball_bat' ? 5.2 : this.punchComboStep === 2 ? 4.8 : 3.2);
      return;
    }

    // Check ammo for firearms & throwables
    if (def.clipSize > 0) {
      if (this.ammoInClip <= 0) {
        if (this.reserveAmmo > 0) {
          this.triggerReload();
        } else {
          this.callbacks.onToast(`Out of ammo for ${def.name}! Buy ammo in Weapons app.`);
        }
        return;
      }
      this.ammoInClip -= 1;
      this.callbacks.onWeaponAmmoChanged(def.id, this.ammoInClip, this.reserveAmmo);
      if (this.ammoInClip === 0 && this.reserveAmmo > 0) {
        this.triggerReload();
      }
    }

    const fwdX = Math.sin(this.camYaw);
    const fwdZ = Math.cos(this.camYaw);
    const muzzleX = this.playerX + fwdX * 0.9;
    const muzzleY = this.playerY + 1.42;
    const muzzleZ = this.playerZ + fwdZ * 0.9;

    // Throwables & Rocket Launcher spawn 3D physical projectiles
    if (def.id === 'rocket_launcher' || def.id === 'grenade' || def.id === 'smoke_grenade') {
      const isRocket = def.id === 'rocket_launcher';
      soundEngine.playSfx(isRocket ? 'rocket' : def.isSmoke ? 'smoke' : 'punch', 1.1);
      const projGeo = isRocket
        ? new THREE.CylinderGeometry(0.11, 0.11, 0.65, 8)
        : new THREE.SphereGeometry(0.16, 10, 10);
      const projMat = new THREE.MeshStandardMaterial({
        color: isRocket ? '#ef4444' : def.isSmoke ? '#cbd5e1' : '#365314',
        emissive: isRocket ? '#f97316' : '#000000',
        emissiveIntensity: isRocket ? 1.5 : 0,
      });
      const mesh = new THREE.Mesh(projGeo, projMat);
      mesh.position.set(muzzleX, muzzleY, muzzleZ);
      this.scene.add(mesh);

      const speed = isRocket ? 34 : 17;
      this.activeProjectiles.push({
        mesh,
        x: muzzleX,
        y: muzzleY,
        z: muzzleZ,
        vx: fwdX * speed,
        vy: isRocket ? -Math.sin(this.camPitch) * 14 + 1.2 : 6.4 - Math.sin(this.camPitch) * 6,
        vz: fwdZ * speed,
        gravity: isRocket ? 0.8 : 15.5,
        life: 0,
        maxLife: isRocket ? 2.4 : 1.75,
        radius: def.explosiveRadius || 8,
        damage,
        isSmoke: Boolean(def.isSmoke),
      });
      this.cameraTrauma = Math.min(1, this.cameraTrauma + (isRocket ? 0.35 : 0.12));
      return;
    }

    // Hitscan Firearms & Surya Plasma Pulse Blaster
    const sfxKind =
      def.id === 'pistol'
        ? 'pistol'
        : def.id === 'shotgun'
          ? 'shotgun'
          : def.id === 'sniper_rifle'
            ? 'sniper'
            : def.id === 'plasma_blaster'
              ? 'plasma'
              : 'rifle';
    soundEngine.playSfx(sfxKind, 1.0);
    this.cameraTrauma = Math.min(1, this.cameraTrauma + (def.id === 'shotgun' || def.id === 'sniper_rifle' ? 0.25 : 0.1));

    const pellets = def.id === 'shotgun' ? 4 : 1;
    const tracerColor = def.id === 'plasma_blaster' ? 0x22d3ee : 0xfef08a;

    for (let p = 0; p < pellets; p++) {
      const spread = def.id === 'shotgun' ? (Math.random() - 0.5) * 0.18 : def.id === 'machine_gun' ? (Math.random() - 0.5) * 0.06 : 0;
      const shotYaw = this.camYaw + spread;
      const sx = Math.sin(shotYaw);
      const sz = Math.cos(shotYaw);
      let hitDist = Math.min(def.range, 68);
      let hitHostile: HostileEntity | null = null;

      // Check hostile hits along forward cone
      for (const h of this.hostiles) {
        if (h.knockedOut) continue;
        const dx = h.x - this.playerX;
        const dz = h.z - this.playerZ;
        const proj = dx * sx + dz * sz;
        if (proj <= 0.5 || proj >= hitDist) continue;
        const perp = Math.abs(dx * sz - dz * sx);
        if (perp < 1.35) {
          hitDist = proj;
          hitHostile = h;
        }
      }

      // Check vehicle hits
      let hitVehicle: WorldVehicleEntity | null = null;
      if (!hitHostile) {
        for (const v of this.vehicles) {
          if (v.category === 'air' && v.y > 6) continue;
          const dx = v.x - this.playerX;
          const dz = v.z - this.playerZ;
          const proj = dx * sx + dz * sz;
          if (proj <= 1.2 || proj >= hitDist) continue;
          const perp = Math.abs(dx * sz - dz * sx);
          if (perp < v.mesh.radius * 0.95) {
            hitDist = proj;
            hitVehicle = v;
          }
        }
      }

      // Spawn glowing 3D tracer beam
      const beamLen = Math.max(2, hitDist);
      const beamGeo = new THREE.CylinderGeometry(
        def.id === 'plasma_blaster' ? 0.08 : 0.035,
        def.id === 'plasma_blaster' ? 0.08 : 0.035,
        beamLen,
        6
      );
      beamGeo.rotateX(Math.PI / 2);
      const beamMat = new THREE.MeshBasicMaterial({
        color: tracerColor,
        transparent: true,
        opacity: 0.9,
      });
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(muzzleX + sx * (beamLen * 0.5), muzzleY - Math.sin(this.camPitch) * (beamLen * 0.14), muzzleZ + sz * (beamLen * 0.5));
      beam.rotation.y = shotYaw;
      this.scene.add(beam);
      this.activeEffects.push({
        mesh: beam,
        life: 0,
        maxLife: def.id === 'plasma_blaster' ? 0.18 : 0.11,
        startScale: 1,
        endScale: 0.4,
        fadeOpacity: 0.9,
      });

      if (hitHostile) {
        this.damageHostile(hitHostile, Math.round(damage / pellets), sx * 2.5, sz * 2.5);
      } else if (hitVehicle) {
        this.spawnBurst(hitVehicle.x, hitVehicle.y + 1.1, hitVehicle.z, 6);
        hitVehicle.health = Math.max(0, hitVehicle.health - Math.round((damage / pellets) * 0.75));
        if (hitVehicle.isPolice) {
          this.raiseWantedOffense(2);
          this.callbacks.onToast('Police under fire! Wanted level escalated!');
        } else if (this.wantedLevel === 0) {
          this.raiseWantedOffense(1);
        }
        if (hitVehicle.health <= 0 && !hitVehicle.sunk) {
          this.triggerExplosion(hitVehicle.x, hitVehicle.y + 0.8, hitVehicle.z, 8.5, 90, false);
        }
      }
    }
  }

  public triggerNarmadaBomb() {
    if (this.narmadaCountdown > 0 || this.insidePropertyId) return;
    this.narmadaCountdown = 3.0;
    soundEngine.playSfx('narmada_siren', 1.3);
    this.cameraTrauma = 0.45;
    this.callbacks.onToast('NARMADA PULSE SUPERWEAPON ACTIVATING — 3 SECONDS!');
  }

  public rebuildAllDestroyedStructures() {
    let restored = 0;
    for (const d of this.destructibles) {
      if (d.collapsed || d.health < d.maxHealth) {
        d.health = d.maxHealth;
        d.collapsed = false;
        d.collapseProgress = 0;
        d.group.position.y = 0;
        d.group.rotation.set(0, 0, 0);
        d.group.scale.set(1, 1, 1);
        restored += 1;
      }
    }
    for (const v of this.vehicles) {
      if (v.health < 50) {
        v.health = 100;
        v.mesh.chassisGroup.rotation.set(0, 0, 0);
      }
    }
    this.blackoutTimer = 0;
    this.buildingsCollapsedCount = 0;
    this.vehiclesWreckedCount = 0;
    this.needsRebuild = false;
    this.updateSkyAndLighting();
    soundEngine.playSfx('cash', 1.2);
    this.emitDestructionStats();
    this.callbacks.onToast(
      restored > 0
        ? `Indrapur Reconstruction Complete! ${restored} structures restored.`
        : 'All Indrapur buildings are in pristine condition.'
    );
  }

  public spawnMissionHostiles(cx: number, cz: number, count: number, isBoxer = false) {
    for (let i = 0; i < count; i++) {
      const ang = (i / Math.max(1, count)) * Math.PI * 2;
      const rx = cx + Math.cos(ang) * 6.5;
      const rz = cz + Math.sin(ang) * 6.5;
      const existing = this.hostiles[i % this.hostiles.length];
      if (existing) {
        existing.x = rx;
        existing.z = rz;
        existing.homeX = rx;
        existing.homeZ = rz;
        existing.hp = existing.maxHp;
        existing.knockedOut = false;
        existing.respawnTimer = 0;
        existing.isBoxer = isBoxer;
        existing.weaponId = isBoxer ? 'boxing_gloves' : 'pistol';
        attachWeaponToCharacter(existing.char, existing.weaponId);
        existing.char.group.position.set(rx, groundHeightAt(rx, rz), rz);
        existing.char.group.rotation.set(0, 0, 0);
      }
    }
  }

  public syncOwnedFurniture(ownedIds: string[]) {
    this.ownedFurnitureIds = [...ownedIds];
    if (this.insidePropertyId && this.insideBuildingType) {
      const isOwnedHome = PROPERTY_CATALOG.some((p) => p.id === this.insidePropertyId);
      this.interiorSystem.applyTheme(
        this.insideBuildingType,
        this.ownedFurnitureIds,
        isOwnedHome,
        this.activeHomeWallColor,
        this.activeHomeLayout
      );
    }
    // Keep FURNITURE_CATALOG referenced for theme syncing
    void FURNITURE_CATALOG.length;
  }

  public applyHomeCustomization(wallColor?: string, layout?: HomeLayoutPreset) {
    this.activeHomeWallColor = wallColor;
    this.activeHomeLayout = layout;
    if (this.insidePropertyId && this.insideBuildingType) {
      const isOwnedHome = PROPERTY_CATALOG.some((p) => p.id === this.insidePropertyId);
      if (isOwnedHome) {
        this.interiorSystem.applyTheme(
          this.insideBuildingType,
          this.ownedFurnitureIds,
          true,
          wallColor,
          layout
        );
      }
    }
  }

  public setInteriorTvColor(hex: string) {
    this.interiorSystem.setTvChannelColor(hex);
  }

  public enterPropertyInterior(propertyId: string, wallColor?: string, layout?: HomeLayoutPreset) {
    const prop = PROPERTY_CATALOG.find((p) => p.id === propertyId);
    this.activeHomeWallColor = wallColor;
    this.activeHomeLayout = layout;
    this.enterBuildingInterior(
      propertyId,
      prop?.name || 'Indrapur Residence',
      prop?.category === 'modern_apartment' || prop?.category === 'glass_penthouse' ? 'apartment' : 'house',
      true
    );
  }

  public enterSecretInterior(secretId: string) {
    const sec = SECRET_LOCATIONS.find((s) => s.id === secretId);
    if (!sec) return;
    this.enterBuildingInterior(sec.id, sec.name, sec.interiorType, false);
  }

  private restoreHiddenExteriorShells() {
    for (const obj of this.hiddenExteriorObjects) {
      obj.visible = true;
    }
    this.hiddenExteriorObjects = [];
  }

  public enterBuildingInterior(
    buildingId: string,
    buildingName: string,
    buildingType: InteriorBuildingType,
    isOwnedHome = false
  ) {
    if (this.currentVehicle) this.exitCurrentVehicle();
    if (!this.insidePropertyId) {
      this.exteriorReturnPos = { x: this.playerX, z: this.playerZ };
    }
    this.restoreHiddenExteriorShells();

    this.insidePropertyId = buildingId;
    this.insideBuildingName = buildingName;
    this.insideBuildingType = buildingType;
    this.currentFloor = 1;
    this.onRooftop = false;

    // Anchor surface buildings at their REAL world coordinates so the surrounding 3D city stays 100% visible through windows & rooftop!
    const isIsolatedInterior =
      buildingType === 'space_station' ||
      buildingType === 'ship_interior' ||
      buildingType === 'secret_lab' ||
      buildingType === 'alien_chamber' ||
      buildingType === 'moon_archive';

    if (isIsolatedInterior) {
      this.interiorSystem.setWorldAnchor(INTERIOR_ORIGIN_X, 0, INTERIOR_ORIGIN_Z, false);
    } else {
      const prop = PROPERTY_CATALOG.find((p) => p.id === buildingId);
      const lm = LANDMARKS.find((l) => l.id === buildingId);
      const islBld = this.activeIslandBuildings.find((b) => b.id === buildingId);
      const anchorX = prop ? prop.x : lm ? lm.x : islBld ? islBld.doorX : this.exteriorReturnPos.x;
      const anchorZ = prop ? prop.z : lm ? lm.z : islBld ? islBld.doorZ - 10 : this.exteriorReturnPos.z - 10;
      const anchorY = Math.max(0, groundHeightAt(anchorX, anchorZ));
      this.interiorSystem.setWorldAnchor(anchorX, anchorY, anchorZ, true);

      // Temporarily hide ONLY the exterior shell mesh(es) overlapping this exact interior footprint (never hide the surrounding city!)
      const hideIfOverlapping = (grp: THREE.Object3D, bx: number, bz: number, radius: number) => {
        if (Math.hypot(bx - anchorX, bz - anchorZ) < radius && grp.visible) {
          grp.visible = false;
          if (!this.hiddenExteriorObjects.includes(grp)) {
            this.hiddenExteriorObjects.push(grp);
          }
        }
      };
      for (const item of this.destructibles) {
        hideIfOverlapping(item.group, item.x, item.z, 17);
      }
      for (const item of this.worldStreamGroups) {
        hideIfOverlapping(item.group, item.x, item.z, 16);
      }
    }

    this.interiorSystem.group.visible = true;
    this.interiorSystem.doorOpen = false;
    this.interiorSystem.setElevatorTargetFloor(1);
    this.interiorSystem.applyTheme(
      buildingType,
      this.ownedFurnitureIds,
      isOwnedHome,
      isOwnedHome ? this.activeHomeWallColor : undefined,
      isOwnedHome ? this.activeHomeLayout : undefined
    );

    const ox = this.interiorSystem.originX;
    const oy = this.interiorSystem.originY;
    const oz = this.interiorSystem.originZ;
    this.playerX = ox;
    this.playerZ = oz + 2.8;
    this.playerY = oy;
    this.playerVy = 0;
    this.playerGrounded = true;
    this.fallStartY = oy;
    this.inWater = false;
    this.underwater = false;
    this.playerYaw = Math.PI;
    this.camYaw = Math.PI;
    this.isSitting = false;
    this.playerChar.group.visible = true;
    this.playerChar.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerChar.group.rotation.y = this.playerYaw;
    this.stepWorldStreaming();
    this.snapCameraToGameplay();
    this.pushHudSnapshot();
    if (!this.disposed) this.renderer.render(this.scene, this.camera);
    soundEngine.playSfx('door');
    this.callbacks.onBuildingEnter?.(buildingId, buildingName, buildingType);
    this.callbacks.onToast(`Entered ${buildingName} — Use Stairs or Elevator to reach 2F & Rooftop!`);
  }

  public useInteriorElevator(targetFloor: 1 | 2 | 3) {
    if (!this.insidePropertyId) return;
    const localFloorY = this.interiorSystem.setElevatorTargetFloor(targetFloor);
    const ox = this.interiorSystem.originX;
    const oy = this.interiorSystem.originY;
    const oz = this.interiorSystem.originZ;
    const worldFloorY = oy + localFloorY;
    this.currentFloor = targetFloor;
    this.onRooftop = targetFloor === 3;
    this.playerX = ox;
    this.playerZ = targetFloor === 3 ? oz + 0.8 : oz - 4.4;
    this.playerY = worldFloorY;
    this.playerVy = 0;
    this.playerGrounded = true;
    this.fallStartY = worldFloorY;
    this.playerYaw = targetFloor === 3 ? Math.PI : 0;
    this.camYaw = targetFloor === 3 ? Math.PI : 0;
    this.playerChar.group.visible = true;
    this.playerChar.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerChar.group.rotation.y = this.playerYaw;
    this.stepWorldStreaming();
    this.snapCameraToGameplay();
    this.pushHudSnapshot();
    if (!this.disposed) this.renderer.render(this.scene, this.camera);
    soundEngine.playSfx('interact');
    const label = targetFloor === 3 ? 'Rooftop Sky Deck (8.4m)' : targetFloor === 2 ? 'Floor 2 Suites & Balcony' : 'Ground Floor Lobby';
    this.callbacks.onToast(`Elevator arrived: ${label}`);
  }

  public toggleInteriorDoor() {
    if (!this.insidePropertyId) return;
    const open = this.interiorSystem.toggleDoor();
    soundEngine.playSfx('door');
    this.callbacks.onToast(open ? 'Entrance door opened — walk out or tap Exit.' : 'Entrance door closed.');
  }

  public exitPropertyInterior() {
    if (!this.insidePropertyId) return;
    const wasStation = this.insideBuildingType === 'space_station';
    this.insidePropertyId = null;
    this.insideBuildingName = null;
    this.insideBuildingType = null;
    this.currentFloor = 1;
    this.onRooftop = false;
    this.interiorSystem.group.visible = false;
    this.restoreHiddenExteriorShells();

    if (wasStation) {
      this.spacePhase = 'space_flight';
      this.spaceLocation = 'indra_station';
      this.playerChar.group.visible = false;
      this.callbacks.onToast('Undocked from Indra Orbital Space Station!');
      soundEngine.playSfx('door');
      return;
    }

    this.playerX = this.exteriorReturnPos.x;
    this.playerZ = this.exteriorReturnPos.z;
    this.playerY = groundHeightAt(this.playerX, this.playerZ);
    this.playerVy = 0;
    this.playerGrounded = true;
    this.fallStartY = this.playerY;
    this.isSitting = false;
    this.stepWorldStreaming();
    this.snapCameraToGameplay();
    soundEngine.playSfx('door');
  }

  // ---- Space Exploration Public API (v4) ----

  public setSpacecraftUnlocked(unlocked: boolean) {
    this.spacecraftUnlocked = unlocked;
  }

  public setCompletedSpaceMissions(ids: string[]) {
    this.completedSpaceMissionIds = new Set(ids);
  }

  public boardSpacecraft() {
    if (!this.spacecraftUnlocked) {
      this.callbacks.onSpacecraftPrompt?.();
      this.callbacks.onToast('Unlock Indra-V1 Orbital Shuttle (₹6,500) in Space Navigation to pilot!');
      return;
    }
    if (this.insidePropertyId) this.exitPropertyInterior();
    if (this.currentVehicle) this.exitCurrentVehicle();

    if (this.spacePhase === 'moon_walk') {
      this.spacePhase = 'space_flight';
      this.spaceLocation = 'moon_surface';
      this.playerChar.group.visible = false;
      this.shipState.x = MOON_CENTER.x;
      this.shipState.y = MOON_CENTER.surfaceY + 14;
      this.shipState.z = MOON_CENTER.z + 18;
      this.shipState.vx = 0;
      this.shipState.vy = 0;
      this.shipState.vz = 0;
      this.spaceSystem.spacecraftGroup.position.set(this.shipState.x, this.shipState.y, this.shipState.z);
      this.callbacks.onToast('Boarded Indra-V1 Shuttle — Thrusters online in Lunar Orbit!');
      soundEngine.playSfx('door');
      return;
    }

    this.spacePhase = 'countdown';
    this.spaceLocation = 'earth_spaceport';
    this.launchTimer = 2.6;
    this.spaceAltitudeKm = 0;
    this.playerChar.group.visible = false;
    this.playerX = SPACECRAFT_PAD_POS.x;
    this.playerY = 6;
    this.playerZ = SPACECRAFT_PAD_POS.z;
    this.spaceSystem.placeSpacecraftOnLaunchpad();
    soundEngine.playSfx('narmada_siren', 1.1);
    this.callbacks.onToast('Seated in Indra-V1 Pilot Seat! Countdown 3... 2... 1... IGNITION!');
  }

  public startRocketLaunch() {
    if (!this.spacecraftUnlocked) {
      this.callbacks.onSpacecraftPrompt?.();
      return;
    }
    if (this.spacePhase === 'grounded') {
      this.boardSpacecraft();
    } else if (this.spacePhase === 'countdown') {
      this.launchTimer = 0.2;
    }
  }

  public travelToSpaceDestination(dest: SpaceLocationId) {
    if (!this.spacecraftUnlocked) {
      this.callbacks.onSpacecraftPrompt?.();
      return;
    }
    if (this.insidePropertyId) this.exitPropertyInterior();
    if (this.currentVehicle) this.exitCurrentVehicle();

    if (dest === 'earth_spaceport') {
      this.returnToEarth();
      return;
    }

    this.spaceSystem.spaceSceneGroup.visible = true;
    this.spaceLocation = dest;

    if (dest === 'earth_orbit') {
      this.spacePhase = 'space_flight';
      this.spaceAltitudeKm = 420;
      this.playerChar.group.visible = false;
      this.shipState = { ...this.shipState, x: SPACE_ORIGIN.x, y: SPACE_ORIGIN.y + 8, z: SPACE_ORIGIN.z + 25, vx: 0, vy: 0, vz: 0, yaw: Math.PI };
      this.spaceSystem.spacecraftGroup.position.set(this.shipState.x, this.shipState.y, this.shipState.z);
      this.spaceSystem.spacecraftGroup.rotation.set(0, Math.PI, 0);
      this.completeSpaceMissionIfEligible('space_orbit_cal');
      this.callbacks.onToast('Entered Low Earth Orbit (420 km) — Earth glowing below!');
    } else if (dest === 'moon_surface') {
      this.spacePhase = 'moon_walk';
      this.spaceAltitudeKm = 384400;
      this.shipState.fuel = Math.max(15, this.shipState.fuel - 18);
      this.spaceSystem.spacecraftGroup.position.set(MOON_CENTER.x - 10, MOON_CENTER.surfaceY + 0.1, MOON_CENTER.z - 8);
      this.spaceSystem.spacecraftGroup.rotation.set(0, 0.4, 0);
      this.playerX = MOON_CENTER.x;
      this.playerY = MOON_CENTER.surfaceY + 0.1;
      this.playerZ = MOON_CENTER.z + 5;
      this.playerYaw = Math.PI;
      this.camYaw = Math.PI;
      this.playerVy = 0;
      this.playerGrounded = true;
      this.fallStartY = this.playerY;
      this.playerChar.group.visible = true;
      this.playerChar.group.position.set(this.playerX, this.playerY, this.playerZ);
      this.playerChar.group.rotation.y = this.playerYaw;
      this.stepWorldStreaming();
      this.updateSkyAndLighting();
      this.snapCameraToGameplay();
      this.pushHudSnapshot();
      if (!this.disposed) this.renderer.render(this.scene, this.camera);
      this.completeSpaceMissionIfEligible('space_moon_walk');
      this.callbacks.onToast('Touchdown on the 3D Moon! Low-gravity Moonwalk active — Jump high!');
    } else if (dest === 'indra_station') {
      this.spacePhase = 'station_interior';
      this.spaceAltitudeKm = 435;
      this.shipState.fuel = Math.max(15, this.shipState.fuel - 12);
      this.shipState = { ...this.shipState, x: STATION_CENTER.x, y: STATION_CENTER.y, z: STATION_CENTER.z + 32, vx: 0, vy: 0, vz: 0 };
      this.spaceSystem.spacecraftGroup.position.set(STATION_CENTER.x, STATION_CENTER.y - 12, STATION_CENTER.z);
      this.enterBuildingInterior('indra_orbital_station', 'Indra Orbital Space Station', 'space_station', false);
      this.completeSpaceMissionIfEligible('space_station_dock');
      this.callbacks.onToast('Docked with Indra Orbital Space Station! Explore 3 pressurized decks!');
    }
    soundEngine.playSfx('rocket', 0.9);
  }

  public toggleMoonWalk() {
    if (this.spacePhase === 'moon_walk') {
      this.boardSpacecraft();
    } else if (this.spacePhase === 'space_flight') {
      this.travelToSpaceDestination('moon_surface');
    }
  }

  public refuelSpacecraft() {
    this.shipState.fuel = 100;
    this.shipState.energy = 100;
    soundEngine.playSfx('cash', 0.9);
    this.callbacks.onToast('Indra-V1 Propellant & Solar Cells restored to 100%!');
  }

  public returnToEarth() {
    if (this.insidePropertyId) {
      this.insidePropertyId = null;
      this.insideBuildingName = null;
      this.insideBuildingType = null;
      this.interiorSystem.group.visible = false;
    }
    const wasInSpace = this.spacePhase !== 'grounded';
    this.spacePhase = 'grounded';
    this.spaceLocation = 'earth_spaceport';
    this.spaceAltitudeKm = 0;
    this.spaceSystem.spaceSceneGroup.visible = false;
    this.spaceSystem.placeSpacecraftOnLaunchpad();

    this.playerX = SPACEPORT_POS.x + 8;
    this.playerZ = SPACEPORT_POS.z + 18;
    this.playerY = groundHeightAt(this.playerX, this.playerZ);
    this.playerVy = 0;
    this.playerGrounded = true;
    this.fallStartY = this.playerY;
    this.playerChar.group.visible = true;
    this.playerChar.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerChar.group.rotation.y = this.playerYaw;
    this.stepWorldStreaming();
    this.snapCameraToGameplay();
    this.updateSkyAndLighting();
    this.pushHudSnapshot();
    if (!this.disposed) this.renderer.render(this.scene, this.camera);

    if (wasInSpace) {
      this.completeSpaceMissionIfEligible('space_reentry_return');
      this.callbacks.onToast('Atmospheric Re-entry Complete! Safely landed at ISRA Vikram Spaceport.');
    }
    soundEngine.playSfx('land', 1.1);
  }

  private completeSpaceMissionIfEligible(missionId: string) {
    if (this.completedSpaceMissionIds.has(missionId)) return;
    const m = SPACE_MISSIONS.find((sm) => sm.id === missionId);
    if (!m) return;
    this.completedSpaceMissionIds.add(missionId);
    this.callbacks.onSpaceMissionComplete?.(m.id, m.reward, m.title);
  }

  public teleportPlayer(x: number, z: number, exitInterior = true) {
    if (this.spacePhase !== 'grounded') {
      this.returnToEarth();
    }
    if (exitInterior && this.insidePropertyId) {
      this.insidePropertyId = null;
      this.insideBuildingName = null;
      this.insideBuildingType = null;
      this.currentFloor = 1;
      this.onRooftop = false;
      this.interiorSystem.group.visible = false;
      this.restoreHiddenExteriorShells();
    }
    const gy = Math.max(0, groundHeightAt(x, z));
    if (this.currentVehicle) {
      this.currentVehicle.x = x;
      this.currentVehicle.y = this.currentVehicle.category === 'boat' ? WATER_SURFACE_Y : gy;
      this.currentVehicle.z = z;
      this.currentVehicle.speed = 0;
      this.currentVehicle.vy = 0;
      this.currentVehicle.vx = 0;
      this.currentVehicle.vz = 0;
      this.currentVehicle.submerged = 0;
      this.currentVehicle.sunk = false;
      this.currentVehicle.mesh.group.position.set(x, this.currentVehicle.y, z);
    }
    this.playerX = x;
    this.playerZ = z;
    this.playerY = gy;
    this.playerVy = 0;
    this.playerGrounded = true;
    this.fallStartY = gy;
    this.inWater = false;
    this.underwater = false;
    this.playerChar.group.position.set(x, gy, z);
    this.stepWorldStreaming();
    this.populateIslandLifeIfNeeded();
    this.snapCameraToGameplay();
    this.pushHudSnapshot();
    if (!this.disposed) this.renderer.render(this.scene, this.camera);
  }

  private populateIslandLifeIfNeeded() {
    const island = getIslandAt(this.playerX, this.playerZ, 28);
    if (!island) return;
    if (this.lastVisitedIslandId === island.id) return;
    this.lastVisitedIslandId = island.id;
    // Relocate 5 non-following ambient citizens onto the island road loop so every island city feels alive!
    const avail = this.npcs.filter((n) => !n.following && !n.waiting && (n.knockedOutTimer || 0) <= 0);
    const count = Math.min(5, avail.length);
    const ringR = Math.min(island.radius * 0.44, 52);
    for (let i = 0; i < count; i++) {
      const npc = avail[avail.length - 1 - i];
      const ang = (i / count) * Math.PI * 2;
      const sx = island.x + Math.cos(ang) * ringR;
      const sz = island.z + Math.sin(ang) * ringR;
      npc.x = sx;
      npc.z = sz;
      npc.y = Math.max(0, groundHeightAt(sx, sz));
      npc.route = [
        [island.x + ringR, island.z],
        [island.x, island.z + ringR],
        [island.x - ringR, island.z],
        [island.x, island.z - ringR],
      ];
      npc.waypointIdx = i % 4;
      npc.char.group.position.set(npc.x, npc.y, npc.z);
    }
    this.callbacks.onToast(`Arrived at ${island.name} — ${island.regionName}`);
  }

  public setWaypoint(wp: { x: number; z: number; label: string } | null) {
    this.waypoint = wp;
    if (wp) {
      this.beaconGroup.visible = true;
      this.beaconGroup.position.set(wp.x, Math.max(0, groundHeightAt(wp.x, wp.z)), wp.z);
    } else {
      this.beaconGroup.visible = false;
    }
  }

  public setActiveJob(job: ActiveJobState | null) {
    this.activeJob = job;
    if (job) {
      this.setWaypoint({ x: job.targetX, z: job.targetZ, label: job.targetLabel });
    } else if (!this.activeMission) {
      this.setWaypoint(null);
    }
  }

  public setActiveMission(mission: ActiveMissionState | null) {
    this.activeMission = mission;
    if (mission) {
      this.setWaypoint({ x: mission.targetX, z: mission.targetZ, label: mission.targetLabel });
    } else if (!this.activeJob) {
      this.setWaypoint(null);
    }
  }

  private buildConstructionSites() {
    this.constructionGroup.name = 'DynamicConstructionProjects';
    const steelMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.45, metalness: 0.65 });
    const concreteMat = new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      roughness: 0.88,
      bumpMap: this.textures.concreteBump,
      bumpScale: 0.03,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#bae6fd',
      map: this.textures.glassFacadeMap,
      roughness: 0.14,
      metalness: 0.55,
      clearcoat: 0.85,
    });
    const solarMat = new THREE.MeshStandardMaterial({
      color: '#0f172a',
      emissive: '#0284c7',
      emissiveIntensity: 0.35,
      roughness: 0.2,
      metalness: 0.72,
    });
    const parkMat = new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.84 });

    for (const proj of this.worldSimState.constructionProjects) {
      const gy = Math.max(0, groundHeightAt(proj.x, proj.z));

      // 1) Active construction scaffolding + crane + foundation pad
      const scaffold = new THREE.Group();
      scaffold.position.set(proj.x, gy, proj.z);
      const pad = new THREE.Mesh(new THREE.BoxGeometry(12, 0.36, 12), concreteMat);
      pad.position.y = 0.18;
      scaffold.add(pad);

      for (const px of [-4.8, 4.8]) {
        for (const pz of [-4.8, 4.8]) {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 10, 6), steelMat);
          pole.position.set(px, 5, pz);
          scaffold.add(pole);
        }
      }
      const craneMast = new THREE.Mesh(new THREE.BoxGeometry(0.9, 15, 0.9), steelMat);
      craneMast.position.set(-4.5, 7.5, -4.5);
      const craneArm = new THREE.Mesh(new THREE.BoxGeometry(11, 0.6, 0.7), steelMat);
      craneArm.position.set(0.5, 14.5, -4.5);
      scaffold.add(craneMast, craneArm);
      scaffold.visible = proj.status === 'building';

      // 2) Completed 3D civic architecture (category-specific hero structure)
      const completed = new THREE.Group();
      completed.position.set(proj.x, gy, proj.z);
      const plaza = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.42, 13.5), concreteMat);
      plaza.position.y = 0.21;
      completed.add(plaza);

      if (proj.category === 'skyline') {
        const spire = new THREE.Mesh(new THREE.BoxGeometry(8.5, 34, 8.5), glassMat);
        spire.position.y = 17.4;
        spire.castShadow = true;
        const crown = new THREE.Mesh(new THREE.ConeGeometry(5.5, 7, 4), steelMat);
        crown.position.y = 37.8;
        crown.rotation.y = Math.PI / 4;
        completed.add(spire, crown);
      } else if (proj.category === 'solar') {
        for (let r = -1; r <= 1; r++) {
          const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 5.2, 8), concreteMat);
          mast.position.set(r * 3.8, 2.6, 0);
          const panel = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.18, 5.4), solarMat);
          panel.position.set(r * 3.8, 5.4, 0);
          panel.rotation.x = 0.28;
          completed.add(mast, panel);
        }
      } else if (proj.category === 'park') {
        const lawn = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 6.2, 0.5, 16), parkMat);
        lawn.position.y = 0.55;
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(4.2, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
          glassMat
        );
        dome.position.y = 0.8;
        completed.add(lawn, dome);
      } else if (proj.category === 'transit') {
        const arch = new THREE.Mesh(new THREE.BoxGeometry(11.5, 5.5, 6.2), glassMat);
        arch.position.y = 3.2;
        const deck = new THREE.Mesh(new THREE.BoxGeometry(13, 0.7, 7.2), steelMat);
        deck.position.y = 6.2;
        completed.add(arch, deck);
      } else {
        const block = new THREE.Mesh(new THREE.BoxGeometry(10.5, 11, 9.2), glassMat);
        block.position.y = 5.9;
        const terrace = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.6, 9.8), parkMat);
        terrace.position.y = 11.7;
        completed.add(block, terrace);
      }
      completed.visible = proj.status === 'completed';

      this.constructionGroup.add(scaffold, completed);
      this.constructionSiteMap.set(proj.id, { scaffold, completed });
    }
    this.scene.add(this.constructionGroup);
  }

  public syncDynamicWorldVisuals(worldSim: DynamicWorldState, festivalActive: boolean) {
    this.worldSimState = worldSim;
    this.festivalActive = festivalActive;

    for (const proj of worldSim.constructionProjects) {
      const site = this.constructionSiteMap.get(proj.id);
      if (!site) continue;
      site.scaffold.visible = proj.status === 'building';
      site.completed.visible = proj.status === 'completed';
    }

    // Apply seasonal foliage hue shift cleanly to instanced city canopies
    if (this.foliageCanopyInstanced) {
      const atmo = getSeasonAtmosphere(worldSim.season);
      const mat = this.foliageCanopyInstanced.material;
      if (mat instanceof THREE.MeshStandardMaterial) {
        mat.color.set(atmo.foliageTint);
      }
    }
    this.updateSkyAndLighting();
  }

  public summonPlayerVehicle(id: string, type: PlayableVehicleType, name: string, color: string) {
    if (this.insidePropertyId) this.exitPropertyInterior();
    const spec = VEHICLE_CATALOG.find((v) => v.type === type);
    if (spec?.category === 'boat') {
      this.spawnHarbourBoat(type, id, name, color);
      return;
    }
    const dist = type === 'airliner' ? 14 : type === 'helicopter' || type === 'private_plane' ? 9.5 : 5.5;
    let spawnX = this.playerX + Math.sin(this.playerYaw) * dist;
    let spawnZ = this.playerZ + Math.cos(this.playerYaw) * dist;
    // Keep summoned land vehicle on dry ground if player is swimming
    if (getWaterDepthAt(spawnX, spawnZ) > 0.2) {
      spawnX = this.playerX < (RIVER_MIN_X + RIVER_MAX_X) * 0.5 ? RIVER_MIN_X - 6 : RIVER_MAX_X + 6;
    }
    const safe = resolveCollisionAABB(spawnX, spawnZ, 2.5, this.getWorldCollidersAt(spawnX, spawnZ), OCEAN_WORLD_LIMIT - 16);
    this.spawnVehicleEntity(id, type, name, color, safe.x, safe.z, this.playerYaw + Math.PI / 2);
    soundEngine.playSfx('horn');
    this.spawnBurst(safe.x, 1.0, safe.z, 10);
  }

  public spawnHarbourBoat(
    type: PlayableVehicleType = 'motorboat',
    customId?: string,
    customName?: string,
    customColor?: string
  ) {
    if (this.insidePropertyId) this.exitPropertyInterior();
    const spec = VEHICLE_CATALOG.find((v) => v.type === type) || VEHICLE_CATALOG.find((v) => v.type === 'motorboat')!;
    const nearRes = getNearestPort(this.playerX, this.playerZ, 260);
    const nearPort = nearRes?.port || PORT_DEFS[1];
    const seaYaw = nearPort.regionId === 'mainland' ? nearPort.dockYaw : nearPort.dockYaw + Math.PI;
    let bx = nearPort.x + Math.sin(seaYaw) * 44 + Math.cos(seaYaw) * 10;
    let bz = nearPort.z + Math.cos(seaYaw) * 44 - Math.sin(seaYaw) * 10;
    let byaw = seaYaw;
    if (getWaterDepthAt(this.playerX + Math.sin(this.playerYaw) * 18, this.playerZ + Math.cos(this.playerYaw) * 18) > 1.8) {
      bx = this.playerX + Math.sin(this.playerYaw) * 18;
      bz = this.playerZ + Math.cos(this.playerYaw) * 18;
      byaw = this.playerYaw;
    }
    const boatId = customId || `veh_summoned_boat_${type}`;
    this.spawnVehicleEntity(boatId, spec.type, customName || spec.name, customColor || spec.defaultColor, bx, bz, byaw);
    soundEngine.playSfx('horn');
    this.spawnBurst(bx, WATER_SURFACE_Y + 0.4, bz, 12);
    this.callbacks.onToast(`${customName || spec.name} moored in water at ${nearPort.name}!`);
  }

  public dockAtNearestPort() {
    if (!this.currentVehicle || this.currentVehicle.category !== 'boat') return;
    const res = getNearestPort(this.currentVehicle.x, this.currentVehicle.z, 110);
    if (!res) {
      this.callbacks.onToast('Sail closer to a harbour pier or island port to dock.');
      return;
    }
    const port = res.port;
    const seaYaw = port.regionId === 'mainland' ? port.dockYaw : port.dockYaw + Math.PI;
    const v = this.currentVehicle;
    v.x = port.x + Math.sin(seaYaw) * 42 + Math.cos(seaYaw) * 12;
    v.z = port.z + Math.cos(seaYaw) * 42 - Math.sin(seaYaw) * 12;
    v.y = WATER_SURFACE_Y;
    v.speed = 0;
    v.vx = 0;
    v.vz = 0;
    v.yaw = seaYaw;
    v.mesh.group.position.set(v.x, v.y, v.z);
    v.mesh.group.rotation.y = v.yaw;

    this.currentVehicle = null;
    this.playerX = port.x;
    this.playerZ = port.z;
    this.playerY = Math.max(0.4, groundHeightAt(port.x, port.z));
    this.playerYaw = seaYaw + Math.PI;
    this.inWater = false;
    this.underwater = false;
    this.playerChar.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerChar.group.rotation.y = this.playerYaw;
    this.playerChar.bodyRoot.position.y = 0;
    this.playerChar.group.visible = true;
    this.cameraMode = 'third_person';
    this.camYaw = this.playerYaw;
    this.snapCameraToGameplay();
    soundEngine.playSfx('door');
    this.stepWorldStreaming();
    this.populateIslandLifeIfNeeded();
    this.callbacks.onToast(`Docked safely at ${port.name}!`);
    this.pushHudSnapshot();
  }

  public enterCurrentShipInterior() {
    const ship =
      this.currentVehicle && (this.currentVehicle.type === 'yacht' || this.currentVehicle.type === 'cruise_ship')
        ? this.currentVehicle
        : this.findNearestVehicle(18);
    if (!ship || (ship.type !== 'yacht' && ship.type !== 'cruise_ship')) {
      this.callbacks.onToast('Board or stand beside a Luxury Yacht or Ocean Cruise Liner to explore its ship decks.');
      return;
    }
    if (this.currentVehicle) {
      this.currentVehicle.speed = 0;
      this.currentVehicle = null;
      this.playerChar.group.visible = true;
      this.cameraMode = 'third_person';
    }
    this.exteriorReturnPos = { x: ship.x, z: ship.z };
    this.enterBuildingInterior(`ship_${ship.id}`, `${ship.name} Interior Decks`, 'ship_interior', false);
    this.callbacks.onToast(`Exploring ${ship.name} — Deck 1 Lounge, Deck 2 Cabins & Sun Deck!`);
  }

  public recoverSunkVehicle() {
    if (!this.lastSunkVehicleId) return;
    const v = this.vehicles.find((veh) => veh.id === this.lastSunkVehicleId);
    if (!v) {
      this.lastSunkVehicleId = null;
      return;
    }
    const shoreX = v.x < (RIVER_MIN_X + RIVER_MAX_X) * 0.5 ? RIVER_MIN_X - 8 : RIVER_MAX_X + 8;
    const safe = resolveCollisionAABB(shoreX, v.z, v.mesh.radius, this.colliders);
    v.x = safe.x;
    v.z = safe.z;
    v.y = groundHeightAt(v.x, v.z);
    v.submerged = 0;
    v.sunk = false;
    v.health = 100;
    v.speed = 0;
    v.vx = 0;
    v.vz = 0;
    v.mesh.group.position.set(v.x, v.y, v.z);
    v.mesh.chassisGroup.rotation.set(0, 0, 0);
    this.lastSunkVehicleId = null;
    soundEngine.playSfx('interact');
    this.callbacks.onToast(`${v.name} recovered safely to the riverbank!`);
  }

  public repairCurrentVehicle() {
    if (this.currentVehicle) {
      this.currentVehicle.health = 100;
      this.currentVehicle.submerged = 0;
      this.currentVehicle.sunk = false;
    }
  }

  public setCompanionFollowing(companionId: string, following: boolean, waiting = false) {
    const comp = this.companions.find((c) => c.id === companionId);
    if (comp) {
      comp.following = following;
      comp.waiting = waiting;
      if (following && !waiting && !this.insidePropertyId) {
        comp.x = this.playerX - Math.sin(this.playerYaw) * 2.6;
        comp.z = this.playerZ - Math.cos(this.playerYaw) * 2.6;
        comp.char.group.position.set(comp.x, groundHeightAt(comp.x, comp.z), comp.z);
      }
      return;
    }
    const npc = this.npcs.find((n) => n.id === companionId);
    if (npc) {
      npc.following = following;
      npc.waiting = waiting;
      if (following) npc.isFriend = true;
    }
  }

  public updateNpcSocialState(entityId: string, patch: { isFriend?: boolean; affinity?: number; following?: boolean; waiting?: boolean; chatsRemembered?: number }) {
    const npc = this.npcs.find((n) => n.id === entityId);
    if (npc) {
      if (patch.isFriend !== undefined) npc.isFriend = patch.isFriend;
      if (patch.affinity !== undefined) npc.affinity = patch.affinity;
      if (patch.following !== undefined) npc.following = patch.following;
      if (patch.waiting !== undefined) npc.waiting = patch.waiting;
      if (patch.chatsRemembered !== undefined) npc.chatsRemembered = patch.chatsRemembered;
      return;
    }
    const comp = this.companions.find((c) => c.id === entityId);
    if (comp) {
      if (patch.following !== undefined) comp.following = patch.following;
      if (patch.waiting !== undefined) comp.waiting = patch.waiting;
      if (patch.chatsRemembered !== undefined) comp.chatsRemembered = patch.chatsRemembered;
    }
  }

  public hasActiveFollowingCompanion(): boolean {
    return (
      this.companions.some((c) => c.following && !c.waiting) ||
      this.npcs.some((n) => n.following && !n.waiting)
    );
  }

  public clearWantedLevel() {
    this.wantedLevel = 0;
    this.wantedCooldown = 0;
    this.policeState = 'none';
    this.arrestTimer = 0;
  }

  public setWantedStars(stars: number) {
    this.wantedLevel = Math.max(0, Math.min(6, Math.round(stars)));
    this.wantedCooldown = 22 + this.wantedLevel * 8;
    this.policeState = this.wantedLevel > 0 ? 'chasing' : 'none';
    this.policeLastSeenX = this.playerX;
    this.policeLastSeenZ = this.playerZ;
    if (this.wantedLevel > 0) soundEngine.playSfx('siren');
  }

  public raiseWantedTestOffense() {
    this.raiseWantedOffense(1);
  }

  private raiseWantedOffense(severity: number) {
    const clamped = Math.max(0, Math.min(6, Math.round(severity))) as 0 | 1 | 2 | 3 | 4 | 5 | 6;
    const res = evaluateWantedLevel(this.wantedLevel, this.wantedCooldown, clamped, true, 0);
    this.wantedLevel = res.stars;
    this.wantedCooldown = res.cooldownSec;
    this.policeState = res.policeState;
    this.policeLastSeenX = this.playerX;
    this.policeLastSeenZ = this.playerZ;
    soundEngine.playSfx('siren');
  }

  public getPlayerPosition(): { x: number; z: number } {
    return { x: Math.round(this.playerX), z: Math.round(this.playerZ) };
  }

  public takePhotoDataUrl(): string {
    this.renderer.render(this.scene, this.camera);
    soundEngine.playSfx('shutter');
    return this.renderer.domElement.toDataURL('image/jpeg', 0.82);
  }

  private isOpenRiderVehicle(type: VehicleType): boolean {
    return (
      type === 'motorcycle' ||
      type === 'scooter' ||
      type === 'bicycle' ||
      type === 'tractor' ||
      type === 'police_moto' ||
      type === 'motorboat' ||
      type === 'speedboat' ||
      type === 'fishing_boat' ||
      type === 'coast_guard'
    );
  }

  public triggerVehicleToggle() {
    if (this.insidePropertyId) return;
    if (this.currentVehicle) {
      this.exitCurrentVehicle();
      return;
    }
    const nearest = this.findNearestVehicle(7.5);
    if (nearest) {
      if (nearest.sunk) {
        this.callbacks.onToast(`${nearest.name} is waterlogged! Tap Recover Vehicle.`);
        return;
      }
      this.currentVehicle = nearest;
      nearest.isTraffic = false; // Player takes control of any vehicle or vessel!
      this.isSitting = false;
      this.isBlocking = false;
      this.inWater = false;
      this.underwater = false;
      this.playerChar.group.visible = this.isOpenRiderVehicle(nearest.type);
      this.cameraMode = 'vehicle';
      this.camYaw = nearest.yaw;
      if (nearest.category === 'boat') {
        this.snapCameraToGameplay();
      }
      soundEngine.playSfx('door');
      const hint =
        nearest.category === 'air'
          ? `Piloting ${nearest.name} — Use UP/DN to fly!`
          : nearest.category === 'boat'
            ? `Captaining ${nearest.name} — Sail across the 5 Ocean Regions!`
            : nearest.category === 'rocket'
              ? `Driving ${nearest.name} — Hold BOOST / Shift for plasma surge!`
              : `Driving ${nearest.name}`;
      this.callbacks.onToast(hint);
      if (nearest.isPolice) {
        this.raiseWantedOffense(2);
        this.callbacks.onToast(
          nearest.type === 'coast_guard'
            ? 'Coast Guard Alert! Unauthorized maritime patrol vessel!'
            : 'Police alert! Unauthorized law-enforcement vehicle.'
        );
      }
    }
  }

  private exitCurrentVehicle() {
    if (!this.currentVehicle) return;
    const v = this.currentVehicle;
    v.speed *= 0.2;

    // If disembarking a boat near a harbour pier, step cleanly onto the pier!
    if (v.category === 'boat') {
      const nearPortRes = getNearestPort(v.x, v.z, 68);
      if (nearPortRes) {
        const nearPort = nearPortRes.port;
        this.playerX = nearPort.x;
        this.playerZ = nearPort.z;
        this.playerY = Math.max(0.4, groundHeightAt(nearPort.x, nearPort.z));
        this.playerYaw = v.yaw;
        this.inWater = false;
        this.underwater = false;
        this.playerChar.group.position.set(this.playerX, this.playerY, this.playerZ);
        this.playerChar.group.rotation.y = this.playerYaw;
        this.playerChar.bodyRoot.position.y = 0;
        this.playerChar.group.visible = true;
        this.currentVehicle = null;
        this.cameraMode = 'third_person';
        soundEngine.playSfx('door');
        this.populateIslandLifeIfNeeded();
        this.callbacks.onToast(`Stepped ashore at ${nearPort.name}`);
        return;
      }
    }

    const sideX = v.x + Math.cos(v.yaw) * (v.mesh.radius + 1.4);
    const sideZ = v.z - Math.sin(v.yaw) * (v.mesh.radius + 1.4);
    const safe = resolveCollisionAABB(
      sideX,
      sideZ,
      0.55,
      this.getWorldCollidersAt(sideX, sideZ),
      OCEAN_WORLD_LIMIT - 16
    );
    this.playerX = safe.x;
    this.playerZ = safe.z;
    const wd = getWaterDepthAt(this.playerX, this.playerZ);
    this.playerY = wd > 0.6 ? WATER_SURFACE_Y - 0.85 : Math.max(groundHeightAt(this.playerX, this.playerZ), v.y);
    this.playerYaw = v.yaw;
    this.playerChar.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerChar.group.rotation.y = this.playerYaw;
    this.playerChar.bodyRoot.position.y = 0;
    this.playerChar.group.visible = true;
    this.currentVehicle = null;
    this.cameraMode = 'third_person';
    soundEngine.playSfx('door');
  }

  public triggerPrimaryInteract() {
    if (this.spacePhase === 'moon_walk') {
      const distShip = Math.hypot(
        this.playerX - (MOON_CENTER.x - 10),
        this.playerZ - (MOON_CENTER.z - 8)
      );
      if (distShip < 12) {
        this.boardSpacecraft();
        return;
      }
    }

    if (this.insidePropertyId) {
      const lx = this.playerX - this.interiorSystem.originX;
      const lz = this.playerZ - this.interiorSystem.originZ;
      if (this.interiorSystem.isNearElevator(lx, lz)) {
        const nextF = (this.currentFloor === 1 ? 2 : this.currentFloor === 2 ? 3 : 1) as 1 | 2 | 3;
        this.useInteriorElevator(nextF);
        return;
      }
      if (this.interiorSystem.isNearFrontDoor(lx, lz, this.currentFloor) && !this.interiorSystem.doorOpen) {
        this.toggleInteriorDoor();
        return;
      }
      this.exitPropertyInterior();
      return;
    }

    const near = this.computeNearbyInteraction();
    if (!near) {
      if (this.findNearestVehicle(8.0)) {
        this.triggerVehicleToggle();
      }
      return;
    }
    soundEngine.playSfx('interact');
    if (near.kind === 'spacecraft') {
      this.boardSpacecraft();
    } else if (near.kind === 'dock') {
      const moored = this.findNearestVehicle(46);
      if (moored && moored.category === 'boat') {
        this.currentVehicle = moored;
        moored.isTraffic = false;
        this.isSitting = false;
        this.inWater = false;
        this.playerChar.group.visible = this.isOpenRiderVehicle(moored.type);
        this.cameraMode = 'vehicle';
        this.camYaw = moored.yaw;
        this.callbacks.onToast(`Boarded ${moored.name} from harbour dock!`);
      } else {
        this.spawnHarbourBoat('motorboat');
      }
    } else if (near.kind === 'ship_interior') {
      this.enterCurrentShipInterior();
    } else if (near.kind === 'property') {
      this.callbacks.onPropertyEnter(near.id);
    } else if (near.kind === 'secret_facility') {
      this.callbacks.onSecretInteract?.(near.id);
    } else if (near.kind === 'landmark') {
      const islandBld = this.activeIslandBuildings.find((b) => b.id === near.id);
      if (islandBld) {
        this.enterBuildingInterior(islandBld.id, islandBld.name, islandBld.interiorType, false);
        return;
      }
      const lm = LANDMARKS.find((l) => l.id === near.id);
      if (lm && (lm.enterable || ['market', 'mall', 'restaurant', 'hospital', 'school', 'residential', 'police', 'skyscraper', 'airport', 'industrial', 'government', 'hotel', 'office', 'town', 'village', 'spaceport', 'military'].includes(lm.type))) {
        const mapType = (t: string): InteriorBuildingType => {
          if (t === 'restaurant') return 'restaurant';
          if (t === 'school') return 'school';
          if (t === 'market') return 'shop';
          if (t === 'mall') return 'mall';
          if (t === 'hospital') return 'hospital';
          if (t === 'police' || t === 'military') return 'police';
          if (t === 'government') return 'government';
          if (t === 'hotel') return 'hotel';
          if (t === 'skyscraper' || t === 'office' || t === 'airport' || t === 'spaceport' || t === 'industrial') return 'office';
          if (t === 'residential' || t === 'town') return 'apartment';
          return 'house';
        };
        this.enterBuildingInterior(lm.id, lm.name, lm.interiorType || mapType(lm.type), false);
      }
      this.callbacks.onLandmarkInteract(near.id);
    } else if (near.kind === 'companion') {
      const comp = this.companions.find((c) => c.id === near.id);
      const base = INITIAL_COMPANIONS.find((c) => c.id === near.id);
      if (comp && base) {
        comp.chatsRemembered += 1;
        comp.yaw = Math.atan2(this.playerX - comp.x, this.playerZ - comp.z);
        const line =
          comp.chatsRemembered > 1
            ? `Good seeing you again! ${base.greetings[comp.chatsRemembered % base.greetings.length]}`
            : base.greetings[0];
        this.callbacks.onOpenDialogue({
          entityId: comp.id,
          kind: 'companion',
          name: comp.name,
          role: comp.role,
          personality: comp.personality,
          affinity: base.affinity,
          isFriend: true,
          following: comp.following,
          waiting: comp.waiting,
          chatsRemembered: comp.chatsRemembered,
          currentLine: line,
        });
      }
    } else if (near.kind === 'npc') {
      const npc = this.npcs.find((n) => n.id === near.id);
      if (npc) {
        npc.chatsRemembered += 1;
        npc.yaw = Math.atan2(this.playerX - npc.x, this.playerZ - npc.z);
        const line =
          npc.chatsRemembered > 1
            ? `Hey friend, nice running into you again! ${npc.greetLines[npc.chatsRemembered % npc.greetLines.length]}`
            : npc.greetLines[0];
        this.callbacks.onOpenDialogue({
          entityId: npc.id,
          kind: 'npc',
          name: npc.name,
          role: npc.role,
          personality: npc.personality,
          ageGroup: npc.ageGroup,
          affinity: npc.affinity,
          isFriend: npc.isFriend,
          following: npc.following,
          waiting: npc.waiting,
          chatsRemembered: npc.chatsRemembered,
          currentLine: line,
        });
      }
    } else if (near.kind === 'vehicle') {
      this.triggerVehicleToggle();
    }
  }

  // ---- Internal Helpers ----

  private findNearestVehicle(maxDist: number): WorldVehicleEntity | null {
    let best: WorldVehicleEntity | null = null;
    let bestD = Infinity;
    for (const v of this.vehicles) {
      if (v.type === 'police_heli' || v.isAmbulance) continue; // Emergency AI units stay autonomous
      const d = Math.hypot(v.x - this.playerX, v.z - this.playerZ);
      const boatPierBonus = v.category === 'boat' ? 56 : 0;
      const reach = maxDist + Math.max(0, v.mesh.radius - 2.0) + boatPierBonus;
      if (d < reach && d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best;
  }

  private computeNearbyInteraction(): NearbyInteraction | null {
    if (this.spacePhase === 'moon_walk') {
      const distShip = Math.hypot(this.playerX - (MOON_CENTER.x - 10), this.playerZ - (MOON_CENTER.z - 8));
      if (distShip < 12) {
        return { kind: 'spacecraft', id: 'indra_v1', label: 'Board Indra-V1 Lunar Lander', sublabel: 'Moon Surface' };
      }
      return null;
    }
    if (this.spacePhase !== 'grounded' && !this.insidePropertyId) {
      return null;
    }

    if (this.insidePropertyId) {
      const lx = this.playerX - this.interiorSystem.originX;
      const lz = this.playerZ - this.interiorSystem.originZ;
      if (this.interiorSystem.isNearElevator(lx, lz)) {
        const nextF = this.currentFloor === 1 ? 'Floor 2' : this.currentFloor === 2 ? 'Rooftop' : 'Floor 1';
        return { kind: 'elevator', id: 'elevator', label: `Use Elevator -> ${nextF}`, sublabel: this.insideBuildingName || 'Building' };
      }
      if (this.interiorSystem.isNearFrontDoor(lx, lz, this.currentFloor) && !this.interiorSystem.doorOpen) {
        return { kind: 'interior_door', id: 'front_door', label: 'Open Entrance Door', sublabel: this.insideBuildingName || 'Building' };
      }
      return { kind: 'property', id: this.insidePropertyId, label: 'Exit to Street', sublabel: this.insideBuildingName || undefined };
    }

    // Check Indra-V1 Spacecraft at ISRA Vikram Spaceport Launchpad
    if (Math.hypot(this.playerX - SPACECRAFT_PAD_POS.x, this.playerZ - SPACECRAFT_PAD_POS.z) < 16) {
      return {
        kind: 'spacecraft',
        id: 'indra_v1',
        label: this.spacecraftUnlocked ? 'Board & Launch Indra-V1 Spacecraft' : 'Unlock Indra-V1 Spacecraft (₹6,500)',
        sublabel: 'ISRA Vikram Spaceport',
      };
    }

    for (const c of this.companions) {
      if (Math.hypot(c.x - this.playerX, c.z - this.playerZ) < 4.8) {
        return { kind: 'companion', id: c.id, label: `Talk to ${c.name}`, sublabel: 'Companion' };
      }
    }

    for (const n of this.npcs) {
      if (!n.char.group.visible || (n.knockedOutTimer || 0) > 0) continue;
      if (Math.hypot(n.x - this.playerX, n.z - this.playerZ) < 4.4) {
        return { kind: 'npc', id: n.id, label: `Talk to ${n.name}`, sublabel: n.role };
      }
    }

    // Active streamed island enterable buildings (hotels, police, hospital, skyscrapers, airport, government)
    for (const ib of this.activeIslandBuildings) {
      if (Math.hypot(ib.doorX - this.playerX, ib.doorZ - this.playerZ) < 10.5) {
        return { kind: 'landmark', id: ib.id, label: `Enter ${ib.name}`, sublabel: 'Multi-Floor Island Interior' };
      }
    }

    const nearSecretMatch = getNearbySecretLocation(this.playerX, this.playerZ, 28);
    if (nearSecretMatch) {
      const nearSecret = nearSecretMatch.secret;
      return {
        kind: 'secret_facility',
        id: nearSecret.id,
        label: `Investigate ${nearSecret.name}`,
        sublabel: `Clearance Lv.${nearSecret.requiredClearance} · ${nearSecret.category === 'moon_fiction' ? 'Fictional Moon Complex' : nearSecret.category === 'alien' ? 'Alien Research' : 'Classified Facility'}`,
      };
    }

    for (const p of PROPERTY_CATALOG) {
      if (Math.hypot(p.x - this.playerX, p.z - this.playerZ) < 10.5) {
        return { kind: 'property', id: p.id, label: `Enter ${p.name}`, sublabel: p.district };
      }
    }

    for (const lm of LANDMARKS) {
      const reach = Math.max(lm.width, lm.depth) * 0.62 + 5.0;
      if (Math.hypot(lm.x - this.playerX, lm.z - this.playerZ) < reach && lm.interactLabel) {
        return { kind: 'landmark', id: lm.id, label: lm.interactLabel, sublabel: lm.name };
      }
    }

    // Harbour / Island Port Dock interaction (board moored boat or launch boat)
    const nearPortRes = getNearestPort(this.playerX, this.playerZ, 28);
    if (nearPortRes) {
      return {
        kind: 'dock',
        id: nearPortRes.port.id,
        label: `Board / Launch Boat at ${nearPortRes.port.name}`,
        sublabel: 'Harbour Pier',
      };
    }

    return null;
  }

  private spawnBurst(x: number, y: number, z: number, count: number) {
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particles.length;
      slot.active = true;
      slot.x = x + (Math.random() - 0.5) * 0.7;
      slot.y = y + Math.random() * 0.4;
      slot.z = z + (Math.random() - 0.5) * 0.7;
      slot.vx = (Math.random() - 0.5) * 4.2;
      slot.vy = 1.6 + Math.random() * 3.0;
      slot.vz = (Math.random() - 0.5) * 4.2;
      slot.life = 0;
      slot.maxLife = 0.45 + Math.random() * 0.35;
      slot.scale = 0.7 + Math.random() * 0.8;
    }
  }

  private updateSkyAndLighting() {
    if (this.spacePhase === 'space_flight' || this.spacePhase === 'moon_walk') {
      this.scene.background = new THREE.Color(0x020617);
      if (this.scene.fog instanceof THREE.Fog) {
        this.scene.fog.color.setHex(0x020617);
        this.scene.fog.near = 420;
        this.scene.fog.far = 900;
      }
      this.rainLines.visible = false;
      return;
    }

    const sky = getSunAndSkyState(this.hour, this.weather);
    const bgColor = new THREE.Color(sky.skyColorHex);

    if (this.spacePhase === 'launching') {
      const spaceLerp = Math.min(1, this.spaceAltitudeKm / 120);
      bgColor.lerp(new THREE.Color(0x020617), spaceLerp);
    }

    if (this.underwater) {
      bgColor.setHex(0x0c4a6e);
      this.scene.background = bgColor;
      if (this.scene.fog instanceof THREE.Fog) {
        this.scene.fog.color.setHex(0x0e5b78);
        this.scene.fog.near = 2;
        this.scene.fog.far = 36;
      }
    } else {
      if (this.lightningFlash > 0.05) {
        bgColor.lerp(new THREE.Color(0xffffff), this.lightningFlash * 0.65);
      }
      this.scene.background = bgColor;
      if (this.scene.fog instanceof THREE.Fog) {
        this.scene.fog.color.setHex(sky.fogColorHex);
        const clearFar = this.graphics === 'low' ? 640 : 980;
        this.scene.fog.near = this.weather === 'fog' ? 32 : this.weather === 'thunderstorm' ? 56 : 145;
        this.scene.fog.far = this.weather === 'fog' ? 180 : this.weather === 'thunderstorm' ? 320 : clearFar;
      }
    }

    const blackoutActive = this.blackoutTimer > 0;
    const seasonAtmo = getSeasonAtmosphere(this.worldSimState.season);
    this.sunLight.color.setHex(blackoutActive ? 0x94a3b8 : sky.sunColorHex);
    this.sunLight.intensity =
      (blackoutActive ? sky.sunIntensity * 0.32 : sky.sunIntensity * seasonAtmo.sunWarmth) + this.lightningFlash * 2.5;
    this.hemiLight.intensity = blackoutActive ? sky.hemiIntensity * 0.42 : sky.hemiIntensity;

    const sunOrbitR = 260;
    const sx = Math.cos(sky.sunAngleRad) * sunOrbitR;
    const sy = Math.sin(sky.sunAngleRad) * sunOrbitR;
    const sz = -65;
    this.sunMesh.position.set(sx, sy, sz);
    this.sunMesh.visible = sy > -14;
    this.moonMesh.position.set(-sx, -sy, -sz);
    this.moonMesh.visible = -sy > -14;

    if (sy > 5) {
      this.sunLight.position.set(this.playerX + sx * 0.32, Math.max(28, sy * 0.45), this.playerZ + sz * 0.32);
    } else {
      this.sunLight.position.set(this.playerX - sx * 0.25, 50, this.playerZ - sz * 0.25);
    }
    this.sunLight.target.position.set(this.playerX, 0, this.playerZ);

    this.starsMat.opacity = blackoutActive ? Math.max(0.75, sky.starOpacity) : sky.starOpacity;
    const glow = blackoutActive ? 0.0 : sky.streetLightsOn ? 1.55 : 0.08;
    for (const m of this.streetLampMaterials) m.emissiveIntensity = glow;
    const winGlow = blackoutActive ? 0.0 : sky.streetLightsOn ? 0.68 : 0.08;
    for (const m of this.buildingWindowMaterials) m.emissiveIntensity = winGlow;

    this.rainLines.visible = (this.weather === 'rain' || this.weather === 'thunderstorm') && !this.underwater;
  }

  private snapCameraToGameplay() {
    if (this.currentVehicle) {
      const v = this.currentVehicle;
      const d =
        v.type === 'airliner' || v.type === 'cruise_ship' || v.type === 'cargo_ship'
          ? 24
          : v.category === 'air'
            ? 14
            : v.category === 'boat'
              ? 13
              : 9.5;
      const h = v.category === 'boat' ? 5.2 : 4.8;
      this.camCurrentPos.set(v.x - Math.sin(v.yaw) * d, v.y + h, v.z - Math.cos(v.yaw) * d);
      this.camCurrentLook.set(v.x + Math.sin(v.yaw) * 4, v.y + 1.8, v.z + Math.cos(v.yaw) * 4);
    } else {
      const isIndoorsClosed = Boolean(this.insidePropertyId) && !this.onRooftop && this.playerY < 7.8;
      const dist = isIndoorsClosed ? 4.5 : 6.8;
      const h = isIndoorsClosed ? 2.05 : 2.75;
      this.camCurrentPos.set(
        this.playerX - Math.sin(this.camYaw) * dist,
        this.playerY + h,
        this.playerZ - Math.cos(this.camYaw) * dist
      );
      this.camCurrentLook.set(
        this.playerX + Math.sin(this.camYaw) * 4.0,
        this.playerY + 2.0,
        this.playerZ + Math.cos(this.camYaw) * 4.0
      );
    }
    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camCurrentLook);
  }

  // ---- Main Simulation Loop ----

  private scheduleNextFrame() {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(this.tick, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = () => {
    if (this.disposed) return;
    const nowMs = performance.now();
    const rawDt = Math.max(0.001, (nowMs - this.lastFrameMs) / 1000);
    this.lastFrameMs = nowMs;
    this.fpsSmooth = this.fpsSmooth * 0.92 + Math.min(120, 1 / rawDt) * 0.08;
    const dt = Math.min(rawDt, 0.05);
    this.elapsedSec += dt;

    let simDt = dt;
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      simDt = 0;
    }

    if (this.screenState === 'title') {
      this.stepTitleFlyover(dt);
    } else if (this.screenState === 'playing') {
      this.stepClockAndWeather(dt);
      if (this.insidePropertyId) {
        this.interiorSystem.update(dt);
      }
      this.spaceSystem.update(
        dt,
        this.spacePhase === 'launching' || this.spacePhase === 'space_flight'
      );

      if (simDt > 0) {
        if (
          this.spacePhase === 'countdown' ||
          this.spacePhase === 'launching' ||
          this.spacePhase === 'space_flight'
        ) {
          this.stepSpaceExploration(simDt);
        } else if (this.currentVehicle) {
          this.stepPlayerDriving(simDt);
        } else {
          this.stepPlayerOnFoot(simDt);
        }

        if (this.spacePhase === 'grounded') {
          this.stepTrafficAI(simDt);
          this.stepAmbulanceAI(simDt);
          this.stepPoliceAndWanted(simDt);
          this.stepAllVehicleCollisions(simDt);
          this.stepVehicleWaterAndSpinners(simDt);
          this.stepNpcsAndCompanions(simDt);
          this.stepHostiles(simDt);
          this.stepCombatAndDestruction(simDt);
          this.stepJobAndMissionCheckpoints(simDt);

          // Garuda Defense Base restricted zone alert
          this.restrictedWarnCooldown = Math.max(0, this.restrictedWarnCooldown - simDt);
          if (!this.insidePropertyId && isInsideRestrictedZone(this.playerX, this.playerZ)) {
            if (this.wantedLevel < 4) {
              this.setWantedStars(4);
            }
            if (this.restrictedWarnCooldown <= 0) {
              this.restrictedWarnCooldown = 8;
              soundEngine.playSfx('siren', 1.1);
              this.callbacks.onToast('RESTRICTED ZONE: Garuda Defense Base! 4-Star Tactical Alert!');
            }
          }
        } else {
          this.stepCombatAndDestruction(simDt);
        }
      }
      this.stepAmbientWorld(dt);
      this.stepParticles(dt);
      this.stepWorldStreaming();
      this.stepGameplayCamera(dt);

      if (nowMs - this.lastHudPushMs >= 110) {
        this.lastHudPushMs = nowMs;
        this.pushHudSnapshot();
      }
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  };

  private stepSpaceExploration(dt: number) {
    if (this.spacePhase === 'countdown') {
      this.launchTimer -= dt;
      this.cameraTrauma = Math.max(this.cameraTrauma, 0.22);
      if (Math.random() < 0.45) {
        this.spawnBurst(
          SPACECRAFT_PAD_POS.x + (Math.random() - 0.5) * 3.5,
          1.2,
          SPACECRAFT_PAD_POS.z + (Math.random() - 0.5) * 3.5,
          2
        );
      }
      if (this.launchTimer <= 0) {
        this.spacePhase = 'launching';
        this.launchTimer = 0;
        this.spaceSystem.spaceSceneGroup.visible = true;
        soundEngine.playSfx('rocket', 1.4);
        this.callbacks.onToast('LIFTOFF! Indra-V1 ascending past Karman Line...');
      }
      return;
    }

    if (this.spacePhase === 'launching') {
      this.launchTimer += dt;
      const climbSpd = 18 + this.launchTimer * 26;
      this.spaceSystem.spacecraftGroup.position.y += climbSpd * dt;
      this.spaceAltitudeKm = Math.min(420, Math.round(this.launchTimer * this.launchTimer * 36));
      this.cameraTrauma = Math.max(this.cameraTrauma, 0.32);

      const pos = this.spaceSystem.spacecraftGroup.position;
      this.playerX = pos.x;
      this.playerY = pos.y;
      this.playerZ = pos.z;

      if (Math.random() < 0.65) {
        this.spawnBurst(pos.x, Math.max(1, pos.y - 4), pos.z, 3);
      }

      if (this.launchTimer >= 3.4 || this.spaceAltitudeKm >= 420) {
        this.spacePhase = 'space_flight';
        this.spaceLocation = 'earth_orbit';
        this.spaceAltitudeKm = 420;
        this.shipState = {
          ...this.shipState,
          x: SPACE_ORIGIN.x,
          y: SPACE_ORIGIN.y + 8,
          z: SPACE_ORIGIN.z + 25,
          vx: 0,
          vy: 0,
          vz: 0,
          yaw: Math.PI,
          pitch: 0,
        };
        this.spaceSystem.spacecraftGroup.position.set(this.shipState.x, this.shipState.y, this.shipState.z);
        this.spaceSystem.spacecraftGroup.rotation.set(0, Math.PI, 0);
        this.completeSpaceMissionIfEligible('space_orbit_cal');
        this.callbacks.onToast('Orbit Achieved (420 km)! Pilot Indra-V1 or open Space Map to visit Moon & Station.');
      }
      return;
    }

    // Zero-G Spacecraft Piloting (space_flight)
    let thrust = this.mobileInput.joyY;
    let strafe = this.mobileInput.joyX;
    let yawDelta = this.mobileInput.steer;
    let vertical = 0;

    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp') || this.mobileInput.accel) thrust += 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown') || this.mobileInput.brake) thrust -= 1;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) yawDelta += 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) yawDelta -= 1;
    if (this.keysHeld.has('Space') || this.keysHeld.has('KeyR') || this.mobileInput.ascend) vertical += 1;
    if (this.keysHeld.has('ControlLeft') || this.keysHeld.has('KeyQ') || this.mobileInput.descend) vertical -= 1;

    const boost = this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight') || this.mobileInput.boost;

    this.shipState = stepSpacecraftFlight(
      this.shipState,
      {
        thrust: THREE.MathUtils.clamp(thrust, -1, 1),
        strafe: THREE.MathUtils.clamp(strafe, -1, 1),
        yawDelta: THREE.MathUtils.clamp(yawDelta, -1, 1),
        vertical: THREE.MathUtils.clamp(vertical, -1, 1),
        boost,
      },
      dt
    );

    // Keep ship inside generous 3D orbital sector around SPACE_ORIGIN
    this.shipState.x = THREE.MathUtils.clamp(this.shipState.x, SPACE_ORIGIN.x - 240, SPACE_ORIGIN.x + 240);
    this.shipState.y = THREE.MathUtils.clamp(this.shipState.y, SPACE_ORIGIN.y - 90, SPACE_ORIGIN.y + 120);
    this.shipState.z = THREE.MathUtils.clamp(this.shipState.z, SPACE_ORIGIN.z - 260, SPACE_ORIGIN.z + 180);

    this.spaceSystem.spacecraftGroup.position.set(this.shipState.x, this.shipState.y, this.shipState.z);
    this.spaceSystem.spacecraftGroup.rotation.set(this.shipState.pitch, this.shipState.yaw, -yawDelta * 0.28);

    this.playerX = this.shipState.x;
    this.playerY = this.shipState.y;
    this.playerZ = this.shipState.z;
    this.playerYaw = this.shipState.yaw;

    const distMoon = Math.hypot(this.shipState.x - MOON_CENTER.x, this.shipState.z - MOON_CENTER.z);
    const distStation = Math.hypot(this.shipState.x - STATION_CENTER.x, this.shipState.z - STATION_CENTER.z);
    if (distMoon < 65) {
      this.spaceLocation = 'moon_surface';
      this.spaceAltitudeKm = 384400;
    } else if (distStation < 55) {
      this.spaceLocation = 'indra_station';
      this.spaceAltitudeKm = 435;
    } else {
      this.spaceLocation = 'earth_orbit';
      this.spaceAltitudeKm = 420;
    }
  }

  private stepTitleFlyover(dt: number) {
    this.titleOrbitAngle += dt * 0.12;
    const r = 46;
    const cx = Math.cos(this.titleOrbitAngle) * r;
    const cz = Math.sin(this.titleOrbitAngle) * r;
    this.camera.position.set(cx, 21 + Math.sin(this.titleOrbitAngle * 1.4) * 2.5, cz);
    this.camera.lookAt(0, 7.5, 0);
    this.stepAmbientWorld(dt);
    this.stepNpcsAndCompanions(dt * 0.65);
  }

  private stepClockAndWeather(dt: number) {
    const prevHourFloor = Math.floor(this.hour);
    this.hour += dt / 35;
    if (this.hour >= 24) {
      this.hour -= 24;
      this.day += 1;
      this.callbacks.onClockAdvance(this.hour, this.day);
    } else if (Math.floor(this.hour) !== prevHourFloor) {
      this.callbacks.onClockAdvance(this.hour, this.day);
    }

    if (this.weather === 'thunderstorm') {
      this.nextThunderTimer -= dt;
      if (this.nextThunderTimer <= 0) {
        this.lightningFlash = 1.0;
        this.nextThunderTimer = 5 + Math.random() * 8;
        soundEngine.playSfx('thunder', 1.2);
      }
    }
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.4);
    }

    this.updateSkyAndLighting();

    if (this.rainLines.visible) {
      const posAttr = this.rainLines.geometry.attributes.position as THREE.BufferAttribute;
      const arr = this.rainPositions;
      const speed = this.weather === 'thunderstorm' ? 32 : 22;
      const cx = this.currentVehicle ? this.currentVehicle.x : this.playerX;
      const cz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
      for (let i = 0; i < arr.length; i += 6) {
        arr[i + 1] -= speed * dt;
        arr[i + 4] -= speed * dt;
        if (arr[i + 1] < 0) {
          const rx = cx + (Math.random() - 0.5) * 84;
          const rz = cz + (Math.random() - 0.5) * 84;
          const ry = 24 + Math.random() * 14;
          arr[i] = rx;
          arr[i + 1] = ry;
          arr[i + 2] = rz;
          arr[i + 3] = rx - 0.2;
          arr[i + 4] = ry - 1.3;
          arr[i + 5] = rz;
        }
      }
      posAttr.needsUpdate = true;
    }
  }

  private stepPlayerOnFoot(dt: number) {
    // Decrement timers & consume buffered combat/dodge inputs for instant, responsive controls
    this.impairmentTimer = Math.max(0, this.impairmentTimer - dt);
    if (this.comboResetTimer > 0) {
      this.comboResetTimer = Math.max(0, this.comboResetTimer - dt);
      if (this.comboResetTimer === 0) this.punchComboStep = 0;
    }
    if (this.attackBufferTimer > 0) {
      this.attackBufferTimer = Math.max(0, this.attackBufferTimer - dt);
      if (this.fireCooldown <= 0 && this.reloadTimer <= 0) {
        this.attackBufferTimer = 0;
        this.triggerPrimaryAttack();
      }
    }
    if (this.kickBufferTimer > 0) {
      this.kickBufferTimer = Math.max(0, this.kickBufferTimer - dt);
      if (this.kickAnimTimer <= 0.04) {
        this.kickBufferTimer = 0;
        this.triggerKick();
      }
    }
    if (this.dodgeBufferTimer > 0) {
      this.dodgeBufferTimer = Math.max(0, this.dodgeBufferTimer - dt);
      if (this.dodgeTimer <= 0.02) {
        this.dodgeBufferTimer = 0;
        this.triggerDodge();
      }
    }

    let moveX = this.mobileInput.joyX;
    let moveZ = this.mobileInput.joyY;

    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) moveZ += 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) moveZ -= 1;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) moveX -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) moveX += 1;

    const mag = Math.hypot(moveX, moveZ);
    const wantsSprint = this.mobileInput.sprint || this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight');
    const sprinting = wantsSprint && mag > 0.08 && this.stamina > 4 && this.impairmentTimer <= 0;

    if (sprinting) {
      this.stamina = Math.max(0, this.stamina - 16 * dt);
    } else {
      this.stamina = Math.min(100, this.stamina + (mag > 0.08 ? 12 : 24) * dt);
    }

    const isMoonWalk = this.spacePhase === 'moon_walk';
    const waterDepth =
      this.insidePropertyId || isMoonWalk ? 0 : getWaterDepthAt(this.playerX, this.playerZ, this.playerY);
    const wasInWater = this.inWater;
    this.inWater = waterDepth > 0.72;
    if (this.inWater && !wasInWater) {
      soundEngine.playSfx('splash', 1.1);
      this.spawnBurst(this.playerX, WATER_SURFACE_Y + 0.2, this.playerZ, 10);
      this.isSitting = false;
    }

    // Evaluate mountain terrain slope for climbable mountain peaks (Vindhya 62m & Sahyadri 48m)
    const slopeInfo =
      !this.insidePropertyId && !isMoonWalk && !this.inWater
        ? evaluateMountainSlope(this.playerX, this.playerZ)
        : { slopeDeg: 0, isClimbing: false, speedMultiplier: 1 };
    this.isClimbing = slopeInfo.isClimbing;
    this.terrainSlopeDeg = Math.round(slopeInfo.slopeDeg);

    if (this.inWater && sprinting && mag > 0.08) {
      this.stamina = Math.max(0, this.stamina - 8 * dt);
    } else if (this.isClimbing && mag > 0.08) {
      this.stamina = Math.max(0, this.stamina - (sprinting ? 10 : 3.5) * dt);
    }

    const impairMul = this.impairmentTimer > 0 ? 0.55 : 1.0;

    if (mag > 0.08) {
      this.isSitting = false;
      const nx = moveX / Math.max(1, mag);
      const nz = moveZ / Math.max(1, mag);

      const forwardX = Math.sin(this.camYaw);
      const forwardZ = Math.cos(this.camYaw);
      const rightX = -Math.cos(this.camYaw);
      const rightZ = Math.sin(this.camYaw);

      const dirX = forwardX * nz + rightX * nx;
      const dirZ = forwardZ * nz + rightZ * nx;
      const baseSpeed = isMoonWalk
        ? sprinting
          ? 7.2
          : 4.8
        : this.inWater
          ? sprinting
            ? 5.8
            : 4.0
          : sprinting
            ? 9.8
            : 5.6;
      const speed = baseSpeed * impairMul * (this.isClimbing ? slopeInfo.speedMultiplier : 1.0);

      let targetX = this.playerX + dirX * speed * dt;
      let targetZ = this.playerZ + dirZ * speed * dt;

      if (isMoonWalk) {
        const dxM = targetX - MOON_CENTER.x;
        const dzM = targetZ - MOON_CENTER.z;
        const rM = Math.hypot(dxM, dzM);
        if (rM > 26) {
          targetX = MOON_CENTER.x + (dxM / rM) * 26;
          targetZ = MOON_CENTER.z + (dzM / rM) * 26;
        }
        this.playerX = targetX;
        this.playerZ = targetZ;
      } else if (this.insidePropertyId) {
        const ox = this.interiorSystem.originX;
        const oz = this.interiorSystem.originZ;
        const floorCols = this.interiorSystem.getWallCollidersForFloor(this.currentFloor);
        const res = resolveCollisionAABB(targetX, targetZ, 0.48, floorCols, 9999);
        targetX = THREE.MathUtils.clamp(res.x, ox - 13.5, ox + 13.5);
        targetZ = THREE.MathUtils.clamp(res.z, oz - 11.5, oz + 17.5);
        this.playerX = targetX;
        this.playerZ = targetZ;

        // Walking out through the open front door on Floor 1 returns smoothly to the street
        const localZ = this.playerZ - oz;
        const localX = this.playerX - ox;
        if (this.interiorSystem.doorOpen && this.currentFloor === 1 && localZ > 9.35 && Math.abs(localX) < 1.8) {
          this.exitPropertyInterior();
          return;
        }
      } else {
        const res = resolveCollisionAABB(
          targetX,
          targetZ,
          0.55,
          this.getWorldCollidersAt(targetX, targetZ),
          OCEAN_WORLD_LIMIT - 16
        );
        targetX = res.x;
        targetZ = res.z;

        // Solid 3D Tree Trunk Collision (mainland, mountain pines & all 9 island groves)
        const nearTrees = this.getNearbyTrees(targetX, targetZ);
        const treeRes = resolveTreeCollisions(targetX, targetZ, 0.55, nearTrees, this.playerY);
        if (treeRes.collided) {
          targetX = treeRes.x;
          targetZ = treeRes.z;
          if (treeRes.hitTreeIndex !== undefined && (this.treeShakeTimers.get(treeRes.hitTreeIndex) || 0) <= 0.1) {
            this.treeShakeTimers.set(treeRes.hitTreeIndex, 0.42);
            this.spawnBurst(targetX, this.playerY + 2.6, targetZ, 3);
          }
        }

        // Solid 3D Mountain Boulder & Rock Collision (player never walks through boulders!)
        const rockRes = resolveRockCollisions(targetX, targetZ, 0.55, this.getNearbyRocks(targetX, targetZ), this.playerY);
        if (rockRes.collided) {
          targetX = rockRes.x;
          targetZ = rockRes.z;
        }

        // Solid collision against all grounded vehicles (player never walks through cars/bikes!)
        for (const v of this.vehicles) {
          if (Math.abs(v.y - this.playerY) > 2.5) continue;
          const sep = resolveCircleSeparation(targetX, targetZ, 0.55, v.x, v.z, v.mesh.radius * 0.92);
          targetX = sep.x;
          targetZ = sep.z;
        }
        // Solid collision against nearby standing NPCs
        for (const n of this.npcs) {
          if (!n.char.group.visible || (n.knockedOutTimer || 0) > 0) continue;
          const sep = resolveCircleSeparation(targetX, targetZ, 0.45, n.x, n.z, 0.45);
          targetX = sep.x;
          targetZ = sep.z;
        }

        this.playerX = targetX;
        this.playerZ = targetZ;
      }

      const targetYaw = Math.atan2(dirX, dirZ);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * Math.min(1, dt * 13);

      this.playerWalkPhase += speed * dt * (this.inWater ? 1.8 : this.isClimbing ? 2.5 : 2.1);
      this.stepSoundCooldown -= dt;
      if (this.inWater && this.stepSoundCooldown <= 0) {
        soundEngine.playSfx('splash', 0.45);
        this.spawnBurst(this.playerX, WATER_SURFACE_Y + 0.08, this.playerZ, 3);
        this.stepSoundCooldown = 0.52;
      } else if (this.playerGrounded && !this.inWater && this.stepSoundCooldown <= 0) {
        soundEngine.playSfx('footstep');
        this.stepSoundCooldown = sprinting ? 0.27 : 0.42;
      }
    } else {
      this.playerWalkPhase = THREE.MathUtils.damp(this.playerWalkPhase, 0, 8, dt);
    }

    if (this.inWater) {
      // Swimming & Diving buoyancy (follows rolling ocean waves at surface!)
      const bedY = terrainBedHeightAt(this.playerX, this.playerZ);
      const waveY = getOceanWaveHeight(this.playerX, this.playerZ, this.elapsedSec);
      const surfaceSwimY = WATER_SURFACE_Y + waveY - 1.15;
      const diveHeld = this.mobileInput.descend || this.keysHeld.has('KeyQ') || this.keysHeld.has('ControlLeft');
      const surfaceHeld = this.mobileInput.ascend || this.keysHeld.has('Space');

      if (diveHeld) {
        this.playerY = Math.max(bedY + 0.35, this.playerY - 2.6 * dt);
      } else if (surfaceHeld) {
        this.playerY = Math.min(surfaceSwimY, this.playerY + 3.2 * dt);
      } else {
        this.playerY = THREE.MathUtils.damp(this.playerY, surfaceSwimY, 2.2, dt);
      }
      this.playerVy = 0;
      this.playerGrounded = false;
      this.fallStartY = this.playerY;
      this.underwater = this.playerY + 1.45 < WATER_SURFACE_Y;
      if (this.underwater) {
        this.oxygen = Math.max(0, this.oxygen - 12 * dt);
        if (this.oxygen <= 1) {
          this.playerY = surfaceSwimY;
          this.underwater = false;
          this.callbacks.onToast('Surfaced for air!');
        }
      } else {
        this.oxygen = Math.min(100, this.oxygen + 28 * dt);
      }
    } else {
      this.underwater = false;
      this.oxygen = Math.min(100, this.oxygen + 35 * dt);

      if (this.playerGrounded) {
        this.coyoteTimer = 0.12;
        this.fallStartY = this.playerY;
      } else {
        this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
        this.fallStartY = Math.max(this.fallStartY, this.playerY);
      }

      if (this.jumpBufferTimer > 0) {
        this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
        if (this.coyoteTimer > 0) {
          this.playerVy = isMoonWalk ? 7.8 : this.isClimbing ? 8.8 : 7.9;
          this.playerGrounded = false;
          this.coyoteTimer = 0;
          this.jumpBufferTimer = 0;
          this.isSitting = false;
          this.fallStartY = this.playerY;
          this.squashX = 0.84;
          this.squashY = 1.2;
          soundEngine.playSfx('jump');
          this.spawnBurst(this.playerX, this.playerY + 0.2, this.playerZ, 4);
        }
      }

      let groundY = 0;
      let ceilingY = 999;
      if (isMoonWalk) {
        groundY = MOON_CENTER.surfaceY;
      } else if (this.insidePropertyId) {
        const localX = this.playerX - this.interiorSystem.originX;
        const localZ = this.playerZ - this.interiorSystem.originZ;
        const localY = this.playerY - this.interiorSystem.originY;
        const mf = getMultiFloorInteriorHeight(localX, localZ, localY);
        groundY = this.interiorSystem.originY + mf.floorY;
        ceilingY = this.interiorSystem.originY + mf.ceilingY;
        this.currentFloor = mf.floorNumber;
        this.onRooftop = mf.onRooftop;
      } else {
        groundY = groundHeightAt(this.playerX, this.playerZ);
      }

      const gravity = isMoonWalk ? 4.2 : 21.5;

      // Stepping off a rooftop ledge or high drop transitions immediately into airborne falling!
      // On mountain slopes, allow smooth downhill walking without false fall-triggers up to 1.25m step
      const dropThresh = this.isClimbing ? 1.35 : 0.48;
      if (this.playerGrounded && this.playerY > groundY + dropThresh) {
        this.playerGrounded = false;
        this.fallStartY = this.playerY;
      }

      if (!this.playerGrounded || this.playerY > groundY + 0.02) {
        this.playerVy -= gravity * dt;
        this.playerY += this.playerVy * dt;
        // Solid ceiling collision inside multi-floor buildings (prevents clipping into Floor 2/Rooftop from below!)
        if (this.insidePropertyId && this.playerY + 1.85 > ceilingY && this.playerVy > 0) {
          this.playerY = Math.max(groundY, ceilingY - 1.85);
          this.playerVy = 0;
        }
        this.fallStartY = Math.max(this.fallStartY, this.playerY);

        if (this.playerY <= groundY) {
          const fallHeight = Math.max(0, this.fallStartY - groundY);
          this.playerY = groundY;
          this.playerVy = 0;
          if (!this.playerGrounded) {
            this.playerGrounded = true;
            this.fallStartY = groundY;

            if (!isMoonWalk && fallHeight >= 4.5) {
              const fallRes = computeFallDamage(fallHeight);
              this.lastFallHeight = Math.round(fallHeight * 10) / 10;
              if (fallRes.damage > 0) {
                this.impairmentTimer = Math.max(this.impairmentTimer, fallRes.impairmentSec);
                this.squashX = 1.38;
                this.squashY = 0.62;
                this.cameraTrauma = Math.min(1, this.cameraTrauma + (fallRes.severity === 'heavy' ? 0.65 : 0.35));
                soundEngine.playSfx('crash', 0.85);
                this.spawnBurst(this.playerX, groundY + 0.2, this.playerZ, 12);
                this.callbacks.onToast(
                  `Hard ${this.lastFallHeight.toFixed(1)}m fall! -${fallRes.damage} HP (Recovering...)`
                );
                this.callbacks.onPlayerDamaged(fallRes.damage, 'Fall Impact', false, false);
              }
            } else {
              this.squashX = 1.22;
              this.squashY = 0.78;
              soundEngine.playSfx('land');
              this.spawnBurst(this.playerX, groundY + 0.1, this.playerZ, 5);
            }
          }
        }
      } else {
        this.playerY = groundY;
        this.fallStartY = groundY;
      }
    }

    this.squashX = THREE.MathUtils.damp(this.squashX, 1, 12, dt);
    this.squashY = THREE.MathUtils.damp(this.squashY, 1, 12, dt);

    // Apply Dodge sidestep burst with solid building & tree collisions
    if (this.dodgeTimer > 0 && !this.inWater && !isMoonWalk) {
      const dodgeSpd = 12.8;
      const nxD = this.playerX + this.dodgeDirX * dodgeSpd * dt;
      const nzD = this.playerZ + this.dodgeDirZ * dodgeSpd * dt;
      if (this.insidePropertyId) {
        const floorCols = this.interiorSystem.getWallCollidersForFloor(this.currentFloor);
        const dRes = resolveCollisionAABB(nxD, nzD, 0.48, floorCols, 9999);
        this.playerX = dRes.x;
        this.playerZ = dRes.z;
      } else {
        const dRes = resolveCollisionAABB(
          nxD,
          nzD,
          0.55,
          this.getWorldCollidersAt(nxD, nzD),
          OCEAN_WORLD_LIMIT - 16
        );
        const tRes = resolveTreeCollisions(dRes.x, dRes.z, 0.55, this.getNearbyTrees(dRes.x, dRes.z), this.playerY);
        const rRes = resolveRockCollisions(tRes.x, tRes.z, 0.55, this.getNearbyRocks(tRes.x, tRes.z), this.playerY);
        this.playerX = rRes.x;
        this.playerZ = rRes.z;
      }
    }

    // Apply transforms & AAA blended skeletal animations with foot-slope IK, 5-finger articulation & facial expressions
    this.playerChar.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerChar.group.rotation.y = this.playerYaw;
    this.playerChar.bodyRoot.scale.set(this.squashX, this.squashY, this.squashX);

    const isFallingFast = !this.playerGrounded && this.playerVy < -5.2;
    const moving = mag > 0.08 && this.playerGrounded;
    const swing = moving ? Math.sin(this.playerWalkPhase) * (sprinting ? 0.84 : 0.52) : 0;
    const def = WEAPON_CATALOG.find((w) => w.id === this.equippedWeapon);
    const isGun = Boolean(def && def.category !== 'melee' && !def.isSuperweapon);

    const p = this.reusablePose;
    p.bodyPitch = this.inWater
      ? Math.PI * 0.44
      : this.isClimbing && mag > 0.08
        ? 0.32
        : this.dodgeTimer > 0
          ? 0.28
          : isFallingFast
            ? -0.18
            : sprinting
              ? 0.1
              : 0;
    p.bodyY = this.isSitting ? -0.34 : this.inWater ? 0.85 : 0;
    p.torsoTwistY = moving ? swing * 0.14 : 0;
    p.torsoPitchX = 0;
    p.torsoLeanZ = this.dodgeTimer > 0 ? 0.24 : 0;
    p.headYaw = !moving && !this.isBlocking && this.attackAnimTimer <= 0 ? Math.sin(this.elapsedSec * 0.85) * 0.18 : 0;
    p.headPitch = this.isClimbing ? -0.25 : 0;
    p.leftAnkleX = 0;
    p.rightAnkleX = 0;
    p.fingerCurlL = isGun ? 0.85 : this.isBlocking ? 1.1 : 0.22;
    p.fingerCurlR = isGun || this.equippedWeapon !== 'fists' ? 1.05 : this.attackAnimTimer > 0 ? 1.2 : 0.25;
    p.expression =
      this.attackAnimTimer > 0 || this.kickAnimTimer > 0
        ? 'angry'
        : this.isClimbing || sprinting || isGun
          ? 'focused'
          : this.isSitting
            ? 'happy'
            : 'neutral';

    if (this.inWater) {
      this.playerAnimState = 'Swimming';
      const stroke = Math.sin(this.elapsedSec * 5.2 + this.playerWalkPhase);
      p.leftShoulderX = -Math.PI * 0.75 + stroke * 0.65;
      p.leftShoulderY = 0;
      p.leftShoulderZ = 0.15;
      p.rightShoulderX = -Math.PI * 0.75 - stroke * 0.65;
      p.rightShoulderY = 0;
      p.rightShoulderZ = -0.15;
      p.leftElbowX = -0.35;
      p.rightElbowX = -0.35;
      p.leftHipX = stroke * 0.45;
      p.rightHipX = -stroke * 0.45;
      p.leftKneeX = 0.22;
      p.rightKneeX = 0.22;
      p.fingerCurlL = 0.08;
      p.fingerCurlR = 0.08;
    } else if (this.isClimbing && mag > 0.08 && this.playerGrounded && this.attackAnimTimer <= 0 && this.kickAnimTimer <= 0) {
      this.playerAnimState = 'Climbing';
      const climb = Math.sin(this.playerWalkPhase * 1.15);
      p.leftShoulderX = -1.75 + climb * 0.68;
      p.leftShoulderY = 0;
      p.leftShoulderZ = 0.22;
      p.rightShoulderX = -1.75 - climb * 0.68;
      p.rightShoulderY = 0;
      p.rightShoulderZ = -0.22;
      p.leftElbowX = -0.65;
      p.rightElbowX = -0.65;
      p.leftHipX = -0.55 - climb * 0.58;
      p.rightHipX = -0.55 + climb * 0.58;
      p.leftKneeX = 0.85 + Math.max(0, climb * 0.45);
      p.rightKneeX = 0.85 + Math.max(0, -climb * 0.45);
      p.torsoTwistY = climb * 0.16;
      p.fingerCurlL = 0.95;
      p.fingerCurlR = 0.95;
    } else {
      p.leftHipX = this.isSitting ? -1.42 : isFallingFast ? -0.35 : swing;
      p.rightHipX = this.isSitting ? -1.42 : isFallingFast ? 0.28 : -swing;
      p.leftKneeX = this.isSitting ? 1.4 : isFallingFast ? 0.45 : moving ? Math.max(0.05, -swing * 0.85) : 0.04;
      p.rightKneeX = this.isSitting ? 1.4 : isFallingFast ? 0.55 : moving ? Math.max(0.05, swing * 0.85) : 0.04;

      if (isFallingFast) {
        this.playerAnimState = 'Falling';
        const flail = Math.sin(this.elapsedSec * 14) * 0.28;
        p.leftShoulderX = -2.2 + flail;
        p.leftShoulderY = 0;
        p.leftShoulderZ = 0.45;
        p.rightShoulderX = -2.2 - flail;
        p.rightShoulderY = 0;
        p.rightShoulderZ = -0.45;
        p.leftElbowX = -0.25;
        p.rightElbowX = -0.25;
        p.expression = 'surprised';
      } else if (this.kickAnimTimer > 0) {
        this.playerAnimState = 'Kicking';
        const k = Math.sin((this.kickAnimTimer / 0.34) * Math.PI);
        p.rightHipX = -1.52 * k;
        p.rightKneeX = 0.15;
        p.torsoPitchX = -0.26 * k;
        p.leftShoulderX = -0.6;
        p.leftShoulderY = 0;
        p.leftShoulderZ = 0.35;
        p.rightShoulderX = 0.35;
        p.rightShoulderY = 0;
        p.rightShoulderZ = -0.35;
        p.leftElbowX = -0.4;
        p.rightElbowX = -0.4;
      } else if (this.isBlocking) {
        this.playerAnimState = 'Blocking';
        p.leftShoulderX = -1.25;
        p.leftShoulderY = 0.45;
        p.leftShoulderZ = -0.25;
        p.rightShoulderX = -1.25;
        p.rightShoulderY = -0.45;
        p.rightShoulderZ = 0.25;
        p.leftElbowX = -1.25;
        p.rightElbowX = -1.25;
        p.torsoPitchX = 0.14;
      } else if (this.attackAnimTimer > 0) {
        this.playerAnimState = isGun ? 'Firing' : 'Combat';
        const punch = Math.sin(Math.min(1, this.attackAnimTimer / 0.22) * Math.PI);
        if (isGun) {
          p.rightShoulderX = -Math.PI * 0.5 - punch * 0.14;
          p.rightShoulderY = 0;
          p.rightShoulderZ = 0;
          p.rightElbowX = 0;
          p.leftShoulderX = -1.1;
          p.leftShoulderY = -0.35;
          p.leftShoulderZ = 0;
          p.leftElbowX = -0.45;
        } else if (this.punchComboStep === 1) {
          p.leftShoulderX = -1.58 * punch;
          p.leftShoulderY = -0.18;
          p.leftShoulderZ = 0;
          p.leftElbowX = -0.18;
          p.rightShoulderX = -0.85;
          p.rightShoulderY = 0.25;
          p.rightShoulderZ = 0.15;
          p.rightElbowX = -0.95;
          p.torsoTwistY = -0.38 * punch;
        } else if (this.punchComboStep === 2) {
          p.rightShoulderX = -2.15 * punch;
          p.rightShoulderY = 0.22;
          p.rightShoulderZ = -0.12;
          p.rightElbowX = -0.55;
          p.leftShoulderX = -0.65;
          p.leftShoulderY = -0.2;
          p.leftShoulderZ = 0.2;
          p.leftElbowX = -0.45;
          p.torsoTwistY = 0.56 * punch;
          p.torsoPitchX = -0.18 * punch;
        } else {
          p.rightShoulderX = -1.65 * punch;
          p.rightShoulderY = 0.15;
          p.rightShoulderZ = 0;
          p.rightElbowX = -0.2;
          p.leftShoulderX = -0.75;
          p.leftShoulderY = -0.2;
          p.leftShoulderZ = -0.15;
          p.leftElbowX = -0.85;
          p.torsoTwistY = 0.44 * punch;
        }
      } else if (this.reloadTimer > 0) {
        this.playerAnimState = 'Reloading';
        p.rightShoulderX = -0.95;
        p.rightShoulderY = 0.35;
        p.rightShoulderZ = 0;
        p.leftShoulderX = -1.05 + Math.sin(this.elapsedSec * 12) * 0.2;
        p.leftShoulderY = -0.4;
        p.leftShoulderZ = 0;
        p.leftElbowX = -0.85;
        p.rightElbowX = -0.75;
      } else if (isGun) {
        this.playerAnimState = moving ? (sprinting ? 'Sprint Armed' : 'Walk Armed') : 'Aiming';
        p.rightShoulderX = -0.48 + swing * 0.2;
        p.rightShoulderY = 0;
        p.rightShoulderZ = -0.05;
        p.rightElbowX = -0.32;
        p.leftShoulderX = -swing * 0.65;
        p.leftShoulderY = 0;
        p.leftShoulderZ = 0.05;
        p.leftElbowX = -0.22;
      } else {
        this.playerAnimState = this.isSitting
          ? 'Sitting'
          : !this.playerGrounded
            ? 'Jumping'
            : moving
              ? sprinting
                ? 'Running'
                : 'Walking'
              : 'Idle';
        p.leftShoulderX = this.isSitting ? -0.5 : -swing * 0.8;
        p.leftShoulderY = 0;
        p.leftShoulderZ = 0.06;
        p.rightShoulderX = this.isSitting ? -0.5 : swing * 0.8;
        p.rightShoulderY = 0;
        p.rightShoulderZ = -0.06;
        p.leftElbowX = this.isSitting ? -0.4 : -0.2 - Math.max(0, swing * 0.4);
        p.rightElbowX = this.isSitting ? -0.4 : -0.2 - Math.max(0, -swing * 0.4);
      }
    }

    // Deterministic conflict-free player animation state label
    this.playerAnimState = resolvePlayerAnimPriority({
      inWater: this.inWater,
      underwater: this.underwater,
      isClimbing: this.isClimbing,
      isFallingFast,
      playerGrounded: this.playerGrounded,
      kickActive: this.kickAnimTimer > 0,
      isBlocking: this.isBlocking,
      attackActive: this.attackAnimTimer > 0,
      isGun,
      reloading: this.reloadTimer > 0,
      isDodging: this.dodgeTimer > 0,
      isSitting: this.isSitting,
      moving,
      sprinting,
    });

    const slopeForIK = this.inWater || this.isSitting || !this.playerGrounded ? 0 : this.terrainSlopeDeg;
    applyBlendedCharacterRigPose(
      this.playerChar,
      p,
      this.elapsedSec,
      dt,
      slopeForIK,
      this.playerWalkPhase,
      moving,
      16
    );
  }

  private stepPlayerDriving(dt: number) {
    const v = this.currentVehicle!;
    const throttle = this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp') || this.mobileInput.accel ? 1 : 0;
    const brake = this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown') || this.mobileInput.brake ? 1 : 0;
    let steer = this.mobileInput.steer;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) steer += 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) steer -= 1;
    steer = THREE.MathUtils.clamp(steer, -1, 1);
    const handbrake = this.keysHeld.has('Space') || this.mobileInput.handbrake;
    const ascend = this.keysHeld.has('Space') || this.keysHeld.has('KeyR') || this.mobileInput.ascend;
    const descend = this.keysHeld.has('ShiftLeft') || this.keysHeld.has('KeyQ') || this.mobileInput.descend;
    const boost =
      v.category === 'rocket' &&
      (this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight') || this.mobileInput.boost);

    if (v.category === 'boat') {
      const hullDraft = v.type === 'cruise_ship' || v.type === 'cargo_ship' ? 0.95 : 0.45;
      const next = stepBoatPhysics(
        { x: v.x, y: v.y, z: v.z, yaw: v.yaw, pitch: v.pitch, roll: v.roll, speed: v.speed, groundedShore: false },
        { throttle, brake, steer, handbrake },
        { maxSpeed: v.maxSpeed, acceleration: v.acceleration, handling: v.handling },
        this.elapsedSec,
        dt,
        hullDraft
      );
      v.x = next.x;
      v.y = next.y;
      v.z = next.z;
      v.yaw = next.yaw;
      v.pitch = next.pitch;
      v.roll = next.roll;
      v.speed = next.speed;
      v.vx = Math.sin(v.yaw) * v.speed;
      v.vz = Math.cos(v.yaw) * v.speed;
      v.submerged = 0;
      v.sunk = false;

      if (next.groundedShore && Math.abs(throttle) > 0.2 && Math.random() < 0.08) {
        this.callbacks.onToast('Shallow shoreline! Steer back toward deep ocean or tap Dock at Port.');
      }

      v.mesh.group.position.set(v.x, v.y, v.z);
      v.mesh.group.rotation.y = v.yaw;
      v.mesh.chassisGroup.rotation.x = v.pitch;
      v.mesh.chassisGroup.rotation.z = v.roll;

      // Foaming water wake trail behind stern
      if (Math.abs(v.speed) > 2.2 && Math.random() < 0.55) {
        const sternDist = v.mesh.radius * 0.92;
        this.spawnBurst(
          v.x - Math.sin(v.yaw) * sternDist,
          WATER_SURFACE_Y + 0.14,
          v.z - Math.cos(v.yaw) * sternDist,
          2
        );
      }
      if (Math.abs(v.speed) > 1.2) {
        soundEngine.pulseEngine(Math.min(1, Math.abs(v.speed) / v.maxSpeed), false);
      }
    } else if (v.category === 'air') {
      const isHeli = v.type === 'helicopter' || v.type === 'police_heli';
      const groundY = Math.max(WATER_SURFACE_Y + 0.1, groundHeightAt(v.x, v.z));
      const next = stepAircraftPhysics(
        { x: v.x, y: v.y, z: v.z, yaw: v.yaw, pitch: v.pitch, roll: v.roll, speed: v.speed, vy: v.vy },
        { throttle, brake, steer, ascend, descend },
        { maxSpeed: v.maxSpeed, acceleration: v.acceleration, handling: v.handling },
        isHeli,
        groundY,
        dt
      );
      const col = resolveCollisionAABB(
        next.x,
        next.z,
        v.mesh.radius,
        this.getWorldCollidersAt(next.x, next.z),
        OCEAN_WORLD_LIMIT - 20,
        next.y
      );
      v.x = col.x;
      v.y = next.y;
      v.z = col.z;
      v.yaw = next.yaw;
      v.pitch = next.pitch;
      v.roll = next.roll;
      v.vy = next.vy;
      v.speed = col.collided ? next.speed * 0.25 : next.speed;
      v.vx = Math.sin(v.yaw) * v.speed;
      v.vz = Math.cos(v.yaw) * v.speed;

      v.mesh.group.position.set(v.x, v.y, v.z);
      v.mesh.group.rotation.y = v.yaw;
      v.mesh.chassisGroup.rotation.x = v.pitch;
      v.mesh.chassisGroup.rotation.z = v.roll;

      if (Math.abs(v.speed) > 1 || v.y > groundY + 0.4) {
        soundEngine.pulseEngine(Math.min(1, Math.abs(v.speed) / v.maxSpeed + (v.y > 1 ? 0.35 : 0)), true);
      }
    } else {
      const waterDrag = v.submerged > 0.08 ? Math.max(0.15, 1 - v.submerged * 0.85) : 1.0;
      const prevSpeed = v.speed;
      const next = stepVehiclePhysics(
        { x: v.x, z: v.z, yaw: v.yaw, speed: v.speed, steerAngle: v.steerAngle },
        { throttle: throttle * waterDrag, brake, steer, handbrake, boost },
        { maxSpeed: v.maxSpeed * waterDrag, acceleration: v.acceleration * waterDrag, handling: v.handling },
        dt
      );

      const prevVehX = v.x;
      const prevVehZ = v.z;
      const col = resolveCollisionAABB(
        next.x,
        next.z,
        v.mesh.radius,
        this.getWorldCollidersAt(next.x, next.z),
        OCEAN_WORLD_LIMIT - 16,
        v.y
      );
      const nearTrees = this.getNearbyTrees(col.x, col.z);
      const treeCol = resolveTreeCollisions(col.x, col.z, v.mesh.radius, nearTrees, v.y);
      // Solid 3D Rock/Boulder collision (cars never pass through mountain boulders!)
      const rockCol = resolveRockCollisions(treeCol.x, treeCol.z, v.mesh.radius, this.getNearbyRocks(treeCol.x, treeCol.z), v.y);
      // Steep Mountain Cliff Collision (prevents cars from entering non-road rocky mountain faces while allowing paved mountain roads!)
      const mtnCol = resolveVehicleMountainCollision(prevVehX, prevVehZ, rockCol.x, rockCol.z, v.mesh.radius, next.speed);

      v.x = mtnCol.x;
      v.z = mtnCol.z;
      v.yaw = next.yaw;
      v.steerAngle = next.steerAngle;

      const hitObstacle = col.collided || treeCol.collided || rockCol.collided || mtnCol.collided;
      if (treeCol.collided && treeCol.hitTreeIndex !== undefined) {
        this.treeShakeTimers.set(treeCol.hitTreeIndex, 0.75);
      }

      if (hitObstacle && Math.abs(next.speed) > 6.5) {
        const dmg = Math.min(24, Math.abs(next.speed) * 0.65);
        v.health = Math.max(10, v.health - dmg);
        v.speed = -next.speed * 0.28;
        this.hitstopTimer = 0.04;
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.55);
        soundEngine.playSfx('crash', 1.1);
        this.spawnBurst(v.x, v.y + 0.9, v.z, 14);
        if (mtnCol.collided && Math.random() < 0.35) {
          this.callbacks.onToast('Steep mountain rockface! Use the paved Vindhya Observatory Road or climb on foot.');
        }
      } else if (hitObstacle) {
        v.speed = next.speed * 0.25;
      } else {
        v.speed = next.speed;
      }

      v.vx = Math.sin(v.yaw) * v.speed;
      v.vz = Math.cos(v.yaw) * v.speed;

      // Vehicle-to-NPC collision physics (non-graphic knockout, panic scatter, wanted level & Ambulance dispatch)
      if (Math.abs(v.speed) > 3.2) {
        for (const npc of this.npcs) {
          if (!npc.char.group.visible || (npc.knockedOutTimer || 0) > 0) continue;
          const impact = computeVehicleNpcImpact(v.speed, v.yaw, v.x, v.z, npc.x, npc.z, v.mesh.radius + 0.55);
          if (impact.hit) {
            npc.vx = impact.knockVx;
            npc.vy = impact.knockVy;
            npc.vz = impact.knockVz;
            npc.y = Math.max(0, groundHeightAt(npc.x, npc.z)) + 0.25;
            npc.knockedOutTimer = impact.knockoutSec;
            this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.28);
            soundEngine.playSfx('crash', 0.75);
            this.spawnBurst(npc.x, (npc.y || 0) + 1.0, npc.z, 10);

            // Scatter nearby bystanders in panic
            for (const other of this.npcs) {
              if (other !== npc && Math.hypot(other.x - npc.x, other.z - npc.z) < 18) {
                other.panicTimer = 6.5;
              }
            }

            // Escalate Police Wanted level & dispatch Emergency Ambulance AI
            if (impact.wantedSeverity > 0) {
              this.raiseWantedOffense(impact.wantedSeverity);
            }
            const amb = this.vehicles.find((veh) => veh.isAmbulance);
            if (amb && !amb.ambulanceTargetNpcId) {
              amb.ambulanceTargetNpcId = npc.id;
              this.callbacks.onToast('Emergency Ambulance dispatched to assist knocked-out citizen!');
            }
          }
        }
      }

      // 4-wheel grounded suspension physics (accurate tire ground contact on roads, bridges, and hills!)
      const susp = computeVehicleSuspension(v.x, v.z, v.yaw, v.speed, prevSpeed, steer, v.maxSpeed, dt);
      v.pitch = THREE.MathUtils.damp(v.pitch, susp.pitch, 9, dt);
      v.roll = THREE.MathUtils.damp(v.roll, susp.roll, 9, dt);

      if (v.mesh.thrusterFlame) {
        v.mesh.thrusterFlame.visible = boost || v.speed > v.maxSpeed * 0.85;
        if (boost) {
          v.mesh.thrusterFlame.scale.set(1.1 + Math.random() * 0.25, 1.2 + Math.random() * 0.5, 1.1);
          this.spawnBurst(v.x - Math.sin(v.yaw) * 3.0, v.y + 0.7, v.z - Math.cos(v.yaw) * 3.0, 2);
          if (Math.random() < 0.15) soundEngine.playSfx('rocket');
        }
      }

      if (getWaterDepthAt(v.x, v.z, v.y) <= 0.35) {
        v.y = susp.rideY;
      }
      v.mesh.group.position.set(v.x, v.y, v.z);
      v.mesh.group.rotation.y = v.yaw;
      v.mesh.chassisGroup.rotation.x = v.pitch;
      v.mesh.chassisGroup.rotation.z = v.roll;

      for (const w of v.mesh.wheels) {
        w.rotation.x += v.speed * dt * 2.2;
      }

      // Overspeeding near Kotwali Police triggers 1-star traffic alert
      if (Math.abs(v.speed) > 27 && this.wantedLevel === 0) {
        const nearPolice = this.vehicles.some(
          (pv) => pv.isPolice && Math.hypot(pv.x - v.x, pv.z - v.z) < 28
        );
        if (nearPolice) {
          this.setWantedStars(1);
          this.callbacks.onToast('Police Alert: High-speed chase initiated!');
        }
      }

      if (Math.abs(v.speed) > 1.5) {
        soundEngine.pulseEngine(Math.abs(v.speed) / v.maxSpeed, false);
      }
    }

    this.playerX = v.x;
    this.playerY = v.y;
    this.playerZ = v.z;
    this.playerYaw = v.yaw;

    // Position visible anatomical 3D rider seated on open vehicles & open boats
    if (this.isOpenRiderVehicle(v.type) && this.cameraMode !== 'first_person') {
      this.playerChar.group.visible = true;
      this.playerChar.group.position.set(v.x, v.y + v.mesh.seatHeight - 0.62, v.z);
      this.playerChar.group.rotation.y = v.yaw;
      this.playerChar.bodyRoot.position.y = 0;
      this.playerChar.bodyRoot.rotation.x = 0.16;
      this.playerChar.leftLeg.rotation.x = -1.1;
      this.playerChar.rightLeg.rotation.x = -1.1;
      this.playerChar.leftKnee.rotation.x = 1.25;
      this.playerChar.rightKnee.rotation.x = 1.25;
      this.playerChar.leftArm.rotation.set(-1.05, 0, 0.12);
      this.playerChar.rightArm.rotation.set(-1.05, 0, -0.12);
      this.playerChar.leftForearm.rotation.x = -0.35;
      this.playerChar.rightForearm.rotation.x = -0.35;
    }

    if (!this.isDraggingCamera) {
      let diff = v.yaw - this.camYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.camYaw += diff * Math.min(1, dt * 3.8);
    }
  }

  private stepTrafficAI(dt: number) {
    for (const v of this.vehicles) {
      if (!v.isTraffic || v === this.currentVehicle || !v.trafficRoute || v.sunk) continue;
      const idx = v.trafficWpIdx || 0;
      const [tx, tz] = v.trafficRoute[idx];
      const dx = tx - v.x;
      const dz = tz - v.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 4.5) {
        v.trafficWpIdx = (idx + 1) % v.trafficRoute.length;
      } else {
        const desiredYaw = Math.atan2(dx, dz);
        let diff = desiredYaw - v.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        v.yaw += diff * Math.min(1, dt * 4.0);

        // Brake politely if player or another vehicle is right ahead
        let blocked = false;
        const lookX = v.x + Math.sin(v.yaw) * 6.5;
        const lookZ = v.z + Math.cos(v.yaw) * 6.5;
        if (Math.hypot(this.playerX - lookX, this.playerZ - lookZ) < 5.2) blocked = true;
        if (!blocked) {
          for (const other of this.vehicles) {
            if (other === v || other.category === 'air') continue;
            if (Math.hypot(other.x - lookX, other.z - lookZ) < other.mesh.radius + 3.2) {
              blocked = true;
              break;
            }
          }
        }

        const targetSpd = blocked ? 0 : v.category === 'boat' ? 11.5 : 9.2;
        v.speed = THREE.MathUtils.damp(v.speed, targetSpd, blocked ? 8 : 2.5, dt);
        const nx = v.x + Math.sin(v.yaw) * v.speed * dt;
        const nz = v.z + Math.cos(v.yaw) * v.speed * dt;
        if (v.category === 'boat') {
          if (getWaterDepthAt(nx, nz) > 0.6) {
            v.x = nx;
            v.z = nz;
          }
          v.y = WATER_SURFACE_Y + getOceanWaveHeight(v.x, v.z, this.elapsedSec);
          v.mesh.chassisGroup.rotation.z = Math.sin(this.elapsedSec * 1.4 + v.x * 0.04) * 0.05;
        } else {
          const col = resolveCollisionAABB(nx, nz, v.mesh.radius, this.colliders);
          const tCol = resolveTreeCollisions(col.x, col.z, v.mesh.radius, this.getNearbyTrees(col.x, col.z), v.y);
          const rCol = resolveRockCollisions(tCol.x, tCol.z, v.mesh.radius, this.getNearbyRocks(tCol.x, tCol.z), v.y);
          const mCol = resolveVehicleMountainCollision(v.x, v.z, rCol.x, rCol.z, v.mesh.radius, v.speed);
          v.x = mCol.x;
          v.z = mCol.z;
          v.y = groundHeightAt(v.x, v.z);
        }
        v.vx = Math.sin(v.yaw) * v.speed;
        v.vz = Math.cos(v.yaw) * v.speed;
      }

      v.mesh.group.position.set(v.x, v.y, v.z);
      v.mesh.group.rotation.y = v.yaw;
      for (const w of v.mesh.wheels) w.rotation.x += v.speed * dt * 2.0;
    }
  }

  private stepAmbulanceAI(dt: number) {
    const amb = this.vehicles.find((v) => v.isAmbulance);
    if (!amb || amb === this.currentVehicle || amb.sunk) return;

    // Pick any knocked-out NPC if we don't currently have a target
    let targetNpc = amb.ambulanceTargetNpcId
      ? this.npcs.find((n) => n.id === amb.ambulanceTargetNpcId && (n.knockedOutTimer || 0) > 0)
      : undefined;
    if (!targetNpc) {
      targetNpc = this.npcs.find((n) => (n.knockedOutTimer || 0) > 0);
      amb.ambulanceTargetNpcId = targetNpc ? targetNpc.id : null;
    }

    const goalX = targetNpc ? targetNpc.x : amb.homeX;
    const goalZ = targetNpc ? targetNpc.z : amb.homeZ;
    const dx = goalX - amb.x;
    const dz = goalZ - amb.z;
    const dist = Math.hypot(dx, dz);

    if (targetNpc && dist < 8.5) {
      // Paramedics revive the knocked-out citizen safely!
      targetNpc.knockedOutTimer = 0;
      targetNpc.vx = 0;
      targetNpc.vy = 0;
      targetNpc.vz = 0;
      targetNpc.char.bodyRoot.rotation.x = 0;
      targetNpc.char.bodyRoot.position.y = 0;
      this.spawnBurst(targetNpc.x, groundHeightAt(targetNpc.x, targetNpc.z) + 1.2, targetNpc.z, 10);
      this.callbacks.onToast(`Emergency Ambulance revived ${targetNpc.name}!`);
      amb.ambulanceTargetNpcId = null;
      amb.speed = 0;
    } else if (dist > 3.5) {
      const desiredYaw = Math.atan2(dx, dz);
      let diff = desiredYaw - amb.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      amb.yaw += diff * Math.min(1, dt * 4.2);

      const moveSpd = targetNpc ? 15.5 : 8.0;
      amb.speed = THREE.MathUtils.damp(amb.speed, moveSpd, 4, dt);
      const nx = amb.x + Math.sin(amb.yaw) * amb.speed * dt;
      const nz = amb.z + Math.cos(amb.yaw) * amb.speed * dt;
      if (getWaterDepthAt(nx, nz) < 0.45) {
        const col = resolveCollisionAABB(nx, nz, amb.mesh.radius, this.colliders);
        const tCol = resolveTreeCollisions(col.x, col.z, amb.mesh.radius, this.getNearbyTrees(col.x, col.z), amb.y);
        amb.x = tCol.x;
        amb.z = tCol.z;
      }
      amb.y = groundHeightAt(amb.x, amb.z);
    } else {
      amb.speed = THREE.MathUtils.damp(amb.speed, 0, 6, dt);
    }

    amb.vx = Math.sin(amb.yaw) * amb.speed;
    amb.vz = Math.cos(amb.yaw) * amb.speed;
    amb.mesh.group.position.set(amb.x, amb.y, amb.z);
    amb.mesh.group.rotation.y = amb.yaw;
    for (const w of amb.mesh.wheels) w.rotation.x += amb.speed * dt * 2.0;

    // Flash ambulance emergency lights whenever responding to an injured citizen
    if (amb.mesh.sirenRed && amb.mesh.sirenBlue) {
      const active = Boolean(targetNpc);
      const blink = Math.floor(this.elapsedSec * 9) % 2 === 0;
      (amb.mesh.sirenRed.material as THREE.MeshStandardMaterial).emissiveIntensity = active && blink ? 2.6 : 0.25;
      (amb.mesh.sirenBlue.material as THREE.MeshStandardMaterial).emissiveIntensity = active && !blink ? 2.6 : 0.25;
    }
  }

  /**
   * Pairwise rigid-body collision across ALL ground vehicles (fixes pass-through bug completely!).
   */
  private stepAllVehicleCollisions(dt: number) {
    const count = this.vehicles.length;
    for (let i = 0; i < count; i++) {
      const a = this.vehicles[i];
      if (a.type === 'police_heli' || a.y > 4) continue;
      for (let j = i + 1; j < count; j++) {
        const b = this.vehicles[j];
        if (b.type === 'police_heli' || Math.abs(a.y - b.y) > 2.5) continue;

        const res = resolveVehicleVehicleCollision(
          { x: a.x, z: a.z, vx: a.vx, vz: a.vz, radius: a.mesh.radius, mass: a.mass },
          { x: b.x, z: b.z, vx: b.vx, vz: b.vz, radius: b.mesh.radius, mass: b.mass },
          0.45
        );

        if (res.collided) {
          a.x = res.ax;
          a.z = res.az;
          b.x = res.bx;
          b.z = res.bz;
          a.vx = res.avx;
          a.vz = res.avz;
          b.vx = res.bvx;
          b.vz = res.bvz;

          // Project new velocity onto each vehicle's forward heading
          a.speed = a.vx * Math.sin(a.yaw) + a.vz * Math.cos(a.yaw);
          b.speed = b.vx * Math.sin(b.yaw) + b.vz * Math.cos(b.yaw);

          a.mesh.group.position.set(a.x, a.y, a.z);
          b.mesh.group.position.set(b.x, b.y, b.z);

          if (res.impactSpeed > 4.5) {
            const dmg = Math.min(28, res.impactSpeed * 0.9);
            a.health = Math.max(10, a.health - dmg * (b.mass / (a.mass + b.mass)));
            b.health = Math.max(10, b.health - dmg * (a.mass / (a.mass + b.mass)));
            const midX = (a.x + b.x) * 0.5;
            const midZ = (a.z + b.z) * 0.5;
            this.spawnBurst(midX, Math.max(a.y, b.y) + 0.9, midZ, 12);

            if (a === this.currentVehicle || b === this.currentVehicle) {
              soundEngine.playSfx('crash', Math.min(1.4, res.impactSpeed / 12));
              this.hitstopTimer = 0.035;
              this.cameraTrauma = Math.min(1, this.cameraTrauma + Math.min(0.75, res.impactSpeed * 0.04));

              // Hitting a police vehicle raises wanted level!
              if ((a.isPolice || b.isPolice) && this.wantedLevel < 2) {
                this.raiseWantedTestOffense();
                this.callbacks.onToast('Police Alert: Collision with patrol unit!');
              }
            }
          }
        }
      }

      // Gently damp residual impulse drift on unoccupied vehicles
      if (a !== this.currentVehicle && !a.isTraffic && !a.isPolice && Math.abs(a.speed) > 0.05) {
        a.speed = THREE.MathUtils.damp(a.speed, 0, 4.5, dt);
        a.x += Math.sin(a.yaw) * a.speed * dt;
        a.z += Math.cos(a.yaw) * a.speed * dt;
        const safe = resolveCollisionAABB(a.x, a.z, a.mesh.radius, this.colliders);
        a.x = safe.x;
        a.z = safe.z;
        a.vx = Math.sin(a.yaw) * a.speed;
        a.vz = Math.cos(a.yaw) * a.speed;
        a.mesh.group.position.set(a.x, a.y, a.z);
      }
    }
  }

  /**
   * Handles river water buoyancy/sinking for vehicles + helicopter rotor spin + damaged vehicle smoke.
   */
  private stepVehicleWaterAndSpinners(dt: number) {
    for (const v of this.vehicles) {
      // Spin helicopter rotors
      if (v.mesh.mainRotor) {
        const spinSpd = v === this.currentVehicle || v.isPolice || v.y > 0.5 ? 18 : 2.5;
        v.mesh.mainRotor.rotation.y += spinSpd * dt;
      }
      if (v.mesh.tailRotor) {
        const spinSpd = v === this.currentVehicle || v.isPolice || v.y > 0.5 ? 24 : 3.0;
        v.mesh.tailRotor.rotation.x += spinSpd * dt;
      }

      // Emit damage smoke puffs if heavily damaged
      if (v.health < 45 && !v.sunk && Math.random() < 0.09) {
        this.spawnBurst(v.x + Math.sin(v.yaw) * 1.4, v.y + 1.1, v.z + Math.cos(v.yaw) * 1.4, 1);
      }

      if (v.type === 'police_heli') continue;

      // Watercraft always float naturally on rolling ocean waves (never flood or sink!)
      if (v.category === 'boat') {
        if (v !== this.currentVehicle) {
          const wy = getOceanWaveHeight(v.x, v.z, this.elapsedSec);
          v.y = WATER_SURFACE_Y + wy;
          v.mesh.group.position.y = v.y;
          v.mesh.chassisGroup.rotation.z = Math.sin(this.elapsedSec * 1.5 + v.x * 0.05) * 0.045;
          v.mesh.chassisGroup.rotation.x = Math.cos(this.elapsedSec * 1.2 + v.z * 0.05) * 0.03;
        }
        continue;
      }

      const waterDepth = getWaterDepthAt(v.x, v.z, v.y);
      if (waterDepth > 0.35 && v.y < WATER_SURFACE_Y + 0.65) {
        const wasDry = v.submerged < 0.05;
        const bedY = terrainBedHeightAt(v.x, v.z);
        const wState = stepVehicleWaterState(v.submerged, v.health, v.y, waterDepth, bedY, v.buoyancy, dt);
        v.submerged = wState.submerged;
        v.health = wState.health;
        v.y = wState.y;
        v.sunk = wState.sunk;
        v.mesh.group.position.y = v.y;
        v.mesh.chassisGroup.rotation.x = v.submerged * 0.25;

        if (wasDry && v === this.currentVehicle) {
          soundEngine.playSfx('splash', 1.3);
          this.spawnBurst(v.x, WATER_SURFACE_Y + 0.3, v.z, 14);
          this.callbacks.onToast('Warning: Deep water! Engine flooding — get to shore!');
        }
        if (v.sunk && v === this.currentVehicle) {
          this.lastSunkVehicleId = v.id;
          this.exitCurrentVehicle();
          this.callbacks.onToast(`${v.name} sank! Swim to shore or tap Recover.`);
        }
      }
    }
  }

  private stepPoliceAndWanted(dt: number) {
    let anyPoliceInSight = false;
    let closestPoliceDist = 999;

    // Standing inside a smoke grenade cloud conceals the player from police line-of-sight!
    const playerInSmoke = this.smokeZones.some(
      (sz) => Math.hypot(sz.x - this.playerX, sz.z - this.playerZ) < sz.radius
    );

    for (const pv of this.vehicles) {
      if (!pv.isPolice || pv === this.currentVehicle) continue;

      const distToPlayer = Math.hypot(pv.x - this.playerX, pv.z - this.playerZ);

      // Indian Coast Guard Interceptor AI (patrols ocean regions & pursues offshore fugitives across water!)
      if (pv.type === 'coast_guard') {
        const playerOffshore = Math.hypot(this.playerX, this.playerZ) > 515;
        if (this.wantedLevel > 0 && playerOffshore && !this.insidePropertyId) {
          if (distToPlayer < 130 && !playerInSmoke) {
            anyPoliceInSight = true;
            this.policeLastSeenX = this.playerX;
            this.policeLastSeenZ = this.playerZ;
          }
          const targetAngle = Math.atan2(this.playerX - pv.x, this.playerZ - pv.z);
          let diff = targetAngle - pv.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          pv.yaw += diff * Math.min(1, dt * 3.2);
          const chaseSpd = distToPlayer > 18 ? 22 + Math.min(5, this.wantedLevel) * 2.2 : 4;
          const nx = pv.x + Math.sin(pv.yaw) * chaseSpd * dt;
          const nz = pv.z + Math.cos(pv.yaw) * chaseSpd * dt;
          if (getWaterDepthAt(nx, nz) > 0.85) {
            pv.x = THREE.MathUtils.clamp(nx, -OCEAN_WORLD_LIMIT + 30, OCEAN_WORLD_LIMIT - 30);
            pv.z = THREE.MathUtils.clamp(nz, -OCEAN_WORLD_LIMIT + 30, OCEAN_WORLD_LIMIT - 30);
          }
          pv.speed = chaseSpd;
        } else {
          pv.patrolAngle = (pv.patrolAngle || 0) + dt * 0.025;
          const pr = pv.patrolRadius || 760;
          const tx = Math.cos(pv.patrolAngle) * pr;
          const tz = Math.sin(pv.patrolAngle) * pr;
          pv.yaw = Math.atan2(tx - pv.x, tz - pv.z);
          const nx = pv.x + Math.sin(pv.yaw) * 12 * dt;
          const nz = pv.z + Math.cos(pv.yaw) * 12 * dt;
          if (getWaterDepthAt(nx, nz) > 0.85) {
            pv.x = nx;
            pv.z = nz;
          }
          pv.speed = 12;
        }
        pv.vx = Math.sin(pv.yaw) * pv.speed;
        pv.vz = Math.cos(pv.yaw) * pv.speed;
        pv.y = WATER_SURFACE_Y + getOceanWaveHeight(pv.x, pv.z, this.elapsedSec);
        pv.mesh.group.position.set(pv.x, pv.y, pv.z);
        pv.mesh.group.rotation.y = pv.yaw;
        pv.mesh.chassisGroup.rotation.z = Math.sin(this.elapsedSec * 2 + pv.x * 0.04) * 0.06;
        if (pv.mesh.sirenRed && pv.mesh.sirenBlue) {
          const blink = Math.floor(this.elapsedSec * 8) % 2 === 0;
          const active = this.wantedLevel > 0 && playerOffshore;
          (pv.mesh.sirenRed.material as THREE.MeshStandardMaterial).emissiveIntensity = active && blink ? 2.6 : 0.25;
          (pv.mesh.sirenBlue.material as THREE.MeshStandardMaterial).emissiveIntensity = active && !blink ? 2.6 : 0.25;
        }
        if (distToPlayer < 85 && playerOffshore) closestPoliceDist = Math.min(closestPoliceDist, distToPlayer);
        continue;
      }

      // Police Helicopter AI (joins pursuit at Wanted >= 3★, tracks & illuminates with searchlight!)
      if (pv.type === 'police_heli') {
        const active = this.wantedLevel >= 3 && !this.insidePropertyId;
        pv.mesh.group.visible = active;
        if (!active) continue;

        const targetX = this.policeState === 'searching' ? this.policeLastSeenX : this.playerX;
        const targetZ = this.policeState === 'searching' ? this.policeLastSeenZ : this.playerZ;
        const orbitX = targetX + Math.cos(this.elapsedSec * 0.9) * 18;
        const orbitZ = targetZ + Math.sin(this.elapsedSec * 0.9) * 18;
        const dx = orbitX - pv.x;
        const dz = orbitZ - pv.z;
        const d = Math.hypot(dx, dz);
        if (d > 1) {
          const spd = Math.min(32, d * 1.5);
          pv.x += (dx / d) * spd * dt;
          pv.z += (dz / d) * spd * dt;
          pv.yaw = Math.atan2(this.playerX - pv.x, this.playerZ - pv.z);
        }
        pv.y = Math.max(24, this.playerY + 20);
        pv.mesh.group.position.set(pv.x, pv.y, pv.z);
        pv.mesh.group.rotation.y = pv.yaw;
        if (distToPlayer < 68 && !playerInSmoke) anyPoliceInSight = true;

        if (pv.mesh.sirenRed && pv.mesh.sirenBlue) {
          const blink = Math.floor(this.elapsedSec * 8) % 2 === 0;
          (pv.mesh.sirenRed.material as THREE.MeshStandardMaterial).emissiveIntensity = blink ? 2.5 : 0.2;
          (pv.mesh.sirenBlue.material as THREE.MeshStandardMaterial).emissiveIntensity = !blink ? 2.5 : 0.2;
        }
        continue;
      }

      closestPoliceDist = Math.min(closestPoliceDist, distToPlayer);

      if (this.wantedLevel > 0 && !this.insidePropertyId) {
        if (distToPlayer < 60 && !playerInSmoke) {
          anyPoliceInSight = true;
          this.policeLastSeenX = this.playerX;
          this.policeLastSeenZ = this.playerZ;
        }
        const goalX = anyPoliceInSight
          ? this.playerX
          : this.policeLastSeenX + Math.cos(this.elapsedSec * 0.6 + (pv.patrolAngle || 0)) * 22;
        const goalZ = anyPoliceInSight
          ? this.playerZ
          : this.policeLastSeenZ + Math.sin(this.elapsedSec * 0.6 + (pv.patrolAngle || 0)) * 22;

        const targetAngle = Math.atan2(goalX - pv.x, goalZ - pv.z);
        let diff = targetAngle - pv.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        pv.yaw += diff * Math.min(1, dt * 3.8);

        const baseChase = pv.type === 'police_moto' ? 18 : 14.5;
        const chaseSpeed = distToPlayer > 7.5 ? baseChase + Math.min(6, this.wantedLevel) * 2.2 : 0;
        const nx = pv.x + Math.sin(pv.yaw) * chaseSpeed * dt;
        const nz = pv.z + Math.cos(pv.yaw) * chaseSpeed * dt;
        if (getWaterDepthAt(nx, nz) < 0.5) {
          const safe = resolveCollisionAABB(nx, nz, pv.mesh.radius, this.colliders);
          pv.x = safe.x;
          pv.z = safe.z;
        }
        pv.speed = chaseSpeed;
      } else {
        pv.patrolAngle = (pv.patrolAngle || 0) + dt * 0.14;
        const pr = pv.patrolRadius || 52;
        const tx = Math.cos(pv.patrolAngle) * pr;
        const tz = Math.sin(pv.patrolAngle) * pr;
        pv.yaw = Math.atan2(tx - pv.x, tz - pv.z);
        const nx = pv.x + Math.sin(pv.yaw) * 7.2 * dt;
        const nz = pv.z + Math.cos(pv.yaw) * 7.2 * dt;
        if (getWaterDepthAt(nx, nz) < 0.5) {
          const safe = resolveCollisionAABB(nx, nz, pv.mesh.radius, this.colliders);
          pv.x = safe.x;
          pv.z = safe.z;
        }
        pv.speed = 7.2;
      }

      pv.vx = Math.sin(pv.yaw) * pv.speed;
      pv.vz = Math.cos(pv.yaw) * pv.speed;
      pv.y = groundHeightAt(pv.x, pv.z);
      pv.mesh.group.position.set(pv.x, pv.y, pv.z);
      pv.mesh.group.rotation.y = pv.yaw;
      for (const w of pv.mesh.wheels) w.rotation.x += pv.speed * dt * 2.0;

      if (pv.mesh.sirenRed && pv.mesh.sirenBlue) {
        const blink = Math.floor(this.elapsedSec * 7) % 2 === 0;
        const active = this.wantedLevel > 0;
        (pv.mesh.sirenRed.material as THREE.MeshStandardMaterial).emissiveIntensity = active && blink ? 2.4 : 0.2;
        (pv.mesh.sirenBlue.material as THREE.MeshStandardMaterial).emissiveIntensity = active && !blink ? 2.4 : 0.2;
      }
    }

    if (this.wantedLevel > 0) {
      const prevStars = this.wantedLevel;
      const updated = evaluateWantedLevel(this.wantedLevel, this.wantedCooldown, 0, anyPoliceInSight, dt);
      this.wantedLevel = updated.stars;
      this.wantedCooldown = updated.cooldownSec;
      this.policeState = updated.policeState;

      if (updated.stars < prevStars && updated.stars === 0) {
        this.callbacks.onToast('Police pursuit evaded! Record clear.');
      }

      // Armed police tactical units fire stylized rubber/pulse rounds at Wanted >= 3★!
      this.policeFireCooldown = Math.max(0, this.policeFireCooldown - dt);
      if (
        this.wantedLevel >= 3 &&
        anyPoliceInSight &&
        closestPoliceDist < 28 &&
        !this.currentVehicle &&
        !this.insidePropertyId &&
        this.policeFireCooldown <= 0
      ) {
        this.policeFireCooldown = Math.max(1.1, 2.5 - this.wantedLevel * 0.22);
        soundEngine.playSfx('pistol', 0.7);
        const dmg = 6 + this.wantedLevel * 2;
        this.callbacks.onPlayerDamaged(dmg, 'Armed Police Unit', this.isBlocking, this.dodgeTimer > 0);
      }

      this.sirenTimer -= dt;
      if (anyPoliceInSight && this.sirenTimer <= 0) {
        soundEngine.playSfx('siren');
        this.sirenTimer = 2.4;
      }

      const playerSpeed = this.currentVehicle ? Math.abs(this.currentVehicle.speed) : 0;
      const onGround = this.playerY < 4;
      if (closestPoliceDist < 9.5 && playerSpeed < 5.5 && onGround && !this.insidePropertyId && !this.inWater) {
        this.arrestTimer += dt;
        if (this.arrestTimer >= 2.8) {
          const stars = this.wantedLevel;
          const fine = stars * 500;
          this.clearWantedLevel();
          if (this.currentVehicle) this.exitCurrentVehicle();
          this.teleportPlayer(-18, -50);
          if (this.activeMission) {
            this.callbacks.onMissionFailed('Detained by Kotwali Police Patrol.');
          }
          this.callbacks.onArrested(fine, stars);
        }
      } else {
        this.arrestTimer = Math.max(0, this.arrestTimer - dt);
      }
    }
  }

  private stepNpcsAndCompanions(dt: number) {
    const maxTier = this.pedestrianDensity === 'low' ? 0 : this.pedestrianDensity === 'medium' ? 1 : 2;
    const renderRadiusSq = (this.graphics === 'low' ? 85 : this.graphics === 'medium' ? 135 : 210) ** 2;

    // Collect ground vehicle obstacles for NPC avoidance
    const vehObstacles: { x: number; z: number; radius: number }[] = [];
    for (const v of this.vehicles) {
      if (v.y < 3) vehObstacles.push({ x: v.x, z: v.z, radius: v.mesh.radius });
    }

    const hideOutdoorNpcs =
      this.spacePhase !== 'grounded' || (Boolean(this.insidePropertyId) && !this.interiorSystem.isWorldAnchored);
    for (const npc of this.npcs) {
      const distSq = (npc.x - this.playerX) ** 2 + (npc.z - this.playerZ) ** 2;
      const shouldShow =
        !hideOutdoorNpcs &&
        npc.densityTier <= maxTier &&
        (npc.following || (npc.knockedOutTimer || 0) > 0 || distSq < renderRadiusSq);
      npc.char.group.visible = shouldShow && !(npc.following && !npc.waiting && this.currentVehicle);

      if (!shouldShow) continue;

      // Knocked-out physics tumble & recovery after vehicle impact
      if ((npc.knockedOutTimer || 0) > 0) {
        npc.knockedOutTimer = Math.max(0, (npc.knockedOutTimer || 0) - dt);
        const gy = Math.max(0, groundHeightAt(npc.x, npc.z));
        npc.vy = (npc.vy || 0) - 18 * dt;
        npc.x += (npc.vx || 0) * dt;
        npc.z += (npc.vz || 0) * dt;
        npc.y = Math.max(gy, (npc.y ?? gy) + npc.vy * dt);
        if (npc.y <= gy + 0.02) {
          npc.y = gy;
          npc.vy = 0;
          npc.vx = THREE.MathUtils.damp(npc.vx || 0, 0, 7, dt);
          npc.vz = THREE.MathUtils.damp(npc.vz || 0, 0, 7, dt);
        }
        const safe = resolveCollisionAABB(npc.x, npc.z, 0.45, this.colliders);
        npc.x = safe.x;
        npc.z = safe.z;
        npc.char.group.position.set(npc.x, npc.y, npc.z);
        npc.char.bodyRoot.rotation.x = -Math.PI * 0.48;
        npc.char.bodyRoot.position.y = -0.62;
        if (npc.knockedOutTimer <= 0) {
          npc.char.bodyRoot.rotation.x = 0;
          npc.char.bodyRoot.position.y = 0;
          npc.panicTimer = 4.5;
        }
        continue;
      }

      if ((npc.panicTimer || 0) > 0) {
        npc.panicTimer = Math.max(0, (npc.panicTimer || 0) - dt);
      }

      if (npc.following && !npc.waiting) {
        if (this.currentVehicle) {
          npc.x = this.playerX - Math.sin(this.playerYaw) * 2.2;
          npc.z = this.playerZ - Math.cos(this.playerYaw) * 2.2;
          continue;
        }
        const dx = this.playerX - npc.x;
        const dz = this.playerZ - npc.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 3.2) {
          const spd = Math.min(8.4, dist * 1.6);
          const avoid = computeAvoidanceVelocity(npc.x, npc.z, this.playerX, this.playerZ, spd, vehObstacles);
          const safe = resolveCollisionAABB(npc.x + avoid.vx * dt, npc.z + avoid.vz * dt, 0.45, this.colliders);
          const tSafe = resolveTreeCollisions(safe.x, safe.z, 0.45, this.getNearbyTrees(safe.x, safe.z), 0);
          npc.x = tSafe.x;
          npc.z = tSafe.z;
          npc.yaw = Math.atan2(avoid.vx, avoid.vz);
          npc.walkPhase += spd * dt * 2.1;
          const sw = Math.sin(npc.walkPhase) * 0.55;
          npc.char.leftLeg.rotation.x = sw;
          npc.char.rightLeg.rotation.x = -sw;
          npc.char.leftArm.rotation.x = -sw * 0.75;
          npc.char.rightArm.rotation.x = sw * 0.75;
        } else {
          npc.char.leftLeg.rotation.x = 0;
          npc.char.rightLeg.rotation.x = 0;
        }
        npc.char.group.position.set(npc.x, Math.max(0, groundHeightAt(npc.x, npc.z)), npc.z);
        npc.char.group.rotation.y = npc.yaw;
        continue;
      }

      if (npc.waiting) {
        const pose = this.reusablePose;
        pose.bodyPitch = 0;
        pose.bodyY = 0;
        pose.torsoTwistY = 0;
        pose.torsoPitchX = 0;
        pose.torsoLeanZ = 0;
        pose.headYaw = Math.sin(this.elapsedSec * 0.9 + npc.walkPhase) * 0.25;
        pose.headPitch = 0;
        pose.leftHipX = 0;
        pose.rightHipX = 0;
        pose.leftKneeX = 0.04;
        pose.rightKneeX = 0.04;
        pose.leftAnkleX = 0;
        pose.rightAnkleX = 0;
        pose.leftShoulderX = 0;
        pose.leftShoulderY = 0;
        pose.leftShoulderZ = 0.06;
        pose.rightShoulderX = 0;
        pose.rightShoulderY = 0;
        pose.rightShoulderZ = -0.06;
        pose.leftElbowX = -0.18;
        pose.rightElbowX = -0.18;
        pose.fingerCurlL = 0.15;
        pose.fingerCurlR = 0.15;
        pose.expression = 'happy';
        applyBlendedCharacterRigPose(npc.char, pose, this.elapsedSec, dt, 0, npc.walkPhase, false, 10);
        continue;
      }

      // Independent 24h daily schedule + personality + weather + festival/protest + threat reactions!
      const panicActive = (this.wantedLevel > 0 && distSq < 480) || (npc.panicTimer || 0) > 0;
      const decision = evaluateNpcSchedule(npc.schedule, this.hour, {
        isRaining: this.weather === 'rain' || this.weather === 'thunderstorm',
        panicActive,
        festivalActive: this.festivalActive,
        citizenMood: this.worldSimState.citizenMood,
        playerX: this.playerX,
        playerZ: this.playerZ,
        npcX: npc.x,
        npcZ: npc.z,
      });
      npc.currentActivity = decision.activity;

      let targetX = decision.targetX;
      let targetZ = decision.targetZ;
      const moveSpd = npc.speed * decision.speedMultiplier;

      // Once at work/shop/dining/social destination, stroll around their local neighborhood patrol waypoints
      const distToScheduleGoal = Math.hypot(targetX - npc.x, targetZ - npc.z);
      if (!panicActive && distToScheduleGoal < 9.5 && decision.activity !== 'sleeping') {
        const [wx, wz] = npc.route[npc.waypointIdx];
        targetX = wx;
        targetZ = wz;
        if (Math.hypot(targetX - npc.x, targetZ - npc.z) < 1.6) {
          npc.waypointIdx = (npc.waypointIdx + 1) % npc.route.length;
        }
      }

      const isRestingAtHome = decision.activity === 'sleeping' && distToScheduleGoal < 3.0;
      let isMovingNpc = false;

      if (!isRestingAtHome) {
        const vel = computeAvoidanceVelocity(npc.x, npc.z, targetX, targetZ, moveSpd, vehObstacles);
        let nx = npc.x + vel.vx * dt;
        let nz = npc.z + vel.vz * dt;
        const safe = resolveCollisionAABB(nx, nz, 0.48, this.colliders);
        const tSafe = resolveTreeCollisions(safe.x, safe.z, 0.48, this.getNearbyTrees(safe.x, safe.z), 0);
        const rSafe = resolveRockCollisions(tSafe.x, tSafe.z, 0.48, this.getNearbyRocks(tSafe.x, tSafe.z), groundHeightAt(tSafe.x, tSafe.z));
        nx = rSafe.x;
        nz = rSafe.z;

        for (const vo of vehObstacles) {
          const sep = resolveCircleSeparation(nx, nz, 0.45, vo.x, vo.z, vo.radius * 0.95);
          nx = sep.x;
          nz = sep.z;
        }

        if (getWaterDepthAt(nx, nz) < 0.4) {
          npc.x = nx;
          npc.z = nz;
        }
        const spdNow = Math.hypot(vel.vx, vel.vz);
        isMovingNpc = spdNow > 0.25;
        if (isMovingNpc) {
          npc.yaw = Math.atan2(vel.vx, vel.vz);
          npc.walkPhase += moveSpd * dt * 2.2;
        }
      }

      const npcGroundY = Math.max(0, groundHeightAt(npc.x, npc.z));
      npc.char.group.position.set(npc.x, npcGroundY, npc.z);
      npc.char.group.rotation.y = npc.yaw;

      const sw = isMovingNpc ? Math.sin(npc.walkPhase) * (moveSpd > 3 ? 0.72 : 0.48) : 0;
      const waveGesture =
        decision.activity === 'cheering' || decision.activity === 'protesting'
          ? Math.sin(this.elapsedSec * 7 + npc.walkPhase) * 0.45
          : decision.wantsGesture && distSq < 85
            ? Math.sin(this.elapsedSec * 4.5 + npc.walkPhase) * 0.25
            : 0;

      const pose = this.reusablePose;
      pose.bodyPitch = panicActive ? 0.14 : 0;
      pose.bodyY = 0;
      pose.torsoTwistY = sw * 0.12;
      pose.torsoPitchX = 0;
      pose.torsoLeanZ = 0;
      pose.headYaw = Math.sin(this.elapsedSec * 1.1 + npc.walkPhase) * 0.24;
      pose.headPitch = 0;
      pose.leftHipX = sw;
      pose.rightHipX = -sw;
      pose.leftKneeX = isMovingNpc ? Math.max(0.05, -sw * 0.8) : 0.04;
      pose.rightKneeX = isMovingNpc ? Math.max(0.05, sw * 0.8) : 0.04;
      pose.leftAnkleX = 0;
      pose.rightAnkleX = 0;
      pose.leftShoulderX = decision.activity === 'cheering' ? -2.2 + waveGesture : -sw * 0.7;
      pose.leftShoulderY = 0;
      pose.leftShoulderZ = decision.activity === 'cheering' ? 0.22 : 0.06;
      pose.rightShoulderX =
        decision.activity === 'cheering' || decision.activity === 'protesting'
          ? -2.1 - waveGesture
          : waveGesture !== 0
            ? -0.75 + waveGesture
            : sw * 0.7;
      pose.rightShoulderY = 0;
      pose.rightShoulderZ = decision.activity === 'cheering' ? -0.22 : -0.06;
      pose.leftElbowX = -0.24;
      pose.rightElbowX = waveGesture !== 0 ? -0.65 : -0.24;
      pose.fingerCurlL = decision.activity === 'protesting' ? 1.1 : 0.2;
      pose.fingerCurlR = decision.activity === 'protesting' ? 1.1 : 0.2;
      pose.expression = distSq < 64 && !panicActive ? 'talking' : decision.expression;

      applyBlendedCharacterRigPose(npc.char, pose, this.elapsedSec, dt, 0, npc.walkPhase, isMovingNpc, 12);
    }

    // Named Companions (follow, wait, or ride inside player vehicles)
    for (const comp of this.companions) {
      if (!comp.following || comp.waiting || this.insidePropertyId) {
        comp.char.group.visible = !this.insidePropertyId;
        comp.char.leftLeg.rotation.x = 0;
        comp.char.rightLeg.rotation.x = 0;
        comp.char.leftKnee.rotation.x = 0.04;
        comp.char.rightKnee.rotation.x = 0.04;
        continue;
      }
      if (this.currentVehicle) {
        comp.char.group.visible = false;
        comp.x = this.playerX - Math.sin(this.playerYaw) * 2;
        comp.z = this.playerZ - Math.cos(this.playerYaw) * 2;
      } else {
        comp.char.group.visible = true;
        const dx = this.playerX - comp.x;
        const dz = this.playerZ - comp.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 3.2) {
          const spd = Math.min(8.8, dist * 1.7);
          const avoid = computeAvoidanceVelocity(comp.x, comp.z, this.playerX, this.playerZ, spd, vehObstacles);
          const safe = resolveCollisionAABB(comp.x + avoid.vx * dt, comp.z + avoid.vz * dt, 0.48, this.colliders);
          comp.x = safe.x;
          comp.z = safe.z;
          comp.yaw = Math.atan2(avoid.vx, avoid.vz);
          comp.walkPhase += spd * dt * 2.1;
          const sw = Math.sin(comp.walkPhase) * 0.55;
          comp.char.leftLeg.rotation.x = sw;
          comp.char.rightLeg.rotation.x = -sw;
          comp.char.leftKnee.rotation.x = Math.max(0.05, -sw * 0.8);
          comp.char.rightKnee.rotation.x = Math.max(0.05, sw * 0.8);
          comp.char.leftArm.rotation.x = -sw * 0.7;
          comp.char.rightArm.rotation.x = sw * 0.7;
        } else {
          comp.char.leftLeg.rotation.x = 0;
          comp.char.rightLeg.rotation.x = 0;
          comp.char.leftKnee.rotation.x = 0.04;
          comp.char.rightKnee.rotation.x = 0.04;
        }
        comp.char.group.position.set(comp.x, Math.max(0, groundHeightAt(comp.x, comp.z)), comp.z);
        comp.char.group.rotation.y = comp.yaw;
      }
    }
  }

  private applyMeleeHit(range: number, damage: number, knockback: number) {
    const fwdX = Math.sin(this.playerYaw);
    const fwdZ = Math.cos(this.playerYaw);
    let landed = false;
    for (const h of this.hostiles) {
      if (h.knockedOut) continue;
      const dx = h.x - this.playerX;
      const dz = h.z - this.playerZ;
      const dist = Math.hypot(dx, dz);
      if (dist > range + 0.9) continue;
      const dot = (dx * fwdX + dz * fwdZ) / Math.max(0.01, dist);
      if (dot > 0.25 || dist < 1.6) {
        this.damageHostile(h, damage, fwdX * knockback, fwdZ * knockback);
        landed = true;
      }
    }
    if (landed) {
      this.hitstopTimer = 0.035;
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.25);
    }
  }

  private damageHostile(h: HostileEntity, damage: number, pushX: number, pushZ: number) {
    h.hp = Math.max(0, h.hp - damage);
    const safe = resolveCollisionAABB(h.x + pushX * 0.28, h.z + pushZ * 0.28, 0.5, this.colliders);
    h.x = safe.x;
    h.z = safe.z;
    this.spawnBurst(h.x, groundHeightAt(h.x, h.z) + 1.2, h.z, 8);
    if (h.hp <= 0 && !h.knockedOut) {
      h.knockedOut = true;
      h.respawnTimer = 26;
      h.char.bodyRoot.rotation.x = -Math.PI * 0.48;
      h.char.bodyRoot.position.y = -0.65;
      soundEngine.playSfx('cash', 0.9);
      this.callbacks.onEnemyDefeated(h.rewardCash, h.name);
    }
  }

  private stepHostiles(dt: number) {
    for (const h of this.hostiles) {
      if (this.insidePropertyId) {
        h.char.group.visible = false;
        continue;
      }
      h.char.group.visible = true;

      if (h.knockedOut) {
        h.respawnTimer -= dt;
        if (h.respawnTimer <= 0) {
          h.knockedOut = false;
          h.hp = h.maxHp;
          h.x = h.homeX;
          h.z = h.homeZ;
          h.char.bodyRoot.rotation.x = 0;
          h.char.bodyRoot.position.y = 0;
          h.char.group.position.set(h.x, groundHeightAt(h.x, h.z), h.z);
        }
        continue;
      }

      h.attackCooldown = Math.max(0, h.attackCooldown - dt);
      h.attackAnimTimer = Math.max(0, h.attackAnimTimer - dt);

      const dx = this.playerX - h.x;
      const dz = this.playerZ - h.z;
      const dist = Math.hypot(dx, dz);
      const isCombatMission =
        this.activeMission?.kind === 'boxing_tournament' || this.activeMission?.kind === 'territory_takeover';
      const aggroRadius = isCombatMission ? 28 : 14;
      const def = WEAPON_CATALOG.find((w) => w.id === h.weaponId);
      const isMelee = !def || def.category === 'melee';
      const engageDist = isMelee ? 2.3 : 13.5;

      if (dist < aggroRadius && !this.currentVehicle && !this.inWater) {
        h.yaw = Math.atan2(dx, dz);
        if (dist > engageDist) {
          const spd = h.isBoxer ? 5.2 : 4.4;
          const nx = h.x + (dx / Math.max(0.1, dist)) * spd * dt;
          const nz = h.z + (dz / Math.max(0.1, dist)) * spd * dt;
          const safe = resolveCollisionAABB(nx, nz, 0.5, this.colliders);
          h.x = safe.x;
          h.z = safe.z;
          h.walkPhase += spd * dt * 2.2;
          const sw = Math.sin(h.walkPhase) * 0.62;
          h.char.leftLeg.rotation.x = sw;
          h.char.rightLeg.rotation.x = -sw;
          h.char.leftKnee.rotation.x = Math.max(0.05, -sw * 0.8);
          h.char.rightKnee.rotation.x = Math.max(0.05, sw * 0.8);
        } else if (h.attackCooldown <= 0) {
          h.attackCooldown = isMelee ? 1.15 : 1.55;
          h.attackAnimTimer = 0.28;
          soundEngine.playSfx(isMelee ? 'punch' : 'pistol', 0.8);
          const dmg = isMelee ? (h.isBoxer ? 13 : 15) : 11;
          this.callbacks.onPlayerDamaged(dmg, h.name, this.isBlocking, this.dodgeTimer > 0);
        }
      } else {
        // Patrol quietly near district post
        const homeDist = Math.hypot(h.homeX - h.x, h.homeZ - h.z);
        if (homeDist > 2.0) {
          h.yaw = Math.atan2(h.homeX - h.x, h.homeZ - h.z);
          const safe = resolveCollisionAABB(
            h.x + Math.sin(h.yaw) * 2.2 * dt,
            h.z + Math.cos(h.yaw) * 2.2 * dt,
            0.5,
            this.colliders
          );
          h.x = safe.x;
          h.z = safe.z;
          h.walkPhase += 4.2 * dt;
        }
        h.char.leftLeg.rotation.x = 0;
        h.char.rightLeg.rotation.x = 0;
      }

      if (h.attackAnimTimer > 0) {
        h.char.rightArm.rotation.x = -1.55;
        h.char.leftArm.rotation.x = -0.8;
      } else if (!isMelee && dist < aggroRadius) {
        h.char.rightArm.rotation.x = -1.3;
        h.char.leftArm.rotation.x = -0.9;
      } else {
        h.char.rightArm.rotation.x = -0.3;
        h.char.leftArm.rotation.x = -0.3;
      }

      h.char.group.position.set(h.x, Math.max(0, groundHeightAt(h.x, h.z)), h.z);
      h.char.group.rotation.y = h.yaw;
    }
  }

  private emitDestructionStats() {
    const total = Math.max(1, this.destructibles.length);
    const cityDamagePercent = Math.min(100, Math.round((this.buildingsCollapsedCount / total) * 100));
    this.callbacks.onDestructionUpdate({
      activeBlackoutSec: Math.round(this.blackoutTimer),
      buildingsCollapsed: this.buildingsCollapsedCount,
      vehiclesWrecked: this.vehiclesWreckedCount,
      cityDamagePercent,
      narmadaDetonations: this.narmadaDetonationCount,
      needsRebuild: this.needsRebuild,
    });
  }

  private triggerExplosion(x: number, y: number, z: number, radius: number, damage: number, isNarmada: boolean) {
    soundEngine.playSfx(isNarmada ? 'narmada_blast' : 'explosion', isNarmada ? 1.5 : 1.15);
    this.cameraTrauma = Math.min(1, this.cameraTrauma + (isNarmada ? 1.0 : 0.65));
    this.lightningFlash = Math.max(this.lightningFlash, isNarmada ? 1.0 : 0.45);
    this.spawnBurst(x, y + 1.0, z, isNarmada ? 36 : 20);

    // Expanding 3D Fireball / Plasma Core
    const fireMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 16, 14),
      new THREE.MeshBasicMaterial({
        color: isNarmada ? 0x38bdf8 : 0xf97316,
        transparent: true,
        opacity: isNarmada ? 0.78 : 0.85,
      })
    );
    fireMesh.position.set(x, y + 0.5, z);
    this.scene.add(fireMesh);
    this.activeEffects.push({
      mesh: fireMesh,
      life: 0,
      maxLife: isNarmada ? 2.4 : 0.72,
      startScale: 1.2,
      endScale: isNarmada ? radius * 0.95 : radius * 0.78,
      fadeOpacity: isNarmada ? 0.78 : 0.85,
    });

    // Expanding Golden Shockwave Ring
    const ringGeo = new THREE.RingGeometry(0.8, 1.35, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMesh = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: isNarmada ? 0xfacc15 : 0xfde047,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
      })
    );
    ringMesh.position.set(x, Math.max(0.25, groundHeightAt(x, z) + 0.25), z);
    this.scene.add(ringMesh);
    this.activeEffects.push({
      mesh: ringMesh,
      life: 0,
      maxLife: isNarmada ? 2.8 : 0.85,
      startScale: 1.0,
      endScale: radius * 1.15,
      fadeOpacity: 0.9,
      isRing: true,
    });

    // Knock out hostiles inside blast radius
    for (const h of this.hostiles) {
      if (h.knockedOut) continue;
      const d = Math.hypot(h.x - x, h.z - z);
      if (d < radius) {
        this.damageHostile(h, damage, (h.x - x) * 0.4, (h.z - z) * 0.4);
      }
    }

    // Damage & wreck nearby unoccupied vehicles
    let wreckedNow = 0;
    for (const v of this.vehicles) {
      if (v === this.currentVehicle || v.type === 'police_heli') continue;
      const d = Math.hypot(v.x - x, v.z - z);
      if (d < radius) {
        const wasAlive = v.health > 0;
        v.health = Math.max(0, v.health - damage * (1 - d / (radius * 1.2)));
        if (wasAlive && v.health <= 0) {
          wreckedNow += 1;
          this.vehiclesWreckedCount += 1;
          v.mesh.chassisGroup.rotation.z = (Math.random() > 0.5 ? 1 : -1) * 0.28;
        }
      }
    }

    // Collapse nearby destructible landmarks & city blocks into smoking rubble!
    let collapsedNow = 0;
    for (const b of this.destructibles) {
      if (b.collapsed) continue;
      const d = Math.hypot(b.x - x, b.z - z);
      if (d < radius + 8) {
        const hitDmg = isNarmada ? b.maxHealth + 50 : damage * 1.6 * (1 - d / (radius + 14));
        b.health = Math.max(0, b.health - hitDmg);
        if (b.health <= 0) {
          b.collapsed = true;
          this.buildingsCollapsedCount += 1;
          this.needsRebuild = true;
          collapsedNow += 1;
        }
      }
    }

    if (collapsedNow > 0 || wreckedNow > 0 || isNarmada) {
      this.emitDestructionStats();
    }

    if (isNarmada) {
      this.narmadaDetonationCount += 1;
      this.blackoutTimer = 18;
      this.needsRebuild = true;
      this.setWantedStars(6);
      const total = Math.max(1, this.destructibles.length);
      const stats: DestructionStats = {
        activeBlackoutSec: 18,
        buildingsCollapsed: this.buildingsCollapsedCount,
        vehiclesWrecked: this.vehiclesWreckedCount,
        cityDamagePercent: Math.min(100, Math.round((this.buildingsCollapsedCount / total) * 100)),
        narmadaDetonations: this.narmadaDetonationCount,
        needsRebuild: true,
      };
      this.callbacks.onNarmadaDetonated(stats);
    } else {
      this.raiseWantedOffense(collapsedNow > 0 ? 2 : 1);
    }
  }

  private stepCombatAndDestruction(dt: number) {
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.attackAnimTimer = Math.max(0, this.attackAnimTimer - dt);
    this.kickAnimTimer = Math.max(0, this.kickAnimTimer - dt);
    this.dodgeTimer = Math.max(0, this.dodgeTimer - dt);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);

    // Reload timer completion
    if (this.reloadTimer > 0) {
      this.reloadTimer = Math.max(0, this.reloadTimer - dt);
      if (this.reloadTimer === 0) {
        const def = WEAPON_CATALOG.find((w) => w.id === this.equippedWeapon);
        if (def && def.clipSize > 0 && this.reserveAmmo > 0) {
          const needed = def.clipSize - this.ammoInClip;
          const loaded = Math.min(needed, this.reserveAmmo);
          this.ammoInClip += loaded;
          this.reserveAmmo -= loaded;
          this.callbacks.onWeaponAmmoChanged(def.id, this.ammoInClip, this.reserveAmmo);
        }
      }
    }

    // Narmada Bomb cinematic 3-2-1 activation countdown
    if (this.narmadaCountdown > 0) {
      this.narmadaCountdown = Math.max(0, this.narmadaCountdown - dt);
      this.cameraTrauma = Math.max(this.cameraTrauma, 0.25);
      if (this.narmadaCountdown === 0) {
        const bx = this.playerX + Math.sin(this.camYaw) * 14;
        const bz = this.playerZ + Math.cos(this.camYaw) * 14;
        this.triggerExplosion(bx, Math.max(0.5, groundHeightAt(bx, bz)), bz, 95, 650, true);
      }
    }

    // City-wide power blackout timer
    if (this.blackoutTimer > 0) {
      this.blackoutTimer = Math.max(0, this.blackoutTimer - dt);
      if (this.blackoutTimer === 0) {
        this.callbacks.onToast('Indrapur Power Grid restored after blackout.');
      }
    }

    // Step 3D projectiles (Rockets, Frag Grenades, Smoke Grenades)
    for (let i = this.activeProjectiles.length - 1; i >= 0; i--) {
      const p = this.activeProjectiles[i];
      p.life += dt;
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);

      const gy = groundHeightAt(p.x, p.z);
      const col = resolveCollisionAABB(p.x, p.z, 0.3, this.colliders, WORLD_RADIUS - 6, p.y);
      const hitGround = p.y <= gy + 0.15;
      const expired = p.life >= p.maxLife;

      if (hitGround || col.collided || expired) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        (p.mesh.material as THREE.Material).dispose();
        this.activeProjectiles.splice(i, 1);

        if (p.isSmoke) {
          soundEngine.playSfx('smoke', 1.2);
          this.smokeZones.push({ x: p.x, z: p.z, radius: p.radius, remaining: 10 });
          const smokeMesh = new THREE.Mesh(
            new THREE.SphereGeometry(1, 14, 12),
            new THREE.MeshBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.55 })
          );
          smokeMesh.position.set(p.x, Math.max(0.8, gy + 1.5), p.z);
          this.scene.add(smokeMesh);
          this.activeEffects.push({
            mesh: smokeMesh,
            life: 0,
            maxLife: 8.5,
            startScale: 1.5,
            endScale: p.radius,
            fadeOpacity: 0.55,
          });
          this.callbacks.onToast('Smoke screen deployed — police sightline blocked!');
        } else {
          this.triggerExplosion(p.x, Math.max(0.5, gy + 0.5), p.z, p.radius, p.damage, false);
        }
      }
    }

    // Step expanding visual effects (tracers, fireballs, shockwaves, smoke clouds)
    for (let i = this.activeEffects.length - 1; i >= 0; i--) {
      const fx = this.activeEffects[i];
      fx.life += dt;
      const t = Math.min(1, fx.life / fx.maxLife);
      if (t >= 1) {
        this.scene.remove(fx.mesh);
        fx.mesh.geometry.dispose();
        (fx.mesh.material as THREE.Material).dispose();
        this.activeEffects.splice(i, 1);
      } else {
        const s = THREE.MathUtils.lerp(fx.startScale, fx.endScale, 1 - (1 - t) * (1 - t));
        if (fx.isRing) {
          fx.mesh.scale.set(s, s, 1);
        } else {
          fx.mesh.scale.setScalar(s);
        }
        const mat = fx.mesh.material as THREE.MeshBasicMaterial;
        mat.opacity = fx.fadeOpacity * (1 - t);
      }
    }

    // Decay smoke zones
    for (let i = this.smokeZones.length - 1; i >= 0; i--) {
      this.smokeZones[i].remaining -= dt;
      if (this.smokeZones[i].remaining <= 0) this.smokeZones.splice(i, 1);
    }

    // Animate collapsing 3D buildings sinking & tilting into smoking rubble
    for (const d of this.destructibles) {
      if (!d.collapsed) continue;
      if (d.collapseProgress < 1) {
        d.collapseProgress = Math.min(1, d.collapseProgress + dt * 0.72);
        const eased = d.collapseProgress * d.collapseProgress;
        d.group.position.y = -eased * d.height * 0.76;
        d.group.rotation.x = eased * d.tiltX;
        d.group.rotation.z = eased * d.tiltZ;
        if (Math.random() < 0.25) {
          this.spawnBurst(d.x + (Math.random() - 0.5) * 6, 1.5, d.z + (Math.random() - 0.5) * 6, 2);
        }
      } else if (Math.random() < 0.012) {
        this.spawnBurst(d.x, 1.2, d.z, 1);
      }
    }
  }

  private stepJobAndMissionCheckpoints(dt: number) {
    if (this.insidePropertyId) return;

    if (this.activeJob) {
      const d = Math.hypot(this.playerX - this.activeJob.targetX, this.playerZ - this.activeJob.targetZ);
      if (d < 9.5) {
        soundEngine.playSfx('cash');
        this.spawnBurst(this.activeJob.targetX, 1.4, this.activeJob.targetZ, 18);
        this.callbacks.onJobCheckpointReached();
      }
    }

    if (this.activeMission) {
      if (this.activeMission.timeRemainingSec !== null) {
        this.activeMission.timeRemainingSec -= dt;
        if (this.activeMission.timeRemainingSec <= 0) {
          this.activeMission = null;
          this.setWaypoint(null);
          this.callbacks.onMissionFailed('Mission timer expired!');
          return;
        }
      }

      const d = Math.hypot(this.playerX - this.activeMission.targetX, this.playerZ - this.activeMission.targetZ);
      const isFinalEvade =
        this.activeMission.requireEvadePolice &&
        this.activeMission.checkpointIdx === this.activeMission.totalCheckpoints - 1;

      if (d < 11.5 && (!isFinalEvade || this.wantedLevel === 0)) {
        soundEngine.playSfx('cash');
        this.spawnBurst(this.activeMission.targetX, 1.8, this.activeMission.targetZ, 22);
        this.callbacks.onMissionCheckpointReached();
      }
    }
  }

  private stepAmbientWorld(dt: number) {
    this.textures.waterMap.offset.y += dt * 0.16;
    this.waterMesh.position.y = WATER_SURFACE_Y + Math.sin(this.elapsedSec * 1.4) * 0.04;

    this.cloudsGroup.rotation.y += dt * 0.006;

    for (const child of this.birdsGroup.children) {
      const ud = child.userData as { angle: number; radius: number; y: number };
      ud.angle += dt * 0.2;
      child.position.set(Math.cos(ud.angle) * ud.radius, ud.y, Math.sin(ud.angle) * ud.radius);
      child.rotation.y = -ud.angle;
      const flap = Math.sin(this.elapsedSec * 9 + ud.radius) * 0.45;
      child.children[0].rotation.z = flap;
      child.children[1].rotation.z = -flap;
    }

    if (this.foliageCanopyInstanced && (this.graphics !== 'low' || this.treeShakeTimers.size > 0)) {
      const windAmp = this.weather === 'thunderstorm' ? 0.15 : 0.045;
      const sway = Math.sin(this.elapsedSec * 2.2) * windAmp;
      for (const [idx, rem] of this.treeShakeTimers.entries()) {
        const next = rem - dt;
        if (next <= 0) this.treeShakeTimers.delete(idx);
        else this.treeShakeTimers.set(idx, next);
      }
      for (let i = 0; i < this.foliageBaseMatrices.length; i++) {
        _dummy.matrix.copy(this.foliageBaseMatrices[i]);
        _dummy.matrix.decompose(_dummy.position, _dummy.quaternion, _dummy.scale);
        const shakeRem = this.treeShakeTimers.get(i) || 0;
        const impactShake = shakeRem > 0 ? Math.sin(this.elapsedSec * 38) * shakeRem * 0.65 : 0;
        _dummy.position.x += sway * ((i % 3) + 1) * 0.4 + impactShake;
        _dummy.updateMatrix();
        this.foliageCanopyInstanced.setMatrixAt(i, _dummy.matrix);
      }
      this.foliageCanopyInstanced.instanceMatrix.needsUpdate = true;
    }

    for (const a of this.streetAnimals) {
      a.phase += dt * 0.55;
      a.group.position.x = a.baseX + Math.sin(a.phase) * 1.4;
      a.group.rotation.y = Math.cos(a.phase) > 0 ? Math.PI / 2 : -Math.PI / 2;
    }

    if (this.beaconGroup.visible) {
      this.beaconGroup.rotation.y += dt * 1.6;
    }
  }

  private stepParticles(dt: number) {
    let dirty = false;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _dummy.position.set(0, -50, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
      } else {
        p.vy -= 9.5 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const s = p.scale * (1 - p.life / p.maxLife);
        _dummy.position.set(p.x, Math.max(-4, p.y), p.z);
        _dummy.scale.setScalar(Math.max(0.01, s));
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
      }
    }
    if (dirty) this.particleMesh.instanceMatrix.needsUpdate = true;
  }

  private stepWorldStreaming() {
    // Chunk-based Mainland + 5-Region Ocean Island World Streaming & LOD
    const maxDist = this.graphics === 'low' ? 210 : this.graphics === 'medium' ? 320 : 460;
    const chunks = getActiveStreamChunks(this.playerX, this.playerZ, WORLD_CHUNK_SIZE, maxDist);
    this.activeChunkSet = new Set(chunks);
    // Keep exterior city, mountains, ocean & mega-districts 100% VISIBLE while inside world-anchored houses & buildings!
    const hideEarth =
      this.spacePhase !== 'grounded' || (Boolean(this.insidePropertyId) && !this.interiorSystem.isWorldAnchored);
    for (const item of this.worldStreamGroups) {
      const isHiddenShell = this.hiddenExteriorObjects.includes(item.group);
      item.group.visible = !hideEarth && !isHiddenShell && this.activeChunkSet.has(item.chunkKey);
    }

    // Update Vindhya Mountain wildlife & flags
    this.mountainSystem.group.visible = !hideEarth;
    if (!hideEarth) {
      this.mountainSystem.update(this.elapsedSec);
    }

    // Stream all 9 ocean islands (horizon LOD always visible, detailed city meshes/colliders stream smoothly in/out)
    const sky = getSunAndSkyState(this.hour, this.weather);
    const islandStreamDist = this.graphics === 'low' ? 420 : this.graphics === 'medium' ? 560 : 720;
    const oceanState = this.oceanSystem.update(
      this.playerX,
      this.playerZ,
      this.elapsedSec,
      Math.sin(sky.sunAngleRad),
      hideEarth,
      islandStreamDist
    );
    this.activeIslandCount = oceanState.activeIslands;
    this.activeIslandColliders = oceanState.activeColliders;
    this.activeIslandBuildings = oceanState.activeBuildings;

    // v7: Stream 10x Mainland Mega-District architectural chunks & Secret Facilities dynamically around the player
    const megaViewRadius = this.graphics === 'low' ? 280 : this.graphics === 'medium' ? 380 : 480;
    const megaState = this.megaStreamer.update(
      this.playerX,
      this.playerZ,
      this.elapsedSec,
      hideEarth,
      megaViewRadius
    );
    this.activeMegaColliders = megaState.colliders;
    this.activeMegaTrees = megaState.trees;
    this.activeMegaChunkCount = megaState.streamedCount;

    if (!hideEarth) {
      this.populateIslandLifeIfNeeded();
    }
  }

  private stepGameplayCamera(dt: number) {
    const dampAlpha = 1 - Math.exp(-8.5 * dt);
    this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.8);
    const shake = this.cameraTrauma * this.cameraTrauma * 0.45;

    // Cinematic Rocket Launch & Zero-G Spacecraft Chase Camera
    if (
      this.spacePhase === 'countdown' ||
      this.spacePhase === 'launching' ||
      this.spacePhase === 'space_flight'
    ) {
      const sp = this.spaceSystem.spacecraftGroup.position;
      if (this.spacePhase === 'countdown' || this.spacePhase === 'launching') {
        _v1.set(sp.x + 26, Math.max(8, sp.y + 8), sp.z + 30);
        _v2.set(sp.x, sp.y + 5, sp.z);
      } else {
        const yaw = this.shipState.yaw;
        _v1.set(
          sp.x - Math.sin(yaw) * 20,
          sp.y + 7.5 - this.shipState.pitch * 8,
          sp.z - Math.cos(yaw) * 20
        );
        _v2.set(sp.x + Math.sin(yaw) * 14, sp.y + 1.5, sp.z + Math.cos(yaw) * 14);
      }
      this.camCurrentPos.lerp(_v1, dampAlpha);
      this.camCurrentLook.lerp(_v2, dampAlpha);
      _v3.copy(this.camCurrentPos);
      if (shake > 0.005) {
        _v3.x += (Math.random() - 0.5) * shake;
        _v3.y += (Math.random() - 0.5) * shake;
      }
      this.camera.position.copy(_v3);
      this.camera.lookAt(this.camCurrentLook);
      return;
    }

    if (this.cameraMode === 'first_person') {
      const eyeY = this.currentVehicle
        ? this.currentVehicle.y + this.currentVehicle.mesh.seatHeight + 0.55
        : this.playerY + 1.68;
      this.playerChar.group.visible = false;
      _v1.set(this.playerX, eyeY, this.playerZ);
      _v2.set(
        this.playerX + Math.sin(this.camYaw) * 10,
        eyeY - Math.sin(this.camPitch) * 6,
        this.playerZ + Math.cos(this.camYaw) * 10
      );
      this.camCurrentPos.copy(_v1);
      this.camCurrentLook.lerp(_v2, dampAlpha * 1.4);
    } else {
      if (!this.currentVehicle) this.playerChar.group.visible = true;
      const isIndoorsClosed = Boolean(this.insidePropertyId) && !this.onRooftop && this.playerY < 7.8;
      const dist = this.currentVehicle
        ? this.currentVehicle.type === 'airliner' || this.currentVehicle.type === 'cruise_ship'
          ? 28
          : this.currentVehicle.type === 'cargo_ship' || this.currentVehicle.type === 'ferry'
            ? 20
            : this.currentVehicle.type === 'yacht'
              ? 16
              : this.currentVehicle.category === 'air'
                ? 15
                : this.currentVehicle.type === 'bus' ||
                    this.currentVehicle.type === 'truck' ||
                    this.currentVehicle.type === 'dump_truck'
                  ? 13.5
                  : this.currentVehicle.category === 'boat'
                    ? 11.5
                    : 9.2
        : isIndoorsClosed
          ? 4.6
          : 6.8;
      const height = this.currentVehicle
        ? this.currentVehicle.type === 'cruise_ship' || this.currentVehicle.type === 'cargo_ship'
          ? 11.5
          : this.currentVehicle.category === 'air' || this.currentVehicle.category === 'boat'
            ? 5.6
            : 3.8
        : isIndoorsClosed
          ? 2.05
          : 2.55;

      const targetX = this.playerX - Math.sin(this.camYaw) * Math.cos(this.camPitch) * dist;
      const targetY = this.playerY + height + Math.sin(this.camPitch) * dist * 0.65;
      const targetZ = this.playerZ - Math.cos(this.camYaw) * Math.cos(this.camPitch) * dist;

      let cx = targetX;
      let cz = targetZ;
      const minCamY =
        this.spacePhase === 'moon_walk'
          ? MOON_CENTER.surfaceY + 1.0
          : this.underwater
            ? terrainBedHeightAt(cx, cz) + 0.6
            : this.insidePropertyId
              ? Math.max(1.0, this.playerY + 1.1)
              : Math.max(1.05, groundHeightAt(cx, cz) + 0.9);
      let cy = Math.max(minCamY, targetY);

      if (this.insidePropertyId) {
        const ox = this.interiorSystem.originX;
        const oz = this.interiorSystem.originZ;
        if (isIndoorsClosed) {
          cx = THREE.MathUtils.clamp(cx, ox - 9.0, ox + 9.0);
          cz = THREE.MathUtils.clamp(cz, oz - 8.2, oz + 8.2);
          cy = Math.min(cy, this.playerY + 3.45);
        } else {
          cx = THREE.MathUtils.clamp(cx, ox - 15.0, ox + 15.0);
          cz = THREE.MathUtils.clamp(cz, oz - 14.0, oz + 22.0);
        }
      } else if (this.spacePhase === 'grounded') {
        const camCol = resolveCameraCollision(
          this.playerX,
          this.playerY + (this.currentVehicle ? 1.8 : 1.55),
          this.playerZ,
          cx,
          cy,
          cz,
          this.getWorldCollidersAt(cx, cz)
        );
        cx = camCol.x;
        cy = Math.max(minCamY, camCol.y);
        cz = camCol.z;
      }

      _v1.set(cx, cy, cz);
      _v2.set(
        this.playerX + Math.sin(this.camYaw) * (this.currentVehicle ? 2.0 : 3.2),
        this.playerY + (this.currentVehicle ? 1.8 : 2.15),
        this.playerZ + Math.cos(this.camYaw) * (this.currentVehicle ? 2.0 : 3.2)
      );

      this.camCurrentPos.lerp(_v1, dampAlpha);
      this.camCurrentLook.lerp(_v2, dampAlpha);

      const speed = this.currentVehicle ? Math.abs(this.currentVehicle.speed) : 0;
      const desiredFov = 62 + Math.min(18, speed * 0.34);
      if (Math.abs(this.camera.fov - desiredFov) > 0.1) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, desiredFov, 6, dt);
        this.camera.updateProjectionMatrix();
      }
    }

    _v3.copy(this.camCurrentPos);
    if (shake > 0.005) {
      _v3.x += (Math.random() - 0.5) * shake;
      _v3.y += (Math.random() - 0.5) * shake;
    }
    this.camera.position.copy(_v3);
    this.camera.lookAt(this.camCurrentLook);
  }

  private pushHudSnapshot() {
    const nearVeh =
      !this.currentVehicle && !this.insidePropertyId && this.spacePhase === 'grounded'
        ? this.findNearestVehicle(7.5)
        : null;
    const nearInt = this.computeNearbyInteraction();

    const blips: MinimapBlip[] = [];
    for (const lm of LANDMARKS) {
      blips.push({
        x: lm.x,
        z: lm.z,
        kind: lm.type === 'spaceport' ? 'spaceport' : 'landmark',
        label: lm.name,
      });
    }
    for (const port of PORT_DEFS) {
      blips.push({ x: port.x, z: port.z, kind: 'port', label: port.name });
    }
    for (const isl of ISLAND_DEFS) {
      blips.push({ x: isl.x, z: isl.z, kind: 'island', label: isl.name });
    }
    for (const v of this.vehicles) {
      if (v.type === 'police_heli') {
        if (this.wantedLevel >= 3) blips.push({ x: v.x, z: v.z, kind: 'police_heli' });
      } else {
        blips.push({
          x: v.x,
          z: v.z,
          kind: v.isAmbulance
            ? 'ambulance'
            : v.isPolice
              ? 'police'
              : v.category === 'air'
                ? 'aircraft'
                : v.category === 'boat'
                  ? 'boat'
                  : 'vehicle',
        });
      }
    }
    for (const c of this.companions) {
      blips.push({ x: c.x, z: c.z, kind: 'companion', label: c.name });
    }
    for (const h of this.hostiles) {
      if (!h.knockedOut) {
        blips.push({ x: h.x, z: h.z, kind: 'hostile', label: h.name });
      }
    }
    if (this.waypoint) {
      blips.push({ x: this.waypoint.x, z: this.waypoint.z, kind: 'waypoint', label: this.waypoint.label });
    }

    const speedKmh = this.currentVehicle
      ? Math.round(Math.abs(this.currentVehicle.speed) * 3.6)
      : this.spacePhase === 'space_flight'
        ? Math.round(Math.hypot(this.shipState.vx, this.shipState.vy, this.shipState.vz) * 18)
        : 0;
    const tierLabel = getWantedTierLabel(this.wantedLevel);
    const policeAlertText =
      this.wantedLevel > 0
        ? this.arrestTimer > 0.4
          ? 'HOLD STILL — POLICE ARRESTING!'
          : this.policeState === 'searching'
            ? `${'★'.repeat(this.wantedLevel)} ${tierLabel.toUpperCase()} — SEARCHING`
            : `${'★'.repeat(this.wantedLevel)} ${tierLabel.toUpperCase()}`
        : null;

    const activePedCount = this.npcs.filter((n) => n.char.group.visible).length;
    const totalDest = Math.max(1, this.destructibles.length);

    const localX = this.playerX - this.interiorSystem.originX;
    const localZ = this.playerZ - this.interiorSystem.originZ;
    const nearElevator = Boolean(this.insidePropertyId) && this.interiorSystem.isNearElevator(localX, localZ);
    const nearInteriorDoor =
      Boolean(this.insidePropertyId) && this.interiorSystem.isNearFrontDoor(localX, localZ, this.currentFloor);

    const nearSpacecraft =
      (this.spacePhase === 'grounded' &&
        Math.hypot(this.playerX - SPACECRAFT_PAD_POS.x, this.playerZ - SPACECRAFT_PAD_POS.z) < 22) ||
      this.spacePhase === 'moon_walk';

    const amb = this.vehicles.find((v) => v.isAmbulance);
    const ambulanceActive = Boolean(amb && amb.ambulanceTargetNpcId);

    const oceanRegion = getOceanRegionAt(this.playerX, this.playerZ);
    const curIsland = getIslandAt(this.playerX, this.playerZ, 20);
    const nearPortRes = getNearestPort(this.playerX, this.playerZ, 85);
    const nearPort = nearPortRes?.port || null;
    const waveHeight =
      Math.hypot(this.playerX, this.playerZ) > 510
        ? Math.round(Math.abs(getOceanWaveHeight(this.playerX, this.playerZ, this.elapsedSec)) * 100) / 100
        : 0;
    const canEnterShipInterior = Boolean(
      this.currentVehicle && (this.currentVehicle.type === 'yacht' || this.currentVehicle.type === 'cruise_ship')
    );

    const nearSecretHud =
      this.spacePhase === 'grounded' && !this.insidePropertyId
        ? getNearbySecretLocation(this.playerX, this.playerZ, 44)
        : null;
    const cityGov = getCityGovernmentAt(this.playerX, this.playerZ);
    const megaDist = getMegaDistrictAt(this.playerX, this.playerZ);
    const isOwnedHomeInside = Boolean(
      this.insidePropertyId && PROPERTY_CATALOG.some((p) => p.id === this.insidePropertyId)
    );
    const currentHomeRoom = isOwnedHomeInside
      ? getHomeRoomAtLocalPos(localX, localZ, this.currentFloor)
      : null;

    const nearSecObj = nearSecretHud?.secret || null;
    if (
      this.spacePhase === 'grounded' &&
      !this.insidePropertyId &&
      (megaDist?.id !== this.lastReportedDistrictId || nearSecObj?.id !== this.lastReportedSecretId)
    ) {
      this.lastReportedDistrictId = megaDist?.id || null;
      this.lastReportedSecretId = nearSecObj?.id || null;
      this.callbacks.onDiscoveryUpdate?.(megaDist?.id || null, nearSecObj?.id || null);
    }

    for (const sec of SECRET_LOCATIONS) {
      if (Math.hypot(sec.x - this.playerX, sec.z - this.playerZ) < 220) {
        blips.push({ x: sec.x, z: sec.z, kind: 'secret', label: sec.name });
      }
    }

    const districtLabel =
      this.spacePhase === 'moon_walk'
        ? '3D Moon Surface (Low-G)'
        : this.spacePhase === 'space_flight'
          ? this.spaceLocation === 'indra_station'
            ? 'Indra Orbital Station Sector'
            : this.spaceLocation === 'moon_surface'
              ? 'Lunar Orbit'
              : 'Low Earth Orbit (420 km)'
          : this.spacePhase === 'launching' || this.spacePhase === 'countdown'
            ? 'ISRA Vikram Launchpad'
            : this.insideBuildingName
              ? `${this.insideBuildingName} · ${currentHomeRoom || (this.onRooftop ? 'Roof' : `F${this.currentFloor}`)}`
              : getDistrictAt(this.playerX, this.playerZ);

    this.callbacks.onHudUpdate({
      playerX: this.playerX,
      playerY: this.playerY,
      playerZ: this.playerZ,
      playerYaw: this.playerYaw,
      speedKmh,
      altitudeMeters: Math.max(0, Math.round(this.currentVehicle ? this.currentVehicle.y : this.playerY)),
      inVehicle: Boolean(this.currentVehicle),
      vehicleName: this.currentVehicle?.name || '',
      vehicleType: this.currentVehicle?.type || null,
      vehicleCategory: this.currentVehicle?.category || null,
      vehicleHealth: this.currentVehicle ? Math.round(this.currentVehicle.health) : 100,
      vehicleSubmerged: this.currentVehicle ? this.currentVehicle.submerged : 0,
      inWater: this.inWater,
      underwater: this.underwater,
      oxygen: Math.round(this.oxygen),
      cameraMode: this.cameraMode,
      hour: this.hour,
      day: this.day,
      weather: this.weather,
      district: districtLabel,
      wantedLevel: this.wantedLevel,
      policeState: this.policeState,
      policeAlertText,
      isSitting: this.isSitting,
      insidePropertyId: this.insidePropertyId,
      nearbyVehicle: nearVeh
        ? {
            kind: 'vehicle',
            id: nearVeh.id,
            label: `${nearVeh.category === 'air' ? 'Fly' : nearVeh.category === 'boat' ? 'Sail' : 'Drive'} ${nearVeh.name}`,
          }
        : null,
      nearbyInteract: nearInt,
      waypoint: this.waypoint,
      blips,
      activePedCount,
      sunkVehicleId: this.lastSunkVehicleId,
      equippedWeapon: this.equippedWeapon,
      ammoInClip: this.ammoInClip,
      reserveAmmo: this.reserveAmmo,
      isReloading: this.reloadTimer > 0,
      isBlocking: this.isBlocking,
      isDodging: this.dodgeTimer > 0,
      damageFlash: this.damageFlash,
      narmadaCountdown: this.narmadaCountdown,
      blackoutActive: this.blackoutTimer > 0,
      buildingsCollapsed: this.buildingsCollapsedCount,
      vehiclesWrecked: this.vehiclesWreckedCount,
      cityDamagePercent: Math.min(100, Math.round((this.buildingsCollapsedCount / totalDest) * 100)),
      stamina: Math.round(this.stamina),
      impairmentTimer: Math.round(this.impairmentTimer * 10) / 10,
      lastFallHeight: this.lastFallHeight,
      comboStep: this.punchComboStep,
      insideBuildingName: this.insideBuildingName,
      insideBuildingType: this.insideBuildingType,
      currentFloor: this.currentFloor,
      onRooftop: this.onRooftop,
      nearElevator,
      nearInteriorDoor,
      spacePhase: this.spacePhase,
      spaceLocation: this.spaceLocation,
      spaceFuel: Math.round(this.shipState.fuel),
      spaceEnergy: Math.round(this.shipState.energy),
      spaceAltitudeKm: this.spaceAltitudeKm,
      nearSpacecraft,
      inRestrictedZone: this.spacePhase === 'grounded' && !this.insidePropertyId && isInsideRestrictedZone(this.playerX, this.playerZ),
      activeChunks: this.activeChunkSet.size + this.activeMegaChunkCount,
      ambulanceActive,
      isClimbing: this.isClimbing,
      terrainSlopeDeg: this.terrainSlopeDeg,
      oceanRegionId: oceanRegion.id,
      oceanRegionName: oceanRegion.name,
      currentIslandName: curIsland?.name || null,
      nearPortId: nearPort?.id || null,
      nearPortName: nearPort?.name || null,
      waveHeight,
      canEnterShipInterior,
      activeIslandCount: this.activeIslandCount,
      season: this.worldSimState.season,
      cityDevIndex: this.worldSimState.cityDevelopmentIndex,
      citizenMood: this.worldSimState.citizenMood,
      activeMissionDistMeters: this.activeMission
        ? Math.round(Math.hypot(this.playerX - this.activeMission.targetX, this.playerZ - this.activeMission.targetZ))
        : undefined,
      playerAnimState: this.playerAnimState,
      currentCityName: cityGov.name,
      activePoliceForce: cityGov.policeForceName,
      nearbySecretId: nearSecObj?.id || null,
      nearbySecretName: nearSecObj?.name || null,
      currentHomeRoom,
    });
  }

  /**
   * Runs the live Automated Bug Detection & Engine QA Diagnostic Suite (Tests A–L).
   */
  public runLiveQaDiagnostics(): QaDiagnosticReport {
    const info = this.renderer.info;
    const floorCols = this.interiorSystem.getWallCollidersForFloor(this.currentFloor);
    const radialDist = Math.hypot(this.playerX, this.playerZ);
    const oceanLocalWaveVisibleInland =
      radialDist < MAINLAND_COAST_START - 200 && this.oceanSystem.localWaveMesh.visible;
    const exteriorVisibleWhileIndoors =
      !this.insidePropertyId ||
      !this.interiorSystem.isWorldAnchored ||
      this.worldStreamGroups.some((g) => g.group.visible);

    return runAutomatedGameQa({
      drawCalls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      activeChunks: this.activeChunkSet.size + this.activeMegaChunkCount,
      activeIslands: this.activeIslandCount,
      activeColliders: this.colliders.length + this.activeMegaColliders.length + this.activeIslandColliders.length,
      activeRocks: this.rockColliders.length,
      activeTrees: this.treeColliders.length + this.activeMegaTrees.length,
      activeNpcs: this.npcs.filter((n) => n.char.group.visible).length,
      activeVehicles: this.vehicles.length,
      fpsEstimate: this.fpsSmooth,
      insidePropertyId: this.insidePropertyId,
      interiorWorldAnchored: this.interiorSystem.isWorldAnchored,
      exteriorVisibleWhileIndoors,
      interiorFloorCollidersCount: floorCols.length,
      oceanLocalWaveVisibleInland,
      playerX: this.playerX,
      playerY: this.playerY,
      playerZ: this.playerZ,
      rocksRegistered: this.rockColliders,
    });
  }

  /**
   * Safe live auto-repair pass: snaps any drifted entities cleanly back to valid terrain,
   * clears any stuck inputs, and verifies world streaming chunks.
   */
  public runSafeAutoRepair(): { fixedCount: number; message: string } {
    let fixed = 0;
    this.keysHeld.clear();

    // Ensure player is never below terrain/floor
    if (!this.insidePropertyId && !this.currentVehicle && !this.inWater && this.spacePhase === 'grounded') {
      const gy = groundHeightAt(this.playerX, this.playerZ);
      if (this.playerY < gy - 0.15) {
        this.playerY = gy;
        this.playerVy = 0;
        this.playerGrounded = true;
        fixed++;
      }
    }

    // Re-ground any NPCs that drifted off terrain
    for (const npc of this.npcs) {
      const gy = Math.max(0, groundHeightAt(npc.x, npc.z));
      if (Math.abs((npc.y ?? gy) - gy) > 1.2 && (npc.knockedOutTimer || 0) <= 0) {
        npc.y = gy;
        npc.char.group.position.y = gy;
        fixed++;
      }
    }

    // Re-sync world streaming & ocean wave masking
    this.stepWorldStreaming();
    this.pushHudSnapshot();
    return {
      fixedCount: fixed,
      message: fixed > 0 ? `Auto-repair resolved ${fixed} live physics/grounding anomalies.` : 'All live systems verified healthy (0 anomalies).',
    };
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);

    this.interiorSystem.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}

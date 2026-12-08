import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ActiveDialogueState,
  ActiveJobState,
  ActiveMissionState,
  AgeGroup,
  CameraMode,
  CharacterAppearance,
  ColliderAABB,
  GameScreenState,
  GraphicsQuality,
  HudSnapshot,
  MinimapBlip,
  NearbyInteraction,
  NpcPersonality,
  PedestrianDensity,
  PlayableVehicleType,
  VehicleCategory,
  VehicleType,
  WeatherType,
} from './types';
import {
  FURNITURE_CATALOG,
  INITIAL_COMPANIONS,
  LANDMARKS,
  PROPERTY_CATALOG,
  RIVER_BRIDGE_HALF_WIDTH,
  RIVER_BRIDGE_ZS,
  RIVER_MAX_X,
  RIVER_MIN_X,
  VEHICLE_CATALOG,
  WATER_SURFACE_Y,
  WORLD_RADIUS,
} from './worldData';
import {
  computeAvoidanceVelocity,
  evaluateWantedLevel,
  getDistrictAt,
  getSunAndSkyState,
  getWaterDepthAt,
  groundHeightAt,
  resolveCircleSeparation,
  resolveCollisionAABB,
  resolveVehicleVehicleCollision,
  stepAircraftPhysics,
  stepVehiclePhysics,
  stepVehicleWaterState,
  terrainBedHeightAt,
} from './worldLogic';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  ArticulatedCharacter,
  CompositeVehicle,
  createCharacterModel,
  createLandmarkModel,
  createVehicleModel,
} from './models';
import { soundEngine } from './audio';

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onToast: (message: string) => void;
  onLandmarkInteract: (landmarkId: string) => void;
  onPropertyEnter: (propertyId: string) => void;
  onOpenDialogue: (dialogue: ActiveDialogueState) => void;
  onJobCheckpointReached: () => void;
  onMissionCheckpointReached: () => void;
  onMissionFailed: (reason: string) => void;
  onArrested: (fine: number) => void;
  onClockAdvance: (hour: number, day: number) => void;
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
  z: number;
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

const INTERIOR_ORIGIN_X = 0;
const INTERIOR_ORIGIN_Z = -480;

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
  private worldStreamGroups: { group: THREE.Object3D; x: number; z: number }[] = [];

  // Waypoint beacon
  private beaconGroup: THREE.Group;
  private waypoint: { x: number; z: number; label: string } | null = null;
  private activeJob: ActiveJobState | null = null;
  private activeMission: ActiveMissionState | null = null;

  // Interior room
  private interiorGroup: THREE.Group;
  private furnitureMeshes = new Map<string, THREE.Object3D>();
  private insidePropertyId: string | null = null;
  private exteriorReturnPos = { x: 0, z: 23 };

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

  // Particle ring buffer
  private particleMesh: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;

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
    this.scene.fog = new THREE.Fog(0xd8c9b8, 70, 310);

    this.camera = new THREE.PerspectiveCamera(62, w / h, 0.25, 520);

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

    // Build 2x Expanded Indrapur World, River, 3 Bridges, Runway, Skyscrapers & Districts
    this.waterMesh = this.buildWorldEnvironment();
    this.buildLandmarksAndColonies();
    this.buildTreesAndStreetProps();
    this.buildStreetAnimals();

    // 3D Interior Room
    this.interiorGroup = this.buildInteriorRoom();
    this.scene.add(this.interiorGroup);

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
    // Spawn 32 Diverse Male/Female Pedestrians + 4 Named Companions
    this.spawnNpcsAndCompanions(savedNpcFriends);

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
    // 640x640 terrain extending well past the 2x playable WORLD_RADIUS (260) with sculpted Narmada River bed
    const terrainGeo = new THREE.PlaneGeometry(660, 660, 84, 84);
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

    // Distant sculpted Indian Aravalli hills ring beyond playable world
    const hillMat = new THREE.MeshStandardMaterial({ color: '#6b7748', roughness: 0.95 });
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const dist = WORLD_RADIUS + 46 + (i % 3) * 18;
      const h = 34 + (i % 5) * 12;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(38 + (i % 4) * 10, h, 7), hillMat);
      cone.position.set(Math.cos(a) * dist, h * 0.42, Math.sin(a) * dist);
      this.scene.add(cone);
    }

    // Navigable 3D Narmada River running North-South (x: 84..122, length: 560m)
    const waterGeo = new THREE.PlaneGeometry(RIVER_MAX_X - RIVER_MIN_X + 6, 560, 1, 1);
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

    // Walkable stone embankments along both riverbanks
    const bankMat = new THREE.MeshStandardMaterial({
      color: '#c8b092',
      map: this.textures.sandstoneMap,
      roughness: 0.85,
    });
    [RIVER_MIN_X - 1.4, RIVER_MAX_X + 1.4].forEach((bx) => {
      const walk = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.35, 440), bankMat);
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

    // Core + 2x Expanded Interconnected Road & Highway Network
    // North-South spines
    addRoad(0, -18, 12, 340, 0); // Main Central Rajwada -> Downtown -> Express Tunnel spine
    addRoad(-52, 0, 10, 290, 0); // Old Bazaar / Shanti Nagar spine
    addRoad(-112, 0, 10, 290, 0); // Industrial -> Krishi Gram -> Suburbs highway
    addRoad(66, 0, 10, 280, 0); // West Riverfront Promenade
    addRoad(140, 0, 11, 290, 0); // East Airport -> Marina -> Cargo Port Boulevard

    // East-West avenues & highways (splitting cleanly around the river bridges)
    const addSplitEW = (z: number, width: number) => {
      // West segment (-190 .. 83)
      addRoad(-53.5, z, width, 273, Math.PI / 2);
      // East segment (123 .. 190)
      addRoad(156.5, z, width, 67, Math.PI / 2);
    };
    addSplitEW(0, 12); // Central Rajwada-Airport Avenue
    addSplitEW(-48, 13); // Northern Ring Highway
    addSplitEW(74, 11); // Southern Port-Civil Beltway
    addRoad(-20, -104, 11, 200, Math.PI / 2); // Downtown Skyscraper Boulevard
    addRoad(-24, 136, 10, 210, Math.PI / 2); // South Suburbs -> Galleria Parkway

    // Build the 3 Grand 3D Bridges crossing Narmada River at z = -48, 0, 74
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
      this.scene.add(group);
      this.buildingWindowMaterials.push(...windowMaterials);
      this.worldStreamGroups.push({ group, x, z });
      this.colliders.push({
        id: def.id,
        minX: x - w / 2 - 0.3,
        maxX: x + w / 2 + 0.3,
        minZ: z - d / 2 - 0.3,
        maxZ: z + d / 2 + 0.3,
        height: h,
      });
    });
  }

  private buildTreesAndStreetProps() {
    const treeCoords: [number, number][] = [];
    // Outer countryside & perimeter groves
    for (let i = 0; i < 92; i++) {
      const angle = (i / 92) * Math.PI * 2;
      const r = 195 + (i % 4) * 14;
      const tx = Math.cos(angle) * r;
      const tz = Math.sin(angle) * r;
      if (tx < RIVER_MIN_X - 6 || tx > RIVER_MAX_X + 12) {
        if (!(tx > 176 && tz > -165 && tz < 45)) {
          // Keep airport runway completely clear
          treeCoords.push([tx, tz]);
        }
      }
    }

    // Core & District Avenue Trees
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

    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.38, 3.6, 8);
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
    treeCoords.forEach(([tx, tz], i) => {
      const scale = 0.85 + ((i * 17) % 30) / 100;
      const y = groundHeightAt(tx, tz);

      _dummy.position.set(tx, y + 1.8 * scale, tz);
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
  }

  private buildInteriorRoom(): THREE.Group {
    const group = new THREE.Group();
    group.position.set(INTERIOR_ORIGIN_X, 0, INTERIOR_ORIGIN_Z);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 14),
      new THREE.MeshStandardMaterial({ color: 0xffffff, map: this.textures.plazaTileMap, roughness: 0.72 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    group.add(floor);

    const wallMat = new THREE.MeshStandardMaterial({ color: '#f3e5cf', roughness: 0.85 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#9c4221', roughness: 0.7 });
    const makeWall = (x: number, y: number, z: number, w: number, h: number, d: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
      m.position.set(x, y, z);
      group.add(m);
    };
    makeWall(0, 2.5, -7, 14, 5, 0.35);
    makeWall(0, 2.5, 7, 14, 5, 0.35);
    makeWall(-7, 2.5, 0, 0.35, 5, 14);
    makeWall(7, 2.5, 0, 0.35, 5, 14);

    const door = new THREE.Mesh(new THREE.BoxGeometry(2.1, 3.1, 0.45), trimMat);
    door.position.set(0, 1.55, 6.85);
    group.add(door);

    const interiorLight = new THREE.PointLight(0xffdfb0, 1.9, 20, 1.4);
    interiorLight.position.set(0, 4.4, 0);
    group.add(interiorLight);

    const bed = new THREE.Group();
    const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 3.4), trimMat);
    bedFrame.position.y = 0.28;
    const quilt = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.25, 2.5),
      new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.85 })
    );
    quilt.position.set(0, 0.62, 0.25);
    bed.add(bedFrame, quilt);
    bed.position.set(-4.3, 0, -4.2);
    group.add(bed);
    this.furnitureMeshes.set('furn_bed', bed);

    const rug = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 0.04, 3.8),
      new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.95 })
    );
    rug.position.set(0.4, 0.03, 0.2);
    group.add(rug);
    this.furnitureMeshes.set('furn_rug', rug);

    const sofa = new THREE.Group();
    const sofaMat = new THREE.MeshStandardMaterial({ color: '#c2410c', roughness: 0.82 });
    const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.65, 1.25), sofaMat);
    sofaBase.position.y = 0.32;
    const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.75, 0.28), sofaMat);
    sofaBack.position.set(0, 0.9, -0.48);
    sofa.add(sofaBase, sofaBack);
    sofa.position.set(3.2, 0, -4.4);
    group.add(sofa);
    this.furnitureMeshes.set('furn_sofa', sofa);

    const tv = new THREE.Group();
    const stand = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.75, 0.75), trimMat);
    stand.position.y = 0.38;
    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 1.25, 0.1),
      new THREE.MeshStandardMaterial({ color: '#111827', emissive: '#1e3a5f', emissiveIntensity: 0.45, roughness: 0.2 })
    );
    screen.position.set(0, 1.48, 0);
    tv.add(stand, screen);
    tv.position.set(3.2, 0, 2.2);
    group.add(tv);
    this.furnitureMeshes.set('furn_tv', tv);

    const table = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.78, 1.3), trimMat);
    table.position.set(-4.2, 0.39, 2.2);
    group.add(table);
    this.furnitureMeshes.set('furn_table', table);

    const plant = new THREE.Group();
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.26, 0.6, 10),
      new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.35, metalness: 0.65 })
    );
    pot.position.y = 0.3;
    const leaves = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.75, 0),
      new THREE.MeshStandardMaterial({ color: '#2f7a44', roughness: 0.82 })
    );
    leaves.position.y = 1.15;
    plant.add(pot, leaves);
    plant.position.set(5.4, 0, -5.4);
    group.add(plant);
    this.furnitureMeshes.set('furn_plant', plant);

    this.syncOwnedFurniture(['furn_bed', 'furn_rug']);
    return group;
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
    const category: VehicleCategory =
      type === 'helicopter' || type === 'private_plane' || type === 'airliner' || type === 'police_heli'
        ? 'air'
        : type === 'rocket_car'
          ? 'rocket'
          : 'ground';

    const mesh = createVehicleModel(type, color, this.textures);
    const gy = groundHeightAt(x, z);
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

    npcTemplates.forEach((cfg, idx) => {
      const id = `npc_${idx}`;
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
        cfg.ageGroup
      );
      const [sx, sz] = cfg.route[0];
      char.group.position.set(sx, groundHeightAt(sx, sz), sz);
      this.scene.add(char.group);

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
      });
    });

    // Spawn 4 Named Companions in their districts
    INITIAL_COMPANIONS.forEach((c) => {
      const char = createCharacterModel(c.appearance, this.textures, 'adult');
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
      if (code === 'KeyC') {
        this.cycleCameraMode();
      }
      if (code === 'KeyH') {
        this.triggerHorn();
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keysHeld.delete(e.code);
    if (e.code === 'Space' && !this.inWater && this.playerVy > 2.2) {
      this.playerVy *= 0.48;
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
    this.scene.add(this.playerChar.group);
  }

  public syncOwnedFurniture(ownedIds: string[]) {
    FURNITURE_CATALOG.forEach((f) => {
      const obj = this.furnitureMeshes.get(f.id);
      if (obj) obj.visible = ownedIds.includes(f.id);
    });
  }

  public enterPropertyInterior(propertyId: string) {
    if (this.currentVehicle) this.exitCurrentVehicle();
    this.exteriorReturnPos = { x: this.playerX, z: this.playerZ };
    this.insidePropertyId = propertyId;
    this.playerX = INTERIOR_ORIGIN_X;
    this.playerZ = INTERIOR_ORIGIN_Z + 3.6;
    this.playerY = 0;
    this.inWater = false;
    this.underwater = false;
    this.playerYaw = Math.PI;
    this.camYaw = Math.PI;
    this.isSitting = false;
    this.snapCameraToGameplay();
    soundEngine.playSfx('door');
  }

  public exitPropertyInterior() {
    if (!this.insidePropertyId) return;
    this.insidePropertyId = null;
    this.playerX = this.exteriorReturnPos.x;
    this.playerZ = this.exteriorReturnPos.z;
    this.playerY = groundHeightAt(this.playerX, this.playerZ);
    this.isSitting = false;
    this.snapCameraToGameplay();
    soundEngine.playSfx('door');
  }

  public teleportPlayer(x: number, z: number, exitInterior = true) {
    if (exitInterior && this.insidePropertyId) this.insidePropertyId = null;
    const gy = Math.max(0, groundHeightAt(x, z));
    if (this.currentVehicle) {
      this.currentVehicle.x = x;
      this.currentVehicle.y = gy;
      this.currentVehicle.z = z;
      this.currentVehicle.speed = 0;
      this.currentVehicle.vy = 0;
      this.currentVehicle.vx = 0;
      this.currentVehicle.vz = 0;
      this.currentVehicle.submerged = 0;
      this.currentVehicle.sunk = false;
      this.currentVehicle.mesh.group.position.set(x, gy, z);
    }
    this.playerX = x;
    this.playerZ = z;
    this.playerY = gy;
    this.inWater = false;
    this.underwater = false;
    this.playerChar.group.position.set(x, gy, z);
    this.snapCameraToGameplay();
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

  public summonPlayerVehicle(id: string, type: PlayableVehicleType, name: string, color: string) {
    if (this.insidePropertyId) this.exitPropertyInterior();
    const dist = type === 'airliner' ? 14 : type === 'helicopter' || type === 'private_plane' ? 9.5 : 5.5;
    let spawnX = this.playerX + Math.sin(this.playerYaw) * dist;
    let spawnZ = this.playerZ + Math.cos(this.playerYaw) * dist;
    // Keep summoned vehicle on dry ground if player is swimming
    if (getWaterDepthAt(spawnX, spawnZ) > 0.2) {
      spawnX = this.playerX < (RIVER_MIN_X + RIVER_MAX_X) * 0.5 ? RIVER_MIN_X - 6 : RIVER_MAX_X + 6;
    }
    const safe = resolveCollisionAABB(spawnX, spawnZ, 2.5, this.colliders);
    this.spawnVehicleEntity(id, type, name, color, safe.x, safe.z, this.playerYaw + Math.PI / 2);
    soundEngine.playSfx('horn');
    this.spawnBurst(safe.x, 1.0, safe.z, 10);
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

  public setWantedStars(stars: 1 | 2 | 3) {
    this.wantedLevel = stars;
    this.wantedCooldown = 22 + stars * 8;
    this.policeState = 'chasing';
    this.policeLastSeenX = this.playerX;
    this.policeLastSeenZ = this.playerZ;
    soundEngine.playSfx('siren');
  }

  public raiseWantedTestOffense() {
    const res = evaluateWantedLevel(this.wantedLevel, this.wantedCooldown, 1, true, 0);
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

  public triggerVehicleToggle() {
    if (this.insidePropertyId) return;
    if (this.currentVehicle) {
      this.exitCurrentVehicle();
      return;
    }
    const nearest = this.findNearestVehicle(6.5);
    if (nearest) {
      if (nearest.sunk) {
        this.callbacks.onToast(`${nearest.name} is waterlogged! Tap Recover Vehicle.`);
        return;
      }
      this.currentVehicle = nearest;
      nearest.isTraffic = false; // Player takes control of any vehicle!
      this.isSitting = false;
      this.inWater = false;
      this.underwater = false;
      this.playerChar.group.visible = false;
      this.cameraMode = 'vehicle';
      this.camYaw = nearest.yaw;
      soundEngine.playSfx('door');
      const hint =
        nearest.category === 'air'
          ? `Piloting ${nearest.name} — Use UP/DN to fly!`
          : nearest.category === 'rocket'
            ? `Driving ${nearest.name} — Hold BOOST / Shift for plasma surge!`
            : `Driving ${nearest.name}`;
      this.callbacks.onToast(hint);
      if (nearest.isPolice) {
        this.raiseWantedTestOffense();
        this.callbacks.onToast('Police alert! Unauthorized law-enforcement vehicle.');
      }
    }
  }

  private exitCurrentVehicle() {
    if (!this.currentVehicle) return;
    const v = this.currentVehicle;
    v.speed *= 0.2;
    const sideX = v.x + Math.cos(v.yaw) * (v.mesh.radius + 1.2);
    const sideZ = v.z - Math.sin(v.yaw) * (v.mesh.radius + 1.2);
    const safe = resolveCollisionAABB(sideX, sideZ, 0.55, this.colliders);
    this.playerX = safe.x;
    this.playerZ = safe.z;
    const wd = getWaterDepthAt(this.playerX, this.playerZ);
    this.playerY = wd > 0.6 ? WATER_SURFACE_Y - 0.85 : Math.max(groundHeightAt(this.playerX, this.playerZ), v.y);
    this.playerYaw = v.yaw;
    this.playerChar.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerChar.group.rotation.y = this.playerYaw;
    this.playerChar.group.visible = true;
    this.currentVehicle = null;
    this.cameraMode = 'third_person';
    soundEngine.playSfx('door');
  }

  public triggerPrimaryInteract() {
    if (this.insidePropertyId) {
      this.exitPropertyInterior();
      return;
    }
    const near = this.computeNearbyInteraction();
    if (!near) {
      if (this.findNearestVehicle(6.5)) {
        this.triggerVehicleToggle();
      }
      return;
    }
    soundEngine.playSfx('interact');
    if (near.kind === 'property') {
      this.callbacks.onPropertyEnter(near.id);
    } else if (near.kind === 'landmark') {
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
    let bestD = maxDist;
    for (const v of this.vehicles) {
      if (v.type === 'police_heli') continue; // AI police chopper stays airborne
      const d = Math.hypot(v.x - this.playerX, v.z - this.playerZ);
      const reach = maxDist + Math.max(0, v.mesh.radius - 2.0);
      if (d < Math.min(bestD + v.mesh.radius, reach)) {
        bestD = d;
        best = v;
      }
    }
    return best;
  }

  private computeNearbyInteraction(): NearbyInteraction | null {
    if (this.insidePropertyId) {
      return { kind: 'property', id: this.insidePropertyId, label: 'Exit to Indrapur Street' };
    }

    for (const c of this.companions) {
      if (Math.hypot(c.x - this.playerX, c.z - this.playerZ) < 4.8) {
        return { kind: 'companion', id: c.id, label: `Talk to ${c.name}`, sublabel: 'Companion' };
      }
    }

    for (const n of this.npcs) {
      if (!n.char.group.visible) continue;
      if (Math.hypot(n.x - this.playerX, n.z - this.playerZ) < 4.4) {
        return { kind: 'npc', id: n.id, label: `Talk to ${n.name}`, sublabel: n.role };
      }
    }

    for (const p of PROPERTY_CATALOG) {
      if (Math.hypot(p.x - this.playerX, p.z - this.playerZ) < 7.5) {
        return { kind: 'property', id: p.id, label: `Enter ${p.name}`, sublabel: p.district };
      }
    }

    for (const lm of LANDMARKS) {
      const reach = Math.max(lm.width, lm.depth) * 0.62 + 4.5;
      if (Math.hypot(lm.x - this.playerX, lm.z - this.playerZ) < reach && lm.interactLabel) {
        return { kind: 'landmark', id: lm.id, label: lm.interactLabel, sublabel: lm.name };
      }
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
    const sky = getSunAndSkyState(this.hour, this.weather);
    const bgColor = new THREE.Color(sky.skyColorHex);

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
        this.scene.fog.near = this.weather === 'fog' ? 24 : this.weather === 'thunderstorm' ? 42 : 76;
        this.scene.fog.far = this.weather === 'fog' ? 128 : this.weather === 'thunderstorm' ? 195 : 340;
      }
    }

    this.sunLight.color.setHex(sky.sunColorHex);
    this.sunLight.intensity = sky.sunIntensity + this.lightningFlash * 2.5;
    this.hemiLight.intensity = sky.hemiIntensity;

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

    this.starsMat.opacity = sky.starOpacity;
    const glow = sky.streetLightsOn ? 1.55 : 0.08;
    for (const m of this.streetLampMaterials) m.emissiveIntensity = glow;
    const winGlow = sky.streetLightsOn ? 0.68 : 0.08;
    for (const m of this.buildingWindowMaterials) m.emissiveIntensity = winGlow;

    this.rainLines.visible = (this.weather === 'rain' || this.weather === 'thunderstorm') && !this.underwater;
  }

  private snapCameraToGameplay() {
    if (this.currentVehicle) {
      const v = this.currentVehicle;
      const d = v.type === 'airliner' ? 22 : v.category === 'air' ? 14 : 9.5;
      this.camCurrentPos.set(v.x - Math.sin(v.yaw) * d, v.y + 4.8, v.z - Math.cos(v.yaw) * d);
      this.camCurrentLook.set(v.x, v.y + 1.8, v.z);
    } else {
      this.camCurrentPos.set(
        this.playerX - Math.sin(this.camYaw) * 6.8,
        this.playerY + 2.75,
        this.playerZ - Math.cos(this.camYaw) * 6.8
      );
      this.camCurrentLook.set(this.playerX, this.playerY + 2.35, this.playerZ - 5.0);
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
      if (simDt > 0) {
        if (this.currentVehicle) {
          this.stepPlayerDriving(simDt);
        } else {
          this.stepPlayerOnFoot(simDt);
        }
        this.stepTrafficAI(simDt);
        this.stepPoliceAndWanted(simDt);
        this.stepAllVehicleCollisions(simDt);
        this.stepVehicleWaterAndSpinners(simDt);
        this.stepNpcsAndCompanions(simDt);
        this.stepJobAndMissionCheckpoints(simDt);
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
    let moveX = this.mobileInput.joyX;
    let moveZ = this.mobileInput.joyY;

    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) moveZ += 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) moveZ -= 1;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) moveX -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) moveX += 1;

    const mag = Math.hypot(moveX, moveZ);
    const sprinting = this.mobileInput.sprint || this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight');

    const waterDepth = this.insidePropertyId ? 0 : getWaterDepthAt(this.playerX, this.playerZ, this.playerY);
    const wasInWater = this.inWater;
    this.inWater = waterDepth > 0.72;
    if (this.inWater && !wasInWater) {
      soundEngine.playSfx('splash', 1.1);
      this.spawnBurst(this.playerX, WATER_SURFACE_Y + 0.2, this.playerZ, 10);
      this.isSitting = false;
    }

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
      const speed = this.inWater ? (sprinting ? 5.6 : 3.8) : sprinting ? 9.6 : 5.5;

      let targetX = this.playerX + dirX * speed * dt;
      let targetZ = this.playerZ + dirZ * speed * dt;

      if (this.insidePropertyId) {
        this.playerX = THREE.MathUtils.clamp(targetX, INTERIOR_ORIGIN_X - 6.1, INTERIOR_ORIGIN_X + 6.1);
        this.playerZ = THREE.MathUtils.clamp(targetZ, INTERIOR_ORIGIN_Z - 6.1, INTERIOR_ORIGIN_Z + 6.1);
      } else {
        const res = resolveCollisionAABB(targetX, targetZ, 0.55, this.colliders);
        targetX = res.x;
        targetZ = res.z;

        // Solid collision against all grounded vehicles (player never walks through cars/bikes!)
        for (const v of this.vehicles) {
          if (Math.abs(v.y - this.playerY) > 2.5) continue;
          const sep = resolveCircleSeparation(targetX, targetZ, 0.55, v.x, v.z, v.mesh.radius * 0.92);
          targetX = sep.x;
          targetZ = sep.z;
        }
        // Solid collision against nearby NPCs
        for (const n of this.npcs) {
          if (!n.char.group.visible) continue;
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
      this.playerYaw += diff * Math.min(1, dt * 12);

      this.playerWalkPhase += speed * dt * (this.inWater ? 1.8 : 2.1);
      this.stepSoundCooldown -= dt;
      if (this.inWater && this.stepSoundCooldown <= 0) {
        soundEngine.playSfx('splash', 0.45);
        this.spawnBurst(this.playerX, WATER_SURFACE_Y + 0.08, this.playerZ, 3);
        this.stepSoundCooldown = 0.52;
      } else if (this.playerGrounded && !this.inWater && this.stepSoundCooldown <= 0) {
        soundEngine.playSfx('footstep');
        this.stepSoundCooldown = sprinting ? 0.28 : 0.42;
      }
    } else {
      this.playerWalkPhase = THREE.MathUtils.damp(this.playerWalkPhase, 0, 8, dt);
    }

    if (this.inWater) {
      // Swimming & Diving buoyancy
      const bedY = terrainBedHeightAt(this.playerX, this.playerZ);
      const surfaceSwimY = WATER_SURFACE_Y - 1.15;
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
      this.underwater = this.playerY + 1.45 < WATER_SURFACE_Y;
      if (this.underwater) {
        this.oxygen = Math.max(0, this.oxygen - 12 * dt);
        if (this.oxygen <= 1) {
          // Auto-surface safely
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

      if (this.playerGrounded) this.coyoteTimer = 0.1;
      else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

      if (this.jumpBufferTimer > 0) {
        this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
        if (this.coyoteTimer > 0) {
          this.playerVy = 7.6;
          this.playerGrounded = false;
          this.coyoteTimer = 0;
          this.jumpBufferTimer = 0;
          this.isSitting = false;
          this.squashX = 0.85;
          this.squashY = 1.18;
          soundEngine.playSfx('jump');
          this.spawnBurst(this.playerX, this.playerY + 0.2, this.playerZ, 4);
        }
      }

      const groundY = this.insidePropertyId ? 0 : groundHeightAt(this.playerX, this.playerZ);
      if (!this.playerGrounded || this.playerY > groundY + 0.02) {
        this.playerVy -= 21 * dt;
        this.playerY += this.playerVy * dt;
        if (this.playerY <= groundY) {
          this.playerY = groundY;
          this.playerVy = 0;
          if (!this.playerGrounded) {
            this.playerGrounded = true;
            this.squashX = 1.22;
            this.squashY = 0.78;
            soundEngine.playSfx('land');
            this.spawnBurst(this.playerX, groundY + 0.1, this.playerZ, 5);
          }
        }
      } else {
        this.playerY = groundY;
      }
    }

    this.squashX = THREE.MathUtils.damp(this.squashX, 1, 12, dt);
    this.squashY = THREE.MathUtils.damp(this.squashY, 1, 12, dt);

    // Apply transforms & walk/sit/swim animation
    this.playerChar.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerChar.group.rotation.y = this.playerYaw;
    this.playerChar.bodyRoot.scale.set(this.squashX, this.squashY, this.squashX);
    this.playerChar.bodyRoot.position.y = this.isSitting ? -0.34 : this.inWater ? 0.85 : 0;
    this.playerChar.bodyRoot.rotation.x = THREE.MathUtils.damp(
      this.playerChar.bodyRoot.rotation.x,
      this.inWater ? Math.PI * 0.44 : 0,
      8,
      dt
    );

    if (this.inWater) {
      const stroke = Math.sin(this.elapsedSec * 5.2 + this.playerWalkPhase);
      this.playerChar.leftArm.rotation.x = -Math.PI * 0.75 + stroke * 0.65;
      this.playerChar.rightArm.rotation.x = -Math.PI * 0.75 - stroke * 0.65;
      this.playerChar.leftLeg.rotation.x = stroke * 0.45;
      this.playerChar.rightLeg.rotation.x = -stroke * 0.45;
    } else {
      const swing = mag > 0.08 && this.playerGrounded ? Math.sin(this.playerWalkPhase) * (sprinting ? 0.78 : 0.48) : 0;
      this.playerChar.leftLeg.rotation.x = this.isSitting ? -1.35 : swing;
      this.playerChar.rightLeg.rotation.x = this.isSitting ? -1.35 : -swing;
      this.playerChar.leftArm.rotation.x = this.isSitting ? -0.5 : -swing * 0.85;
      this.playerChar.rightArm.rotation.x = this.isSitting ? -0.5 : swing * 0.85;
    }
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

    if (v.category === 'air') {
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
      const col = resolveCollisionAABB(next.x, next.z, v.mesh.radius, this.colliders, WORLD_RADIUS - 12, next.y);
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

      const col = resolveCollisionAABB(next.x, next.z, v.mesh.radius, this.colliders, WORLD_RADIUS - 10, v.y);
      v.x = col.x;
      v.z = col.z;
      v.yaw = next.yaw;
      v.steerAngle = next.steerAngle;

      if (col.collided && Math.abs(next.speed) > 8) {
        const dmg = Math.min(24, Math.abs(next.speed) * 0.65);
        v.health = Math.max(10, v.health - dmg);
        v.speed = -next.speed * 0.28;
        this.hitstopTimer = 0.04;
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.55);
        soundEngine.playSfx('crash', 1.1);
        this.spawnBurst(v.x, v.y + 0.9, v.z, 14);
      } else if (col.collided) {
        v.speed = next.speed * 0.35;
      } else {
        v.speed = next.speed;
      }

      v.vx = Math.sin(v.yaw) * v.speed;
      v.vz = Math.cos(v.yaw) * v.speed;

      // Realistic spring suspension pitch (acceleration squat / brake dive) & cornering roll!
      const accelDelta = (v.speed - prevSpeed) / Math.max(0.01, dt);
      const targetPitch = THREE.MathUtils.clamp(-accelDelta * 0.0045, -0.09, 0.09);
      const targetRoll = THREE.MathUtils.clamp(steer * (v.speed / v.maxSpeed) * 0.12, -0.14, 0.14);
      v.pitch = THREE.MathUtils.damp(v.pitch, targetPitch, 9, dt);
      v.roll = THREE.MathUtils.damp(v.roll, targetRoll, 9, dt);

      if (v.mesh.thrusterFlame) {
        v.mesh.thrusterFlame.visible = boost || v.speed > v.maxSpeed * 0.85;
        if (boost) {
          v.mesh.thrusterFlame.scale.set(1.1 + Math.random() * 0.25, 1.2 + Math.random() * 0.5, 1.1);
          this.spawnBurst(v.x - Math.sin(v.yaw) * 3.0, v.y + 0.7, v.z - Math.cos(v.yaw) * 3.0, 2);
          if (Math.random() < 0.15) soundEngine.playSfx('rocket');
        }
      }

      const gy = groundHeightAt(v.x, v.z);
      if (getWaterDepthAt(v.x, v.z, v.y) <= 0.35) {
        v.y = gy;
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

        const targetSpd = blocked ? 0 : 9.2;
        v.speed = THREE.MathUtils.damp(v.speed, targetSpd, blocked ? 8 : 2.5, dt);
        const nx = v.x + Math.sin(v.yaw) * v.speed * dt;
        const nz = v.z + Math.cos(v.yaw) * v.speed * dt;
        const col = resolveCollisionAABB(nx, nz, v.mesh.radius, this.colliders);
        v.x = col.x;
        v.z = col.z;
        v.y = groundHeightAt(v.x, v.z);
        v.vx = Math.sin(v.yaw) * v.speed;
        v.vz = Math.cos(v.yaw) * v.speed;
      }

      v.mesh.group.position.set(v.x, v.y, v.z);
      v.mesh.group.rotation.y = v.yaw;
      for (const w of v.mesh.wheels) w.rotation.x += v.speed * dt * 2.0;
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
          this.callbacks.onToast('Warning: Deep river water! Engine flooding — get to shore!');
        }
        if (v.sunk && v === this.currentVehicle) {
          this.lastSunkVehicleId = v.id;
          this.exitCurrentVehicle();
          this.callbacks.onToast(`${v.name} sank in Narmada River! Swim to shore or tap Recover.`);
        }
      }
    }
  }

  private stepPoliceAndWanted(dt: number) {
    let anyPoliceInSight = false;
    let closestPoliceDist = 999;

    for (const pv of this.vehicles) {
      if (!pv.isPolice || pv === this.currentVehicle) continue;

      const distToPlayer = Math.hypot(pv.x - this.playerX, pv.z - this.playerZ);

      // Police Helicopter AI (joins pursuit at Wanted >= 2★, hovers & tracks with searchlight!)
      if (pv.type === 'police_heli') {
        const active = this.wantedLevel >= 2 && !this.insidePropertyId;
        pv.mesh.group.visible = active;
        if (!active) continue;

        const targetX = this.policeState === 'searching' ? this.policeLastSeenX : this.playerX;
        const targetZ = this.policeState === 'searching' ? this.policeLastSeenZ : this.playerZ;
        const orbitX = targetX + Math.cos(this.elapsedSec * 0.85) * 18;
        const orbitZ = targetZ + Math.sin(this.elapsedSec * 0.85) * 18;
        const dx = orbitX - pv.x;
        const dz = orbitZ - pv.z;
        const d = Math.hypot(dx, dz);
        if (d > 1) {
          const spd = Math.min(28, d * 1.4);
          pv.x += (dx / d) * spd * dt;
          pv.z += (dz / d) * spd * dt;
          pv.yaw = Math.atan2(this.playerX - pv.x, this.playerZ - pv.z);
        }
        pv.y = Math.max(24, this.playerY + 20);
        pv.mesh.group.position.set(pv.x, pv.y, pv.z);
        pv.mesh.group.rotation.y = pv.yaw;
        if (distToPlayer < 65) anyPoliceInSight = true;

        if (pv.mesh.sirenRed && pv.mesh.sirenBlue) {
          const blink = Math.floor(this.elapsedSec * 8) % 2 === 0;
          (pv.mesh.sirenRed.material as THREE.MeshStandardMaterial).emissiveIntensity = blink ? 2.5 : 0.2;
          (pv.mesh.sirenBlue.material as THREE.MeshStandardMaterial).emissiveIntensity = !blink ? 2.5 : 0.2;
        }
        continue;
      }

      closestPoliceDist = Math.min(closestPoliceDist, distToPlayer);

      if (this.wantedLevel > 0 && !this.insidePropertyId) {
        if (distToPlayer < 58) {
          anyPoliceInSight = true;
          this.policeLastSeenX = this.playerX;
          this.policeLastSeenZ = this.playerZ;
        }
        // Chase player directly if in sight, or search surrounding area around last known coordinates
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
        pv.yaw += diff * Math.min(1, dt * 3.5);

        const baseChase = pv.type === 'police_moto' ? 17 : 14;
        const chaseSpeed = distToPlayer > 7 ? baseChase + this.wantedLevel * 2.8 : 0;
        const nx = pv.x + Math.sin(pv.yaw) * chaseSpeed * dt;
        const nz = pv.z + Math.cos(pv.yaw) * chaseSpeed * dt;
        // Avoid driving police cars straight into deep river off bridges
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
        const dirAngle = Math.atan2(tx - pv.x, tz - pv.z);
        pv.yaw = dirAngle;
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
          const fine = this.wantedLevel * 450;
          this.clearWantedLevel();
          if (this.currentVehicle) this.exitCurrentVehicle();
          this.teleportPlayer(-18, -50);
          if (this.activeMission) {
            this.callbacks.onMissionFailed('Detained by Kotwali Police Patrol.');
          }
          this.callbacks.onArrested(fine);
        }
      } else {
        this.arrestTimer = Math.max(0, this.arrestTimer - dt);
      }
    }
  }

  private stepNpcsAndCompanions(dt: number) {
    const nightRest = this.hour < 5.0 || this.hour > 23.0;
    const maxTier = this.pedestrianDensity === 'low' ? 0 : this.pedestrianDensity === 'medium' ? 1 : 2;
    const renderRadiusSq = (this.graphics === 'low' ? 85 : this.graphics === 'medium' ? 135 : 210) ** 2;

    // Collect ground vehicle obstacles for NPC avoidance
    const vehObstacles: { x: number; z: number; radius: number }[] = [];
    for (const v of this.vehicles) {
      if (v.y < 3) vehObstacles.push({ x: v.x, z: v.z, radius: v.mesh.radius });
    }

    for (const npc of this.npcs) {
      const distSq = (npc.x - this.playerX) ** 2 + (npc.z - this.playerZ) ** 2;
      const shouldShow =
        !this.insidePropertyId &&
        npc.densityTier <= maxTier &&
        (npc.following || distSq < renderRadiusSq);
      npc.char.group.visible = shouldShow && !(npc.following && !npc.waiting && this.currentVehicle);

      if (!shouldShow) continue;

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
          npc.x = safe.x;
          npc.z = safe.z;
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

      if (npc.waiting || nightRest) {
        npc.char.leftLeg.rotation.x = 0;
        npc.char.rightLeg.rotation.x = 0;
        continue;
      }

      // React to police chases by jogging away from the player/sirens!
      let targetX: number;
      let targetZ: number;
      let moveSpd = npc.speed;
      if (this.wantedLevel > 0 && distSq < 480) {
        const awayX = npc.x - this.playerX;
        const awayZ = npc.z - this.playerZ;
        const len = Math.max(0.1, Math.hypot(awayX, awayZ));
        targetX = npc.x + (awayX / len) * 14;
        targetZ = npc.z + (awayZ / len) * 14;
        moveSpd = npc.speed * 1.85;
      } else {
        const [wx, wz] = npc.route[npc.waypointIdx];
        targetX = wx;
        targetZ = wz;
        if (Math.hypot(targetX - npc.x, targetZ - npc.z) < 1.5) {
          npc.waypointIdx = (npc.waypointIdx + 1) % npc.route.length;
        }
      }

      const vel = computeAvoidanceVelocity(npc.x, npc.z, targetX, targetZ, moveSpd, vehObstacles);
      let nx = npc.x + vel.vx * dt;
      let nz = npc.z + vel.vz * dt;
      const safe = resolveCollisionAABB(nx, nz, 0.48, this.colliders);
      nx = safe.x;
      nz = safe.z;

      // Never pass through vehicles!
      for (const vo of vehObstacles) {
        const sep = resolveCircleSeparation(nx, nz, 0.45, vo.x, vo.z, vo.radius * 0.95);
        nx = sep.x;
        nz = sep.z;
      }

      // Stay out of deep water off bridges
      if (getWaterDepthAt(nx, nz) < 0.4) {
        npc.x = nx;
        npc.z = nz;
      }
      npc.yaw = Math.atan2(vel.vx, vel.vz);
      npc.walkPhase += moveSpd * dt * 2.2;
      npc.char.group.position.set(npc.x, Math.max(0, groundHeightAt(npc.x, npc.z)), npc.z);
      npc.char.group.rotation.y = npc.yaw;
      const sw = Math.sin(npc.walkPhase) * (moveSpd > 3 ? 0.72 : 0.48);
      npc.char.leftLeg.rotation.x = sw;
      npc.char.rightLeg.rotation.x = -sw;
      npc.char.leftArm.rotation.x = -sw * 0.7;
      npc.char.rightArm.rotation.x = sw * 0.7;
    }

    // Named Companions (follow, wait, or ride inside player vehicles)
    for (const comp of this.companions) {
      if (!comp.following || comp.waiting || this.insidePropertyId) {
        comp.char.group.visible = !this.insidePropertyId;
        comp.char.leftLeg.rotation.x = 0;
        comp.char.rightLeg.rotation.x = 0;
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
        } else {
          comp.char.leftLeg.rotation.x = 0;
          comp.char.rightLeg.rotation.x = 0;
        }
        comp.char.group.position.set(comp.x, Math.max(0, groundHeightAt(comp.x, comp.z)), comp.z);
        comp.char.group.rotation.y = comp.yaw;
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

    if (this.foliageCanopyInstanced && this.graphics !== 'low') {
      const windAmp = this.weather === 'thunderstorm' ? 0.15 : 0.045;
      const sway = Math.sin(this.elapsedSec * 2.2) * windAmp;
      for (let i = 0; i < this.foliageBaseMatrices.length; i++) {
        _dummy.matrix.copy(this.foliageBaseMatrices[i]);
        _dummy.matrix.decompose(_dummy.position, _dummy.quaternion, _dummy.scale);
        _dummy.position.x += sway * ((i % 3) + 1) * 0.4;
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
    // Distance-based LOD / visibility culling for expanded city blocks & vehicles on mobile budgets
    const maxDist = this.graphics === 'low' ? 125 : this.graphics === 'medium' ? 195 : 320;
    const maxDistSq = maxDist * maxDist;
    for (const item of this.worldStreamGroups) {
      const dx = item.x - this.playerX;
      const dz = item.z - this.playerZ;
      item.group.visible = !this.insidePropertyId && dx * dx + dz * dz < maxDistSq;
    }
  }

  private stepGameplayCamera(dt: number) {
    const dampAlpha = 1 - Math.exp(-8.5 * dt);
    this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.8);
    const shake = this.cameraTrauma * this.cameraTrauma * 0.45;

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
      const dist = this.currentVehicle
        ? this.currentVehicle.type === 'airliner'
          ? 24
          : this.currentVehicle.category === 'air'
            ? 15
            : this.currentVehicle.type === 'bus' ||
                this.currentVehicle.type === 'truck' ||
                this.currentVehicle.type === 'dump_truck'
              ? 13.5
              : 9.2
        : 6.8;
      const height = this.currentVehicle
        ? this.currentVehicle.category === 'air'
          ? 5.8
          : 3.8
        : 2.55;

      const targetX = this.playerX - Math.sin(this.camYaw) * Math.cos(this.camPitch) * dist;
      const targetY = this.playerY + height + Math.sin(this.camPitch) * dist * 0.65;
      const targetZ = this.playerZ - Math.cos(this.camYaw) * Math.cos(this.camPitch) * dist;

      let cx = targetX;
      let cz = targetZ;
      if (this.insidePropertyId) {
        cx = THREE.MathUtils.clamp(cx, INTERIOR_ORIGIN_X - 6.2, INTERIOR_ORIGIN_X + 6.2);
        cz = THREE.MathUtils.clamp(cz, INTERIOR_ORIGIN_Z - 6.2, INTERIOR_ORIGIN_Z + 6.2);
      }

      const minCamY = this.underwater ? terrainBedHeightAt(cx, cz) + 0.6 : 1.05;
      _v1.set(cx, Math.max(minCamY, targetY), cz);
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
    const nearVeh = !this.currentVehicle && !this.insidePropertyId ? this.findNearestVehicle(6.5) : null;
    const nearInt = this.computeNearbyInteraction();

    const blips: MinimapBlip[] = [];
    for (const lm of LANDMARKS) {
      blips.push({ x: lm.x, z: lm.z, kind: 'landmark', label: lm.name });
    }
    for (const v of this.vehicles) {
      if (v.type === 'police_heli') {
        if (this.wantedLevel >= 2) blips.push({ x: v.x, z: v.z, kind: 'police_heli' });
      } else {
        blips.push({
          x: v.x,
          z: v.z,
          kind: v.isPolice ? 'police' : v.category === 'air' ? 'aircraft' : 'vehicle',
        });
      }
    }
    for (const c of this.companions) {
      blips.push({ x: c.x, z: c.z, kind: 'companion', label: c.name });
    }
    if (this.waypoint) {
      blips.push({ x: this.waypoint.x, z: this.waypoint.z, kind: 'waypoint', label: this.waypoint.label });
    }

    const speedKmh = this.currentVehicle ? Math.round(Math.abs(this.currentVehicle.speed) * 3.6) : 0;
    const policeAlertText =
      this.wantedLevel > 0
        ? this.arrestTimer > 0.4
          ? 'HOLD STILL — POLICE ARRESTING!'
          : this.policeState === 'searching'
            ? `WANTED ${'★'.repeat(this.wantedLevel)} — POLICE SEARCHING AREA`
            : `WANTED ${'★'.repeat(this.wantedLevel)} — EVADE PURSUIT`
        : null;

    const activePedCount = this.npcs.filter((n) => n.char.group.visible).length;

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
      district: this.insidePropertyId ? 'Home Interior' : getDistrictAt(this.playerX, this.playerZ),
      wantedLevel: this.wantedLevel,
      policeState: this.policeState,
      policeAlertText,
      isSitting: this.isSitting,
      insidePropertyId: this.insidePropertyId,
      nearbyVehicle: nearVeh
        ? {
            kind: 'vehicle',
            id: nearVeh.id,
            label: `${nearVeh.category === 'air' ? 'Fly' : 'Drive'} ${nearVeh.name}`,
          }
        : null,
      nearbyInteract: nearInt,
      waypoint: this.waypoint,
      blips,
      activePedCount,
      sunkVehicleId: this.lastSunkVehicleId,
    });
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

    this.textures.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}

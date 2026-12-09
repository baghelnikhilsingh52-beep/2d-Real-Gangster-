import * as THREE from 'three';
import { ColliderAABB, InteriorBuildingType, IslandDef, TreeCollider } from './types';
import {
  ISLAND_DEFS,
  MAINLAND_COAST_END,
  MAINLAND_COAST_START,
  OCEAN_FLOOR_Y,
  OCEAN_WORLD_LIMIT,
  PORT_DEFS,
  WATER_SURFACE_Y,
  WORLD_CHUNK_SIZE,
} from './worldData';
import { getChunkKey, getOceanWaveHeight, groundHeightAt, terrainBedHeightAt } from './worldLogic';

export interface IslandEnterableBuilding {
  id: string;
  name: string;
  islandId: string;
  x: number;
  z: number;
  doorX: number;
  doorZ: number;
  interiorType: InteriorBuildingType;
}

export interface StreamedIslandChunk {
  def: IslandDef;
  lodGroup: THREE.Group;
  detailGroup: THREE.Group;
  colliders: ColliderAABB[];
  trees: TreeCollider[];
  buildings: IslandEnterableBuilding[];
  isDetailActive: boolean;
}

interface MarineActor {
  mesh: THREE.Group;
  centerX: number;
  centerZ: number;
  radius: number;
  depthY: number;
  speed: number;
  phase: number;
}

export class OceanArchipelagoSystem {
  public readonly group = new THREE.Group();
  public readonly oceanMesh: THREE.Mesh;
  public readonly oceanMat: THREE.MeshPhysicalMaterial;
  public readonly localWaveMesh: THREE.Mesh;
  public readonly islandChunks: StreamedIslandChunk[] = [];
  public readonly dockColliders: ColliderAABB[] = [];
  public readonly mainlandHarbourGroup = new THREE.Group();

  private marineLife: MarineActor[] = [];
  private waveBasePos: Float32Array;
  private lastWaveAnimSec = 0;
  private readonly dayColor = new THREE.Color(0x1680a6);
  private readonly duskColor = new THREE.Color(0x3a5278);
  private readonly nightColor = new THREE.Color(0x0b2239);

  constructor(waterMap: THREE.Texture) {
    // 1) Continuous Deep Surrounding Ocean Ring with a clean central mainland cutout so ocean NEVER clips into mainland terrain or mountains!
    this.oceanMat = new THREE.MeshPhysicalMaterial({
      color: 0x16789c,
      map: waterMap,
      roughness: 0.16,
      metalness: 0.24,
      clearcoat: 0.82,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    });

    const farOceanGeo = new THREE.RingGeometry(
      MAINLAND_COAST_START - 24,
      OCEAN_WORLD_LIMIT * 2.55,
      96,
      6
    );
    farOceanGeo.rotateX(-Math.PI / 2);
    this.oceanMesh = new THREE.Mesh(farOceanGeo, this.oceanMat);
    this.oceanMesh.position.set(0, WATER_SURFACE_Y - 0.04, 0);
    this.group.add(this.oceanMesh);

    // 2) Dynamic Animated Local Wave Patch (only visible near coastline/ocean, and masked below dry land/island terrain!)
    const localGeo = new THREE.PlaneGeometry(340, 340, 26, 26);
    localGeo.rotateX(-Math.PI / 2);
    this.waveBasePos = new Float32Array(localGeo.attributes.position.array.length);
    this.waveBasePos.set(localGeo.attributes.position.array);
    const localWaveMat = new THREE.MeshPhysicalMaterial({
      color: 0x2293b8,
      map: waterMap,
      roughness: 0.12,
      metalness: 0.26,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.72,
    });
    this.localWaveMesh = new THREE.Mesh(localGeo, localWaveMat);
    this.localWaveMesh.position.set(0, WATER_SURFACE_Y, 0);
    this.localWaveMesh.visible = false;
    this.group.add(this.localWaveMesh);

    // 3) Deep Underwater Seabed + Mainland Golden Sand Beach Ring + Boundary Buoys
    this.buildSeabedAndCoastline();
    this.buildMainlandHarbours();
    this.buildUnderwaterMarineLife();

    // 4) Build all 9 Fully Developed Visitable Islands across the 5 Ocean Regions (with LOD streaming!)
    for (const def of ISLAND_DEFS) {
      const chunk = this.buildIslandChunk(def);
      this.islandChunks.push(chunk);
      this.group.add(chunk.lodGroup, chunk.detailGroup);
    }
  }

  private buildSeabedAndCoastline(): void {
    // Deep ocean seabed plane so underwater diving always has textured sand & coral below
    const seabed = new THREE.Mesh(
      new THREE.PlaneGeometry(OCEAN_WORLD_LIMIT * 2.4, OCEAN_WORLD_LIMIT * 2.4),
      new THREE.MeshStandardMaterial({ color: '#1b4959', roughness: 0.96 })
    );
    seabed.rotation.x = -Math.PI / 2;
    seabed.position.y = OCEAN_FLOOR_Y - 0.5;
    this.group.add(seabed);

    // Golden Sandy Coastline & Shallow Turquoise Shelf ringing the entire Mainland Island State
    const beachRingGeo = new THREE.RingGeometry(MAINLAND_COAST_START - 6, MAINLAND_COAST_END + 14, 64, 4);
    beachRingGeo.rotateX(-Math.PI / 2);
    const bPos = beachRingGeo.attributes.position;
    for (let i = 0; i < bPos.count; i++) {
      const bx = bPos.getX(i);
      const bz = bPos.getZ(i);
      bPos.setY(i, terrainBedHeightAt(bx, bz) + 0.08);
    }
    beachRingGeo.computeVertexNormals();
    const beachMat = new THREE.MeshStandardMaterial({ color: '#e6c994', roughness: 0.9 });
    const beachMesh = new THREE.Mesh(beachRingGeo, beachMat);
    beachMesh.receiveShadow = true;
    this.group.add(beachMesh);

    // Playable Ocean Boundary Marker Buoys around OCEAN_WORLD_LIMIT so the boundary feels authentic
    const buoyMat = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.4 });
    const beaconMat = new THREE.MeshBasicMaterial({ color: '#fde047' });
    const buoyCount = 32;
    const bGeo = new THREE.CylinderGeometry(1.1, 1.4, 3.2, 8);
    const buoys = new THREE.InstancedMesh(bGeo, buoyMat, buoyCount);
    const lights = new THREE.InstancedMesh(new THREE.SphereGeometry(0.65, 6, 6), beaconMat, buoyCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < buoyCount; i++) {
      const a = (i / buoyCount) * Math.PI * 2;
      const r = OCEAN_WORLD_LIMIT - 20;
      const bx = Math.cos(a) * r;
      const bz = Math.sin(a) * r;
      dummy.position.set(bx, WATER_SURFACE_Y + 0.9, bz);
      dummy.updateMatrix();
      buoys.setMatrixAt(i, dummy.matrix);
      dummy.position.set(bx, WATER_SURFACE_Y + 3.0, bz);
      dummy.updateMatrix();
      lights.setMatrixAt(i, dummy.matrix);
    }
    buoys.instanceMatrix.needsUpdate = true;
    lights.instanceMatrix.needsUpdate = true;
    buoys.computeBoundingSphere();
    lights.computeBoundingSphere();
    this.group.add(buoys, lights);
  }

  private buildPierStructure(
    parent: THREE.Group,
    x: number,
    z: number,
    yaw: number,
    colliderList: ColliderAABB[],
    idPrefix: string
  ): void {
    const pierGroup = new THREE.Group();
    pierGroup.position.set(x, 0, z);
    pierGroup.rotation.y = yaw;

    const woodMat = new THREE.MeshStandardMaterial({ color: '#7c4d2b', roughness: 0.84 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.85 });
    const lightMat = new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#facc15',
      emissiveIntensity: 1.4,
    });

    // Main timber pier deck extending into navigable harbour water
    const deck = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.55, 24), woodMat);
    deck.position.set(0, 0.55, 0);
    deck.receiveShadow = true;
    pierGroup.add(deck);

    // Support pilings down into water
    for (const pz of [-9, -3, 3, 9]) {
      for (const px of [-4.1, 4.1]) {
        const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 6.2, 8), concreteMat);
        pile.position.set(px, -2.3, pz);
        pierGroup.add(pile);
      }
    }

    // Harbour Beacon Lighthouse Tower on landward end of pier
    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.5, 11, 10),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.5 })
    );
    tower.position.set(-4.6, 5.5, -9.5);
    const stripe = new THREE.Mesh(
      new THREE.CylinderGeometry(1.25, 1.38, 2.4, 10),
      new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.45 })
    );
    stripe.position.set(-4.6, 6.4, -9.5);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.85, 10, 10), lightMat);
    lamp.position.set(-4.6, 11.4, -9.5);
    pierGroup.add(tower, stripe, lamp);

    // Mooring bollards
    for (const pz of [-6, 0, 6]) {
      const bL = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.75, 8), concreteMat);
      bL.position.set(-4.2, 1.15, pz);
      const bR = bL.clone();
      bR.position.x = 4.2;
      pierGroup.add(bL, bR);
    }

    parent.add(pierGroup);
    colliderList.push({
      id: `${idPrefix}_lighthouse`,
      minX: x - 2.2,
      maxX: x + 2.2,
      minZ: z - 2.2,
      maxZ: z + 2.2,
      height: 12,
    });
  }

  private buildMainlandHarbours(): void {
    const mainlandPorts = PORT_DEFS.filter((p) => p.regionId === 'mainland');
    for (const p of mainlandPorts) {
      this.buildPierStructure(this.mainlandHarbourGroup, p.x, p.z, p.dockYaw, this.dockColliders, p.id);
    }
    this.group.add(this.mainlandHarbourGroup);
  }

  private buildUnderwaterMarineLife(): void {
    // Colorful underwater coral reef clusters near beaches + animated swimming fish & manta rays
    const coralColors = ['#ec4899', '#f97316', '#eab308', '#8b5cf6', '#14b8a6'];
    const reefGroup = new THREE.Group();
    for (let i = 0; i < 36; i++) {
      const ang = (i / 36) * Math.PI * 2;
      const dist = MAINLAND_COAST_END + 18 + (i % 4) * 24;
      const rx = Math.cos(ang) * dist;
      const rz = Math.sin(ang) * dist;
      const ry = terrainBedHeightAt(rx, rz);
      const coral = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1.4 + (i % 3) * 0.6, 0),
        new THREE.MeshStandardMaterial({ color: coralColors[i % coralColors.length], roughness: 0.75 })
      );
      coral.position.set(rx, ry + 0.8, rz);
      reefGroup.add(coral);
    }
    this.group.add(reefGroup);

    // Swimming Fish Schools & Manta Rays across the coastal shallows and ocean
    const fishMat = new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.3, metalness: 0.4 });
    const mantaMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5 });

    for (let i = 0; i < 16; i++) {
      const isManta = i % 4 === 0;
      const g = new THREE.Group();
      if (isManta) {
        const wings = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 1.5), mantaMat);
        const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.1, 1.8, 6), mantaMat);
        tail.rotation.x = Math.PI / 2;
        tail.position.z = -1.4;
        g.add(wings, tail);
      } else {
        // Mini school of 3 reef fish
        for (let f = 0; f < 3; f++) {
          const fish = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.72, 6), fishMat);
          fish.rotation.x = Math.PI / 2;
          fish.position.set((f - 1) * 0.65, (f % 2) * 0.25, -f * 0.35);
          g.add(fish);
        }
      }

      const ang = (i / 16) * Math.PI * 2;
      const baseR = MAINLAND_COAST_END + 42 + (i % 3) * 140;
      const cx = Math.cos(ang) * baseR;
      const cz = Math.sin(ang) * baseR;
      this.group.add(g);
      this.marineLife.push({
        mesh: g,
        centerX: cx,
        centerZ: cz,
        radius: 14 + (i % 4) * 7,
        depthY: WATER_SURFACE_Y - 2.2 - (i % 3) * 1.4,
        speed: isManta ? 0.35 : 0.65,
        phase: i * 0.9,
      });
    }
  }

  private buildIslandChunk(def: IslandDef): StreamedIslandChunk {
    const lodGroup = new THREE.Group();
    const detailGroup = new THREE.Group();
    const colliders: ColliderAABB[] = [];
    const trees: TreeCollider[] = [];
    const buildings: IslandEnterableBuilding[] = [];

    // ---- 1) SCULPTED 3D ISLAND TERRAIN (Always visible in lodGroup so islands appear cleanly on the horizon!) ----
    const span = (def.radius + 32) * 2;
    const segs = def.hasMountainPeak ? 34 : 24;
    const terrainGeo = new THREE.PlaneGeometry(span, span, segs, segs);
    terrainGeo.rotateX(-Math.PI / 2);

    const pos = terrainGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cSand = new THREE.Color('#e6c994');
    const cGrass = new THREE.Color(
      def.theme === 'shipyard' ? '#64748b' : def.theme === 'metropolis' ? '#5e8450' : '#4f8c44'
    );
    const cRock = new THREE.Color('#78716c');
    const cPeak = new THREE.Color('#cbd5e1');
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const lz = pos.getZ(i);
      const wx = def.x + lx;
      const wz = def.z + lz;
      const h = terrainBedHeightAt(wx, wz);
      pos.setY(i, h);

      if (h < 1.35) tmp.copy(cSand);
      else if (h < 12) tmp.copy(cGrass);
      else if (h < 34) tmp.copy(cRock);
      else tmp.copy(cPeak);

      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMesh = new THREE.Mesh(
      terrainGeo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 })
    );
    terrainMesh.position.set(def.x, 0, def.z);
    terrainMesh.receiveShadow = true;
    lodGroup.add(terrainMesh);

    // Lightweight skyline silhouette marker visible from long ocean range
    const silHeight = def.theme === 'metropolis' ? 42 : def.theme === 'resort' ? 24 : 16;
    const sil = new THREE.Mesh(
      new THREE.BoxGeometry(16, silHeight, 16),
      new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.55 })
    );
    sil.position.set(def.x, def.maxElevation + silHeight * 0.5, def.z);
    lodGroup.add(sil);

    // ---- 2) FULL STREAMED ISLAND CITY INFRASTRUCTURE (detailGroup — loaded dynamically within 540m!) ----
    const yBase = def.maxElevation;
    const roadMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.88 });
    const stripeMat = new THREE.MeshBasicMaterial({ color: '#facc15' });

    // Interconnected Cross-Island Road Grid & Coastal Ring
    const roadSpan = def.radius * 1.32;
    const roadNS = new THREE.Mesh(new THREE.BoxGeometry(10, 0.14, roadSpan), roadMat);
    roadNS.position.set(def.x, yBase + 0.06, def.z);
    const roadEW = new THREE.Mesh(new THREE.BoxGeometry(roadSpan, 0.14, 10), roadMat);
    roadEW.position.set(def.x, yBase + 0.06, def.z);
    detailGroup.add(roadNS, roadEW);

    // Road centerlines
    const sNS = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, roadSpan - 4), stripeMat);
    sNS.position.set(def.x, yBase + 0.08, def.z);
    const sEW = new THREE.Mesh(new THREE.BoxGeometry(roadSpan - 4, 0.16, 0.32), stripeMat);
    sEW.position.set(def.x, yBase + 0.08, def.z);
    detailGroup.add(sNS, sEW);

    // Island Harbour Pier & Lighthouse
    const portX = def.x + def.portOffsetX;
    const portZ = def.z + def.portOffsetZ;
    const dockYaw = Math.atan2(-def.portOffsetX, -def.portOffsetZ);
    this.buildPierStructure(detailGroup, portX, portZ, dockYaw, colliders, `isl_${def.id}_pier`);

    // Helper to place enterable multi-floor 3D island buildings with solid AABB colliders!
    const addBuilding = (
      localX: number,
      localZ: number,
      w: number,
      d: number,
      h: number,
      wallHex: string,
      accentHex: string,
      label: string,
      interiorType: InteriorBuildingType,
      idx: number
    ) => {
      const wx = def.x + localX;
      const wz = def.z + localZ;
      const by = groundHeightAt(wx, wz);
      if (by < 1.2 || by > yBase + 4.5) return; // keep off ocean water & steep peaks

      const bGroup = new THREE.Group();
      bGroup.position.set(wx, by, wz);

      const wallMat = new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.72, metalness: 0.1 });
      const accMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.4, metalness: 0.32 });
      const glassMat = new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#fde68a',
        emissiveIntensity: 0.18,
        roughness: 0.18,
        metalness: 0.55,
      });

      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
      body.position.y = h * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;
      bGroup.add(body);

      const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.65, d + 0.6), accMat);
      roofTrim.position.y = h + 0.32;
      bGroup.add(roofTrim);

      if (def.architectureStyle === 'wooden') {
        const gable = new THREE.Mesh(
          new THREE.ConeGeometry(Math.max(w, d) * 0.72, 3.2, 4),
          new THREE.MeshStandardMaterial({ color: '#6b2c1a', roughness: 0.85 })
        );
        gable.position.y = h + 2.2;
        gable.rotation.y = Math.PI * 0.25;
        bGroup.add(gable);
      }

      // Architectural window rows
      const floors = Math.max(1, Math.min(8, Math.floor(h / 4.2)));
      for (let f = 0; f < floors; f++) {
        const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 1.35, d * 0.72), glassMat);
        band.position.y = 2.6 + f * 4.0;
        bGroup.add(band);
      }

      // Illuminated entrance doorway on front (+Z) face
      const door = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 3.0, 0.25),
        new THREE.MeshStandardMaterial({ color: '#0f172a', emissive: '#f59e0b', emissiveIntensity: 0.35 })
      );
      door.position.set(0, 1.5, d * 0.5 + 0.08);
      bGroup.add(door);

      detailGroup.add(bGroup);

      colliders.push({
        id: `${def.id}_bldg_${idx}`,
        minX: wx - w * 0.5,
        maxX: wx + w * 0.5,
        minZ: wz - d * 0.5,
        maxZ: wz + d * 0.5,
        height: by + h,
      });

      buildings.push({
        id: `${def.id}_bldg_${idx}`,
        name: `${def.name} ${label}`,
        islandId: def.id,
        x: wx,
        z: wz,
        doorX: wx,
        doorZ: wz + d * 0.5 + 3.2,
        interiorType,
      });
    };

    // Essential Island Civic Infrastructure (Police Station, Hospital, Fire Station, Government, Hotels, Skyscrapers, Shops, Homes)
    let bi = 0;
    if (def.hasPoliceStation) {
      addBuilding(-26, -24, 15, 13, 10, '#e2e8f0', '#1d4ed8', 'Island Police HQ', 'police', bi++);
    }
    if (def.hasHospital) {
      addBuilding(26, -24, 16, 13, 12, '#f8fafc', '#dc2626', 'Island Medical Hospital', 'hospital', bi++);
    }
    if (def.hasFireStation) {
      addBuilding(-26, 26, 14, 12, 9, '#fef2f2', '#ef4444', 'Island Fire & Rescue', 'government', bi++);
    }
    if (def.hasGovernment) {
      addBuilding(0, -48, 24, 18, 20, '#f5ebd6', '#b45309', 'Grand Island Secretariat', 'government', bi++);
    }

    // Theme-specific city skyline, hotels, restaurants, residential blocks & shops
    if (def.theme === 'metropolis') {
      // Region 5 Mahasagar Grand Island: Skyscrapers, Commercial Towers, Apartments, Hotels, International Airport & Harbour Bridge!
      addBuilding(-26, 46, 15, 14, 38, '#e2e8f0', '#0284c7', 'Mahasagar Skyline Plaza', 'office', bi++);
      addBuilding(28, 44, 15, 14, 46, '#f1f5f9', '#7c3aed', 'Grand Meridian Tower', 'hotel', bi++);
      addBuilding(-56, -42, 18, 18, 48, '#cbd5e1', '#0284c7', 'Mahasagar Spire Tower', 'office', bi++);
      addBuilding(56, -44, 18, 18, 54, '#e2e8f0', '#7c3aed', 'Oceanic World Trade Center', 'office', bi++);
      addBuilding(-56, 26, 16, 16, 36, '#f1f5f9', '#0d9488', 'Bayview Luxury Hotel', 'hotel', bi++);
      addBuilding(56, 24, 16, 15, 28, '#fde68a', '#d97706', 'Grand Island Shopping Mall', 'mall', bi++);
      addBuilding(-96, -22, 15, 14, 22, '#f5d0a9', '#c2410c', 'Harbour Apartments', 'apartment', bi++);
      addBuilding(-96, 28, 14, 12, 14, '#fed7aa', '#ea580c', 'Seaside Restaurant & Shops', 'shop', bi++);
      addBuilding(36, 72, 15, 14, 26, '#e0f2fe', '#0284c7', 'Marina Residence', 'apartment', bi++);
      addBuilding(-42, 72, 14, 12, 16, '#fef3c7', '#b45309', 'Harbour Bistro', 'shop', bi++);

      // Mahasagar International Island Airport Runway (East side of Grand Island)
      const rw = new THREE.Mesh(
        new THREE.BoxGeometry(22, 0.16, 195),
        new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.88 })
      );
      rw.position.set(def.x + 128, yBase + 0.08, def.z - 10);
      detailGroup.add(rw);
      for (let rz = -92; rz <= 74; rz += 16) {
        const dash = new THREE.Mesh(
          new THREE.BoxGeometry(0.9, 0.18, 7.5),
          new THREE.MeshBasicMaterial({ color: '#f8fafc' })
        );
        dash.position.set(def.x + 128, yBase + 0.1, def.z + rz);
        detailGroup.add(dash);
      }
      addBuilding(92, -32, 22, 14, 13, '#e2e8f0', '#0284c7', 'International Airport Terminal', 'office', bi++);

      // Mahasagar Grand Harbour Bridge spanning southern canal at localZ = +120
      const bridgeDeck = new THREE.Mesh(
        new THREE.BoxGeometry(56, 0.9, 20),
        new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.8 })
      );
      bridgeDeck.position.set(def.x, 4.2, def.z + 120);
      detailGroup.add(bridgeDeck);
      for (const px of [-18, 18]) {
        const pylon = new THREE.Mesh(
          new THREE.BoxGeometry(1.6, 16, 1.6),
          new THREE.MeshStandardMaterial({ color: '#a78bfa', metalness: 0.4, roughness: 0.35 })
        );
        pylon.position.set(def.x + px, 9.2, def.z + 111);
        const pylon2 = pylon.clone();
        pylon2.position.z = def.z + 129;
        detailGroup.add(pylon, pylon2);
      }
    } else if (def.theme === 'resort') {
      addBuilding(26, 26, 18, 15, 22, '#fff7ed', '#0d9488', 'Surya Grand Beach Resort', 'hotel', bi++);
      addBuilding(-54, -22, 16, 14, 18, '#fef3c7', '#f59e0b', 'Palm Lagoon Hotel', 'hotel', bi++);
      addBuilding(54, -22, 14, 12, 10, '#ffedd5', '#ea580c', 'Sunset Seafront Restaurant', 'shop', bi++);
      addBuilding(-52, 28, 13, 12, 11, '#f0fdf4', '#14b8a6', 'Beachside Villa Suites', 'house', bi++);
      addBuilding(52, 28, 14, 12, 14, '#e0f2fe', '#0284c7', 'Tourist Galleria Mall', 'mall', bi++);
    } else if (def.theme === 'shipyard') {
      addBuilding(26, 26, 22, 16, 15, '#cbd5e1', '#ea580c', 'Loha Drydock Shipyard Hall', 'office', bi++);
      addBuilding(-56, -24, 18, 15, 13, '#94a3b8', '#f59e0b', 'Container Logistics Depot', 'shop', bi++);
      addBuilding(56, -24, 16, 14, 18, '#e2e8f0', '#0284c7', 'Maritime Port Authority', 'office', bi++);
      addBuilding(-54, 28, 14, 12, 10, '#e5e7eb', '#d97706', 'Dockworker Quarters', 'apartment', bi++);
      // Tall Orange Shipyard Gantry Cranes
      const craneMat = new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.45, metalness: 0.4 });
      for (const cz of [-28, 28]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(2.2, 22, 2.2), craneMat);
        leg.position.set(def.x - 86, yBase + 11, def.z + cz);
        const boom = new THREE.Mesh(new THREE.BoxGeometry(24, 1.8, 2.2), craneMat);
        boom.position.set(def.x - 94, yBase + 22, def.z + cz);
        detailGroup.add(leg, boom);
      }
    } else if (def.theme === 'mountain_forest') {
      // Southern harbour town sits cleanly below the northern climbable island mountain peak!
      addBuilding(26, 28, 15, 13, 11, '#f5e6d3', '#15803d', 'Harbour Lodge & Tavern', 'hotel', bi++);
      addBuilding(-52, 34, 14, 12, 10, '#fef3c7', '#b45309', 'Fishing Town Bazaar', 'shop', bi++);
      addBuilding(52, 34, 13, 12, 12, '#e2e8f0', '#0f766e', 'Coastal Timber Homes', 'house', bi++);
      // Summit Beacon atop Sahyadri Peak Island
      if (def.peakHeight) {
        const px = def.x - def.radius * 0.14;
        const pz = def.z - def.radius * 0.24;
        const py = groundHeightAt(px, pz);
        const beacon = new THREE.Mesh(
          new THREE.CylinderGeometry(0.4, 0.6, 6.5, 8),
          new THREE.MeshStandardMaterial({ color: '#f59e0b', metalness: 0.6, roughness: 0.3 })
        );
        beacon.position.set(px, py + 3.2, pz);
        detailGroup.add(beacon);
      }
    } else if (def.theme === 'secret_research') {
      // Restricted Secret Research Atoll (Atoll-X): Obsidian bunker, containment tower, radar dome & helipad
      addBuilding(0, -18, 22, 16, 14, '#1e293b', '#22d3ee', 'Atoll-X Containment Lab', 'alien_chamber', bi++);
      addBuilding(-42, 14, 16, 14, 11, '#334155', '#ef4444', 'Black-Site Security Bunker', 'secret_lab', bi++);
      addBuilding(42, 14, 16, 14, 12, '#0f172a', '#06b6d4', 'Deep-Ocean Telemetry Vault', 'secret_lab', bi++);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(12, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
        new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0891b2', emissiveIntensity: 0.45, roughness: 0.2 })
      );
      dome.position.set(def.x, yBase + 14, def.z - 18);
      const beacon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.65, 22, 8),
        new THREE.MeshStandardMaterial({ color: '#22d3ee', emissive: '#06b6d4', emissiveIntensity: 1.1 })
      );
      beacon.position.set(def.x + 28, yBase + 11, def.z - 36);
      detailGroup.add(dome, beacon);
    } else {
      // Coastal City & Fishing Village islands (Region 1 & Region 3 cays)
      addBuilding(24, 24, 15, 13, 14, '#f5e7d0', '#0284c7', 'Coastal Market Arcade', 'shop', bi++);
      addBuilding(-48, 24, 14, 12, 16, '#fde68a', '#d97706', 'Harbourview Apartments', 'apartment', bi++);
      addBuilding(48, -22, 14, 12, 11, '#ffedd5', '#ea580c', 'Fisherman Wharf Cafe', 'hotel', bi++);
      addBuilding(-48, -22, 13, 11, 10, '#e0f2fe', '#0d9488', 'Seafront Residences', 'house', bi++);
    }

    // Island Trees (Coastal Palms / Pines with solid trunk colliders)
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#6b4226', roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({
      color: def.theme === 'resort' ? '#16a34a' : '#2e6f40',
      roughness: 0.82,
    });
    const treeSpots: { x: number; z: number }[] = [];
    const tCount = def.theme === 'mountain_forest' ? 28 : 18;
    for (let i = 0; i < tCount; i++) {
      const a = (i / tCount) * Math.PI * 2 + 0.18;
      const r = def.radius * (0.48 + (i % 3) * 0.13);
      const tx = def.x + Math.cos(a) * r;
      const tz = def.z + Math.sin(a) * r;
      if (Math.abs(tx - def.x) < 12 || Math.abs(tz - def.z) < 12) continue;
      if (groundHeightAt(tx, tz) < 1.2) continue;
      treeSpots.push({ x: tx, z: tz });
    }
    const trInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.34, 4.2, 6), trunkMat, treeSpots.length);
    const lfInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(2.0, 0), leafMat, treeSpots.length);
    const dummy = new THREE.Object3D();
    treeSpots.forEach((tp, idx) => {
      const ty = groundHeightAt(tp.x, tp.z);
      dummy.position.set(tp.x, ty + 2.1, tp.z);
      dummy.updateMatrix();
      trInst.setMatrixAt(idx, dummy.matrix);
      dummy.position.set(tp.x, ty + 4.9, tp.z);
      dummy.updateMatrix();
      lfInst.setMatrixAt(idx, dummy.matrix);

      trees.push({
        id: `${def.id}_tree_${idx}`,
        x: tp.x,
        z: tp.z,
        radius: 0.65,
        height: 6.8,
        chunkKey: getChunkKey(tp.x, tp.z, WORLD_CHUNK_SIZE),
      });
    });
    trInst.instanceMatrix.needsUpdate = true;
    lfInst.instanceMatrix.needsUpdate = true;
    trInst.computeBoundingSphere();
    lfInst.computeBoundingSphere();
    detailGroup.add(trInst, lfInst);

    detailGroup.visible = false; // Streamed dynamically based on player proximity!
    return {
      def,
      lodGroup,
      detailGroup,
      colliders,
      trees,
      buildings,
      isDetailActive: false,
    };
  }

  /**
   * Streams island detail meshes cleanly in/out by distance, animates local ocean waves,
   * updates day/night ocean color reflections, and animates underwater marine life.
   */
  public update(
    playerX: number,
    playerZ: number,
    elapsedSec: number,
    sunElevation: number,
    hideWorld: boolean,
    streamDist = 560
  ): { activeIslands: number; activeColliders: ColliderAABB[]; activeBuildings: IslandEnterableBuilding[] } {
    this.group.visible = !hideWorld;
    if (hideWorld) {
      return { activeIslands: 0, activeColliders: [], activeBuildings: [] };
    }

    // Day/night ocean water reflection & tint (zero per-frame allocations)
    if (sunElevation > 0.15) {
      this.oceanMat.color.copy(this.dayColor);
    } else if (sunElevation > -0.15) {
      this.oceanMat.color.copy(this.duskColor).lerp(this.dayColor, (sunElevation + 0.15) / 0.3);
    } else {
      this.oceanMat.color.copy(this.nightColor).lerp(this.duskColor, Math.max(0, 1 + (sunElevation + 0.15) * 3));
    }

    // Only show & animate local wave mesh near coastline or out at sea (NEVER over inland city or Vindhya Mountains!)
    const radialDist = Math.hypot(playerX, playerZ);
    const nearOcean = radialDist > MAINLAND_COAST_START - 190;
    this.localWaveMesh.visible = nearOcean;

    if (nearOcean) {
      const snapX = Math.round(playerX / 24) * 24;
      const snapZ = Math.round(playerZ / 24) * 24;
      this.localWaveMesh.position.set(snapX, WATER_SURFACE_Y, snapZ);

      if (elapsedSec - this.lastWaveAnimSec >= 0.055) {
        this.lastWaveAnimSec = elapsedSec;
        const posAttr = this.localWaveMesh.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < posAttr.count; i++) {
          const bx = this.waveBasePos[i * 3];
          const bz = this.waveBasePos[i * 3 + 2];
          const wx = snapX + bx;
          const wz = snapZ + bz;
          // Mask wave vertices that fall over dry mainland/island terrain or mountain slopes below the ground
          const bedY = terrainBedHeightAt(wx, wz);
          if (bedY > WATER_SURFACE_Y - 0.04) {
            posAttr.setY(i, -2.6);
          } else {
            posAttr.setY(i, getOceanWaveHeight(wx, wz, elapsedSec));
          }
        }
        posAttr.needsUpdate = true;
      }
    }

    // Stream islands in/out smoothly (LOD silhouette stays visible on horizon, full city loads within streamDist)
    let activeIslands = 0;
    const activeColliders: ColliderAABB[] = [];
    const activeBuildings: IslandEnterableBuilding[] = [];

    for (let i = 0; i < this.islandChunks.length; i++) {
      const ch = this.islandChunks[i];
      const dist = Math.hypot(playerX - ch.def.x, playerZ - ch.def.z);
      const shouldShowDetail = dist < ch.def.radius + streamDist;
      ch.isDetailActive = shouldShowDetail;
      ch.detailGroup.visible = shouldShowDetail;
      if (shouldShowDetail) {
        activeIslands++;
        for (let c = 0; c < ch.colliders.length; c++) activeColliders.push(ch.colliders[c]);
        for (let b = 0; b < ch.buildings.length; b++) activeBuildings.push(ch.buildings[b]);
      }
    }

    // Animate underwater marine life (fish schools & manta rays)
    for (let i = 0; i < this.marineLife.length; i++) {
      const m = this.marineLife[i];
      const a = elapsedSec * m.speed + m.phase;
      m.mesh.position.set(
        m.centerX + Math.cos(a) * m.radius,
        m.depthY + Math.sin(elapsedSec * 1.4 + m.phase) * 0.45,
        m.centerZ + Math.sin(a) * m.radius
      );
      m.mesh.rotation.y = -a;
    }

    return { activeIslands, activeColliders, activeBuildings };
  }
}

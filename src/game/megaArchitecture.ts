import * as THREE from 'three';
import {
  ArchitecturalStyle,
  ColliderAABB,
  MegaDistrictDef,
  SecretLocationDef,
  TreeCollider,
} from './types';
import {
  MAINLAND_COAST_START,
  RIVER_MAX_X,
  RIVER_MIN_X,
  WORLD_CHUNK_SIZE,
} from './worldData';
import { getMegaDistrictAt, SECRET_LOCATIONS } from './megaWorld';
import { getActiveStreamChunks, groundHeightAt } from './worldLogic';

export interface StreamedMegaChunk {
  key: string;
  cx: number;
  cz: number;
  group: THREE.Group;
  colliders: ColliderAABB[];
  trees: TreeCollider[];
}

function hash2D(x: number, z: number, salt = 0): number {
  let n = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(salt, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

/**
 * Chunk-Based Procedural Mega-World Architecture & Secret Facility Streamer.
 * Dynamically builds & disposes 3D architectural chunks for the 10x expanded mainland
 * (r = 530m..1680m), highways/rail loops, and all 16 Secret Government, Alien Research,
 * and Fictional Moon Landing Complex 3D setpieces ONLY around the active player!
 */
export class MegaWorldChunkStreamer {
  public readonly group = new THREE.Group();
  private activeChunks = new Map<string, StreamedMegaChunk>();
  private secretSetpieces = new Map<string, { group: THREE.Group; def: SecretLocationDef; colliders: ColliderAABB[]; sweepParts: THREE.Object3D[] }>();

  // Shared materials (zero per-chunk material bloat)
  private matRoad = new THREE.MeshStandardMaterial({ color: '#2b3038', roughness: 0.9 });
  private matStripe = new THREE.MeshBasicMaterial({ color: '#facc15' });
  private matRail = new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.55, roughness: 0.4 });
  private matGlass = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#0ea5e9',
    emissiveIntensity: 0.22,
    roughness: 0.14,
    metalness: 0.35,
  });
  private matDarkSteel = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.35 });
  private matTimber = new THREE.MeshStandardMaterial({ color: '#8d5b34', roughness: 0.85 });
  private matTimberRoof = new THREE.MeshStandardMaterial({ color: '#5c2c16', roughness: 0.8 });
  private matStoneTrim = new THREE.MeshStandardMaterial({ color: '#d6bfa3', roughness: 0.88 });
  private matTreeTrunk = new THREE.MeshStandardMaterial({ color: '#5c3a21', roughness: 0.92 });
  private matTreeLeaf = new THREE.MeshStandardMaterial({ color: '#2d6a4f', roughness: 0.84 });
  private matAlertRed = new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: '#dc2626',
    emissiveIntensity: 0.9,
  });
  private matAlienGlow = new THREE.MeshStandardMaterial({
    color: '#22d3ee',
    emissive: '#06b6d4',
    emissiveIntensity: 1.2,
    roughness: 0.2,
  });
  private matMoonSilver = new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    roughness: 0.35,
    metalness: 0.35,
  });

  // Shared basic geometries reused across streamed chunks
  private boxGeo = new THREE.BoxGeometry(1, 1, 1);
  private cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
  private coneGeo = new THREE.ConeGeometry(0.72, 1, 4);
  private foliageGeo = new THREE.DodecahedronGeometry(1, 0);

  private wallMatCache = new Map<string, THREE.MeshStandardMaterial>();
  private accentMatCache = new Map<string, THREE.MeshStandardMaterial>();

  constructor() {
    this.buildGlobalRingHighwaysAndRail();
  }

  private getWallMat(hex: string, style: ArchitecturalStyle): THREE.MeshStandardMaterial {
    const key = `${hex}_${style}`;
    let m = this.wallMatCache.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({
        color: hex,
        roughness: style === 'glass' ? 0.22 : style === 'wooden' ? 0.86 : style === 'stone' ? 0.9 : 0.62,
        metalness: style === 'glass' ? 0.28 : 0.08,
      });
      this.wallMatCache.set(key, m);
    }
    return m;
  }

  private getAccentMat(hex: string): THREE.MeshStandardMaterial {
    let m = this.accentMatCache.get(hex);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.42, metalness: 0.22 });
      this.accentMatCache.set(hex, m);
    }
    return m;
  }

  /**
   * Interconnected 10x Mainland Ring Expressways, Radial Boulevards & Elevated Metro Rail Loop
   * (lightweight single-mesh rings connecting central Indrapur to all 19 outer districts & 4 coastal ports).
   */
  private buildGlobalRingHighwaysAndRail(): void {
    const highwayGroup = new THREE.Group();

    // 3 Concentric Ring Expressways connecting all 19 Districts (r = 650m, 1120m, 1560m)
    const ringRadii = [650, 1120, 1560];
    for (const r of ringRadii) {
      const ringGeo = new THREE.RingGeometry(r - 9, r + 9, 72);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMesh = new THREE.Mesh(ringGeo, this.matRoad);
      ringMesh.position.y = 0.05;
      highwayGroup.add(ringMesh);

      const stripeGeo = new THREE.RingGeometry(r - 0.35, r + 0.35, 72);
      stripeGeo.rotateX(-Math.PI / 2);
      const stripeMesh = new THREE.Mesh(stripeGeo, this.matStripe);
      stripeMesh.position.y = 0.08;
      highwayGroup.add(stripeMesh);
    }

    // Elevated Ring Railway Track connecting Railway District, Airport, Tech Park & Capitol (r = 1040m)
    const railGeo = new THREE.RingGeometry(1036, 1044, 64);
    railGeo.rotateX(-Math.PI / 2);
    const railDeck = new THREE.Mesh(railGeo, this.matRail);
    railDeck.position.y = 0.14;
    highwayGroup.add(railDeck);

    // 4 Extended Cardinal Mega-Expressways reaching the 1,730m Mainland Coastal Harbours
    const makeSpanRoad = (w: number, d: number, x: number, z: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), this.matRoad);
      mesh.position.set(x, 0.04, z);
      highwayGroup.add(mesh);
      const line = new THREE.Mesh(
        new THREE.BoxGeometry(w > d ? w : 0.45, 0.12, d > w ? d : 0.45),
        this.matStripe
      );
      line.position.set(x, 0.06, z);
      highwayGroup.add(line);
    };
    // North, South, East, West expressway arms beyond r = 520m up to r = 1690m
    makeSpanRoad(16, 1170, 0, -1105);
    makeSpanRoad(16, 1170, 0, 1105);
    makeSpanRoad(1170, 16, 1105, 0);
    makeSpanRoad(1170, 16, -1105, 0);

    // Diagonal expressways linking NW Wooden Valley, NE Skyscrapers, SE Harbour & SW Outskirts
    const diagAngles = [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.25, -Math.PI * 0.75];
    for (const ang of diagAngles) {
      const road = new THREE.Mesh(new THREE.BoxGeometry(14, 0.1, 1140), this.matRoad);
      road.position.set(Math.sin(ang) * 1080, 0.03, Math.cos(ang) * 1080);
      road.rotation.y = ang;
      highwayGroup.add(road);
    }

    this.group.add(highwayGroup);
  }

  /**
   * Builds a composite 3–8 part 3D building matching Wooden, Glass, Stone, or Modern architectural styles.
   */
  private buildStyledBuilding(
    parent: THREE.Group,
    wx: number,
    by: number,
    wz: number,
    w: number,
    d: number,
    h: number,
    style: ArchitecturalStyle,
    wallHex: string,
    accentHex: string
  ): void {
    const bGroup = new THREE.Group();
    bGroup.position.set(wx, by, wz);
    const wallMat = this.getWallMat(wallHex, style);
    const accMat = this.getAccentMat(accentHex);

    if (style === 'wooden') {
      // Wooden Architecture: Raised stone plinth + timber chalet walls + pitched gable roof + porch beams
      const plinth = new THREE.Mesh(this.boxGeo, this.matStoneTrim);
      plinth.scale.set(w + 0.6, 0.7, d + 0.6);
      plinth.position.y = 0.35;
      bGroup.add(plinth);

      const body = new THREE.Mesh(this.boxGeo, wallMat);
      body.scale.set(w, h, d);
      body.position.y = 0.7 + h * 0.5;
      bGroup.add(body);

      // Pitched chalet roof
      const roof = new THREE.Mesh(this.coneGeo, this.matTimberRoof);
      roof.scale.set(Math.max(w, d) * 1.12, Math.max(2.6, h * 0.42), Math.max(w, d) * 1.12);
      roof.rotation.y = Math.PI * 0.25;
      roof.position.y = 0.7 + h + Math.max(1.3, h * 0.21);
      bGroup.add(roof);

      // Warm window frame + timber veranda trim
      const veranda = new THREE.Mesh(this.boxGeo, this.matTimber);
      veranda.scale.set(w * 0.9, 0.28, 2.2);
      veranda.position.set(0, 0.95, d * 0.5 + 1.0);
      bGroup.add(veranda);

      const win = new THREE.Mesh(this.boxGeo, this.matGlass);
      win.scale.set(w * 0.6, 1.3, d + 0.16);
      win.position.y = 2.4;
      bGroup.add(win);
    } else if (style === 'glass') {
      // Glass Skyscraper / Tech Tower: Podium + tapered glass curtain shaft + steel ribs + crown spire
      const podium = new THREE.Mesh(this.boxGeo, this.matDarkSteel);
      podium.scale.set(w + 1.4, 3.6, d + 1.4);
      podium.position.y = 1.8;
      bGroup.add(podium);

      const shaft = new THREE.Mesh(this.boxGeo, this.matGlass);
      shaft.scale.set(w, h, d);
      shaft.position.y = h * 0.5;
      bGroup.add(shaft);

      // Structural aluminum mullions & accent belt bands
      const bandCount = Math.min(5, Math.max(2, Math.floor(h / 9)));
      for (let i = 1; i <= bandCount; i++) {
        const band = new THREE.Mesh(this.boxGeo, wallMat);
        band.scale.set(w + 0.35, 0.55, d + 0.35);
        band.position.y = (h / (bandCount + 1)) * i;
        bGroup.add(band);
      }

      // Crown & spire for tall skyscrapers (Dubai / Tokyo / NY silhouette)
      const crown = new THREE.Mesh(this.boxGeo, accMat);
      crown.scale.set(w * 0.72, 2.2, d * 0.72);
      crown.position.y = h + 1.1;
      bGroup.add(crown);

      if (h >= 24) {
        const spire = new THREE.Mesh(this.cylGeo, this.matDarkSteel);
        spire.scale.set(0.35, 10, 0.35);
        spire.position.y = h + 7.2;
        bGroup.add(spire);
      }
    } else if (style === 'stone') {
      // Stone Heritage / Capitol / University Architecture: Sandstone block + cornice + arched roof pavilion
      const base = new THREE.Mesh(this.boxGeo, this.matStoneTrim);
      base.scale.set(w + 1.0, 1.4, d + 1.0);
      base.position.y = 0.7;
      bGroup.add(base);

      const body = new THREE.Mesh(this.boxGeo, wallMat);
      body.scale.set(w, h, d);
      body.position.y = h * 0.5;
      bGroup.add(body);

      const cornice = new THREE.Mesh(this.boxGeo, accMat);
      cornice.scale.set(w + 0.9, 0.85, d + 0.9);
      cornice.position.y = h + 0.42;
      bGroup.add(cornice);

      const dome = new THREE.Mesh(this.cylGeo, accMat);
      dome.scale.set(Math.min(w, d) * 0.42, 2.2, Math.min(w, d) * 0.42);
      dome.position.y = h + 1.8;
      bGroup.add(dome);

      const winBand = new THREE.Mesh(this.boxGeo, this.matGlass);
      winBand.scale.set(w + 0.14, Math.min(2.2, h * 0.25), d * 0.72);
      winBand.position.y = h * 0.55;
      bGroup.add(winBand);
    } else {
      // Modern Architectural Villa / High-Rise / Smart Building: Stepped cantilever terraces + accent canopy
      const lower = new THREE.Mesh(this.boxGeo, wallMat);
      lower.scale.set(w, h * 0.65, d);
      lower.position.y = h * 0.325;
      bGroup.add(lower);

      const upper = new THREE.Mesh(this.boxGeo, wallMat);
      upper.scale.set(w * 0.84, h * 0.4, d * 0.84);
      upper.position.set(w * 0.06, h * 0.82, -d * 0.04);
      bGroup.add(upper);

      const balcony = new THREE.Mesh(this.boxGeo, accMat);
      balcony.scale.set(w + 0.8, 0.45, d + 0.8);
      balcony.position.y = h * 0.65;
      bGroup.add(balcony);

      const glassWall = new THREE.Mesh(this.boxGeo, this.matGlass);
      glassWall.scale.set(w * 0.72, h * 0.52, d + 0.16);
      glassWall.position.y = h * 0.42;
      bGroup.add(glassWall);
    }

    parent.add(bGroup);
  }

  /**
   * Builds a bespoke 3D setpiece for Secret Government Facilities, Crashed Alien Spacecraft,
   * or the Fictional Moon Landing Simulation & Archive Complex.
   */
  private buildSecretSetpiece(def: SecretLocationDef): {
    group: THREE.Group;
    def: SecretLocationDef;
    colliders: ColliderAABB[];
    sweepParts: THREE.Object3D[];
  } {
    const g = new THREE.Group();
    const colliders: ColliderAABB[] = [];
    const sweepParts: THREE.Object3D[] = [];
    const by = Math.max(0, groundHeightAt(def.x, def.z));
    g.position.set(def.x, by, def.z);

    if (def.kind === 'crashed_spacecraft') {
      // Obsidian Crater + Tilted Luminous Alien Saucer + Containment Pylons
      const craterRim = new THREE.Mesh(
        new THREE.TorusGeometry(19, 2.2, 8, 22),
        new THREE.MeshStandardMaterial({ color: '#44403c', roughness: 0.95 })
      );
      craterRim.rotation.x = Math.PI / 2;
      craterRim.position.y = 0.6;
      g.add(craterRim);

      const saucer = new THREE.Group();
      saucer.position.set(0, 3.2, 0);
      saucer.rotation.set(0.24, 0.4, -0.18);
      const hull = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 11.5, 2.4, 18), this.matDarkSteel);
      const topDome = new THREE.Mesh(new THREE.SphereGeometry(4.8, 14, 10), this.matAlienGlow);
      topDome.scale.set(1, 0.55, 1);
      topDome.position.y = 1.4;
      const glowRing = new THREE.Mesh(new THREE.TorusGeometry(9.6, 0.45, 8, 24), this.matAlienGlow);
      glowRing.rotation.x = Math.PI / 2;
      saucer.add(hull, topDome, glowRing);
      g.add(saucer);
      sweepParts.push(glowRing);

      colliders.push({
        id: `sec_col_${def.id}`,
        minX: def.x - 10,
        maxX: def.x + 10,
        minZ: def.z - 10,
        maxZ: def.z + 10,
        height: by + 8,
      });
    } else if (def.kind === 'fictional_moon_complex') {
      // Fictional Moon Landing Complex: Historic Mission Control + Lunar Simulation Dome + Dish + Film Archive Vault
      const controlHall = new THREE.Mesh(new THREE.BoxGeometry(28, 11, 18), this.matStoneTrim);
      controlHall.position.set(-14, 5.5, -10);
      const simDome = new THREE.Mesh(new THREE.SphereGeometry(14, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), this.matMoonSilver);
      simDome.position.set(18, 0, -6);
      const archiveVault = new THREE.Mesh(new THREE.BoxGeometry(16, 8, 14), this.matDarkSteel);
      archiveVault.position.set(16, 4, 18);
      const radarBase = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.2, 9, 10), this.matDarkSteel);
      radarBase.position.set(-18, 4.5, 16);
      const dish = new THREE.Mesh(new THREE.ConeGeometry(5.5, 2.4, 14, 1, true), this.matMoonSilver);
      dish.position.set(-18, 10.5, 16);
      dish.rotation.x = Math.PI * 0.65;
      // Display Lunar Lander replica outside exhibition hall
      const lander = new THREE.Mesh(new THREE.OctahedronGeometry(2.6, 0), new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.4, roughness: 0.35 }));
      lander.position.set(0, 3.4, 12);
      g.add(controlHall, simDome, archiveVault, radarBase, dish, lander);
      sweepParts.push(dish);

      colliders.push(
        { id: `sec_moon_ctrl`, minX: def.x - 28, maxX: def.x, minZ: def.z - 19, maxZ: def.z - 1, height: by + 12 },
        { id: `sec_moon_dome`, minX: def.x + 4, maxX: def.x + 32, minZ: def.z - 20, maxZ: def.z + 8, height: by + 15 }
      );
    } else {
      // Secret Government Bunker / Alien Lab Entrance: Reinforced Vault + Security Checkpoint + Rotating Camera/Radar Beacon
      const pad = new THREE.Mesh(new THREE.BoxGeometry(26, 0.4, 24), this.matRoad);
      pad.position.y = 0.2;
      const bunker = new THREE.Mesh(new THREE.BoxGeometry(18, 8.5, 14), this.matDarkSteel);
      bunker.position.set(0, 4.25, -4);
      const blastDoor = new THREE.Mesh(
        new THREE.BoxGeometry(4.6, 4.2, 0.45),
        def.category === 'alien' ? this.matAlienGlow : this.matAlertRed
      );
      blastDoor.position.set(0, 2.1, 3.15);
      const elevatorShaft = new THREE.Mesh(new THREE.BoxGeometry(4.8, 11.5, 4.8), this.matGlass);
      elevatorShaft.position.set(7.5, 5.75, -4);

      // Sweeping Surveillance Camera Tower
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.45, 9, 8), this.matDarkSteel);
      mast.position.set(-9.5, 4.5, 6.5);
      const camHead = new THREE.Group();
      camHead.position.set(-9.5, 9.0, 6.5);
      const camBox = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 1.4), this.matAlertRed);
      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(2.6, 8.5, 8, 1, true),
        new THREE.MeshBasicMaterial({
          color: def.category === 'alien' ? '#22d3ee' : '#ef4444',
          transparent: true,
          opacity: 0.22,
          side: THREE.DoubleSide,
        })
      );
      beam.position.set(0, -3.5, 3.2);
      beam.rotation.x = -Math.PI * 0.34;
      camHead.add(camBox, beam);
      sweepParts.push(camHead);

      g.add(pad, bunker, blastDoor, elevatorShaft, mast, camHead);

      colliders.push({
        id: `sec_col_${def.id}`,
        minX: def.x - 9,
        maxX: def.x + 9,
        minZ: def.z - 11,
        maxZ: def.z + 3,
        height: by + 10,
      });
    }

    return { group: g, def, colliders, sweepParts };
  }

  private buildChunk(cx: number, cz: number, key: string): StreamedMegaChunk {
    const chunkGroup = new THREE.Group();
    const colliders: ColliderAABB[] = [];
    const trees: TreeCollider[] = [];

    const originX = cx * WORLD_CHUNK_SIZE;
    const originZ = cz * WORLD_CHUNK_SIZE;
    const centerX = originX + WORLD_CHUNK_SIZE * 0.5;
    const centerZ = originZ + WORLD_CHUNK_SIZE * 0.5;
    const distFromOrigin = Math.hypot(centerX, centerZ);

    // Only stream outer 10x city chunks (preserve central Indrapur r <= 530m untouched & stay inside coastline 1665m)
    if (distFromOrigin > 540 && distFromOrigin < MAINLAND_COAST_START - 24) {
      const district: MegaDistrictDef | null = getMegaDistrictAt(centerX, centerZ);
      const style: ArchitecturalStyle = district?.architectureStyle || (cx + cz) % 2 === 0 ? (district?.architectureStyle || 'modern') : 'stone';
      const palette = district?.wallPalette || ['#d6c5b3', '#cbd5e1', '#e5d4be'];
      const accent = district?.accentColor || '#d97706';
      const maxFloors = district?.maxFloors || 5;
      const stepCount = district?.density === 'high' ? 4 : district?.density === 'low' ? 2 : 3;

      // Local chunk avenue cross
      const avNS = new THREE.Mesh(this.boxGeo, this.matRoad);
      avNS.scale.set(9, 0.08, WORLD_CHUNK_SIZE);
      avNS.position.set(centerX, 0.04, centerZ);
      const avEW = new THREE.Mesh(this.boxGeo, this.matRoad);
      avEW.scale.set(WORLD_CHUNK_SIZE, 0.08, 9);
      avEW.position.set(centerX, 0.04, centerZ);
      chunkGroup.add(avNS, avEW);

      const cellSpan = WORLD_CHUNK_SIZE / stepCount;
      for (let gx = 0; gx < stepCount; gx++) {
        for (let gz = 0; gz < stepCount; gz++) {
          const wx = originX + (gx + 0.5) * cellSpan + (hash2D(cx * 7 + gx, cz * 7 + gz, 1) - 0.5) * 14;
          const wz = originZ + (gz + 0.5) * cellSpan + (hash2D(cx * 7 + gx, cz * 7 + gz, 2) - 0.5) * 14;
          const r = Math.hypot(wx, wz);

          // Skip roads, Narmada River, coastline, or secret facility footprints
          if (r < 535 || r > MAINLAND_COAST_START - 35) continue;
          if (wx > RIVER_MIN_X - 18 && wx < RIVER_MAX_X + 18) continue;
          if (Math.abs(wx) < 22 || Math.abs(wz) < 22) continue;
          if (Math.abs(r - 650) < 24 || Math.abs(r - 1120) < 24 || Math.abs(r - 1560) < 24 || Math.abs(r - 1040) < 16) continue;
          if (Math.abs(wx - centerX) < 12 || Math.abs(wz - centerZ) < 12) continue;
          if (SECRET_LOCATIONS.some((s) => Math.hypot(wx - s.x, wz - s.z) < 52)) continue;

          const by = groundHeightAt(wx, wz);
          if (by < 0.0 || by > 12) continue;

          const pick = hash2D(cx * 13 + gx, cz * 13 + gz, 3);
          if (pick < 0.74) {
            const w = 10 + hash2D(cx + gx, cz + gz, 4) * 10;
            const d = 10 + hash2D(cx + gx, cz + gz, 5) * 10;
            const floors = Math.max(1, Math.round(1 + hash2D(cx + gx, cz + gz, 6) * (maxFloors - 1)));
            const h = floors * 3.8 + 2.2;
            const wallHex = palette[Math.floor(hash2D(cx + gx, cz + gz, 7) * palette.length) % palette.length];

            this.buildStyledBuilding(chunkGroup, wx, by, wz, w, d, h, style, wallHex, accent);
            colliders.push({
              id: `mega_${key}_${gx}_${gz}`,
              minX: wx - w * 0.5,
              maxX: wx + w * 0.5,
              minZ: wz - d * 0.5,
              maxZ: wz + d * 0.5,
              height: by + h,
            });
          } else {
            // District tree cluster with solid trunk collider
            const trunk = new THREE.Mesh(this.cylGeo, this.matTreeTrunk);
            trunk.scale.set(0.55, 4.2, 0.55);
            trunk.position.set(wx, by + 2.1, wz);
            const canopy = new THREE.Mesh(this.foliageGeo, this.matTreeLeaf);
            canopy.scale.setScalar(2.4 + (pick - 0.74) * 4);
            canopy.position.set(wx, by + 5.2, wz);
            chunkGroup.add(trunk, canopy);
            trees.push({
              id: `mega_tree_${key}_${gx}_${gz}`,
              x: wx,
              z: wz,
              radius: 0.75,
              height: 7.4,
              chunkKey: key,
            });
          }
        }
      }
    }

    return { key, cx, cz, group: chunkGroup, colliders, trees };
  }

  /**
   * Streams outer 10x city chunks & nearby secret setpieces dynamically around the player.
   * Disposes departed chunks immediately so memory & draw calls stay lean across the 9.2km world!
   */
  public update(
    playerX: number,
    playerZ: number,
    elapsedSec: number,
    hideWorld: boolean,
    viewRadius = 380
  ): { colliders: ColliderAABB[]; trees: TreeCollider[]; streamedCount: number } {
    this.group.visible = !hideWorld;
    if (hideWorld) {
      return { colliders: [], trees: [], streamedCount: 0 };
    }

    const wantedKeys = new Set(getActiveStreamChunks(playerX, playerZ, WORLD_CHUNK_SIZE, viewRadius));

    // Unload departed chunks cleanly
    for (const [key, ch] of this.activeChunks.entries()) {
      if (!wantedKeys.has(key)) {
        this.group.remove(ch.group);
        this.activeChunks.delete(key);
      }
    }

    // Stream in newly entered chunks
    for (const key of wantedKeys) {
      if (!this.activeChunks.has(key)) {
        const [cxStr, czStr] = key.split(',');
        const cx = Number(cxStr);
        const cz = Number(czStr);
        const ch = this.buildChunk(cx, cz, key);
        this.activeChunks.set(key, ch);
        this.group.add(ch.group);
      }
    }

    // Stream in Secret Government / Alien / Fictional Moon Complex 3D setpieces within 480m
    const colliders: ColliderAABB[] = [];
    const trees: TreeCollider[] = [];

    for (const ch of this.activeChunks.values()) {
      for (let i = 0; i < ch.colliders.length; i++) colliders.push(ch.colliders[i]);
      for (let i = 0; i < ch.trees.length; i++) trees.push(ch.trees[i]);
    }

    for (const sec of SECRET_LOCATIONS) {
      const dist = Math.hypot(playerX - sec.x, playerZ - sec.z);
      const existing = this.secretSetpieces.get(sec.id);
      if (dist <= 480) {
        let entry = existing;
        if (!entry) {
          entry = this.buildSecretSetpiece(sec);
          this.secretSetpieces.set(sec.id, entry);
          this.group.add(entry.group);
        }
        entry.group.visible = true;
        for (let i = 0; i < entry.colliders.length; i++) colliders.push(entry.colliders[i]);
        // Animate sweeping surveillance cameras / radar dishes / saucer glow rings
        for (let i = 0; i < entry.sweepParts.length; i++) {
          entry.sweepParts[i].rotation.y = Math.sin(elapsedSec * 0.85 + i) * 0.9;
        }
      } else if (existing) {
        existing.group.visible = false;
      }
    }

    return {
      colliders,
      trees,
      streamedCount: this.activeChunks.size,
    };
  }
}

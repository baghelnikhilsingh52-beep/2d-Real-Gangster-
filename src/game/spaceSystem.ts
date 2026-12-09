import * as THREE from 'three';
import { SPACEPORT_POS } from './worldData';

export const SPACE_ORIGIN = { x: 0, y: 2600, z: 0 } as const;
export const MOON_CENTER = { x: 165, y: 2568, z: -185, surfaceY: 2604 } as const;
export const STATION_CENTER = { x: -155, y: 2622, z: -165 } as const;
export const SPACECRAFT_PAD_POS = { x: SPACEPORT_POS.x + 26, y: 0, z: SPACEPORT_POS.z } as const;

export class SpaceExplorationSystem {
  public readonly spaceportGroup = new THREE.Group();
  public readonly spaceSceneGroup = new THREE.Group();
  public readonly spacecraftGroup = new THREE.Group();
  public readonly exhaustPlume: THREE.Mesh;

  private earthMesh!: THREE.Mesh;
  private earthClouds!: THREE.Mesh;
  private stationRing!: THREE.Mesh;
  private beaconLight!: THREE.Mesh;
  private animTime = 0;

  constructor() {
    this.exhaustPlume = new THREE.Mesh(
      new THREE.ConeGeometry(1.15, 7.5, 12),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.85,
      })
    );
    this.exhaustPlume.rotation.x = Math.PI;
    this.exhaustPlume.position.set(0, -4.6, 0);
    this.exhaustPlume.visible = false;

    this.buildSpaceportOnEarth();
    this.buildSpacecraftModel();
    this.buildOuterSpaceWorld();

    this.spaceSceneGroup.visible = false;
  }

  private buildSpaceportOnEarth(): void {
    const cx = SPACEPORT_POS.x;
    const cz = SPACEPORT_POS.z;

    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65 });
    const steelRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5, metalness: 0.4 });
    const hazardMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.2,
      metalness: 0.6,
      emissive: 0x0369a1,
      emissiveIntensity: 0.25,
    });

    // Launchpad Apron
    const apron = new THREE.Mesh(new THREE.BoxGeometry(74, 0.35, 58), concreteMat);
    apron.position.set(cx + 12, 0.12, cz);
    apron.receiveShadow = true;
    this.spaceportGroup.add(apron);

    // Octagonal Launch Pad Platform at SPACECRAFT_PAD_POS
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(12, 13.5, 1.1, 8), concreteMat);
    pad.position.set(SPACECRAFT_PAD_POS.x, 0.55, SPACECRAFT_PAD_POS.z);
    pad.receiveShadow = true;
    const padRing = new THREE.Mesh(new THREE.TorusGeometry(9.8, 0.35, 8, 24), hazardMat);
    padRing.rotation.x = Math.PI * 0.5;
    padRing.position.set(SPACECRAFT_PAD_POS.x, 1.15, SPACECRAFT_PAD_POS.z);
    this.spaceportGroup.add(pad, padRing);

    // Tall Rocket Launch Gantry Tower
    const gantryX = SPACECRAFT_PAD_POS.x + 11;
    const gantryZ = SPACECRAFT_PAD_POS.z - 2;
    for (const [ox, oz] of [
      [-1.4, -1.4],
      [1.4, -1.4],
      [-1.4, 1.4],
      [1.4, 1.4],
    ]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 34, 0.42), steelRedMat);
      pillar.position.set(gantryX + ox, 17, gantryZ + oz);
      this.spaceportGroup.add(pillar);
    }
    for (let y = 5; y <= 32; y += 6.5) {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.35, 3.4), whiteMat);
      deck.position.set(gantryX, y, gantryZ);
      this.spaceportGroup.add(deck);
    }
    // Umbilical Swing Arm
    const arm = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.7, 1.2), whiteMat);
    arm.position.set(gantryX - 4.8, 16, gantryZ + 1.4);
    this.spaceportGroup.add(arm);

    this.beaconLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.6, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff2222 })
    );
    this.beaconLight.position.set(gantryX, 34.8, gantryZ);
    this.spaceportGroup.add(this.beaconLight);

    // Mission Control Dome & Cryogenic Tanks
    const controlBase = new THREE.Mesh(new THREE.BoxGeometry(16, 8, 14), whiteMat);
    controlBase.position.set(cx - 12, 4, cz - 14);
    const controlGlass = new THREE.Mesh(new THREE.BoxGeometry(16.2, 2.8, 14.2), glassMat);
    controlGlass.position.set(cx - 12, 5.4, cz - 14);
    const radarDome = new THREE.Mesh(new THREE.SphereGeometry(4.2, 14, 10), whiteMat);
    radarDome.position.set(cx - 12, 9.6, cz - 14);
    this.spaceportGroup.add(controlBase, controlGlass, radarDome);

    for (const tz of [12, 20]) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 12, 14), whiteMat);
      tank.position.set(cx - 12, 6, cz + tz);
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(2.68, 2.68, 1.4, 14), hazardMat);
      stripe.position.set(cx - 12, 8.5, cz + tz);
      this.spaceportGroup.add(tank, stripe);
    }
  }

  private buildSpacecraftModel(): void {
    const hullMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, metalness: 0.35 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.6 });
    const saffronMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });
    const cyanGlowMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });

    // Indra-V1 Orbital Shuttle (Vertical Rocket-Shuttle Hybrid)
    const core = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 2.05, 11.5, 16), hullMat);
    core.position.y = 6.2;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(1.45, 4.2, 16), hullMat);
    nose.position.y = 14.0;
    const saffronBand = new THREE.Mesh(new THREE.CylinderGeometry(1.62, 1.72, 1.2, 16), saffronMat);
    saffronBand.position.y = 9.2;
    const cockpit = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.5, 1.4), cyanGlowMat);
    cockpit.position.set(0, 11.1, 1.05);

    // Side Boosters & Delta Fins
    for (const side of [-1, 1]) {
      const booster = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.78, 7.6, 12), hullMat);
      booster.position.set(side * 2.35, 4.4, 0);
      const bNose = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.7, 12), saffronMat);
      bNose.position.set(side * 2.35, 9.0, 0);
      const wing = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.25, 3.4), darkMat);
      wing.position.set(side * 2.8, 3.2, -0.5);
      wing.rotation.z = side * -0.35;
      this.spacecraftGroup.add(booster, bNose, wing);
    }

    // Engine Bell & Landing Legs
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.6, 1.6, 14), darkMat);
    bell.position.y = 0.8;
    const thrusterGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.1, 0.35, 12), cyanGlowMat);
    thrusterGlow.position.y = 0.05;

    this.spacecraftGroup.add(core, nose, saffronBand, cockpit, bell, thrusterGlow, this.exhaustPlume);
    this.placeSpacecraftOnLaunchpad();
  }

  private buildOuterSpaceWorld(): void {
    // 1. Dense 3D Starfield
    const starCount = 1200;
    const pos = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 420 + Math.random() * 240;
      pos[i * 3] = SPACE_ORIGIN.x + r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = SPACE_ORIGIN.y + r * Math.cos(phi);
      pos[i * 3 + 2] = SPACE_ORIGIN.z + r * Math.sin(phi) * Math.sin(theta);

      const tint = Math.random();
      colors[i * 3] = tint > 0.7 ? 1.0 : 0.85;
      colors[i * 3 + 1] = tint > 0.4 ? 0.94 : 0.88;
      colors[i * 3 + 2] = tint < 0.4 ? 1.0 : 0.82;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ size: 2.2, vertexColors: true, transparent: true, opacity: 0.95 })
    );
    this.spaceSceneGroup.add(stars);

    // 2. Radiant 3D Sun + Space Lighting
    const sun = new THREE.Mesh(
      new THREE.SphereGeometry(28, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0xfff3c4 })
    );
    sun.position.set(280, SPACE_ORIGIN.y + 180, -340);
    const spaceLight = new THREE.DirectionalLight(0xfff8e7, 1.8);
    spaceLight.position.set(260, SPACE_ORIGIN.y + 200, -280);
    const spaceAmbient = new THREE.AmbientLight(0x334155, 0.9);
    this.spaceSceneGroup.add(sun, spaceLight, spaceAmbient);

    // 3. Detailed 3D Earth below orbit
    const earthCanvas = document.createElement('canvas');
    earthCanvas.width = 256;
    earthCanvas.height = 128;
    const ectx = earthCanvas.getContext('2d');
    if (ectx) {
      ectx.fillStyle = '#0c4a6e';
      ectx.fillRect(0, 0, 256, 128);
      ectx.fillStyle = '#15803d';
      ectx.beginPath();
      ectx.ellipse(68, 52, 28, 22, 0.2, 0, Math.PI * 2);
      ectx.ellipse(154, 48, 34, 24, -0.1, 0, Math.PI * 2);
      ectx.ellipse(185, 76, 16, 18, 0.3, 0, Math.PI * 2);
      ectx.fill();
      ectx.fillStyle = '#ca8a04';
      ectx.beginPath();
      ectx.ellipse(142, 62, 14, 10, 0, 0, Math.PI * 2);
      ectx.fill();
      ectx.fillStyle = 'rgba(255,255,255,0.45)';
      for (let i = 0; i < 18; i++) {
        ectx.fillRect((i * 37) % 240, (i * 19) % 118, 28, 5);
      }
    }
    const earthTex = new THREE.CanvasTexture(earthCanvas);
    this.earthMesh = new THREE.Mesh(
      new THREE.SphereGeometry(72, 28, 22),
      new THREE.MeshStandardMaterial({ map: earthTex, roughness: 0.72, metalness: 0.1 })
    );
    this.earthMesh.position.set(0, SPACE_ORIGIN.y - 125, -75);

    this.earthClouds = new THREE.Mesh(
      new THREE.SphereGeometry(74.2, 24, 18),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.14,
        side: THREE.BackSide,
      })
    );
    this.earthClouds.position.copy(this.earthMesh.position);
    this.spaceSceneGroup.add(this.earthMesh, this.earthClouds);

    // 4. Explorable 3D Moon with Walkable Cratered Surface Pad
    const moonMat = new THREE.MeshStandardMaterial({ color: 0xb8bec8, roughness: 0.94 });
    const moonSphere = new THREE.Mesh(new THREE.SphereGeometry(36, 24, 18), moonMat);
    moonSphere.position.set(MOON_CENTER.x, MOON_CENTER.y, MOON_CENTER.z);
    this.spaceSceneGroup.add(moonSphere);

    // Flat Walkable Lunar Plateau right atop the Moon sphere
    const moonDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(28, 32, 2.2, 24),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.95 })
    );
    moonDeck.position.set(MOON_CENTER.x, MOON_CENTER.surfaceY - 1.1, MOON_CENTER.z);
    moonDeck.receiveShadow = true;
    this.spaceSceneGroup.add(moonDeck);

    // Lunar Craters, Rocks, and ISRA Flag on Moon Surface
    for (const [cx, cz, cr] of [
      [12, -8, 4.5],
      [-14, 7, 5.2],
      [6, 13, 3.6],
      [-10, -14, 4.0],
    ]) {
      const crater = new THREE.Mesh(
        new THREE.TorusGeometry(cr, 0.55, 8, 18),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.95 })
      );
      crater.rotation.x = Math.PI * 0.5;
      crater.position.set(MOON_CENTER.x + cx, MOON_CENTER.surfaceY + 0.18, MOON_CENTER.z + cz);
      this.spaceSceneGroup.add(crater);
    }

    const flagPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 4.2, 8),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.7 })
    );
    flagPole.position.set(MOON_CENTER.x + 5, MOON_CENTER.surfaceY + 2.1, MOON_CENTER.z - 4);
    const flagSaffron = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 0.45, 0.06),
      new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0x9a3412, emissiveIntensity: 0.3 })
    );
    flagSaffron.position.set(MOON_CENTER.x + 6.0, MOON_CENTER.surfaceY + 3.85, MOON_CENTER.z - 4);
    const flagWhite = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 0.45, 0.06),
      new THREE.MeshStandardMaterial({ color: 0xffffff })
    );
    flagWhite.position.set(MOON_CENTER.x + 6.0, MOON_CENTER.surfaceY + 3.4, MOON_CENTER.z - 4);
    const flagGreen = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 0.45, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x16a34a })
    );
    flagGreen.position.set(MOON_CENTER.x + 6.0, MOON_CENTER.surfaceY + 2.95, MOON_CENTER.z - 4);
    this.spaceSceneGroup.add(flagPole, flagSaffron, flagWhite, flagGreen);

    // 5. Indra Orbital Space Station (Rotating Habitat Ring + Solar Wings + Docking Bay)
    const stationGroup = new THREE.Group();
    stationGroup.position.set(STATION_CENTER.x, STATION_CENTER.y, STATION_CENTER.z);

    const hullMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4, metalness: 0.5 });
    const solarMat = new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.3,
      roughness: 0.25,
      metalness: 0.7,
    });
    const coreHub = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 22, 16), hullMat);
    const dockingBeacon = new THREE.Mesh(
      new THREE.TorusGeometry(6.2, 0.45, 10, 24),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee })
    );
    dockingBeacon.rotation.x = Math.PI * 0.5;
    dockingBeacon.position.y = -10.5;

    this.stationRing = new THREE.Mesh(new THREE.TorusGeometry(18, 2.2, 12, 28), hullMat);
    this.stationRing.rotation.x = Math.PI * 0.5;

    for (const side of [-1, 1]) {
      const solarWing = new THREE.Mesh(new THREE.BoxGeometry(28, 0.25, 7.5), solarMat);
      solarWing.position.set(side * 22, 6, 0);
      stationGroup.add(solarWing);
    }

    stationGroup.add(coreHub, dockingBeacon, this.stationRing);
    this.spaceSceneGroup.add(stationGroup);
  }

  public placeSpacecraftOnLaunchpad(): void {
    this.spacecraftGroup.position.set(SPACECRAFT_PAD_POS.x, 1.1, SPACECRAFT_PAD_POS.z);
    this.spacecraftGroup.rotation.set(0, 0, 0);
    this.exhaustPlume.visible = false;
  }

  public update(dt: number, thrusterActive: boolean): void {
    this.animTime += dt;
    if (this.earthMesh) {
      this.earthMesh.rotation.y += dt * 0.04;
      this.earthClouds.rotation.y += dt * 0.055;
    }
    if (this.stationRing) {
      this.stationRing.rotation.z += dt * 0.22;
    }
    if (this.beaconLight) {
      this.beaconLight.visible = Math.sin(this.animTime * 5) > 0;
    }
    this.exhaustPlume.visible = thrusterActive;
    if (thrusterActive) {
      const pulse = 0.85 + Math.sin(this.animTime * 28) * 0.22;
      this.exhaustPlume.scale.set(1, pulse, 1);
    }
  }
}

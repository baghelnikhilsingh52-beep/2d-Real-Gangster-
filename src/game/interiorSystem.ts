import * as THREE from 'three';
import { ColliderAABB, HomeLayoutPreset, InteriorBuildingType } from './types';

export const INTERIOR_ORIGIN_X = 0;
export const INTERIOR_ORIGIN_Y = 0;
export const INTERIOR_ORIGIN_Z = -9000;

export class MultiFloorInteriorSystem {
  public readonly group = new THREE.Group();
  private doorPivot = new THREE.Group();
  private elevatorCabin = new THREE.Group();
  private furnitureSlots = new Map<string, THREE.Object3D>();
  private accentMeshes: THREE.Mesh[] = [];
  private wallMat: THREE.MeshStandardMaterial;
  private accentMat: THREE.MeshStandardMaterial;
  private floorMat: THREE.MeshStandardMaterial;
  private tvScreenMat: THREE.MeshStandardMaterial;
  private secretLabGroup = new THREE.Group();
  private alienChamberGroup = new THREE.Group();
  private moonArchiveGroup = new THREE.Group();
  private residentialExtrasGroup = new THREE.Group();
  private commercialVariantGroups = new Map<string, THREE.Group>();
  private courtyardMesh!: THREE.Mesh;

  public originX = INTERIOR_ORIGIN_X;
  public originY = INTERIOR_ORIGIN_Y;
  public originZ = INTERIOR_ORIGIN_Z;
  public isWorldAnchored = false;
  public activeBuildingType: InteriorBuildingType = 'house';

  public doorOpen = false;
  private doorAngle = 0;
  private elevatorY = 0;
  private targetElevatorY = 0;

  constructor() {
    this.group.position.set(INTERIOR_ORIGIN_X, INTERIOR_ORIGIN_Y, INTERIOR_ORIGIN_Z);
    this.group.visible = false;

    this.wallMat = new THREE.MeshStandardMaterial({ color: 0xf4e8d6, roughness: 0.86 });
    this.accentMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.55 });
    this.floorMat = new THREE.MeshStandardMaterial({ color: 0xd9c3a2, roughness: 0.72 });
    this.tvScreenMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.55,
    });

    this.buildStructure();
    this.buildStaircases();
    this.buildElevator();
    this.buildInteriorFurnishings();
    this.buildCommercialInteriors();
    this.buildSecretAndSpecialThemes();
    this.buildRooftopDeck();
    this.buildExteriorDropCourtyard();
  }

  /**
   * Positions the 3D multi-floor interior dynamically at the real building's world coordinates
   * so looking out windows, balconies, or the rooftop keeps the real 3D exterior city 100% visible!
   */
  public setWorldAnchor(x: number, y: number, z: number, worldAnchored = true): void {
    this.originX = x;
    this.originY = y;
    this.originZ = z;
    this.isWorldAnchored = worldAnchored;
    this.group.position.set(x, y, z);
    if (this.courtyardMesh) {
      // Never spawn the gray fallback drop courtyard on top of real city streets
      this.courtyardMesh.visible = !worldAnchored;
    }
  }

  private buildStructure(): void {
    const darkTrim = new THREE.MeshStandardMaterial({ color: 0x3b2f28, roughness: 0.7 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      roughness: 0.15,
      metalness: 0.25,
      transparent: true,
      opacity: 0.45,
    });

    // Ground Floor Slab (20m x 18m)
    const f1Slab = new THREE.Mesh(new THREE.BoxGeometry(20, 0.3, 18), this.floorMat);
    f1Slab.position.set(0, -0.15, 0);
    f1Slab.receiveShadow = true;
    this.group.add(f1Slab);

    // Floor 2 Slab (y = 4.2, with openings for East & West stairwells)
    const f2Center = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.3, 18), this.floorMat);
    f2Center.position.set(0, 4.05, 0);
    f2Center.receiveShadow = true;
    this.group.add(f2Center);

    const f2EastSouth = new THREE.Mesh(new THREE.BoxGeometry(4, 0.3, 6.2), this.floorMat);
    f2EastSouth.position.set(8.0, 4.05, 5.9);
    this.group.add(f2EastSouth);

    const f2EastNorth = new THREE.Mesh(new THREE.BoxGeometry(4, 0.3, 2.6), this.floorMat);
    f2EastNorth.position.set(8.0, 4.05, -7.7);
    this.group.add(f2EastNorth);

    const f2WestSouth = new THREE.Mesh(new THREE.BoxGeometry(4, 0.3, 6.2), this.floorMat);
    f2WestSouth.position.set(-8.0, 4.05, 5.9);
    this.group.add(f2WestSouth);

    const f2WestNorth = new THREE.Mesh(new THREE.BoxGeometry(4, 0.3, 2.6), this.floorMat);
    f2WestNorth.position.set(-8.0, 4.05, -7.7);
    this.group.add(f2WestNorth);

    // Floor 3 / Rooftop Slab (y = 8.4)
    const roofCenter = new THREE.Mesh(
      new THREE.BoxGeometry(12.2, 0.35, 18),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 })
    );
    roofCenter.position.set(0, 8.22, 0);
    roofCenter.receiveShadow = true;
    this.group.add(roofCenter);

    const roofEast = new THREE.Mesh(
      new THREE.BoxGeometry(4, 0.35, 18),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 })
    );
    roofEast.position.set(8.0, 8.22, 0);
    this.group.add(roofEast);

    const roofWestSouth = new THREE.Mesh(
      new THREE.BoxGeometry(4, 0.35, 6.2),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 })
    );
    roofWestSouth.position.set(-8.0, 8.22, 5.9);
    this.group.add(roofWestSouth);

    const roofWestNorth = new THREE.Mesh(
      new THREE.BoxGeometry(4, 0.35, 2.6),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 })
    );
    roofWestNorth.position.set(-8.0, 8.22, -7.7);
    this.group.add(roofWestNorth);

    // Clear architectural glass so the real exterior city, roads, skyline & sky are cleanly visible through windows!
    const clearGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xcbeafe,
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    // North Wall (solid structural back wall behind elevator shaft)
    const northWall = new THREE.Mesh(new THREE.BoxGeometry(20, 8.4, 0.45), this.wallMat);
    northWall.position.set(0, 4.2, -9.0);
    this.group.add(northWall);

    // Helper: builds a real windowed side wall (low sill + mid floor band + top lintel + vertical piers + clear glass)
    const addWindowedSideWall = (xPos: number) => {
      // Floor 1 sill (0..1.1m) & Floor 2 sill band (3.4..5.2m) & top lintel (7.6..8.4m)
      const f1Sill = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.1, 18), this.wallMat);
      f1Sill.position.set(xPos, 0.55, 0);
      const midBand = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.8, 18), this.wallMat);
      midBand.position.set(xPos, 4.3, 0);
      const topLintel = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.8, 18), this.wallMat);
      topLintel.position.set(xPos, 8.0, 0);
      this.group.add(f1Sill, midBand, topLintel);

      // Vertical structural piers framing 3 panoramic windows on both Floor 1 & Floor 2
      for (const pz of [-8.8, -3.2, 3.2, 8.8]) {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(0.5, 8.4, 1.2), this.wallMat);
        pier.position.set(xPos, 4.2, pz);
        this.group.add(pier);
      }

      // Clear panoramic glass panes (Floor 1 & Floor 2)
      for (const gz of [-6.0, 0.0, 6.0]) {
        const paneF1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.3, 5.2), clearGlassMat);
        paneF1.position.set(xPos, 2.25, gz);
        const paneF2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.4, 5.2), clearGlassMat);
        paneF2.position.set(xPos, 6.4, gz);
        this.group.add(paneF1, paneF2);
      }
    };

    addWindowedSideWall(10.0);
    addWindowedSideWall(-10.0);

    // South Facade (Floor 1 doorway + panoramic windows; Floor 2 open panoramic city view + viewing balcony!)
    const southF1SillL = new THREE.Mesh(new THREE.BoxGeometry(8.4, 1.1, 0.45), this.wallMat);
    southF1SillL.position.set(-5.8, 0.55, 9.0);
    const southF1SillR = new THREE.Mesh(new THREE.BoxGeometry(8.4, 1.1, 0.45), this.wallMat);
    southF1SillR.position.set(5.8, 0.55, 9.0);
    const southMidBand = new THREE.Mesh(new THREE.BoxGeometry(20, 2.0, 0.45), this.wallMat);
    southMidBand.position.set(0, 4.2, 9.0);
    const southTopLintel = new THREE.Mesh(new THREE.BoxGeometry(20, 0.8, 0.45), this.wallMat);
    southTopLintel.position.set(0, 8.0, 9.0);
    this.group.add(southF1SillL, southF1SillR, southMidBand, southTopLintel);

    for (const px of [-9.4, -2.0, 2.0, 9.4]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(1.0, 8.4, 0.5), this.wallMat);
      pier.position.set(px, 4.2, 9.0);
      this.group.add(pier);
    }

    // Clear South windows looking directly onto the real city street & skyline!
    for (const gx of [-5.7, 5.7]) {
      const paneF1 = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.1, 0.08), clearGlassMat);
      paneF1.position.set(gx, 2.15, 9.0);
      const paneF2 = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.4, 0.08), clearGlassMat);
      paneF2.position.set(gx, 6.4, 9.0);
      this.group.add(paneF1, paneF2);
    }
    const paneF2Center = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.4, 0.08), clearGlassMat);
    paneF2Center.position.set(0, 6.4, 9.0);
    this.group.add(paneF2Center);

    // Floor 2 Architectural Exterior Balcony Deck & Glass Balustrade overlooking the city
    const balconyDeck = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.24, 2.1), darkTrim);
    balconyDeck.position.set(0, 4.08, 10.1);
    const balRailF = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.95, 0.08), clearGlassMat);
    balRailF.position.set(0, 4.65, 11.1);
    const balTopBar = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.1, 0.14), darkTrim);
    balTopBar.position.set(0, 5.15, 11.1);
    this.group.add(balconyDeck, balRailF, balTopBar);

    // Swinging 3D Front Entrance Door
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.22, 0.55), darkTrim);
    frameTop.position.set(0, 3.05, 9.0);
    this.group.add(frameTop);

    this.doorPivot.position.set(-1.55, 0, 8.95);
    const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(3.05, 2.95, 0.14), this.accentMat);
    doorPanel.position.set(1.52, 1.48, 0);
    const handle = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.75, roughness: 0.25 })
    );
    handle.position.set(2.72, 1.35, -0.14);
    this.doorPivot.add(doorPanel, handle);
    this.group.add(this.doorPivot);

    // Interior room divider partitions (Floor 1 & Floor 2)
    const partF1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.9, 6.0), this.wallMat);
    partF1.position.set(-4.2, 1.95, -5.8);
    this.group.add(partF1);

    const partF2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.9, 6.0), this.wallMat);
    partF2.position.set(4.2, 6.15, -5.8);
    this.group.add(partF2);

    // Warm interior ceiling lights (Floor 1 & Floor 2)
    const f1Light = new THREE.PointLight(0xfff1d6, 1.35, 28);
    f1Light.position.set(0, 3.6, 0);
    this.group.add(f1Light);

    const f2Light = new THREE.PointLight(0xe0f2fe, 1.25, 28);
    f2Light.position.set(0, 7.7, 0);
    this.group.add(f2Light);
  }

  private buildStaircases(): void {
    const stepMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.8 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.35 });
    const steps = 14;

    // Staircase 1 -> 2 (East side: x = 7.8, z from +2.5 down to -6.5, y from 0 to 4.2)
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      const step = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.28, 0.72), stepMat);
      step.position.set(7.8, t * 4.2, 2.5 - t * 9.0);
      step.receiveShadow = true;
      this.group.add(step);
    }
    const rail1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 10.2), railMat);
    rail1.position.set(6.2, 2.95, -2.0);
    rail1.rotation.x = Math.atan2(4.2, 9.0);
    this.group.add(rail1);

    // Staircase 2 -> Rooftop (West side: x = -7.8, z from +2.5 down to -6.5, y from 4.2 to 8.4)
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      const step = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.28, 0.72), stepMat);
      step.position.set(-7.8, 4.2 + t * 4.2, 2.5 - t * 9.0);
      step.receiveShadow = true;
      this.group.add(step);
    }
    const rail2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 10.2), railMat);
    rail2.position.set(-6.2, 7.15, -2.0);
    rail2.rotation.x = Math.atan2(4.2, 9.0);
    this.group.add(rail2);
  }

  private buildElevator(): void {
    const shaftMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.25,
      roughness: 0.15,
      metalness: 0.3,
    });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.3 });

    // Elevator Shaft at North center (x = 0, z = -7.4) running from 0m to 11.4m (Roof Penthouse)
    const leftRail = new THREE.Mesh(new THREE.BoxGeometry(0.2, 11.4, 0.2), metalMat);
    leftRail.position.set(-1.35, 5.7, -7.4);
    const rightRail = new THREE.Mesh(new THREE.BoxGeometry(0.2, 11.4, 0.2), metalMat);
    rightRail.position.set(1.35, 5.7, -7.4);
    const glassBack = new THREE.Mesh(new THREE.BoxGeometry(2.7, 11.4, 0.12), shaftMat);
    glassBack.position.set(0, 5.7, -8.5);
    this.group.add(leftRail, rightRail, glassBack);

    // Moving Elevator Cabin
    const floor = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.18, 2.2), metalMat);
    floor.position.set(0, 0.09, 0);
    const ceiling = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 0.16, 2.2),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0x38bdf8, emissiveIntensity: 0.45 })
    );
    ceiling.position.set(0, 2.65, 0);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.6, 2.2), shaftMat);
    sideL.position.set(-1.22, 1.35, 0);
    const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.6, 2.2), shaftMat);
    sideR.position.set(1.22, 1.35, 0);
    this.elevatorCabin.add(floor, ceiling, sideL, sideR);
    this.elevatorCabin.position.set(0, 0, -7.4);
    this.group.add(this.elevatorCabin);
  }

  private buildInteriorFurnishings(): void {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b3e20, roughness: 0.75 });
    const fabricMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.85 });
    const screenMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.4,
    });

    // Floor 1: Reception / Lounge Sofa
    const sofa = new THREE.Group();
    const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.65, 1.2), fabricMat);
    sofaBase.position.y = 0.35;
    const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.75, 0.28), fabricMat);
    sofaBack.position.set(0, 0.85, -0.46);
    sofa.add(sofaBase, sofaBack);
    sofa.position.set(-6.6, 0, 1.5);
    sofa.rotation.y = Math.PI * 0.5;
    this.group.add(sofa);
    this.furnitureSlots.set('furn_sofa', sofa);

    // Floor 1: Rug
    const rug = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 0.04, 3.8),
      new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.95 })
    );
    rug.position.set(-1.2, 0.02, 1.5);
    this.group.add(rug);
    this.furnitureSlots.set('furn_rug', rug);

    // Floor 1: Table / Reception Counter
    const table = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 1.1), woodMat);
    table.position.set(-1.5, 0.42, -2.6);
    this.group.add(table);
    this.furnitureSlots.set('furn_table', table);

    // Floor 1: Smart TV / Information Display (connected to live TV channel color!)
    const tv = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.45, 0.14), this.tvScreenMat);
    tv.position.set(-4.05, 1.9, -4.6);
    tv.rotation.y = Math.PI * 0.5;
    this.group.add(tv);
    this.furnitureSlots.set('furn_tv', tv);

    // Floor 1: Bed / Suite Corner
    const bed = new THREE.Group();
    const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.55, 3.0), woodMat);
    bedFrame.position.y = 0.28;
    const mattress = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.26, 2.8),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 })
    );
    mattress.position.y = 0.65;
    bed.add(bedFrame, mattress);
    bed.position.set(-7.2, 0, -6.2);
    this.group.add(bed);
    this.furnitureSlots.set('furn_bed', bed);

    // Floor 1: Indoor Plant
    const plant = new THREE.Group();
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.26, 0.6, 10),
      new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.6 })
    );
    pot.position.y = 0.3;
    const leaves = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.68, 0),
      new THREE.MeshStandardMaterial({ color: 0x2f7a44, roughness: 0.8 })
    );
    leaves.position.y = 1.1;
    plant.add(pot, leaves);
    plant.position.set(4.5, 0, 6.2);
    this.group.add(plant);
    this.furnitureSlots.set('furn_plant', plant);

    // Floor 2: Executive Office Desks & Suite Furnishings
    for (const dx of [-2.4, 2.4]) {
      const desk = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.8, 1.2), woodMat);
      desk.position.set(dx, 4.6, 2.4);
      const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.08), screenMat);
      monitor.position.set(dx, 5.28, 2.3);
      const accentChair = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 0.7), this.accentMat);
      accentChair.position.set(dx, 4.65, 3.4);
      this.accentMeshes.push(accentChair);
      this.group.add(desk, monitor, accentChair);
    }

    // Floor 2 Suite Bed
    const f2Bed = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.72, 2.8),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.8 })
    );
    f2Bed.position.set(7.2, 4.56, 6.2);
    this.group.add(f2Bed);

    // Residential Life Rooms: Kitchen Island & Stove (Floor 1 NE), Bathroom Vanity & Tub (Floor 2 W), Wardrobe & Home PC
    const marbleMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.55, roughness: 0.3 });
    const kitchenCounter = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.92, 1.1), marbleMat);
    kitchenCounter.position.set(4.8, 0.46, -6.2);
    const stoveTop = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.85), steelMat);
    stoveTop.position.set(4.2, 0.96, -6.2);
    const fridge = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 1.0), steelMat);
    fridge.position.set(7.6, 1.1, -7.8);
    // Bathroom fixtures on Floor 2 West
    const bathTub = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.65, 2.4), marbleMat);
    bathTub.position.set(-7.4, 4.55, -7.2);
    const wardrobe = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.4, 0.8), woodMat);
    wardrobe.position.set(8.8, 5.4, 2.2);
    // Garage workbench & storage locker on Floor 1 East
    const storageLocker = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.1, 2.2), steelMat);
    storageLocker.position.set(8.8, 1.05, 5.8);
    this.residentialExtrasGroup.add(kitchenCounter, stoveTop, fridge, bathTub, wardrobe, storageLocker);
    this.group.add(this.residentialExtrasGroup);
  }

  private buildSecretAndSpecialThemes(): void {
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.35 });
    const cyanGlow = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.1,
      roughness: 0.2,
    });
    const amberGlow = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.85,
      roughness: 0.3,
    });

    // 1) Secret Government Underground Lab Props
    for (const sx of [-6.5, -3.2, 3.2, 6.5]) {
      const rack = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.8, 0.9), darkMetal);
      rack.position.set(sx, 1.4, -3.8);
      const led = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 0.94), cyanGlow);
      led.position.set(sx, 2.2, -3.8);
      this.secretLabGroup.add(rack, led);
    }
    const holoTable = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 0.95, 12), darkMetal);
    holoTable.position.set(0, 0.48, 0.8);
    const holoGlobe = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85, 1), cyanGlow);
    holoGlobe.position.set(0, 1.8, 0.8);
    this.secretLabGroup.add(holoTable, holoGlobe);
    this.secretLabGroup.visible = false;
    this.group.add(this.secretLabGroup);

    // 2) Alien Research Containment Chamber Props
    const obelisk = new THREE.Mesh(new THREE.OctahedronGeometry(1.5, 0), cyanGlow);
    obelisk.position.set(0, 2.3, 0.2);
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.12, 8, 24), cyanGlow);
    ringA.position.set(0, 2.3, 0.2);
    ringA.rotation.x = Math.PI * 0.35;
    for (const px of [-5.2, 5.2]) {
      const podBase = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.1, 0.5, 12), darkMetal);
      podBase.position.set(px, 0.25, -2.5);
      const podGlass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.85, 0.85, 2.8, 12),
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0ea5e9,
          emissiveIntensity: 0.45,
          transparent: true,
          opacity: 0.52,
        })
      );
      podGlass.position.set(px, 1.85, -2.5);
      this.alienChamberGroup.add(podBase, podGlass);
    }
    this.alienChamberGroup.add(obelisk, ringA);
    this.alienChamberGroup.visible = false;
    this.group.add(this.alienChamberGroup);

    // 3) Fictional Moon Landing Research Archive ("Project Chandra" Studio & Telemetry Museum)
    const stage = new THREE.Mesh(
      new THREE.CylinderGeometry(3.8, 4.1, 0.35, 18),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.95 })
    );
    stage.position.set(0, 0.18, 0.5);
    const replicaLander = new THREE.Mesh(new THREE.OctahedronGeometry(1.3, 0), amberGlow);
    replicaLander.position.set(0, 1.7, 0.5);
    const filmProjector = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.4, 1.5), darkMetal);
    filmProjector.position.set(-5.8, 0.7, 3.2);
    const reel1 = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.14, 12), amberGlow);
    reel1.rotation.z = Math.PI * 0.5;
    reel1.position.set(-5.8, 1.75, 2.8);
    const reel2 = reel1.clone();
    reel2.position.z = 3.6;
    const retroConsole = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.1, 1.2), darkMetal);
    retroConsole.position.set(0, 0.55, -4.4);
    this.moonArchiveGroup.add(stage, replicaLander, filmProjector, reel1, reel2, retroConsole);
    this.moonArchiveGroup.visible = false;
    this.group.add(this.moonArchiveGroup);
  }

  private buildRooftopDeck(): void {
    const parapetMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.88 });
    const warnMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6 });

    // North, East, West rooftop parapet walls (1.15m tall)
    const pNorth = new THREE.Mesh(new THREE.BoxGeometry(20, 1.15, 0.45), parapetMat);
    pNorth.position.set(0, 8.95, -9.0);
    const pEast = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.15, 18), parapetMat);
    pEast.position.set(10.0, 8.95, 0);
    const pWest = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.15, 18), parapetMat);
    pWest.position.set(-10.0, 8.95, 0);
    this.group.add(pNorth, pEast, pWest);

    // South edge: low warning curb with an OPEN center jump-off ledge (for testing multi-floor fall physics!)
    const pSouthLeft = new THREE.Mesh(new THREE.BoxGeometry(6.5, 1.15, 0.45), parapetMat);
    pSouthLeft.position.set(-6.75, 8.95, 9.0);
    const pSouthRight = new THREE.Mesh(new THREE.BoxGeometry(6.5, 1.15, 0.45), parapetMat);
    pSouthRight.position.set(6.75, 8.95, 9.0);
    const jumpStripe = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.08, 0.5), warnMat);
    jumpStripe.position.set(0, 8.44, 8.85);
    this.group.add(pSouthLeft, pSouthRight, jumpStripe);

    // Rooftop Helipad circle & HVAC units
    const helipad = new THREE.Mesh(
      new THREE.CylinderGeometry(3.6, 3.6, 0.06, 20),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 })
    );
    helipad.position.set(2.5, 8.43, 1.2);
    const hBar1 = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.08, 2.4), warnMat);
    hBar1.position.set(1.5, 8.45, 1.2);
    const hBar2 = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.08, 2.4), warnMat);
    hBar2.position.set(3.5, 8.45, 1.2);
    const hMid = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.08, 0.35), warnMat);
    hMid.position.set(2.5, 8.45, 1.2);
    this.group.add(helipad, hBar1, hBar2, hMid);

    // Rooftop Elevator Penthouse & Water Tank
    const penthouse = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.0, 3.2), this.accentMat);
    penthouse.position.set(0, 9.9, -7.4);
    const waterTank = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.1, 2.2, 12),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.5 })
    );
    waterTank.position.set(6.8, 9.5, -6.5);
    this.group.add(penthouse, waterTank);
  }

  private buildCommercialInteriors(): void {
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.25 });
    const redCrossMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x991b1b, emissiveIntensity: 0.35 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4a24, roughness: 0.72 });
    const glassShowcaseMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.45,
      roughness: 0.15,
    });

    // 1) HOSPITAL WARD & TRIAGE
    const hosp = new THREE.Group();
    for (const bx of [-5.5, -1.8]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.65, 2.4), chromeMat);
      frame.position.set(bx, 0.35, -3.2);
      const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.25, 2.3), whiteMat);
      mattress.position.set(bx, 0.75, -3.2);
      hosp.add(frame, mattress);
    }
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.45, 0.14), redCrossMat);
    crossH.position.set(0, 2.4, -8.65);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.8, 0.14), redCrossMat);
    crossV.position.set(0, 2.4, -8.65);
    hosp.add(crossH, crossV);
    hosp.visible = false;
    this.group.add(hosp);
    this.commercialVariantGroups.set('hospital', hosp);

    // 2) SHOPPING MALL / RETAIL KIOSKS
    const mall = new THREE.Group();
    for (const [kx, kz] of [
      [-3.5, -1.2],
      [3.5, -1.2],
    ]) {
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.9, 1.5), this.accentMat);
      base.position.set(kx, 0.45, kz);
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.85, 1.4), glassShowcaseMat);
      top.position.set(kx, 1.32, kz);
      mall.add(base, top);
    }
    mall.visible = false;
    this.group.add(mall);
    this.commercialVariantGroups.set('mall', mall);

    // 3) RESTAURANT & CAFE BOOTHS
    const rest = new THREE.Group();
    const barCounter = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.1, 1.1), woodMat);
    barCounter.position.set(0, 0.55, -2.5);
    rest.add(barCounter);
    for (const bx of [-4.2, 3.8]) {
      const tbl = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.8, 1.4), woodMat);
      tbl.position.set(bx, 0.4, 2.2);
      rest.add(tbl);
    }
    rest.visible = false;
    this.group.add(rest);
    this.commercialVariantGroups.set('restaurant', rest);

    // 4) OFFICE / GOVERNMENT / SCHOOL / HOTEL PODIUM & CONFERENCE ROOM
    const gov = new THREE.Group();
    const confTable = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.82, 1.8), woodMat);
    confTable.position.set(0, 0.41, -1.5);
    const podium = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.25, 0.85), this.accentMat);
    podium.position.set(0, 0.62, -4.2);
    gov.add(confTable, podium);
    gov.visible = false;
    this.group.add(gov);
    this.commercialVariantGroups.set('office', gov);
  }

  private buildExteriorDropCourtyard(): void {
    // Fallback drop courtyard used ONLY for isolated underground/space interiors (hidden when anchored in the real city!)
    const courtyard = new THREE.Mesh(
      new THREE.BoxGeometry(46, 0.3, 42),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.92 })
    );
    courtyard.position.set(0, -0.22, 6);
    courtyard.receiveShadow = true;
    this.courtyardMesh = courtyard;
    this.group.add(courtyard);
  }

  public applyTheme(
    buildingType: InteriorBuildingType,
    ownedFurniture: string[],
    isOwnedHome: boolean,
    customWallHex?: string,
    layoutStyle?: HomeLayoutPreset
  ): void {
    this.activeBuildingType = buildingType;
    const palettes: Record<InteriorBuildingType, { wall: number; accent: number; floor: number }> = {
      house: { wall: 0xf6ead7, accent: 0xd97706, floor: 0xd8be99 },
      shop: { wall: 0xfef3c7, accent: 0xea580c, floor: 0xe5e7eb },
      hotel: { wall: 0xf5e6d3, accent: 0x92400e, floor: 0xd6bfa2 },
      office: { wall: 0xe2e8f0, accent: 0x2563eb, floor: 0xcbd5e1 },
      apartment: { wall: 0xf4e4d8, accent: 0x0f766e, floor: 0xd9c7b2 },
      hospital: { wall: 0xf8fafc, accent: 0xdc2626, floor: 0xe2e8f0 },
      police: { wall: 0xe5e7eb, accent: 0x1d4ed8, floor: 0x94a3b8 },
      government: { wall: 0xf7efe3, accent: 0xb45309, floor: 0xe2d5c3 },
      mall: { wall: 0xf5f3ff, accent: 0xbe185d, floor: 0xe2e8f0 },
      restaurant: { wall: 0xfef3c7, accent: 0xb45309, floor: 0xc4a484 },
      school: { wall: 0xf1f5f9, accent: 0x0284c7, floor: 0xdbeafe },
      space_station: { wall: 0x1e293b, accent: 0x22d3ee, floor: 0x334155 },
      ship_interior: { wall: 0xf0f9ff, accent: 0x0284c7, floor: 0xb07b47 },
      secret_lab: { wall: 0x1e293b, accent: 0xef4444, floor: 0x0f172a },
      alien_chamber: { wall: 0x0b1526, accent: 0x22d3ee, floor: 0x16243a },
      moon_archive: { wall: 0x27272a, accent: 0xf59e0b, floor: 0x3f3f46 },
    };
    const p = palettes[buildingType] || palettes.house;
    if (isOwnedHome && customWallHex) {
      this.wallMat.color.set(customWallHex);
    } else {
      this.wallMat.color.setHex(p.wall);
    }
    if (isOwnedHome && layoutStyle) {
      const accentByLayout: Record<HomeLayoutPreset, number> = {
        classic: 0xd97706,
        minimalist: 0x475569,
        royal: 0x9333ea,
        cyber: 0x06b6d4,
      };
      const floorByLayout: Record<HomeLayoutPreset, number> = {
        classic: 0xd8be99,
        minimalist: 0xe2e8f0,
        royal: 0xc4a484,
        cyber: 0x1e293b,
      };
      this.accentMat.color.setHex(accentByLayout[layoutStyle]);
      this.floorMat.color.setHex(floorByLayout[layoutStyle]);
    } else {
      this.accentMat.color.setHex(p.accent);
      this.floorMat.color.setHex(p.floor);
    }

    const isSpecialSecret =
      buildingType === 'secret_lab' || buildingType === 'alien_chamber' || buildingType === 'moon_archive';
    const isResidential = buildingType === 'house' || buildingType === 'apartment' || isOwnedHome;
    this.secretLabGroup.visible = buildingType === 'secret_lab';
    this.alienChamberGroup.visible = buildingType === 'alien_chamber';
    this.moonArchiveGroup.visible = buildingType === 'moon_archive';
    this.residentialExtrasGroup.visible = isResidential && !isSpecialSecret;

    this.commercialVariantGroups.forEach((grp, key) => {
      if (key === 'hospital') grp.visible = buildingType === 'hospital';
      else if (key === 'mall') grp.visible = buildingType === 'mall' || buildingType === 'shop';
      else if (key === 'restaurant') grp.visible = buildingType === 'restaurant';
      else if (key === 'office')
        grp.visible =
          buildingType === 'office' ||
          buildingType === 'government' ||
          buildingType === 'hotel' ||
          buildingType === 'police' ||
          buildingType === 'school';
      else grp.visible = false;
    });

    this.furnitureSlots.forEach((obj, id) => {
      if (isSpecialSecret) {
        obj.visible = false;
      } else if (isResidential) {
        obj.visible = isOwnedHome ? ownedFurniture.includes(id) : true;
      } else {
        // Commercial buildings show selective lounge furniture while showcasing commercial counters/kiosks
        obj.visible = id === 'furn_sofa' || id === 'furn_plant' || id === 'furn_tv';
      }
    });
  }

  public setTvChannelColor(hex: string): void {
    this.tvScreenMat.emissive.set(hex);
    this.tvScreenMat.emissiveIntensity = 0.85;
  }

  public setElevatorTargetFloor(floorNumber: 1 | 2 | 3): number {
    const y = floorNumber === 3 ? 8.4 : floorNumber === 2 ? 4.2 : 0;
    this.targetElevatorY = y;
    this.elevatorY = y;
    this.elevatorCabin.position.y = y;
    return y;
  }

  public toggleDoor(): boolean {
    this.doorOpen = !this.doorOpen;
    return this.doorOpen;
  }

  /**
   * Returns ALL solid 3D world-space AABB colliders for the active floor:
   * outer perimeter walls, interior room partitions, closed entrance door,
   * AND solid 3D furniture / commercial counters / rooftop penthouse structures!
   */
  public getWallCollidersForFloor(floorNumber: 1 | 2 | 3): ColliderAABB[] {
    const ox = this.originX;
    const oz = this.originZ;

    if (floorNumber === 3) {
      // Rooftop: keep North/East/West parapets, South side rails (center gap open), plus Penthouse & Water Tank colliders!
      return [
        { id: 'roof_n', minX: ox - 10.2, maxX: ox + 10.2, minZ: oz - 9.4, maxZ: oz - 8.7 },
        { id: 'roof_e', minX: ox + 9.7, maxX: ox + 10.4, minZ: oz - 9.2, maxZ: oz + 9.2 },
        { id: 'roof_w', minX: ox - 10.4, maxX: ox - 9.7, minZ: oz - 9.2, maxZ: oz + 9.2 },
        { id: 'roof_sl', minX: ox - 10.2, maxX: ox - 3.4, minZ: oz + 8.7, maxZ: oz + 9.4 },
        { id: 'roof_sr', minX: ox + 3.4, maxX: ox + 10.2, minZ: oz + 8.7, maxZ: oz + 9.4 },
        { id: 'roof_penthouse', minX: ox - 1.8, maxX: ox + 1.8, minZ: oz - 9.1, maxZ: oz - 5.7 },
        { id: 'roof_watertank', minX: ox + 5.6, maxX: ox + 8.0, minZ: oz - 7.7, maxZ: oz - 5.3 },
      ];
    }

    const walls: ColliderAABB[] = [
      { id: 'int_n', minX: ox - 10.2, maxX: ox + 10.2, minZ: oz - 9.4, maxZ: oz - 8.7 },
      { id: 'int_e', minX: ox + 9.7, maxX: ox + 10.4, minZ: oz - 9.2, maxZ: oz + 9.2 },
      { id: 'int_w', minX: ox - 10.4, maxX: ox - 9.7, minZ: oz - 9.2, maxZ: oz + 9.2 },
      { id: 'int_sl', minX: ox - 10.2, maxX: ox - 1.6, minZ: oz + 8.7, maxZ: oz + 9.4 },
      { id: 'int_sr', minX: ox + 1.6, maxX: ox + 10.2, minZ: oz + 8.7, maxZ: oz + 9.4 },
    ];

    if (floorNumber === 2) {
      // Floor 2 south wall + interior partition + solid Floor 2 furniture (bed & study desk)
      walls.push({ id: 'int_s2', minX: ox - 2.0, maxX: ox + 2.0, minZ: oz + 8.7, maxZ: oz + 9.4 });
      walls.push({ id: 'int_p2', minX: ox + 4.0, maxX: ox + 4.4, minZ: oz - 8.8, maxZ: oz - 2.8 });
      const bedObj = this.furnitureSlots.get('furn_bed');
      if (!bedObj || bedObj.visible) {
        walls.push({ id: 'furn_col_bed', minX: ox + 5.3, maxX: ox + 8.5, minZ: oz - 8.3, maxZ: oz - 4.7 });
      }
      // Floor 2 executive desk / workstation collider
      walls.push({ id: 'furn_col_f2_desk', minX: ox - 5.2, maxX: ox - 1.6, minZ: oz - 7.2, maxZ: oz - 5.4 });
    } else {
      walls.push({ id: 'int_p1', minX: ox - 4.4, maxX: ox - 4.0, minZ: oz - 8.8, maxZ: oz - 2.8 });
      if (!this.doorOpen) {
        walls.push({ id: 'int_door_closed', minX: ox - 1.6, maxX: ox + 1.6, minZ: oz + 8.75, maxZ: oz + 9.25 });
      }
      // Floor 1 Solid Furniture Colliders (prevents player from ever walking through sofas, tables, kitchens, or counters!)
      const sofaObj = this.furnitureSlots.get('furn_sofa');
      if (!sofaObj || sofaObj.visible) {
        walls.push({ id: 'furn_col_sofa', minX: ox - 7.3, maxX: ox - 5.9, minZ: oz - 0.2, maxZ: oz + 3.2 });
      }
      const tableObj = this.furnitureSlots.get('furn_table');
      if (!tableObj || tableObj.visible) {
        walls.push({ id: 'furn_col_table', minX: ox - 4.6, maxX: ox - 2.6, minZ: oz + 0.4, maxZ: oz + 2.6 });
      }
      const tvObj = this.furnitureSlots.get('furn_tv');
      if (!tvObj || tvObj.visible) {
        walls.push({ id: 'furn_col_tv', minX: ox - 9.5, maxX: ox - 8.3, minZ: oz - 0.4, maxZ: oz + 3.4 });
      }
      if (this.residentialExtrasGroup.visible) {
        // Kitchen island & fridge colliders
        walls.push({ id: 'furn_col_kitchen', minX: ox + 1.8, maxX: ox + 5.0, minZ: oz - 8.2, maxZ: oz - 6.4 });
        walls.push({ id: 'furn_col_fridge', minX: ox + 5.2, maxX: ox + 6.4, minZ: oz - 8.5, maxZ: oz - 7.2 });
      }
      // Commercial variant colliders (mall kiosks, restaurant bar, office conference table, hospital beds)
      if (this.commercialVariantGroups.get('mall')?.visible) {
        walls.push({ id: 'furn_col_kiosk_l', minX: ox - 5.0, maxX: ox - 2.0, minZ: oz - 2.0, maxZ: oz - 0.4 });
        walls.push({ id: 'furn_col_kiosk_r', minX: ox + 2.0, maxX: ox + 5.0, minZ: oz - 2.0, maxZ: oz - 0.4 });
      }
      if (this.commercialVariantGroups.get('restaurant')?.visible) {
        walls.push({ id: 'furn_col_bar', minX: ox - 2.9, maxX: ox + 2.9, minZ: oz - 3.1, maxZ: oz - 1.9 });
      }
      if (this.commercialVariantGroups.get('office')?.visible) {
        walls.push({ id: 'furn_col_conf', minX: ox - 2.3, maxX: ox + 2.3, minZ: oz - 2.5, maxZ: oz - 0.5 });
      }
      if (this.commercialVariantGroups.get('hospital')?.visible) {
        walls.push({ id: 'furn_col_hbed1', minX: ox - 6.3, maxX: ox - 4.7, minZ: oz - 4.5, maxZ: oz - 1.9 });
        walls.push({ id: 'furn_col_hbed2', minX: ox - 2.6, maxX: ox - 1.0, minZ: oz - 4.5, maxZ: oz - 1.9 });
      }
    }
    return walls;
  }

  public isNearElevator(localX: number, localZ: number): boolean {
    return Math.hypot(localX - 0, localZ - -6.5) < 3.4;
  }

  public isNearFrontDoor(localX: number, localZ: number, floorNumber: number): boolean {
    return floorNumber === 1 && Math.hypot(localX - 0, localZ - 8.2) < 3.2;
  }

  public update(dt: number): void {
    const targetAngle = this.doorOpen ? -Math.PI * 0.56 : 0;
    this.doorAngle += (targetAngle - this.doorAngle) * Math.min(1, dt * 8);
    this.doorPivot.rotation.y = this.doorAngle;

    this.elevatorY += (this.targetElevatorY - this.elevatorY) * Math.min(1, dt * 5);
    this.elevatorCabin.position.y = this.elevatorY;
  }

  public dispose(): void {
    this.group.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      if (Array.isArray(m.material)) {
        m.material.forEach((mat) => mat.dispose());
      } else if (m.material) {
        m.material.dispose();
      }
    });
  }
}

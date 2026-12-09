import * as THREE from 'three';
import { ColliderAABB, InteriorBuildingType } from './types';

export const INTERIOR_ORIGIN_X = 0;
export const INTERIOR_ORIGIN_Y = 0;
export const INTERIOR_ORIGIN_Z = -1400;

export class MultiFloorInteriorSystem {
  public readonly group = new THREE.Group();
  private doorPivot = new THREE.Group();
  private elevatorCabin = new THREE.Group();
  private furnitureSlots = new Map<string, THREE.Object3D>();
  private accentMeshes: THREE.Mesh[] = [];
  private wallMat: THREE.MeshStandardMaterial;
  private accentMat: THREE.MeshStandardMaterial;
  private floorMat: THREE.MeshStandardMaterial;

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

    this.buildStructure();
    this.buildStaircases();
    this.buildElevator();
    this.buildInteriorFurnishings();
    this.buildRooftopDeck();
    this.buildExteriorDropCourtyard();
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

    // Exterior Walls for Floor 1 & Floor 2 (height 8.4m)
    const northWall = new THREE.Mesh(new THREE.BoxGeometry(20, 8.4, 0.45), this.wallMat);
    northWall.position.set(0, 4.2, -9.0);
    this.group.add(northWall);

    const eastWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 8.4, 18), this.wallMat);
    eastWall.position.set(10.0, 4.2, 0);
    this.group.add(eastWall);

    const westWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 8.4, 18), this.wallMat);
    westWall.position.set(-10.0, 4.2, 0);
    this.group.add(westWall);

    // South wall split around entrance doorway (x in -1.6..1.6, y in 0..3.0)
    const southLeft = new THREE.Mesh(new THREE.BoxGeometry(8.4, 8.4, 0.45), this.wallMat);
    southLeft.position.set(-5.8, 4.2, 9.0);
    this.group.add(southLeft);

    const southRight = new THREE.Mesh(new THREE.BoxGeometry(8.4, 8.4, 0.45), this.wallMat);
    southRight.position.set(5.8, 4.2, 9.0);
    this.group.add(southRight);

    const southHeader = new THREE.Mesh(new THREE.BoxGeometry(3.2, 5.4, 0.45), this.wallMat);
    southHeader.position.set(0, 5.7, 9.0);
    this.group.add(southHeader);

    // Large architectural windows on East, West, and South upper floor
    for (const wz of [-4, 4]) {
      const winE = new THREE.Mesh(new THREE.BoxGeometry(0.52, 2.2, 3.6), glassMat);
      winE.position.set(10.0, 6.2, wz);
      this.group.add(winE);
      const winW = new THREE.Mesh(new THREE.BoxGeometry(0.52, 2.2, 3.6), glassMat);
      winW.position.set(-10.0, 6.2, wz);
      this.group.add(winW);
    }
    const winS = new THREE.Mesh(new THREE.BoxGeometry(5.5, 2.2, 0.52), glassMat);
    winS.position.set(0, 6.2, 9.0);
    this.group.add(winS);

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

    // Floor 1: Smart TV / Information Display
    const tv = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.45, 0.14), screenMat);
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

  private buildExteriorDropCourtyard(): void {
    // Ground courtyard surrounding the 3-story building so jumping off the rooftop lands on real 3D pavement below!
    const courtyard = new THREE.Mesh(
      new THREE.BoxGeometry(46, 0.3, 42),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.92 })
    );
    courtyard.position.set(0, -0.22, 6);
    courtyard.receiveShadow = true;
    this.group.add(courtyard);
  }

  public applyTheme(buildingType: InteriorBuildingType, ownedFurniture: string[], isOwnedHome: boolean): void {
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
      space_station: { wall: 0x1e293b, accent: 0x22d3ee, floor: 0x334155 },
      ship_interior: { wall: 0xf0f9ff, accent: 0x0284c7, floor: 0xb07b47 },
    };
    const p = palettes[buildingType] || palettes.house;
    this.wallMat.color.setHex(p.wall);
    this.accentMat.color.setHex(p.accent);
    this.floorMat.color.setHex(p.floor);

    this.furnitureSlots.forEach((obj, id) => {
      obj.visible = isOwnedHome ? ownedFurniture.includes(id) : true;
    });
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

  public getWallCollidersForFloor(floorNumber: 1 | 2 | 3): ColliderAABB[] {
    const ox = INTERIOR_ORIGIN_X;
    const oz = INTERIOR_ORIGIN_Z;

    if (floorNumber === 3) {
      // Rooftop: keep North/East/West walls & South side rails, leaving center South gap (x in -3.4..3.4) open to jump off!
      return [
        { id: 'roof_n', minX: ox - 10.2, maxX: ox + 10.2, minZ: oz - 9.4, maxZ: oz - 8.7 },
        { id: 'roof_e', minX: ox + 9.7, maxX: ox + 10.4, minZ: oz - 9.2, maxZ: oz + 9.2 },
        { id: 'roof_w', minX: ox - 10.4, maxX: ox - 9.7, minZ: oz - 9.2, maxZ: oz + 9.2 },
        { id: 'roof_sl', minX: ox - 10.2, maxX: ox - 3.4, minZ: oz + 8.7, maxZ: oz + 9.4 },
        { id: 'roof_sr', minX: ox + 3.4, maxX: ox + 10.2, minZ: oz + 8.7, maxZ: oz + 9.4 },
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
      // Floor 2 south wall is solid across doorway
      walls.push({ id: 'int_s2', minX: ox - 2.0, maxX: ox + 2.0, minZ: oz + 8.7, maxZ: oz + 9.4 });
      walls.push({ id: 'int_p2', minX: ox + 4.0, maxX: ox + 4.4, minZ: oz - 8.8, maxZ: oz - 2.8 });
    } else {
      walls.push({ id: 'int_p1', minX: ox - 4.4, maxX: ox - 4.0, minZ: oz - 8.8, maxZ: oz - 2.8 });
      if (!this.doorOpen) {
        walls.push({ id: 'int_door_closed', minX: ox - 1.6, maxX: ox + 1.6, minZ: oz + 8.75, maxZ: oz + 9.25 });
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
}

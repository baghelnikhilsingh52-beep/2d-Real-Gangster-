import * as THREE from 'three';
import { AgeGroup, CharacterAppearance, LandmarkDef, VehicleType } from './types';
import { ProceduralTextureSet } from './textures';

export interface ArticulatedCharacter {
  group: THREE.Group;
  bodyRoot: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  headGroup: THREE.Group;
}

export interface CompositeVehicle {
  group: THREE.Group;
  chassisGroup: THREE.Group; // Pitch/roll suspension & aircraft banking
  wheels: THREE.Object3D[];
  bodyMeshes: THREE.Mesh[];
  headlights: THREE.Mesh[];
  sirenRed?: THREE.Mesh;
  sirenBlue?: THREE.Mesh;
  mainRotor?: THREE.Object3D;
  tailRotor?: THREE.Object3D;
  thrusterFlame?: THREE.Mesh;
  spotlightCone?: THREE.Mesh;
  radius: number;
  seatHeight: number;
}

function addContactShadow(
  parent: THREE.Group,
  textures: ProceduralTextureSet,
  rx: number,
  rz: number
) {
  const mat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const geo = new THREE.PlaneGeometry(rx * 2, rz * 2);
  geo.rotateX(-Math.PI / 2);
  const shadow = new THREE.Mesh(geo, mat);
  shadow.position.y = 0.025;
  parent.add(shadow);
}

export function createCharacterModel(
  appearance: CharacterAppearance,
  textures: ProceduralTextureSet,
  ageGroup: AgeGroup = 'adult'
): ArticulatedCharacter {
  const group = new THREE.Group();
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  const ageScale = ageGroup === 'youth' ? 0.91 : ageGroup === 'elder' ? 0.96 : 1.0;
  bodyRoot.scale.setScalar(ageScale);

  addContactShadow(group, textures, 0.55 * ageScale, 0.55 * ageScale);

  const skinMat = new THREE.MeshStandardMaterial({
    color: appearance.skinTone,
    roughness: 0.68,
    metalness: 0.02,
  });
  const primaryMat = new THREE.MeshStandardMaterial({
    color: appearance.primaryColor,
    roughness: 0.78,
    metalness: 0.05,
  });
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: appearance.secondaryColor,
    roughness: 0.72,
    metalness: 0.08,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: appearance.shoeColor,
    roughness: 0.5,
    metalness: 0.15,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: ageGroup === 'elder' ? '#cbd5e1' : appearance.hairColor,
    roughness: 0.85,
    metalness: 0.05,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: '#e6b84c',
    roughness: 0.22,
    metalness: 0.88,
  });

  const isFemale = appearance.gender === 'female';
  const torsoW = isFemale ? 0.44 : 0.52;
  const torsoD = isFemale ? 0.26 : 0.29;

  // Legs (pivoted at hips y = 0.84)
  const makeLeg = (xOff: number) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(xOff, 0.84, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.7, 0.18), secondaryMat);
    upper.position.y = -0.35;
    upper.castShadow = true;
    legGroup.add(upper);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.28), shoeMat);
    shoe.position.set(0, -0.77, 0.05);
    shoe.castShadow = true;
    legGroup.add(shoe);
    return legGroup;
  };

  const leftLeg = makeLeg(-0.13);
  const rightLeg = makeLeg(0.13);
  bodyRoot.add(leftLeg, rightLeg);

  const hipH = appearance.outfitId === 'banarasi_silk' || appearance.outfitId === 'kurta_saffron' ? 0.34 : 0.2;
  const hips = new THREE.Mesh(
    new THREE.BoxGeometry(torsoW * 1.02, hipH, torsoD * 1.04),
    appearance.outfitId === 'banarasi_silk' || appearance.outfitId === 'kurta_saffron'
      ? primaryMat
      : secondaryMat
  );
  hips.position.y = 0.88;
  hips.castShadow = true;
  bodyRoot.add(hips);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(torsoW, 0.58, torsoD), primaryMat);
  torso.position.y = 1.24;
  torso.castShadow = true;
  bodyRoot.add(torso);

  // Decorative Dupatta / Scarf / Lapel trim on front chest
  const trim = new THREE.Mesh(new THREE.BoxGeometry(torsoW * 0.26, 0.56, 0.05), secondaryMat);
  trim.position.set(isFemale ? 0.08 : 0, 1.24, torsoD / 2 + 0.015);
  bodyRoot.add(trim);

  if (appearance.accessory === 'gold_chain') {
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 8, 16), metalMat);
    chain.position.set(0, 1.46, 0.12);
    chain.rotation.x = Math.PI * 0.35;
    bodyRoot.add(chain);
  }

  const makeArm = (xOff: number, withWatch: boolean) => {
    const armGroup = new THREE.Group();
    armGroup.position.set(xOff, 1.48, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.44, 0.16), primaryMat);
    sleeve.position.y = -0.22;
    sleeve.castShadow = true;
    armGroup.add(sleeve);

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 0.13), skinMat);
    hand.position.y = -0.5;
    armGroup.add(hand);

    if (withWatch) {
      const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 10), metalMat);
      watch.position.y = -0.43;
      armGroup.add(watch);
    }
    return armGroup;
  };

  const leftArm = makeArm(-(torsoW / 2 + 0.09), appearance.accessory === 'watch');
  const rightArm = makeArm(torsoW / 2 + 0.09, false);
  bodyRoot.add(leftArm, rightArm);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.68, 0);
  bodyRoot.add(headGroup);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.32, 0.3), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  if (appearance.hairStyle === 'turban') {
    const turbanMat = new THREE.MeshStandardMaterial({
      color: appearance.primaryColor,
      roughness: 0.72,
    });
    const pagdi = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.19, 0.18, 12), turbanMat);
    pagdi.position.y = 0.16;
    headGroup.add(pagdi);
    const crest = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), metalMat);
    crest.position.set(0, 0.24, 0.13);
    headGroup.add(crest);
  } else {
    const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.32), hairMat);
    hairTop.position.set(0, 0.15, -0.01);
    headGroup.add(hairTop);

    if (appearance.hairStyle === 'bun') {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), hairMat);
      bun.position.set(0, 0.12, -0.19);
      headGroup.add(bun);
    } else if (appearance.hairStyle === 'braid' || appearance.hairStyle === 'wavy') {
      const backHair = new THREE.Mesh(
        new THREE.BoxGeometry(appearance.hairStyle === 'braid' ? 0.12 : 0.3, 0.36, 0.1),
        hairMat
      );
      backHair.position.set(0, -0.04, -0.17);
      headGroup.add(backHair);
    }
  }

  const eyeMat = new THREE.MeshStandardMaterial({ color: '#111111', roughness: 0.2, metalness: 0.4 });
  if (appearance.accessory === 'sunglasses') {
    const shades = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.07, 0.05), eyeMat);
    shades.position.set(0, 0.03, 0.155);
    headGroup.add(shades);
  } else {
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.03), eyeMat);
    eyeL.position.set(-0.07, 0.03, 0.15);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.07;
    headGroup.add(eyeL, eyeR);
  }

  return { group, bodyRoot, leftLeg, rightLeg, leftArm, rightArm, headGroup };
}

export function createVehicleModel(
  type: VehicleType,
  paintHex: string,
  textures: ProceduralTextureSet
): CompositeVehicle {
  const group = new THREE.Group();
  const chassisGroup = new THREE.Group();
  group.add(chassisGroup);

  const wheels: THREE.Object3D[] = [];
  const bodyMeshes: THREE.Mesh[] = [];
  const headlights: THREE.Mesh[] = [];

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: paintHex,
    roughness: 0.28,
    metalness: 0.38,
    clearcoat: 0.72,
    clearcoatRoughness: 0.18,
  });
  const yellowMat = new THREE.MeshStandardMaterial({ color: '#f2b705', roughness: 0.4, metalness: 0.15 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: '#24272c', roughness: 0.55, metalness: 0.72 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: 0.16, metalness: 0.92 });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#1b1d20', roughness: 0.9, metalness: 0.05 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#93c5fd',
    roughness: 0.12,
    metalness: 0.12,
    transparent: true,
    opacity: 0.62,
  });
  const lampMat = new THREE.MeshStandardMaterial({
    color: '#fff7d6',
    emissive: '#ffdf85',
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: '#dc2626',
    emissive: '#ef4444',
    emissiveIntensity: 0.65,
    roughness: 0.25,
  });

  const makeWheel = (x: number, y: number, z: number, r: number, w: number) => {
    const wg = new THREE.Group();
    wg.position.set(x, y, z);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 14), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.52, r * 0.52, w + 0.03, 10), chromeMat);
    hub.rotation.z = Math.PI / 2;
    wg.add(tire, hub);
    group.add(wg);
    wheels.push(wg);
  };

  let radius = 2.05;
  let seatHeight = 1.05;
  let sirenRed: THREE.Mesh | undefined;
  let sirenBlue: THREE.Mesh | undefined;
  let mainRotor: THREE.Object3D | undefined;
  let tailRotor: THREE.Object3D | undefined;
  let thrusterFlame: THREE.Mesh | undefined;
  let spotlightCone: THREE.Mesh | undefined;

  if (type === 'autorickshaw') {
    radius = 1.65;
    seatHeight = 1.0;
    addContactShadow(group, textures, 1.3, 1.85);

    const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.72, 2.55), paintMat);
    lowerHull.position.set(0, 0.64, -0.05);
    lowerHull.castShadow = true;
    bodyMeshes.push(lowerHull);
    chassisGroup.add(lowerHull);

    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.82, 0.75), paintMat);
    nose.position.set(0, 0.72, 1.25);
    nose.castShadow = true;
    bodyMeshes.push(nose);
    chassisGroup.add(nose);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.16, 2.6), yellowMat);
    stripe.position.set(0, 0.96, -0.05);
    chassisGroup.add(stripe);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.28, 2.45), yellowMat);
    canopy.position.set(0, 1.98, -0.15);
    canopy.castShadow = true;
    chassisGroup.add(canopy);

    const pillarGeo = new THREE.CylinderGeometry(0.04, 0.04, 1.02, 8);
    [
      [-0.68, 1.46, 0.95],
      [0.68, 1.46, 0.95],
      [-0.68, 1.46, -1.25],
      [0.68, 1.46, -1.25],
    ].forEach(([px, py, pz]) => {
      const p = new THREE.Mesh(pillarGeo, darkMetal);
      p.position.set(px, py, pz);
      chassisGroup.add(p);
    });

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.62, 0.06), glassMat);
    windshield.position.set(0, 1.48, 1.15);
    windshield.rotation.x = -0.18;
    chassisGroup.add(windshield);

    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.35, 0.55), darkMetal);
    bench.position.set(0, 0.95, -0.78);
    chassisGroup.add(bench);

    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 12), lampMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(0, 0.88, 1.65);
    headlights.push(hl);
    chassisGroup.add(hl);

    makeWheel(0, 0.3, 1.32, 0.3, 0.22);
    makeWheel(-0.74, 0.3, -0.95, 0.3, 0.22);
    makeWheel(0.74, 0.3, -0.95, 0.3, 0.22);
  } else if (type === 'bicycle') {
    radius = 1.05;
    seatHeight = 0.95;
    addContactShadow(group, textures, 0.5, 1.15);

    const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.05, 8), paintMat);
    topBar.rotation.x = Math.PI / 2;
    topBar.position.set(0, 0.82, 0.05);
    bodyMeshes.push(topBar);
    chassisGroup.add(topBar);

    const seatTube = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.68, 8), paintMat);
    seatTube.position.set(0, 0.62, -0.22);
    seatTube.rotation.x = 0.22;
    chassisGroup.add(seatTube);

    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.78, 8), chromeMat);
    fork.position.set(0, 0.64, 0.58);
    fork.rotation.x = -0.25;
    chassisGroup.add(fork);

    const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.68, 8), chromeMat);
    handleBar.rotation.z = Math.PI / 2;
    handleBar.position.set(0, 1.04, 0.52);
    chassisGroup.add(handleBar);

    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.34), darkMetal);
    saddle.position.set(0, 0.96, -0.28);
    chassisGroup.add(saddle);

    const basket = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.24), darkMetal);
    basket.position.set(0, 0.92, 0.72);
    chassisGroup.add(basket);

    makeWheel(0, 0.36, 0.74, 0.36, 0.07);
    makeWheel(0, 0.36, -0.72, 0.36, 0.07);
  } else if (type === 'scooter' || type === 'motorcycle' || type === 'police_moto') {
    const isPoliceMoto = type === 'police_moto';
    radius = 1.25;
    seatHeight = 0.95;
    addContactShadow(group, textures, 0.7, 1.35);

    const bikeMat = isPoliceMoto
      ? new THREE.MeshPhysicalMaterial({ color: '#f8fafc', roughness: 0.25, metalness: 0.3, clearcoat: 0.7 })
      : paintMat;

    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(type === 'scooter' ? 0.58 : 0.44, 0.48, 1.75),
      bikeMat
    );
    frame.position.set(0, 0.62, 0);
    frame.castShadow = true;
    bodyMeshes.push(frame);
    chassisGroup.add(frame);

    const shield = new THREE.Mesh(
      new THREE.BoxGeometry(type === 'scooter' ? 0.62 : 0.42, 0.74, 0.22),
      bikeMat
    );
    shield.position.set(0, 0.86, 0.72);
    shield.rotation.x = -0.22;
    bodyMeshes.push(shield);
    chassisGroup.add(shield);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.82), darkMetal);
    seat.position.set(0, 0.92, -0.22);
    chassisGroup.add(seat);

    const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.84, 8), chromeMat);
    handleBar.rotation.z = Math.PI / 2;
    handleBar.position.set(0, 1.18, 0.64);
    chassisGroup.add(handleBar);

    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), lampMat);
    hl.position.set(0, 1.05, 0.88);
    headlights.push(hl);
    chassisGroup.add(hl);

    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.95, 10), chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(0.28, 0.42, -0.45);
    chassisGroup.add(exhaust);

    if (isPoliceMoto) {
      const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.38, 0.06), glassMat);
      windshield.position.set(0, 1.32, 0.72);
      windshield.rotation.x = -0.25;
      chassisGroup.add(windshield);

      sirenRed = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.14, 0.16),
        new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 1.8 })
      );
      sirenRed.position.set(-0.22, 1.16, -0.78);
      sirenBlue = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.14, 0.16),
        new THREE.MeshStandardMaterial({ color: '#3b82f6', emissive: '#3b82f6', emissiveIntensity: 1.8 })
      );
      sirenBlue.position.set(0.22, 1.16, -0.78);
      chassisGroup.add(sirenRed, sirenBlue);
    }

    const wr = type === 'scooter' ? 0.28 : 0.36;
    makeWheel(0, wr, 0.82, wr, 0.16);
    makeWheel(0, wr, -0.78, wr, 0.18);
  } else if (type === 'truck' || type === 'dump_truck') {
    const isDumper = type === 'dump_truck';
    radius = isDumper ? 3.0 : 2.8;
    seatHeight = 1.75;
    addContactShadow(group, textures, 1.95, 3.7);

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.45, 6.4), darkMetal);
    chassis.position.set(0, 0.68, 0);
    chassisGroup.add(chassis);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.95, 2.05), paintMat);
    cab.position.set(0, 1.8, 2.1);
    cab.castShadow = true;
    bodyMeshes.push(cab);
    chassisGroup.add(cab);

    const crown = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.32, 2.15), isDumper ? darkMetal : yellowMat);
    crown.position.set(0, 2.86, 2.1);
    chassisGroup.add(crown);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.72, 0.08), glassMat);
    windshield.position.set(0, 2.08, 3.14);
    chassisGroup.add(windshield);

    if (isDumper) {
      // Steel ribbed quarry dumper bed + gravel load
      const bedMat = new THREE.MeshStandardMaterial({ color: '#ca8a04', roughness: 0.62, metalness: 0.45 });
      const bed = new THREE.Mesh(new THREE.BoxGeometry(2.65, 1.65, 4.15), bedMat);
      bed.position.set(0, 1.78, -1.15);
      bed.castShadow = true;
      chassisGroup.add(bed);

      const load = new THREE.Mesh(
        new THREE.ConeGeometry(1.45, 0.85, 5),
        new THREE.MeshStandardMaterial({ color: '#78716c', roughness: 0.95 })
      );
      load.position.set(0, 2.75, -1.15);
      load.scale.set(0.85, 1, 1.45);
      chassisGroup.add(load);
    } else {
      const cargoMat = new THREE.MeshStandardMaterial({ color: '#9c4221', roughness: 0.76, metalness: 0.08 });
      const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.42, 2.15, 3.9), cargoMat);
      cargo.position.set(0, 1.92, -1.08);
      cargo.castShadow = true;
      chassisGroup.add(cargo);

      const trimStrip = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.24, 3.94), yellowMat);
      trimStrip.position.set(0, 1.4, -1.08);
      chassisGroup.add(trimStrip);
    }

    [-0.82, 0.82].forEach((hx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.12), lampMat);
      hl.position.set(hx, 1.1, 3.14);
      headlights.push(hl);
      chassisGroup.add(hl);
    });

    const wr = isDumper ? 0.6 : 0.52;
    makeWheel(-1.22, wr, 2.1, wr, 0.36);
    makeWheel(1.22, wr, 2.1, wr, 0.36);
    makeWheel(-1.24, wr, -1.85, wr, 0.44);
    makeWheel(1.24, wr, -1.85, wr, 0.44);
  } else if (type === 'bus') {
    radius = 3.15;
    seatHeight = 1.65;
    addContactShadow(group, textures, 1.9, 4.1);

    const body = new THREE.Mesh(new THREE.BoxGeometry(2.45, 2.45, 7.2), paintMat);
    body.position.set(0, 1.85, 0);
    body.castShadow = true;
    bodyMeshes.push(body);
    chassisGroup.add(body);

    const creamStripe = new THREE.Mesh(
      new THREE.BoxGeometry(2.49, 0.42, 7.24),
      new THREE.MeshStandardMaterial({ color: '#f3e5c8', roughness: 0.45 })
    );
    creamStripe.position.set(0, 1.45, 0);
    chassisGroup.add(creamStripe);

    const winBand = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.82, 6.5), glassMat);
    winBand.position.set(0, 2.25, 0.15);
    chassisGroup.add(winBand);

    [-0.86, 0.86].forEach((hx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.24, 0.1), lampMat);
      hl.position.set(hx, 1.0, 3.62);
      headlights.push(hl);
      chassisGroup.add(hl);
    });

    makeWheel(-1.22, 0.5, 2.35, 0.5, 0.34);
    makeWheel(1.22, 0.5, 2.35, 0.5, 0.34);
    makeWheel(-1.22, 0.5, -2.35, 0.5, 0.36);
    makeWheel(1.22, 0.5, -2.35, 0.5, 0.36);
  } else if (type === 'tractor') {
    radius = 2.05;
    seatHeight = 1.45;
    addContactShadow(group, textures, 1.45, 2.2);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.92, 2.2), paintMat);
    hood.position.set(0, 1.15, 0.72);
    hood.castShadow = true;
    bodyMeshes.push(hood);
    chassisGroup.add(hood);

    const rearAxle = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.55, 1.25), darkMetal);
    rearAxle.position.set(0, 0.9, -0.85);
    chassisGroup.add(rearAxle);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.14, 1.6), yellowMat);
    canopy.position.set(0, 2.35, -0.65);
    chassisGroup.add(canopy);

    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.1, 8), darkMetal);
    stack.position.set(0.45, 1.95, 1.25);
    chassisGroup.add(stack);

    [-0.5, 0.5].forEach((hx) => {
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), lampMat);
      hl.position.set(hx, 1.15, 1.85);
      headlights.push(hl);
      chassisGroup.add(hl);
    });

    makeWheel(-0.75, 0.4, 1.45, 0.4, 0.24);
    makeWheel(0.75, 0.4, 1.45, 0.4, 0.24);
    makeWheel(-0.98, 0.72, -0.88, 0.72, 0.42);
    makeWheel(0.98, 0.72, -0.88, 0.72, 0.42);
  } else if (type === 'suv') {
    radius = 2.35;
    seatHeight = 1.3;
    addContactShadow(group, textures, 1.55, 2.75);

    const lower = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.78, 4.65), paintMat);
    lower.position.set(0, 0.84, 0);
    lower.castShadow = true;
    bodyMeshes.push(lower);
    chassisGroup.add(lower);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.82, 2.95), paintMat);
    cabin.position.set(0, 1.58, -0.45);
    cabin.castShadow = true;
    bodyMeshes.push(cabin);
    chassisGroup.add(cabin);

    const rack = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.1, 2.5), darkMetal);
    rack.position.set(0, 2.06, -0.45);
    chassisGroup.add(rack);

    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.62, 0.08), glassMat);
    frontGlass.position.set(0, 1.54, 1.04);
    frontGlass.rotation.x = -0.18;
    chassisGroup.add(frontGlass);

    // Rear-mounted spare tire
    const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.24, 12), tireMat);
    spare.rotation.x = Math.PI / 2;
    spare.position.set(0, 1.15, -2.42);
    chassisGroup.add(spare);

    [-0.78, 0.78].forEach((hx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.1), lampMat);
      hl.position.set(hx, 0.94, 2.34);
      headlights.push(hl);
      chassisGroup.add(hl);
    });

    makeWheel(-1.08, 0.46, 1.48, 0.46, 0.32);
    makeWheel(1.08, 0.46, 1.48, 0.46, 0.32);
    makeWheel(-1.08, 0.46, -1.48, 0.46, 0.32);
    makeWheel(1.08, 0.46, -1.48, 0.46, 0.32);
  } else if (type === 'sports_car' || type === 'supercar' || type === 'rocket_car') {
    const isSuper = type === 'supercar';
    const isRocket = type === 'rocket_car';
    radius = 2.25;
    seatHeight = 0.92;
    addContactShadow(group, textures, 1.55, 2.75);

    const hullLen = isRocket ? 5.1 : isSuper ? 4.7 : 4.45;
    const lower = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.52, hullLen), paintMat);
    lower.position.set(0, 0.56, 0);
    lower.castShadow = true;
    bodyMeshes.push(lower);
    chassisGroup.add(lower);

    // Wedge aero nose
    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.34, 1.1), paintMat);
    nose.position.set(0, 0.48, hullLen * 0.48);
    nose.rotation.x = 0.22;
    bodyMeshes.push(nose);
    chassisGroup.add(nose);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.48, 2.05), glassMat);
    canopy.position.set(0, 1.0, -0.15);
    chassisGroup.add(canopy);

    // Rear aerodynamic spoiler wing
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.1, 0.42), darkMetal);
    wing.position.set(0, 1.18, -hullLen * 0.44);
    chassisGroup.add(wing);
    [-0.78, 0.78].forEach((sx) => {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.22), darkMetal);
      strut.position.set(sx, 0.96, -hullLen * 0.44);
      chassisGroup.add(strut);
    });

    if (isRocket) {
      // Swept futuristic interceptor side fins + dorsal jet turbine + glowing plasma exhaust cone
      [-1.18, 1.18].forEach((fx) => {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.55, 2.4), chromeMat);
        fin.position.set(fx, 0.75, -0.8);
        fin.rotation.z = fx > 0 ? -0.35 : 0.35;
        chassisGroup.add(fin);
      });
      const turbine = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 1.4, 12), darkMetal);
      turbine.rotation.x = Math.PI / 2;
      turbine.position.set(0, 0.92, -hullLen * 0.42);
      chassisGroup.add(turbine);

      thrusterFlame = new THREE.Mesh(
        new THREE.ConeGeometry(0.42, 2.6, 12),
        new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.85 })
      );
      thrusterFlame.rotation.x = -Math.PI / 2;
      thrusterFlame.position.set(0, 0.92, -hullLen * 0.5 - 1.3);
      thrusterFlame.visible = false;
      chassisGroup.add(thrusterFlame);
    }

    [-0.72, 0.72].forEach((hx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.12), lampMat);
      hl.position.set(hx, 0.62, hullLen * 0.5 + 0.04);
      headlights.push(hl);
      chassisGroup.add(hl);

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.08), tailMat);
      tl.position.set(hx, 0.68, -hullLen * 0.5 - 0.02);
      chassisGroup.add(tl);
    });

    makeWheel(-1.04, 0.36, 1.48, 0.36, 0.3);
    makeWheel(1.04, 0.36, 1.48, 0.36, 0.3);
    makeWheel(-1.06, 0.38, -1.52, 0.38, 0.34);
    makeWheel(1.06, 0.38, -1.52, 0.38, 0.34);
  } else if (type === 'helicopter' || type === 'police_heli') {
    const isPolHeli = type === 'police_heli';
    radius = 3.2;
    seatHeight = 1.4;
    addContactShadow(group, textures, 2.6, 4.2);

    const heliMat = isPolHeli
      ? new THREE.MeshPhysicalMaterial({ color: '#1e293b', roughness: 0.28, metalness: 0.4, clearcoat: 0.7 })
      : paintMat;

    // Fuselage cabin + bubble cockpit
    const fuselage = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.65, 4.4), heliMat);
    fuselage.position.set(0, 1.65, 0.3);
    fuselage.castShadow = true;
    bodyMeshes.push(fuselage);
    chassisGroup.add(fuselage);

    const noseGlass = new THREE.Mesh(new THREE.SphereGeometry(1.18, 12, 10), glassMat);
    noseGlass.scale.set(0.88, 0.72, 1.15);
    noseGlass.position.set(0, 1.55, 2.25);
    chassisGroup.add(noseGlass);

    // Tail boom & vertical stabilizer
    const boom = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.52, 4.6), heliMat);
    boom.position.set(0, 1.95, -3.9);
    chassisGroup.add(boom);

    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.45, 0.95), isPolHeli ? chromeMat : yellowMat);
    tailFin.position.set(0, 2.35, -6.0);
    chassisGroup.add(tailFin);

    // Landing skids
    [-1.15, 1.15].forEach((sx) => {
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 4.2, 8), darkMetal);
      skid.rotation.x = Math.PI / 2;
      skid.position.set(sx, 0.14, 0.25);
      chassisGroup.add(skid);
      [-1.0, 1.1].forEach((sz) => {
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.95, 8), darkMetal);
        strut.position.set(sx * 0.82, 0.6, sz);
        strut.rotation.z = sx > 0 ? 0.3 : -0.3;
        chassisGroup.add(strut);
      });
    });

    // Animated Main Rotor Hub + 2 Long Blades
    mainRotor = new THREE.Group();
    mainRotor.position.set(0, 2.95, 0.2);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.6, 10), darkMetal);
    mast.position.y = -0.25;
    const bladeA = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.06, 0.34), darkMetal);
    const bladeB = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 9.6), darkMetal);
    mainRotor.add(mast, bladeA, bladeB);
    chassisGroup.add(mainRotor);

    // Animated Tail Rotor
    tailRotor = new THREE.Group();
    tailRotor.position.set(0.32, 2.35, -6.0);
    const tBlade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.55, 0.16), yellowMat);
    tailRotor.add(tBlade);
    chassisGroup.add(tailRotor);

    if (isPolHeli) {
      sirenRed = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 8, 8),
        new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 2.0 })
      );
      sirenRed.position.set(-0.9, 1.0, 1.6);
      sirenBlue = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 8, 8),
        new THREE.MeshStandardMaterial({ color: '#3b82f6', emissive: '#3b82f6', emissiveIntensity: 2.0 })
      );
      sirenBlue.position.set(0.9, 1.0, 1.6);
      chassisGroup.add(sirenRed, sirenBlue);

      // Searchlight beam cone underneath police helicopter
      spotlightCone = new THREE.Mesh(
        new THREE.ConeGeometry(4.5, 22, 16, 1, true),
        new THREE.MeshBasicMaterial({
          color: '#fef08a',
          transparent: true,
          opacity: 0.16,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      spotlightCone.position.set(0, -10.5, 1.8);
      chassisGroup.add(spotlightCone);
    }
  } else if (type === 'private_plane' || type === 'airliner') {
    const isBig = type === 'airliner';
    radius = isBig ? 6.2 : 3.8;
    seatHeight = isBig ? 2.4 : 1.4;
    addContactShadow(group, textures, isBig ? 6.5 : 3.8, isBig ? 8.2 : 4.8);

    const len = isBig ? 16.5 : 8.6;
    const rad = isBig ? 1.55 : 0.78;
    const wingSpan = isBig ? 16.5 : 9.6;

    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad * 0.92, len, 14), paintMat);
    fuselage.rotation.x = Math.PI / 2;
    fuselage.position.set(0, rad + 0.7, 0);
    fuselage.castShadow = true;
    bodyMeshes.push(fuselage);
    chassisGroup.add(fuselage);

    const noseCone = new THREE.Mesh(new THREE.ConeGeometry(rad, isBig ? 3.2 : 1.8, 14), paintMat);
    noseCone.rotation.x = Math.PI / 2;
    noseCone.position.set(0, rad + 0.7, len * 0.5 + (isBig ? 1.5 : 0.85));
    chassisGroup.add(noseCone);

    const cockpit = new THREE.Mesh(new THREE.BoxGeometry(rad * 1.4, rad * 0.65, isBig ? 2.1 : 1.3), glassMat);
    cockpit.position.set(0, rad + 1.25, len * 0.36);
    chassisGroup.add(cockpit);

    // Swept main wings
    const wing = new THREE.Mesh(
      new THREE.BoxGeometry(wingSpan, isBig ? 0.35 : 0.18, isBig ? 3.2 : 1.65),
      chromeMat
    );
    wing.position.set(0, rad + 0.45, 0.2);
    wing.castShadow = true;
    chassisGroup.add(wing);

    // Twin jet engine nacelles
    const engOff = isBig ? 4.2 : 1.9;
    [-engOff, engOff].forEach((ex) => {
      const eng = new THREE.Mesh(
        new THREE.CylinderGeometry(isBig ? 0.58 : 0.28, isBig ? 0.52 : 0.24, isBig ? 2.6 : 1.35, 10),
        darkMetal
      );
      eng.rotation.x = Math.PI / 2;
      eng.position.set(ex, rad + 0.05, isBig ? 0.6 : -2.2);
      chassisGroup.add(eng);
    });

    // Vertical tail stabilizer + horizontal tailplane
    const vTail = new THREE.Mesh(
      new THREE.BoxGeometry(isBig ? 0.28 : 0.14, isBig ? 4.1 : 2.1, isBig ? 2.6 : 1.35),
      new THREE.MeshStandardMaterial({ color: isBig ? '#ea580c' : '#0284c7', roughness: 0.35 })
    );
    vTail.position.set(0, rad + (isBig ? 2.8 : 1.75), -len * 0.44);
    chassisGroup.add(vTail);

    const hTail = new THREE.Mesh(
      new THREE.BoxGeometry(isBig ? 6.2 : 3.4, 0.16, isBig ? 1.5 : 0.85),
      chromeMat
    );
    hTail.position.set(0, rad + 1.1, -len * 0.46);
    chassisGroup.add(hTail);

    // Landing gear wheels
    const wr = isBig ? 0.48 : 0.3;
    makeWheel(0, wr, len * 0.36, wr, 0.24);
    makeWheel(-2.1, wr, -0.4, wr, 0.3);
    makeWheel(2.1, wr, -0.4, wr, 0.3);
  } else {
    // Car, Luxury Car & Police Cruiser
    const isPolice = type === 'police';
    const isLux = type === 'luxury_car';
    radius = isLux ? 2.45 : 2.15;
    seatHeight = 1.05;
    addContactShadow(group, textures, 1.48, isLux ? 3.1 : 2.55);

    const baseMat = isPolice
      ? new THREE.MeshPhysicalMaterial({ color: '#f3f4f6', roughness: 0.28, metalness: 0.25, clearcoat: 0.7 })
      : paintMat;
    const carLen = isLux ? 5.35 : 4.35;

    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.66, carLen), baseMat);
    lower.position.set(0, 0.68, 0);
    lower.castShadow = true;
    bodyMeshes.push(lower);
    chassisGroup.add(lower);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.62, isLux ? 2.85 : 2.18), baseMat);
    cabin.position.set(0, 1.28, -0.18);
    cabin.castShadow = true;
    bodyMeshes.push(cabin);
    chassisGroup.add(cabin);

    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.48, 0.08), glassMat);
    frontGlass.position.set(0, 1.26, isLux ? 1.26 : 0.92);
    frontGlass.rotation.x = -0.28;
    chassisGroup.add(frontGlass);

    const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.44, 0.08), glassMat);
    rearGlass.position.set(0, 1.26, isLux ? -1.62 : -1.28);
    rearGlass.rotation.x = 0.25;
    chassisGroup.add(rearGlass);

    const bumperF = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.22, 0.24), isLux ? chromeMat : darkMetal);
    bumperF.position.set(0, 0.42, carLen * 0.5);
    const bumperR = bumperF.clone();
    bumperR.position.z = -carLen * 0.5;
    chassisGroup.add(bumperF, bumperR);

    [-0.68, 0.68].forEach((hx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.1), lampMat);
      hl.position.set(hx, 0.78, carLen * 0.5);
      headlights.push(hl);
      chassisGroup.add(hl);

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.08), tailMat);
      tl.position.set(hx, 0.78, -carLen * 0.5);
      chassisGroup.add(tl);
    });

    if (isPolice) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(2.0, 0.2, 4.38),
        new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.4 })
      );
      stripe.position.set(0, 0.72, 0);
      chassisGroup.add(stripe);

      const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.08, 0.22), darkMetal);
      barBase.position.set(0, 1.63, -0.05);
      chassisGroup.add(barBase);

      sirenRed = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.14, 0.18),
        new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 1.5 })
      );
      sirenRed.position.set(-0.24, 1.71, -0.05);

      sirenBlue = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.14, 0.18),
        new THREE.MeshStandardMaterial({ color: '#3b82f6', emissive: '#3b82f6', emissiveIntensity: 1.5 })
      );
      sirenBlue.position.set(0.24, 1.71, -0.05);
      chassisGroup.add(sirenRed, sirenBlue);
    }

    const wz = isLux ? 1.72 : 1.38;
    makeWheel(-0.96, 0.36, wz, 0.36, 0.26);
    makeWheel(0.96, 0.36, wz, 0.36, 0.26);
    makeWheel(-0.96, 0.36, -wz, 0.36, 0.26);
    makeWheel(0.96, 0.36, -wz, 0.36, 0.26);
  }

  return {
    group,
    chassisGroup,
    wheels,
    bodyMeshes,
    headlights,
    sirenRed,
    sirenBlue,
    mainRotor,
    tailRotor,
    thrusterFlame,
    spotlightCone,
    radius,
    seatHeight,
  };
}

export function createLandmarkModel(
  def: LandmarkDef,
  textures: ProceduralTextureSet
): { group: THREE.Group; windowMaterials: THREE.MeshStandardMaterial[] } {
  const group = new THREE.Group();
  group.position.set(def.x, 0, def.z);
  const windowMaterials: THREE.MeshStandardMaterial[] = [];

  const wallMat = new THREE.MeshStandardMaterial({
    color: def.color,
    map: textures.sandstoneMap,
    bumpMap: textures.sandstoneBump,
    bumpScale: 0.08,
    roughness: 0.82,
    metalness: 0.04,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: def.accentColor,
    roughness: 0.45,
    metalness: 0.24,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: '#f5e7d0',
    roughness: 0.65,
    metalness: 0.06,
  });
  const winMat = new THREE.MeshStandardMaterial({
    color: '#2d4759',
    emissive: '#ffcf7d',
    emissiveIntensity: 0.08,
    roughness: 0.16,
    metalness: 0.5,
  });
  windowMaterials.push(winMat);

  if (def.type === 'monument') {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(10.5, 1.2, 10.5), wallMat);
    plinth.position.y = 0.6;
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    group.add(plinth);

    const baseTier = new THREE.Mesh(new THREE.BoxGeometry(7.2, 7.5, 7.2), wallMat);
    baseTier.position.y = 4.95;
    baseTier.castShadow = true;
    baseTier.receiveShadow = true;
    group.add(baseTier);

    const cornice1 = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.65, 8.2), trimMat);
    cornice1.position.y = 8.9;
    group.add(cornice1);

    const midTier = new THREE.Mesh(new THREE.BoxGeometry(5.6, 6.8, 5.6), wallMat);
    midTier.position.y = 12.6;
    midTier.castShadow = true;
    group.add(midTier);

    const faceMat = new THREE.MeshStandardMaterial({
      color: '#fff8e7',
      emissive: '#ffe4a3',
      emissiveIntensity: 0.45,
      roughness: 0.3,
    });
    const clockGeo = new THREE.CylinderGeometry(1.35, 1.35, 0.2, 20);
    [
      [0, 13.4, 2.82, Math.PI / 2, 0],
      [0, 13.4, -2.82, Math.PI / 2, 0],
      [2.82, 13.4, 0, Math.PI / 2, Math.PI / 2],
      [-2.82, 13.4, 0, Math.PI / 2, Math.PI / 2],
    ].forEach(([cx, cy, cz, rx, rz]) => {
      const cf = new THREE.Mesh(clockGeo, faceMat);
      cf.position.set(cx, cy, cz);
      cf.rotation.set(rx, 0, rz);
      group.add(cf);
    });

    const cornice2 = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.6, 6.4), trimMat);
    cornice2.position.y = 16.2;
    group.add(cornice2);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(2.55, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      accentMat
    );
    dome.position.y = 16.4;
    dome.castShadow = true;
    group.add(dome);

    const spire = new THREE.Mesh(
      new THREE.ConeGeometry(0.45, 2.4, 10),
      new THREE.MeshStandardMaterial({ color: '#f4c56a', roughness: 0.25, metalness: 0.85 })
    );
    spire.position.y = 20.0;
    group.add(spire);
  } else if (def.type === 'skyscraper') {
    // International-style Downtown Glass Skyscraper with podium, setback tiers & antenna spire
    const steelMat = new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.35, metalness: 0.55 });
    const glassCurtain = new THREE.MeshStandardMaterial({
      color: def.accentColor,
      emissive: '#38bdf8',
      emissiveIntensity: 0.14,
      roughness: 0.14,
      metalness: 0.68,
    });
    windowMaterials.push(glassCurtain);

    const podium = new THREE.Mesh(new THREE.BoxGeometry(def.width, 6, def.depth), steelMat);
    podium.position.y = 3;
    podium.castShadow = true;
    podium.receiveShadow = true;
    group.add(podium);

    const lowerShaft = new THREE.Mesh(
      new THREE.BoxGeometry(def.width * 0.84, def.height * 0.58, def.depth * 0.84),
      glassCurtain
    );
    lowerShaft.position.y = 6 + def.height * 0.29;
    lowerShaft.castShadow = true;
    group.add(lowerShaft);

    const upperShaft = new THREE.Mesh(
      new THREE.BoxGeometry(def.width * 0.62, def.height * 0.36, def.depth * 0.62),
      steelMat
    );
    upperShaft.position.y = 6 + def.height * 0.58 + def.height * 0.18;
    upperShaft.castShadow = true;
    group.add(upperShaft);

    // Horizontal architectural floor bands
    for (let y = 10; y < def.height - 4; y += 6.5) {
      const bandW = y < def.height * 0.62 ? def.width * 0.87 : def.width * 0.65;
      const band = new THREE.Mesh(new THREE.BoxGeometry(bandW, 0.55, bandW * 0.96), trimMat);
      band.position.y = y;
      group.add(band);
    }

    const spire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.55, 11, 8),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.85, roughness: 0.2 })
    );
    spire.position.y = def.height + 5.5;
    group.add(spire);
  } else if (def.type === 'airport') {
    // International Airport Terminal / Hangar + ATC Radar Tower
    const metalWall = new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.45, metalness: 0.38 });
    const hall = new THREE.Mesh(new THREE.BoxGeometry(def.width, def.height * 0.68, def.depth), metalWall);
    hall.position.y = def.height * 0.34;
    hall.castShadow = true;
    hall.receiveShadow = true;
    group.add(hall);

    const roofCurve = new THREE.Mesh(
      new THREE.CylinderGeometry(def.depth * 0.48, def.depth * 0.48, def.width + 0.8, 14, 1, false, 0, Math.PI),
      accentMat
    );
    roofCurve.rotation.z = Math.PI / 2;
    roofCurve.position.y = def.height * 0.68;
    group.add(roofCurve);

    const concourseGlass = new THREE.Mesh(
      new THREE.BoxGeometry(def.width * 0.78, def.height * 0.42, 0.5),
      winMat
    );
    concourseGlass.position.set(0, def.height * 0.34, def.depth / 2 + 0.15);
    group.add(concourseGlass);

    // Tall ATC Control Tower beside main terminal
    if (def.id === 'indrapur_airport') {
      const towerShaft = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.8, 22, 10), metalWall);
      towerShaft.position.set(-def.width * 0.5 - 5, 11, 0);
      towerShaft.castShadow = true;
      const cab = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 3.0, 3.6, 12), winMat);
      cab.position.set(-def.width * 0.5 - 5, 23.2, 0);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 0.6, 12), accentMat);
      cap.position.set(-def.width * 0.5 - 5, 25.3, 0);
      group.add(towerShaft, cab, cap);
    }
  } else if (def.type === 'port') {
    // Cargo Port Warehouse + Colorful Stacked Shipping Containers + Blue Gantry Crane
    const warehouse = new THREE.Mesh(
      new THREE.BoxGeometry(def.width * 0.6, def.height * 0.65, def.depth * 0.55),
      new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.75, metalness: 0.3 })
    );
    warehouse.position.set(-4, def.height * 0.325, -4);
    warehouse.castShadow = true;
    group.add(warehouse);

    const contColors = ['#dc2626', '#2563eb', '#ea580c', '#0f766e', '#ca8a04'];
    [
      [5, 1.3, 4],
      [5, 3.9, 4],
      [9.5, 1.3, 4],
      [5, 1.3, -4],
      [-5, 1.3, 6],
    ].forEach(([cx, cy, cz], idx) => {
      const c = new THREE.Mesh(
        new THREE.BoxGeometry(3.8, 2.5, 6.2),
        new THREE.MeshStandardMaterial({ color: contColors[idx % contColors.length], roughness: 0.65 })
      );
      c.position.set(cx, cy, cz);
      c.castShadow = true;
      group.add(c);
    });

    // Tall Gantry Crane Frame
    const craneMat = new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.42, metalness: 0.55 });
    const legL = new THREE.Mesh(new THREE.BoxGeometry(1.1, 18, 1.1), craneMat);
    legL.position.set(-10, 9, 4);
    const legR = legL.clone();
    legR.position.set(-10, 9, -4);
    const boom = new THREE.Mesh(new THREE.BoxGeometry(18, 1.3, 2.2), craneMat);
    boom.position.set(-13, 18.2, 0);
    group.add(legL, legR, boom);
  } else if (def.type === 'industrial') {
    // Factory Hall + Twin Smokestacks + Silos
    const indMat = new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.85, metalness: 0.25 });
    const factory = new THREE.Mesh(new THREE.BoxGeometry(def.width, def.height * 0.62, def.depth), indMat);
    factory.position.y = def.height * 0.31;
    factory.castShadow = true;
    group.add(factory);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(def.width + 0.4, 1.1, def.depth + 0.4), accentMat);
    stripe.position.y = def.height * 0.62;
    group.add(stripe);

    [-6, 6].forEach((sx) => {
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.7, def.height + 9, 10), indMat);
      stack.position.set(sx, (def.height + 9) / 2, -def.depth * 0.28);
      stack.castShadow = true;
      group.add(stack);
    });
  } else if (def.type === 'parking') {
    // Open Multi-Level Concrete Parking Structure
    const concMat = new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.88 });
    for (let floor = 0; floor < 3; floor++) {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(def.width, 0.55, def.depth), concMat);
      deck.position.y = floor * 3.6 + 0.3;
      deck.receiveShadow = true;
      group.add(deck);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(def.width + 0.2, 0.35, def.depth + 0.2), accentMat);
      rail.position.y = floor * 3.6 + 1.25;
      group.add(rail);
    }
    [
      [-def.width / 2 + 1, -def.depth / 2 + 1],
      [def.width / 2 - 1, -def.depth / 2 + 1],
      [-def.width / 2 + 1, def.depth / 2 - 1],
      [def.width / 2 - 1, def.depth / 2 - 1],
    ].forEach(([px, pz]) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(1.1, 10.8, 1.1), concMat);
      col.position.set(px, 5.4, pz);
      group.add(col);
    });
  } else if (def.type === 'tunnel') {
    // Hollow Drive-Through Highway Express Tunnel Portal
    const concMat = new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.85 });
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(2.2, def.height, def.depth), concMat);
    leftWall.position.set(-def.width / 2 + 1.1, def.height / 2, 0);
    leftWall.castShadow = true;
    const rightWall = leftWall.clone();
    rightWall.position.x = def.width / 2 - 1.1;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(def.width, 1.8, def.depth), concMat);
    roof.position.set(0, def.height - 0.5, 0);
    roof.castShadow = true;
    const signBar = new THREE.Mesh(new THREE.BoxGeometry(def.width - 1, 0.9, 0.5), accentMat);
    signBar.position.set(0, def.height + 0.3, def.depth / 2);
    const signBarBack = signBar.clone();
    signBarBack.position.z = -def.depth / 2;
    group.add(leftWall, rightWall, roof, signBar, signBarBack);
  } else if (def.type === 'park') {
    const lawn = new THREE.Mesh(
      new THREE.BoxGeometry(def.width, 0.24, def.depth),
      new THREE.MeshStandardMaterial({ color: '#4c8444', roughness: 0.92 })
    );
    lawn.position.y = 0.12;
    lawn.receiveShadow = true;
    group.add(lawn);

    const basin = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.7, 0.75, 16), trimMat);
    basin.position.y = 0.5;
    group.add(basin);

    const fountainWater = new THREE.Mesh(
      new THREE.CylinderGeometry(2.9, 2.9, 0.15, 16),
      new THREE.MeshStandardMaterial({ color: '#3898b8', roughness: 0.15, metalness: 0.3 })
    );
    fountainWater.position.y = 0.82;
    group.add(fountainWater);

    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 2.4, 12), trimMat);
    pillar.position.y = 1.65;
    group.add(pillar);

    const benchMat = new THREE.MeshStandardMaterial({ color: '#6b3e26', roughness: 0.75 });
    [
      [-6.5, 0.55, 0, 0],
      [6.5, 0.55, 0, 0],
      [0, 0.55, 6.2, Math.PI / 2],
      [0, 0.55, -6.2, Math.PI / 2],
    ].forEach(([bx, by, bz, ry]) => {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 2.4), benchMat);
      bench.position.set(bx, by, bz);
      bench.rotation.y = ry;
      bench.castShadow = true;
      group.add(bench);
    });
  } else if (def.type === 'petrol') {
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(def.width, 0.16, def.depth),
      new THREE.MeshStandardMaterial({ color: '#b5ada0', roughness: 0.85 })
    );
    pad.position.y = 0.08;
    group.add(pad);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(13, 0.9, 8.5), accentMat);
    canopy.position.set(0, 5.4, 0);
    canopy.castShadow = true;
    group.add(canopy);

    const fascia = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.35, 8.7), trimMat);
    fascia.position.set(0, 5.85, 0);
    group.add(fascia);

    [
      [-4.8, 2.6, -2.6],
      [4.8, 2.6, -2.6],
      [-4.8, 2.6, 2.6],
      [4.8, 2.6, 2.6],
    ].forEach(([px, py, pz]) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 5.2, 10), trimMat);
      col.position.set(px, py, pz);
      col.castShadow = true;
      group.add(col);
    });

    [-2.5, 2.5].forEach((fx) => {
      const pump = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.85, 0.7), accentMat);
      pump.position.set(fx, 1.0, 0);
      group.add(pump);
    });
  } else if (def.type === 'ghat') {
    for (let s = 0; s < 5; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.45, def.depth), wallMat);
      step.position.set(s * 1.9 - 3.5, 0.22 - s * 0.22, 0);
      step.receiveShadow = true;
      group.add(step);
    }
    [-9, 9].forEach((gz) => {
      const base = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.4, 4.2), trimMat);
      base.position.set(-4, 0.5, gz);
      group.add(base);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(2.1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
        accentMat
      );
      dome.position.set(-4, 3.8, gz);
      group.add(dome);
      [
        [-1.6, 2.1, -1.6],
        [1.6, 2.1, -1.6],
        [-1.6, 2.1, 1.6],
        [1.6, 2.1, 1.6],
      ].forEach(([px, py, pz]) => {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 3.4, 8), trimMat);
        p.position.set(-4 + px, py, gz + pz);
        group.add(p);
      });
    });
  } else if (def.type === 'farm') {
    const soil = new THREE.Mesh(
      new THREE.BoxGeometry(def.width, 0.16, def.depth),
      new THREE.MeshStandardMaterial({ color: '#6b4f32', roughness: 0.95 })
    );
    soil.position.y = 0.08;
    group.add(soil);

    const cropMat = new THREE.MeshStandardMaterial({ color: '#589438', roughness: 0.85 });
    for (let r = -3; r <= 3; r++) {
      const row = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.55, 1.4), cropMat);
      row.position.set(-3.5, 0.4, r * 2.6);
      group.add(row);
    }
    const hut = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.4, 5.2), wallMat);
    hut.position.set(6.5, 1.7, -5.5);
    hut.castShadow = true;
    group.add(hut);
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(4.4, 2.2, 4),
      new THREE.MeshStandardMaterial({ color: '#a8442a', roughness: 0.8 })
    );
    roof.position.set(6.5, 4.4, -5.5);
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    group.add(roof);
  } else {
    const body = new THREE.Mesh(new THREE.BoxGeometry(def.width, def.height, def.depth), wallMat);
    body.position.y = def.height / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const parapet = new THREE.Mesh(
      new THREE.BoxGeometry(def.width + 0.65, 0.65, def.depth + 0.65),
      trimMat
    );
    parapet.position.y = def.height + 0.25;
    group.add(parapet);

    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(def.width + 1.2, 0.35, def.depth + 1.2),
      accentMat
    );
    awning.position.y = 3.6;
    awning.castShadow = true;
    group.add(awning);

    const doorFrame = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 3.1, 0.4),
      new THREE.MeshStandardMaterial({ color: '#3b2416', roughness: 0.65 })
    );
    doorFrame.position.set(0, 1.55, def.depth / 2 + 0.08);
    group.add(doorFrame);

    const floors = Math.max(1, Math.floor((def.height - 2) / 3.4));
    const cols = Math.max(2, Math.floor(def.width / 4.2));
    const winGeo = new THREE.BoxGeometry(1.7, 1.55, 0.16);
    for (let f = 0; f < floors; f++) {
      const wy = 5.1 + f * 3.3;
      if (wy > def.height - 1.2) break;
      for (let c = 0; c < cols; c++) {
        const wx = ((c + 0.5) / cols - 0.5) * (def.width - 2.6);
        const wFront = new THREE.Mesh(winGeo, winMat);
        wFront.position.set(wx, wy, def.depth / 2 + 0.05);
        const wBack = wFront.clone();
        wBack.position.z = -def.depth / 2 - 0.05;
        group.add(wFront, wBack);
      }
    }

    if (def.type === 'railway' || def.type === 'residential') {
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(2.2, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
        accentMat
      );
      dome.position.set(0, def.height + 0.55, 0);
      group.add(dome);
    } else if (def.type === 'hospital') {
      const crossMat = new THREE.MeshStandardMaterial({
        color: '#dc2626',
        emissive: '#ef4444',
        emissiveIntensity: 0.35,
      });
      const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.8, 0.3), crossMat);
      vBar.position.set(0, def.height + 1.7, def.depth / 2 - 0.5);
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.85, 0.3), crossMat);
      hBar.position.set(0, def.height + 1.7, def.depth / 2 - 0.5);
      group.add(vBar, hBar);
    } else if (def.type === 'mall') {
      const glassAtrium = new THREE.Mesh(
        new THREE.BoxGeometry(def.width * 0.52, def.height * 0.82, 0.5),
        new THREE.MeshPhysicalMaterial({
          color: '#38bdf8',
          roughness: 0.14,
          metalness: 0.25,
          transparent: true,
          opacity: 0.65,
        })
      );
      glassAtrium.position.set(0, def.height * 0.54, def.depth / 2 + 0.16);
      group.add(glassAtrium);
    }
  }

  return { group, windowMaterials };
}

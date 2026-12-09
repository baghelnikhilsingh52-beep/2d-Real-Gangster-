import * as THREE from 'three';
import { AgeGroup, BodyBuild, CharacterAppearance, FacialExpression } from './types';
import { ProceduralTextureSet } from './textures';
import { blendRigScalar, computeFootSlopeIK, RigPoseTargets } from './worldSim';

export interface HandFingerRig {
  wrist: THREE.Group;
  thumb: THREE.Group;
  fingers: THREE.Group[]; // index, middle, ring, pinky (4 articulated fingers + thumb = 5!)
}

export interface ArticulatedCharacter {
  group: THREE.Group;
  bodyRoot: THREE.Group;
  pelvisGroup: THREE.Group;
  torsoGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  leftAnkle: THREE.Group;
  rightAnkle: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  leftHand: HandFingerRig;
  rightHand: HandFingerRig;
  headGroup: THREE.Group;
  eyelidL: THREE.Mesh;
  eyelidR: THREE.Mesh;
  browL: THREE.Mesh;
  browR: THREE.Mesh;
  mouthMesh: THREE.Mesh;
  armorVest: THREE.Group;
  helmetMesh: THREE.Group;
  weaponMount: THREE.Group;
  leftGlove: THREE.Mesh;
  rightGlove: THREE.Mesh;
  blinkTimer: number;
  lookPhase: number;
  currentExpression: FacialExpression;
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
    opacity: 0.46,
    depthWrite: false,
  });
  const geo = new THREE.PlaneGeometry(rx * 2, rz * 2);
  geo.rotateX(-Math.PI / 2);
  const shadow = new THREE.Mesh(geo, mat);
  shadow.position.y = 0.022;
  parent.add(shadow);
}

/**
 * Builds an AAA anatomically proportioned, hierarchically rigged 3D human character with:
 * - Pelvis -> Spine/Chest -> Neck -> Head -> Eyelids, Brows, Eyes, Nose, Ears, Lips
 * - Shoulders -> Upper Arms -> Elbows -> Forearms -> Wrists -> 5 Individual Articulated Fingers
 * - Hips -> Thighs -> Knees -> Calves -> Ankles -> Sculpted Shoes
 * - Varied Body Builds (slim, average, athletic, broad), Male/Female proportions, 3 Age Groups,
 *   and procedural woven fabric PBR micro-bump materials.
 */
export function buildDetailedCharacterRig(
  appearance: CharacterAppearance,
  textures: ProceduralTextureSet,
  ageGroup: AgeGroup = 'adult',
  bodyBuild: BodyBuild = 'average'
): ArticulatedCharacter {
  const group = new THREE.Group();
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  const isFemale = appearance.gender === 'female';
  const ageScale = ageGroup === 'youth' ? 0.9 : ageGroup === 'elder' ? 0.955 : 1.0;
  const widthScale =
    bodyBuild === 'slim' ? 0.9 : bodyBuild === 'broad' ? 1.12 : bodyBuild === 'athletic' ? 1.05 : 1.0;
  const heightScale = bodyBuild === 'slim' ? 1.02 : bodyBuild === 'broad' ? 0.99 : 1.0;

  bodyRoot.scale.set(ageScale * widthScale, ageScale * heightScale, ageScale * widthScale);
  addContactShadow(group, textures, 0.54 * ageScale, 0.54 * ageScale);

  // Calibrated PBR Materials with woven fabric micro-relief
  const skinMat = new THREE.MeshStandardMaterial({
    color: appearance.skinTone,
    roughness: 0.58,
    metalness: 0.02,
  });
  const lipMat = new THREE.MeshStandardMaterial({
    color: isFemale ? '#b9585c' : '#945848',
    roughness: 0.42,
    metalness: 0.03,
  });
  const primaryMat = new THREE.MeshStandardMaterial({
    color: appearance.primaryColor,
    roughness: 0.78,
    metalness: 0.05,
    bumpMap: textures.fabricBump,
    bumpScale: 0.014,
  });
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: appearance.secondaryColor,
    roughness: 0.72,
    metalness: 0.06,
    bumpMap: textures.fabricBump,
    bumpScale: 0.012,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: appearance.shoeColor,
    roughness: 0.38,
    metalness: 0.18,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: '#1e1b18',
    roughness: 0.88,
    metalness: 0.04,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: ageGroup === 'elder' ? '#d1d5db' : appearance.hairColor,
    roughness: 0.76,
    metalness: 0.08,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: '#e6b84c',
    roughness: 0.2,
    metalness: 0.9,
  });

  const shoulderHalf = isFemale ? 0.205 : 0.252;
  const hipHalf = isFemale ? 0.118 : 0.112;

  // ---- 1. HIERARCHICAL LEGS: Hip -> Thigh -> Knee -> Calf -> Ankle -> Sculpted Foot/Shoe ----
  const makeLeg = (xOff: number) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(xOff, 0.92, 0);

    const thigh = new THREE.Mesh(
      new THREE.CapsuleGeometry(isFemale ? 0.072 : 0.08, 0.34, 7, 12),
      secondaryMat
    );
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    legGroup.add(thigh);

    // Knee joint cap for smooth visual flexion
    const kneeGroup = new THREE.Group();
    kneeGroup.position.set(0, -0.44, 0);
    legGroup.add(kneeGroup);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.058 : 0.064, 10, 8), secondaryMat);
    kneeGroup.add(kneeCap);

    const calf = new THREE.Mesh(
      new THREE.CapsuleGeometry(isFemale ? 0.054 : 0.062, 0.31, 7, 12),
      secondaryMat
    );
    calf.position.y = -0.21;
    calf.castShadow = true;
    kneeGroup.add(calf);

    // Ankle & Sculpted Multi-Part Foot/Shoe (heel + vamp + sole)
    const ankleGroup = new THREE.Group();
    ankleGroup.position.set(0, -0.42, 0);
    kneeGroup.add(ankleGroup);

    const ankleSocket = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.048, 0.05, 10), skinMat);
    ankleSocket.position.y = 0.02;
    const shoeUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.115, 6, 10), shoeMat);
    shoeUpper.rotation.x = Math.PI / 2;
    shoeUpper.scale.set(1.06, 1.0, 0.68);
    shoeUpper.position.set(0, -0.02, 0.056);
    shoeUpper.castShadow = true;
    const shoeSole = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.024, 0.215), soleMat);
    shoeSole.position.set(0, -0.05, 0.054);
    ankleGroup.add(ankleSocket, shoeUpper, shoeSole);

    return { legGroup, kneeGroup, ankleGroup };
  };

  const leftLegBuilt = makeLeg(-hipHalf);
  const rightLegBuilt = makeLeg(hipHalf);
  bodyRoot.add(leftLegBuilt.legGroup, rightLegBuilt.legGroup);

  // ---- 2. PELVIS & SCULPTED SPINE/TORSO ----
  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.set(0, 0.92, 0);
  bodyRoot.add(pelvisGroup);

  const pelvis = new THREE.Mesh(
    new THREE.SphereGeometry(isFemale ? 0.168 : 0.162, 14, 10),
    appearance.outfitId === 'banarasi_silk' || appearance.outfitId === 'kurta_saffron' ? primaryMat : secondaryMat
  );
  pelvis.scale.set(isFemale ? 1.24 : 1.14, 0.72, 0.8);
  pelvis.position.y = 0.03;
  pelvis.castShadow = true;
  pelvisGroup.add(pelvis);

  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.06, 0);
  pelvisGroup.add(torsoGroup);

  // Leather belt with metallic buckle
  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(isFemale ? 0.142 : 0.162, isFemale ? 0.16 : 0.164, 0.055, 14),
    new THREE.MeshStandardMaterial({ color: '#272320', roughness: 0.42, metalness: 0.28 })
  );
  belt.scale.set(1.12, 1, 0.78);
  belt.position.y = 0.06;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.044, 0.02), metalMat);
  buckle.position.set(0, 0.06, 0.13);
  torsoGroup.add(belt, buckle);

  // Sculpted tapered ribcage & waist
  const waist = new THREE.Mesh(
    new THREE.CylinderGeometry(isFemale ? 0.145 : 0.175, isFemale ? 0.132 : 0.156, 0.22, 14),
    primaryMat
  );
  waist.scale.set(1.08, 1, 0.74);
  waist.position.y = 0.19;
  waist.castShadow = true;
  torsoGroup.add(waist);

  const chest = new THREE.Mesh(
    new THREE.CylinderGeometry(isFemale ? 0.178 : 0.218, isFemale ? 0.145 : 0.175, 0.25, 14),
    primaryMat
  );
  chest.scale.set(1.09, 1, 0.75);
  chest.position.y = 0.41;
  chest.castShadow = true;
  torsoGroup.add(chest);

  // Rounded clavicles / shoulders
  const shoulders = new THREE.Mesh(
    new THREE.CapsuleGeometry(isFemale ? 0.08 : 0.09, shoulderHalf * 1.38, 7, 12),
    primaryMat
  );
  shoulders.rotation.z = Math.PI / 2;
  shoulders.position.y = 0.5;
  shoulders.castShadow = true;
  torsoGroup.add(shoulders);

  // Collar + tailored lapel / dupatta / jacket trim
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.022, 8, 16), secondaryMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.56, 0.005);
  torsoGroup.add(collar);

  const lapel = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.068, 0.4, 10), secondaryMat);
  lapel.scale.set(1.0, 1, 0.34);
  lapel.position.set(isFemale ? 0.055 : 0, 0.31, 0.138);
  torsoGroup.add(lapel);

  if (appearance.outfitId === 'banarasi_silk' || appearance.outfitId === 'kurta_saffron') {
    const kurtaHem = new THREE.Mesh(
      new THREE.CylinderGeometry(isFemale ? 0.158 : 0.172, isFemale ? 0.205 : 0.195, 0.28, 14),
      primaryMat
    );
    kurtaHem.scale.set(1.08, 1, 0.78);
    kurtaHem.position.y = -0.11;
    torsoGroup.add(kurtaHem);
  }

  if (appearance.accessory === 'gold_chain') {
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.014, 8, 18), metalMat);
    chain.position.set(0, 0.51, 0.078);
    chain.rotation.x = Math.PI * 0.38;
    torsoGroup.add(chain);
  }

  // ---- 3. VISIBLE KEVLAR BODY ARMOR VEST ----
  const armorVest = new THREE.Group();
  const kevlarMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.58, metalness: 0.34 });
  const plateMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.36, metalness: 0.62 });
  const vestCore = new THREE.Mesh(
    new THREE.CylinderGeometry(isFemale ? 0.192 : 0.228, isFemale ? 0.166 : 0.186, 0.38, 14),
    kevlarMat
  );
  vestCore.scale.set(1.12, 1, 0.82);
  vestCore.position.y = 0.32;
  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.05), plateMat);
  frontPlate.position.set(0, 0.33, 0.168);
  const badge = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.035, 0.02),
    new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.45 })
  );
  badge.position.set(0, 0.41, 0.192);
  armorVest.add(vestCore, frontPlate, badge);
  armorVest.visible = false;
  torsoGroup.add(armorVest);

  // ---- 4. ARMS + WRISTS + 5 INDIVIDUAL ARTICULATED FINGERS PER HAND ----
  const gloveMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.32, metalness: 0.12 });

  const makeArm = (xOff: number, isRight: boolean, withWatch: boolean) => {
    const armGroup = new THREE.Group();
    armGroup.position.set(xOff, 0.5, 0);

    const deltoid = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.058 : 0.068, 10, 8), primaryMat);
    armGroup.add(deltoid);

    const upperArm = new THREE.Mesh(
      new THREE.CapsuleGeometry(isFemale ? 0.048 : 0.058, 0.22, 7, 10),
      primaryMat
    );
    upperArm.position.y = -0.14;
    upperArm.castShadow = true;
    armGroup.add(upperArm);

    const forearmGroup = new THREE.Group();
    forearmGroup.position.set(0, -0.28, 0);
    armGroup.add(forearmGroup);

    const elbow = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.043 : 0.05, 8, 8), skinMat);
    forearmGroup.add(elbow);

    const forearm = new THREE.Mesh(
      new THREE.CapsuleGeometry(isFemale ? 0.04 : 0.047, 0.21, 7, 10),
      skinMat
    );
    forearm.position.y = -0.13;
    forearm.castShadow = true;
    forearmGroup.add(forearm);

    if (withWatch) {
      const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.032, 12), metalMat);
      watch.position.y = -0.23;
      forearmGroup.add(watch);
    }

    // Wrist & Anatomical Hand with Palm + 4 Individual Articulated Fingers + Opposable Thumb
    const wrist = new THREE.Group();
    wrist.position.set(0, -0.265, 0);
    forearmGroup.add(wrist);

    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.072, 0.03), skinMat);
    palm.position.set(0, -0.025, 0.004);
    wrist.add(palm);

    const fingers: THREE.Group[] = [];
    const fingerOffsets = [-0.024, -0.008, 0.008, 0.024];
    const fingerLengths = [0.052, 0.06, 0.056, 0.044];
    for (let f = 0; f < 4; f++) {
      const fg = new THREE.Group();
      fg.position.set(fingerOffsets[f], -0.058, 0.006);
      const seg = new THREE.Mesh(new THREE.CapsuleGeometry(0.0072, fingerLengths[f], 4, 6), skinMat);
      seg.position.y = -fingerLengths[f] * 0.5;
      fg.add(seg);
      wrist.add(fg);
      fingers.push(fg);
    }

    const thumb = new THREE.Group();
    thumb.position.set(isRight ? 0.036 : -0.036, -0.022, 0.015);
    thumb.rotation.z = isRight ? -0.52 : 0.52;
    const thumbSeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.038, 4, 6), skinMat);
    thumbSeg.position.y = -0.02;
    thumb.add(thumbSeg);
    wrist.add(thumb);

    // Padded Boxing Glove (toggled when boxing_gloves equipped)
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), gloveMat);
    glove.scale.set(0.95, 1.12, 1.1);
    glove.position.set(0, -0.04, 0.02);
    glove.visible = false;
    wrist.add(glove);

    const weaponMount = new THREE.Group();
    weaponMount.position.set(0, -0.045, 0.022);
    weaponMount.rotation.x = Math.PI / 2;
    wrist.add(weaponMount);

    return {
      armGroup,
      forearmGroup,
      handRig: { wrist, thumb, fingers },
      glove,
      weaponMount,
    };
  };

  const leftArmBuilt = makeArm(shoulderHalf + 0.02, false, appearance.accessory === 'watch');
  const rightArmBuilt = makeArm(-(shoulderHalf + 0.02), true, false);
  torsoGroup.add(leftArmBuilt.armGroup, rightArmBuilt.armGroup);

  // ---- 5. SCULPTED NECK, HEAD, FACIAL FEATURES, EYELIDS & 3D HAIRSTYLES ----
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.068, 0.115, 12), skinMat);
  neck.position.set(0, 0.59, 0);
  torsoGroup.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.725, 0);
  torsoGroup.add(headGroup);

  // Sculpted Cranium + Cheekbones + Chin/Jaw
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 14), skinMat);
  cranium.scale.set(0.91, 1.11, 0.98);
  cranium.castShadow = true;
  headGroup.add(cranium);

  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), skinMat);
  jaw.scale.set(isFemale ? 0.84 : 0.92, 0.82, 0.92);
  jaw.position.set(0, -0.068, 0.028);
  headGroup.add(jaw);

  // Detailed 3D Ears (outer helix + inner concha depth)
  const makeEar = (sign: 1 | -1) => {
    const eg = new THREE.Group();
    eg.position.set(sign * 0.118, -0.005, -0.006);
    const outer = new THREE.Mesh(new THREE.SphereGeometry(0.027, 8, 8), skinMat);
    outer.scale.set(0.42, 1.18, 0.78);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.017, 0.005, 6, 10), skinMat);
    rim.rotation.y = Math.PI / 2;
    rim.position.x = sign * 0.005;
    eg.add(outer, rim);
    return eg;
  };
  headGroup.add(makeEar(-1), makeEar(1));

  // Sculpted 3D Nose (bridge + tip + subtle nostrils)
  const noseBridge = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.056, 8), skinMat);
  noseBridge.rotation.x = Math.PI * 0.42;
  noseBridge.position.set(0, -0.012, 0.13);
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), skinMat);
  noseTip.position.set(0, -0.026, 0.138);
  headGroup.add(noseBridge, noseTip);

  // Expressive Eyes (sclera + colored iris + pupil + animated upper eyelids + expressive brows)
  const scleraMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.2 });
  const irisMat = new THREE.MeshStandardMaterial({ color: '#3b2416', roughness: 0.14, metalness: 0.25 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: '#09090b', roughness: 0.08, metalness: 0.4 });
  const browMat = new THREE.MeshStandardMaterial({ color: ageGroup === 'elder' ? '#9ca3af' : appearance.hairColor, roughness: 0.85 });

  const makeEye = (xOff: number) => {
    const eg = new THREE.Group();
    eg.position.set(xOff, 0.022, 0.114);
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.021, 10, 8), scleraMat);
    sclera.scale.set(1.12, 0.78, 0.56);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), irisMat);
    iris.position.set(0, 0, 0.0085);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 8, 6), pupilMat);
    pupil.position.set(0, 0, 0.014);
    eg.add(sclera, iris, pupil);

    // Animated eyelid shell for realistic blinking
    const eyelid = new THREE.Mesh(
      new THREE.SphereGeometry(0.023, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.52),
      skinMat
    );
    eyelid.scale.set(1.16, 0.86, 0.68);
    eyelid.position.set(0, 0.004, 0.002);
    eyelid.rotation.x = -0.65; // open by default
    eg.add(eyelid);
    return { eg, eyelid };
  };
  const eyeL = makeEye(-0.046);
  const eyeR = makeEye(0.046);
  headGroup.add(eyeL.eg, eyeR.eg);

  const browL = new THREE.Mesh(new THREE.CapsuleGeometry(0.0068, 0.034, 4, 6), browMat);
  browL.rotation.z = Math.PI / 2 + 0.06;
  browL.position.set(-0.046, 0.052, 0.118);
  const browR = browL.clone();
  browR.rotation.z = Math.PI / 2 - 0.06;
  browR.position.x = 0.046;
  headGroup.add(browL, browR);

  if (appearance.accessory === 'sunglasses') {
    const shadeMat = new THREE.MeshPhysicalMaterial({
      color: '#0f172a',
      roughness: 0.1,
      metalness: 0.78,
      clearcoat: 0.92,
    });
    const lensL = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.04, 0.024), shadeMat);
    lensL.position.set(-0.046, 0.024, 0.132);
    const lensR = lensL.clone();
    lensR.position.x = 0.046;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.012, 0.02), metalMat);
    bridge.position.set(0, 0.028, 0.132);
    headGroup.add(lensL, lensR, bridge);
  }

  // Animated 3D Mouth / Lips (morphs scale/curve for talking, happy, angry, surprised)
  const mouthMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.0105, 0.036, 5, 8), lipMat);
  mouthMesh.rotation.z = Math.PI / 2;
  mouthMesh.position.set(0, -0.062, 0.117);
  headGroup.add(mouthMesh);

  // Subtle facial hair / beard for mature male elder or adult variety
  if (!isFemale && ageGroup === 'elder') {
    const mustache = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.044, 4, 6), hairMat);
    mustache.rotation.z = Math.PI / 2;
    mustache.position.set(0, -0.045, 0.123);
    headGroup.add(mustache);
  }

  // ---- 6. SCULPTED 3D HAIR / PAGDI ----
  if (appearance.hairStyle === 'turban') {
    const turbanMat = new THREE.MeshStandardMaterial({
      color: appearance.primaryColor,
      roughness: 0.72,
      bumpMap: textures.fabricBump,
      bumpScale: 0.016,
    });
    const baseWrap = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.052, 10, 18), turbanMat);
    baseWrap.rotation.x = Math.PI / 2;
    baseWrap.position.y = 0.08;
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      turbanMat
    );
    crown.position.y = 0.055;
    const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.04, 0), metalMat);
    crest.position.set(0, 0.145, 0.124);
    headGroup.add(baseWrap, crown, crest);
  } else {
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.138, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hairMat
    );
    hairCap.scale.set(0.95, 1.12, 1.02);
    hairCap.position.set(0, 0.022, -0.008);
    headGroup.add(hairCap);

    const backCrown = new THREE.Mesh(new THREE.SphereGeometry(0.124, 12, 10), hairMat);
    backCrown.scale.set(0.95, 1.0, 0.78);
    backCrown.position.set(0, 0.01, -0.045);
    headGroup.add(backCrown);

    if (appearance.hairStyle === 'bun') {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 10), hairMat);
      bun.position.set(0, 0.06, -0.155);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.012, 6, 12), metalMat);
      band.position.set(0, 0.06, -0.125);
      headGroup.add(bun, band);
    } else if (appearance.hairStyle === 'braid') {
      for (let i = 0; i < 4; i++) {
        const seg = new THREE.Mesh(new THREE.SphereGeometry(0.046 - i * 0.006, 8, 8), hairMat);
        seg.position.set(0, -0.02 - i * 0.072, -0.135 - i * 0.008);
        headGroup.add(seg);
      }
    } else if (appearance.hairStyle === 'wavy') {
      const lockL = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.22, 6, 8), hairMat);
      lockL.position.set(-0.104, -0.08, -0.06);
      const lockR = lockL.clone();
      lockR.position.x = 0.104;
      const lockB = new THREE.Mesh(new THREE.CapsuleGeometry(0.084, 0.2, 6, 10), hairMat);
      lockB.scale.set(1.25, 1, 0.55);
      lockB.position.set(0, -0.09, -0.114);
      headGroup.add(lockL, lockR, lockB);
    }
  }

  // ---- 7. VISIBLE CARBON TACTICAL HELMET ----
  const helmetMesh = new THREE.Group();
  const helmDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.158, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
    plateMat
  );
  helmDome.position.set(0, 0.03, 0);
  const helmVisor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.156, 0.156, 0.055, 14, 1, true, -0.95, 1.9),
    new THREE.MeshPhysicalMaterial({
      color: '#38bdf8',
      roughness: 0.1,
      metalness: 0.65,
      transparent: true,
      opacity: 0.72,
    })
  );
  helmVisor.position.set(0, 0.028, 0.01);
  helmetMesh.add(helmDome, helmVisor);
  helmetMesh.visible = false;
  headGroup.add(helmetMesh);

  return {
    group,
    bodyRoot,
    pelvisGroup,
    torsoGroup,
    leftLeg: leftLegBuilt.legGroup,
    rightLeg: rightLegBuilt.legGroup,
    leftKnee: leftLegBuilt.kneeGroup,
    rightKnee: rightLegBuilt.kneeGroup,
    leftAnkle: leftLegBuilt.ankleGroup,
    rightAnkle: rightLegBuilt.ankleGroup,
    leftArm: leftArmBuilt.armGroup,
    rightArm: rightArmBuilt.armGroup,
    leftForearm: leftArmBuilt.forearmGroup,
    rightForearm: rightArmBuilt.forearmGroup,
    leftHand: leftArmBuilt.handRig,
    rightHand: rightArmBuilt.handRig,
    headGroup,
    eyelidL: eyeL.eyelid,
    eyelidR: eyeR.eyelid,
    browL,
    browR,
    mouthMesh,
    armorVest,
    helmetMesh,
    weaponMount: rightArmBuilt.weaponMount,
    leftGlove: leftArmBuilt.glove,
    rightGlove: rightArmBuilt.glove,
    blinkTimer: 1.5 + Math.random() * 3.0,
    lookPhase: Math.random() * Math.PI * 2,
    currentExpression: 'neutral',
  };
}

/**
 * Applies smooth blended skeletal animation, foot-slope Inverse Kinematics, articulated finger curling,
 * idle breathing, natural look-around, blinking, and facial expressions to any ArticulatedCharacter.
 */
export function applyBlendedCharacterRigPose(
  char: ArticulatedCharacter,
  target: RigPoseTargets,
  elapsedSec: number,
  dt: number,
  slopeDeg = 0,
  gaitPhase = 0,
  isMoving = false,
  blendSpeed = 14
): void {
  const safeDt = Math.min(0.05, Math.max(0.001, dt));
  const footIK = computeFootSlopeIK(slopeDeg, gaitPhase, isMoving);

  // Subtle living idle breathing cycle
  const breathe = Math.sin(elapsedSec * 2.3 + char.lookPhase) * 0.012;

  char.bodyRoot.rotation.x = blendRigScalar(char.bodyRoot.rotation.x, target.bodyPitch, blendSpeed, safeDt);
  char.bodyRoot.position.y = blendRigScalar(char.bodyRoot.position.y, target.bodyY - footIK.pelvisDrop + breathe, blendSpeed, safeDt);

  char.torsoGroup.rotation.x = blendRigScalar(char.torsoGroup.rotation.x, target.torsoPitchX, blendSpeed, safeDt);
  char.torsoGroup.rotation.y = blendRigScalar(char.torsoGroup.rotation.y, target.torsoTwistY, blendSpeed, safeDt);
  char.torsoGroup.rotation.z = blendRigScalar(char.torsoGroup.rotation.z, target.torsoLeanZ, blendSpeed, safeDt);

  // Legs + Foot-Slope IK
  char.leftLeg.rotation.x = blendRigScalar(char.leftLeg.rotation.x, target.leftHipX + footIK.leftHipExtra, blendSpeed, safeDt);
  char.rightLeg.rotation.x = blendRigScalar(char.rightLeg.rotation.x, target.rightHipX + footIK.rightHipExtra, blendSpeed, safeDt);
  char.leftKnee.rotation.x = blendRigScalar(char.leftKnee.rotation.x, Math.max(0.03, target.leftKneeX + footIK.leftKneeExtra), blendSpeed, safeDt);
  char.rightKnee.rotation.x = blendRigScalar(char.rightKnee.rotation.x, Math.max(0.03, target.rightKneeX + footIK.rightKneeExtra), blendSpeed, safeDt);
  char.leftAnkle.rotation.x = blendRigScalar(char.leftAnkle.rotation.x, target.leftAnkleX + footIK.leftAnklePitch, blendSpeed, safeDt);
  char.rightAnkle.rotation.x = blendRigScalar(char.rightAnkle.rotation.x, target.rightAnkleX + footIK.rightAnklePitch, blendSpeed, safeDt);

  // Arms
  char.leftArm.rotation.x = blendRigScalar(char.leftArm.rotation.x, target.leftShoulderX, blendSpeed, safeDt);
  char.leftArm.rotation.y = blendRigScalar(char.leftArm.rotation.y, target.leftShoulderY, blendSpeed, safeDt);
  char.leftArm.rotation.z = blendRigScalar(char.leftArm.rotation.z, target.leftShoulderZ, blendSpeed, safeDt);
  char.rightArm.rotation.x = blendRigScalar(char.rightArm.rotation.x, target.rightShoulderX, blendSpeed, safeDt);
  char.rightArm.rotation.y = blendRigScalar(char.rightArm.rotation.y, target.rightShoulderY, blendSpeed, safeDt);
  char.rightArm.rotation.z = blendRigScalar(char.rightArm.rotation.z, target.rightShoulderZ, blendSpeed, safeDt);

  char.leftForearm.rotation.x = blendRigScalar(char.leftForearm.rotation.x, target.leftElbowX, blendSpeed, safeDt);
  char.rightForearm.rotation.x = blendRigScalar(char.rightForearm.rotation.x, target.rightElbowX, blendSpeed, safeDt);

  // Individual 5-finger articulation (grip weapon/fists vs relaxed open hand vs talking gesture)
  for (let i = 0; i < char.leftHand.fingers.length; i++) {
    char.leftHand.fingers[i].rotation.x = blendRigScalar(
      char.leftHand.fingers[i].rotation.x,
      -target.fingerCurlL * (0.85 + i * 0.08),
      16,
      safeDt
    );
  }
  for (let i = 0; i < char.rightHand.fingers.length; i++) {
    char.rightHand.fingers[i].rotation.x = blendRigScalar(
      char.rightHand.fingers[i].rotation.x,
      -target.fingerCurlR * (0.85 + i * 0.08),
      16,
      safeDt
    );
  }

  // Head look-around + blinking + facial expression
  char.headGroup.rotation.y = blendRigScalar(char.headGroup.rotation.y, target.headYaw, 9, safeDt);
  char.headGroup.rotation.x = blendRigScalar(char.headGroup.rotation.x, target.headPitch, 9, safeDt);

  char.blinkTimer -= safeDt;
  let lidRot = -0.68;
  if (char.blinkTimer <= 0) {
    if (char.blinkTimer > -0.14) {
      lidRot = 0.08; // blinked closed
    } else {
      char.blinkTimer = 2.6 + Math.random() * 3.8;
    }
  }
  char.eyelidL.rotation.x = blendRigScalar(char.eyelidL.rotation.x, lidRot, 24, safeDt);
  char.eyelidR.rotation.x = blendRigScalar(char.eyelidR.rotation.x, lidRot, 24, safeDt);

  // Facial expressions: eyebrows & animated mouth
  char.currentExpression = target.expression;
  let browTilt = 0.06;
  let browY = 0.052;
  let mouthScaleY = 1.0;
  let mouthScaleX = 1.0;

  if (target.expression === 'happy') {
    browY = 0.058;
    mouthScaleX = 1.28;
    mouthScaleY = 1.25;
  } else if (target.expression === 'angry') {
    browTilt = -0.22;
    browY = 0.047;
    mouthScaleX = 0.92;
    mouthScaleY = 1.15;
  } else if (target.expression === 'surprised') {
    browY = 0.064;
    mouthScaleX = 0.78;
    mouthScaleY = 1.9;
  } else if (target.expression === 'focused') {
    browTilt = -0.08;
    browY = 0.05;
  } else if (target.expression === 'talking') {
    browY = 0.055;
    mouthScaleY = 0.9 + Math.abs(Math.sin(elapsedSec * 12 + char.lookPhase)) * 1.15;
  }

  char.browL.position.y = blendRigScalar(char.browL.position.y, browY, 12, safeDt);
  char.browR.position.y = blendRigScalar(char.browR.position.y, browY, 12, safeDt);
  char.browL.rotation.z = blendRigScalar(char.browL.rotation.z, Math.PI / 2 + browTilt, 12, safeDt);
  char.browR.rotation.z = blendRigScalar(char.browR.rotation.z, Math.PI / 2 - browTilt, 12, safeDt);
  char.mouthMesh.scale.set(
    blendRigScalar(char.mouthMesh.scale.x, mouthScaleX, 14, safeDt),
    blendRigScalar(char.mouthMesh.scale.y, mouthScaleY, 16, safeDt),
    1
  );
}

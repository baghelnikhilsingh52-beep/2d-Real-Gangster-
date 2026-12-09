import * as THREE from 'three';
import { RockCollider, TreeCollider } from './types';
import {
  VINDHYA_PEAK_CENTER,
  VINDHYA_PEAK_HEIGHT,
  VINDHYA_SUMMIT_POS,
  VINDHYA_TRAIL_WAYPOINTS,
  WORLD_CHUNK_SIZE,
} from './worldData';
import { getChunkKey, groundHeightAt, terrainBedHeightAt } from './worldLogic';

interface MountainWildlifeActor {
  mesh: THREE.Group;
  kind: 'goat' | 'eagle';
  centerX: number;
  centerZ: number;
  radius: number;
  baseY: number;
  phase: number;
  speed: number;
}

export class MountainExplorationSystem {
  public readonly group = new THREE.Group();
  public readonly mountainTrees: TreeCollider[] = [];
  public readonly mountainRocks: RockCollider[] = [];
  private wildlife: MountainWildlifeActor[] = [];

  constructor() {
    this.buildHighResMountainCap();
    this.buildMountainAccessRoadAndTrail();
    this.buildSummitViewpoint();
    this.buildAlpineVegetationAndRocks();
    this.buildMountainWildlife();
  }

  private buildHighResMountainCap(): void {
    // High-resolution sculpted vertex-colored rocky mountain mesh matching terrainBedHeightAt exactly
    const size = VINDHYA_PEAK_CENTER.radius * 2.15;
    const segs = 68;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cLow = new THREE.Color('#4d6b38'); // lush alpine pine & grass slope
    const cMid = new THREE.Color('#6b635b'); // weathered basalt & granite rock face
    const cHigh = new THREE.Color('#94a3b8'); // high crag ridge stone
    const cSnow = new THREE.Color('#f1f5f9'); // crisp snow-dusted summit cap
    const cTrail = new THREE.Color('#b08d63'); // dirt/stone hiking trail
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const lz = pos.getZ(i);
      const wx = VINDHYA_PEAK_CENTER.x + lx;
      const wz = VINDHYA_PEAK_CENTER.z + lz;
      const h = terrainBedHeightAt(wx, wz);
      // Slight +0.08 vertical offset only where elevated so zero Z-fighting with base terrain
      const dist = Math.hypot(lx, lz);
      const fade = Math.max(0, Math.min(1, (VINDHYA_PEAK_CENTER.radius - dist) / 14));
      pos.setY(i, h > 0.35 ? h + 0.08 * fade : h - 0.18);

      // Compute vertex biome tint by elevation (grass -> rock -> ridge -> alpine snow cap)
      if (h < 16) {
        tmp.copy(cLow).lerp(cMid, Math.max(0, (h - 5) / 11));
      } else if (h < 38) {
        tmp.copy(cMid).lerp(cHigh, Math.max(0, (h - 16) / 22));
      } else if (h < 52) {
        tmp.copy(cHigh).lerp(cSnow, Math.max(0, (h - 40) / 12));
      } else {
        tmp.copy(cSnow);
      }

      // Highlight the winding hiking trail corridor
      for (let w = 0; w < VINDHYA_TRAIL_WAYPOINTS.length - 1; w++) {
        const a = VINDHYA_TRAIL_WAYPOINTS[w];
        const b = VINDHYA_TRAIL_WAYPOINTS[w + 1];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len2 = Math.max(1, dx * dx + dz * dz);
        const t = Math.max(0, Math.min(1, ((wx - a.x) * dx + (wz - a.z) * dz) / len2));
        const px = a.x + dx * t;
        const pz = a.z + dz * t;
        if (Math.hypot(wx - px, wz - pz) < 4.4) {
          tmp.lerp(cTrail, 0.72);
          break;
        }
      }

      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.04,
      flatShading: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(VINDHYA_PEAK_CENTER.x, 0, VINDHYA_PEAK_CENTER.z);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    this.group.add(mesh);
  }

  private buildMountainAccessRoadAndTrail(): void {
    // Vehicle-accessible mountain road slabs climbing smoothly from Base (-308) to Observatory Plateau (-378)
    const roadMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.88 });
    const stripeMat = new THREE.MeshBasicMaterial({ color: '#facc15' });
    const segCount = 14;
    for (let i = 0; i < segCount; i++) {
      const z0 = -308 - (i / segCount) * 68;
      const z1 = -308 - ((i + 1) / segCount) * 68;
      const y0 = groundHeightAt(0, z0);
      const y1 = groundHeightAt(0, z1);
      const midZ = (z0 + z1) * 0.5;
      const midY = (y0 + y1) * 0.5 + 0.14;
      const dz = Math.abs(z1 - z0);
      const dy = y1 - y0;
      const segLen = Math.hypot(dz, dy) + 0.35;
      const pitch = Math.atan2(dy, dz);

      const seg = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.22, segLen), roadMat);
      seg.position.set(0, midY, midZ);
      seg.rotation.x = pitch;
      seg.receiveShadow = true;
      this.group.add(seg);

      if (i % 2 === 0) {
        const dash = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, segLen * 0.55), stripeMat);
        dash.position.set(0, midY + 0.02, midZ);
        dash.rotation.x = pitch;
        this.group.add(dash);
      }
    }

    // Wooden Trail Signposts & Rocky Climbing Steps along the hiking trail to the 62m Peak
    const postMat = new THREE.MeshStandardMaterial({ color: '#7c4a21', roughness: 0.85 });
    const signMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.5 });
    const rockStepMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.9 });

    for (let i = 0; i < VINDHYA_TRAIL_WAYPOINTS.length; i++) {
      const wp = VINDHYA_TRAIL_WAYPOINTS[i];
      const y = groundHeightAt(wp.x, wp.z);

      // Trail Cairn & Signpost
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 2.2, 7), postMat);
      post.position.set(wp.x + 2.6, y + 1.0, wp.z);
      const sign = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.45, 0.12), signMat);
      sign.position.set(wp.x + 2.6, y + 1.85, wp.z);
      this.group.add(post, sign);

      // Stepping boulders between waypoints for exciting rock-to-rock jumping
      if (i < VINDHYA_TRAIL_WAYPOINTS.length - 1) {
        const next = VINDHYA_TRAIL_WAYPOINTS[i + 1];
        for (let s = 1; s <= 4; s++) {
          const t = s / 5;
          const bx = wp.x + (next.x - wp.x) * t + ((s % 2 === 0 ? 1 : -1) * 1.4);
          const bz = wp.z + (next.z - wp.z) * t;
          const by = groundHeightAt(bx, bz);
          const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 0), rockStepMat);
          boulder.scale.set(1.3, 0.55, 1.2);
          boulder.position.set(bx, by + 0.2, bz);
          boulder.castShadow = true;
          boulder.receiveShadow = true;
          this.group.add(boulder);
        }
      }
    }
  }

  private buildSummitViewpoint(): void {
    // Vindhya Summit Peak Viewpoint Pavilion at (0, 62m, -435)
    const sx = VINDHYA_SUMMIT_POS.x;
    const sz = VINDHYA_SUMMIT_POS.z;
    const sy = VINDHYA_PEAK_HEIGHT;

    const stoneMat = new THREE.MeshStandardMaterial({ color: '#d6c7b2', roughness: 0.78 });
    const roofMat = new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.45, metalness: 0.2 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.25, metalness: 0.78 });

    const deck = new THREE.Mesh(new THREE.CylinderGeometry(8.8, 9.8, 0.75, 16), stoneMat);
    deck.position.set(sx, sy + 0.06, sz);
    deck.receiveShadow = true;
    this.group.add(deck);

    // Traditional Chhatri Viewpoint Pavilion (4 sandstone pillars + dome)
    for (const [px, pz] of [
      [-3.4, -3.4],
      [3.4, -3.4],
      [-3.4, 3.4],
      [3.4, 3.4],
    ]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 4.2, 8), stoneMat);
      col.position.set(sx + px, sy + 2.4, sz + pz);
      col.castShadow = true;
      this.group.add(col);
    }
    const chhatriBase = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.45, 7.8), stoneMat);
    chhatriBase.position.set(sx, sy + 4.6, sz);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(3.4, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      roofMat
    );
    dome.position.set(sx, sy + 4.8, sz);
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.2, 8), goldMat);
    finial.position.set(sx, sy + 8.6, sz);
    this.group.add(chhatriBase, dome, finial);

    // Summit Flagpole & Scenic Telescope
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 7.5, 8), goldMat);
    pole.position.set(sx + 6.4, sy + 4.0, sz - 2.0);
    const flagSaffron = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.65, 0.08),
      new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.6 })
    );
    flagSaffron.position.set(sx + 7.7, sy + 7.2, sz - 2.0);
    const flagWhite = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.65, 0.08),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.6 })
    );
    flagWhite.position.set(sx + 7.7, sy + 6.55, sz - 2.0);
    const flagGreen = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.65, 0.08),
      new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.6 })
    );
    flagGreen.position.set(sx + 7.7, sy + 5.9, sz - 2.0);
    this.group.add(pole, flagSaffron, flagWhite, flagGreen);
  }

  private buildAlpineVegetationAndRocks(): void {
    // Alpine Deodar Pines & Granite Crags scattered naturally across lower & mid mountain slopes
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c3c22', roughness: 0.92 });
    const pineMat = new THREE.MeshStandardMaterial({ color: '#1e5235', roughness: 0.85 });
    const rockMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.92 });

    const treePositions: { x: number; z: number; scale: number }[] = [];
    for (let i = 0; i < 64; i++) {
      const ang = i * 2.39996; // golden angle
      const rad = 28 + Math.sqrt(i / 64) * (VINDHYA_PEAK_CENTER.radius - 32);
      const wx = VINDHYA_PEAK_CENTER.x + Math.cos(ang) * rad;
      const wz = VINDHYA_PEAK_CENTER.z + Math.sin(ang) * rad;
      // Keep mountain road & Observatory plateau clear
      if (Math.abs(wx) < 15 && wz > -395 && wz < -300) continue;
      if (Math.hypot(wx, wz + 378) < 24) continue;
      const y = groundHeightAt(wx, wz);
      if (y < 2 || y > 46) continue;
      treePositions.push({ x: wx, z: wz, scale: 0.85 + (i % 4) * 0.14 });
    }

    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.36, 3.2, 6);
    const coneGeo = new THREE.ConeGeometry(2.1, 6.2, 7);
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
    const cones = new THREE.InstancedMesh(coneGeo, pineMat, treePositions.length);
    const dummy = new THREE.Object3D();

    treePositions.forEach((tp, idx) => {
      const y = groundHeightAt(tp.x, tp.z);
      dummy.position.set(tp.x, y + 1.5 * tp.scale, tp.z);
      dummy.scale.setScalar(tp.scale);
      dummy.rotation.set(0, idx * 1.1, 0);
      dummy.updateMatrix();
      trunks.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(tp.x, y + 5.1 * tp.scale, tp.z);
      dummy.updateMatrix();
      cones.setMatrixAt(idx, dummy.matrix);

      this.mountainTrees.push({
        id: `mtn_pine_${idx}`,
        x: tp.x,
        z: tp.z,
        radius: 0.62 * tp.scale,
        height: 8.5 * tp.scale,
        chunkKey: getChunkKey(tp.x, tp.z, WORLD_CHUNK_SIZE),
      });
    });
    trunks.instanceMatrix.needsUpdate = true;
    cones.instanceMatrix.needsUpdate = true;
    trunks.computeBoundingSphere();
    cones.computeBoundingSphere();
    this.group.add(trunks, cones);

    // Dramatic Rocky Outcrops & Cliffs on the upper slopes with solid 3D rock colliders!
    const rockGeo = new THREE.DodecahedronGeometry(2.6, 0);
    const rockPlacements: { x: number; y: number; z: number; sx: number; sy: number; sz: number; idx: number }[] = [];
    for (let i = 0; i < 42; i++) {
      const a = (i / 42) * Math.PI * 2 + 0.25;
      const r = 22 + (i % 5) * 20;
      const rx = VINDHYA_PEAK_CENTER.x + Math.cos(a) * r;
      const rz = VINDHYA_PEAK_CENTER.z + Math.sin(a) * r;
      // Keep paved observatory access road & summit platform clear of boulders
      if (Math.abs(rx) < 13.5 && rz > -398) continue;
      if (Math.hypot(rx - VINDHYA_SUMMIT_POS.x, rz - VINDHYA_SUMMIT_POS.z) < 16) continue;
      const ry = groundHeightAt(rx, rz);
      const sx = 1.1 + (i % 3) * 0.38;
      const sy = 0.78 + (i % 2) * 0.42;
      const sz = 1.0 + (i % 4) * 0.28;
      rockPlacements.push({ x: rx, y: ry, z: rz, sx, sy, sz, idx: i });
      this.mountainRocks.push({
        id: `mtn_rock_${rockPlacements.length}`,
        x: rx,
        y: ry,
        z: rz,
        radius: 2.25 * Math.max(sx, sz) * 0.85,
        height: 2.6 * sy + 0.9,
        chunkKey: getChunkKey(rx, rz, WORLD_CHUNK_SIZE),
      });
    }

    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockPlacements.length);
    rockPlacements.forEach((rp, idx) => {
      dummy.position.set(rp.x, rp.y + 0.65, rp.z);
      dummy.scale.set(rp.sx, rp.sy, rp.sz);
      dummy.rotation.set(rp.idx * 0.3, rp.idx * 0.8, 0);
      dummy.updateMatrix();
      rocks.setMatrixAt(idx, dummy.matrix);
    });
    rocks.instanceMatrix.needsUpdate = true;
    rocks.computeBoundingSphere();
    this.group.add(rocks);
  }

  private buildMountainWildlife(): void {
    // 5 Mountain Goats grazing on alpine slopes + 4 Soaring Himalayan Eagles circling the 62m summit
    const goatBodyMat = new THREE.MeshStandardMaterial({ color: '#e7e5e4', roughness: 0.85 });
    const hornMat = new THREE.MeshStandardMaterial({ color: '#44403c', roughness: 0.6 });

    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.46, 0.95), goatBodyMat);
      body.position.y = 0.62;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.34), goatBodyMat);
      head.position.set(0, 0.88, 0.56);
      const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.32, 5), hornMat);
      hornL.position.set(-0.09, 1.08, 0.48);
      hornL.rotation.x = -0.5;
      const hornR = hornL.clone();
      hornR.position.x = 0.09;
      for (const [lx, lz] of [
        [-0.18, 0.32],
        [0.18, 0.32],
        [-0.18, -0.32],
        [0.18, -0.32],
      ]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.48, 6), hornMat);
        leg.position.set(lx, 0.24, lz);
        g.add(leg);
      }
      g.add(body, head, hornL, hornR);
      const ang = (i / 5) * Math.PI * 2;
      const cx = VINDHYA_PEAK_CENTER.x + Math.cos(ang) * 46;
      const cz = VINDHYA_PEAK_CENTER.z + Math.sin(ang) * 46;
      g.position.set(cx, groundHeightAt(cx, cz), cz);
      this.group.add(g);
      this.wildlife.push({
        mesh: g,
        kind: 'goat',
        centerX: cx,
        centerZ: cz,
        radius: 6 + i * 1.5,
        baseY: 0,
        phase: i * 1.3,
        speed: 0.26 + i * 0.03,
      });
    }

    const eagleMat = new THREE.MeshStandardMaterial({ color: '#57361d', roughness: 0.7 });
    for (let i = 0; i < 4; i++) {
      const e = new THREE.Group();
      const torso = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.1, 6), eagleMat);
      torso.rotation.x = Math.PI / 2;
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.42), eagleMat);
      wingL.position.set(-0.78, 0, 0.05);
      const wingR = wingL.clone();
      wingR.position.x = 0.78;
      e.add(torso, wingL, wingR);
      this.group.add(e);
      this.wildlife.push({
        mesh: e,
        kind: 'eagle',
        centerX: VINDHYA_SUMMIT_POS.x,
        centerZ: VINDHYA_SUMMIT_POS.z,
        radius: 26 + i * 11,
        baseY: VINDHYA_PEAK_HEIGHT + 12 + i * 4.5,
        phase: i * 1.57,
        speed: 0.42 + i * 0.05,
      });
    }
  }

  public update(elapsedSec: number): void {
    for (let i = 0; i < this.wildlife.length; i++) {
      const w = this.wildlife[i];
      const ang = elapsedSec * w.speed + w.phase;
      const nx = w.centerX + Math.cos(ang) * w.radius;
      const nz = w.centerZ + Math.sin(ang) * w.radius;
      if (w.kind === 'goat') {
        const ny = groundHeightAt(nx, nz);
        w.mesh.position.set(nx, ny, nz);
        w.mesh.rotation.y = -ang;
      } else {
        const ny = w.baseY + Math.sin(elapsedSec * 1.6 + w.phase) * 2.2;
        w.mesh.position.set(nx, ny, nz);
        w.mesh.rotation.y = -ang;
        w.mesh.rotation.z = 0.25;
      }
    }
  }
}

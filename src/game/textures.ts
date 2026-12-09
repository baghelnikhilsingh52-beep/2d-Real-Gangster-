import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphaltMap: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  grassMap: THREE.CanvasTexture;
  sandstoneMap: THREE.CanvasTexture;
  sandstoneBump: THREE.CanvasTexture;
  plazaTileMap: THREE.CanvasTexture;
  waterMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  glassFacadeMap: THREE.CanvasTexture;
  brickFacadeMap: THREE.CanvasTexture;
  fabricBump: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));

  // 1. Indian Asphalt Road Texture with white dashed lane markings & dusty shoulder
  const [roadC, roadCtx] = makeCanvas(256, 256);
  roadCtx.fillStyle = '#33363b';
  roadCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    const shade = 44 + ((i * 19) % 24);
    roadCtx.fillStyle = `rgb(${shade},${shade + 1},${shade + 3})`;
    roadCtx.fillRect(x, y, 2, 2);
  }
  roadCtx.fillStyle = 'rgba(182, 134, 92, 0.42)';
  roadCtx.fillRect(0, 0, 14, 256);
  roadCtx.fillRect(242, 0, 14, 256);
  roadCtx.fillStyle = '#e7e2d5';
  roadCtx.fillRect(18, 0, 5, 256);
  roadCtx.fillRect(233, 0, 5, 256);
  roadCtx.fillStyle = '#f1c24b';
  for (let y = 12; y < 256; y += 64) {
    roadCtx.fillRect(124, y, 8, 36);
  }
  const asphaltMap = new THREE.CanvasTexture(roadC);
  asphaltMap.colorSpace = THREE.SRGBColorSpace;
  asphaltMap.wrapS = THREE.RepeatWrapping;
  asphaltMap.wrapT = THREE.RepeatWrapping;
  asphaltMap.anisotropy = aniso;

  const [roadBC, roadBCtx] = makeCanvas(128, 128);
  roadBCtx.fillStyle = '#808080';
  roadBCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 1200; i++) {
    const v = 96 + ((i * 37) % 64);
    roadBCtx.fillStyle = `rgb(${v},${v},${v})`;
    roadBCtx.fillRect((i * 29) % 128, (i * 61) % 128, 2, 2);
  }
  const asphaltBump = new THREE.CanvasTexture(roadBC);
  asphaltBump.wrapS = THREE.RepeatWrapping;
  asphaltBump.wrapT = THREE.RepeatWrapping;

  // 2. Warm Indian Grass & Loamy Earth Terrain Texture
  const [grassC, grassCtx] = makeCanvas(256, 256);
  grassCtx.fillStyle = '#5c7c44';
  grassCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const x = (i * 41) % 256;
    const y = (i * 83) % 256;
    const warm = i % 5 === 0;
    grassCtx.fillStyle = warm ? '#787e42' : i % 2 === 0 ? '#4d6d39' : '#698a4a';
    grassCtx.fillRect(x, y, 3, 3);
  }
  const grassMap = new THREE.CanvasTexture(grassC);
  grassMap.colorSpace = THREE.SRGBColorSpace;
  grassMap.wrapS = THREE.RepeatWrapping;
  grassMap.wrapT = THREE.RepeatWrapping;
  grassMap.repeat.set(36, 36);
  grassMap.anisotropy = aniso;

  // 3. Jaipur Sandstone / Terracotta Masonry Texture + Bump
  const [stoneC, stoneCtx] = makeCanvas(256, 256);
  stoneCtx.fillStyle = '#d8b498';
  stoneCtx.fillRect(0, 0, 256, 256);
  const rows = 8;
  const rowH = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * 32;
    for (let c = -1; c < 5; c++) {
      const bx = c * 64 + offset;
      const by = r * rowH;
      const tint = ((r * 7 + c * 13) % 18) - 9;
      stoneCtx.fillStyle = `rgb(${224 + tint}, ${196 + tint}, ${168 + tint})`;
      stoneCtx.fillRect(bx + 2, by + 2, 60, rowH - 4);
    }
  }
  const sandstoneMap = new THREE.CanvasTexture(stoneC);
  sandstoneMap.colorSpace = THREE.SRGBColorSpace;
  sandstoneMap.wrapS = THREE.RepeatWrapping;
  sandstoneMap.wrapT = THREE.RepeatWrapping;
  sandstoneMap.repeat.set(2, 2);
  sandstoneMap.anisotropy = aniso;

  const [stoneBC, stoneBCtx] = makeCanvas(128, 128);
  stoneBCtx.fillStyle = '#c0c0c0';
  stoneBCtx.fillRect(0, 0, 128, 128);
  stoneBCtx.strokeStyle = '#484848';
  stoneBCtx.lineWidth = 2;
  for (let r = 0; r < 8; r++) {
    const y = r * 16;
    stoneBCtx.beginPath();
    stoneBCtx.moveTo(0, y);
    stoneBCtx.lineTo(128, y);
    stoneBCtx.stroke();
    const off = (r % 2) * 16;
    for (let c = 0; c < 4; c++) {
      stoneBCtx.beginPath();
      stoneBCtx.moveTo(c * 32 + off, y);
      stoneBCtx.lineTo(c * 32 + off, y + 16);
      stoneBCtx.stroke();
    }
  }
  const sandstoneBump = new THREE.CanvasTexture(stoneBC);
  sandstoneBump.wrapS = THREE.RepeatWrapping;
  sandstoneBump.wrapT = THREE.RepeatWrapping;
  sandstoneBump.repeat.set(2, 2);

  // 4. Chowk Courtyard Heritage Tile
  const [tileC, tileCtx] = makeCanvas(256, 256);
  tileCtx.fillStyle = '#d9b58b';
  tileCtx.fillRect(0, 0, 256, 256);
  tileCtx.strokeStyle = '#9e6f4a';
  tileCtx.lineWidth = 3;
  for (let i = 0; i <= 256; i += 64) {
    tileCtx.beginPath();
    tileCtx.moveTo(i, 0);
    tileCtx.lineTo(i, 256);
    tileCtx.stroke();
    tileCtx.beginPath();
    tileCtx.moveTo(0, i);
    tileCtx.lineTo(256, i);
    tileCtx.stroke();
  }
  tileCtx.fillStyle = 'rgba(191, 91, 56, 0.25)';
  for (let x = 0; x < 256; x += 64) {
    for (let y = 0; y < 256; y += 64) {
      tileCtx.beginPath();
      tileCtx.moveTo(x + 32, y + 10);
      tileCtx.lineTo(x + 54, y + 32);
      tileCtx.lineTo(x + 32, y + 54);
      tileCtx.lineTo(x + 10, y + 32);
      tileCtx.closePath();
      tileCtx.fill();
    }
  }
  const plazaTileMap = new THREE.CanvasTexture(tileC);
  plazaTileMap.colorSpace = THREE.SRGBColorSpace;
  plazaTileMap.wrapS = THREE.RepeatWrapping;
  plazaTileMap.wrapT = THREE.RepeatWrapping;
  plazaTileMap.repeat.set(6, 6);
  plazaTileMap.anisotropy = aniso;

  // 5. Shimmering River Water Texture
  const [waterC, waterCtx] = makeCanvas(256, 256);
  waterCtx.fillStyle = '#256c82';
  waterCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 10) {
    waterCtx.fillStyle = y % 20 === 0 ? 'rgba(130, 210, 232, 0.24)' : 'rgba(18, 65, 84, 0.25)';
    waterCtx.fillRect(0, y, 256, 5);
  }
  const waterMap = new THREE.CanvasTexture(waterC);
  waterMap.colorSpace = THREE.SRGBColorSpace;
  waterMap.wrapS = THREE.RepeatWrapping;
  waterMap.wrapT = THREE.RepeatWrapping;
  waterMap.repeat.set(6, 18);
  waterMap.anisotropy = aniso;

  // 6. Soft Radial Contact Shadow Disc
  const [shC, shCtx] = makeCanvas(128, 128);
  const grad = shCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(shC);

  // 7. High-Rise Glass Curtain-Wall Facade Map (mullions + subtle interior depth bands)
  const [glassC, glassCtx] = makeCanvas(256, 256);
  glassCtx.fillStyle = '#1e293b';
  glassCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r++) {
    const y = r * 32;
    glassCtx.fillStyle = '#334155';
    glassCtx.fillRect(0, y, 256, 5);
    for (let c = 0; c < 8; c++) {
      const x = c * 32;
      const gGrad = glassCtx.createLinearGradient(x, y + 5, x, y + 30);
      const lit = (r * 7 + c * 11) % 5 === 0;
      gGrad.addColorStop(0, lit ? '#93c5fd' : '#475569');
      gGrad.addColorStop(0.55, lit ? '#bae6fd' : '#334155');
      gGrad.addColorStop(1, '#1e293b');
      glassCtx.fillStyle = gGrad;
      glassCtx.fillRect(x + 2, y + 6, 28, 24);
    }
  }
  const glassFacadeMap = new THREE.CanvasTexture(glassC);
  glassFacadeMap.colorSpace = THREE.SRGBColorSpace;
  glassFacadeMap.wrapS = THREE.RepeatWrapping;
  glassFacadeMap.wrapT = THREE.RepeatWrapping;
  glassFacadeMap.repeat.set(2, 4);
  glassFacadeMap.anisotropy = aniso;

  // 8. Architectural Brick & Plaster Facade Map
  const [brickC, brickCtx] = makeCanvas(256, 256);
  brickCtx.fillStyle = '#d6c4b0';
  brickCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 16; r++) {
    const off = (r % 2) * 16;
    for (let c = -1; c < 9; c++) {
      const shade = ((r * 13 + c * 7) % 16) - 8;
      brickCtx.fillStyle = `rgb(${214 + shade}, ${196 + shade}, ${178 + shade})`;
      brickCtx.fillRect(c * 32 + off + 1, r * 16 + 1, 30, 14);
    }
  }
  const brickFacadeMap = new THREE.CanvasTexture(brickC);
  brickFacadeMap.colorSpace = THREE.SRGBColorSpace;
  brickFacadeMap.wrapS = THREE.RepeatWrapping;
  brickFacadeMap.wrapT = THREE.RepeatWrapping;
  brickFacadeMap.repeat.set(2, 2);
  brickFacadeMap.anisotropy = aniso;

  // 9. Woven Clothing Fabric Micro-Bump Texture
  const [fabC, fabCtx] = makeCanvas(128, 128);
  fabCtx.fillStyle = '#808080';
  fabCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    for (let x = 0; x < 128; x += 4) {
      const weave = ((x + y) / 4) % 2 === 0 ? 156 : 104;
      fabCtx.fillStyle = `rgb(${weave},${weave},${weave})`;
      fabCtx.fillRect(x, y, 2, 2);
    }
  }
  const fabricBump = new THREE.CanvasTexture(fabC);
  fabricBump.wrapS = THREE.RepeatWrapping;
  fabricBump.wrapT = THREE.RepeatWrapping;
  fabricBump.repeat.set(4, 4);

  // 10. Architectural Concrete Panel Bump Texture
  const [concC, concCtx] = makeCanvas(128, 128);
  concCtx.fillStyle = '#909090';
  concCtx.fillRect(0, 0, 128, 128);
  concCtx.strokeStyle = '#525252';
  concCtx.lineWidth = 2;
  for (let i = 0; i <= 128; i += 32) {
    concCtx.beginPath();
    concCtx.moveTo(i, 0);
    concCtx.lineTo(i, 128);
    concCtx.stroke();
    concCtx.beginPath();
    concCtx.moveTo(0, i);
    concCtx.lineTo(128, i);
    concCtx.stroke();
  }
  for (let i = 0; i < 600; i++) {
    const v = 122 + ((i * 23) % 34);
    concCtx.fillStyle = `rgb(${v},${v},${v})`;
    concCtx.fillRect((i * 31) % 128, (i * 59) % 128, 2, 2);
  }
  const concreteBump = new THREE.CanvasTexture(concC);
  concreteBump.wrapS = THREE.RepeatWrapping;
  concreteBump.wrapT = THREE.RepeatWrapping;
  concreteBump.repeat.set(3, 3);

  return {
    asphaltMap,
    asphaltBump,
    grassMap,
    sandstoneMap,
    sandstoneBump,
    plazaTileMap,
    waterMap,
    contactShadowMap,
    glassFacadeMap,
    brickFacadeMap,
    fabricBump,
    concreteBump,
    dispose: () => {
      asphaltMap.dispose();
      asphaltBump.dispose();
      grassMap.dispose();
      sandstoneMap.dispose();
      sandstoneBump.dispose();
      plazaTileMap.dispose();
      waterMap.dispose();
      contactShadowMap.dispose();
      glassFacadeMap.dispose();
      brickFacadeMap.dispose();
      fabricBump.dispose();
      concreteBump.dispose();
    },
  };
}

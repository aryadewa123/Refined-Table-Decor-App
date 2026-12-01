import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export interface SharedReceptacleGeometries {
  crownRaysGeo: THREE.BufferGeometry;
  filamentsGeo: THREE.BufferGeometry;
  anthersGeo: THREE.BufferGeometry;
  dispose: () => void;
}

export interface BotanicalTextureSet {
  petalAlbedo: THREE.CanvasTexture;
  petalBump: THREE.CanvasTexture;
  petalRoughness: THREE.CanvasTexture;
  cosmosAlbedo: THREE.CanvasTexture;
  cosmosDiscAlbedo: THREE.CanvasTexture;
  cosmosDiscBump: THREE.CanvasTexture;
  stemAlbedo: THREE.CanvasTexture;
  stemBump: THREE.CanvasTexture;
  leafAlbedo: THREE.CanvasTexture;
  leafBump: THREE.CanvasTexture;
  groundAlbedo: THREE.CanvasTexture;
  groundBump: THREE.CanvasTexture;
  dispose: () => void;
}

function pseudoNoise(x: number, y: number): number {
  const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

export function createBotanicalTextureSet(maxAnisotropy: number): BotanicalTextureSet {
  const size = 512;

  // 1. Poppy Petal Albedo (layered scarlet-vermilion pigment, dark plum basal blotch, silk veins)
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.98,
    size * 0.03,
    size * 0.5,
    size * 0.42,
    size * 0.72
  );
  grad.addColorStop(0, '#3D070A');
  grad.addColorStop(0.18, '#8E1011');
  grad.addColorStop(0.36, '#C8221A');
  grad.addColorStop(0.72, '#DF3927');
  grad.addColorStop(0.92, '#EC563D');
  grad.addColorStop(1, '#F26B4F');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle organic pigment mottling across petal body
  for (let i = 0; i < 160; i++) {
    const rx = pseudoNoise(i, 1.3) * size;
    const ry = pseudoNoise(i, 4.7) * size * 0.85;
    const rad = 14 + pseudoNoise(i, 9.1) * 42;
    const patch = ctx.createRadialGradient(rx, ry, 0, rx, ry, rad);
    const warm = i % 2 === 0;
    patch.addColorStop(0, warm ? 'rgba(255, 130, 95, 0.08)' : 'rgba(135, 14, 16, 0.08)');
    patch.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = patch;
    ctx.beginPath();
    ctx.arc(rx, ry, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Characteristic dark velvety plum-obsidian basal blotch with feathered halo (v=0 -> bottom of UV)
  const haloGrad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.96,
    size * 0.14,
    size * 0.5,
    size * 0.9,
    size * 0.3
  );
  haloGrad.addColorStop(0, 'rgba(255, 226, 210, 0.28)');
  haloGrad.addColorStop(0.45, 'rgba(255, 195, 175, 0.12)');
  haloGrad.addColorStop(1, 'rgba(200, 34, 26, 0)');
  ctx.fillStyle = haloGrad;
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.92, size * 0.31, 0, Math.PI * 2);
  ctx.fill();

  const blotchGrad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.97,
    4,
    size * 0.5,
    size * 0.93,
    size * 0.24
  );
  blotchGrad.addColorStop(0, 'rgba(15, 6, 10, 0.98)');
  blotchGrad.addColorStop(0.55, 'rgba(34, 9, 15, 0.9)');
  blotchGrad.addColorStop(0.82, 'rgba(72, 12, 18, 0.45)');
  blotchGrad.addColorStop(1, 'rgba(130, 18, 18, 0)');
  ctx.fillStyle = blotchGrad;
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.95, size * 0.25, 0, Math.PI * 2);
  ctx.fill();

  // Radiating dark streaks from basal blotch
  for (let i = 0; i < 24; i++) {
    const t = (i / 23) * 2 - 1;
    ctx.strokeStyle = 'rgba(20, 6, 12, 0.42)';
    ctx.lineWidth = 1.4 + (i % 3) * 0.7;
    ctx.beginPath();
    ctx.moveTo(size * 0.5 + t * 10, size);
    ctx.quadraticCurveTo(
      size * 0.5 + t * 44,
      size * 0.86,
      size * 0.5 + t * 92,
      size * (0.72 + (i % 4) * 0.03)
    );
    ctx.stroke();
  }

  // Radiating botanical silk veins & translucent crepe highlights
  for (let i = 0; i < 64; i++) {
    const t = (i / 63) * 2 - 1;
    const endX = size * 0.5 + t * size * 0.54;
    const cpX = size * 0.5 + t * size * 0.23;
    ctx.strokeStyle =
      i % 3 === 0 ? 'rgba(255, 190, 165, 0.19)' : 'rgba(92, 10, 12, 0.21)';
    ctx.lineWidth = i % 5 === 0 ? 1.6 : 0.85;
    ctx.beginPath();
    ctx.moveTo(size * 0.5 + t * 16, size);
    ctx.quadraticCurveTo(cpX, size * 0.54, endX, 0);
    ctx.stroke();
  }

  const petalAlbedo = new THREE.CanvasTexture(albedoCanvas);
  petalAlbedo.colorSpace = THREE.SRGBColorSpace;
  petalAlbedo.anisotropy = maxAnisotropy;

  // 2. Poppy Petal Bump Map (radiating silk pleat ridges + fine crepe-paper wrinkles)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 72; i++) {
    const t = (i / 71) * 2 - 1;
    const endX = size * 0.5 + t * size * 0.54;
    const cpX = size * 0.5 + t * size * 0.24;
    bCtx.strokeStyle =
      i % 2 === 0 ? 'rgba(242, 242, 242, 0.36)' : 'rgba(30, 30, 30, 0.36)';
    bCtx.lineWidth = 2.8;
    bCtx.beginPath();
    bCtx.moveTo(size * 0.5 + t * 14, size);
    bCtx.quadraticCurveTo(cpX, size * 0.55, endX, 0);
    bCtx.stroke();
  }

  // Transverse bud-unfolding crepe crinkles across upper two-thirds
  for (let y = 24; y < size * 0.78; y += 14) {
    bCtx.strokeStyle =
      (y / 14) % 2 === 0 ? 'rgba(220, 220, 220, 0.16)' : 'rgba(42, 42, 42, 0.16)';
    bCtx.lineWidth = 2.0;
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    for (let x = 0; x <= size; x += 32) {
      const wave = Math.sin(x * 0.045 + y * 0.1) * 4.5;
      bCtx.lineTo(x, y + wave);
    }
    bCtx.stroke();
  }

  const petalBump = new THREE.CanvasTexture(bumpCanvas);
  petalBump.anisotropy = maxAnisotropy;

  // 3. Poppy Petal Roughness Map (velvety matte basal blotch -> satiny silk outer petal)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 256;
  roughCanvas.height = 256;
  const rCtx = roughCanvas.getContext('2d')!;
  const rGrad = rCtx.createRadialGradient(128, 246, 10, 128, 120, 190);
  rGrad.addColorStop(0, '#D8D8D8'); // Velvety matte blotch (~0.85 roughness)
  rGrad.addColorStop(0.28, '#8C8C8C'); // Satiny mid petal (~0.55)
  rGrad.addColorStop(0.75, '#686868'); // Translucent silk sheen (~0.41)
  rGrad.addColorStop(1, '#7A7A7A');
  rCtx.fillStyle = rGrad;
  rCtx.fillRect(0, 0, 256, 256);

  const petalRoughness = new THREE.CanvasTexture(roughCanvas);
  petalRoughness.anisotropy = maxAnisotropy;

  // 4. White/Blush Cosmos Petal Albedo (subtle warm throat + delicate longitudinal veins)
  const cosCanvas = document.createElement('canvas');
  cosCanvas.width = 256;
  cosCanvas.height = 256;
  const cCtx = cosCanvas.getContext('2d')!;
  const cGrad = cCtx.createLinearGradient(0, 256, 0, 0);
  cGrad.addColorStop(0, '#E9D69C'); // Warm golden-cream nectar throat
  cGrad.addColorStop(0.16, '#F7EFE5');
  cGrad.addColorStop(0.55, '#FCFBF8');
  cGrad.addColorStop(1, '#FFFFFF');
  cCtx.fillStyle = cGrad;
  cCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 20; i++) {
    const x = 24 + (i / 19) * 208;
    cCtx.strokeStyle =
      i % 2 === 0 ? 'rgba(204, 194, 178, 0.32)' : 'rgba(255, 255, 255, 0.45)';
    cCtx.lineWidth = i % 4 === 0 ? 1.5 : 0.9;
    cCtx.beginPath();
    cCtx.moveTo(128, 256);
    cCtx.lineTo(x, 0);
    cCtx.stroke();
  }
  const cosmosAlbedo = new THREE.CanvasTexture(cosCanvas);
  cosmosAlbedo.colorSpace = THREE.SRGBColorSpace;
  cosmosAlbedo.anisotropy = maxAnisotropy;

  // 5. Cosmos Composite Floret Disc (granular golden-amber ring)
  const discCanvas = document.createElement('canvas');
  discCanvas.width = 256;
  discCanvas.height = 256;
  const dCtx = discCanvas.getContext('2d')!;
  const dGrad = dCtx.createRadialGradient(128, 128, 12, 128, 128, 124);
  dGrad.addColorStop(0, '#8A5612');
  dGrad.addColorStop(0.45, '#C88922');
  dGrad.addColorStop(0.82, '#E9B63B');
  dGrad.addColorStop(1, '#F6D66A');
  dCtx.fillStyle = dGrad;
  dCtx.fillRect(0, 0, 256, 256);

  const discBumpCanvas = document.createElement('canvas');
  discBumpCanvas.width = 256;
  discBumpCanvas.height = 256;
  const dbCtx = discBumpCanvas.getContext('2d')!;
  dbCtx.fillStyle = '#555555';
  dbCtx.fillRect(0, 0, 256, 256);

  // Phyllotaxis floret seeds across the cosmos center disc
  for (let i = 0; i < 160; i++) {
    const angle = i * 2.399963;
    const rad = Math.sqrt(i / 160) * 116;
    const x = 128 + Math.cos(angle) * rad;
    const y = 128 + Math.sin(angle) * rad;
    const r = 3.2 + (i / 160) * 2.5;
    dCtx.fillStyle = i % 3 === 0 ? '#F9DC78' : i % 2 === 0 ? '#B87618' : '#D99B26';
    dCtx.beginPath();
    dCtx.arc(x, y, r, 0, Math.PI * 2);
    dCtx.fill();

    dbCtx.fillStyle = '#EAEAEA';
    dbCtx.beginPath();
    dbCtx.arc(x, y, r * 0.85, 0, Math.PI * 2);
    dbCtx.fill();
  }

  const cosmosDiscAlbedo = new THREE.CanvasTexture(discCanvas);
  cosmosDiscAlbedo.colorSpace = THREE.SRGBColorSpace;
  cosmosDiscAlbedo.anisotropy = maxAnisotropy;
  const cosmosDiscBump = new THREE.CanvasTexture(discBumpCanvas);
  cosmosDiscBump.anisotropy = maxAnisotropy;

  // 6. Stem Albedo & Bump (natural olive-sage with fine botanical fuzz & ribs)
  const stemCanvas = document.createElement('canvas');
  stemCanvas.width = 128;
  stemCanvas.height = 256;
  const sCtx = stemCanvas.getContext('2d')!;
  const sGrad = sCtx.createLinearGradient(0, 256, 0, 0);
  sGrad.addColorStop(0, '#3C5031');
  sGrad.addColorStop(0.5, '#4F6541');
  sGrad.addColorStop(1, '#637850');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 128, 256);

  const stemBumpCanvas = document.createElement('canvas');
  stemBumpCanvas.width = 128;
  stemBumpCanvas.height = 256;
  const sbCtx = stemBumpCanvas.getContext('2d')!;
  sbCtx.fillStyle = '#808080';
  sbCtx.fillRect(0, 0, 128, 256);

  for (let x = 0; x < 128; x += 8) {
    sCtx.strokeStyle = x % 16 === 0 ? 'rgba(165, 186, 138, 0.2)' : 'rgba(38, 52, 30, 0.22)';
    sCtx.lineWidth = 1.5;
    sCtx.beginPath();
    sCtx.moveTo(x, 0);
    sCtx.lineTo(x, 256);
    sCtx.stroke();

    sbCtx.strokeStyle = x % 16 === 0 ? '#B5B5B5' : '#585858';
    sbCtx.lineWidth = 1.5;
    sbCtx.beginPath();
    sbCtx.moveTo(x, 0);
    sbCtx.lineTo(x, 256);
    sbCtx.stroke();
  }
  // Fine silvery-white poppy stem hairs (trichomes)
  for (let i = 0; i < 140; i++) {
    const hx = pseudoNoise(i, 2.1) * 128;
    const hy = pseudoNoise(i, 7.9) * 256;
    sCtx.strokeStyle = 'rgba(222, 232, 206, 0.35)';
    sCtx.lineWidth = 0.8;
    sCtx.beginPath();
    sCtx.moveTo(hx, hy);
    sCtx.lineTo(hx + (i % 2 === 0 ? 3 : -3), hy - 5);
    sCtx.stroke();
  }

  const stemAlbedo = new THREE.CanvasTexture(stemCanvas);
  stemAlbedo.colorSpace = THREE.SRGBColorSpace;
  stemAlbedo.wrapS = THREE.RepeatWrapping;
  stemAlbedo.wrapT = THREE.RepeatWrapping;
  const stemBump = new THREE.CanvasTexture(stemBumpCanvas);
  stemBump.wrapS = THREE.RepeatWrapping;
  stemBump.wrapT = THREE.RepeatWrapping;

  // 7. Leaf Albedo & Bump (central midrib & lateral veins)
  const leafCanvas = document.createElement('canvas');
  leafCanvas.width = 256;
  leafCanvas.height = 256;
  const lCtx = leafCanvas.getContext('2d')!;
  const lGrad = lCtx.createLinearGradient(0, 256, 0, 0);
  lGrad.addColorStop(0, '#3D5233');
  lGrad.addColorStop(0.55, '#4F6743');
  lGrad.addColorStop(1, '#5D7650');
  lCtx.fillStyle = lGrad;
  lCtx.fillRect(0, 0, 256, 256);

  const leafBumpCanvas = document.createElement('canvas');
  leafBumpCanvas.width = 256;
  leafBumpCanvas.height = 256;
  const lbCtx = leafBumpCanvas.getContext('2d')!;
  lbCtx.fillStyle = '#808080';
  lbCtx.fillRect(0, 0, 256, 256);

  // Midrib
  lCtx.strokeStyle = 'rgba(164, 186, 138, 0.65)';
  lCtx.lineWidth = 4;
  lCtx.beginPath();
  lCtx.moveTo(128, 256);
  lCtx.lineTo(128, 6);
  lCtx.stroke();

  lbCtx.strokeStyle = '#DFDFDF';
  lbCtx.lineWidth = 4;
  lbCtx.beginPath();
  lbCtx.moveTo(128, 256);
  lbCtx.lineTo(128, 6);
  lbCtx.stroke();

  for (let i = 0; i < 10; i++) {
    const y = 230 - i * 21;
    for (const dir of [-1, 1]) {
      lCtx.strokeStyle = 'rgba(155, 178, 130, 0.42)';
      lCtx.lineWidth = 1.6;
      lCtx.beginPath();
      lCtx.moveTo(128, y);
      lCtx.quadraticCurveTo(128 + dir * 48, y - 10, 128 + dir * 108, y - 28);
      lCtx.stroke();

      lbCtx.strokeStyle = '#B8B8B8';
      lbCtx.lineWidth = 1.6;
      lbCtx.beginPath();
      lbCtx.moveTo(128, y);
      lbCtx.quadraticCurveTo(128 + dir * 48, y - 10, 128 + dir * 108, y - 28);
      lbCtx.stroke();
    }
  }

  const leafAlbedo = new THREE.CanvasTexture(leafCanvas);
  leafAlbedo.colorSpace = THREE.SRGBColorSpace;
  leafAlbedo.anisotropy = maxAnisotropy;
  const leafBump = new THREE.CanvasTexture(leafBumpCanvas);
  leafBump.anisotropy = maxAnisotropy;

  // 8. Crisp High-Detail Meadow Earth, Humus & Moss Turf Texture
  const gSize = 1024;
  const gCanvas = document.createElement('canvas');
  gCanvas.width = gSize;
  gCanvas.height = gSize;
  const gCtx = gCanvas.getContext('2d')!;
  gCtx.fillStyle = '#5D523E';
  gCtx.fillRect(0, 0, gSize, gSize);

  const gbCanvas = document.createElement('canvas');
  gbCanvas.width = gSize;
  gbCanvas.height = gSize;
  const gbCtx = gbCanvas.getContext('2d')!;
  gbCtx.fillStyle = '#808080';
  gbCtx.fillRect(0, 0, gSize, gSize);

  // Seamless wrapping soil & moss turf patches (drawn wrapped across edges for zero seams)
  for (let i = 0; i < 650; i++) {
    const x = pseudoNoise(i, 3.1) * gSize;
    const y = pseudoNoise(i, 8.4) * gSize;
    const r = 18 + pseudoNoise(i, 5.5) * 64;
    const tone =
      i % 3 === 0
        ? 'rgba(72, 92, 48, 0.34)' // Deep meadow moss
        : i % 2 === 0
          ? 'rgba(118, 102, 76, 0.28)' // Warm loam
          : 'rgba(56, 46, 34, 0.32)'; // Dark humus
    const patch = gCtx.createRadialGradient(x, y, 0, x, y, r);
    patch.addColorStop(0, tone);
    patch.addColorStop(1, 'rgba(0,0,0,0)');
    gCtx.fillStyle = patch;
    gCtx.beginPath();
    gCtx.arc(x, y, r, 0, Math.PI * 2);
    gCtx.fill();

    gbCtx.fillStyle = i % 2 === 0 ? 'rgba(215,215,215,0.22)' : 'rgba(48,48,48,0.22)';
    gbCtx.beginPath();
    gbCtx.arc(x, y, r * 0.45, 0, Math.PI * 2);
    gbCtx.fill();
  }

  // Fine botanical turf fibers, soil crumbs & micro-clover flecks
  for (let i = 0; i < 2400; i++) {
    const px = pseudoNoise(i, 11.7) * gSize;
    const py = pseudoNoise(i, 19.3) * gSize;
    const len = 3 + pseudoNoise(i, 23.1) * 9;
    const ang = pseudoNoise(i, 29.5) * Math.PI * 2;
    gCtx.strokeStyle =
      i % 4 === 0
        ? 'rgba(132, 146, 94, 0.42)'
        : i % 3 === 0
          ? 'rgba(84, 104, 58, 0.46)'
          : 'rgba(42, 34, 24, 0.48)';
    gCtx.lineWidth = 1.2 + (i % 2) * 0.6;
    gCtx.beginPath();
    gCtx.moveTo(px, py);
    gCtx.lineTo(px + Math.cos(ang) * len, py + Math.sin(ang) * len);
    gCtx.stroke();

    gbCtx.strokeStyle = i % 2 === 0 ? 'rgba(220,220,220,0.3)' : 'rgba(45,45,45,0.3)';
    gbCtx.lineWidth = 1.4;
    gbCtx.beginPath();
    gbCtx.moveTo(px, py);
    gbCtx.lineTo(px + Math.cos(ang) * len, py + Math.sin(ang) * len);
    gbCtx.stroke();
  }

  const groundAlbedo = new THREE.CanvasTexture(gCanvas);
  groundAlbedo.colorSpace = THREE.SRGBColorSpace;
  groundAlbedo.anisotropy = maxAnisotropy;
  groundAlbedo.wrapS = THREE.RepeatWrapping;
  groundAlbedo.wrapT = THREE.RepeatWrapping;
  groundAlbedo.repeat.set(11, 9);

  const groundBump = new THREE.CanvasTexture(gbCanvas);
  groundBump.anisotropy = maxAnisotropy;
  groundBump.wrapS = THREE.RepeatWrapping;
  groundBump.wrapT = THREE.RepeatWrapping;
  groundBump.repeat.set(11, 9);

  return {
    petalAlbedo,
    petalBump,
    petalRoughness,
    cosmosAlbedo,
    cosmosDiscAlbedo,
    cosmosDiscBump,
    stemAlbedo,
    stemBump,
    leafAlbedo,
    leafBump,
    groundAlbedo,
    groundBump,
    dispose: () => {
      petalAlbedo.dispose();
      petalBump.dispose();
      petalRoughness.dispose();
      cosmosAlbedo.dispose();
      cosmosDiscAlbedo.dispose();
      cosmosDiscBump.dispose();
      stemAlbedo.dispose();
      stemBump.dispose();
      leafAlbedo.dispose();
      leafBump.dispose();
      groundAlbedo.dispose();
      groundBump.dispose();
    },
  };
}

/**
 * Creates a cupped, organic ruffled 3D poppy petal BufferGeometry pivoted at the base claw (0,0,0).
 * Supports subtle morphological variants (0, 1, 2) so blooms look naturally asymmetrical.
 */
export function createSculptedPoppyPetalGeometry(
  widthScale = 1,
  lengthScale = 1,
  variant = 0
): THREE.BufferGeometry {
  const segU = 14;
  const segV = 12;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const phaseA = variant * 1.37;
  const phaseB = variant * 2.19;

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 at base claw, 1 at outer ruffled rim
    // Fan envelope: narrow claw widening smoothly to broad crinkled silk fan
    const waveEdge = 1 + Math.sin(v * 9.0 + phaseA) * 0.045 * v;
    const halfSpan =
      (0.01 + Math.pow(Math.max(0, Math.sin(v * Math.PI * 0.74)), 0.68) * 0.155 * waveEdge) * widthScale;

    for (let iu = 0; iu <= segU; iu++) {
      const uNorm = iu / segU; // 0..1
      const u = uNorm * 2 - 1; // -1..1

      const x = u * halfSpan;
      // Organic scalloped/notched upper petal contour (authentic Papaver margin)
      const rimArch = Math.sqrt(Math.max(0.06, 1 - u * u * 0.34));
      const marginScallop =
        (Math.sin(u * 11.0 + phaseA) * 0.008 + Math.cos(u * 19.0 - phaseB) * 0.004) *
        Math.pow(v, 2.2);
      const centerCleft = -Math.exp(-u * u * 26) * 0.012 * Math.pow(v, 3.0);
      const y = (v * 0.22 * (0.26 + 0.74 * rimArch) + marginScallop + centerCleft) * lengthScale;

      // Cupped bowl + longitudinal silk pleats + delicate bud-unfolding transverse crinkles
      const cup = Math.pow(v, 1.32) * 0.088 - u * u * 0.038 * v;
      const pleats = Math.sin(u * 16.0 + phaseA) * 0.0055 * v;
      const ruffle = Math.sin(u * 10.5 + v * 3.6 + phaseB) * 0.015 * v * v;
      const transverseCrepe = Math.sin(v * 22.0 + u * 4.5 + phaseA) * 0.0032 * v;
      const z = cup + pleats + ruffle + transverseCrepe;

      positions.push(x, y, z);
      uvs.push(uNorm, v);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates an elongated sculpted cosmos ray-floret petal with 3 shallow apical notches and 2 grooves.
 */
export function createCosmosPetalGeometry(): THREE.BufferGeometry {
  const segU = 8;
  const segV = 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const halfSpan = 0.006 + Math.sin(Math.pow(v, 0.78) * Math.PI * 0.86) * 0.042;
    for (let iu = 0; iu <= segU; iu++) {
      const uNorm = iu / segU;
      const u = uNorm * 2 - 1;
      const x = u * halfSpan;
      // Classic 3-toothed outer tip of Cosmos bipinnatus
      const tooth = v > 0.78 ? Math.cos(u * Math.PI * 2.5) * 0.0075 * ((v - 0.78) / 0.22) : 0;
      const y = v * 0.155 + tooth;
      // Two fine longitudinal channels + gentle backward reflex toward tip
      const grooves = Math.cos(u * Math.PI * 2.0) * 0.0028 * Math.sin(v * Math.PI);
      const arch = Math.pow(v, 1.55) * 0.032 - Math.pow(v, 3.0) * 0.012 - u * u * 0.006;
      const z = arch + grooves;
      positions.push(x, y, z);
      uvs.push(uNorm, v);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function mergeAndDisposeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const merged = mergeGeometries(normalized, false);
  parts.forEach((p) => p.dispose());
  normalized.forEach((p) => p.dispose());
  if (!merged) {
    return new THREE.BufferGeometry();
  }
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Merges all 8 green phyllary bracts of a cosmos involucre into 1 draw call.
 */
export function createMergedCosmosInvolucreGeometry(): THREE.BufferGeometry {
  const baseBract = new THREE.ConeGeometry(0.0065, 0.038, 4);
  baseBract.translate(0, 0.019, 0);

  const dummy = new THREE.Object3D();
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    dummy.position.set(Math.sin(angle) * 0.014, -0.002, Math.cos(angle) * 0.014);
    dummy.rotation.set(1.15, angle, 0, 'YXZ');
    dummy.updateMatrix();
    const g = baseBract.clone();
    g.applyMatrix4(dummy.matrix);
    parts.push(g);
  }
  baseBract.dispose();
  return mergeAndDisposeParts(parts);
}

/**
 * Creates a green layered phyllary bract involucre underneath a cosmos blossom (1 merged mesh).
 */
export function createCosmosInvolucreGroup(
  bractMat: THREE.Material,
  sharedGeo?: THREE.BufferGeometry
): THREE.Group {
  const group = new THREE.Group();
  const geo = sharedGeo ?? createMergedCosmosInvolucreGeometry();
  const mesh = new THREE.Mesh(geo, bractMat);
  group.add(mesh);
  return group;
}

/**
 * Builds shared merged geometries for poppy capsule crowns, rays, stamen filaments & anthers.
 * Reduces each poppy receptacle from 76 meshes down to 4 draw calls.
 */
export function createSharedReceptacleGeometries(): SharedReceptacleGeometries {
  // 1. Crown disc + 10 radiating stigmatic rays -> 1 merged BufferGeometry
  const crownDisc = new THREE.CylinderGeometry(0.027, 0.019, 0.007, 14);
  crownDisc.translate(0, 0.037, 0);
  const crownParts: THREE.BufferGeometry[] = [crownDisc];

  const baseRay = new THREE.BoxGeometry(0.0022, 0.0025, 0.025);
  const dummy = new THREE.Object3D();
  for (let r = 0; r < 10; r++) {
    dummy.position.set(0, 0.041, 0);
    dummy.rotation.set(0, (r / 10) * Math.PI * 2, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    const rg = baseRay.clone();
    rg.applyMatrix4(dummy.matrix);
    crownParts.push(rg);
  }
  baseRay.dispose();
  const crownRaysGeo = mergeAndDisposeParts(crownParts);

  // 2. Two-whorl stamen filaments (24 curved filaments) -> 1 merged BufferGeometry
  const stamenCount = 24;
  const baseFil = new THREE.CylinderGeometry(0.0009, 0.0013, 0.038, 4);
  const baseAnther = new THREE.SphereGeometry(0.0033, 5, 4);
  const filParts: THREE.BufferGeometry[] = [];
  const antherParts: THREE.BufferGeometry[] = [];

  const pivotObj = new THREE.Object3D();
  const childObj = new THREE.Object3D();
  pivotObj.add(childObj);

  for (let i = 0; i < stamenCount; i++) {
    const isOuter = i % 2 === 0;
    const angle = (i / stamenCount) * Math.PI * 2 + (isOuter ? 0 : 0.11);
    const tilt = isOuter ? 0.72 : 0.44;
    pivotObj.position.set(0, 0.004, 0);
    pivotObj.rotation.set(0, angle, tilt);
    pivotObj.updateMatrixWorld(true);

    childObj.position.set(0, isOuter ? 0.019 : 0.017, 0);
    childObj.scale.set(1, 1, 1);
    childObj.updateMatrixWorld(true);
    const fg = baseFil.clone();
    fg.applyMatrix4(childObj.matrixWorld);
    filParts.push(fg);

    childObj.position.set(0, isOuter ? 0.039 : 0.035, 0);
    childObj.scale.set(1.0, 1.5, 0.85);
    childObj.updateMatrixWorld(true);
    const ag = baseAnther.clone();
    ag.applyMatrix4(childObj.matrixWorld);
    antherParts.push(ag);
  }

  baseFil.dispose();
  baseAnther.dispose();

  const filamentsGeo = mergeAndDisposeParts(filParts);
  const anthersGeo = mergeAndDisposeParts(antherParts);

  return {
    crownRaysGeo,
    filamentsGeo,
    anthersGeo,
    dispose: () => {
      crownRaysGeo.dispose();
      filamentsGeo.dispose();
      anthersGeo.dispose();
    },
  };
}

/**
 * Creates a 10-ribbed fluted 3D poppy seed-pod receptacle + star stigmatic disc + 24 curved stamens
 * using 4 merged meshes instead of 76 individual meshes.
 */
export function createSeedPodReceptacle(
  podGeo: THREE.BufferGeometry,
  podMat: THREE.Material,
  crownMat: THREE.Material,
  _antherGeo: THREE.BufferGeometry,
  antherMat: THREE.Material,
  filamentMat: THREE.Material,
  sharedGeos?: SharedReceptacleGeometries
): THREE.Group {
  const group = new THREE.Group();
  const geos = sharedGeos ?? createSharedReceptacleGeometries();

  const podMesh = new THREE.Mesh(podGeo, podMat);
  group.add(podMesh);

  const crownMesh = new THREE.Mesh(geos.crownRaysGeo, crownMat);
  group.add(crownMesh);

  const stamenGroup = new THREE.Group();
  stamenGroup.userData.isStamenRing = true;
  stamenGroup.add(new THREE.Mesh(geos.filamentsGeo, filamentMat));
  stamenGroup.add(new THREE.Mesh(geos.anthersGeo, antherMat));
  group.add(stamenGroup);

  return group;
}

export function createSeedPodGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.011, 0.004),
    new THREE.Vector2(0.023, 0.014),
    new THREE.Vector2(0.026, 0.026),
    new THREE.Vector2(0.019, 0.036),
    new THREE.Vector2(0.0, 0.038),
  ];
  const geo = new THREE.LatheGeometry(pts, 14);
  // Subtle 10-rib botanical fluting around the capsule perimeter
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.004) {
      const angle = Math.atan2(z, x);
      const flute = 1 + Math.cos(angle * 10) * 0.045;
      pos.setX(i, x * flute);
      pos.setZ(i, z * flute);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Nodding 2-sepal split poppy bud with a subtle crimson petal seam peeking through.
 */
export function createPoppyBudGroup(
  stemMat: THREE.Material,
  budMat: THREE.Material,
  seamPetalColor = 0xc8221a
): THREE.Group {
  const bud = new THREE.Group();
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.017, 0.009),
    new THREE.Vector2(0.022, 0.026),
    new THREE.Vector2(0.013, 0.046),
    new THREE.Vector2(0, 0.056),
  ];
  const budGeo = new THREE.LatheGeometry(pts, 10);
  const budMesh = new THREE.Mesh(budGeo, budMat);
  budMesh.rotation.x = Math.PI * 0.74;
  bud.add(budMesh);

  // Subtle crimson inner petal peeking out of the splitting calyx seam
  const innerGeo = new THREE.SphereGeometry(0.016, 8, 7);
  innerGeo.scale(0.55, 1.35, 0.9);
  const innerMat = new THREE.MeshStandardMaterial({
    color: seamPetalColor,
    roughness: 0.55,
  });
  const peek = new THREE.Mesh(innerGeo, innerMat);
  peek.position.set(0, -0.024, 0.016);
  peek.rotation.x = Math.PI * 0.74;
  bud.add(peek);

  const collarGeo = new THREE.SphereGeometry(0.0085, 6, 6);
  const collar = new THREE.Mesh(collarGeo, stemMat);
  bud.add(collar);
  return bud;
}

/**
 * Creates a deeply lobed, toothed pinnatifid 3D poppy leaf with natural arch & V-trough fold.
 */
export function createPinnatePoppyLeafGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  // Left toothed lobes ascending toward tip
  shape.lineTo(-0.012, 0.03);
  shape.lineTo(-0.036, 0.045);
  shape.lineTo(-0.016, 0.065);
  shape.lineTo(-0.052, 0.092);
  shape.lineTo(-0.019, 0.112);
  shape.lineTo(-0.048, 0.145);
  shape.lineTo(-0.016, 0.165);
  shape.lineTo(-0.032, 0.195);
  shape.lineTo(0, 0.235);
  // Right toothed lobes descending back to petiole
  shape.lineTo(0.032, 0.195);
  shape.lineTo(0.016, 0.165);
  shape.lineTo(0.048, 0.145);
  shape.lineTo(0.019, 0.112);
  shape.lineTo(0.052, 0.092);
  shape.lineTo(0.016, 0.065);
  shape.lineTo(0.036, 0.045);
  shape.lineTo(0.012, 0.03);
  shape.lineTo(0, 0);

  const geo = new THREE.ShapeGeometry(shape, 2);
  const pos = geo.attributes.position;
  const uvs = geo.attributes.uv;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = Math.min(1, Math.max(0, y / 0.235));
    // Parabolic outward arch + slight midrib V-trough crease
    const archZ = Math.pow(t, 1.55) * 0.075;
    const vFold = Math.abs(x) * 0.28;
    pos.setZ(i, archZ + vFold);
    uvs.setXY(i, 0.5 + x / 0.11, t);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a curved, tapering 3D arched grass blade for instanced meadow undergrowth.
 */
export function createArchedGrassBladeGeometry(): THREE.BufferGeometry {
  const segs = 6;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const halfW = 0.0085 * (1 - Math.pow(t, 1.25) * 0.92);
    const y = t * 0.68 - Math.pow(t, 2.5) * 0.09;
    const z = Math.pow(t, 1.9) * 0.14;
    positions.push(-halfW, y, z);
    positions.push(halfW, y, z);
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, d);
    indices.push(a, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates soft Gaussian-blurred meadow flower bokeh textures for foreground/background depth cues.
 */
export interface BlurredBokehTextureSet {
  poppyScarlet: THREE.CanvasTexture;
  poppyCoral: THREE.CanvasTexture;
  cosmosIvory: THREE.CanvasTexture;
  meadowChamomile: THREE.CanvasTexture;
  dispose: () => void;
}

function makeSoftBokehBloomTexture(
  outerHex: string,
  innerHex: string,
  centerHex: string,
  petalCount: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  ctx.save();
  ctx.filter = 'blur(11px)';
  const cx = size / 2;
  const cy = size / 2;

  for (let i = 0; i < petalCount; i++) {
    const angle = (i / petalCount) * Math.PI * 2 + (i % 2) * 0.12;
    const px = cx + Math.cos(angle) * 38;
    const py = cy + Math.sin(angle) * 38;
    const grad = ctx.createRadialGradient(px, py, 6, px, py, 56);
    grad.addColorStop(0, innerHex);
    grad.addColorStop(0.55, outerHex);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(px, py, 52, 42, angle, 0, Math.PI * 2);
    ctx.fill();
  }

  const cGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 28);
  cGrad.addColorStop(0, centerHex);
  cGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = cGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBlurredBokehFlowerTextures(
  maxAnisotropy: number
): BlurredBokehTextureSet {
  const poppyScarlet = makeSoftBokehBloomTexture(
    'rgba(202, 34, 28, 0.55)',
    'rgba(228, 62, 44, 0.72)',
    'rgba(32, 10, 14, 0.65)',
    6,
    maxAnisotropy
  );
  const poppyCoral = makeSoftBokehBloomTexture(
    'rgba(232, 96, 68, 0.5)',
    'rgba(244, 134, 98, 0.68)',
    'rgba(46, 16, 18, 0.55)',
    6,
    maxAnisotropy
  );
  const cosmosIvory = makeSoftBokehBloomTexture(
    'rgba(255, 250, 242, 0.6)',
    'rgba(255, 240, 238, 0.72)',
    'rgba(218, 166, 48, 0.78)',
    8,
    maxAnisotropy
  );
  const meadowChamomile = makeSoftBokehBloomTexture(
    'rgba(252, 249, 240, 0.55)',
    'rgba(255, 255, 255, 0.68)',
    'rgba(224, 174, 42, 0.85)',
    10,
    maxAnisotropy
  );

  return {
    poppyScarlet,
    poppyCoral,
    cosmosIvory,
    meadowChamomile,
    dispose: () => {
      poppyScarlet.dispose();
      poppyCoral.dispose();
      cosmosIvory.dispose();
      meadowChamomile.dispose();
    },
  };
}

/**
 * Generates a soft radial contact shadow texture for grounding 3D table legs, urns, and stems.
 */
export function createRadialContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.04,
      size / 2,
      size / 2,
      size * 0.48
    );
    grad.addColorStop(0, 'rgba(26, 22, 18, 0.34)');
    grad.addColorStop(0.45, 'rgba(26, 22, 18, 0.14)');
    grad.addColorStop(1, 'rgba(26, 22, 18, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

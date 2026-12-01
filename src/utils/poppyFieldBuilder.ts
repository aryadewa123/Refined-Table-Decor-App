import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import petalSheetUrl from '../assets/images/poppy_petal_sheet_1795973299687.jpg';

export interface HeroPoppyTextureSet {
  petalAlbedo: THREE.CanvasTexture;
  petalBump: THREE.CanvasTexture;
  petalThickness: THREE.CanvasTexture;
  petalRoughness: THREE.CanvasTexture;
  bokehPetalSoft: THREE.CanvasTexture;
  bokehCoreGlow: THREE.CanvasTexture;
  stemAlbedo: THREE.CanvasTexture;
  stemBump: THREE.CanvasTexture;
  dispose: () => void;
}

export interface HeroPistilGeometries {
  podGeo: THREE.BufferGeometry;
  crownRaysGeo: THREE.BufferGeometry;
  filamentsGeo: THREE.BufferGeometry;
  anthersGeo: THREE.BufferGeometry;
  calyxGeo: THREE.BufferGeometry;
  dispose: () => void;
}

export interface PetalShaderUniforms {
  uTime: { value: number };
  uPhase: { value: number };
  uFlutter: { value: number };
  uDrift: { value: number };
  uCurl: { value: number };
  uGrow: { value: number };
  uFullBloom: { value: number };
  uWind: { value: number };
  uBleach: { value: number };
  uNightMix: { value: number };
  uSunDir: { value: THREE.Vector3 };
  uSssColor: { value: THREE.Color };
}

function pseudoNoise(x: number, y: number): number {
  const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const merged = mergeGeometries(normalized, false);
  parts.forEach((p) => p.dispose());
  normalized.forEach((p) => p.dispose());
  if (!merged) return new THREE.BufferGeometry();
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Generates high-resolution, sunlit coral-scarlet silk petal albedo, crepe bump,
 * translucency thickness, and roughness maps by blending real photographic silk
 * striation/wrinkle detail from the poppy petal plate (without harsh black ink blotches).
 */
export async function createHeroPoppyTextures(
  maxAnisotropy: number
): Promise<HeroPoppyTextureSet> {
  const size = 512;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d')!;

  // Base vibrant Papaver scarlet-coral gradient (deep crimson throat -> rich vermilion -> glowing coral rim)
  const baseGrad = ctx.createRadialGradient(
    size * 0.5,
    size * 1.02,
    size * 0.04,
    size * 0.5,
    size * 0.45,
    size * 0.82
  );
  baseGrad.addColorStop(0.0, '#62090A');
  baseGrad.addColorStop(0.18, '#B61712');
  baseGrad.addColorStop(0.42, '#DF2C1B');
  baseGrad.addColorStop(0.75, '#F4462D');
  baseGrad.addColorStop(1.0, '#FF684A');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Crepe bump canvas
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Extract photographic silk vein luminance & color variation from quadrant 0 of real petal photo
  try {
    const petalImg = await loadImg(petalSheetUrl);
    const qw = Math.floor(petalImg.width * 0.5);
    const qh = Math.floor(petalImg.height * 0.5);
    const sampleCanvas = document.createElement('canvas');
    sampleCanvas.width = qw;
    sampleCanvas.height = qh;
    const sCtx = sampleCanvas.getContext('2d', { willReadFrequently: true })!;
    sCtx.drawImage(petalImg, 0, 0, qw, qh, 0, 0, qw, qh);
    const srcData = sCtx.getImageData(0, 0, qw, qh).data;

    const aImg = ctx.getImageData(0, 0, size, size);
    const aData = aImg.data;
    const bImg = bCtx.getImageData(0, 0, size, size);
    const bData = bImg.data;

    // Sample in polar fan coordinates inside the rich coral silk mid-zone (skip white border & black blotch)
    for (let py = 0; py < size; py++) {
      const v = 1 - py / (size - 1); // 0 at bottom claw -> 1 at top rim
      for (let px = 0; px < size; px++) {
        const u = (px / (size - 1)) * 2 - 1; // -1..1
        const angle = u * 0.62;
        const rad = 0.24 + v * 0.44; // strictly inside crisp coral-vein region of real petal
        const sx = Math.max(
          0,
          Math.min(qw - 1, Math.round((0.49 + Math.sin(angle) * rad * 0.85) * qw))
        );
        const sy = Math.max(
          0,
          Math.min(qh - 1, Math.round((0.8 - Math.cos(angle) * rad) * qh))
        );
        const sIdx = (sy * qw + sx) * 4;
        const sr = srcData[sIdx];
        const sg = srcData[sIdx + 1];
        const sb = srcData[sIdx + 2];

        // Luminance variance from photographic creases & veins
        const lum = (sr * 0.3 + sg * 0.52 + sb * 0.18) / 255;
        const veinDelta = clamp01((lum - 0.54) * 2.4 + 0.5);
        const dIdx = (py * size + px) * 4;

        // Modulate base luminous coral with real photographic silk vein modulation
        const shade = 0.82 + veinDelta * 0.34;
        aData[dIdx] = Math.min(255, Math.round(aData[dIdx] * shade));
        aData[dIdx + 1] = Math.min(255, Math.round(aData[dIdx + 1] * (0.78 + veinDelta * 0.38)));
        aData[dIdx + 2] = Math.min(255, Math.round(aData[dIdx + 2] * (0.76 + veinDelta * 0.4)));

        const bumpVal = Math.round(128 + (veinDelta - 0.5) * 175);
        bData[dIdx] = bumpVal;
        bData[dIdx + 1] = bumpVal;
        bData[dIdx + 2] = bumpVal;
      }
    }
    ctx.putImageData(aImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);
  } catch {
    // Procedural fallback veins if image decode fails
  }

  // Layer fine botanical silk striations & transverse bud-unfolding crepe crinkles
  for (let i = 0; i < 84; i++) {
    const t = (i / 83) * 2 - 1;
    const endX = size * 0.5 + t * size * 0.56;
    const cpX = size * 0.5 + t * size * 0.24;
    ctx.strokeStyle =
      i % 3 === 0 ? 'rgba(255, 206, 186, 0.16)' : 'rgba(148, 22, 16, 0.14)';
    ctx.lineWidth = i % 5 === 0 ? 1.5 : 0.8;
    ctx.beginPath();
    ctx.moveTo(size * 0.5 + t * 14, size);
    ctx.quadraticCurveTo(cpX, size * 0.54, endX, 0);
    ctx.stroke();

    bCtx.strokeStyle =
      i % 2 === 0 ? 'rgba(235, 235, 235, 0.26)' : 'rgba(40, 40, 40, 0.26)';
    bCtx.lineWidth = 2.0;
    bCtx.beginPath();
    bCtx.moveTo(size * 0.5 + t * 14, size);
    bCtx.quadraticCurveTo(cpX, size * 0.54, endX, 0);
    bCtx.stroke();
  }

  for (let y = 20; y < size * 0.82; y += 13) {
    bCtx.strokeStyle =
      (y / 13) % 2 === 0 ? 'rgba(220, 220, 220, 0.14)' : 'rgba(50, 50, 50, 0.14)';
    bCtx.lineWidth = 1.8;
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    for (let x = 0; x <= size; x += 28) {
      bCtx.lineTo(x, y + Math.sin(x * 0.048 + y * 0.09) * 4.2);
    }
    bCtx.stroke();
  }

  const petalAlbedo = new THREE.CanvasTexture(albedoCanvas);
  petalAlbedo.colorSpace = THREE.SRGBColorSpace;
  petalAlbedo.anisotropy = maxAnisotropy;

  const petalBump = new THREE.CanvasTexture(bumpCanvas);
  petalBump.anisotropy = maxAnisotropy;

  // Translucency thickness map (thicker crimson throat at bottom -> paper-thin luminous upper rim)
  const thickCanvas = document.createElement('canvas');
  thickCanvas.width = 256;
  thickCanvas.height = 256;
  const tCtx = thickCanvas.getContext('2d')!;
  const tGrad = tCtx.createLinearGradient(0, 256, 0, 0);
  tGrad.addColorStop(0.0, '#363636');
  tGrad.addColorStop(0.32, '#8E8E8E');
  tGrad.addColorStop(0.75, '#DADADA');
  tGrad.addColorStop(1.0, '#FFFFFF');
  tCtx.fillStyle = tGrad;
  tCtx.fillRect(0, 0, 256, 256);
  const petalThickness = new THREE.CanvasTexture(thickCanvas);
  petalThickness.anisotropy = maxAnisotropy;

  // Roughness map (velvety throat -> satiny crinkled silk margin)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 256;
  roughCanvas.height = 256;
  const rCtx = roughCanvas.getContext('2d')!;
  const rGrad = rCtx.createLinearGradient(0, 256, 0, 0);
  rGrad.addColorStop(0.0, '#C8C8C8');
  rGrad.addColorStop(0.35, '#8E8E8E');
  rGrad.addColorStop(1.0, '#6E6E6E');
  rCtx.fillStyle = rGrad;
  rCtx.fillRect(0, 0, 256, 256);
  const petalRoughness = new THREE.CanvasTexture(roughCanvas);
  petalRoughness.anisotropy = maxAnisotropy;

  // Soft shallow-DOF blurred petal texture for distant & foreground bokeh flowers
  const bokehPetalCanvas = document.createElement('canvas');
  bokehPetalCanvas.width = 256;
  bokehPetalCanvas.height = 256;
  const bpCtx = bokehPetalCanvas.getContext('2d')!;
  bpCtx.clearRect(0, 0, 256, 256);
  bpCtx.filter = 'blur(14px)';
  const bpGrad = bpCtx.createRadialGradient(128, 138, 12, 128, 128, 106);
  bpGrad.addColorStop(0, 'rgba(218, 34, 22, 0.96)');
  bpGrad.addColorStop(0.55, 'rgba(240, 62, 40, 0.84)');
  bpGrad.addColorStop(1, 'rgba(255, 110, 84, 0.0)');
  bpCtx.fillStyle = bpGrad;
  bpCtx.beginPath();
  bpCtx.moveTo(128, 224);
  bpCtx.quadraticCurveTo(32, 140, 48, 56);
  bpCtx.quadraticCurveTo(128, 22, 208, 56);
  bpCtx.quadraticCurveTo(224, 140, 128, 224);
  bpCtx.fill();
  bpCtx.filter = 'none';
  const bokehPetalSoft = new THREE.CanvasTexture(bokehPetalCanvas);
  bokehPetalSoft.colorSpace = THREE.SRGBColorSpace;
  bokehPetalSoft.anisotropy = maxAnisotropy;

  // Creamy coral-scarlet bokeh core glow
  const bokehCoreCanvas = document.createElement('canvas');
  bokehCoreCanvas.width = 256;
  bokehCoreCanvas.height = 256;
  const bcCtx = bokehCoreCanvas.getContext('2d')!;
  const bcGrad = bcCtx.createRadialGradient(128, 128, 12, 128, 128, 120);
  bcGrad.addColorStop(0, 'rgba(208, 32, 20, 0.88)');
  bcGrad.addColorStop(0.45, 'rgba(238, 64, 42, 0.56)');
  bcGrad.addColorStop(1, 'rgba(250, 246, 236, 0.0)');
  bcCtx.fillStyle = bcGrad;
  bcCtx.fillRect(0, 0, 256, 256);
  const bokehCoreGlow = new THREE.CanvasTexture(bokehCoreCanvas);
  bokehCoreGlow.colorSpace = THREE.SRGBColorSpace;

  // Slender sunlit olive-sage stem texture with silvery trichome hairs
  const stemCanvas = document.createElement('canvas');
  stemCanvas.width = 64;
  stemCanvas.height = 256;
  const stCtx = stemCanvas.getContext('2d')!;
  const stGrad = stCtx.createLinearGradient(0, 256, 0, 0);
  stGrad.addColorStop(0.0, '#B8C496'); // Sunlit misty base
  stGrad.addColorStop(0.35, '#889E5E');
  stGrad.addColorStop(1.0, '#728A49');
  stCtx.fillStyle = stGrad;
  stCtx.fillRect(0, 0, 64, 256);

  const stBumpCanvas = document.createElement('canvas');
  stBumpCanvas.width = 64;
  stBumpCanvas.height = 256;
  const stbCtx = stBumpCanvas.getContext('2d')!;
  stbCtx.fillStyle = '#808080';
  stbCtx.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 90; i++) {
    const hx = pseudoNoise(i, 2.3) * 64;
    const hy = pseudoNoise(i, 6.7) * 256;
    stCtx.strokeStyle = 'rgba(242, 244, 224, 0.42)';
    stCtx.lineWidth = 0.8;
    stCtx.beginPath();
    stCtx.moveTo(hx, hy);
    stCtx.lineTo(hx + (i % 2 === 0 ? 3 : -3), hy - 5);
    stCtx.stroke();

    stbCtx.strokeStyle = '#C8C8C8';
    stbCtx.lineWidth = 0.9;
    stbCtx.beginPath();
    stbCtx.moveTo(hx, hy);
    stbCtx.lineTo(hx + (i % 2 === 0 ? 3 : -3), hy - 5);
    stbCtx.stroke();
  }

  const stemAlbedo = new THREE.CanvasTexture(stemCanvas);
  stemAlbedo.colorSpace = THREE.SRGBColorSpace;
  const stemBump = new THREE.CanvasTexture(stBumpCanvas);

  const all = [
    petalAlbedo,
    petalBump,
    petalThickness,
    petalRoughness,
    bokehPetalSoft,
    bokehCoreGlow,
    stemAlbedo,
    stemBump,
  ];

  return {
    petalAlbedo,
    petalBump,
    petalThickness,
    petalRoughness,
    bokehPetalSoft,
    bokehCoreGlow,
    stemAlbedo,
    stemBump,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}

/**
 * High-resolution sculpted 3D poppy petal (22x20) anchored cleanly at the claw (0,0,0).
 * Curves outward from beneath the calyx to form a round, deeply cupped silk chalice
 * wrapping naturally around the pistil (putik) with ruffled scalloped upper margins.
 */
export function createHeroCuppedPetalGeometry(
  widthScale = 1,
  lengthScale = 1,
  cupDepth = 0.088,
  variant = 0
): THREE.BufferGeometry {
  const segU = 20;
  const segV = 18;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const phaseA = variant * 1.47;
  const phaseB = variant * 2.31;

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 at claw -> 1 at ruffled outer rim
    // Broad overlapping fan silhouette characteristic of Papaver rhoeas
    const waveEdge = 1 + Math.sin(v * 8.5 + phaseA) * 0.04 * v;
    const halfSpan =
      (0.011 + Math.pow(Math.max(0, Math.sin(v * Math.PI * 0.72)), 0.66) * 0.175 * waveEdge) * widthScale;

    for (let iu = 0; iu <= segU; iu++) {
      const uNorm = iu / segU;
      const u = uNorm * 2 - 1; // -1..1

      const x = u * halfSpan + variant * 0.004 * v;
      // Gently arched & scalloped upper margin with subtle cleft
      const rimArch = Math.sqrt(Math.max(0.08, 1 - u * u * 0.3));
      const marginScallop =
        (Math.sin(u * 10.5 + phaseA) * 0.0075 + Math.cos(u * 17.5 - phaseB) * 0.0038) *
        Math.pow(v, 2.1);
      const centerCleft = -Math.exp(-u * u * 22) * 0.01 * Math.pow(v, 2.8);

      // Rise smoothly after sweeping outward around the base of the pistil
      const y =
        (Math.pow(v, 0.92) * 0.225 * (0.28 + 0.72 * rimArch) + marginScallop + centerCleft) *
        lengthScale;

      // Deep round chalice bowl profile:
      // Sweeps outward (+Z) rapidly around the pistil base, then rises smoothly and hugs inward at side edges
      const outwardBelly = Math.sin(Math.pow(v, 0.74) * Math.PI * 0.78) * cupDepth;
      const sideWrap = -(u * u) * Math.sin(v * Math.PI * 0.92) * (cupDepth * 0.68);
      const pleats = Math.sin(u * 14.0 + phaseA) * 0.0048 * v;
      const rimRuffle =
        Math.sin(u * 8.5 + v * 3.8 + phaseB) * 0.014 * v * v +
        Math.sin(v * 20.0 + u * 4.0 + phaseA) * 0.0028 * v;
      const z = outwardBelly + sideWrap + pleats + rimRuffle;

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
 * 3D sculpted poppy pistil (putik): fluted green seed pod urn + scalloped dark-plum crown
 * with 10 stigmatic rays + 30 gracefully arching stamen filaments with pollen anthers.
 */
export function createHeroPistilGeometries(): HeroPistilGeometries {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.012, 0.005),
    new THREE.Vector2(0.024, 0.016),
    new THREE.Vector2(0.027, 0.029),
    new THREE.Vector2(0.021, 0.04),
    new THREE.Vector2(0.0, 0.042),
  ];
  const podGeo = new THREE.LatheGeometry(pts, 16);
  const pPos = podGeo.attributes.position;
  for (let i = 0; i < pPos.count; i++) {
    const x = pPos.getX(i);
    const z = pPos.getZ(i);
    if (Math.hypot(x, z) > 0.004) {
      const a = Math.atan2(z, x);
      const flute = 1 + Math.cos(a * 10) * 0.045;
      pPos.setX(i, x * flute);
      pPos.setZ(i, z * flute);
    }
  }
  podGeo.computeVertexNormals();

  // Scalloped stigmatic crown cap + 10 radiating ridges
  const crownDisc = new THREE.CylinderGeometry(0.028, 0.02, 0.0065, 16);
  crownDisc.translate(0, 0.042, 0);
  const crownParts: THREE.BufferGeometry[] = [crownDisc];
  const baseRay = new THREE.BoxGeometry(0.0022, 0.0024, 0.026);
  const dummy = new THREE.Object3D();
  for (let r = 0; r < 10; r++) {
    dummy.position.set(0, 0.0455, 0);
    dummy.rotation.set(0, (r / 10) * Math.PI * 2, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    const rg = baseRay.clone();
    rg.applyMatrix4(dummy.matrix);
    crownParts.push(rg);
  }
  baseRay.dispose();
  const crownRaysGeo = mergeParts(crownParts);

  // 30 two-whorl curving stamen filaments + oval anthers cradling the green capsule
  const stamenCount = 30;
  const filParts: THREE.BufferGeometry[] = [];
  const antherParts: THREE.BufferGeometry[] = [];
  const baseAnther = new THREE.SphereGeometry(0.0032, 6, 4);

  for (let i = 0; i < stamenCount; i++) {
    const isOuter = i % 2 === 0;
    const angle = (i / stamenCount) * Math.PI * 2 + (isOuter ? 0 : 0.09);
    const r0 = isOuter ? 0.016 : 0.013;
    const rMid = isOuter ? 0.04 : 0.031;
    const rTip = isOuter ? 0.048 : 0.037;
    const hTip = isOuter ? 0.044 : 0.048;

    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(c * r0, 0.005, s * r0),
      new THREE.Vector3(c * rMid, 0.016, s * rMid),
      new THREE.Vector3(c * rTip, hTip, s * rTip)
    );
    const fGeo = new THREE.TubeGeometry(curve, 5, 0.001, 4, false);
    filParts.push(fGeo);

    dummy.position.set(c * rTip, hTip + 0.002, s * rTip);
    dummy.rotation.set(0, -angle, 0.35);
    dummy.scale.set(0.85, 1.45, 0.85);
    dummy.updateMatrix();
    const ag = baseAnther.clone();
    ag.applyMatrix4(dummy.matrix);
    antherParts.push(ag);
  }
  baseAnther.dispose();

  const filamentsGeo = mergeParts(filParts);
  const anthersGeo = mergeParts(antherParts);

  const calyxGeo = new THREE.SphereGeometry(0.018, 10, 8);
  calyxGeo.scale(1.15, 0.65, 1.15);

  return {
    podGeo,
    crownRaysGeo,
    filamentsGeo,
    anthersGeo,
    calyxGeo,
    dispose: () => {
      podGeo.dispose();
      crownRaysGeo.dispose();
      filamentsGeo.dispose();
      anthersGeo.dispose();
      calyxGeo.dispose();
    },
  };
}

/**
 * Creates a slender 3D nodding fuzzy poppy bud (olive calyx shell + subtle coral petal seam).
 */
export function createHeroBudGroup(
  calyxMat: THREE.Material,
  seamMat: THREE.Material
): { group: THREE.Group; dispose: () => void } {
  const group = new THREE.Group();
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.016, 0.008),
    new THREE.Vector2(0.021, 0.026),
    new THREE.Vector2(0.013, 0.047),
    new THREE.Vector2(0, 0.058),
  ];
  const budGeo = new THREE.LatheGeometry(pts, 12);
  const budMesh = new THREE.Mesh(budGeo, calyxMat);
  budMesh.rotation.x = Math.PI * 0.78;
  group.add(budMesh);

  const seamGeo = new THREE.SphereGeometry(0.015, 8, 7);
  seamGeo.scale(0.48, 1.25, 0.82);
  const seamMesh = new THREE.Mesh(seamGeo, seamMat);
  seamMesh.position.set(0, -0.025, 0.014);
  seamMesh.rotation.x = Math.PI * 0.78;
  group.add(seamMesh);

  const collarGeo = new THREE.SphereGeometry(0.0075, 8, 6);
  group.add(new THREE.Mesh(collarGeo, calyxMat));

  return {
    group,
    dispose: () => {
      budGeo.dispose();
      seamGeo.dispose();
      collarGeo.dispose();
    },
  };
}

/**
 * Curved 3D meadow oat & wheat grass stalk geometry for instanced undergrowth (zero flat cards).
 */
export function createMeadowStalkGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const segs = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Ultra-slender V-ribbed culm so stalks stay delicate and hair-thin without vanishing edge-on
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const halfW = 0.0026 * (1 - Math.pow(t, 1.15) * 0.85);
    const ribZ = halfW * 0.65;
    const y = t * 0.94 - Math.pow(t, 2.4) * 0.07;
    const z = Math.pow(t, 1.85) * 0.11;
    positions.push(-halfW, y, z);
    positions.push(0, y, z + ribZ);
    positions.push(halfW, y, z);
    uvs.push(0, t, 0.5, t, 1, t);
  }
  for (let i = 0; i < segs; i++) {
    const row = i * 3;
    const next = (i + 1) * 3;
    indices.push(row, row + 1, next + 1, row, next + 1, next);
    indices.push(row + 1, row + 2, next + 2, row + 1, next + 2, next + 1);
  }
  const bladeGeo = new THREE.BufferGeometry();
  bladeGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  bladeGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  bladeGeo.setIndex(indices);
  bladeGeo.computeVertexNormals();
  parts.push(bladeGeo);

  // Delicate airy wild-oat / ilalang plumes along upper 32% of stalk
  const seedBase = new THREE.ConeGeometry(0.0036, 0.024, 4);
  const dummy = new THREE.Object3D();
  for (let s = 0; s < 9; s++) {
    const t = 0.66 + (s / 8) * 0.31;
    const y = t * 0.94 - Math.pow(t, 2.4) * 0.07;
    const z = Math.pow(t, 1.85) * 0.11;
    const side = s % 2 === 0 ? 1 : -1;
    dummy.position.set(side * 0.009, y - 0.005, z + 0.007);
    dummy.rotation.set(2.45, side * 0.3, side * 0.42);
    dummy.scale.set(0.85, 1.05, 0.65);
    dummy.updateMatrix();
    const sg = seedBase.clone();
    sg.applyMatrix4(dummy.matrix);
    parts.push(sg);
  }
  seedBase.dispose();
  return mergeParts(parts);
}

/**
 * Ultra-slender two-blade meadow grass wisp for subtle sunlit undergrowth.
 */
export function createGrassTuftBladeGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const blades = [
    { rotY: 0.0, tiltZ: 0.05, h: 0.54, w: 0.0028, arch: 0.1 },
    { rotY: 2.3, tiltZ: -0.06, h: 0.42, w: 0.0023, arch: 0.085 },
  ];

  const dummy = new THREE.Object3D();
  for (const b of blades) {
    const segs = 6;
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const hw = b.w * (1 - Math.pow(t, 1.15) * 0.9);
      const y = t * b.h - Math.pow(t, 2.3) * 0.04;
      const z = Math.pow(t, 1.8) * b.arch;
      pos.push(-hw, y, z, 0, y, z + hw * 0.55, hw, y, z);
      uv.push(0, t, 0.5, t, 1, t);
    }
    for (let i = 0; i < segs; i++) {
      const r = i * 3;
      const n = (i + 1) * 3;
      idx.push(r, r + 1, n + 1, r, n + 1, n);
      idx.push(r + 1, r + 2, n + 2, r + 1, n + 2, n + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();

    dummy.position.set(0, 0, 0);
    dummy.rotation.set(0, b.rotY, b.tiltZ);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    g.applyMatrix4(dummy.matrix);
    parts.push(g);
  }
  return mergeParts(parts);
}

/**
 * Delicate arched 3D Papaver rhoeas stem leaf: slender curving midrib with soft
 * narrow feathery pinnae that taper cleanly and droop lightly from the stem node.
 */
export function createPoppyStemLeafGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Smoothly arching central leaf rachis/midrib
  const rachisSegs = 8;
  const rPos: number[] = [];
  const rUv: number[] = [];
  const rIdx: number[] = [];
  for (let i = 0; i <= rachisSegs; i++) {
    const t = i / rachisSegs;
    const hw = 0.0028 * (1 - t * 0.72);
    const y = Math.sin(t * Math.PI * 0.65) * 0.024 - t * 0.012;
    const z = t * 0.095;
    rPos.push(-hw, y, z, 0, y + hw * 0.4, z, hw, y, z);
    rUv.push(0, t, 0.5, t, 1, t);
  }
  for (let i = 0; i < rachisSegs; i++) {
    const r = i * 3;
    const n = (i + 1) * 3;
    rIdx.push(r, r + 1, n + 1, r, n + 1, n);
    rIdx.push(r + 1, r + 2, n + 2, r + 1, n + 2, n + 1);
  }
  const rachisGeo = new THREE.BufferGeometry();
  rachisGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
  rachisGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rUv, 2));
  rachisGeo.setIndex(rIdx);
  rachisGeo.computeVertexNormals();
  parts.push(rachisGeo);

  // Paired narrow curved leaflets sweeping forward and slightly upward along the midrib
  const leafletPairs = [
    { tBase: 0.2, len: 0.026, width: 0.0048, angle: 0.68, droop: -0.003 },
    { tBase: 0.4, len: 0.034, width: 0.0056, angle: 0.58, droop: -0.005 },
    { tBase: 0.6, len: 0.03, width: 0.005, angle: 0.48, droop: -0.006 },
    { tBase: 0.78, len: 0.021, width: 0.004, angle: 0.36, droop: -0.006 },
  ];

  const lSegs = 5;
  leafletPairs.forEach((lp) => {
    const baseY = Math.sin(lp.tBase * Math.PI * 0.65) * 0.024 - lp.tBase * 0.012;
    const baseZ = lp.tBase * 0.095;

    for (const side of [-1, 1]) {
      const pos: number[] = [];
      const uv: number[] = [];
      const idx: number[] = [];
      for (let i = 0; i <= lSegs; i++) {
        const s = i / lSegs;
        // Soft willow-like leaflet profile: widens near base then tapers smoothly to a fine tip
        const span = Math.sin(Math.pow(s, 0.72) * Math.PI) * lp.width + 0.0008 * (1 - s);
        const reach = s * lp.len;
        const cx = side * Math.sin(lp.angle) * reach;
        const cz = baseZ + Math.cos(lp.angle) * reach;
        const cy = baseY + Math.sin(s * Math.PI * 0.8) * 0.003 + s * s * lp.droop;

        // Slight V-fold across leaflet width
        const perpX = Math.cos(lp.angle) * span;
        const perpZ = -side * Math.sin(lp.angle) * span;
        pos.push(
          cx - perpX, cy, cz - perpZ,
          cx, cy + span * 0.32, cz,
          cx + perpX, cy, cz + perpZ
        );
        uv.push(0, lp.tBase, 0.5, lp.tBase, 1, lp.tBase);
      }
      for (let i = 0; i < lSegs; i++) {
        const r = i * 3;
        const n = (i + 1) * 3;
        idx.push(r, r + 1, n + 1, r, n + 1, n);
        idx.push(r + 1, r + 2, n + 2, r + 1, n + 2, n + 1);
      }
      const lg = new THREE.BufferGeometry();
      lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      lg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      lg.setIndex(idx);
      lg.computeVertexNormals();
      parts.push(lg);
    }
  });

  return mergeParts(parts);
}

/**
 * Soft glowing golden pollen orb texture for atmospheric wind particles.
 */
export function createPollenParticleTexture(): THREE.CanvasTexture {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  g.addColorStop(0.0, 'rgba(255, 248, 214, 1.0)');
  g.addColorStop(0.32, 'rgba(246, 206, 108, 0.88)');
  g.addColorStop(0.68, 'rgba(236, 184, 82, 0.28)');
  g.addColorStop(1.0, 'rgba(236, 184, 82, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Delicate wind-borne meadow pappus / seed tuft texture.
 */
export function createSeedTuftTexture(): THREE.CanvasTexture {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.strokeStyle = 'rgba(245, 232, 198, 0.72)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI * 0.82 + (i / 8) * Math.PI * 0.64;
    ctx.beginPath();
    ctx.moveTo(32, 38);
    ctx.lineTo(32 + Math.cos(a) * 20, 38 + Math.sin(a) * 22);
    ctx.stroke();
  }
  const g = ctx.createRadialGradient(32, 42, 1, 32, 42, 7);
  g.addColorStop(0, 'rgba(186, 152, 92, 0.95)');
  g.addColorStop(1, 'rgba(186, 152, 92, 0.0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(32, 42, 7, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Warm afternoon golden sun bloom texture for dramatic atmospheric sunlight.
 */
export function createSunGlowTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 4, 128, 128, 126);
  g.addColorStop(0.0, 'rgba(255, 250, 224, 0.95)');
  g.addColorStop(0.22, 'rgba(255, 234, 174, 0.62)');
  g.addColorStop(0.55, 'rgba(255, 218, 146, 0.22)');
  g.addColorStop(1.0, 'rgba(250, 246, 236, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Radiating golden starburst corona texture displayed behind fully bloomed poppies.
 */
export function createGoldenBloomAuraTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = 128;
  const cy = 128;

  // Soft warm golden radial halo
  const base = ctx.createRadialGradient(cx, cy, 4, cx, cy, 124);
  base.addColorStop(0.0, 'rgba(255, 250, 212, 0.96)');
  base.addColorStop(0.24, 'rgba(255, 214, 96, 0.72)');
  base.addColorStop(0.56, 'rgba(248, 166, 46, 0.24)');
  base.addColorStop(1.0, 'rgba(245, 145, 32, 0.0)');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  // Subtle 14-point radiating golden sunlight spokes
  ctx.save();
  ctx.translate(cx, cy);
  const rayCount = 14;
  for (let i = 0; i < rayCount; i++) {
    const angle = (i / rayCount) * Math.PI * 2;
    const len = i % 2 === 0 ? 118 : 94;
    const width = i % 2 === 0 ? 13 : 9;
    ctx.save();
    ctx.rotate(angle);
    const rg = ctx.createLinearGradient(0, 0, len, 0);
    rg.addColorStop(0.0, 'rgba(255, 246, 188, 0.42)');
    rg.addColorStop(0.45, 'rgba(255, 206, 82, 0.22)');
    rg.addColorStop(1.0, 'rgba(255, 184, 56, 0.0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(4, -width * 0.22);
    ctx.lineTo(len, -width * 0.7);
    ctx.lineTo(len, width * 0.7);
    ctx.lineTo(4, width * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Luminous silvery-blue full moon disc texture with soft nocturnal corona & lunar mare shading.
 */
export function createMoonDiscTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  // Soft outer nocturnal corona
  const corona = ctx.createRadialGradient(128, 128, 22, 128, 128, 124);
  corona.addColorStop(0.0, 'rgba(235, 244, 255, 0.92)');
  corona.addColorStop(0.28, 'rgba(182, 210, 255, 0.42)');
  corona.addColorStop(0.62, 'rgba(130, 172, 238, 0.14)');
  corona.addColorStop(1.0, 'rgba(20, 38, 76, 0.0)');
  ctx.fillStyle = corona;
  ctx.fillRect(0, 0, size, size);

  // Crisp glowing lunar disc
  ctx.save();
  ctx.beginPath();
  ctx.arc(128, 128, 42, 0, Math.PI * 2);
  ctx.clip();

  const disc = ctx.createRadialGradient(116, 114, 4, 128, 128, 46);
  disc.addColorStop(0.0, '#FFFFFF');
  disc.addColorStop(0.65, '#E9F2FF');
  disc.addColorStop(1.0, '#BFD6F8');
  ctx.fillStyle = disc;
  ctx.fillRect(80, 80, 96, 96);

  // Subtle lunar mare texture patches
  ctx.fillStyle = 'rgba(148, 175, 218, 0.24)';
  ctx.beginPath();
  ctx.ellipse(118, 120, 13, 9, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(142, 136, 10, 7, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(134, 109, 7, 5, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Crisp twinkling night sky star sprite texture.
 */
export function createStarParticleTexture(): THREE.CanvasTexture {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 26);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  g.addColorStop(0.22, 'rgba(214, 232, 255, 0.72)');
  g.addColorStop(0.55, 'rgba(164, 198, 255, 0.18)');
  g.addColorStop(1.0, 'rgba(120, 160, 235, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Warm bioluminescent firefly glow texture for dusk & nocturnal meadow atmosphere.
 */
export function createFireflyTexture(): THREE.CanvasTexture {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  g.addColorStop(0.0, 'rgba(255, 252, 206, 1.0)');
  g.addColorStop(0.26, 'rgba(218, 248, 120, 0.85)');
  g.addColorStop(0.62, 'rgba(160, 224, 88, 0.25)');
  g.addColorStop(1.0, 'rgba(130, 200, 70, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface SunRayUniforms {
  uTime: { value: number };
  uFade: { value: number };
  uIntensity: { value: number };
  uSeed: { value: number };
  uRayColor: { value: THREE.Color };
}

/**
 * Soft volumetric celestial ray shaft shader supporting sunlit golden rays and cool moonbeams.
 */
export function createSunRayMaterial(
  seed: number,
  intensity = 0.22
): { material: THREE.ShaderMaterial; uniforms: SunRayUniforms } {
  const uniforms: SunRayUniforms = {
    uTime: { value: 0 },
    uFade: { value: 1 },
    uIntensity: { value: intensity },
    uSeed: { value: seed },
    uRayColor: { value: new THREE.Color(0xffdb70) },
  };

  const material = new THREE.ShaderMaterial({
    uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uFade;
      uniform float uIntensity;
      uniform float uSeed;
      uniform vec3 uRayColor;
      varying vec2 vUv;

      void main() {
        float cross = sin(clamp(vUv.x, 0.0, 1.0) * 3.14159265);
        float edgeX = pow(cross, 1.35);
        float coreBeam = pow(cross, 3.2) * 0.55;

        // Animated drifting cloud-gap shafts sliding across the beam + gentle flicker
        float driftA = sin(vUv.x * 16.0 - uTime * 0.42 + uSeed * 6.283);
        float driftB = sin(vUv.x * 29.0 + uTime * 0.28 + uSeed * 3.14);
        float streaks = 0.36 + 0.64 * clamp(0.5 + 0.35 * driftA + 0.25 * driftB, 0.0, 1.0);

        // Luminous wave flowing slowly downward toward the poppies
        float flow = 0.78 + 0.22 * sin(vUv.y * 9.0 + uTime * 1.15 - uSeed * 2.5);
        float lenFade = smoothstep(0.0, 0.34, vUv.y) * smoothstep(1.0, 0.90, vUv.y);

        vec3 rayHighlight = mix(uRayColor, vec3(1.0, 0.99, 0.96), 0.45);
        vec3 rayCol = mix(uRayColor, rayHighlight, pow(vUv.y, 0.85) * 0.72 + coreBeam * 0.45);
        float alpha = (edgeX * streaks + coreBeam) * lenFade * flow * uIntensity * uFade;
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(rayCol, clamp(alpha, 0.0, 0.85));
      }
    `,
  });

  return { material, uniforms };
}

/**
 * Creates a PBR MeshPhysicalMaterial for poppy petals extended with cloth wind flutter,
 * scroll curl/drift, and backlit sunlight subsurface translucency (2D luminous + 3D shaded).
 */
export function createBacklitSilkPetalMaterial(
  textures: HeroPoppyTextureSet,
  tintHex: number,
  phase: number,
  opacity: number,
  sunDir: THREE.Vector3,
  isBokeh = false,
  depthWrite = true
): { material: THREE.MeshPhysicalMaterial; uniforms: PetalShaderUniforms } {
  const uniforms: PetalShaderUniforms = {
    uTime: { value: 0 },
    uPhase: { value: phase },
    uFlutter: { value: 0.42 },
    uDrift: { value: 0 },
    uCurl: { value: 0 },
    uGrow: { value: 1 },
    uFullBloom: { value: 0 },
    uWind: { value: 0 },
    uBleach: { value: 0 },
    uNightMix: { value: 0 },
    uSunDir: { value: sunDir.clone().normalize() },
    uSssColor: { value: new THREE.Color(0xf52e14) },
  };

  const material = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(tintHex),
    map: isBokeh ? textures.bokehPetalSoft : textures.petalAlbedo,
    bumpMap: isBokeh ? null : textures.petalBump,
    bumpScale: isBokeh ? 0 : 0.007,
    roughnessMap: isBokeh ? null : textures.petalRoughness,
    roughness: isBokeh ? 0.82 : 0.62,
    metalness: 0.0,
    sheen: isBokeh ? 0.25 : 0.65,
    sheenRoughness: 0.52,
    sheenColor: new THREE.Color(0xff9a82),
    specularIntensity: isBokeh ? 0.12 : 0.32,
    envMapIntensity: 0.35,
    transparent: true,
    opacity,
    alphaTest: isBokeh ? 0.01 : 0.05,
    depthWrite,
    side: THREE.DoubleSide,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uPhase = uniforms.uPhase;
    shader.uniforms.uFlutter = uniforms.uFlutter;
    shader.uniforms.uDrift = uniforms.uDrift;
    shader.uniforms.uCurl = uniforms.uCurl;
    shader.uniforms.uGrow = uniforms.uGrow;
    shader.uniforms.uFullBloom = uniforms.uFullBloom;
    shader.uniforms.uWind = uniforms.uWind;
    shader.uniforms.uBleach = uniforms.uBleach;
    shader.uniforms.uNightMix = uniforms.uNightMix;
    shader.uniforms.uSunDir = uniforms.uSunDir;
    shader.uniforms.uSssColor = uniforms.uSssColor;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uPhase;
        uniform float uFlutter;
        uniform float uDrift;
        uniform float uCurl;
        uniform float uGrow;
        uniform float uWind;
        varying vec2 vPetalUv;
        varying float vPetalGrow;
        varying float vPetalShimmer;
        varying vec3 vWorldPosSss;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vPetalUv = uv;
        vPetalGrow = clamp(uGrow, 0.0, 1.0);
        vPetalShimmer = 0.88 + 0.12 * sin(uTime * 2.1 + uPhase);
        float pv = clamp(uv.y, 0.0, 1.0);
        float pu = uv.x * 2.0 - 1.0;

        float detachMix = smoothstep(0.0, 0.26, uDrift);
        float mobility = mix(pow(pv, 1.45), 0.32 + 0.68 * pv, detachMix);

        float spd = 1.55 + uDrift * 0.85;
        float w1 = sin(pv * 3.5 - uTime * spd + uPhase + pu * 1.35) * 0.019;
        float w2 = cos(pu * 2.4 + pv * 2.8 - uTime * (spd * 1.15) + uPhase * 1.4) * 0.012 * (0.4 + 0.6 * abs(pu));

        float wave = (w1 + w2) * uFlutter * mobility;
        float edgeRoll = (pu * pu) * uCurl * 0.032 + pow(pv, 2.2) * uCurl * 0.02;

        // Unfurling bud tightness when uGrow < 1.0: draws upper petal rim smoothly inward toward center
        float budCup = (1.0 - vPetalGrow) * (0.068 * pow(pv, 1.32));
        float budPinchX = mix(0.62, 1.0, vPetalGrow);

        transformed.x = transformed.x * budPinchX + (w2 * 0.42 + uWind * 0.028) * mobility;
        transformed.z += wave + edgeRoll - budCup;
        transformed.y -= abs(wave) * 0.14 * mobility;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vWorldPosSss = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uBleach;
        uniform float uNightMix;
        uniform float uFullBloom;
        uniform vec3 uSunDir;
        uniform vec3 uSssColor;
        varying vec2 vPetalUv;
        varying float vPetalGrow;
        varying float vPetalShimmer;
        varying vec3 vWorldPosSss;`
      )
      .replace(
        '#include <opaque_fragment>',
        `
        // Subtle luminous sunlit & moonlit petal silk glow
        vec3 sssView = normalize(cameraPosition - vWorldPosSss);
        float backLight = pow(clamp(dot(sssView, -uSunDir), 0.0, 1.0), 2.0);
        float rimThin = 0.34 + 0.66 * smoothstep(0.14, 0.94, vPetalUv.y);
        float fresnel = pow(1.0 - abs(dot(normal, vec3(0.0, 0.0, 1.0))), 2.1);
        float bloomGlowBoost = mix(0.78, 1.04, vPetalGrow);
        float sssPower = mix(1.0, 1.2, uNightMix) * bloomGlowBoost;
        vec3 innerWarmth = mix(vec3(1.0, 0.42, 0.24), vec3(1.0, 0.32, 0.36), uNightMix) * (0.09 * smoothstep(0.18, 0.95, vPetalUv.y));
        vec3 sssGlow = (uSssColor * (0.14 + backLight * 0.38 + fresnel * 0.26) * rimThin + innerWarmth) * sssPower;

        // Delicate golden edge & throat shimmer when fully bloomed
        float goldRimMask = pow(fresnel, 1.45) * (0.35 + 0.65 * rimThin);
        float goldEdgeHighlight = smoothstep(0.62, 1.0, vPetalUv.y) * 0.16;
        float goldThroatGlow = smoothstep(0.28, 0.0, vPetalUv.y) * 0.14;
        vec3 goldenRadiation = vec3(1.0, 0.78, 0.24) * (goldRimMask * 0.32 + goldEdgeHighlight + goldThroatGlow) * uFullBloom * vPetalShimmer;

        outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.88, 0.78, 0.96), uNightMix * 0.32);
        outgoingLight += (sssGlow + goldenRadiation) * (1.0 - uBleach * 0.85);
        outgoingLight = mix(outgoingLight, vec3(0.97, 0.94, 0.86), uBleach * 0.85);
        #include <opaque_fragment>`
      );
  };

  material.customProgramCacheKey = () =>
    `poppy-silk-${isBokeh ? 'bokeh' : 'sharp'}-${depthWrite ? 'dw' : 'ndw'}`;

  return { material, uniforms };
}

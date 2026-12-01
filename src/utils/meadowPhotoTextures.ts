import * as THREE from 'three';

import petalSheetUrl from '../assets/images/poppy_petal_sheet_1795973299687.jpg';
import seedPodUrl from '../assets/images/poppy_seed_pod_1795973299202.jpg';
import flowerStemUrl from '../assets/images/poppy_flower_stem_1795973301438.jpg';
import wheatSprigUrl from '../assets/images/meadow_wheat_sprig_1795973301572.jpg';
import blurredPoppyUrl from '../assets/images/blurred_poppy_bokeh_1795973302016.jpg';

export interface MeadowPhotoTextureSet {
  petals: THREE.CanvasTexture[]; // 4 crisp photographic poppy petals
  blurredPetalsFar: THREE.CanvasTexture[]; // Soft-focus distant meadow petals
  blurredPetalsNear: THREE.CanvasTexture[]; // Creamy foreground lens-bokeh petals
  seedPod: THREE.CanvasTexture;
  blurredSeedPod: THREE.CanvasTexture;
  noddingBud: THREE.CanvasTexture;
  wheatSprig: THREE.CanvasTexture;
  bokehForeground: THREE.CanvasTexture;
  bokehBackground: THREE.CanvasTexture;
  sunMistGlow: THREE.CanvasTexture;
  dispose: () => void;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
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

function blurCanvasWithMargin(
  src: HTMLCanvasElement,
  blurPx: number,
  outW: number,
  outH: number
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d')!;
  const pad = Math.round(blurPx * 1.8);
  ctx.filter = `blur(${blurPx}px)`;
  ctx.drawImage(src, pad, pad, outW - pad * 2, outH - pad * 2);
  ctx.filter = 'none';
  return canvas;
}

/**
 * Keys out a pure studio white (#FFFFFF) background cleanly using chroma-aware
 * luminance matting and white-fringe decontamination so petals, stems, and fine
 * stamens stay crisp and translucent with zero white halo.
 */
function keyWhiteBackground(
  img: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  outW: number,
  outH: number,
  blurPx = 0,
  edgeFadeBottom = false
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

  const imgData = ctx.getImageData(0, 0, outW, outH);
  const d = imgData.data;

  for (let y = 0; y < outH; y++) {
    const vBottomFade = edgeFadeBottom ? smoothstep(outH * 0.98, outH * 0.72, y) : 1;
    const edgeY =
      smoothstep(0, outH * 0.04, y) * smoothstep(outH, outH * 0.96, y);
    for (let x = 0; x < outW; x++) {
      const edgeX =
        smoothstep(0, outW * 0.04, x) * smoothstep(outW, outW * 0.96, x);
      const idx = (y * outW + x) * 4;
      const r = d[idx];
      const g = d[idx + 1];
      const b = d[idx + 2];

      const minC = Math.min(r, g, b);
      const maxC = Math.max(r, g, b);
      const chroma = maxC - minC;

      const whiteFactor = smoothstep(196, 232, minC) * (1 - smoothstep(10, 38, chroma));
      let alpha = Math.max(0, Math.min(1, 1 - whiteFactor)) * vBottomFade * edgeX * edgeY;
      if (alpha < 0.08) alpha = 0;

      if (alpha > 0.02 && alpha < 0.96) {
        const inv = 1 / Math.max(0.24, alpha);
        d[idx] = Math.max(0, Math.min(255, (r - 248 * (1 - alpha)) * inv));
        d[idx + 1] = Math.max(0, Math.min(255, (g - 248 * (1 - alpha)) * inv));
        d[idx + 2] = Math.max(0, Math.min(255, (b - 248 * (1 - alpha)) * inv));
      }

      d[idx + 3] = Math.round(alpha * 255);
    }
  }
  ctx.putImageData(imgData, 0, 0);

  if (blurPx > 0) {
    return blurCanvasWithMargin(canvas, blurPx, outW, outH);
  }

  return canvas;
}

function makeSunMistCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 126);
  g.addColorStop(0, 'rgba(255, 248, 224, 0.94)');
  g.addColorStop(0.45, 'rgba(250, 236, 198, 0.52)');
  g.addColorStop(1, 'rgba(247, 245, 240, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return canvas;
}

function toTexture(canvas: HTMLCanvasElement, maxAniso: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Centers and aligns a keyed poppy petal upright so its dark basal claw sits
 * cleanly at the bottom-center (uv.y ~ 0.02) for seamless 3D cup wrapping.
 */
function normalizePetalCanvas(
  src: HTMLCanvasElement,
  rotateRad: number,
  outSize = 320
): HTMLCanvasElement {
  const w = src.width;
  const h = src.height;

  // Rotate around center into temp canvas first
  const rotCanvas = document.createElement('canvas');
  rotCanvas.width = w;
  rotCanvas.height = h;
  const rCtx = rotCanvas.getContext('2d', { willReadFrequently: true })!;
  rCtx.translate(w * 0.5, h * 0.5);
  rCtx.rotate(rotateRad);
  rCtx.translate(-w * 0.5, -h * 0.5);
  rCtx.drawImage(src, 0, 0);

  // Find tight opaque bounding box + lowest opaque band (the petal claw)
  const rData = rCtx.getImageData(0, 0, w, h).data;
  let minX = w;
  let maxX = 0;
  let minY = h;
  let maxY = 0;
  let clawSumX = 0;
  let clawCount = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (rData[(y * w + x) * 4 + 3] > 28) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) return src;

  const clawBandTop = maxY - Math.max(8, (maxY - minY) * 0.08);
  for (let y = Math.floor(clawBandTop); y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (rData[(y * w + x) * 4 + 3] > 28) {
        clawSumX += x;
        clawCount++;
      }
    }
  }
  const clawX = clawCount > 0 ? clawSumX / clawCount : (minX + maxX) * 0.5;
  const boxH = maxY - minY;
  const boxW = maxX - minX;
  const targetH = outSize * 0.92;
  const scale = Math.min(targetH / boxH, (outSize * 0.92) / boxW);

  const out = document.createElement('canvas');
  out.width = outSize;
  out.height = outSize;
  const oCtx = out.getContext('2d')!;
  const dstX = outSize * 0.5 - clawX * scale;
  const dstY = outSize * 0.97 - maxY * scale;
  oCtx.drawImage(rotCanvas, dstX, dstY, w * scale, h * scale);
  return out;
}

export async function loadMeadowPhotoTextures(
  maxAniso: number
): Promise<MeadowPhotoTextureSet> {
  const [petalImg, podImg, stemImg, wheatImg, bokehImg] = await Promise.all([
    loadImg(petalSheetUrl),
    loadImg(seedPodUrl),
    loadImg(flowerStemUrl),
    loadImg(wheatSprigUrl),
    loadImg(blurredPoppyUrl),
  ]);

  const pw = petalImg.width / 2;
  const ph = petalImg.height / 2;
  // Upright each quadrant's petal axis so every petal's basal claw meets cleanly at the calyx
  const quadrantAngles = [0.02, -0.44, -0.34, 0.3];
  const rawPetals = [
    keyWhiteBackground(petalImg, 0, 0, pw, ph, 320, 320),
    keyWhiteBackground(petalImg, pw, 0, pw, ph, 320, 320),
    keyWhiteBackground(petalImg, 0, ph, pw, ph, 320, 320),
    keyWhiteBackground(petalImg, pw, ph, pw, ph, 320, 320),
  ];
  const petalCanvases = rawPetals.map((c, i) =>
    normalizePetalCanvas(c, quadrantAngles[i], 320)
  );

  const petals = petalCanvases.map((c) => toTexture(c, maxAniso));
  const blurredPetalsFar = petalCanvases.map((c) =>
    toTexture(blurCanvasWithMargin(c, 5.5, 256, 256), maxAniso)
  );
  const blurredPetalsNear = petalCanvases.map((c) =>
    toTexture(blurCanvasWithMargin(c, 13, 256, 256), maxAniso)
  );

  // Tightly crop the seed pod capsule + crown + stamen halo so it tucks cleanly inside the chalice
  const seedPodCanvas = keyWhiteBackground(
    podImg,
    podImg.width * 0.2,
    podImg.height * 0.13,
    podImg.width * 0.6,
    podImg.height * 0.56,
    256,
    256,
    0,
    true
  );
  const seedPod = toTexture(seedPodCanvas, maxAniso);
  const blurredSeedPod = toTexture(
    blurCanvasWithMargin(seedPodCanvas, 5, 224, 224),
    maxAniso
  );

  // Slice the fuzzy nodding poppy bud from the lower-left of the poppy stem photo
  const noddingBud = toTexture(
    keyWhiteBackground(
      stemImg,
      stemImg.width * 0.23,
      stemImg.height * 0.47,
      stemImg.width * 0.2,
      stemImg.height * 0.21,
      160,
      200,
      0,
      false
    ),
    maxAniso
  );

  const wheatSprig = toTexture(
    keyWhiteBackground(wheatImg, 0, 0, wheatImg.width, wheatImg.height, 360, 480, 0, true),
    maxAniso
  );

  const bokehForeground = toTexture(
    keyWhiteBackground(bokehImg, 0, 0, bokehImg.width, bokehImg.height, 320, 320, 7),
    maxAniso
  );

  const bokehBackground = toTexture(
    keyWhiteBackground(bokehImg, 0, 0, bokehImg.width, bokehImg.height, 256, 256, 3),
    maxAniso
  );

  const sunMistGlow = toTexture(makeSunMistCanvas(), maxAniso);

  const all = [
    ...petals,
    ...blurredPetalsFar,
    ...blurredPetalsNear,
    seedPod,
    blurredSeedPod,
    noddingBud,
    wheatSprig,
    bokehForeground,
    bokehBackground,
    sunMistGlow,
  ];

  return {
    petals,
    blurredPetalsFar,
    blurredPetalsNear,
    seedPod,
    blurredSeedPod,
    noddingBud,
    wheatSprig,
    bokehForeground,
    bokehBackground,
    sunMistGlow,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}

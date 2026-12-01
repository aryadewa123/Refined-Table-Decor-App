import * as THREE from 'three';

export interface MeadowPainterlyTextureSet {
  petalVariants: THREE.CanvasTexture[];
  seedPodCard: THREE.CanvasTexture;
  budCard: THREE.CanvasTexture;
  oatSprig: THREE.CanvasTexture;
  blurredPoppyForeground: THREE.CanvasTexture;
  blurredPoppyMid: THREE.CanvasTexture;
  blurredPoppyCoral: THREE.CanvasTexture;
  sunMistGlow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function toTex(
  canvas: HTMLCanvasElement,
  maxAniso: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Draws a luminous, backlit coral-scarlet poppy petal with ruffled upper margin,
 * delicate silky folds, fine translucent veins, and a soft dark basal blotch.
 * Pivot-friendly: bottom-center of canvas corresponds to the petal stem attachment.
 */
function paintPoppyPetalCanvas(variant: number): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(256, 256);
  const w = 256;
  const h = 256;

  ctx.save();

  // Organic scalloped fan shape anchored at bottom center (128, 244)
  const buildPetalPath = () => {
    ctx.beginPath();
    ctx.moveTo(128, 244);

    // Left flaring edge
    const leftBulge = variant === 1 ? 26 : 32;
    ctx.bezierCurveTo(96, 212, leftBulge, 146, 24 + variant * 4, 72);

    // Ruffled upper scalloped margin (9 gentle organic lobes)
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = 24 + variant * 4 + t * (208 - variant * 8);
      const arch = Math.sin(t * Math.PI) * 34;
      const ruffle =
        Math.sin(t * Math.PI * (5.5 + variant * 0.7) + variant * 1.4) * 7.5 +
        Math.cos(t * Math.PI * 11 + variant * 2.1) * 3.2;
      const y = 62 - arch + ruffle;
      ctx.lineTo(x, y);
    }

    // Right flaring edge back to claw base
    const rightBulge = variant === 2 ? 230 : 224;
    ctx.bezierCurveTo(rightBulge, 146, 160, 212, 128, 244);
    ctx.closePath();
  };

  buildPetalPath();
  ctx.clip();

  // Sunlit backlit coral-vermilion radial gradient
  const grad = ctx.createRadialGradient(128, 198, 12, 128, 118, 185);
  if (variant === 0) {
    grad.addColorStop(0, '#A51E18');
    grad.addColorStop(0.28, '#D93B2A');
    grad.addColorStop(0.68, '#F46850');
    grad.addColorStop(0.92, '#FA957A');
    grad.addColorStop(1, '#FFD5C4');
  } else if (variant === 1) {
    grad.addColorStop(0, '#991D1A');
    grad.addColorStop(0.32, '#DE4532');
    grad.addColorStop(0.7, '#F7775E');
    grad.addColorStop(0.94, '#FBA48A');
    grad.addColorStop(1, '#FFE0D0');
  } else {
    grad.addColorStop(0, '#B2251B');
    grad.addColorStop(0.3, '#E84D38');
    grad.addColorStop(0.72, '#FA8064');
    grad.addColorStop(0.94, '#FCAD93');
    grad.addColorStop(1, '#FFE4D6');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Soft silky pleat shadows & sunlit highlights radiating from petal base
  for (let i = -5; i <= 5; i++) {
    const spreadX = 128 + i * 21 + (variant - 1) * 5;
    const pleatGrad = ctx.createLinearGradient(128, 240, spreadX, 25);
    if (i % 2 === 0) {
      pleatGrad.addColorStop(0, 'rgba(130, 14, 14, 0.18)');
      pleatGrad.addColorStop(0.55, 'rgba(255, 224, 200, 0.24)');
      pleatGrad.addColorStop(1, 'rgba(255, 245, 232, 0.34)');
    } else {
      pleatGrad.addColorStop(0, 'rgba(92, 10, 14, 0.24)');
      pleatGrad.addColorStop(0.6, 'rgba(196, 40, 28, 0.12)');
      pleatGrad.addColorStop(1, 'rgba(255, 200, 175, 0.08)');
    }
    ctx.strokeStyle = pleatGrad;
    ctx.lineWidth = 10 + (Math.abs(i) % 2) * 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(128, 242);
    ctx.quadraticCurveTo(
      128 + i * 11,
      142,
      spreadX,
      32 + Math.abs(i) * 3
    );
    ctx.stroke();
  }

  // Fine delicate botanical veins
  ctx.lineWidth = 1.15;
  for (let v = -11; v <= 11; v++) {
    const endX = 128 + v * 9.5;
    ctx.strokeStyle =
      v % 2 === 0 ? 'rgba(165, 28, 22, 0.22)' : 'rgba(255, 212, 188, 0.25)';
    ctx.beginPath();
    ctx.moveTo(128, 242);
    ctx.bezierCurveTo(
      128 + v * 4.5,
      175,
      128 + v * 7.8,
      105,
      endX,
      36 + Math.abs(v) * 2.2
    );
    ctx.stroke();
  }

  // Deep velvety plum-black basal nectar blotch at claw
  const blotch = ctx.createRadialGradient(128, 234, 4, 128, 226, 36);
  blotch.addColorStop(0, 'rgba(42, 18, 26, 0.85)');
  blotch.addColorStop(0.55, 'rgba(84, 22, 24, 0.45)');
  blotch.addColorStop(1, 'rgba(180, 40, 30, 0)');
  ctx.fillStyle = blotch;
  ctx.beginPath();
  ctx.arc(128, 228, 38, 0, Math.PI * 2);
  ctx.fill();

  // Luminous sunlit upper rim feathering so petals feel translucent like paper in sun
  const rimGrad = ctx.createLinearGradient(0, 18, 0, 95);
  rimGrad.addColorStop(0, 'rgba(255, 246, 232, 0.42)');
  rimGrad.addColorStop(1, 'rgba(255, 246, 232, 0)');
  ctx.fillStyle = rimGrad;
  ctx.fillRect(0, 0, w, 100);

  ctx.restore();

  // Soft anti-aliased edge feathering via subtle translucent rim
  return canvas;
}

/**
 * Poppy seed pod with dark scalloped stigmatic crown and fine radiating anther filaments
 * (clearly visible in Phase 2 & 3 after petals lift away in the wind).
 */
function paintSeedPodCanvas(): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(256, 256);

  // Subtle pale stem neck below capsule
  const neckGrad = ctx.createLinearGradient(128, 172, 128, 250);
  neckGrad.addColorStop(0, '#8FA16D');
  neckGrad.addColorStop(1, 'rgba(143, 161, 109, 0.1)');
  ctx.strokeStyle = neckGrad;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(128, 174);
  ctx.lineTo(128, 246);
  ctx.stroke();

  // Delicate halo of dark plum stamens radiating around the pod
  const stamenCount = 34;
  for (let i = 0; i < stamenCount; i++) {
    const t = i / stamenCount;
    const ang = -Math.PI * 0.92 + t * Math.PI * 0.84;
    const len = 36 + (i % 3) * 8;
    const sx = 128 + Math.cos(ang) * 24;
    const sy = 148 + Math.sin(ang) * 14;
    const ex = 128 + Math.cos(ang) * (24 + len);
    const ey = 148 + Math.sin(ang) * (14 + len * 0.65);

    ctx.strokeStyle = 'rgba(72, 46, 52, 0.62)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo((sx + ex) * 0.5, sy - 10, ex, ey);
    ctx.stroke();

    // Tiny golden-plum pollen tip
    ctx.fillStyle = i % 2 === 0 ? 'rgba(62, 38, 48, 0.88)' : 'rgba(176, 134, 62, 0.78)';
    ctx.beginPath();
    ctx.arc(ex, ey, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ribbed sage-olive urn capsule
  const podGrad = ctx.createRadialGradient(118, 132, 6, 128, 142, 44);
  podGrad.addColorStop(0, '#B9C78F');
  podGrad.addColorStop(0.55, '#899B62');
  podGrad.addColorStop(1, '#5D6E42');
  ctx.fillStyle = podGrad;
  ctx.beginPath();
  ctx.ellipse(128, 146, 26, 33, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle vertical ribs on capsule
  ctx.strokeStyle = 'rgba(74, 88, 48, 0.35)';
  ctx.lineWidth = 1.4;
  for (let r = -3; r <= 3; r++) {
    ctx.beginPath();
    ctx.moveTo(128 + r * 3, 114);
    ctx.quadraticCurveTo(128 + r * 9, 146, 128 + r * 3, 178);
    ctx.stroke();
  }

  // Scalloped dark-plum stigmatic crown disc on top
  ctx.fillStyle = '#3E2B2A';
  ctx.beginPath();
  ctx.ellipse(128, 112, 24, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Radiating pale cream stigma ridges on crown
  ctx.strokeStyle = 'rgba(232, 218, 190, 0.68)';
  ctx.lineWidth = 1.5;
  for (let s = -4; s <= 4; s++) {
    ctx.beginPath();
    ctx.moveTo(128, 112);
    ctx.lineTo(128 + s * 5.2, 112 + (Math.abs(s) % 2 === 0 ? -4 : 3));
    ctx.stroke();
  }

  return canvas;
}

/**
 * Nodding unopened sunlit fuzzy poppy bud silhouette.
 */
function paintBudCanvas(): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(128, 192);

  // Thin curved upper neck
  ctx.strokeStyle = 'rgba(136, 152, 102, 0.85)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(64, 186);
  ctx.quadraticCurveTo(56, 122, 68, 76);
  ctx.stroke();

  // Fuzzy teardrop sepal capsule
  const grad = ctx.createRadialGradient(60, 56, 4, 68, 66, 34);
  grad.addColorStop(0, '#C8D39B');
  grad.addColorStop(0.6, '#90A268');
  grad.addColorStop(1, '#687948');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(68, 64, 15, 23, 0.24, 0, Math.PI * 2);
  ctx.fill();

  // Tiny coral seam hint peeking inside the bud
  ctx.strokeStyle = 'rgba(236, 92, 68, 0.65)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(65, 44);
  ctx.quadraticCurveTo(73, 62, 70, 82);
  ctx.stroke();

  return canvas;
}

/**
 * Golden sun-bleached wild oat & meadow wheat stalks that dissolve cleanly at the bottom.
 */
function paintOatSprigCanvas(): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(256, 384);

  const stalks = [
    { x0: 112, x1: 92, y1: 66, curve: -18, hue: '#B4B57E' },
    { x0: 126, x1: 132, y1: 36, curve: 14, hue: '#C9BE86' },
    { x0: 142, x1: 168, y1: 86, curve: 26, hue: '#A7AD76' },
  ];

  stalks.forEach((s, idx) => {
    const grad = ctx.createLinearGradient(s.x0, 380, s.x1, s.y1);
    grad.addColorStop(0, 'rgba(220, 212, 168, 0.0)');
    grad.addColorStop(0.28, 'rgba(176, 178, 124, 0.65)');
    grad.addColorStop(0.75, s.hue);
    grad.addColorStop(1, 'rgba(246, 234, 182, 0.92)');

    ctx.strokeStyle = grad;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x0, 380);
    ctx.quadraticCurveTo(s.x0 + s.curve, (380 + s.y1) * 0.5, s.x1, s.y1);
    ctx.stroke();

    // Sunlit drooping wheat / oat spikelets along upper stem
    for (let k = 0; k < 5; k++) {
      const t = 0.68 + k * 0.075;
      const sx =
        (1 - t) * (1 - t) * s.x0 +
        2 * (1 - t) * t * (s.x0 + s.curve) +
        t * t * s.x1;
      const sy =
        (1 - t) * (1 - t) * 380 +
        2 * (1 - t) * t * ((380 + s.y1) * 0.5) +
        t * t * s.y1;

      const side = (k + idx) % 2 === 0 ? 1 : -1;
      const gx = sx + side * (10 + k * 1.5);
      const gy = sy + 11;

      ctx.strokeStyle = 'rgba(182, 178, 124, 0.72)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(gx, gy);
      ctx.stroke();

      ctx.fillStyle = 'rgba(244, 224, 160, 0.88)';
      ctx.beginPath();
      ctx.ellipse(gx, gy + 3, 3.2, 7.5, side * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  return canvas;
}

/**
 * Painterly blurred bokeh poppy blossom texture (used for near-camera edge framing
 * and soft-focus distant meadow flowers, matching the 2D/3D depth aesthetic).
 */
function paintBlurredPoppyCanvas(
  blurPx: number,
  warmTone: 'scarlet' | 'coral'
): HTMLCanvasElement {
  const [raw, rctx] = makeCanvas(256, 256);

  // Paint overlapping soft petals around a dark center
  const petalOffsets = [
    { a: -0.78, rx: 46, ry: 52, dist: 38 },
    { a: -0.24, rx: 48, ry: 54, dist: 44 },
    { a: 0.34, rx: 48, ry: 54, dist: 42 },
    { a: 0.85, rx: 45, ry: 50, dist: 36 },
    { a: 2.35, rx: 44, ry: 42, dist: 24 },
  ];

  petalOffsets.forEach((p, i) => {
    rctx.save();
    rctx.translate(128 + Math.sin(p.a) * p.dist, 126 - Math.cos(p.a) * p.dist * 0.72);
    rctx.rotate(p.a * 0.75);
    const g = rctx.createRadialGradient(0, 8, 6, 0, -6, p.ry);
    if (warmTone === 'scarlet') {
      g.addColorStop(0, i % 2 === 0 ? 'rgba(218, 56, 40, 0.92)' : 'rgba(235, 76, 56, 0.88)');
      g.addColorStop(0.7, 'rgba(248, 122, 96, 0.75)');
      g.addColorStop(1, 'rgba(255, 206, 184, 0)');
    } else {
      g.addColorStop(0, 'rgba(244, 108, 86, 0.85)');
      g.addColorStop(0.7, 'rgba(252, 166, 144, 0.65)');
      g.addColorStop(1, 'rgba(255, 224, 210, 0)');
    }
    rctx.fillStyle = g;
    rctx.beginPath();
    rctx.ellipse(0, 0, p.rx, p.ry, 0, 0, Math.PI * 2);
    rctx.fill();
    rctx.restore();
  });

  // Soft center smudge
  const cg = rctx.createRadialGradient(128, 134, 2, 128, 134, 22);
  cg.addColorStop(0, 'rgba(66, 32, 34, 0.68)');
  cg.addColorStop(1, 'rgba(66, 32, 34, 0)');
  rctx.fillStyle = cg;
  rctx.beginPath();
  rctx.arc(128, 134, 22, 0, Math.PI * 2);
  rctx.fill();

  // Apply canvas Gaussian blur
  const [out, octx] = makeCanvas(256, 256);
  octx.filter = `blur(${blurPx}px)`;
  octx.drawImage(raw, 0, 0);
  octx.filter = 'none';
  return out;
}

/**
 * Soft warm golden-cream sunlit mist glow to dissolve lower stems smoothly.
 */
function paintSunMistGlowCanvas(): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(256, 256);
  const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 126);
  g.addColorStop(0, 'rgba(255, 248, 224, 0.92)');
  g.addColorStop(0.45, 'rgba(250, 236, 198, 0.56)');
  g.addColorStop(1, 'rgba(247, 245, 240, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return canvas;
}

export function createMeadowPainterlyTextures(
  maxAniso: number
): MeadowPainterlyTextureSet {
  const petalVariants = [
    toTex(paintPoppyPetalCanvas(0), maxAniso),
    toTex(paintPoppyPetalCanvas(1), maxAniso),
    toTex(paintPoppyPetalCanvas(2), maxAniso),
  ];
  const seedPodCard = toTex(paintSeedPodCanvas(), maxAniso);
  const budCard = toTex(paintBudCanvas(), maxAniso);
  const oatSprig = toTex(paintOatSprigCanvas(), maxAniso);
  const blurredPoppyForeground = toTex(paintBlurredPoppyCanvas(13, 'scarlet'), maxAniso);
  const blurredPoppyMid = toTex(paintBlurredPoppyCanvas(7, 'scarlet'), maxAniso);
  const blurredPoppyCoral = toTex(paintBlurredPoppyCanvas(10, 'coral'), maxAniso);
  const sunMistGlow = toTex(paintSunMistGlowCanvas(), maxAniso);

  const all = [
    ...petalVariants,
    seedPodCard,
    budCard,
    oatSprig,
    blurredPoppyForeground,
    blurredPoppyMid,
    blurredPoppyCoral,
    sunMistGlow,
  ];

  return {
    petalVariants,
    seedPodCard,
    budCard,
    oatSprig,
    blurredPoppyForeground,
    blurredPoppyMid,
    blurredPoppyCoral,
    sunMistGlow,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}

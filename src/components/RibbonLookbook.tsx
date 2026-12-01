import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import * as THREE from 'three';
import { ArrowLeft, ArrowRight, Eye, Image as ImageIcon, X } from 'lucide-react';
import { AtelierLanguage, LookbookArrangement } from '../types';
import { ATELIER_EASE, ScrollRevealHeader, ScrollRevealSection } from './MotionPrimitives';

interface RibbonLookbookProps {
  arrangements: LookbookArrangement[];
  onFilterByZone?: (zone: string) => void;
  onManageCarousel?: () => void;
  onOpenBrief?: () => void;
  isAdmin?: boolean;
  title?: string;
  description?: string;
  manageLabel?: string;
  lang?: AtelierLanguage;
}

const VERTEX_SHADER = /* glsl */ `
  uniform vec2 uCardSize;
  uniform float uCardCenterX;
  uniform float uHalfVisW;
  uniform float uScrollPhase;
  uniform float uVelocity;
  uniform float uHover;
  uniform float uTime;
  uniform float uMotion;

  varying vec2 vUv;
  varying float vBell;

  void main() {
    vUv = uv;

    float lx = position.x * uCardSize.x;
    float ly = position.y * uCardSize.y;
    float wx = uCardCenterX + lx;
    float nx = wx / max(uHalfVisW, 0.001);

    // Optical convex barrel-lens curve peaking near focal crest
    float focusOffset = -0.05;
    float distFromFocus = abs(nx - focusOffset);
    float bell = exp(-distFromFocus * distFromFocus * 1.38);
    vBell = bell;

    float lensScaleY = mix(0.67, 1.08, bell) + uHover * 0.032;
    float curvedY = ly * lensScaleY;

    // Continuous travelling wave driven by page scroll & velocity
    float waveArg = nx * 2.45 - uScrollPhase * 5.6;
    float velMag = min(abs(uVelocity), 1.6);
    float waveAmp = uCardSize.y * (0.044 + velMag * 0.058);
    float waveY = sin(waveArg) * waveAmp;
    float idleWave = sin(nx * 1.85 + uTime * 0.6) * uCardSize.y * 0.011;
    curvedY += (waveY + idleWave) * uMotion;

    // Cylindrical 3D arc & dynamic scroll Z-ripple
    float arcZ = (cos(clamp(nx * 1.06, -1.5, 1.5)) - 0.56) * 0.74;
    float waveZ = cos(waveArg + 0.55) * (0.16 + velMag * 0.24) * uMotion;
    float curvedZ = arcZ + waveZ + uHover * 0.28;

    // Subtle silk-drag lean proportional to scroll velocity
    float tiltX = -clamp(uVelocity, -1.5, 1.5) * position.y * uCardSize.x * 0.075 * uMotion;
    float curvedX = wx * (1.0 - 0.032 * min(nx * nx, 1.8)) + tiltX;

    gl_Position = projectionMatrix * viewMatrix * vec4(curvedX, curvedY, curvedZ, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec2 uCardSize;
  uniform float uTexAspect;
  uniform float uHover;

  varying vec2 vUv;
  varying float vBell;

  void main() {
    vec2 halfSize = uCardSize * 0.5;
    vec2 p = (vUv - 0.5) * uCardSize;
    float radius = min(uCardSize.x, uCardSize.y) * 0.052;
    vec2 q = abs(p) - (halfSize - vec2(radius));
    float dist = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;

    float aa = max(fwidth(dist), 0.0045);
    float alpha = 1.0 - smoothstep(-aa, aa, dist);
    if (alpha < 0.005) discard;

    // Aspect-preserving object-fit: cover sampling
    float cardAspect = uCardSize.x / max(uCardSize.y, 0.001);
    vec2 coverUv = vUv;
    if (uTexAspect > cardAspect) {
      float scale = cardAspect / uTexAspect;
      coverUv.x = (vUv.x - 0.5) * scale + 0.5;
    } else {
      float scale = uTexAspect / cardAspect;
      coverUv.y = (vUv.y - 0.5) * scale + 0.5;
    }

    vec4 tex = texture2D(uMap, coverUv);
    vec3 col = tex.rgb;

    // Subtle luminous focal weighting + hover highlight
    float focusShade = mix(0.93, 1.02, vBell) + uHover * 0.05;
    col *= focusShade;

    // Delicate 1px warm-ink hairline border so light linens stay crisp against cream
    float borderMask = smoothstep(-aa * 2.8, -aa * 0.4, dist);
    vec3 hairlineColor = vec3(0.102, 0.098, 0.086);
    col = mix(col, hairlineColor, borderMask * 0.09);

    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();

interface RibbonLayout {
  visW: number;
  visH: number;
  cardW: number;
  cardH: number;
  stride: number;
  startOffsetX: number;
  endOffsetX: number;
}

function computeRibbonLayout(width: number, height: number, count: number): RibbonLayout {
  const aspect = Math.max(width / Math.max(height, 1), 0.5);
  const camZ = 12;
  const fovRad = THREE.MathUtils.degToRad(36);
  const visH = 2 * Math.tan(fovRad * 0.5) * camZ;
  const visW = visH * aspect;
  const isNarrow = width < 768;

  const cardH = visH * (isNarrow ? 0.68 : 0.78);
  const cardW = isNarrow
    ? Math.min(visW * 0.66, cardH * 0.92)
    : Math.min(visW * 0.265, cardH * 0.9);
  const gap = cardW * 0.088;
  const stride = cardW + gap;

  const startOffsetX = visW * (isNarrow ? 0.14 : 0.17);
  const endOffsetX = -(Math.max(count, 1) - 0.88) * stride;

  return { visW, visH, cardW, cardH, stride, startOffsetX, endOffsetX };
}

export function RibbonLookbook({
  arrangements,
  onFilterByZone,
  onManageCarousel,
  onOpenBrief,
  isAdmin = false,
  title = 'Seasonal Table Blueprints',
  description = 'Scroll down to glide arrangements across the curved wave lens. Click any setup to inspect stem recipes, vessels, and linen counts.',
  manageLabel = 'Manage Carousel Photos',
  lang = 'en',
}: RibbonLookbookProps) {
  const runwayRef = useRef<HTMLElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const arrangementsRef = useRef(arrangements);
  arrangementsRef.current = arrangements;

  const [selected, setSelected] = useState<LookbookArrangement | null>(null);
  const [focalIndex, setFocalIndex] = useState(0);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [scrollPct, setScrollPct] = useState(0);
  const [webglFallback, setWebglFallback] = useState(false);

  const lastFocalRef = useRef(0);
  const lastHoveredRef = useRef<number | null>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  const scrollToArrangementIndex = useCallback(
    (targetIdx: number) => {
      const runway = runwayRef.current;
      const host = canvasHostRef.current;
      if (!runway || !host || arrangements.length === 0) return;

      const clampedIdx = THREE.MathUtils.clamp(targetIdx, 0, arrangements.length - 1);
      const layout = computeRibbonLayout(
        host.clientWidth || window.innerWidth,
        host.clientHeight || 480,
        arrangements.length
      );

      const targetFocusX = -0.05 * (layout.visW * 0.5);
      const travelSpan = layout.endOffsetX - layout.startOffsetX;
      const desiredProgress =
        Math.abs(travelSpan) > 0.001
          ? THREE.MathUtils.clamp(
              (targetFocusX - clampedIdx * layout.stride - layout.startOffsetX) / travelSpan,
              0,
              1
            )
          : 0;

      const rect = runway.getBoundingClientRect();
      const runwayTop = window.scrollY + rect.top;
      const scrollable = Math.max(0, runway.offsetHeight - window.innerHeight);
      window.scrollTo({
        top: runwayTop + desiredProgress * scrollable,
        behavior: 'smooth',
      });
    },
    [arrangements.length]
  );

  useEffect(() => {
    const host = canvasHostRef.current;
    const runway = runwayRef.current;
    if (!host || !runway || arrangements.length === 0) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFallback(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0xfaf8f4, 0);

    const domEl = renderer.domElement;
    domEl.style.width = '100%';
    domEl.style.height = '100%';
    domEl.style.display = 'block';
    host.appendChild(domEl);

    const scene = new THREE.Scene();
    const initW = Math.max(host.clientWidth, 320);
    const initH = Math.max(host.clientHeight, 320);
    const camera = new THREE.PerspectiveCamera(36, initW / initH, 0.1, 100);
    camera.position.set(0, 0, 12);
    renderer.setSize(initW, initH, false);

    let layout = computeRibbonLayout(initW, initH, arrangements.length);
    const sharedGeo = new THREE.PlaneGeometry(1, 1, 36, 22);

    // 2x2 warm stone placeholder texture while JPGs load
    const placeholderData = new Uint8Array([
      231, 226, 216, 255, 228, 222, 212, 255,
      228, 222, 212, 255, 231, 226, 216, 255,
    ]);
    const placeholderTex = new THREE.DataTexture(placeholderData, 2, 2, THREE.RGBAFormat);
    placeholderTex.colorSpace = THREE.SRGBColorSpace;
    placeholderTex.needsUpdate = true;

    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    const maxAnisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
    const loadedTextures: THREE.Texture[] = [];

    interface CardEntry {
      mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
      material: THREE.ShaderMaterial;
      hoverValue: number;
    }

    const cards: CardEntry[] = arrangements.map((item) => {
      const material = new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: placeholderTex },
          uCardSize: { value: new THREE.Vector2(layout.cardW, layout.cardH) },
          uCardCenterX: { value: 0 },
          uHalfVisW: { value: layout.visW * 0.5 },
          uTexAspect: { value: 1.333 },
          uScrollPhase: { value: 0 },
          uVelocity: { value: 0 },
          uHover: { value: 0 },
          uTime: { value: 0 },
          uMotion: { value: prefersReduced ? 0 : 1 },
        },
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
        transparent: true,
        depthWrite: true,
        extensions: { derivatives: true } as unknown as THREE.ShaderMaterialParameters['extensions'],
      });

      const mesh = new THREE.Mesh(sharedGeo, material);
      mesh.frustumCulled = false;
      mesh.scale.set(layout.cardW, layout.cardH * 0.94, 1);
      scene.add(mesh);

      loader.load(item.imageUrl, (tex) => {
        if (disposed) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = maxAnisotropy;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = true;
        loadedTextures.push(tex);
        material.uniforms.uMap.value = tex;
        const img = tex.image as { width?: number; height?: number } | undefined;
        if (img && img.width && img.height) {
          material.uniforms.uTexAspect.value = img.width / img.height;
        }
        needsImmediateRender = true;
      });

      return { mesh, material, hoverValue: 0 };
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let disposed = false;
    let isInViewport = true;
    let contextLost = false;
    let needsImmediateRender = true;
    let frameId = 0;
    let timeoutId = 0;

    let smoothProgress = 0;
    let prevRawProgress = 0;
    let smoothVelocity = 0;
    let elapsed = 0;
    let lastTime = performance.now();
    let lastPctReported = -1;

    const readRunwayProgress = () => {
      const rect = runway.getBoundingClientRect();
      const scrollable = Math.max(1, runway.offsetHeight - window.innerHeight);
      return THREE.MathUtils.clamp(-rect.top / scrollable, 0, 1);
    };

    smoothProgress = readRunwayProgress();
    prevRawProgress = smoothProgress;

    const updateCardsAndRender = (dt: number) => {
      const rawProgress = readRunwayProgress();
      const instVel = (rawProgress - prevRawProgress) / Math.max(dt, 0.008);
      prevRawProgress = rawProgress;

      if (prefersReduced) {
        smoothProgress = rawProgress;
        smoothVelocity = 0;
      } else {
        smoothProgress = THREE.MathUtils.damp(smoothProgress, rawProgress, 9.2, dt);
        const clampedVel = THREE.MathUtils.clamp(instVel * 2.35, -1.75, 1.75);
        smoothVelocity = THREE.MathUtils.damp(smoothVelocity, clampedVel, 10.5, dt);
      }

      elapsed += dt;
      const baseOffsetX = THREE.MathUtils.lerp(layout.startOffsetX, layout.endOffsetX, smoothProgress);
      const halfVisW = layout.visW * 0.5;
      const focusTargetX = -0.05 * halfVisW;

      let closestIdx = 0;
      let closestDist = Infinity;

      for (let i = 0; i < cards.length; i++) {
        const entry = cards[i];
        const cardCenterX = baseOffsetX + i * layout.stride;
        const dist = Math.abs(cardCenterX - focusTargetX);
        if (dist < closestDist) {
          closestDist = dist;
          closestIdx = i;
        }

        const isHoveredCard = lastHoveredRef.current === i ? 1 : 0;
        entry.hoverValue = prefersReduced
          ? isHoveredCard
          : THREE.MathUtils.damp(entry.hoverValue, isHoveredCard, 11.0, dt);

        entry.mesh.position.set(cardCenterX, 0, 0);
        entry.mesh.scale.set(layout.cardW, layout.cardH * 0.94, 1);

        const u = entry.material.uniforms;
        u.uCardCenterX.value = cardCenterX;
        u.uHalfVisW.value = halfVisW;
        u.uScrollPhase.value = smoothProgress;
        u.uVelocity.value = smoothVelocity;
        u.uHover.value = entry.hoverValue;
        u.uTime.value = elapsed;
      }

      if (closestIdx !== lastFocalRef.current) {
        lastFocalRef.current = closestIdx;
        setFocalIndex(closestIdx);
      }

      const pct = Math.round(rawProgress * 100);
      if (pct !== lastPctReported) {
        lastPctReported = pct;
        setScrollPct(pct);
      }

      renderer.render(scene, camera);
    };

    const afterDraw = (cb: () => void) => {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !('fenceSync' in gl) || typeof gl.fenceSync !== 'function') {
        timeoutId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          timeoutId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          timeoutId = window.setTimeout(cb, 80);
        }
      };
      timeoutId = window.setTimeout(poll, 5);
    };

    const scheduleNext = () => {
      if (disposed || contextLost || !isInViewport) return;
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    const tick = () => {
      if (disposed || contextLost || !isInViewport) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      needsImmediateRender = false;
      updateCardsAndRender(dt);
      scheduleNext();
    };

    const startLoopIfIdle = () => {
      if (disposed || contextLost || !isInViewport) return;
      cancelAnimationFrame(frameId);
      clearTimeout(timeoutId);
      lastTime = performance.now();
      frameId = requestAnimationFrame(tick);
    };

    // ResizeObserver keeps camera aspect & card sizing razor-sharp
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || disposed) return;
      const w = Math.max(Math.round(entry.contentRect.width), 280);
      const h = Math.max(Math.round(entry.contentRect.height), 260);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      layout = computeRibbonLayout(w, h, cards.length);
      for (let i = 0; i < cards.length; i++) {
        cards[i].material.uniforms.uCardSize.value.set(layout.cardW, layout.cardH);
        cards[i].material.uniforms.uHalfVisW.value = layout.visW * 0.5;
      }
      needsImmediateRender = true;
      if (!isInViewport) {
        updateCardsAndRender(0.016);
      }
    });
    resizeObserver.observe(host);

    // Pause render loop when scrolled offscreen; immediately wake on re-entry
    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const visible = entry.isIntersecting;
        if (visible && !isInViewport) {
          isInViewport = true;
          startLoopIfIdle();
        } else if (!visible) {
          isInViewport = false;
          cancelAnimationFrame(frameId);
          clearTimeout(timeoutId);
        }
      },
      { rootMargin: '250px 0px 250px 0px', threshold: 0.01 }
    );
    intersectionObserver.observe(runway);

    // Pointer hover raycasting + horizontal swipe-scroll + click-to-inspect
    let isPointerDown = false;
    let downX = 0;
    let lastX = 0;
    let lastY = 0;
    let dragDistance = 0;
    let lastHoverCheck = 0;

    const pickCardIndex = (clientX: number, clientY: number): number | null => {
      const rect = domEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      camera.updateMatrixWorld();
      for (let i = 0; i < cards.length; i++) {
        cards[i].mesh.updateMatrixWorld();
      }
      _raycaster.setFromCamera(_pointerNdc, camera);
      const meshes = cards.map((c) => c.mesh);
      const hits = _raycaster.intersectObjects(meshes, false);
      if (hits.length === 0) return null;
      const hitMesh = hits[0].object;
      const idx = cards.findIndex((c) => c.mesh === hitMesh);
      return idx >= 0 ? idx : null;
    };

    const onPointerDown = (e: PointerEvent) => {
      isPointerDown = true;
      downX = e.clientX;
      lastX = e.clientX;
      lastY = e.clientY;
      dragDistance = 0;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (isPointerDown) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        dragDistance += Math.hypot(dx, dy);
        lastX = e.clientX;
        lastY = e.clientY;
        if (Math.abs(dx) > Math.abs(dy) * 1.1 && Math.abs(dx) > 0.5) {
          window.scrollBy({
            top: -dx * 1.15,
            behavior: 'instant' as ScrollBehavior,
          });
        }
      }

      const now = performance.now();
      if (now - lastHoverCheck < 36) return;
      lastHoverCheck = now;
      const hit = pickCardIndex(e.clientX, e.clientY);
      if (hit !== lastHoveredRef.current) {
        lastHoveredRef.current = hit;
        setHoveredIndex(hit);
        domEl.style.cursor = hit !== null ? 'pointer' : isPointerDown ? 'grabbing' : 'grab';
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isPointerDown) return;
      isPointerDown = false;
      const moved = Math.max(dragDistance, Math.abs(e.clientX - downX));
      if (moved < 7) {
        const hit = pickCardIndex(e.clientX, e.clientY);
        if (hit !== null) {
          const item = arrangementsRef.current[hit];
          if (item) setSelected(item);
        }
      }
      domEl.style.cursor = lastHoveredRef.current !== null ? 'pointer' : 'grab';
    };

    const onPointerLeave = () => {
      isPointerDown = false;
      if (lastHoveredRef.current !== null) {
        lastHoveredRef.current = null;
        setHoveredIndex(null);
      }
      domEl.style.cursor = 'grab';
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      cancelAnimationFrame(frameId);
      clearTimeout(timeoutId);
    };

    const onContextRestored = () => {
      contextLost = false;
      needsImmediateRender = true;
      startLoopIfIdle();
    };

    domEl.addEventListener('pointerdown', onPointerDown);
    domEl.addEventListener('pointermove', onPointerMove);
    domEl.addEventListener('pointerup', onPointerUp);
    domEl.addEventListener('pointerleave', onPointerLeave);
    domEl.addEventListener('webglcontextlost', onContextLost);
    domEl.addEventListener('webglcontextrestored', onContextRestored);

    // Initial synchronous draw + start render loop
    updateCardsAndRender(0.016);
    if (needsImmediateRender) startLoopIfIdle();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(timeoutId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();

      domEl.removeEventListener('pointerdown', onPointerDown);
      domEl.removeEventListener('pointermove', onPointerMove);
      domEl.removeEventListener('pointerup', onPointerUp);
      domEl.removeEventListener('pointerleave', onPointerLeave);
      domEl.removeEventListener('webglcontextlost', onContextLost);
      domEl.removeEventListener('webglcontextrestored', onContextRestored);

      sharedGeo.dispose();
      placeholderTex.dispose();
      loadedTextures.forEach((t) => t.dispose());
      cards.forEach((c) => {
        scene.remove(c.mesh);
        c.material.dispose();
      });
      renderer.dispose();
      if (domEl.parentElement === host) {
        host.removeChild(domEl);
      }
    };
  }, [arrangements]);

  const activeArrangement =
    (hoveredIndex !== null ? arrangements[hoveredIndex] : null) ??
    arrangements[focalIndex] ??
    arrangements[0];

  const activeStepIdx = hoveredIndex !== null ? hoveredIndex : focalIndex;

  return (
    <section
      id="lookbook"
      ref={runwayRef}
      className="relative h-[220vh] md:h-[250vh] border-y border-[#1A1916]/10 bg-[#FAF8F4]"
    >
      <div className="sticky top-[52px] lg:top-0 h-[calc(100dvh-124px)] lg:h-[100dvh] min-h-[520px] flex flex-col justify-between overflow-hidden pt-4 pb-4 md:pt-6 lg:pt-20 md:pb-8 bg-[#FAF8F4]">
        {/* Header Bar */}
        <div className="max-w-[1260px] mx-auto w-full px-4 sm:px-6 lg:px-8 flex flex-wrap items-end justify-between gap-4 shrink-0">
          <ScrollRevealHeader
            kicker="Lookbook Atelier"
            title={title}
            description={description}
            titleClassName="text-2xl sm:text-3xl"
            descriptionClassName="text-xs max-w-xl"
          />

          <ScrollRevealSection delay={0.12} className="shrink-0">
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {isAdmin && onManageCarousel && (
                <button
                  type="button"
                  onClick={onManageCarousel}
                  className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#EFECE4] border border-[#1A1916]/15 text-xs font-medium text-[#1A1916] cursor-pointer transition-colors"
                >
                  <ImageIcon className="w-3.5 h-3.5 text-[#C43C32]" />
                  {manageLabel}
                </button>
              )}
              <span className="text-xs font-mono tabular-nums text-[#635E54] mr-1">
                {String(activeStepIdx + 1).padStart(2, '0')} / {String(arrangements.length).padStart(2, '0')}
              </span>
              <button
                type="button"
                onClick={() => scrollToArrangementIndex(focalIndex - 1)}
                disabled={focalIndex <= 0}
                aria-label="Previous table arrangement"
                className="p-2 rounded-lg border border-[#1A1916]/12 bg-white text-[#1A1916] hover:bg-[#EFECE4] disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollToArrangementIndex(focalIndex + 1)}
                disabled={focalIndex >= arrangements.length - 1}
                aria-label="Next table arrangement"
                className="p-2 rounded-lg border border-[#1A1916]/12 bg-white text-[#1A1916] hover:bg-[#EFECE4] disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </ScrollRevealSection>
        </div>

        {/* WebGL Curved / Wavy Optical Ribbon Canvas */}
        <div className="relative flex-1 w-full min-h-[290px] my-2 md:my-3">
          {!webglFallback ? (
            <div
              ref={canvasHostRef}
              className="w-full h-full touch-pan-y select-none"
              role="region"
              aria-label="Scroll-driven wavy botanical table lookbook"
            />
          ) : (
            <div className="max-w-[1280px] mx-auto px-6 md:px-10 h-full flex items-center gap-5 overflow-x-auto no-scrollbar">
              {arrangements.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelected(item)}
                  className="shrink-0 w-[280px] sm:w-[320px] rounded-2xl overflow-hidden border border-[#1A1916]/12 bg-white text-left cursor-pointer"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[#E7E2D8]">
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Bottom Focal Blueprint Bar & Scroll Progress */}
        {activeArrangement && (
          <ScrollRevealSection delay={0.08} className="shrink-0">
            <div className="max-w-[1260px] mx-auto w-full px-4 sm:px-6 lg:px-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#1A1916]/10">
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5 text-[11px] text-[#635E54]">
                    <span className="font-medium text-[#C43C32]">{activeArrangement.zone}</span>
                    <span>·</span>
                    <span>{activeArrangement.tableCapacity}</span>
                    <span className="hidden md:inline">·</span>
                    <span className="hidden md:inline truncate">{activeArrangement.seasonNote}</span>
                  </div>
                  <h3 className="font-serif text-lg md:text-xl font-semibold text-[#1A1916] truncate mt-0.5">
                    {activeArrangement.title}
                  </h3>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="hidden md:flex items-center gap-1.5 mr-2">
                    {arrangements.map((item, idx) => {
                      const isCurrent = idx === activeStepIdx;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => scrollToArrangementIndex(idx)}
                          aria-label={`Jump to ${item.title}`}
                          className={`px-2 py-1 rounded-md text-[11px] font-mono tabular-nums transition-colors cursor-pointer ${
                            isCurrent
                              ? 'bg-[#1A1916] text-[#FAF8F4]'
                              : 'text-[#635E54] hover:text-[#1A1916] hover:bg-[#EFECE4]'
                          }`}
                        >
                          {String(idx + 1).padStart(2, '0')}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelected(activeArrangement)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1A1916] hover:bg-[#C43C32] text-[#FAF8F4] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    {lang === 'id'
                      ? `Detail Resep (${activeArrangement.stemRecipe.length})`
                      : `Inspect Recipe (${activeArrangement.stemRecipe.length})`}
                  </button>
                </div>
              </div>

              <div className="mt-3 h-[2px] w-full bg-[#1A1916]/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#C43C32] transition-[width] duration-75"
                  style={{ width: `${Math.max(4, scrollPct)}%` }}
                />
              </div>
            </div>
          </ScrollRevealSection>
        )}
      </div>

      {/* Lightbox & Recipe Detail Modal */}
      <AnimatePresence>
        {selected && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={() => setSelected(null)}
            className="fixed inset-0 z-50 bg-[#1A1916]/68 flex items-center justify-center p-4 md:p-8"
          >
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ duration: 0.26, ease: ATELIER_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-3xl bg-[#FAF8F4] border border-[#1A1916]/12 rounded-2xl overflow-hidden shadow-xl grid md:grid-cols-2"
            >
              <div className="relative aspect-[4/3] md:aspect-auto md:h-full bg-[#E7E2D8]">
                <img
                  src={selected.imageUrl}
                  alt={selected.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="p-6 md:p-8 flex flex-col justify-between gap-6">
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs text-[#635E54]">
                        {selected.zone} · {selected.tableCapacity}
                      </p>
                      <h3 className="font-serif text-2xl md:text-3xl font-semibold text-[#1A1916] mt-1">
                        {selected.title}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelected(null)}
                      aria-label="Close arrangement specification"
                      className="p-2 rounded-lg text-[#635E54] hover:text-[#1A1916] hover:bg-[#EFECE4] transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="mt-6 space-y-4 text-sm">
                    <div className="border-t border-[#1A1916]/10 pt-3">
                      <p className="text-xs font-medium text-[#635E54]">Linen &amp; Drape</p>
                      <p className="text-[#1A1916] mt-0.5">{selected.linenSpec}</p>
                    </div>
                    <div className="border-t border-[#1A1916]/10 pt-3">
                      <p className="text-xs font-medium text-[#635E54]">Vessels &amp; Hardware</p>
                      <p className="text-[#1A1916] mt-0.5">{selected.vesselSpec}</p>
                    </div>
                    <div className="border-t border-[#1A1916]/10 pt-3">
                      <p className="text-xs font-medium text-[#635E54] mb-1.5">Floral Stem Recipe</p>
                      <ul className="space-y-1 text-[#1A1916]">
                        {selected.stemRecipe.map((stem) => (
                          <li key={stem} className="flex items-center justify-between text-xs">
                            <span>{stem}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="border-t border-[#1A1916]/10 pt-3 flex items-center justify-between text-xs">
                      <span className="text-[#635E54]">Beeswax Taper Count</span>
                      <span className="font-mono tabular-nums font-medium text-[#1A1916]">
                        {selected.candleCount} tapers
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="px-4 py-2 text-xs font-medium text-[#524E46] hover:text-[#1A1916] cursor-pointer"
                  >
                    {lang === 'id' ? 'Tutup' : 'Close'}
                  </button>
                  {isAdmin && onManageCarousel ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSelected(null);
                        onManageCarousel();
                      }}
                      className="px-4 py-2 text-xs font-medium text-[#FAF8F4] bg-[#1A1916] hover:bg-[#C43C32] rounded-xl transition-colors cursor-pointer"
                    >
                      {manageLabel}
                    </button>
                  ) : onOpenBrief ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSelected(null);
                        onOpenBrief();
                      }}
                      className="px-4 py-2 text-xs font-medium text-[#FAF8F4] bg-[#1A1916] hover:bg-[#C43C32] rounded-xl transition-colors cursor-pointer"
                    >
                      {lang === 'id' ? 'Buka Decor Brief' : 'Open Decor Brief'}
                    </button>
                  ) : onFilterByZone ? (
                    <button
                      type="button"
                      onClick={() => {
                        onFilterByZone(selected.zone);
                        setSelected(null);
                      }}
                      className="px-4 py-2 text-xs font-medium text-[#FAF8F4] bg-[#1A1916] hover:bg-[#C43C32] rounded-xl transition-colors cursor-pointer"
                    >
                      {lang === 'id' ? 'Filter Zona' : 'Filter Zone'}
                    </button>
                  ) : null}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

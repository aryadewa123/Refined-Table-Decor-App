import { FormEvent, KeyboardEvent, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AlertCircle,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAtelierSession } from '../context/AtelierSessionContext';
import { useLanguage } from '../context/LanguageContext';
import {
  createBacklitSilkPetalMaterial,
  createGoldenBloomAuraTexture,
  createGrassTuftBladeGeometry,
  createHeroBudGroup,
  createHeroCuppedPetalGeometry,
  createHeroPistilGeometries,
  createHeroPoppyTextures,
  createMeadowStalkGeometry,
  createPollenParticleTexture,
  createSunGlowTexture,
  HeroPistilGeometries,
  HeroPoppyTextureSet,
  PetalShaderUniforms,
} from '../utils/poppyFieldBuilder';

type JourneyPhase = 'drifting' | 'descending' | 'bloomed';

function seedRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

interface InteractiveHeroPetal {
  id: number;
  group: THREE.Group;
  mesh: THREE.Mesh;
  hitProxy: THREE.Mesh;
  material: THREE.MeshPhysicalMaterial;
  uniforms: PetalShaderUniforms;
  slotAnchor: THREE.Group;
  delayFrac: number;
  endFrac: number;
  settled: boolean;
  startWorldPos: THREE.Vector3;
  startWorldQuat: THREE.Quaternion;
  swirlOffset: THREE.Vector3;
  driftCenter: THREE.Vector3;
  driftRadius: THREE.Vector3;
  driftFreq: THREE.Vector3;
  driftPhase: number;
  spinSpeed: THREE.Vector3;
  hoverScale: number;
  bloomBounce: number;
  targetScaleScalar: number;
}

interface LoginBotanicalStageProps {
  reducedMotion: boolean;
  onSoftwareGlDetected: (isSoft: boolean) => void;
  onPhaseChange: (phase: JourneyPhase, progressPct: number) => void;
  commandRef: React.MutableRefObject<{
    findHome: () => void;
    releaseToWind: () => void;
  } | null>;
}

const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();
const _tmpQuatA = new THREE.Quaternion();
const _tmpQuatB = new THREE.Quaternion();

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function LoginBotanicalFieldStage({
  reducedMotion,
  onSoftwareGlDetected,
  onPhaseChange,
  commandRef,
}: LoginBotanicalStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglFallback, setWebglFallback] = useState(false);

  const phaseCallbackRef = useRef(onPhaseChange);
  phaseCallbackRef.current = onPhaseChange;

  useEffect(() => {
    const host = containerRef.current;
    if (!host) return;

    let isSoftwareGl = false;
    try {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) {
        isSoftwareGl = true;
      } else {
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param) || '');
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      }
    } catch {
      isSoftwareGl = true;
    }
    onSoftwareGlDetected(isSoftwareGl);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglFallback(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = false;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'manipulation';
    host.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFallback(true);
    };
    const onContextRestored = () => {
      setWebglFallback(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // High-key sunlit cream-ivory atmospheric mist matching reference poppy meadows
    const scene = new THREE.Scene();
    const creamMist = new THREE.Color(0xfbf9f2);
    scene.background = creamMist;
    scene.fog = new THREE.Fog(0xfbf9f2, 1.9, 5.2);

    const width = Math.max(host.clientWidth, 320);
    const height = Math.max(host.clientHeight, 320);
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.08, 60);

    const skyCamPos = new THREE.Vector3();
    const skyCamTarget = new THREE.Vector3();
    const macroCamPos = new THREE.Vector3();
    const macroCamTarget = new THREE.Vector3();

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    // Bright pure cream-white sunlit sky dome gently warming toward pale golden-sage meadow mist
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 16;
    skyCanvas.height = 256;
    const skyCtx = skyCanvas.getContext('2d')!;
    const skyGrad = skyCtx.createLinearGradient(0, 0, 0, 256);
    skyGrad.addColorStop(0.0, '#FFFFFF');
    skyGrad.addColorStop(0.45, '#FDFBF5');
    skyGrad.addColorStop(0.68, '#FAF5E7');
    skyGrad.addColorStop(0.84, '#ECEEC9');
    skyGrad.addColorStop(1.0, '#D4DC9B');
    skyCtx.fillStyle = skyGrad;
    skyCtx.fillRect(0, 0, 16, 256);
    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    const skyGeo = new THREE.SphereGeometry(38, 24, 16);
    const skyMat = new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    scene.add(new THREE.Mesh(skyGeo, skyMat));

    // Luminous sunlit backlit lighting (drives coral-scarlet silk subsurface translucency!)
    const hemiLight = new THREE.HemisphereLight(0xfffef8, 0xd8df9c, 1.18);
    scene.add(hemiLight);

    const sunDir = new THREE.Vector3(0.14, 0.48, -0.86).normalize();
    const sunLight = new THREE.DirectionalLight(0xffe7aa, 2.05);
    sunLight.position.copy(sunDir).multiplyScalar(6);
    scene.add(sunLight);

    const frontFillLight = new THREE.DirectionalLight(0xfffaf4, 0.66);
    frontFillLight.position.set(-1.1, 1.5, 3.4);
    scene.add(frontFillLight);

    const createdGeometries: THREE.BufferGeometry[] = [skyGeo];
    const createdMaterials: THREE.Material[] = [skyMat];
    const createdTextures: THREE.Texture[] = [skyTex];

    // Soft Warm Sun Halo behind the poppy meadow
    const sunTex = createSunGlowTexture();
    createdTextures.push(sunTex);
    const sunSpriteMat = new THREE.SpriteMaterial({
      map: sunTex,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    createdMaterials.push(sunSpriteMat);
    const sunSprite = new THREE.Sprite(sunSpriteMat);
    sunSprite.position.set(-0.2, 2.05, -5.8);
    sunSprite.scale.set(6.8, 6.8, 1);
    scene.add(sunSprite);

    // Golden-straw wild-oat stalks & luminous sage meadow grasses (matching Ref 1 & Ref 4!)
    const stalkGeo = createMeadowStalkGeometry();
    const tuftGeo = createGrassTuftBladeGeometry();
    createdGeometries.push(stalkGeo, tuftGeo);

    const grassWindUniform = { value: 0 };
    const grassMat = new THREE.MeshStandardMaterial({
      color: 0xd9df8e,
      emissive: 0x4c521c,
      emissiveIntensity: 0.24,
      roughness: 0.72,
      side: THREE.DoubleSide,
    });
    grassMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = grassWindUniform;
      shader.vertexShader =
        `uniform float uTime;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           #ifdef USE_INSTANCING
             vec3 instPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
             float hNorm = clamp(position.y * 1.05, 0.0, 1.0);
             float sway = sin(instPos.x * 1.25 + instPos.z * 0.85 - uTime * 1.7) * 0.13
                        + cos(instPos.x * 2.2 - uTime * 2.2) * 0.045;
             transformed.x += sway * hNorm * hNorm;
             transformed.z += sway * 0.45 * hNorm * hNorm;
           #endif`
        );
    };
    createdMaterials.push(grassMat);

    // Tall backlit wheat & wild-oat plumes sweeping up behind the flowers & visible softly at base of sky view
    const stalkCount = isSoftwareGl ? 200 : 340;
    const stalkInst = new THREE.InstancedMesh(stalkGeo, grassMat, stalkCount);
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();

    for (let i = 0; i < stalkCount; i++) {
      const r1 = seedRand(i + 17);
      const r2 = seedRand(i + 117);
      const r3 = seedRand(i + 217);
      const gx = (r1 - 0.52) * 6.2;
      const gz = -3.4 + r2 * 4.2;
      const gy = -0.56 + (r3 - 0.5) * 0.14;
      const sc = 0.82 + r3 * 0.72;

      dummy.position.set(gx, gy, gz);
      dummy.rotation.set((r2 - 0.5) * 0.14, r1 * Math.PI * 2, (r3 - 0.5) * 0.24);
      dummy.scale.set(sc, sc * (0.95 + r1 * 0.65), sc);
      dummy.updateMatrix();
      stalkInst.setMatrixAt(i, dummy.matrix);

      // Sunlit golden wheat-straw & pale meadow olive tones
      tint.setHSL(0.14 + r1 * 0.075, 0.42 + r2 * 0.22, 0.58 + r3 * 0.18);
      stalkInst.setColorAt(i, tint);
    }
    stalkInst.instanceMatrix.needsUpdate = true;
    if (stalkInst.instanceColor) stalkInst.instanceColor.needsUpdate = true;
    stalkInst.frustumCulled = false;
    scene.add(stalkInst);

    // Extra tall feathery golden grass silhouettes reaching up to frame Act 1 sky bottom like Ref 1
    const skyGrassCount = isSoftwareGl ? 60 : 110;
    const skyGrassInst = new THREE.InstancedMesh(stalkGeo, grassMat, skyGrassCount);
    for (let i = 0; i < skyGrassCount; i++) {
      const r1 = seedRand(i + 711);
      const r2 = seedRand(i + 811);
      const r3 = seedRand(i + 911);
      const gx = (r1 - 0.52) * 5.6;
      const gz = -2.2 + r2 * 2.8;
      const gy = 0.12 + (r3 - 0.5) * 0.25;
      const sc = 0.85 + r3 * 0.65;
      dummy.position.set(gx, gy, gz);
      dummy.rotation.set((r2 - 0.5) * 0.16, r1 * Math.PI * 2, (r3 - 0.5) * 0.26);
      dummy.scale.set(sc * 0.9, sc * (1.05 + r1 * 0.45), sc * 0.9);
      dummy.updateMatrix();
      skyGrassInst.setMatrixAt(i, dummy.matrix);
      tint.setHSL(0.14 + r1 * 0.07, 0.4 + r2 * 0.2, 0.6 + r3 * 0.18);
      skyGrassInst.setColorAt(i, tint);
    }
    skyGrassInst.instanceMatrix.needsUpdate = true;
    if (skyGrassInst.instanceColor) skyGrassInst.instanceColor.needsUpdate = true;
    skyGrassInst.frustumCulled = false;
    scene.add(skyGrassInst);

    const tuftCount = isSoftwareGl ? 150 : 260;
    const tuftInst = new THREE.InstancedMesh(tuftGeo, grassMat, tuftCount);
    for (let i = 0; i < tuftCount; i++) {
      const r1 = seedRand(i + 411);
      const r2 = seedRand(i + 511);
      const r3 = seedRand(i + 611);
      const tx = (r1 - 0.52) * 5.6;
      const tz = -3.0 + r2 * 3.8;
      const ty = -0.58 + (r3 - 0.5) * 0.1;
      const ts = 0.88 + r3 * 0.72;

      dummy.position.set(tx, ty, tz);
      dummy.rotation.set((r2 - 0.5) * 0.14, r1 * Math.PI * 2, (r3 - 0.5) * 0.26);
      dummy.scale.set(ts, ts * (0.9 + r2 * 0.48), ts);
      dummy.updateMatrix();
      tuftInst.setMatrixAt(i, dummy.matrix);

      tint.setHSL(0.16 + r1 * 0.075, 0.4 + r2 * 0.18, 0.54 + r3 * 0.2);
      tuftInst.setColorAt(i, tint);
    }
    tuftInst.instanceMatrix.needsUpdate = true;
    if (tuftInst.instanceColor) tuftInst.instanceColor.needsUpdate = true;
    tuftInst.frustumCulled = false;
    scene.add(tuftInst);

    // Floating Sunlit Golden Pollen Motes
    const pollenTex = createPollenParticleTexture();
    createdTextures.push(pollenTex);

    const pollenCount = isSoftwareGl ? 60 : 110;
    const pollenPos = new Float32Array(pollenCount * 3);
    const pollenMeta = new Float32Array(pollenCount * 4);
    for (let i = 0; i < pollenCount; i++) {
      pollenPos[i * 3] = (seedRand(i * 3 + 1) - 0.5) * 4.6;
      pollenPos[i * 3 + 1] = -0.2 + seedRand(i * 3 + 2) * 3.2;
      pollenPos[i * 3 + 2] = -2.2 + seedRand(i * 3 + 3) * 3.0;
      pollenMeta[i * 4] = 0.08 + seedRand(i * 4 + 9) * 0.18;
      pollenMeta[i * 4 + 1] = 0.02 + (seedRand(i * 4 + 10) - 0.45) * 0.06;
      pollenMeta[i * 4 + 2] = seedRand(i * 4 + 11) * Math.PI * 2;
      pollenMeta[i * 4 + 3] = 0.04 + seedRand(i * 4 + 12) * 0.08;
    }
    const pollenGeo = new THREE.BufferGeometry();
    pollenGeo.setAttribute('position', new THREE.BufferAttribute(pollenPos, 3));
    createdGeometries.push(pollenGeo);

    const pollenMat = new THREE.PointsMaterial({
      map: pollenTex,
      size: 0.042,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    createdMaterials.push(pollenMat);
    scene.add(new THREE.Points(pollenGeo, pollenMat));

    const stemPivots: Array<{ pivot: THREE.Group; phase: number }> = [];
    const budPivots: Array<{ pivot: THREE.Group; phase: number }> = [];
    const windPetalWisps: Array<{
      mesh: THREE.Mesh;
      baseX: number;
      baseY: number;
      baseZ: number;
      phase: number;
      speed: number;
      rotSpeed: THREE.Vector3;
    }> = [];

    let textures: HeroPoppyTextureSet | null = null;
    let pistilGeos: HeroPistilGeometries | null = null;
    let budDisposers: Array<() => void> = [];
    let heroPetals: InteractiveHeroPetal[] = [];
    let auraSprites: Array<{ sprite: THREE.Sprite; mat: THREE.SpriteMaterial }> = [];
    let ambientBokehSprites: Array<{
      sprite: THREE.Sprite;
      baseX: number;
      baseY: number;
      phase: number;
      speed: number;
    }> = [];

    let journeyPhase: JourneyPhase = 'drifting';
    let descentProgress = 0;
    let hoveredPetalId: number | null = null;
    let auraPulse = 0;
    let disposed = false;

    const assignSkyDriftPositions = (petals: InteractiveHeroPetal[]) => {
      const isMobile = (host.clientWidth || window.innerWidth) < 1024;
      petals.forEach((p, i) => {
        const angle = (i / petals.length) * Math.PI * 2 + 0.25;
        if (isMobile) {
          p.driftCenter.set(
            -0.18 + Math.cos(angle) * 0.64,
            1.88 + Math.sin(angle * 1.45) * 0.26,
            0.3 + (i % 4) * 0.16
          );
          p.driftRadius.set(0.32 + (i % 2) * 0.12, 0.16, 0.18);
        } else {
          p.driftCenter.set(
            -0.18 + Math.cos(angle) * 0.92,
            1.92 + Math.sin(angle * 1.35) * 0.32,
            0.3 + (i % 4) * 0.18
          );
          p.driftRadius.set(0.46 + (i % 2) * 0.16, 0.19, 0.22);
        }
      });
    };

    const updateCameraForViewport = (w: number, h: number) => {
      const aspect = Math.max(0.45, w / Math.max(h, 1));
      camera.aspect = aspect;

      if (w < 1024) {
        camera.fov = aspect < 0.7 ? 46 : 42;
        // Sky POV: bright upper breeze with grass tips barely kissing bottom edge & petals flying above!
        skyCamPos.set(-0.22, 1.88, 2.42);
        skyCamTarget.set(-0.22, 1.9, 0.2);
        // Meadow Bloom POV: centers hero poppies clearly in upper showcase above bottom glass card
        macroCamPos.set(-0.34, 0.54, 2.28);
        macroCamTarget.set(-0.34, 0.12, 0.22);
      } else {
        camera.fov = 38;
        // Sky POV: luminous sunlit sky with golden wheat tips at bottom & petals dancing across upper wind
        skyCamPos.set(0.06, 1.92, 2.38);
        skyCamTarget.set(-0.08, 1.92, 0.2);
        // Meadow Bloom POV matching Ref 4: airy sunlit poppy field across left-center showcase
        macroCamPos.set(0.12, 0.56, 2.08);
        macroCamTarget.set(-0.08, 0.34, 0.22);
      }
      assignSkyDriftPositions(heroPetals);
      camera.updateProjectionMatrix();
    };
    updateCameraForViewport(width, height);

    createHeroPoppyTextures(maxAniso).then((texSet) => {
      if (disposed) {
        texSet.dispose();
        return;
      }
      textures = texSet;
      pistilGeos = createHeroPistilGeometries();

      // Out-of-focus warm coral foreground & background meadow bokeh matching Ref 4
      const bokehSpecs = [
        // Foreground coral blur bottom-left & bottom-center
        { x: -1.25, y: 0.04, z: 0.85, size: 0.82, op: 0.44, col: 0xf45d46 },
        { x: -0.96, y: -0.16, z: 0.96, size: 0.68, op: 0.38, col: 0xec4834 },
        { x: -0.22, y: -0.14, z: 0.92, size: 0.62, op: 0.34, col: 0xf66b52 },
        // Mid/distant sunlit coral poppy bokeh across field
        { x: -1.45, y: 0.5, z: -2.4, size: 0.44, op: 0.42, col: 0xff9b84 },
        { x: -0.78, y: 0.4, z: -2.6, size: 0.38, op: 0.38, col: 0xffb8a4 },
        { x: 0.14, y: 0.22, z: -2.1, size: 0.52, op: 0.44, col: 0xf57e68 },
        { x: 0.52, y: 0.35, z: -2.5, size: 0.46, op: 0.36, col: 0xffaa94 },
        { x: 0.95, y: 0.42, z: -2.3, size: 0.48, op: 0.36, col: 0xffb29b },
      ];
      bokehSpecs.forEach((bs, idx) => {
        const bMat = new THREE.SpriteMaterial({
          map: texSet.bokehCoreGlow,
          color: bs.col,
          transparent: true,
          opacity: bs.op,
          depthWrite: false,
        });
        createdMaterials.push(bMat);
        const sp = new THREE.Sprite(bMat);
        sp.position.set(bs.x, bs.y, bs.z);
        sp.scale.set(bs.size, bs.size, 1);
        scene.add(sp);
        ambientBokehSprites.push({
          sprite: sp,
          baseX: bs.x,
          baseY: bs.y,
          phase: idx * 1.1,
          speed: 0.75 + (idx % 3) * 0.2,
        });
      });

      const stemMat = new THREE.MeshStandardMaterial({
        color: 0x8ea65c,
        emissive: 0x2d3816,
        emissiveIntensity: 0.18,
        map: texSet.stemAlbedo,
        bumpMap: texSet.stemBump,
        bumpScale: 0.0025,
        roughness: 0.72,
      });
      const budCalyxMat = new THREE.MeshStandardMaterial({
        color: 0x9ab366,
        emissive: 0x2f3a18,
        emissiveIntensity: 0.16,
        roughness: 0.68,
      });
      const budSeamMat = new THREE.MeshStandardMaterial({
        color: 0xe64d35,
        roughness: 0.56,
      });
      createdMaterials.push(stemMat, budCalyxMat, budSeamMat);

      // Nodding golden-sage poppy buds scattered gracefully across left, center, and background (Ref 1 & Ref 4!)
      [
        { x: -1.04, z: 0.18, h: 0.96, lean: -0.08, sc: 0.96, yaw: 0.6 },
        { x: -0.88, z: -0.15, h: 0.86, lean: 0.05, sc: 0.86, yaw: -0.8 },
        { x: -1.16, z: -0.32, h: 0.72, lean: -0.05, sc: 0.82, yaw: 1.2 },
        { x: -0.18, z: -0.62, h: 0.88, lean: 0.04, sc: 0.78, yaw: -0.4 },
        { x: 0.36, z: -0.48, h: 0.92, lean: -0.05, sc: 0.82, yaw: 0.9 },
        { x: 0.85, z: -0.35, h: 0.84, lean: 0.06, sc: 0.8, yaw: -1.1 },
      ].forEach((b, idx) => {
        const bp = new THREE.Group();
        bp.position.set(b.x, -0.56, b.z);
        scene.add(bp);
        const tip = new THREE.Vector3(b.lean, b.h, 0.02);
        const curve = new THREE.CubicBezierCurve3(
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(b.lean * 0.2, b.h * 0.4, 0.02),
          new THREE.Vector3(b.lean * 0.75, b.h * 0.78, -0.01),
          tip
        );
        const bStemGeo = new THREE.TubeGeometry(curve, 12, 0.0028, 5, false);
        createdGeometries.push(bStemGeo);
        bp.add(new THREE.Mesh(bStemGeo, stemMat));

        const budObj = createHeroBudGroup(budCalyxMat, budSeamMat);
        budObj.group.position.copy(tip);
        budObj.group.rotation.y = b.yaw;
        budObj.group.scale.setScalar(b.sc);
        bp.add(budObj.group);
        budDisposers.push(budObj.dispose);
        budPivots.push({ pivot: bp, phase: idx * 1.4 });
      });

      const petalGeos = [
        createHeroCuppedPetalGeometry(1.16, 1.04, 0.088, 0),
        createHeroCuppedPetalGeometry(1.1, 1.02, 0.082, 1),
        createHeroCuppedPetalGeometry(1.02, 0.98, 0.076, 2),
      ];
      createdGeometries.push(...petalGeos);

      const hitGeo = new THREE.SphereGeometry(0.24, 8, 6);
      const hitMat = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
        colorWrite: false,
      });
      createdGeometries.push(hitGeo);
      createdMaterials.push(hitMat);

      const auraTex = createGoldenBloomAuraTexture();
      createdTextures.push(auraTex);

      // Sunlit meadow poppy cluster matching Ref 4 (tall left hero + lower companion + midground coral bloom)
      const flowerSpecs = [
        // 1. Primary tall hero poppy (left focal)
        {
          x: -0.62,
          z: 0.22,
          stemH: 1.02,
          leanX: 0.05,
          scale: 1.06,
          pitchX: 0.44,
          yawY: 0.18,
          rollZ: -0.04,
          petals: [
            { theta: 0.2, outTilt: 0.62, sx: 1.12, sy: 1.04, geoIdx: 0, radius: 0.018, yOff: -0.003, delay: 0.14, end: 0.58 },
            { theta: 2.28, outTilt: 0.66, sx: 1.14, sy: 1.04, geoIdx: 1, radius: 0.018, yOff: -0.003, delay: 0.22, end: 0.65 },
            { theta: 4.38, outTilt: 0.6, sx: 1.1, sy: 1.03, geoIdx: 0, radius: 0.018, yOff: -0.003, delay: 0.29, end: 0.71 },
            { theta: 1.24, outTilt: 0.44, sx: 1.0, sy: 1.02, geoIdx: 2, radius: 0.014, yOff: 0.002, delay: 0.41, end: 0.82 },
            { theta: 3.35, outTilt: 0.46, sx: 1.02, sy: 1.02, geoIdx: 1, radius: 0.014, yOff: 0.002, delay: 0.49, end: 0.9 },
          ],
        },
        // 2. Companion lower poppy (open center cup tilted toward camera)
        {
          x: -0.34,
          z: 0.12,
          stemH: 0.78,
          leanX: 0.04,
          scale: 0.95,
          pitchX: 0.54,
          yawY: -0.16,
          rollZ: 0.06,
          petals: [
            { theta: 0.45, outTilt: 0.64, sx: 1.12, sy: 1.03, geoIdx: 1, radius: 0.018, yOff: -0.003, delay: 0.18, end: 0.62 },
            { theta: 2.55, outTilt: 0.62, sx: 1.1, sy: 1.04, geoIdx: 0, radius: 0.018, yOff: -0.003, delay: 0.33, end: 0.75 },
            { theta: 4.65, outTilt: 0.66, sx: 1.14, sy: 1.04, geoIdx: 2, radius: 0.018, yOff: -0.003, delay: 0.46, end: 0.87 },
            { theta: 1.5, outTilt: 0.46, sx: 0.98, sy: 1.01, geoIdx: 1, radius: 0.014, yOff: 0.002, delay: 0.56, end: 0.96 },
          ],
        },
        // 3. Center-meadow foreground-mid poppy (anchors Ref 4 panoramic meadow rhythm!)
        {
          x: 0.18,
          z: -0.18,
          stemH: 0.66,
          leanX: -0.03,
          scale: 0.94,
          pitchX: 0.48,
          yawY: 0.06,
          rollZ: -0.02,
          petals: [
            { theta: 0.1, outTilt: 0.64, sx: 1.12, sy: 1.04, geoIdx: 0, radius: 0.018, yOff: -0.003, delay: 0.25, end: 0.68 },
            { theta: 2.18, outTilt: 0.6, sx: 1.1, sy: 1.03, geoIdx: 1, radius: 0.018, yOff: -0.003, delay: 0.38, end: 0.8 },
            { theta: 4.28, outTilt: 0.62, sx: 1.12, sy: 1.04, geoIdx: 2, radius: 0.018, yOff: -0.003, delay: 0.52, end: 0.93 },
            { theta: 1.15, outTilt: 0.46, sx: 1.0, sy: 1.02, geoIdx: 0, radius: 0.014, yOff: 0.002, delay: 0.6, end: 1.0 },
          ],
        },
      ];

      // Luminous coral-scarlet silk tints matching Ref 1 & Ref 4
      const petalTints = [0xffffff, 0xffece6, 0xffdfd4, 0xfff2ec];
      let petalIdCounter = 0;

      flowerSpecs.forEach((fs, fIdx) => {
        const pivot = new THREE.Group();
        pivot.position.set(fs.x, -0.56, fs.z);
        scene.add(pivot);
        stemPivots.push({ pivot, phase: fIdx * 1.9 });

        const tip = new THREE.Vector3(fs.leanX, fs.stemH, 0.02);
        const stemCurve = new THREE.CubicBezierCurve3(
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(fs.leanX * 0.2, fs.stemH * 0.36, 0.02),
          new THREE.Vector3(fs.leanX * 0.75, fs.stemH * 0.76, -0.015),
          tip
        );
        const stemGeo = new THREE.TubeGeometry(stemCurve, 16, 0.0036 * fs.scale, 6, false);
        createdGeometries.push(stemGeo);
        pivot.add(new THREE.Mesh(stemGeo, stemMat));

        const head = new THREE.Group();
        head.position.copy(tip);
        head.scale.setScalar(fs.scale);
        head.rotation.order = 'YXZ';
        head.rotation.set(fs.pitchX, fs.yawY, fs.rollZ);
        pivot.add(head);

        const calyxMesh = new THREE.Mesh(pistilGeos!.calyxGeo, stemMat);
        calyxMesh.position.set(0, -0.005, 0);
        head.add(calyxMesh);

        const podMat = new THREE.MeshStandardMaterial({
          color: 0xa4bc76,
          roughness: 0.68,
        });
        const crownMat = new THREE.MeshStandardMaterial({
          color: 0x3b2a34,
          roughness: 0.85,
        });
        const filamentMat = new THREE.MeshStandardMaterial({
          color: 0x453046,
          roughness: 0.72,
        });
        const antherMat = new THREE.MeshStandardMaterial({
          color: 0x623b3b,
          emissive: 0x381612,
          emissiveIntensity: 0.45,
          roughness: 0.64,
        });
        createdMaterials.push(podMat, crownMat, filamentMat, antherMat);

        const pistilGroup = new THREE.Group();
        pistilGroup.position.set(0, 0.004, 0);
        pistilGroup.scale.setScalar(1.06);
        pistilGroup.add(new THREE.Mesh(pistilGeos!.podGeo, podMat));
        pistilGroup.add(new THREE.Mesh(pistilGeos!.crownRaysGeo, crownMat));
        pistilGroup.add(new THREE.Mesh(pistilGeos!.filamentsGeo, filamentMat));
        pistilGroup.add(new THREE.Mesh(pistilGeos!.anthersGeo, antherMat));
        head.add(pistilGroup);

        const aMat = new THREE.SpriteMaterial({
          map: auraTex,
          transparent: true,
          opacity: 0.14,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        createdMaterials.push(aMat);
        const aSprite = new THREE.Sprite(aMat);
        aSprite.position.set(0, 0.045, 0);
        aSprite.scale.set(0.36, 0.36, 1);
        head.add(aSprite);
        auraSprites.push({ sprite: aSprite, mat: aMat });

        fs.petals.forEach((slot) => {
          const idx = petalIdCounter++;
          const slotAnchor = new THREE.Group();
          slotAnchor.position.set(
            Math.sin(slot.theta) * slot.radius,
            slot.yOff,
            Math.cos(slot.theta) * slot.radius
          );
          slotAnchor.rotation.order = 'YXZ';
          slotAnchor.rotation.y = slot.theta;
          slotAnchor.rotation.x = slot.outTilt;
          slotAnchor.scale.set(slot.sx, slot.sy, 1);
          head.add(slotAnchor);

          const { material, uniforms } = createBacklitSilkPetalMaterial(
            texSet,
            petalTints[idx % petalTints.length],
            idx * 1.15,
            0.95,
            sunDir,
            false,
            true
          );
          material.opacity = 0.95;
          uniforms.uGrow.value = 1;
          uniforms.uCurl.value = 0.16;
          uniforms.uFullBloom.value = 0.22;
          createdMaterials.push(material);

          const petalGroup = new THREE.Group();
          const petalMesh = new THREE.Mesh(petalGeos[slot.geoIdx], material);
          petalGroup.add(petalMesh);

          const hitProxy = new THREE.Mesh(hitGeo, hitMat);
          hitProxy.position.set(0, 0.12, 0.04);
          hitProxy.userData.petalId = idx;
          petalGroup.add(hitProxy);

          scene.add(petalGroup);

          heroPetals.push({
            id: idx,
            group: petalGroup,
            mesh: petalMesh,
            hitProxy,
            material,
            uniforms,
            slotAnchor,
            delayFrac: slot.delay,
            endFrac: slot.end,
            settled: false,
            startWorldPos: new THREE.Vector3(),
            startWorldQuat: new THREE.Quaternion(),
            swirlOffset: new THREE.Vector3(
              (idx % 2 === 0 ? 1 : -1) * (0.26 + seedRand(idx + 30) * 0.24),
              0.24 + seedRand(idx + 40) * 0.22,
              0.22 + seedRand(idx + 50) * 0.18
            ),
            driftCenter: new THREE.Vector3(),
            driftRadius: new THREE.Vector3(),
            driftFreq: new THREE.Vector3(
              0.58 + seedRand(idx + 60) * 0.34,
              0.78 + seedRand(idx + 70) * 0.38,
              0.52 + seedRand(idx + 80) * 0.28
            ),
            driftPhase: (idx / 13) * Math.PI * 2 + 0.35,
            spinSpeed: new THREE.Vector3(
              0.55 + seedRand(idx + 110) * 0.65,
              0.72 + seedRand(idx + 120) * 0.75,
              0.48 + seedRand(idx + 130) * 0.55
            ),
            hoverScale: 1,
            bloomBounce: 0,
            targetScaleScalar: 1.2,
          });
        });
      });

      // Soft translucent flying petal wisps across sky in Act 1 (matching Ref 1!)
      const wispCount = isSoftwareGl ? 10 : 18;
      for (let i = 0; i < wispCount; i++) {
        const { material } = createBacklitSilkPetalMaterial(
          texSet,
          petalTints[i % petalTints.length],
          i * 0.9,
          0.58,
          sunDir,
          true,
          false
        );
        createdMaterials.push(material);
        const wMesh = new THREE.Mesh(petalGeos[i % petalGeos.length], material);
        const bx = -2.0 + seedRand(i * 9 + 1) * 3.8;
        const by = 1.48 + seedRand(i * 9 + 2) * 1.25;
        const bz = -1.8 + seedRand(i * 9 + 3) * 2.0;
        wMesh.position.set(bx, by, bz);
        wMesh.scale.setScalar(0.32 + seedRand(i * 9 + 4) * 0.54);
        wMesh.rotation.set(seedRand(i + 5) * 3, seedRand(i + 6) * 3, seedRand(i + 7) * 3);
        scene.add(wMesh);
        windPetalWisps.push({
          mesh: wMesh,
          baseX: bx,
          baseY: by,
          baseZ: bz,
          phase: seedRand(i + 8) * Math.PI * 2,
          speed: 0.18 + seedRand(i + 9) * 0.24,
          rotSpeed: new THREE.Vector3(
            (seedRand(i + 10) - 0.5) * 1.2,
            (seedRand(i + 11) - 0.5) * 1.4,
            (seedRand(i + 12) - 0.5) * 1.0
          ),
        });
      }

      assignSkyDriftPositions(heroPetals);
      heroPetals.forEach((p) => {
        p.group.scale.setScalar(p.targetScaleScalar);
        p.group.position.set(
          p.driftCenter.x + Math.sin(p.driftPhase) * p.driftRadius.x,
          p.driftCenter.y + Math.cos(p.driftPhase * 1.2) * p.driftRadius.y,
          p.driftCenter.z + Math.sin(p.driftPhase * 0.8) * p.driftRadius.z
        );
      });
      phaseCallbackRef.current('drifting', 0);
    });

    const beginDescent = () => {
      if (journeyPhase !== 'drifting' || heroPetals.length === 0) return;
      heroPetals.forEach((p) => {
        p.settled = false;
        p.bloomBounce = 0;
        p.group.getWorldPosition(p.startWorldPos);
        p.group.getWorldQuaternion(p.startWorldQuat);
      });
      descentProgress = 0;
      journeyPhase = 'descending';
      hoveredPetalId = null;
      renderer.domElement.style.cursor = 'default';
      phaseCallbackRef.current('descending', 0);
    };

    const releaseToWind = () => {
      heroPetals.forEach((p, idx) => {
        if (p.group.parent !== scene) {
          p.group.getWorldPosition(_tmpVecA);
          p.group.getWorldQuaternion(_tmpQuatA);
          scene.add(p.group);
          p.group.position.copy(_tmpVecA);
          p.group.quaternion.copy(_tmpQuatA);
          p.group.scale.setScalar(p.targetScaleScalar);
        }
        p.settled = false;
        p.bloomBounce = 0;
        p.driftPhase = (idx / Math.max(1, heroPetals.length)) * Math.PI * 2 + Math.random() * 0.5;
      });
      journeyPhase = 'drifting';
      descentProgress = 0;
      phaseCallbackRef.current('drifting', 0);
    };

    commandRef.current = {
      findHome: beginDescent,
      releaseToWind,
    };

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2(99, 99);
    const pointerSmooth = { x: 0, y: 0 };
    const pointerTarget = { x: 0, y: 0 };

    const updateNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1;
    };

    let lastHoverCheck = 0;
    const onPointerMove = (e: PointerEvent) => {
      pointerTarget.x = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      pointerTarget.y = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;

      const now = performance.now();
      if (now - lastHoverCheck < 45 || journeyPhase !== 'drifting' || heroPetals.length === 0) {
        if (journeyPhase !== 'drifting') {
          hoveredPetalId = null;
          renderer.domElement.style.cursor = 'default';
        }
        return;
      }
      lastHoverCheck = now;

      updateNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(
        heroPetals.map((p) => p.hitProxy),
        false
      );
      if (hits.length > 0) {
        hoveredPetalId = Number(hits[0].object.userData.petalId);
        renderer.domElement.style.cursor = 'pointer';
      } else {
        hoveredPetalId = null;
        renderer.domElement.style.cursor = 'default';
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (journeyPhase !== 'drifting' || heroPetals.length === 0) return;
      updateNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(
        heroPetals.map((p) => p.hitProxy),
        false
      );
      if (hits.length > 0) {
        beginDescent();
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    renderer.domElement.addEventListener('pointerdown', onPointerDown);

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(Math.round(entry.contentRect.width), 280);
      const h = Math.max(Math.round(entry.contentRect.height), 280);
      renderer.setSize(w, h, false);
      updateCameraForViewport(w, h);
    });
    ro.observe(host);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let animId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let lastReportedPct = -1;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        animId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          animId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          animId = window.setTimeout(cb, 80);
        }
      };
      animId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (!reducedMotion) {
        elapsed += dt;
        grassWindUniform.value = elapsed;
      }

      pointerSmooth.x += (pointerTarget.x - pointerSmooth.x) * Math.min(1, dt * 3.8);
      pointerSmooth.y += (pointerTarget.y - pointerSmooth.y) * Math.min(1, dt * 3.8);

      if (journeyPhase === 'descending') {
        descentProgress = Math.min(1, descentProgress + dt / 2.35);
        const pct = Math.round(descentProgress * 100);
        if (pct !== lastReportedPct) {
          lastReportedPct = pct;
          phaseCallbackRef.current('descending', pct);
        }
        if (descentProgress >= 1) {
          journeyPhase = 'bloomed';
          auraPulse = 1;
          phaseCallbackRef.current('bloomed', 100);
        }
      }

      const camBlend =
        journeyPhase === 'drifting'
          ? 0
          : journeyPhase === 'bloomed'
            ? 1
            : easeInOutCubic(Math.min(1, descentProgress / 0.84));

      camera.position.lerpVectors(skyCamPos, macroCamPos, camBlend);
      camera.position.x += pointerSmooth.x * (0.12 - camBlend * 0.06);
      camera.position.y -= pointerSmooth.y * (0.08 - camBlend * 0.04);

      _tmpVecA.lerpVectors(skyCamTarget, macroCamTarget, camBlend);
      camera.lookAt(_tmpVecA);

      stemPivots.forEach((sp) => {
        const swayZ = Math.sin(elapsed * 1.15 + sp.phase) * 0.024 + pointerSmooth.x * 0.015;
        const swayX = Math.cos(elapsed * 0.85 + sp.phase) * 0.015;
        sp.pivot.rotation.set(swayX, 0, -swayZ);
        sp.pivot.updateMatrixWorld(true);
      });
      budPivots.forEach((bp) => {
        bp.pivot.rotation.z = -Math.sin(elapsed * 1.25 + bp.phase) * 0.032;
      });

      if (!reducedMotion) {
        const pAttr = pollenGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pollenCount; i++) {
          let px = pAttr.getX(i) + pollenMeta[i * 4] * dt;
          let py =
            pAttr.getY(i) +
            (pollenMeta[i * 4 + 1] + Math.sin(elapsed * 1.4 + pollenMeta[i * 4 + 2]) * 0.04) * dt;
          const pz = pAttr.getZ(i) + Math.cos(elapsed * 0.9 + pollenMeta[i * 4 + 2]) * 0.03 * dt;
          if (px > 2.6) px = -2.6;
          if (py > 3.2) py = -0.2;
          if (py < -0.3) py = 2.9;
          pAttr.setXYZ(i, px, py, pz);
        }
        pAttr.needsUpdate = true;

        ambientBokehSprites.forEach((b) => {
          b.sprite.position.x = b.baseX + Math.sin(elapsed * b.speed + b.phase) * 0.035;
          b.sprite.position.y = b.baseY + Math.cos(elapsed * b.speed * 0.8 + b.phase) * 0.025;
        });

        windPetalWisps.forEach((w) => {
          w.baseX += w.speed * dt;
          if (w.baseX > 2.2) w.baseX = -2.2;
          w.mesh.position.set(
            w.baseX,
            w.baseY + Math.sin(elapsed * 1.2 + w.phase) * 0.14,
            w.baseZ + Math.cos(elapsed * 0.9 + w.phase) * 0.12
          );
          w.mesh.rotation.x += w.rotSpeed.x * dt;
          w.mesh.rotation.y += w.rotSpeed.y * dt;
          w.mesh.rotation.z += w.rotSpeed.z * dt;
        });
      }

      heroPetals.forEach((p) => {
        p.uniforms.uTime.value = elapsed;

        if (journeyPhase === 'drifting') {
          const t = elapsed;
          const windBias = pointerSmooth.x * 0.14;
          const tx =
            p.driftCenter.x +
            windBias +
            Math.sin(t * p.driftFreq.x + p.driftPhase) * p.driftRadius.x +
            Math.cos(t * 0.42 + p.id) * 0.1;
          const ty =
            p.driftCenter.y +
            Math.sin(t * p.driftFreq.y + p.driftPhase * 1.2) * p.driftRadius.y -
            pointerSmooth.y * 0.08;
          const tz =
            p.driftCenter.z +
            Math.cos(t * p.driftFreq.z + p.driftPhase * 0.85) * p.driftRadius.z;

          _tmpVecA.set(tx, ty, tz);
          p.group.position.lerp(_tmpVecA, Math.min(1, dt * 4.2));
          p.group.rotation.x = Math.sin(t * p.spinSpeed.x + p.driftPhase) * 0.85 + 0.42;
          p.group.rotation.y = t * p.spinSpeed.y * 0.58 + p.driftPhase;
          p.group.rotation.z = Math.cos(t * p.spinSpeed.z + p.driftPhase) * 0.65;

          const targetHover = hoveredPetalId === p.id ? 1.16 : 1.0;
          p.hoverScale += (targetHover - p.hoverScale) * Math.min(1, dt * 10);
          p.group.scale.setScalar(p.targetScaleScalar * p.hoverScale);
          p.uniforms.uFlutter.value = hoveredPetalId === p.id ? 1.2 : 0.72;
          p.material.emissiveIntensity = hoveredPetalId === p.id ? 0.14 : 0.0;
        } else {
          const localRaw = (descentProgress - p.delayFrac) / Math.max(0.01, p.endFrac - p.delayFrac);
          const localT = journeyPhase === 'bloomed' ? 1 : Math.max(0, Math.min(1, localRaw));

          if (localT < 1) {
            const e = easeOutCubic(localT);
            p.slotAnchor.getWorldPosition(_tmpVecA);
            p.slotAnchor.getWorldQuaternion(_tmpQuatA);
            p.slotAnchor.getWorldScale(_tmpVecB);

            const arc = Math.sin(localT * Math.PI);
            _tmpVecA.x = THREE.MathUtils.lerp(p.startWorldPos.x, _tmpVecA.x, e) + p.swirlOffset.x * arc;
            _tmpVecA.y = THREE.MathUtils.lerp(p.startWorldPos.y, _tmpVecA.y, e) + p.swirlOffset.y * arc;
            _tmpVecA.z = THREE.MathUtils.lerp(p.startWorldPos.z, _tmpVecA.z, e) + p.swirlOffset.z * arc;
            p.group.position.copy(_tmpVecA);

            _tmpQuatB.copy(p.startWorldQuat).slerp(_tmpQuatA, e);
            p.group.quaternion.copy(_tmpQuatB);

            p.group.scale.set(
              THREE.MathUtils.lerp(p.targetScaleScalar, _tmpVecB.x, e),
              THREE.MathUtils.lerp(p.targetScaleScalar, _tmpVecB.y, e),
              THREE.MathUtils.lerp(p.targetScaleScalar, _tmpVecB.z, e)
            );
            p.uniforms.uFlutter.value = 1.05 * (1 - e) + 0.18;
            p.material.emissiveIntensity = 0.08 * (1 - e);
          } else {
            if (!p.settled) {
              p.settled = true;
              p.bloomBounce = 1;
              p.slotAnchor.add(p.group);
              p.group.position.set(0, 0, 0);
              p.group.rotation.set(0, 0, 0);
              p.group.scale.set(1, 1, 1);
              auraPulse = 0.85;
            }
            p.bloomBounce = Math.max(0, p.bloomBounce - dt * 2.2);
            const unfoldScale = 1 + Math.sin(p.bloomBounce * Math.PI) * 0.07;
            p.group.scale.setScalar(unfoldScale);
            p.uniforms.uFlutter.value = 0.18 + Math.sin(elapsed * 2.0 + p.id) * 0.04;
            p.material.emissiveIntensity = 0.0;
          }
        }
      });

      if (auraSprites.length > 0) {
        auraPulse = Math.max(0, auraPulse - dt * 1.4);
        const targetOp = journeyPhase === 'bloomed' ? 0.22 : 0.1;
        auraSprites.forEach(({ sprite, mat }) => {
          mat.opacity = targetOp + auraPulse * 0.25;
          const sc = (journeyPhase === 'bloomed' ? 0.42 : 0.32) + auraPulse * 0.14;
          sprite.scale.set(sc, sc, 1);
        });
      }

      renderer.render(scene, camera);

      if (!reducedMotion || journeyPhase === 'descending') {
        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          animId = requestAnimationFrame(tick);
        }
      }
    };

    tick();

    return () => {
      disposed = true;
      commandRef.current = null;
      cancelAnimationFrame(animId);
      clearTimeout(animId);
      window.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      ro.disconnect();

      textures?.dispose();
      pistilGeos?.dispose();
      budDisposers.forEach((d) => d());
      envTarget.dispose();
      createdTextures.forEach((t) => t.dispose());
      createdGeometries.forEach((g) => g.dispose());
      createdMaterials.forEach((m) => m.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [reducedMotion, onSoftwareGlDetected, commandRef]);

  if (webglFallback) {
    return (
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-gradient-to-b from-[#FFFFFF] via-[#FAF5E7] to-[#D4DC9B]"
      />
    );
  }

  return (
    <div
      ref={containerRef}
      aria-label="Interactive 3D Poppy Meadow Login"
      className="fixed inset-0 w-full h-full pointer-events-auto"
    />
  );
}

export function BotanicalLoginGate() {
  const { loginWithToken, loginWithGoogleAdmin, verifying, authError, clearError } =
    useAtelierSession();
  const { lang, setLang, t } = useLanguage();
  const prefersReduced = useReducedMotion() ?? false;

  const [operatorName, setOperatorName] = useState('');
  const [token, setToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [isSoftGl, setIsSoftGl] = useState(false);
  const [journeyPhase, setJourneyPhase] = useState<JourneyPhase>('drifting');

  const stageCommandsRef = useRef<{
    findHome: () => void;
    releaseToWind: () => void;
  } | null>(null);

  const handleSoftwareGl = useCallback((soft: boolean) => {
    setIsSoftGl(soft);
  }, []);

  const handlePhaseChange = useCallback((nextPhase: JourneyPhase) => {
    setJourneyPhase(nextPhase);
  }, []);

  const handleKeyCheck = (e: KeyboardEvent<HTMLInputElement>) => {
    if (typeof e.getModifierState === 'function') {
      setCapsLockOn(e.getModifierState('CapsLock'));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    await loginWithToken(token, operatorName || 'Operator');
  };

  return (
    <div className="relative min-h-[100dvh] w-full overflow-x-hidden bg-[#FBF9F2] text-[#1A1916]">
      {/* Live 3D Luminous Sunlit Meadow: Sky Flying Petals -> Descent to Open-Cup Scarlet Poppies */}
      <LoginBotanicalFieldStage
        reducedMotion={prefersReduced}
        onSoftwareGlDetected={handleSoftwareGl}
        onPhaseChange={handlePhaseChange}
        commandRef={stageCommandsRef}
      />

      {/* Desktop Split-Screen (>= 1024px) | Mobile Upper Botanical Showcase + Bottom Glass Card */}
      <div className="relative z-10 min-h-[100dvh] flex flex-col justify-between p-4 sm:p-6 lg:p-0 lg:grid lg:grid-cols-12 lg:items-stretch pointer-events-none">
        {/* Left Panel (Desktop) & Top Showcase (Mobile): Brand + "Find its home" Reveal */}
        <section
          aria-label="Yabes Atelier Botanical Flower Stage"
          className="lg:col-span-7 flex flex-col justify-between min-h-[250px] sm:min-h-[290px] lg:min-h-0 p-1 sm:p-2 lg:p-8 xl:p-11 select-none pointer-events-none"
        >
          {/* Top Brand Header + Mobile ID/EN Toggle */}
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="font-serif text-2xl sm:text-3xl xl:text-4xl font-semibold tracking-tight text-[#1A1916] whitespace-nowrap">
                Yabes Atelier
              </span>
              <p className="text-[11px] sm:text-xs text-[#635E54] mt-0.5">
                {t.login.eyebrow}
              </p>
            </div>

            <div className="flex lg:hidden items-center bg-white/85 border border-[#1A1916]/12 rounded-xl p-1 shrink-0 pointer-events-auto shadow-xs">
              <button
                type="button"
                onClick={() => setLang('id')}
                className={`min-h-[32px] px-2.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                  lang === 'id' ? 'bg-[#1A1916] text-[#FAF8F4]' : 'text-[#524E46]'
                }`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`min-h-[32px] px-2.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                  lang === 'en' ? 'bg-[#1A1916] text-[#FAF8F4]' : 'text-[#524E46]'
                }`}
              >
                EN
              </button>
            </div>
          </div>

          {/* Interactive Reveal Text & Action ("Find its home") */}
          <div className="mt-auto pt-16 sm:pt-20 lg:pt-0 max-w-md">
            <AnimatePresence mode="wait">
              {journeyPhase === 'drifting' && (
                <motion.div
                  key="phase-drifting"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-2"
                >
                  <button
                    type="button"
                    onClick={() => stageCommandsRef.current?.findHome()}
                    className="pointer-events-auto group inline-flex items-center gap-2.5 text-left cursor-pointer"
                  >
                    <span className="font-serif italic text-3xl sm:text-4xl xl:text-[46px] font-semibold tracking-tight leading-none text-[#1A1916] group-hover:text-[#C43C32] transition-colors underline decoration-[#C43C32]/45 underline-offset-8 group-hover:decoration-[#C43C32]">
                      Find its home
                    </span>
                    <Sparkles className="w-5 h-5 text-[#C43C32] shrink-0 transition-transform group-hover:scale-110" />
                  </button>
                  <p className="text-xs sm:text-[13px] leading-relaxed text-[#464138]">
                    {lang === 'id'
                      ? 'Kelopak poppy terbawa angin. Klik "Find its home" atau sentuh kelopaknya untuk menuntunnya turun mencari tangkai dan mekar.'
                      : 'Poppy petals adrift in the breeze. Click "Find its home" or tap any petal to follow them down to the stem and bloom.'}
                  </p>
                </motion.div>
              )}

              {journeyPhase === 'descending' && (
                <motion.div
                  key="phase-descending"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-1"
                >
                  <p className="font-serif italic text-3xl sm:text-4xl xl:text-[44px] font-semibold tracking-tight leading-none text-[#1A1916]">
                    Finding its stem...
                  </p>
                  <p className="text-xs sm:text-[13px] leading-relaxed text-[#464138]">
                    {lang === 'id'
                      ? 'Kelopak meluncur turun menyusuri padang rumput menuju putik dan tangkai.'
                      : 'Descending through the sunlit meadow toward the waiting stem and calyx.'}
                  </p>
                </motion.div>
              )}

              {journeyPhase === 'bloomed' && (
                <motion.div
                  key="phase-bloomed"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-1.5"
                >
                  <h2 className="font-serif italic text-3xl sm:text-4xl xl:text-[46px] font-semibold tracking-tight leading-none text-[#1A1916]">
                    Home, in full bloom
                  </h2>
                  <p className="text-xs sm:text-[13px] leading-relaxed text-[#464138]">
                    {lang === 'id'
                      ? 'Setiap kelopak telah menyatu di tangkainya dan mekar sempurna.'
                      : 'Every petal has gathered onto the stem in full backlit bloom.'}
                  </p>
                  <div className="pt-1 pointer-events-auto">
                    <button
                      type="button"
                      onClick={() => stageCommandsRef.current?.releaseToWind()}
                      className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#2F5D3A] hover:text-[#1A1916] underline underline-offset-4 decoration-[#2F5D3A]/45 transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      {lang === 'id' ? 'Lepaskan kembali ke angin' : 'Release petals back to the wind'}
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>

        {/* Right Panel (Desktop) & Bottom Glass Card (Mobile): Frosted Glassmorphism Login Card */}
        <main className="w-full max-w-[420px] mx-auto lg:mx-0 lg:max-w-none lg:col-span-5 flex items-end lg:items-center justify-center lg:px-8 lg:py-6 xl:px-12 pointer-events-none">
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
            className={`pointer-events-auto w-full max-w-[420px] rounded-[26px] ${
              isSoftGl ? 'bg-white/88' : 'bg-white/74 backdrop-blur-2xl'
            } border border-white/90 shadow-[0_24px_64px_rgba(26,25,22,0.12),inset_0_1px_0_rgba(255,255,255,0.98)] p-5 sm:p-7`}
          >
            {/* Card Header + Desktop Language Toggle */}
            <div className="flex items-start justify-between gap-3 select-none">
              <div>
                <h1 className="font-serif text-2xl sm:text-[28px] font-semibold tracking-tight leading-[1.15] text-[#1A1916] [text-wrap:balance]">
                  {t.login.headline}
                </h1>
                <p className="text-xs text-[#524E46] mt-1.5 leading-relaxed">
                  {t.login.subtitle}
                </p>
              </div>

              <div className="hidden lg:flex items-center bg-white/80 border border-[#1A1916]/10 rounded-xl p-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setLang('id')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                    lang === 'id'
                      ? 'bg-[#1A1916] text-[#FAF8F4]'
                      : 'text-[#524E46] hover:text-[#1A1916]'
                  }`}
                >
                  ID
                </button>
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                    lang === 'en'
                      ? 'bg-[#1A1916] text-[#FAF8F4]'
                      : 'text-[#524E46] hover:text-[#1A1916]'
                  }`}
                >
                  EN
                </button>
              </div>
            </div>

            <div className="my-4 h-px bg-[#1A1916]/10" />

            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label
                  htmlFor="atelier-operator-name"
                  className="block text-xs font-medium text-[#2F2C27] mb-1 select-none"
                >
                  {t.login.nameLabel}
                </label>
                <input
                  id="atelier-operator-name"
                  type="text"
                  value={operatorName}
                  onChange={(e) => {
                    setOperatorName(e.target.value);
                    if (authError) clearError();
                  }}
                  placeholder={t.login.namePlaceholder}
                  autoComplete="name"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white/90 focus:bg-white border border-[#1A1916]/12 text-[15px] sm:text-sm text-[#1A1916] placeholder:text-[#8B857B] transition-colors focus:outline-none focus:ring-2 focus:ring-[#C43C32]/30 focus:border-[#C43C32]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1 select-none">
                  <label
                    htmlFor="atelier-access-token"
                    className="block text-xs font-medium text-[#2F2C27]"
                  >
                    {t.login.tokenLabel}
                  </label>
                  {capsLockOn && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#B97723]">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      {t.login.capsLockWarning}
                    </span>
                  )}
                </div>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#635E54] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="atelier-access-token"
                    type={showToken ? 'text' : 'password'}
                    value={token}
                    onChange={(e) => {
                      setToken(e.target.value);
                      if (authError) clearError();
                    }}
                    onKeyDown={handleKeyCheck}
                    onKeyUp={handleKeyCheck}
                    placeholder={t.login.tokenPlaceholder}
                    autoComplete="off"
                    required
                    className="w-full min-h-[44px] pl-10 pr-11 py-2 rounded-xl bg-white/90 focus:bg-white border border-[#1A1916]/12 text-[15px] sm:text-sm font-mono text-[#1A1916] placeholder:font-sans placeholder:text-[#8B857B] transition-colors focus:outline-none focus:ring-2 focus:ring-[#C43C32]/30 focus:border-[#C43C32]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowToken((prev) => !prev)}
                    aria-label={showToken ? 'Hide token' : 'Show token'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#635E54] hover:text-[#1A1916] cursor-pointer"
                  >
                    {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[11px] text-[#5C574E] mt-1 select-none">
                  {t.login.caseSensitiveHint}
                </p>
              </div>

              {authError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl bg-[#FDF2F2]/95 border border-[#C43C32]/25 px-3.5 py-2 text-xs text-[#9E2A22]"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{authError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={verifying || !token}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1A1916] hover:bg-[#C43C32] disabled:bg-[#1A1916]/85 text-[#FAF8F4] text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
              >
                <Lock className="w-4 h-4 shrink-0" />
                {verifying ? t.login.verifying : t.login.submitToken}
              </button>
            </form>

            <div className="my-3.5 flex items-center gap-3 text-[11px] text-[#5C574E] select-none">
              <div className="h-px flex-1 bg-[#1A1916]/12" />
              <span>{t.login.dividerOr}</span>
              <div className="h-px flex-1 bg-[#1A1916]/12" />
            </div>

            <button
              type="button"
              disabled={verifying}
              onClick={() => void loginWithGoogleAdmin()}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-white/90 hover:bg-white border border-[#1A1916]/12 text-xs sm:text-sm font-medium text-[#1A1916] transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 text-[#C43C32] shrink-0" />
              {verifying ? t.login.googleChecking : t.login.googleAdminBtn}
            </button>
          </motion.div>
        </main>
      </div>
    </div>
  );
}

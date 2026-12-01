import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MotionValue } from 'motion/react';
import { RotateCcw, Sparkles } from 'lucide-react';
import { StudioWeatherData, TimeOfDayPeriod } from '../types';
import {
  createBacklitSilkPetalMaterial,
  createFireflyTexture,
  createGoldenBloomAuraTexture,
  createGrassTuftBladeGeometry,
  createHeroBudGroup,
  createHeroCuppedPetalGeometry,
  createHeroPistilGeometries,
  createHeroPoppyTextures,
  createMeadowStalkGeometry,
  createMoonDiscTexture,
  createPollenParticleTexture,
  createPoppyStemLeafGeometry,
  createSeedTuftTexture,
  createStarParticleTexture,
  createSunGlowTexture,
  createSunRayMaterial,
  HeroPistilGeometries,
  HeroPoppyTextureSet,
  PetalShaderUniforms,
  SunRayUniforms,
} from '../utils/poppyFieldBuilder';

export interface BloomHeroStateInfo {
  isManual: boolean;
  bloomAmount: number;
  isFullBloom: boolean;
  scrollPhase: number;
}

interface PoppyMeadow3DHeroProps {
  scrollProgress: MotionValue<number>;
  weather?: StudioWeatherData | null;
  timePeriod?: TimeOfDayPeriod;
  onBloomStateChange?: (info: BloomHeroStateInfo) => void;
}

type WeatherMood = 'clear' | 'cloudy' | 'mist' | 'rain' | 'storm';

function getWeatherMood(weather?: StudioWeatherData | null): {
  mood: WeatherMood;
  rainIntensity: number;
  sunFactor: number;
  windSpeed: number;
} {
  if (!weather) {
    return { mood: 'clear', rainIntensity: 0, sunFactor: 1, windSpeed: 8 };
  }
  const code = weather.weatherCode ?? 0;
  const cond = (weather.condition || '').toLowerCase();
  const windSpeed = weather.windKmh ?? 10;

  if (code >= 95 || cond.includes('storm')) {
    return { mood: 'storm', rainIntensity: 1.35, sunFactor: 0.0, windSpeed: Math.max(20, windSpeed) };
  }
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || cond.includes('rain')) {
    const heavy = code >= 63 || code >= 81;
    return { mood: 'rain', rainIntensity: heavy ? 1.05 : 0.78, sunFactor: 0.0, windSpeed };
  }
  if (code === 45 || code === 48 || (code >= 71 && code <= 77) || cond.includes('mist') || cond.includes('snow')) {
    return { mood: 'mist', rainIntensity: 0, sunFactor: 0.45, windSpeed };
  }
  if (code >= 1 && code <= 3 || cond.includes('cloud')) {
    return { mood: 'cloudy', rainIntensity: 0, sunFactor: 0.76, windSpeed };
  }
  return { mood: 'clear', rainIntensity: 0, sunFactor: 1.0, windSpeed };
}

type WindTrajectoryMode = 'updraft' | 'crossSweep' | 'dropThenLift' | 'eddySpiral';
type PoppyArchetype = 'wideChalice' | 'tallProfileCup' | 'wildSaucer' | 'doubleCup';

interface PetalActor {
  holder: THREE.Group;
  mesh: THREE.Mesh;
  material: THREE.MeshPhysicalMaterial;
  uniforms: PetalShaderUniforms;
  basePos: THREE.Vector3;
  baseRot: THREE.Euler;
  baseScale: THREE.Vector3;
  growDelay: number;
  witherStart: number;
  witherDuration: number;
  mode: WindTrajectoryMode;
  liftVel: THREE.Vector3;
  spinVel: THREE.Vector3;
  eddyAmp: number;
  flutterPhase: number;
  maxOpacity: number;
  fadeStart: number;
  fadeEnd: number;
  allowDepthWrite: boolean;
}

interface PoppyStemActor {
  pivot: THREE.Group;
  stemMat: THREE.MeshStandardMaterial;
  podMat: THREE.MeshStandardMaterial;
  crownMat: THREE.MeshStandardMaterial;
  filamentMat: THREE.MeshStandardMaterial;
  antherMat: THREE.MeshStandardMaterial;
  haloMat?: THREE.SpriteMaterial;
  glowMat?: THREE.SpriteMaterial;
  glowSprite?: THREE.Sprite;
  goldGlowMat?: THREE.SpriteMaterial;
  goldGlowSprite?: THREE.Sprite;
  goldRayMat?: THREE.SpriteMaterial;
  goldRaySprite?: THREE.Sprite;
  baseOpacity: number;
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
  speed: number;
  xBias: number;
  petals: PetalActor[];
  isFarBokeh?: boolean;
}

interface NoddingBudActor {
  pivot: THREE.Group;
  stemMat: THREE.MeshStandardMaterial;
  calyxMat: THREE.MeshStandardMaterial;
  seamMat: THREE.MeshStandardMaterial;
  baseY: number;
  baseZ: number;
  phase: number;
  speed: number;
  xBias: number;
}

interface NearBokehActor {
  group: THREE.Group;
  coreSprite: THREE.Sprite;
  coreMat: THREE.SpriteMaterial;
  baseX: number;
  baseY: number;
  baseCoreOpacity: number;
  phase: number;
  speed: number;
  petals: PetalActor[];
}

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

const _creamMistColor = new THREE.Color(0xf8f3e4);
const _stemGreenBase = new THREE.Color(0x6e8546);
const _stemNightBase = new THREE.Color(0x364d3e);
const _stemBokehBase = new THREE.Color(0x9aae74);
const _stemBokehNight = new THREE.Color(0x4c6258);
const _podGreenBase = new THREE.Color(0x7c9752);
const _podNightBase = new THREE.Color(0x415c48);
const _podBokehBase = new THREE.Color(0xa6b482);
const _podBokehNight = new THREE.Color(0x526b5c);
const _crownBase = new THREE.Color(0x3a2b34);
const _filamentBase = new THREE.Color(0x4b384c);
const _antherBase = new THREE.Color(0x6c4c48);
const _budCalyxBase = new THREE.Color(0x7d9254);
const _budCalyxNight = new THREE.Color(0x3d5544);
const _budSeamBase = new THREE.Color(0xd9442e);
const _budSeamNight = new THREE.Color(0x9a2c38);

const _grassDayColor = new THREE.Color(0xcbd282);
const _grassDuskColor = new THREE.Color(0xc2a972);
const _grassNightColor = new THREE.Color(0x4d6b59);

const _fogClearColor = new THREE.Color(0xdfecf7);
const _fogMorningColor = new THREE.Color(0xdcebf6);
const _fogDuskColor = new THREE.Color(0xe6b89e);
const _fogNightColor = new THREE.Color(0x182745);
const _fogNightRainColor = new THREE.Color(0x141e2e);
const _fogCloudyColor = new THREE.Color(0xdbe4ec);
const _fogMistColor = new THREE.Color(0xdce2e5);
const _fogRainColor = new THREE.Color(0xb3c2ce);
const _fogStormColor = new THREE.Color(0x8e9fae);

const _hemiClearSky = new THREE.Color(0xd6ebff);
const _hemiMorningSky = new THREE.Color(0xcce6ff);
const _hemiDuskSky = new THREE.Color(0xcfa6c2);
const _hemiNightSky = new THREE.Color(0x587bb8);
const _hemiCloudySky = new THREE.Color(0xcfdbe6);
const _hemiRainSky = new THREE.Color(0x90a6ba);
const _hemiStormSky = new THREE.Color(0x738699);

const _hemiDayGround = new THREE.Color(0xbfc88e);
const _hemiDuskGround = new THREE.Color(0x9c7b64);
const _hemiNightGround = new THREE.Color(0x263a2e);

const _sunLightClearCol = new THREE.Color(0xffdf9a);
const _sunLightMorningCol = new THREE.Color(0xffebc8);
const _sunLightDuskCol = new THREE.Color(0xffa458);
const _moonLightNightCol = new THREE.Color(0xa6c8ff);
const _sunLightRainCol = new THREE.Color(0xd7e3ee);

const _frontFillDayCol = new THREE.Color(0xffffff);
const _frontFillDuskCol = new THREE.Color(0xedd0dc);
const _frontFillNightCol = new THREE.Color(0x8ca6d9);

const _sunCoreMorningCol = new THREE.Color(0xfff0d4);
const _sunCoreDayCol = new THREE.Color(0xffeaa8);
const _sunCoreDuskCol = new THREE.Color(0xffbe73);

const _rayMorningCol = new THREE.Color(0xffe9aa);
const _rayAfternoonCol = new THREE.Color(0xffdb70);
const _rayDuskCol = new THREE.Color(0xffa65c);
const _rayNightCol = new THREE.Color(0x86b4ff);

const _sssDayCol = new THREE.Color(0xf52e14);
const _sssDuskCol = new THREE.Color(0xff3c1c);
const _sssNightCol = new THREE.Color(0xd1384a);

const _rainDayCol = new THREE.Color(0xd9e8f5);
const _rainNightCol = new THREE.Color(0x9cb8dc);

const _antherBaseEmissive = new THREE.Color(0x3b1812);
const _antherGoldEmissive = new THREE.Color(0xffbd38);
const _bokehCoralCol = new THREE.Color(0xffd6c8);
const _bokehGoldCol = new THREE.Color(0xffe18a);

const _workingColorA = new THREE.Color();
const _workingColorB = new THREE.Color();

function blendPeriodColor(
  out: THREE.Color,
  dayCol: THREE.Color,
  morningCol: THREE.Color,
  duskCol: THREE.Color,
  nightCol: THREE.Color,
  wMorning: number,
  wDusk: number,
  wNight: number
) {
  const wDay = Math.max(0, 1 - wMorning - wDusk - wNight);
  out.setRGB(
    dayCol.r * wDay + morningCol.r * wMorning + duskCol.r * wDusk + nightCol.r * wNight,
    dayCol.g * wDay + morningCol.g * wMorning + duskCol.g * wDusk + nightCol.g * wNight,
    dayCol.b * wDay + morningCol.b * wMorning + duskCol.b * wDusk + nightCol.b * wNight
  );
}

export function PoppyMeadow3DHero({
  scrollProgress,
  weather = null,
  timePeriod = 'afternoon',
  onBloomStateChange,
}: PoppyMeadow3DHeroProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const mistVeilRef = useRef<HTMLDivElement | null>(null);
  const scrollValRef = useRef(0);
  const manualBloomRef = useRef<number | null>(null);
  const onBloomStateChangeRef = useRef(onBloomStateChange);
  const weatherStateRef = useRef(getWeatherMood(weather));
  const timeStateRef = useRef<TimeOfDayPeriod>(timePeriod);

  const [manualBloom, setManualBloom] = useState<number | null>(null);
  const [sliderDisplayPct, setSliderDisplayPct] = useState(0);
  const [hudHiddenByMist, setHudHiddenByMist] = useState(false);

  useEffect(() => {
    onBloomStateChangeRef.current = onBloomStateChange;
  }, [onBloomStateChange]);

  useEffect(() => {
    manualBloomRef.current = manualBloom;
  }, [manualBloom]);

  useEffect(() => {
    weatherStateRef.current = getWeatherMood(weather);
  }, [weather]);

  useEffect(() => {
    timeStateRef.current = timePeriod;
  }, [timePeriod]);

  const pointerRef = useRef({
    x: 0,
    y: 0,
    vx: 0,
    active: false,
    tiltX: 0,
    tiltY: 0,
    shakeGust: 0,
    shakePhase: 0,
  });

  useEffect(() => {
    const syncScroll = (v: number) => {
      scrollValRef.current = v;
      if (mistVeilRef.current) {
        const veilOpacity = manualBloomRef.current !== null ? 0 : smoothstep(0.68, 0.99, v);
        mistVeilRef.current.style.opacity = String(veilOpacity);
      }
      setHudHiddenByMist(manualBloomRef.current === null && v > 0.78);
    };
    syncScroll(scrollProgress.get());
    const unsub = scrollProgress.on('change', syncScroll);
    return () => unsub();
  }, [scrollProgress]);

  const handleManualSliderChange = (pct: number) => {
    const norm = clamp01(pct / 100);
    manualBloomRef.current = norm;
    setManualBloom(norm);
    setSliderDisplayPct(Math.round(norm * 100));
    setHudHiddenByMist(false);
    if (mistVeilRef.current) {
      mistVeilRef.current.style.opacity = '0';
    }
    onBloomStateChangeRef.current?.({
      isManual: true,
      bloomAmount: norm,
      isFullBloom: norm >= 0.85,
      scrollPhase: norm * 0.3,
    });
  };

  const handleSyncToScroll = () => {
    manualBloomRef.current = null;
    setManualBloom(null);
    const v = scrollValRef.current;
    const autoBloom = v <= 0.36 ? clamp01(v / 0.29) : Math.max(0, 1 - smoothstep(0.36, 0.72, v));
    setSliderDisplayPct(Math.round(autoBloom * 100));
    setHudHiddenByMist(v > 0.78);
    if (mistVeilRef.current) {
      mistVeilRef.current.style.opacity = String(smoothstep(0.68, 0.99, v));
    }
    onBloomStateChangeRef.current?.({
      isManual: false,
      bloomAmount: autoBloom,
      isFullBloom: v >= 0.22 && v <= 0.38,
      scrollPhase: v,
    });
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || 1280;
    const height = container.clientHeight || 640;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.98;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = false;
    container.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);

    const scene = new THREE.Scene();
    scene.background = null;
    const sceneFog = new THREE.Fog(0xdfecf7, 3.2, 6.8);
    scene.fog = sceneFog;
    scene.environment = envRT.texture;

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 20);
    const baseCamPos = new THREE.Vector3(0, 0.62, 3.05);
    const baseLookTarget = new THREE.Vector3(0, 0.56, 0);
    const updateCameraFraming = (w: number, h: number) => {
      const aspect = Math.max(0.4, w / Math.max(1, h));
      camera.aspect = aspect;
      if (aspect < 0.85) {
        camera.fov = THREE.MathUtils.clamp(36 + (0.85 - aspect) * 28, 36, 49);
        baseCamPos.z = 3.24;
      } else {
        camera.fov = 36;
        baseCamPos.z = 3.05;
      }
      camera.updateProjectionMatrix();
    };
    updateCameraFraming(width, height);
    camera.position.copy(baseCamPos);
    camera.lookAt(baseLookTarget);

    // Dramatic sunlit meadow rig adapting smoothly to live sky & weather
    const hemiLight = new THREE.HemisphereLight(0xd6ebff, 0xbfc88e, 0.84);
    scene.add(hemiLight);

    const sunDir = new THREE.Vector3(0.46, 0.62, -0.64).normalize();
    const backSunLight = new THREE.DirectionalLight(0xffdf9a, 1.85);
    backSunLight.position.copy(sunDir).multiplyScalar(6);
    scene.add(backSunLight);

    const frontFillLight = new THREE.DirectionalLight(0xffffff, 0.56);
    frontFillLight.position.set(-1.8, 2.6, 3.2);
    scene.add(frontFillLight);

    let loadedTextures: HeroPoppyTextureSet | null = null;
    let pistilGeos: HeroPistilGeometries | null = null;
    const createdGeometries: THREE.BufferGeometry[] = [];
    const createdMaterials: THREE.Material[] = [];
    const createdTextures: THREE.Texture[] = [];
    const budDisposables: (() => void)[] = [];

    const stemActors: PoppyStemActor[] = [];
    const budActors: NoddingBudActor[] = [];
    const nearBokehActors: NearBokehActor[] = [];
    let grassMesh: THREE.InstancedMesh | null = null;
    let tuftMesh: THREE.InstancedMesh | null = null;
    let grassMat: THREE.MeshStandardMaterial | null = null;
    const grassUniforms = {
      uTime: { value: 0 },
      uWind: { value: 0 },
      uScroll: { value: 0 },
      uBleach: { value: 0 },
    };

    let sunCoreSprite: THREE.Sprite | null = null;
    let sunCoreMat: THREE.SpriteMaterial | null = null;
    let sunHaloSprite: THREE.Sprite | null = null;
    let sunHaloMat: THREE.SpriteMaterial | null = null;
    let moonSprite: THREE.Sprite | null = null;
    let moonMat: THREE.SpriteMaterial | null = null;
    let moonHaloSprite: THREE.Sprite | null = null;
    let moonHaloMat: THREE.SpriteMaterial | null = null;
    const sunRayGroup = new THREE.Group();
    const sunRayActors: { mesh: THREE.Mesh; baseAngle: number; seed: number }[] = [];
    const sunRayUniforms: SunRayUniforms[] = [];

    const starCount = 155;
    let starPoints: THREE.Points | null = null;
    let starMat: THREE.ShaderMaterial | null = null;
    const starUniforms = {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
    };

    const fireflyCount = 42;
    let fireflyPoints: THREE.Points | null = null;
    let fireflyMat: THREE.PointsMaterial | null = null;
    let fireflyPosAttr: THREE.BufferAttribute | null = null;
    const fireflyPositions = new Float32Array(fireflyCount * 3);
    const fireflyMeta = new Float32Array(fireflyCount * 4); // vx, vy, phase, amp

    const pollenCount = 115;
    let pollenPoints: THREE.Points | null = null;
    let pollenMat: THREE.PointsMaterial | null = null;
    let pollenPosAttr: THREE.BufferAttribute | null = null;
    const pollenPositions = new Float32Array(pollenCount * 3);
    const pollenMeta = new Float32Array(pollenCount * 4); // vxBase, vyBase, phase, amp

    const seedCount = 28;
    let seedPoints: THREE.Points | null = null;
    let seedMat: THREE.PointsMaterial | null = null;
    let seedPosAttr: THREE.BufferAttribute | null = null;
    const seedPositions = new Float32Array(seedCount * 3);
    const seedMeta = new Float32Array(seedCount * 4); // vxBase, vyBase, phase, amp

    const rainCount = 380;
    let rainLines: THREE.LineSegments | null = null;
    let rainMat: THREE.LineBasicMaterial | null = null;
    let rainPosAttr: THREE.BufferAttribute | null = null;
    const rainPositions = new Float32Array(rainCount * 6);
    const rainMeta = new Float32Array(rainCount * 3); // speedY, streakLen, zDepth

    let frameId = 0;
    let isVisible = true;
    const clock = new THREE.Clock();
    let smoothedScroll = scrollValRef.current;
    let camParX = 0;
    let camParY = 0;
    let smoothSunFactor = weatherStateRef.current.sunFactor;
    let smoothRainFactor = weatherStateRef.current.rainIntensity;
    let smoothNightFactor = timeStateRef.current === 'night' ? 1 : 0;
    let smoothDuskFactor = timeStateRef.current === 'dusk' ? 1 : 0;
    let smoothMorningFactor = timeStateRef.current === 'morning' ? 1 : 0;

    const seedRand = (i: number) => {
      const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
      return x - Math.floor(x);
    };

    const buildScene = (textures: HeroPoppyTextureSet) => {
      pistilGeos = createHeroPistilGeometries();

      // Dramatic celestial glow (daytime golden sun + nocturnal silvery full moon)
      const sunGlowTex = createSunGlowTexture();
      const moonDiscTex = createMoonDiscTexture();
      const goldenBloomTex = createGoldenBloomAuraTexture();
      createdTextures.push(sunGlowTex, moonDiscTex, goldenBloomTex);

      sunCoreMat = new THREE.SpriteMaterial({
        map: sunGlowTex,
        color: 0xffeaa8,
        transparent: true,
        opacity: 0.94,
        depthWrite: false,
        fog: false,
      });
      sunHaloMat = new THREE.SpriteMaterial({
        map: sunGlowTex,
        color: 0xfff3d0,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
        fog: false,
      });
      moonMat = new THREE.SpriteMaterial({
        map: moonDiscTex,
        color: 0xf0f6ff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        fog: false,
      });
      moonHaloMat = new THREE.SpriteMaterial({
        map: sunGlowTex,
        color: 0x99bfff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        fog: false,
      });
      createdMaterials.push(sunCoreMat, sunHaloMat, moonMat, moonHaloMat);

      sunCoreSprite = new THREE.Sprite(sunCoreMat);
      sunCoreSprite.position.set(1.52, 1.32, -2.25);
      sunCoreSprite.scale.set(2.4, 2.0, 1);
      scene.add(sunCoreSprite);

      sunHaloSprite = new THREE.Sprite(sunHaloMat);
      sunHaloSprite.position.set(1.18, 1.08, -2.15);
      sunHaloSprite.scale.set(3.8, 2.8, 1);
      scene.add(sunHaloSprite);

      moonHaloSprite = new THREE.Sprite(moonHaloMat);
      moonHaloSprite.position.set(1.44, 1.24, -2.28);
      moonHaloSprite.scale.set(2.7, 2.5, 1);
      scene.add(moonHaloSprite);

      moonSprite = new THREE.Sprite(moonMat);
      moonSprite.position.set(1.44, 1.24, -2.22);
      moonSprite.scale.set(0.68, 0.68, 1);
      scene.add(moonSprite);

      // Twinkling night sky starfield across upper nocturnal sky (fog: false)
      const starPositions = new Float32Array(starCount * 3);
      const starSizes = new Float32Array(starCount);
      const starPhases = new Float32Array(starCount);
      for (let i = 0; i < starCount; i++) {
        const r1 = seedRand(i + 5100);
        const r2 = seedRand(i + 5200);
        const r3 = seedRand(i + 5300);
        starPositions[i * 3] = (r1 - 0.5) * 6.4;
        starPositions[i * 3 + 1] = 0.25 + r2 * 1.72;
        starPositions[i * 3 + 2] = -2.42 - r3 * 0.55;
        starSizes[i] = 7.0 + Math.pow(r3, 2.0) * 14.0;
        starPhases[i] = r1 * Math.PI * 2;
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
      starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));
      starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhases, 1));
      const starTex = createStarParticleTexture();
      createdTextures.push(starTex);
      starMat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: starUniforms.uTime,
          uOpacity: starUniforms.uOpacity,
          uMap: { value: starTex },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: `
          attribute float aSize;
          attribute float aPhase;
          uniform float uTime;
          varying float vTwinkle;
          void main() {
            vTwinkle = 0.45 + 0.55 * sin(uTime * 1.9 + aPhase * 4.0);
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = aSize * (2.6 / -mvPosition.z);
            gl_Position = projectionMatrix * mvPosition;
          }
        `,
        fragmentShader: `
          uniform sampler2D uMap;
          uniform float uOpacity;
          varying float vTwinkle;
          void main() {
            vec4 tex = texture2D(uMap, gl_PointCoord);
            float alpha = tex.a * vTwinkle * uOpacity;
            if (alpha < 0.01) discard;
            gl_FragColor = vec4(tex.rgb, alpha);
          }
        `,
      });
      createdGeometries.push(starGeo);
      createdMaterials.push(starMat);
      starPoints = new THREE.Points(starGeo, starMat);
      starPoints.frustumCulled = false;
      starPoints.visible = false;
      scene.add(starPoints);

      // Dramatic animated celestial ray shafts (sunbeams by day/dusk, cool silver moonbeams by night)
      sunRayGroup.position.set(1.54, 1.38, -1.95);
      scene.add(sunRayGroup);
      const raySpecs = [
        { width: 0.38, length: 3.9, angle: -0.44, seed: 0.6, intensity: 0.36, z: 0.1 },
        { width: 0.78, length: 4.2, angle: -0.60, seed: 1.4, intensity: 0.44, z: 0.0 },
        { width: 0.44, length: 4.3, angle: -0.73, seed: 2.3, intensity: 0.46, z: 0.15 },
        { width: 0.96, length: 4.4, angle: -0.85, seed: 3.1, intensity: 0.40, z: -0.1 },
        { width: 0.48, length: 4.2, angle: -0.98, seed: 4.2, intensity: 0.42, z: 0.12 },
        { width: 0.85, length: 4.5, angle: -1.12, seed: 5.4, intensity: 0.34, z: -0.18 },
        // Foreground soft misty shafts crossing gently over midground poppies for true 3D depth
        { width: 0.56, length: 3.8, angle: -0.76, seed: 6.1, intensity: 0.16, z: 2.35 },
        { width: 0.62, length: 3.9, angle: -0.96, seed: 7.4, intensity: 0.14, z: 2.4 },
      ];
      raySpecs.forEach((rs) => {
        const rayGeo = new THREE.PlaneGeometry(rs.width, rs.length, 1, 1);
        rayGeo.translate(0, -rs.length * 0.5, 0);
        const { material: rayMat, uniforms: rUni } = createSunRayMaterial(rs.seed, rs.intensity);
        createdGeometries.push(rayGeo);
        createdMaterials.push(rayMat);
        sunRayUniforms.push(rUni);

        const rayMesh = new THREE.Mesh(rayGeo, rayMat);
        rayMesh.position.set(0, 0, rs.z);
        rayMesh.rotation.z = rs.angle;
        sunRayGroup.add(rayMesh);
        sunRayActors.push({ mesh: rayMesh, baseAngle: rs.angle, seed: rs.seed });
      });

      // 4 sculptural petal variants + bokeh soft petal shell + meadow grass/leaf geometries
      const petalGeos = [
        createHeroCuppedPetalGeometry(1.06, 1.02, 0.088, 0),
        createHeroCuppedPetalGeometry(0.98, 1.08, 0.08, 1),
        createHeroCuppedPetalGeometry(1.14, 0.96, 0.094, 2),
        createHeroCuppedPetalGeometry(0.92, 0.98, 0.074, 3),
      ];
      const bokehPetalGeo = createHeroCuppedPetalGeometry(1.16, 1.04, 0.082, 0);
      const stalkGeo = createMeadowStalkGeometry();
      const tuftGeo = createGrassTuftBladeGeometry();
      const leafGeo = createPoppyStemLeafGeometry();
      createdGeometries.push(...petalGeos, bokehPetalGeo, stalkGeo, tuftGeo, leafGeo);

      // 1. Lively Sunlit Meadow Grass & Ilalang Framing Left & Right Bottom Corners
      const grassCount = 96;
      const tuftCount = 150;
      grassMat = new THREE.MeshStandardMaterial({
        color: 0xcbd282,
        roughness: 0.74,
        metalness: 0.0,
        envMapIntensity: 0.35,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.84,
      });
      grassMat.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = grassUniforms.uTime;
        shader.uniforms.uWind = grassUniforms.uWind;
        shader.uniforms.uScroll = grassUniforms.uScroll;
        shader.uniforms.uBleach = grassUniforms.uBleach;
        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            `#include <common>
            uniform float uTime;
            uniform float uWind;
            uniform float uScroll;
            varying float vBladeH;`
          )
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            float hNorm = clamp(position.y / 0.94, 0.0, 1.0);
            vBladeH = hNorm;
            float phase = instanceMatrix[3][0] * 3.4 + instanceMatrix[3][2] * 2.7;
            float sway = (sin(uTime * 1.9 + phase) * 0.095 + sin(uTime * 3.4 + phase * 1.7) * 0.032) * pow(hNorm, 1.45);
            transformed.x += (sway + uWind * 0.13) * pow(hNorm, 1.38);
            transformed.y -= uScroll * 0.06;`
          );
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
            uniform float uBleach;
            varying float vBladeH;`
          )
          .replace(
            '#include <opaque_fragment>',
            `
            // Warm backlit sunlit golden-olive grass & ilalang plumes
            outgoingLight += vec3(0.22, 0.19, 0.05) * vBladeH * (1.0 - uBleach);
            outgoingLight = mix(outgoingLight, vec3(0.97, 0.94, 0.86), uBleach * 0.88);
            diffuseColor.a *= smoothstep(0.01, 0.14, vBladeH);
            #include <opaque_fragment>`
          );
      };
      grassMesh = new THREE.InstancedMesh(stalkGeo, grassMat, grassCount);
      grassMesh.frustumCulled = false;

      const gDummy = new THREE.Object3D();
      const gTint = new THREE.Color();
      for (let i = 0; i < grassCount; i++) {
        const r1 = seedRand(i + 30);
        const r2 = seedRand(i + 130);
        const r3 = seedRand(i + 230);
        // Concentrate ~78% on left & right bottom flanks, leaving center airy & calm
        let gx: number;
        let gz: number;
        let gy: number;
        if (i < 38) {
          gx = -1.72 + (i / 37) * 1.12 + (r1 - 0.5) * 0.16;
          gz = -0.35 + r2 * 1.35;
          gy = -0.4 + (r3 - 0.5) * 0.09;
        } else if (i < 76) {
          gx = 0.6 + ((i - 38) / 37) * 1.12 + (r1 - 0.5) * 0.16;
          gz = -0.35 + r2 * 1.35;
          gy = -0.4 + (r3 - 0.5) * 0.09;
        } else {
          gx = -0.52 + r1 * 1.04;
          gz = -1.3 + r2 * 1.2;
          gy = -0.5 + (r3 - 0.5) * 0.07;
        }
        const gs = 0.72 + r3 * 0.56;
        gDummy.position.set(gx, gy, gz);
        gDummy.rotation.set((r2 - 0.5) * 0.16, r1 * Math.PI * 2, (r3 - 0.5) * 0.28);
        gDummy.scale.set(gs, gs * (0.82 + r1 * 0.38), gs);
        gDummy.updateMatrix();
        grassMesh.setMatrixAt(i, gDummy.matrix);

        // Warm golden-straw & sunlit sage-olive tones
        gTint.setHSL(0.14 + r1 * 0.075, 0.38 + r2 * 0.18, 0.48 + r3 * 0.18);
        grassMesh.setColorAt(i, gTint);
      }
      grassMesh.instanceMatrix.needsUpdate = true;
      if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
      scene.add(grassMesh);

      tuftMesh = new THREE.InstancedMesh(tuftGeo, grassMat, tuftCount);
      tuftMesh.frustumCulled = false;
      for (let i = 0; i < tuftCount; i++) {
        const r1 = seedRand(i + 430);
        const r2 = seedRand(i + 530);
        const r3 = seedRand(i + 630);
        // Cluster foreground slender grass tufts visibly at bottom-left and bottom-right
        let tx: number;
        let tz: number;
        let ty: number;
        if (i < 64) {
          tx = -1.78 + (i / 63) * 1.2 + (r1 - 0.5) * 0.18;
          tz = -0.15 + r2 * 1.25;
          ty = -0.38 + (r3 - 0.5) * 0.09;
        } else if (i < 128) {
          tx = 0.58 + ((i - 64) / 63) * 1.2 + (r1 - 0.5) * 0.18;
          tz = -0.15 + r2 * 1.25;
          ty = -0.38 + (r3 - 0.5) * 0.09;
        } else {
          tx = -0.54 + r1 * 1.08;
          tz = -1.2 + r2 * 1.15;
          ty = -0.48 + (r3 - 0.5) * 0.08;
        }
        const ts = 0.78 + r3 * 0.56;
        gDummy.position.set(tx, ty, tz);
        gDummy.rotation.set((r2 - 0.5) * 0.15, r1 * Math.PI * 2, (r3 - 0.5) * 0.28);
        gDummy.scale.set(ts, ts * (0.8 + r2 * 0.42), ts);
        gDummy.updateMatrix();
        tuftMesh.setMatrixAt(i, gDummy.matrix);

        // Fresh meadow sage & sunlit golden-olive grass wisps
        gTint.setHSL(0.18 + r1 * 0.07, 0.36 + r2 * 0.18, 0.46 + r3 * 0.18);
        tuftMesh.setColorAt(i, gTint);
      }
      tuftMesh.instanceMatrix.needsUpdate = true;
      if (tuftMesh.instanceColor) tuftMesh.instanceColor.needsUpdate = true;
      scene.add(tuftMesh);
      createdMaterials.push(grassMat);

      const windModes: WindTrajectoryMode[] = [
        'updraft',
        'crossSweep',
        'dropThenLift',
        'eddySpiral',
      ];
      // Vivid scarlet, coral-vermilion, and warm crimson-orange tints
      const petalTints = [0xffffff, 0xffece6, 0xffded4, 0xffd2c4];
      const flowerHues = [0xffffff, 0xffebe2, 0xffdcd0, 0xfff2ea, 0xffd6c8];

      const spawnPoppyStem = (
        spec: {
          x: number;
          z: number;
          stemH: number;
          scale: number;
          leanX: number;
          headPitchX: number;
          headYawY: number;
          headRollZ: number;
          archetype: PoppyArchetype;
          isFarBokeh?: boolean;
          baseOpacity?: number;
          noPetals?: boolean;
        },
        idx: number
      ) => {
        const r1 = seedRand(idx + 700);
        const r2 = seedRand(idx + 800);
        const baseX = spec.x;
        const baseY = -0.58;
        const baseZ = spec.z;
        const pivot = new THREE.Group();
        pivot.position.set(baseX, baseY, baseZ);
        scene.add(pivot);

        const h = spec.stemH + 0.36;
        const tip = new THREE.Vector3(spec.leanX, h, (r1 - 0.5) * 0.05);
        const ctrl1 = new THREE.Vector3(spec.leanX * 0.22 + (r2 - 0.5) * 0.05, h * 0.36, 0.02);
        const ctrl2 = new THREE.Vector3(spec.leanX * 0.74, h * 0.78, -0.014);
        const curve = new THREE.CubicBezierCurve3(new THREE.Vector3(0, 0, 0), ctrl1, ctrl2, tip);

        const isBokeh = Boolean(spec.isFarBokeh);
        const stemGeo = new THREE.TubeGeometry(curve, 12, 0.0036 * spec.scale, 6, false);
        createdGeometries.push(stemGeo);
        const baseOpacity = spec.baseOpacity ?? 0.98;

        const stemMat = new THREE.MeshStandardMaterial({
          color: isBokeh ? _stemBokehBase : _stemGreenBase,
          map: textures.stemAlbedo,
          bumpMap: textures.stemBump,
          bumpScale: 0.0025,
          roughness: 0.72,
          transparent: true,
          opacity: isBokeh ? baseOpacity * 0.75 : 0.96,
        });
        createdMaterials.push(stemMat);
        pivot.add(new THREE.Mesh(stemGeo, stemMat));

        // Delicate feathered botanical poppy leaves clasping selected focal stems naturally
        if (!isBokeh && !spec.noPetals && (idx === 0 || idx === 2 || idx === 4 || idx === 5)) {
          const leafSlots = spec.stemH >= 0.85 ? [0.22, 0.38] : [0.26];
          leafSlots.forEach((lt, lIdx) => {
            const side = (idx + lIdx) % 2 === 0 ? 1 : -1;
            const leafMesh = new THREE.Mesh(leafGeo, stemMat);
            leafMesh.position.copy(curve.getPoint(lt));
            leafMesh.rotation.order = 'YXZ';
            leafMesh.rotation.set(-0.28 + r1 * 0.1, side * (1.28 + r2 * 0.34), 0);
            leafMesh.scale.setScalar(spec.scale * (0.78 + r2 * 0.18));
            pivot.add(leafMesh);
          });
        }

        const head = new THREE.Group();
        head.position.copy(tip);
        head.scale.setScalar(spec.scale);
        head.rotation.order = 'YXZ';
        head.rotation.y = spec.headYawY;
        head.rotation.x = spec.headPitchX;
        head.rotation.z = spec.headRollZ;
        pivot.add(head);

        // Calyx receptacle anchoring stem smoothly into the base of all petals
        const calyxMesh = new THREE.Mesh(pistilGeos!.calyxGeo, stemMat);
        calyxMesh.position.set(0, -0.005, 0);
        head.add(calyxMesh);

        // Sculpted 3D Pistil (putik): fluted green capsule + dark plum stigma crown + 30 stamens
        const podMat = new THREE.MeshStandardMaterial({
          color: isBokeh ? _podBokehBase : _podGreenBase,
          roughness: 0.68,
          sheen: 0.35,
          transparent: true,
          opacity: baseOpacity,
        } as THREE.MeshStandardMaterialParameters);
        const crownMat = new THREE.MeshStandardMaterial({
          color: _crownBase,
          roughness: 0.85,
          transparent: true,
          opacity: isBokeh ? baseOpacity * 0.65 : 0.96,
        });
        const filamentMat = new THREE.MeshStandardMaterial({
          color: _filamentBase,
          roughness: 0.72,
          transparent: true,
          opacity: isBokeh ? baseOpacity * 0.55 : 0.92,
        });
        const antherMat = new THREE.MeshStandardMaterial({
          color: _antherBase,
          emissive: 0x3b1812,
          emissiveIntensity: 0.45,
          roughness: 0.65,
          transparent: true,
          opacity: isBokeh ? baseOpacity * 0.55 : 0.95,
        });
        createdMaterials.push(podMat, crownMat, filamentMat, antherMat);

        const pistilGroup = new THREE.Group();
        pistilGroup.position.set(0, 0.002, 0);
        pistilGroup.add(new THREE.Mesh(pistilGeos!.podGeo, podMat));
        pistilGroup.add(new THREE.Mesh(pistilGeos!.crownRaysGeo, crownMat));
        if (!isBokeh) {
          pistilGroup.add(new THREE.Mesh(pistilGeos!.filamentsGeo, filamentMat));
          pistilGroup.add(new THREE.Mesh(pistilGeos!.anthersGeo, antherMat));
        }
        head.add(pistilGroup);

        // Build overlapping outer & inner cupped 3D petal whorls hugging the calyx around putik
        interface SlotSpec {
          theta: number;
          outTilt: number;
          sx: number;
          sy: number;
          geoIdx: number;
          radius: number;
          yOff: number;
        }
        const slots: SlotSpec[] = [];

        if (spec.archetype === 'wideChalice') {
          // 5 lush broad overlapping petals (3 outer + 2 inner)
          for (let p = 0; p < 5; p++) {
            const isInner = p >= 3;
            const pr = seedRand(idx * 17 + p + 90);
            const theta =
              (isInner ? ((p - 3) / 2) * Math.PI + 0.55 : (p / 3) * Math.PI * 2) +
              (pr - 0.5) * 0.22 +
              r1 * 0.5;
            slots.push({
              theta,
              outTilt: (isInner ? 0.14 : 0.34) + pr * 0.1,
              sx: (isInner ? 0.96 : 1.12) + pr * 0.14,
              sy: (isInner ? 1.02 : 1.04) + pr * 0.12,
              geoIdx: (idx + p) % petalGeos.length,
              radius: isInner ? 0.012 : 0.016,
              yOff: isInner ? 0.001 : -0.004,
            });
          }
        } else if (spec.archetype === 'tallProfileCup') {
          // 4 classic Papaver rhoeas petals (2 broad outer + 2 upright inner)
          for (let p = 0; p < 4; p++) {
            const isInner = p >= 2;
            const pr = seedRand(idx * 19 + p + 120);
            const theta =
              ((p % 2) * Math.PI + (isInner ? Math.PI * 0.5 : 0)) +
              (pr - 0.5) * 0.18 +
              r2 * 0.4;
            slots.push({
              theta,
              outTilt: (isInner ? 0.12 : 0.28) + pr * 0.09,
              sx: (isInner ? 1.02 : 1.16) + pr * 0.12,
              sy: (isInner ? 1.08 : 1.04) + pr * 0.14,
              geoIdx: (p + 1) % petalGeos.length,
              radius: isInner ? 0.011 : 0.015,
              yOff: isInner ? 0.001 : -0.004,
            });
          }
        } else if (spec.archetype === 'wildSaucer') {
          // 5 open sunlit wild-meadow saucer petals
          for (let p = 0; p < 5; p++) {
            const pr = seedRand(idx * 23 + p + 160);
            const theta = (p / 5) * Math.PI * 2 + (pr - 0.5) * 0.22 + 0.3;
            slots.push({
              theta,
              outTilt: 0.38 + pr * 0.14,
              sx: 1.05 + pr * 0.16,
              sy: 0.98 + pr * 0.14,
              geoIdx: (p + 2) % petalGeos.length,
              radius: 0.015,
              yOff: -0.003,
            });
          }
        } else {
          // doubleCup: 6 layered silk petals (3 outer + 3 inner) for rich centerpiece depth
          for (let p = 0; p < 6; p++) {
            const isInner = p >= 3;
            const pr = seedRand(idx * 29 + p + 210);
            const theta =
              ((p % 3) / 3) * Math.PI * 2 + (isInner ? Math.PI / 3 : 0) + (pr - 0.5) * 0.2;
            slots.push({
              theta,
              outTilt: (isInner ? 0.14 : 0.36) + pr * 0.1,
              sx: (isInner ? 0.96 : 1.14) + pr * 0.14,
              sy: (isInner ? 1.04 : 1.0) + pr * 0.12,
              geoIdx: (idx + p) % petalGeos.length,
              radius: isInner ? 0.012 : 0.016,
              yOff: isInner ? 0.001 : -0.004,
            });
          }
        }

        const petals: PetalActor[] = [];
        const maxPetalOp = isBokeh ? baseOpacity * 0.88 : 0.98;
        const flowerHue = new THREE.Color(flowerHues[idx % flowerHues.length]);

        // Soft creamy lens-blur aura behind far background bokeh poppies
        let haloMat: THREE.SpriteMaterial | undefined;
        if (isBokeh) {
          haloMat = new THREE.SpriteMaterial({
            map: textures.bokehCoreGlow,
            color: flowerHue,
            transparent: true,
            opacity: baseOpacity * 0.68,
            depthWrite: false,
          });
          createdMaterials.push(haloMat);
          const haloSprite = new THREE.Sprite(haloMat);
          haloSprite.position.set(0, 0.04, -0.02);
          haloSprite.scale.set(0.36, 0.36, 1);
          head.add(haloSprite);
        }

        // Luminous additive floral bloom aura on every poppy flower (glows warmly by day & vividly at night)
        // plus radiant golden starburst halo activated when fully bloomed
        let glowMat: THREE.SpriteMaterial | undefined;
        let glowSprite: THREE.Sprite | undefined;
        let goldGlowMat: THREE.SpriteMaterial | undefined;
        let goldGlowSprite: THREE.Sprite | undefined;
        let goldRayMat: THREE.SpriteMaterial | undefined;
        let goldRaySprite: THREE.Sprite | undefined;
        if (!spec.noPetals) {
          glowMat = new THREE.SpriteMaterial({
            map: textures.bokehCoreGlow,
            color: isBokeh ? 0xff4e36 : 0xff5e42,
            transparent: true,
            opacity: isBokeh ? 0.22 : 0.32,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          });
          createdMaterials.push(glowMat);
          glowSprite = new THREE.Sprite(glowMat);
          glowSprite.position.set(0, 0.055, -0.015);
          glowSprite.scale.set(isBokeh ? 0.48 : 0.42, isBokeh ? 0.44 : 0.38, 1);
          head.add(glowSprite);

          goldGlowMat = new THREE.SpriteMaterial({
            map: sunGlowTex,
            color: 0xffd568,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          });
          goldRayMat = new THREE.SpriteMaterial({
            map: goldenBloomTex,
            color: 0xffe48a,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          });
          createdMaterials.push(goldGlowMat, goldRayMat);

          goldGlowSprite = new THREE.Sprite(goldGlowMat);
          goldGlowSprite.position.set(0, 0.05, -0.012);
          goldGlowSprite.scale.set(isBokeh ? 0.6 : 0.56, isBokeh ? 0.56 : 0.52, 1);
          goldGlowSprite.visible = false;
          head.add(goldGlowSprite);

          goldRaySprite = new THREE.Sprite(goldRayMat);
          goldRaySprite.position.set(0, 0.052, -0.018);
          goldRaySprite.scale.set(isBokeh ? 0.85 : 0.92, isBokeh ? 0.85 : 0.92, 1);
          goldRaySprite.visible = false;
          head.add(goldRaySprite);
        }

        if (!spec.noPetals) {
          slots.forEach((slot, pIdx) => {
          const pr1 = seedRand(idx * 31 + pIdx + 1100);
          const pr2 = seedRand(idx * 47 + pIdx + 1500);
          const pr3 = seedRand(idx * 59 + pIdx + 1900);
          const flutterPhase = pr1 * Math.PI * 2;
          const tint = new THREE.Color(petalTints[(idx + pIdx) % petalTints.length])
            .multiply(flowerHue)
            .getHex();

          const { material: pMat, uniforms } = createBacklitSilkPetalMaterial(
            textures,
            tint,
            flutterPhase,
            maxPetalOp,
            sunDir,
            isBokeh,
            !isBokeh
          );
          createdMaterials.push(pMat);

          const holder = new THREE.Group();
          holder.rotation.y = slot.theta;
          head.add(holder);

          const chosenGeo = isBokeh ? bokehPetalGeo : petalGeos[slot.geoIdx];
          const pMesh = new THREE.Mesh(chosenGeo, pMat);
          const basePos = new THREE.Vector3(0, slot.yOff, slot.radius);
          const baseRot = new THREE.Euler(
            slot.outTilt,
            (pr2 - 0.5) * 0.1,
            (pr1 - 0.5) * 0.1,
            'YXZ'
          );
          const flipSign = pIdx % 2 === 0 ? 1 : -1;
          const baseScale = new THREE.Vector3(slot.sx * flipSign, slot.sy, 1);

          pMesh.position.copy(basePos);
          pMesh.rotation.copy(baseRot);
          pMesh.scale.copy(baseScale);
          holder.add(pMesh);

          const mode = windModes[(idx + pIdx) % windModes.length];
          const isInnerSlot = slot.radius < 0.014;
          const growDelay = (isInnerSlot ? 0.05 : 0.0) + pr1 * 0.035;
          const gustCluster = pr3 < 0.35 ? 0.04 : pr3 < 0.72 ? 0.14 : 0.24;
          const witherStart = (isBokeh ? 0.34 : 0.36) + gustCluster + pr1 * 0.08;
          const witherDuration = 0.28 + pr2 * 0.18;

          let liftX = 0.48 + pr1 * 0.72;
          let liftY = 0.42 + pr2 * 0.65;
          if (mode === 'updraft') {
            liftX = (pr1 - 0.22) * 0.65;
            liftY = 0.75 + pr2 * 0.55;
          } else if (mode === 'crossSweep') {
            liftX = (pr3 > 0.2 ? 1 : -0.8) * (0.75 + pr1 * 0.7);
            liftY = 0.22 + pr2 * 0.38;
          } else if (mode === 'dropThenLift') {
            liftX = 0.42 + pr1 * 0.65;
            liftY = 0.28 + pr2 * 0.45;
          } else {
            liftX = 0.25 + pr1 * 0.75;
            liftY = 0.52 + pr2 * 0.58;
          }

          petals.push({
            holder,
            mesh: pMesh,
            material: pMat,
            uniforms,
            basePos,
            baseRot,
            baseScale,
            growDelay,
            witherStart,
            witherDuration,
            mode,
            liftVel: new THREE.Vector3(liftX, liftY, (pr2 - 0.38) * 0.5),
            spinVel: new THREE.Vector3(
              (pr1 - 0.5) * 1.4,
              (pr2 - 0.5) * 1.8,
              (pr3 - 0.5) * 1.25
            ),
            eddyAmp: 0.06 + pr2 * 0.08,
            flutterPhase,
            maxOpacity: maxPetalOp,
            fadeStart: 0.48,
            fadeEnd: 0.98,
            allowDepthWrite: !isBokeh,
          });
          });
        }

        stemActors.push({
          pivot,
          stemMat,
          podMat,
          crownMat,
          filamentMat,
          antherMat,
          haloMat,
          glowMat,
          glowSprite,
          goldGlowMat,
          goldGlowSprite,
          goldRayMat,
          goldRaySprite,
          baseOpacity,
          baseX,
          baseY,
          baseZ,
          phase: r1 * Math.PI * 2,
          speed: 0.8 + r2 * 0.45,
          xBias: spec.x,
          petals,
          isFarBokeh: isBokeh,
        });
      };

      // 2. Sharp Sculptural Meadow Poppies
      const focalPoppySpecs: {
        x: number;
        z: number;
        stemH: number;
        scale: number;
        leanX: number;
        headPitchX: number;
        headYawY: number;
        headRollZ: number;
        archetype: PoppyArchetype;
      }[] = [
        { x: -1.16, z: 0.30, stemH: 0.94, scale: 1.16, leanX: -0.07, headPitchX: 0.46, headYawY: 0.52, headRollZ: -0.16, archetype: 'tallProfileCup' },
        { x: -0.90, z: 0.08, stemH: 0.66, scale: 1.00, leanX: -0.04, headPitchX: 0.72, headYawY: 0.16, headRollZ: -0.10, archetype: 'wideChalice' },
        { x: 0.08, z: 0.36, stemH: 0.54, scale: 1.22, leanX: 0.02, headPitchX: 0.56, headYawY: -0.08, headRollZ: 0.04, archetype: 'doubleCup' },
        { x: -0.46, z: -0.06, stemH: 0.56, scale: 0.74, leanX: -0.03, headPitchX: 0.62, headYawY: 0.32, headRollZ: -0.12, archetype: 'wildSaucer' },
        { x: 0.68, z: 0.14, stemH: 0.64, scale: 0.94, leanX: 0.04, headPitchX: 0.66, headYawY: -0.30, headRollZ: 0.10, archetype: 'wideChalice' },
        { x: 1.18, z: 0.32, stemH: 0.90, scale: 1.14, leanX: 0.08, headPitchX: 0.42, headYawY: -0.58, headRollZ: 0.15, archetype: 'tallProfileCup' },
        { x: 1.46, z: -0.14, stemH: 0.96, scale: 0.62, leanX: 0.05, headPitchX: 0.42, headYawY: -0.38, headRollZ: 0.08, archetype: 'wildSaucer' },
        { x: 0.36, z: -0.66, stemH: 0.70, scale: 0.68, leanX: 0.02, headPitchX: 0.50, headYawY: -0.18, headRollZ: 0.05, archetype: 'wildSaucer' },
        { x: -0.70, z: -0.76, stemH: 0.74, scale: 0.74, leanX: -0.03, headPitchX: 0.50, headYawY: 0.24, headRollZ: -0.06, archetype: 'doubleCup' },
        { x: 0.88, z: -0.56, stemH: 0.64, scale: 0.66, leanX: 0.04, headPitchX: 0.58, headYawY: -0.42, headRollZ: 0.09, archetype: 'tallProfileCup' },
      ];
      focalPoppySpecs.forEach((s, idx) => spawnPoppyStem(s, idx));

      // 3. Far Blurred Background Poppies across the middle-horizon with distinct scroll parallax
      const farBokehSpecs: {
        x: number;
        z: number;
        stemH: number;
        scale: number;
        leanX: number;
        headPitchX: number;
        headYawY: number;
        headRollZ: number;
        archetype: PoppyArchetype;
        isFarBokeh: boolean;
        baseOpacity: number;
      }[] = [
        { x: -1.72, z: -1.35, stemH: 1.06, scale: 1.24, leanX: -0.06, headPitchX: 0.46, headYawY: 0.4, headRollZ: -0.1, archetype: 'wideChalice', isFarBokeh: true, baseOpacity: 0.72 },
        { x: -1.38, z: -1.22, stemH: 0.94, scale: 1.18, leanX: -0.04, headPitchX: 0.5, headYawY: 0.3, headRollZ: -0.08, archetype: 'tallProfileCup', isFarBokeh: true, baseOpacity: 0.76 },
        { x: -0.92, z: -1.68, stemH: 0.9, scale: 1.1, leanX: -0.02, headPitchX: 0.54, headYawY: 0.18, headRollZ: 0.04, archetype: 'wildSaucer', isFarBokeh: true, baseOpacity: 0.64 },
        { x: -0.58, z: -1.48, stemH: 1.02, scale: 1.14, leanX: -0.02, headPitchX: 0.52, headYawY: 0.12, headRollZ: 0.05, archetype: 'wideChalice', isFarBokeh: true, baseOpacity: 0.68 },
        { x: -0.14, z: -1.96, stemH: 0.94, scale: 1.08, leanX: 0.02, headPitchX: 0.52, headYawY: 0.08, headRollZ: -0.05, archetype: 'wildSaucer', isFarBokeh: true, baseOpacity: 0.58 },
        { x: 0.28, z: -1.62, stemH: 1.08, scale: 1.24, leanX: 0.03, headPitchX: 0.48, headYawY: -0.2, headRollZ: 0.07, archetype: 'doubleCup', isFarBokeh: true, baseOpacity: 0.68 },
        { x: 0.68, z: -1.36, stemH: 0.98, scale: 1.2, leanX: 0.04, headPitchX: 0.46, headYawY: -0.28, headRollZ: 0.08, archetype: 'wideChalice', isFarBokeh: true, baseOpacity: 0.72 },
        { x: 1.06, z: -1.92, stemH: 0.92, scale: 1.1, leanX: -0.03, headPitchX: 0.5, headYawY: -0.32, headRollZ: 0.06, archetype: 'tallProfileCup', isFarBokeh: true, baseOpacity: 0.6 },
        { x: 1.46, z: -1.24, stemH: 1.06, scale: 1.26, leanX: 0.06, headPitchX: 0.44, headYawY: -0.42, headRollZ: 0.12, archetype: 'doubleCup', isFarBokeh: true, baseOpacity: 0.76 },
        { x: 1.82, z: -1.52, stemH: 0.98, scale: 1.18, leanX: 0.05, headPitchX: 0.48, headYawY: -0.36, headRollZ: 0.1, archetype: 'wildSaucer', isFarBokeh: true, baseOpacity: 0.64 },
        { x: -0.38, z: -2.18, stemH: 0.98, scale: 1.06, leanX: -0.01, headPitchX: 0.5, headYawY: 0.05, headRollZ: 0.02, archetype: 'tallProfileCup', isFarBokeh: true, baseOpacity: 0.52 },
      ];
      farBokehSpecs.forEach((s, idx) => spawnPoppyStem(s, 30 + idx));

      // 3b. Delicate post-bloom bare poppy capsules & stamens swaying among the meadow grass
      const barePodSpecs = [
        { x: -1.48, z: -0.08, stemH: 0.92, scale: 0.94, leanX: -0.08, headPitchX: 0.16, headYawY: 0.2, headRollZ: -0.06, archetype: 'wideChalice' as PoppyArchetype, noPetals: true },
        { x: -0.52, z: 0.08, stemH: 0.72, scale: 0.88, leanX: -0.04, headPitchX: 0.2, headYawY: -0.15, headRollZ: 0.05, archetype: 'wideChalice' as PoppyArchetype, noPetals: true },
        { x: 0.24, z: -0.14, stemH: 0.82, scale: 0.86, leanX: 0.03, headPitchX: 0.14, headYawY: 0.1, headRollZ: -0.04, archetype: 'wideChalice' as PoppyArchetype, noPetals: true },
        { x: 0.98, z: -0.02, stemH: 0.96, scale: 0.92, leanX: 0.06, headPitchX: 0.18, headYawY: -0.25, headRollZ: 0.06, archetype: 'wideChalice' as PoppyArchetype, noPetals: true },
        { x: 1.44, z: -0.32, stemH: 0.86, scale: 0.84, leanX: 0.05, headPitchX: 0.22, headYawY: -0.12, headRollZ: 0.04, archetype: 'wideChalice' as PoppyArchetype, noPetals: true },
      ];
      barePodSpecs.forEach((s, idx) => spawnPoppyStem(s, 55 + idx));

      // 4. Slender 3D Nodding Fuzzy Poppy Buds & Meadow Condiments
      const budSpecs = [
        { x: -1.36, z: -0.18, h: 0.86, scale: 0.98, leanX: -0.09 },
        { x: -0.62, z: -0.24, h: 0.74, scale: 0.86, leanX: -0.05 },
        { x: -0.24, z: -0.36, h: 0.8, scale: 0.92, leanX: -0.05 },
        { x: 0.42, z: -0.18, h: 0.88, scale: 0.9, leanX: 0.05 },
        { x: 0.96, z: -0.22, h: 1.12, scale: 1.02, leanX: 0.08 },
        { x: 1.32, z: -0.48, h: 0.92, scale: 0.9, leanX: 0.06 },
        { x: 0.54, z: -0.96, h: 0.9, scale: 0.86, leanX: -0.04 },
        { x: 1.56, z: -0.3, h: 1.04, scale: 0.94, leanX: 0.07 },
      ];
      budSpecs.forEach((b, idx) => {
        const r1 = seedRand(idx + 920);
        const baseY = -0.58;
        const pivot = new THREE.Group();
        pivot.position.set(b.x, baseY, b.z);
        scene.add(pivot);

        const bh = b.h + 0.36;
        const tip = new THREE.Vector3(b.leanX, bh, 0);
        const curve = new THREE.CubicBezierCurve3(
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(b.leanX * 0.25, bh * 0.45, 0.01),
          new THREE.Vector3(b.leanX * 0.85, bh + 0.04, 0.02),
          tip
        );
        const stemGeo = new THREE.TubeGeometry(curve, 10, 0.0026 * b.scale, 5, false);
        createdGeometries.push(stemGeo);
        const stemMat = new THREE.MeshStandardMaterial({
          color: _stemGreenBase,
          roughness: 0.74,
          transparent: true,
          opacity: 0.9,
        });
        const calyxMat = new THREE.MeshStandardMaterial({
          color: _budCalyxBase,
          roughness: 0.78,
          sheen: 0.6,
          sheenColor: new THREE.Color(0xeef2d6),
          transparent: true,
          opacity: 0.95,
        } as THREE.MeshStandardMaterialParameters);
        const seamMat = new THREE.MeshStandardMaterial({
          color: _budSeamBase,
          roughness: 0.5,
          transparent: true,
          opacity: 0.95,
        });
        createdMaterials.push(stemMat, calyxMat, seamMat);
        pivot.add(new THREE.Mesh(stemGeo, stemMat));

        const budObj = createHeroBudGroup(calyxMat, seamMat);
        budObj.group.position.copy(tip);
        budObj.group.scale.setScalar(b.scale * 1.15);
        budObj.group.rotation.y = r1 * Math.PI;
        pivot.add(budObj.group);
        budDisposables.push(budObj.dispose);

        budActors.push({
          pivot,
          stemMat,
          calyxMat,
          seamMat,
          baseY,
          baseZ: b.z,
          phase: r1 * Math.PI * 2,
          speed: 0.85 + r1 * 0.4,
          xBias: b.x,
        });
      });

      // 5. Lush Foreground Out-of-Focus Lens-Bokeh Poppies elevated into the middle of the botanical motion viewport
      const nearBokehSpecs = [
        { x: -1.36, y: 0.56, z: 1.16, scale: 0.86, opacity: 0.72, tint: 0xffdcd0 },
        { x: -0.44, y: 0.44, z: 1.04, scale: 0.72, opacity: 0.58, tint: 0xffe6da },
        { x: 0.42, y: 0.58, z: 1.08, scale: 0.76, opacity: 0.64, tint: 0xffd2c4 },
        { x: 1.32, y: 0.42, z: 1.18, scale: 0.84, opacity: 0.74, tint: 0xffffff },
      ];

      nearBokehSpecs.forEach((nb, idx) => {
        const group = new THREE.Group();
        group.position.set(nb.x, nb.y, nb.z);
        scene.add(group);

        const coreMat = new THREE.SpriteMaterial({
          map: textures.bokehCoreGlow,
          color: nb.tint,
          transparent: true,
          opacity: nb.opacity * 0.82,
          depthWrite: false,
        });
        createdMaterials.push(coreMat);
        const coreSprite = new THREE.Sprite(coreMat);
        coreSprite.scale.set(nb.scale * 0.96, nb.scale * 0.96, 1);
        group.add(coreSprite);

        const petals: PetalActor[] = [];
        for (let pIdx = 0; pIdx < 5; pIdx++) {
          const pr1 = seedRand(idx * 41 + pIdx + 1700);
          const pr2 = seedRand(idx * 53 + pIdx + 1900);
          const flutterPhase = pr1 * Math.PI * 2;
          const { material: pMat, uniforms } = createBacklitSilkPetalMaterial(
            textures,
            nb.tint,
            flutterPhase,
            nb.opacity,
            sunDir,
            true,
            false
          );
          createdMaterials.push(pMat);

          const holder = new THREE.Group();
          holder.rotation.y = (pIdx / 5) * Math.PI * 2 + 0.35;
          group.add(holder);

          const pMesh = new THREE.Mesh(bokehPetalGeo, pMat);
          const basePos = new THREE.Vector3(0, -0.01, 0.015);
          const baseRot = new THREE.Euler(0.3 + pr1 * 0.14, 0, (pr2 - 0.5) * 0.14, 'YXZ');
          const baseScale = new THREE.Vector3(
            nb.scale * (1.05 + pr1 * 0.18),
            nb.scale * (1.0 + pr2 * 0.18),
            1
          );
          pMesh.position.copy(basePos);
          pMesh.rotation.copy(baseRot);
          pMesh.scale.copy(baseScale);
          holder.add(pMesh);

          const mode = windModes[(idx + pIdx + 1) % windModes.length];
          petals.push({
            holder,
            mesh: pMesh,
            material: pMat,
            uniforms,
            basePos,
            baseRot,
            baseScale,
            growDelay: pIdx * 0.015,
            witherStart: 0.36 + idx * 0.04 + pIdx * 0.035,
            witherDuration: 0.32 + pr2 * 0.14,
            mode,
            liftVel: new THREE.Vector3(
              0.45 + pr1 * 0.65,
              0.38 + pr2 * 0.48,
              (pr2 - 0.5) * 0.28
            ),
            spinVel: new THREE.Vector3(
              (pr1 - 0.5) * 1.4,
              (pr2 - 0.5) * 1.8,
              (pr1 - 0.5) * 1.2
            ),
            eddyAmp: 0.05 + pr1 * 0.06,
            flutterPhase,
            maxOpacity: nb.opacity,
            fadeStart: 0.35,
            fadeEnd: 0.92,
            allowDepthWrite: false,
          });
        }

        nearBokehActors.push({
          group,
          coreSprite,
          coreMat,
          baseX: nb.x,
          baseY: nb.y,
          baseCoreOpacity: nb.opacity * 0.82,
          phase: seedRand(idx + 500) * Math.PI * 2,
          speed: 0.62 + seedRand(idx + 550) * 0.35,
          petals,
        });
      });

      // 6. Wind-Borne Floating Pollen Grains & Meadow Seed Tufts
      const pollenTex = createPollenParticleTexture();
      const seedTex = createSeedTuftTexture();
      createdTextures.push(pollenTex, seedTex);

      for (let i = 0; i < pollenCount; i++) {
        const r1 = seedRand(i + 2000);
        const r2 = seedRand(i + 2100);
        const r3 = seedRand(i + 2200);
        const r4 = seedRand(i + 2300);
        pollenPositions[i * 3] = (r1 - 0.5) * 4.7;
        pollenPositions[i * 3 + 1] = -0.15 + r2 * 1.63;
        pollenPositions[i * 3 + 2] = -1.5 + r3 * 2.88;
        pollenMeta[i * 4] = 0.065 + r4 * 0.085; // base horizontal wind speed
        pollenMeta[i * 4 + 1] = 0.012 + r1 * 0.028; // gentle buoyant rise
        pollenMeta[i * 4 + 2] = r2 * Math.PI * 2; // eddy phase
        pollenMeta[i * 4 + 3] = 0.018 + r3 * 0.032; // vertical eddy amp
      }
      const pollenGeo = new THREE.BufferGeometry();
      pollenPosAttr = new THREE.BufferAttribute(pollenPositions, 3);
      pollenPosAttr.setUsage(THREE.DynamicDrawUsage);
      pollenGeo.setAttribute('position', pollenPosAttr);
      pollenMat = new THREE.PointsMaterial({
        map: pollenTex,
        color: 0xf4cd6a,
        size: 0.032,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        alphaTest: 0.01,
      });
      createdGeometries.push(pollenGeo);
      createdMaterials.push(pollenMat);
      pollenPoints = new THREE.Points(pollenGeo, pollenMat);
      pollenPoints.frustumCulled = false;
      scene.add(pollenPoints);

      for (let i = 0; i < seedCount; i++) {
        const r1 = seedRand(i + 3000);
        const r2 = seedRand(i + 3100);
        const r3 = seedRand(i + 3200);
        const r4 = seedRand(i + 3300);
        seedPositions[i * 3] = (r1 - 0.5) * 4.7;
        seedPositions[i * 3 + 1] = -0.1 + r2 * 1.55;
        seedPositions[i * 3 + 2] = -1.35 + r3 * 2.65;
        seedMeta[i * 4] = 0.09 + r4 * 0.095; // wind drift speed
        seedMeta[i * 4 + 1] = 0.008 + r1 * 0.022; // slight lift
        seedMeta[i * 4 + 2] = r2 * Math.PI * 2; // eddy phase
        seedMeta[i * 4 + 3] = 0.028 + r3 * 0.04; // flutter amplitude
      }
      const seedGeo = new THREE.BufferGeometry();
      seedPosAttr = new THREE.BufferAttribute(seedPositions, 3);
      seedPosAttr.setUsage(THREE.DynamicDrawUsage);
      seedGeo.setAttribute('position', seedPosAttr);
      seedMat = new THREE.PointsMaterial({
        map: seedTex,
        color: 0xfff3d4,
        size: 0.056,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
        alphaTest: 0.01,
      });
      createdGeometries.push(seedGeo);
      createdMaterials.push(seedMat);
      seedPoints = new THREE.Points(seedGeo, seedMat);
      seedPoints.frustumCulled = false;
      scene.add(seedPoints);

      // 6b. Bioluminescent Dusk & Night Fireflies drifting gently across meadow stems
      const fireflyTex = createFireflyTexture();
      createdTextures.push(fireflyTex);
      for (let i = 0; i < fireflyCount; i++) {
        const r1 = seedRand(i + 6100);
        const r2 = seedRand(i + 6200);
        const r3 = seedRand(i + 6300);
        const r4 = seedRand(i + 6400);
        fireflyPositions[i * 3] = (r1 - 0.5) * 4.2;
        fireflyPositions[i * 3 + 1] = -0.2 + r2 * 1.38;
        fireflyPositions[i * 3 + 2] = -1.25 + r3 * 2.45;
        fireflyMeta[i * 4] = (r4 - 0.5) * 0.08;
        fireflyMeta[i * 4 + 1] = 0.008 + r1 * 0.02;
        fireflyMeta[i * 4 + 2] = r2 * Math.PI * 2;
        fireflyMeta[i * 4 + 3] = 0.025 + r3 * 0.035;
      }
      const fireflyGeo = new THREE.BufferGeometry();
      fireflyPosAttr = new THREE.BufferAttribute(fireflyPositions, 3);
      fireflyPosAttr.setUsage(THREE.DynamicDrawUsage);
      fireflyGeo.setAttribute('position', fireflyPosAttr);
      fireflyMat = new THREE.PointsMaterial({
        map: fireflyTex,
        color: 0xe6ff9e,
        size: 0.054,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      createdGeometries.push(fireflyGeo);
      createdMaterials.push(fireflyMat);
      fireflyPoints = new THREE.Points(fireflyGeo, fireflyMat);
      fireflyPoints.frustumCulled = false;
      fireflyPoints.visible = false;
      scene.add(fireflyPoints);

      // 7. 3D Falling Rain Streaks (activated dynamically when live weather reports Rain or Storm)
      for (let i = 0; i < rainCount; i++) {
        const r1 = seedRand(i + 4000);
        const r2 = seedRand(i + 4100);
        const r3 = seedRand(i + 4200);
        const rx = (r1 - 0.5) * 4.8;
        const ry = -0.5 + r2 * 2.25;
        const rz = -1.55 + r3 * 2.85;
        const len = 0.085 + r2 * 0.085;
        const idx6 = i * 6;
        rainPositions[idx6] = rx;
        rainPositions[idx6 + 1] = ry;
        rainPositions[idx6 + 2] = rz;
        rainPositions[idx6 + 3] = rx + 0.015;
        rainPositions[idx6 + 4] = ry + len;
        rainPositions[idx6 + 5] = rz;
        rainMeta[i * 3] = 2.9 + r1 * 1.6;
        rainMeta[i * 3 + 1] = len;
        rainMeta[i * 3 + 2] = rz;
      }
      const rainGeo = new THREE.BufferGeometry();
      rainPosAttr = new THREE.BufferAttribute(rainPositions, 3);
      rainPosAttr.setUsage(THREE.DynamicDrawUsage);
      rainGeo.setAttribute('position', rainPosAttr);
      rainMat = new THREE.LineBasicMaterial({
        color: 0xd9e8f5,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      createdGeometries.push(rainGeo);
      createdMaterials.push(rainMat);
      rainLines = new THREE.LineSegments(rainGeo, rainMat);
      rainLines.frustumCulled = false;
      rainLines.visible = false;
      scene.add(rainLines);

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }
    };

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext | null;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const animatePetalFlight = (
      p: PetalActor,
      elapsed: number,
      scroll: number,
      windImpulse: number,
      inputX: number,
      shakeOsc: number,
      bleach: number,
      nightMix: number,
      sssColor: THREE.Color
    ) => {
      p.uniforms.uTime.value = prefersReduced ? 0 : elapsed;
      p.uniforms.uWind.value = inputX * 0.55 + shakeOsc;
      p.uniforms.uBleach.value = bleach;
      p.uniforms.uNightMix.value = nightMix;
      p.uniforms.uSssColor.value.copy(sssColor);

      // Synchronized Petal Growth & Unfurling Phase (0.0 -> 0.30): swells from cupped bud into full open chalice
      const growT = smoothstep(p.growDelay, p.growDelay + 0.21, scroll);
      p.uniforms.uGrow.value = growT;
      const growScale = 0.5 + growT * 0.56;
      const growCupAngle = (1 - growT) * 0.44;
      const growRadiusScale = 0.6 + growT * 0.4;

      const drift = smoothstep(p.witherStart, p.witherStart + p.witherDuration, scroll);
      const petalFullBloom = smoothstep(0.75, 1.0, growT) * (1 - smoothstep(0.0, 0.24, drift));
      p.uniforms.uFullBloom.value = petalFullBloom;

      if (drift <= 0.001) {
        p.mesh.visible = true;
        p.uniforms.uDrift.value = 0;
        p.uniforms.uCurl.value = (1 - growT) * 0.18;
        p.uniforms.uFlutter.value = 0.56 + growT * 0.22 + windImpulse * 0.35;
        p.material.opacity = p.maxOpacity;
        p.material.depthWrite = p.allowDepthWrite;
        const breathX = prefersReduced ? 0 : Math.sin(elapsed * 1.25 + p.flutterPhase) * 0.026;
        const breathZ = prefersReduced ? 0 : Math.cos(elapsed * 1.45 + p.flutterPhase) * 0.032;
        p.mesh.position.set(p.basePos.x, p.basePos.y, p.basePos.z * growRadiusScale);
        p.mesh.rotation.set(
          p.baseRot.x - growCupAngle + breathX + shakeOsc * 0.055,
          p.baseRot.y,
          p.baseRot.z + breathZ + shakeOsc * 0.055
        );
        p.mesh.scale.set(
          p.baseScale.x * growScale,
          p.baseScale.y * growScale,
          p.baseScale.z
        );
        return;
      }

      if (drift >= 0.995) {
        p.mesh.visible = false;
        return;
      }
      p.mesh.visible = true;

      const curl = smoothstep(p.witherStart, p.witherStart + 0.16, scroll);
      const nextOp = p.maxOpacity * (1 - smoothstep(p.fadeStart, p.fadeEnd, drift));
      const useDepth = p.allowDepthWrite && drift < 0.06 && nextOp > 0.85;
      p.material.depthWrite = useDepth;

      p.uniforms.uDrift.value = drift;
      p.uniforms.uCurl.value = curl;
      p.uniforms.uFlutter.value =
        0.46 + Math.sin(drift * Math.PI) * 0.22 + windImpulse * 0.18;
      p.material.opacity = nextOp;

      let dx = 0;
      let dy = 0;
      const dz = drift * p.liftVel.z;

      if (p.mode === 'updraft') {
        dx = drift * p.liftVel.x + Math.sin(drift * Math.PI * 1.6 + p.flutterPhase) * p.eddyAmp;
        dy = Math.pow(drift, 1.18) * p.liftVel.y;
      } else if (p.mode === 'crossSweep') {
        dx = Math.pow(drift, 0.9) * p.liftVel.x;
        dy = drift * p.liftVel.y + Math.sin(drift * Math.PI) * p.eddyAmp;
      } else if (p.mode === 'dropThenLift') {
        const dropDip = -Math.sin(Math.min(1, drift * 2.2) * Math.PI) * 0.09;
        dx = Math.pow(drift, 1.25) * p.liftVel.x;
        dy = dropDip + Math.pow(drift, 1.6) * p.liftVel.y;
      } else {
        dx = drift * p.liftVel.x + Math.cos(drift * Math.PI * 2.1 + p.flutterPhase) * p.eddyAmp * 1.1;
        dy = drift * p.liftVel.y + Math.sin(drift * Math.PI * 2.1 + p.flutterPhase) * (p.eddyAmp * 0.6);
      }

      p.mesh.position.set(p.basePos.x + dx, p.basePos.y + dy, p.basePos.z + dz);

      p.mesh.rotation.set(
        p.baseRot.x + curl * 0.34 + drift * p.spinVel.x,
        p.baseRot.y + drift * p.spinVel.y,
        p.baseRot.z + drift * p.spinVel.z + shakeOsc * 0.055
      );

      const shrink = growScale * (1 - smoothstep(0.32, 1.0, drift) * 0.4);
      p.mesh.scale.set(
        p.baseScale.x * shrink,
        p.baseScale.y * shrink,
        p.baseScale.z
      );
    };

    let lastReportedPct = -1;
    let lastReportedManual = false;

    const tick = () => {
      if (!isVisible || disposed) return;
      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      const isManual = manualBloomRef.current !== null;
      const targetScroll = isManual ? manualBloomRef.current! * 0.3 : scrollValRef.current;
      smoothedScroll = prefersReduced
        ? targetScroll
        : THREE.MathUtils.damp(smoothedScroll, targetScroll, isManual ? 7.5 : 5.2, delta);

      const currentBloomNorm = isManual
        ? clamp01(smoothedScroll / 0.3)
        : smoothedScroll <= 0.36
          ? clamp01(smoothedScroll / 0.29)
          : Math.max(0, 1 - smoothstep(0.36, 0.72, smoothedScroll));
      const nextPct = Math.round(currentBloomNorm * 100);
      if (nextPct !== lastReportedPct || isManual !== lastReportedManual) {
        lastReportedPct = nextPct;
        lastReportedManual = isManual;
        if (!isManual) {
          setSliderDisplayPct(nextPct);
        }
        onBloomStateChangeRef.current?.({
          isManual,
          bloomAmount: currentBloomNorm,
          isFullBloom: currentBloomNorm >= 0.85,
          scrollPhase: smoothedScroll,
        });
      }

      const ptr = pointerRef.current;
      ptr.vx = THREE.MathUtils.damp(ptr.vx, 0, 5.5, delta);
      ptr.shakeGust = THREE.MathUtils.damp(ptr.shakeGust, 0, 3.2, delta);
      ptr.shakePhase += delta * 9.5;

      const inputX = ptr.active ? ptr.x : ptr.tiltX;
      const inputY = ptr.active ? ptr.y : ptr.tiltY;
      const shakeOsc = Math.sin(ptr.shakePhase) * ptr.shakeGust;

      const targetCamX = baseCamPos.x + inputX * 0.14 + shakeOsc * 0.04;
      const targetCamY = baseCamPos.y - inputY * 0.06 + smoothedScroll * 0.08;
      camParX = THREE.MathUtils.damp(camParX, targetCamX, 5, delta);
      camParY = THREE.MathUtils.damp(camParY, targetCamY, 5, delta);
      camera.position.set(camParX, camParY, baseCamPos.z);
      camera.lookAt(baseLookTarget.x, baseLookTarget.y + smoothedScroll * 0.06, baseLookTarget.z);

      const wState = weatherStateRef.current;
      const tPeriod = timeStateRef.current;
      smoothSunFactor = THREE.MathUtils.damp(smoothSunFactor, wState.sunFactor, 2.8, delta);
      smoothRainFactor = THREE.MathUtils.damp(smoothRainFactor, wState.rainIntensity, 2.8, delta);
      smoothNightFactor = THREE.MathUtils.damp(smoothNightFactor, tPeriod === 'night' ? 1 : 0, 2.5, delta);
      smoothDuskFactor = THREE.MathUtils.damp(smoothDuskFactor, tPeriod === 'dusk' ? 1 : 0, 2.5, delta);
      smoothMorningFactor = THREE.MathUtils.damp(smoothMorningFactor, tPeriod === 'morning' ? 1 : 0, 2.5, delta);

      const weatherWindBias = Math.min(0.24, (wState.windSpeed / 40) * 0.22) * (0.4 + smoothRainFactor * 0.8);

      // Blend target fog color across Time of Day + Live Weather
      blendPeriodColor(
        _workingColorA,
        _fogClearColor,
        _fogMorningColor,
        _fogDuskColor,
        _fogNightColor,
        smoothMorningFactor,
        smoothDuskFactor,
        smoothNightFactor
      );
      if (wState.mood === 'storm') {
        _workingColorB.copy(_fogStormColor).lerp(_fogNightRainColor, smoothNightFactor);
        _workingColorA.lerp(_workingColorB, 0.86);
      } else if (wState.mood === 'rain') {
        _workingColorB.copy(_fogRainColor).lerp(_fogNightRainColor, smoothNightFactor);
        _workingColorA.lerp(_workingColorB, 0.8);
      } else if (wState.mood === 'mist') {
        _workingColorA.lerp(_fogMistColor, 0.72 * (1 - smoothNightFactor * 0.55));
      } else if (wState.mood === 'cloudy') {
        _workingColorA.lerp(_fogCloudyColor, 0.45 * (1 - smoothNightFactor * 0.65));
      }
      sceneFog.color.lerp(_workingColorA, Math.min(1, delta * 3.2));
      sceneFog.near = 3.2 - Math.min(1.0, smoothRainFactor) * 0.75;
      sceneFog.far = 6.8 - Math.min(1.0, smoothRainFactor) * 1.1;

      // Sky & Ground Hemisphere Lighting across Morning / Afternoon / Dusk / Night
      blendPeriodColor(
        _workingColorA,
        _hemiClearSky,
        _hemiMorningSky,
        _hemiDuskSky,
        _hemiNightSky,
        smoothMorningFactor,
        smoothDuskFactor,
        smoothNightFactor
      );
      if (wState.mood === 'storm') _workingColorA.lerp(_hemiStormSky, 0.75 * (1 - smoothNightFactor * 0.4));
      else if (wState.mood === 'rain') _workingColorA.lerp(_hemiRainSky, 0.65 * (1 - smoothNightFactor * 0.4));
      else if (wState.mood === 'cloudy' || wState.mood === 'mist') _workingColorA.lerp(_hemiCloudySky, 0.4 * (1 - smoothNightFactor * 0.5));
      hemiLight.color.lerp(_workingColorA, Math.min(1, delta * 3.2));

      _workingColorB
        .copy(_hemiDayGround)
        .lerp(_hemiDuskGround, smoothDuskFactor)
        .lerp(_hemiNightGround, smoothNightFactor);
      hemiLight.groundColor.lerp(_workingColorB, Math.min(1, delta * 3.2));
      hemiLight.intensity = (0.84 - Math.min(1.0, smoothRainFactor) * 0.16) * (1 - smoothNightFactor * 0.12);

      // Celestial Backlight (Golden Sun vs Silvery Moon)
      blendPeriodColor(
        _workingColorA,
        _sunLightClearCol,
        _sunLightMorningCol,
        _sunLightDuskCol,
        _moonLightNightCol,
        smoothMorningFactor,
        smoothDuskFactor,
        smoothNightFactor
      );
      backSunLight.color.copy(_sunLightRainCol).lerp(_workingColorA, Math.max(0.25 * smoothNightFactor, smoothSunFactor));
      const baseBackIntensity = 0.75 + smoothSunFactor * 1.15;
      backSunLight.intensity = baseBackIntensity * (1 - smoothNightFactor * 0.25);

      _workingColorB
        .copy(_frontFillDayCol)
        .lerp(_frontFillDuskCol, smoothDuskFactor)
        .lerp(_frontFillNightCol, smoothNightFactor);
      frontFillLight.color.copy(_workingColorB);
      frontFillLight.intensity = 0.56 - smoothNightFactor * 0.06;

      // Subtle tone-mapping adjustment so midnight feels atmospheric without turning black
      renderer.toneMappingExposure = 0.98 - smoothNightFactor * 0.12 - smoothDuskFactor * 0.04;

      const scrollGust = Math.sin(smoothedScroll * Math.PI) * 0.11;
      const phase3Bleach = isManual ? 0 : smoothstep(0.62, 0.95, smoothedScroll);
      const phase3Fade = isManual ? 1 : 1 - smoothstep(0.7, 0.98, smoothedScroll);
      const windImpulse = Math.abs(ptr.vx) * 0.25 + ptr.shakeGust * 0.65 + weatherWindBias;

      // Delicate golden full-bloom radiation multiplier (peaks warmly when petals are 100% open before wind drift)
      const meadowFullBloom =
        smoothstep(0.68, 0.96, clamp01(smoothedScroll / 0.28)) *
        (1 - smoothstep(0.32, 0.56, smoothedScroll));
      backSunLight.intensity += meadowFullBloom * 0.09;

      // Celestial altitude gently lowers toward horizon at dusk/morning
      const celestialYOffset = -smoothDuskFactor * 0.28 - smoothMorningFactor * 0.1;

      // Daytime / Morning / Dusk Sun Glow Sprites
      const sunPulse = prefersReduced ? 1 : 0.94 + Math.sin(elapsed * 0.85) * 0.06;
      const sunDayOpacityMask = (1 - smoothNightFactor) * smoothSunFactor * phase3Fade;
      if (sunCoreSprite && sunCoreMat && sunHaloSprite && sunHaloMat) {
        blendPeriodColor(
          _workingColorA,
          _sunCoreDayCol,
          _sunCoreMorningCol,
          _sunCoreDuskCol,
          _sunCoreDayCol,
          smoothMorningFactor,
          smoothDuskFactor,
          smoothNightFactor
        );
        sunCoreMat.color.copy(_workingColorA);
        sunCoreSprite.position.x = 1.52 - inputX * 0.06;
        sunCoreSprite.position.y = 1.32 + celestialYOffset + smoothedScroll * 0.12;
        sunCoreSprite.scale.set(2.4 * sunPulse, 2.0 * sunPulse, 1);
        sunHaloSprite.position.x = 1.18 - inputX * 0.04;
        sunHaloSprite.position.y = 1.08 + celestialYOffset + smoothedScroll * 0.09;
        sunHaloSprite.scale.set(3.8 * (0.97 + (sunPulse - 0.94) * 0.5), 2.8 * (0.97 + (sunPulse - 0.94) * 0.5), 1);
        sunCoreMat.opacity = 0.94 * sunDayOpacityMask;
        sunHaloMat.opacity = 0.64 * sunDayOpacityMask;
        sunCoreSprite.visible = sunCoreMat.opacity > 0.02;
        sunHaloSprite.visible = sunHaloMat.opacity > 0.02;
      }

      // Nocturnal Luminous Moon & Silver Corona
      const nightClearMask = smoothNightFactor * Math.max(0.18, smoothSunFactor) * phase3Fade;
      if (moonSprite && moonMat && moonHaloSprite && moonHaloMat) {
        moonSprite.position.x = 1.44 - inputX * 0.05;
        moonSprite.position.y = 1.24 + smoothedScroll * 0.1;
        moonHaloSprite.position.x = moonSprite.position.x;
        moonHaloSprite.position.y = moonSprite.position.y;
        moonHaloSprite.scale.set(2.7 * sunPulse, 2.5 * sunPulse, 1);
        moonMat.opacity = 0.95 * nightClearMask;
        moonHaloMat.opacity = 0.52 * nightClearMask;
        moonSprite.visible = moonMat.opacity > 0.02;
        moonHaloSprite.visible = moonHaloMat.opacity > 0.02;
      }

      // Twinkling Starfield at Dusk/Night
      if (starPoints && starMat) {
        const starVisibility =
          Math.max(smoothNightFactor, smoothDuskFactor * 0.35) *
          Math.max(0, 1 - smoothRainFactor * 0.85) *
          phase3Fade;
        starUniforms.uTime.value = prefersReduced ? 0 : elapsed;
        starUniforms.uOpacity.value = starVisibility * 0.92;
        starPoints.visible = starUniforms.uOpacity.value > 0.02;
      }

      // Continuously Animated Volumetric Celestial Rays (Golden Sunbeams or Silvery Moonbeams)
      const nightBeamScale = 1 - smoothNightFactor * 0.38;
      const rayFade = phase3Fade * smoothSunFactor * nightBeamScale;
      blendPeriodColor(
        _workingColorA,
        _rayAfternoonCol,
        _rayMorningCol,
        _rayDuskCol,
        _rayNightCol,
        smoothMorningFactor,
        smoothDuskFactor,
        smoothNightFactor
      );
      sunRayGroup.position.x = 1.54 - inputX * 0.08 + (prefersReduced ? 0 : Math.sin(elapsed * 0.28) * 0.04);
      sunRayGroup.position.y = 1.38 + celestialYOffset + smoothedScroll * 0.11;
      sunRayGroup.visible = rayFade > 0.02;
      for (let i = 0; i < sunRayUniforms.length; i++) {
        sunRayUniforms[i].uTime.value = prefersReduced ? 0 : elapsed;
        sunRayUniforms[i].uFade.value = rayFade;
        sunRayUniforms[i].uRayColor.value.copy(_workingColorA);
        if (!prefersReduced && sunRayActors[i]) {
          const actor = sunRayActors[i];
          actor.mesh.rotation.z =
            actor.baseAngle + Math.sin(elapsed * 0.42 + actor.seed) * 0.032 + inputX * 0.025;
        }
      }

      // Update instanced meadow grass & lush turf clusters across Time of Day
      if (grassMesh && grassMat) {
        grassUniforms.uTime.value = prefersReduced ? 0 : elapsed;
        grassUniforms.uWind.value = inputX * 0.42 + shakeOsc * 0.65 + scrollGust * 0.5 + weatherWindBias * 1.4;
        grassUniforms.uScroll.value = smoothedScroll;
        grassUniforms.uBleach.value = phase3Bleach;
        grassMat.color
          .copy(_grassDayColor)
          .lerp(_grassDuskColor, smoothDuskFactor * 0.7)
          .lerp(_grassNightColor, smoothNightFactor);
        grassMat.opacity = 0.84 * phase3Fade;
        const showGrass = phase3Fade > 0.02;
        grassMesh.visible = showGrass;
        if (tuftMesh) tuftMesh.visible = showGrass;
      }

      // Update nodding fuzzy buds
      budActors.forEach((b) => {
        const cursorProximity =
          ptr.active ? Math.exp(-Math.pow(b.xBias - inputX * 1.45, 2) * 1.5) : 0;
        const ambientBudSway = prefersReduced
          ? 0
          : Math.sin(elapsed * b.speed * 1.15 + b.phase) * 0.068 +
            Math.sin(elapsed * b.speed * 2.2 + b.phase * 1.6) * 0.018;
        const swayZ =
          ambientBudSway -
          scrollGust -
          inputX * 0.045 -
          cursorProximity * ptr.vx * 0.2 -
          shakeOsc * 0.12;
        b.pivot.rotation.z = THREE.MathUtils.damp(b.pivot.rotation.z, swayZ, 6, delta);
        b.pivot.position.y = b.baseY + smoothedScroll * (b.baseZ < -0.4 ? 0.08 : -0.02);

        _workingColorA.copy(_stemGreenBase).lerp(_stemNightBase, smoothNightFactor);
        b.stemMat.color.copy(_workingColorA).lerp(_creamMistColor, phase3Bleach * 0.85);
        b.stemMat.opacity = 0.9 * phase3Fade;

        _workingColorA.copy(_budCalyxBase).lerp(_budCalyxNight, smoothNightFactor);
        b.calyxMat.color.copy(_workingColorA).lerp(_creamMistColor, phase3Bleach * 0.85);
        b.calyxMat.opacity = 0.95 * phase3Fade;

        _workingColorA.copy(_budSeamBase).lerp(_budSeamNight, smoothNightFactor);
        b.seamMat.color.copy(_workingColorA).lerp(_creamMistColor, phase3Bleach * 0.85);
        b.seamMat.opacity = 0.95 * phase3Fade;
        b.pivot.visible = phase3Fade > 0.02;
      });

      // Target SSS rim glow color for petals
      _workingColorB
        .copy(_sssDayCol)
        .lerp(_sssDuskCol, smoothDuskFactor)
        .lerp(_sssNightCol, smoothNightFactor);

      // Foreground blurred flowers shift faster downward/outward for strong foreground parallax
      const nearCoreFade = 1 - smoothstep(0.32, 0.68, smoothedScroll);
      nearBokehActors.forEach((nb) => {
        const scrollShiftY = -smoothedScroll * 0.28;
        const scrollShiftX = (nb.baseX < 0 ? -1 : 1) * smoothedScroll * 0.12;
        nb.group.position.x =
          nb.baseX +
          scrollShiftX +
          (prefersReduced ? 0 : Math.sin(elapsed * nb.speed * 1.15 + nb.phase) * 0.046) -
          inputX * 0.09 +
          shakeOsc * 0.06;
        nb.group.position.y =
          nb.baseY +
          scrollShiftY +
          (prefersReduced ? 0 : Math.cos(elapsed * nb.speed * 0.92 + nb.phase) * 0.024);

        _workingColorA.copy(_bokehCoralCol).lerp(_bokehGoldCol, meadowFullBloom * 0.28);
        nb.coreMat.color.copy(_workingColorA);
        nb.coreMat.opacity =
          nb.baseCoreOpacity *
          nearCoreFade *
          (1 - smoothNightFactor * 0.22) *
          (1 + meadowFullBloom * 0.1);
        nb.coreSprite.visible = nb.coreMat.opacity > 0.02;

        nb.petals.forEach((p) =>
          animatePetalFlight(
            p,
            elapsed,
            smoothedScroll,
            windImpulse,
            inputX,
            shakeOsc,
            phase3Bleach,
            smoothNightFactor,
            _workingColorB
          )
        );
      });

      // Background blurred & focal flowers: stems subtly elongate during growth phase, then sway & release petals
      const stemGrowScaleY = 0.92 + smoothstep(0.0, 0.22, smoothedScroll) * 0.08;
      stemActors.forEach((actor) => {
        const cursorProximity =
          ptr.active ? Math.exp(-Math.pow(actor.xBias - inputX * 1.45, 2) * 1.5) : 0;
        const ambientStemZ = prefersReduced
          ? 0
          : Math.sin(elapsed * actor.speed * 1.15 + actor.phase) * 0.064 +
            Math.sin(elapsed * actor.speed * 2.35 + actor.phase * 1.7) * 0.018;
        const ambientStemX = prefersReduced
          ? 0
          : Math.cos(elapsed * actor.speed * 0.95 + actor.phase) * 0.034;
        const swayZ =
          ambientStemZ -
          scrollGust -
          inputX * 0.045 -
          cursorProximity * (ptr.vx * 0.22 + inputX * 0.045) -
          shakeOsc * 0.12;
        const swayX =
          ambientStemX +
          inputY * 0.032 +
          shakeOsc * 0.04;

        actor.pivot.rotation.z = THREE.MathUtils.damp(actor.pivot.rotation.z, swayZ, 6, delta);
        actor.pivot.rotation.x = THREE.MathUtils.damp(actor.pivot.rotation.x, swayX, 6, delta);
        actor.pivot.scale.y = stemGrowScaleY;

        if (actor.isFarBokeh) {
          const depthFactor = Math.abs(actor.baseZ) * 0.095;
          actor.pivot.position.y = actor.baseY + smoothedScroll * depthFactor;
          actor.pivot.position.x =
            actor.baseX - smoothedScroll * 0.055 + inputX * 0.04;
        } else {
          actor.pivot.position.y = actor.baseY - smoothedScroll * 0.045;
          actor.pivot.position.x = actor.baseX;
        }

        const podFade = actor.isFarBokeh
          ? 1 - smoothstep(0.5, 0.92, smoothedScroll)
          : phase3Fade;

        const baseStem = actor.isFarBokeh ? _stemBokehBase : _stemGreenBase;
        const nightStem = actor.isFarBokeh ? _stemBokehNight : _stemNightBase;
        const basePod = actor.isFarBokeh ? _podBokehBase : _podGreenBase;
        const nightPod = actor.isFarBokeh ? _podBokehNight : _podNightBase;

        _workingColorA.copy(baseStem).lerp(nightStem, smoothNightFactor);
        actor.stemMat.color.copy(_workingColorA).lerp(_creamMistColor, phase3Bleach * 0.86);
        actor.stemMat.opacity = (actor.isFarBokeh ? actor.baseOpacity * 0.72 : 0.96) * podFade;

        _workingColorA.copy(basePod).lerp(nightPod, smoothNightFactor);
        actor.podMat.color.copy(_workingColorA).lerp(_creamMistColor, phase3Bleach * 0.84);
        actor.podMat.opacity = actor.baseOpacity * podFade;

        actor.crownMat.color.copy(_crownBase).lerp(_creamMistColor, phase3Bleach * 0.86);
        actor.crownMat.opacity = (actor.isFarBokeh ? actor.baseOpacity * 0.65 : 0.96) * podFade;

        actor.filamentMat.color.copy(_filamentBase).lerp(_creamMistColor, phase3Bleach * 0.88);
        actor.filamentMat.opacity = (actor.isFarBokeh ? actor.baseOpacity * 0.55 : 0.92) * podFade;

        _workingColorA.copy(_antherBase).lerp(_creamMistColor, phase3Bleach * 0.88);
        actor.antherMat.color.copy(_workingColorA);
        actor.antherMat.emissive.copy(_antherBaseEmissive).lerp(_antherGoldEmissive, meadowFullBloom * 0.75);
        actor.antherMat.emissiveIntensity = 0.35 + meadowFullBloom * 0.52;
        actor.antherMat.opacity = (actor.isFarBokeh ? actor.baseOpacity * 0.55 : 0.95) * podFade;

        if (actor.haloMat) {
          actor.haloMat.opacity = actor.baseOpacity * 0.68 * nearCoreFade * (1 - smoothNightFactor * 0.28);
        }

        if (actor.glowMat && actor.glowSprite) {
          const bloomGlowGrow = 0.74 + smoothstep(0.0, 0.25, smoothedScroll) * 0.26;
          const timeGlowBoost = 0.12 + smoothDuskFactor * 0.12 + smoothNightFactor * 0.24;
          const breath = prefersReduced ? 1 : 0.94 + Math.sin(elapsed * 1.45 + actor.phase) * 0.06;
          const glowFade = podFade * (1 - smoothstep(0.42, 0.78, smoothedScroll)) * (1 - meadowFullBloom * 0.35);
          const baseScale = actor.isFarBokeh ? 0.38 : 0.34;
          actor.glowSprite.scale.set(
            baseScale * bloomGlowGrow * breath,
            baseScale * 0.9 * bloomGlowGrow * breath,
            1
          );
          actor.glowMat.opacity =
            (actor.isFarBokeh ? 0.52 : 0.85) * timeGlowBoost * bloomGlowGrow * breath * glowFade;
          actor.glowSprite.visible = actor.glowMat.opacity > 0.012;
        }

        // Gentle golden radiating halo + subtle rays when fully bloomed
        if (actor.goldGlowMat && actor.goldGlowSprite && actor.goldRayMat && actor.goldRaySprite) {
          const goldPulse = prefersReduced ? 1 : 0.93 + Math.sin(elapsed * 2.15 + actor.phase) * 0.07;
          const rayPulse = prefersReduced ? 1 : 0.94 + Math.cos(elapsed * 1.65 + actor.phase) * 0.06;
          const bokehScale = actor.isFarBokeh ? 0.48 : 1.0;
          const goldOp = meadowFullBloom * podFade * bokehScale;

          const coreSz = (actor.isFarBokeh ? 0.36 : 0.44) * (0.85 + meadowFullBloom * 0.2) * goldPulse;
          actor.goldGlowSprite.scale.set(coreSz, coreSz * 0.92, 1);
          actor.goldGlowMat.opacity = (0.15 + smoothNightFactor * 0.09) * goldOp * goldPulse;
          actor.goldGlowSprite.visible = actor.goldGlowMat.opacity > 0.01;

          const raySz = (actor.isFarBokeh ? 0.48 : 0.62) * (0.86 + meadowFullBloom * 0.22) * rayPulse;
          actor.goldRaySprite.scale.set(raySz, raySz, 1);
          actor.goldRayMat.rotation = (prefersReduced ? 0 : elapsed * 0.14) + actor.phase;
          actor.goldRayMat.opacity = (0.14 + smoothNightFactor * 0.08) * goldOp * rayPulse;
          actor.goldRaySprite.visible = actor.goldRayMat.opacity > 0.01;
        }

        actor.pivot.visible = podFade > 0.02;

        actor.petals.forEach((p) =>
          animatePetalFlight(
            p,
            elapsed,
            smoothedScroll,
            windImpulse,
            inputX,
            shakeOsc,
            phase3Bleach,
            smoothNightFactor,
            _workingColorB
          )
        );
      });

      // Update wind-borne floating pollen & drifting seed tufts (gently dimmed at night)
      if (pollenPoints && pollenMat && pollenPosAttr) {
        if (!prefersReduced) {
          const windX = 0.08 + inputX * 0.28 + ptr.vx * 0.14 + shakeOsc * 0.48;
          const updraftY = smoothedScroll * 0.62;
          for (let i = 0; i < pollenCount; i++) {
            const i3 = i * 3;
            const i4 = i * 4;
            const vxBase = pollenMeta[i4];
            const vyBase = pollenMeta[i4 + 1];
            const phase = pollenMeta[i4 + 2];
            const amp = pollenMeta[i4 + 3];

            let px = pollenPositions[i3] + (vxBase + windX) * delta;
            let py =
              pollenPositions[i3 + 1] +
              (vyBase + updraftY + Math.sin(elapsed * 1.45 + phase) * amp) * delta;
            const pz =
              pollenPositions[i3 + 2] + Math.cos(elapsed * 0.9 + phase) * 0.015 * delta;

            if (px > 2.35) px -= 4.7;
            else if (px < -2.35) px += 4.7;
            if (py > 1.48) py -= 1.63;
            else if (py < -0.15) py += 1.63;

            pollenPositions[i3] = px;
            pollenPositions[i3 + 1] = py;
            pollenPositions[i3 + 2] = pz;
          }
          pollenPosAttr.needsUpdate = true;
        }
        const pollenWeatherDim = Math.max(0.18, 1 - smoothRainFactor * 0.78);
        pollenMat.opacity = 0.72 * pollenWeatherDim * (1 - smoothNightFactor * 0.62) * phase3Fade;
        pollenPoints.visible = phase3Fade > 0.04 && pollenMat.opacity > 0.04;
      }

      if (seedPoints && seedMat && seedPosAttr) {
        if (!prefersReduced) {
          const windX = 0.11 + inputX * 0.36 + ptr.vx * 0.18 + shakeOsc * 0.56;
          const updraftY = smoothedScroll * 0.74;
          for (let i = 0; i < seedCount; i++) {
            const i3 = i * 3;
            const i4 = i * 4;
            const vxBase = seedMeta[i4];
            const vyBase = seedMeta[i4 + 1];
            const phase = seedMeta[i4 + 2];
            const amp = seedMeta[i4 + 3];

            let sx = seedPositions[i3] + (vxBase + windX) * delta;
            let sy =
              seedPositions[i3 + 1] +
              (vyBase + updraftY + Math.sin(elapsed * 1.15 + phase) * amp) * delta;
            const sz =
              seedPositions[i3 + 2] + Math.sin(elapsed * 0.72 + phase) * 0.02 * delta;

            if (sx > 2.35) sx -= 4.7;
            else if (sx < -2.35) sx += 4.7;
            if (sy > 1.48) sy -= 1.63;
            else if (sy < -0.15) sy += 1.63;

            seedPositions[i3] = sx;
            seedPositions[i3 + 1] = sy;
            seedPositions[i3 + 2] = sz;
          }
          seedPosAttr.needsUpdate = true;
        }
        const seedWeatherDim = Math.max(0.15, 1 - smoothRainFactor * 0.8);
        seedMat.opacity = 0.62 * seedWeatherDim * (1 - smoothNightFactor * 0.45) * phase3Fade;
        seedPoints.visible = phase3Fade > 0.04 && seedMat.opacity > 0.04;
      }

      // Bioluminescent Fireflies floating in Dusk & Night
      if (fireflyPoints && fireflyMat && fireflyPosAttr) {
        const fireflyPresence = Math.max(smoothNightFactor, smoothDuskFactor * 0.42);
        const fireflyOp =
          fireflyPresence * Math.max(0.15, 1 - smoothRainFactor * 0.78) * phase3Fade;
        fireflyPoints.visible = fireflyOp > 0.03;
        if (fireflyPoints.visible) {
          fireflyMat.opacity =
            (0.68 + (prefersReduced ? 0 : Math.sin(elapsed * 2.1) * 0.18)) * fireflyOp;
          if (!prefersReduced) {
            const windX = inputX * 0.14 + shakeOsc * 0.25;
            for (let i = 0; i < fireflyCount; i++) {
              const i3 = i * 3;
              const i4 = i * 4;
              const vx = fireflyMeta[i4];
              const vy = fireflyMeta[i4 + 1];
              const phase = fireflyMeta[i4 + 2];
              const amp = fireflyMeta[i4 + 3];

              let fx = fireflyPositions[i3] + (vx + Math.sin(elapsed * 0.65 + phase) * 0.04 + windX) * delta;
              let fy = fireflyPositions[i3 + 1] + (vy + Math.cos(elapsed * 1.1 + phase) * amp) * delta;
              if (fx > 2.1) fx -= 4.2;
              else if (fx < -2.1) fx += 4.2;
              if (fy > 1.18) fy -= 1.38;
              else if (fy < -0.2) fy += 1.38;

              fireflyPositions[i3] = fx;
              fireflyPositions[i3 + 1] = fy;
            }
            fireflyPosAttr.needsUpdate = true;
          }
        }
      }

      // Update 3D falling rain streaks when raining (tinted silvery blue at night)
      if (rainLines && rainMat && rainPosAttr) {
        const activeRain = smoothRainFactor > 0.03 && phase3Fade > 0.03;
        rainLines.visible = activeRain;
        if (activeRain) {
          rainMat.color.copy(_rainDayCol).lerp(_rainNightCol, smoothNightFactor);
          rainMat.opacity = Math.min(0.68, (0.48 + smoothNightFactor * 0.14) * smoothRainFactor) * phase3Fade;
          if (!prefersReduced) {
            const rainWindX = -(0.36 + weatherWindBias * 2.4) + inputX * 0.42 + shakeOsc * 0.65;
            const speedBoost = 1.0 + smoothRainFactor * 0.32;
            const activeCount = Math.min(rainCount, Math.round(rainCount * Math.min(1, smoothRainFactor / 0.85)));
            for (let i = 0; i < rainCount; i++) {
              const i6 = i * 6;
              if (i >= activeCount) {
                rainPositions[i6 + 1] = 10;
                rainPositions[i6 + 4] = 10;
                continue;
              }
              const i3 = i * 3;
              const vy = rainMeta[i3] * speedBoost;
              const len = rainMeta[i3 + 1];
              let rx = rainPositions[i6] + rainWindX * delta;
              let ry = rainPositions[i6 + 1] - vy * delta;
              if (ry < -0.58) {
                ry += 2.3;
                rx = ((i * 0.6180339) % 1 - 0.5) * 4.8;
              }
              if (rx > 2.45) rx -= 4.9;
              else if (rx < -2.45) rx += 4.9;

              const tiltX = -rainWindX * 0.034;
              rainPositions[i6] = rx;
              rainPositions[i6 + 1] = ry;
              rainPositions[i6 + 3] = rx + tiltX;
              rainPositions[i6 + 4] = ry + len;
            }
            rainPosAttr.needsUpdate = true;
          }
        }
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    createHeroPoppyTextures(renderer.capabilities.getMaxAnisotropy())
      .then((textures) => {
        if (disposed) {
          textures.dispose();
          return;
        }
        loadedTextures = textures;
        buildScene(textures);
        startLoop();
      })
      .catch((err) => {
        console.error('Failed to initialize botanical hero scene:', err);
      });

    const onContextLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
    };
    const onContextRestored = () => {
      if (!disposed && loadedTextures) {
        clock.getDelta();
        startLoop();
      }
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      const ptr = pointerRef.current;
      ptr.vx = THREE.MathUtils.clamp((nx - ptr.x) * 8.5, -1.6, 1.6);
      ptr.x = nx;
      ptr.y = ny;
      ptr.active = true;
    };

    const onPointerLeave = () => {
      pointerRef.current.active = false;
    };

    let lastTouchX = 0;
    const onTouchMove = (e: TouchEvent) => {
      if (!e.touches.length) return;
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const t = e.touches[0];
      const nx = ((t.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((t.clientY - rect.top) / rect.height) * 2 - 1;
      const ptr = pointerRef.current;
      ptr.vx = THREE.MathUtils.clamp((nx - lastTouchX) * 6, -1.6, 1.6);
      lastTouchX = nx;
      ptr.x = nx;
      ptr.y = ny;
      ptr.active = true;
    };

    const onDeviceOrientation = (e: DeviceOrientationEvent) => {
      if (e.gamma === null && e.beta === null) return;
      pointerRef.current.tiltX = THREE.MathUtils.clamp((e.gamma ?? 0) / 28, -1, 1);
      pointerRef.current.tiltY = THREE.MathUtils.clamp(((e.beta ?? 35) - 35) / 35, -1, 1);
    };

    let lastShakeTime = 0;
    const onDeviceMotion = (e: DeviceMotionEvent) => {
      const acc = e.acceleration ?? e.accelerationIncludingGravity;
      if (!acc) return;
      const mag = Math.hypot(acc.x ?? 0, acc.y ?? 0, acc.z ?? 0);
      const threshold = e.acceleration ? 9.5 : 17.5;
      const now = performance.now();
      if (mag > threshold && now - lastShakeTime > 120) {
        lastShakeTime = now;
        pointerRef.current.shakeGust = Math.min(1.5, pointerRef.current.shakeGust + 0.75);
      }
    };

    const onResize = () => {
      const w = container.clientWidth || 1280;
      const h = container.clientHeight || 640;
      updateCameraFraming(w, h);
      renderer.setSize(w, h);
    };

    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries[0]?.isIntersecting ?? true;
        if (visible && !isVisible) {
          isVisible = true;
          clock.getDelta();
          startLoop();
        } else {
          isVisible = visible;
        }
      },
      { rootMargin: '80px 0px 80px 0px', threshold: 0 }
    );
    io.observe(container);

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    container.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('deviceorientation', onDeviceOrientation, { passive: true });
    window.addEventListener('devicemotion', onDeviceMotion, { passive: true });
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      io.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      window.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('deviceorientation', onDeviceOrientation);
      window.removeEventListener('devicemotion', onDeviceMotion);
      window.removeEventListener('resize', onResize);

      budDisposables.forEach((d) => d());
      pistilGeos?.dispose();
      loadedTextures?.dispose();
      createdTextures.forEach((t) => t.dispose());
      createdGeometries.forEach((g) => g.dispose());
      createdMaterials.forEach((m) => m.dispose());
      envRT.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const { mood } = getWeatherMood(weather);
  const isRainy = mood === 'rain' || mood === 'storm';
  const isNight = timePeriod === 'night';
  const isDusk = timePeriod === 'dusk';
  const isMorning = timePeriod === 'morning';

  const getSkyGradient = () => {
    if (isNight) {
      if (mood === 'storm') return 'linear-gradient(180deg, #050812 0%, #0d1524 42%, #182336 78%, #253042 100%)';
      if (mood === 'rain') return 'linear-gradient(180deg, #070c18 0%, #101a2e 42%, #1b2942 78%, #2a3952 100%)';
      if (mood === 'cloudy' || mood === 'mist') return 'linear-gradient(180deg, #0b1326 0%, #14223d 42%, #203152 78%, #2e3f5e 100%)';
      return 'linear-gradient(180deg, #060b1a 0%, #0d1a36 38%, #182c54 74%, #283f66 100%)';
    }
    if (isDusk) {
      if (mood === 'storm' || mood === 'rain') return 'linear-gradient(180deg, #434f68 0%, #6b7488 42%, #9296a2 76%, #bec4cc 100%)';
      if (mood === 'cloudy' || mood === 'mist') return 'linear-gradient(180deg, #5c6887 0%, #8f859b 40%, #c6a096 76%, #e7d6cc 100%)';
      return 'linear-gradient(180deg, #475986 0%, #967796 38%, #df9472 74%, #f4ccb0 100%)';
    }
    if (isMorning) {
      if (mood === 'storm' || mood === 'rain') return 'linear-gradient(180deg, #5e758c 0%, #8198ad 40%, #aebfc9 76%, #dae1e5 100%)';
      if (mood === 'cloudy' || mood === 'mist') return 'linear-gradient(180deg, #9cb8cf 0%, #c2d6e5 38%, #e3ebf0 76%, #f3f3ed 100%)';
      return 'linear-gradient(180deg, #7db6e8 0%, #b8dcf7 38%, #e5f1f7 76%, #f6f4ec 100%)';
    }
    // Afternoon
    if (mood === 'storm') return 'linear-gradient(180deg, #546577 0%, #748799 40%, #9fb0bf 76%, #cdd6dc 100%)';
    if (mood === 'rain') return 'linear-gradient(180deg, #687f96 0%, #899fb4 40%, #b4c4d1 76%, #dce3e7 100%)';
    if (mood === 'mist') return 'linear-gradient(180deg, #b6c4cf 0%, #cdd8df 40%, #e4e9ec 76%, #f0f1ed 100%)';
    if (mood === 'cloudy') return 'linear-gradient(180deg, #9cb8d1 0%, #bed1e2 38%, #dfe7ef 76%, #f2f3ee 100%)';
    return 'linear-gradient(180deg, #84bce9 0%, #b5d8f6 38%, #dcecf8 76%, #f4f5ef 100%)';
  };

  return (
    <div
      className="absolute inset-0 pointer-events-none overflow-hidden transition-colors duration-1000"
      style={{ backgroundColor: isNight ? '#0a1428' : isDusk ? '#756f8e' : '#d2e7f7' }}
    >
      {/* Dynamic Time-of-Day & Live Weather Sky Backdrop */}
      <div
        className="absolute inset-0 transition-all duration-1000"
        style={{ background: getSkyGradient() }}
      />
      <div
        ref={mountRef}
        className="absolute inset-0 w-full h-full pointer-events-auto"
        aria-hidden="true"
      />
      {/* Subtle sunlit/moonlit horizon feathering keeping bottom left & right grass lively and visible */}
      <div
        className="absolute inset-x-0 bottom-0 h-[8%] pointer-events-none transition-all duration-700"
        style={{
          background: isNight
            ? 'linear-gradient(to top, rgba(16,27,48,0.68) 0%, rgba(16,27,48,0.22) 55%, rgba(16,27,48,0) 100%)'
            : isRainy
              ? 'linear-gradient(to top, rgba(214,222,228,0.52) 0%, rgba(214,222,228,0.16) 55%, rgba(214,222,228,0) 100%)'
              : isDusk
                ? 'linear-gradient(to top, rgba(242,208,184,0.54) 0%, rgba(242,208,184,0.18) 55%, rgba(242,208,184,0) 100%)'
                : 'linear-gradient(to top, rgba(244,245,239,0.56) 0%, rgba(244,245,239,0.18) 55%, rgba(244,245,239,0) 100%)',
        }}
      />
      {/* Vertical Transparent Glassmorphic Bloom Unfurl Side Dock */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        className={`absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-20 transition-all duration-300 ${
          hudHiddenByMist ? 'opacity-0 pointer-events-none translate-x-2' : 'opacity-100 pointer-events-auto translate-x-0'
        }`}
      >
        <div
          className={`flex flex-col items-center gap-2.5 rounded-2xl px-2.5 py-3.5 backdrop-blur-xl border transition-colors duration-500 ${
            isNight
              ? 'bg-[#0C1427]/36 border-white/28 text-[#F8F5EE] shadow-[0_12px_36px_rgba(0,0,0,0.3),inset_0_1px_0_rgba(255,255,255,0.22)]'
              : 'bg-white/28 border-white/55 text-[#1A1916] shadow-[0_12px_36px_rgba(20,24,28,0.12),inset_0_1px_0_rgba(255,255,255,0.72)]'
          }`}
        >
          <div className="flex flex-col items-center gap-0.5 select-none">
            <Sparkles
              className={`w-3.5 h-3.5 shrink-0 transition-colors ${
                sliderDisplayPct >= 85
                  ? 'text-[#E8A525]'
                  : isNight
                    ? 'text-[#F07565]'
                    : 'text-[#C43C32]'
              }`}
            />
            <span
              className={`text-[11px] font-mono font-semibold tabular-nums ${
                sliderDisplayPct >= 85
                  ? isNight
                    ? 'text-[#F7C95C]'
                    : 'text-[#A66909]'
                  : isNight
                    ? 'text-[#F8F5EE]'
                    : 'text-[#1A1916]'
              }`}
            >
              {sliderDisplayPct}%
            </span>
          </div>

          <div className="relative w-7 h-36 sm:h-44 flex items-center justify-center">
            <input
              id="hero-bloom-unfurl-slider"
              type="range"
              min={0}
              max={100}
              step={1}
              value={sliderDisplayPct}
              aria-label="Adjust flower bloom unfurl"
              onChange={(e) => handleManualSliderChange(Number(e.target.value))}
              className="w-36 sm:w-44 h-1.5 -rotate-90 origin-center rounded-full appearance-none cursor-pointer touch-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C43C32]"
              style={{
                background:
                  sliderDisplayPct >= 85
                    ? `linear-gradient(90deg, #E8A525 ${sliderDisplayPct}%, ${
                        isNight ? 'rgba(255,255,255,0.28)' : 'rgba(26,25,22,0.18)'
                      } ${sliderDisplayPct}%)`
                    : `linear-gradient(90deg, ${isNight ? '#F07565' : '#C43C32'} ${sliderDisplayPct}%, ${
                        isNight ? 'rgba(255,255,255,0.28)' : 'rgba(26,25,22,0.18)'
                      } ${sliderDisplayPct}%)`,
                accentColor: sliderDisplayPct >= 85 ? '#E8A525' : '#C43C32',
              }}
            />
          </div>

          {manualBloom !== null ? (
            <button
              type="button"
              onClick={handleSyncToScroll}
              aria-label="Sync Bloom Unfurl with scroll"
              title="Sync Scroll"
              className={`inline-flex flex-col items-center gap-0.5 px-1.5 py-1 rounded-lg text-[10px] font-medium transition-colors cursor-pointer ${
                isNight
                  ? 'bg-white/15 hover:bg-white/25 text-[#F8F5EE]'
                  : 'bg-white/45 hover:bg-white/70 text-[#1A1916]'
              }`}
            >
              <RotateCcw className="w-3 h-3" />
              <span>Sync</span>
            </button>
          ) : (
            <span
              className={`text-[10px] font-medium select-none ${
                sliderDisplayPct >= 85
                  ? isNight
                    ? 'text-[#F7C95C]'
                    : 'text-[#A66909]'
                  : isNight
                    ? 'text-[#DCE4F2]'
                    : 'text-[#3F3B34]'
              }`}
            >
              Bloom
            </span>
          )}
        </div>
      </div>

      {/* Phase 3 scroll atmospheric mist veil fading effortlessly into #F7F5F0 */}
      <div
        ref={mistVeilRef}
        className="absolute inset-0 pointer-events-none transition-opacity duration-150"
        style={{
          opacity: 0,
          background:
            'linear-gradient(180deg, rgba(242,246,249,0.88) 0%, rgba(247,245,240,0.96) 55%, #F7F5F0 100%)',
        }}
      />
    </div>
  );
}

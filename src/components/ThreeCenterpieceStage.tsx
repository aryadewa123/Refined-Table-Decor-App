import { ChangeEvent, FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  EyeOff,
  Flame,
  Flower2,
  Grid3X3,
  ImagePlus,
  Layers,
  Loader2,
  Maximize2,
  Minimize2,
  Move,
  Plus,
  RotateCcw,
  Ruler,
  Sparkles,
  Trash2,
  Upload,
  Wind,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BouquetFlowerType,
  BouquetVesselStyle,
  CustomBouquetSpec,
  FlowerAuthenticity,
  GeneratedDecorAssetSpec,
} from '../types';
import { buildDecorAssetGroup, disposeDecorGroup } from '../utils/procedural3DBuilder';
import {
  createBotanicalTextureSet,
  createPoppyBudGroup,
  createRadialContactShadowTexture,
  createSculptedPoppyPetalGeometry,
  createSeedPodGeometry,
  createSeedPodReceptacle,
  createSharedReceptacleGeometries,
} from '../utils/botanical3DFactory';
import {
  BUILTIN_TABLE_LAYERS,
  BuiltinLayerKey,
  DEFAULT_LAYER_VISIBILITY,
  REALISM_PROMPT_PRESETS,
  SANDBOX_CATALOG_ITEMS,
  SandboxCatalogTemplate,
} from '../data/sandboxCatalog';
import { ATELIER_EASE } from './MotionPrimitives';

type PalettePreset = 'poppy' | 'chamomile' | 'cosmos';
type CameraPreset = 'centerpiece' | 'overhead' | 'candlelight' | 'table';
type SandboxTab = 'items' | 'picture';

interface ThreeCenterpieceStageProps {
  onSelectZoneFromPreset?: (zoneName: string) => void;
  onSandboxOpenChange?: (open: boolean) => void;
  persistedAssets?: GeneratedDecorAssetSpec[];
  onSaveAsset?: (asset: GeneratedDecorAssetSpec) => void;
  onRemoveAsset?: (assetId: string) => void;
  onCaptureBriefSnapshot?: (dataUrl: string) => void;
}

interface StudioLookSpec {
  title: string;
  artDirectionNote: string;
  backgroundHex: string;
  exposure: number;
  keyColorHex: string;
  keyIntensity: number;
  keyX: number;
  keyY: number;
  keyZ: number;
  hemiSkyHex: string;
  hemiGroundHex: string;
  hemiIntensity: number;
  rimColorHex: string;
  rimIntensity: number;
  candleIntensity: number;
  vignette: number;
  contrastBoost: number;
  warmth: number;
}

const DEFAULT_STUDIO_LOOK: StudioLookSpec = {
  title: 'Atelier Daylight',
  artDirectionNote: 'Balanced three-point daylight highlighting crimson poppy silk and oak grain.',
  backgroundHex: '#F2EFE8',
  exposure: 1.08,
  keyColorHex: '#FFF1DC',
  keyIntensity: 2.05,
  keyX: 4.5,
  keyY: 6.5,
  keyZ: 3.8,
  hemiSkyHex: '#EEF2F7',
  hemiGroundHex: '#9C8E78',
  hemiIntensity: 0.72,
  rimColorHex: '#DBE4F0',
  rimIntensity: 0.85,
  candleIntensity: 1.35,
  vignette: 0.14,
  contrastBoost: 1.04,
  warmth: 0.02,
};

const PALETTE_CONFIGS: Record<
  PalettePreset,
  {
    label: string;
    zoneName: string;
    petalHex: number;
    linenHex: number;
    vesselHex: number;
    swatch: string;
  }
> = {
  poppy: {
    label: 'Scarlet Poppy',
    zoneName: 'Grand Conservatory',
    petalHex: 0xc43c32,
    linenHex: 0xf4f0e8,
    vesselHex: 0xe6e0d4,
    swatch: '#C43C32',
  },
  chamomile: {
    label: 'Oat Chamomile',
    zoneName: 'Courtyard Terrace',
    petalHex: 0xe49d68,
    linenHex: 0xe5dccb,
    vesselHex: 0xb97a57,
    swatch: '#D48C56',
  },
  cosmos: {
    label: 'Travertine Cosmos',
    zoneName: 'Glasshouse Pavilion',
    petalHex: 0xf7f5ef,
    linenHex: 0xcbd0c6,
    vesselHex: 0xd8d6cf,
    swatch: '#8A9383',
  },
};

const CAMERA_PRESETS: Record<
  CameraPreset,
  { label: string; pos: [number, number, number]; target: [number, number, number] }
> = {
  centerpiece: { label: 'Centerpiece', pos: [2.7, 1.95, 3.2], target: [0, 0.68, 0] },
  overhead: { label: 'Overhead', pos: [0.05, 4.2, 1.1], target: [0, 0.35, 0] },
  candlelight: { label: 'Candlelight', pos: [-2.1, 1.3, 2.2], target: [0, 0.8, 0] },
  table: { label: 'Full Table', pos: [3.8, 2.25, 4.0], target: [0, 0.48, 0] },
};

const TABLE_SLOTS: { label: string; x: number; z: number }[] = [
  { label: 'Front Center', x: 0.0, z: 0.34 },
  { label: 'Left Runner', x: -0.46, z: 0.04 },
  { label: 'Right Runner', x: 0.46, z: 0.04 },
  { label: 'Far Left', x: -1.24, z: 0.06 },
  { label: 'Far Right', x: 1.24, z: -0.05 },
  { label: 'Center Table', x: 0.0, z: 0.0 },
];

const TABLE_SIZE_PRESETS = [
  { label: 'Intimate', lengthCm: 180, widthCm: 100 },
  { label: 'Atelier', lengthCm: 340, widthCm: 185 },
  { label: 'Banquet', lengthCm: 450, widthCm: 210 },
];

const BOUQUET_FLOWER_OPTIONS: { id: BouquetFlowerType; label: string }[] = [
  { id: 'poppy', label: 'Iceland Poppy' },
  { id: 'rose', label: 'Garden Rose' },
  { id: 'cosmos', label: 'Wild Cosmos' },
  { id: 'ranunculus', label: 'Ranunculus' },
  { id: 'chamomile', label: 'Chamomile' },
];

const BOUQUET_VESSEL_OPTIONS: {
  id: BouquetVesselStyle;
  label: string;
  finish: GeneratedDecorAssetSpec['materialFinish'];
  widthMeters: number;
  heightMeters: number;
  profilePoints: { r: number; y: number }[];
}[] = [
  {
    id: 'ceramic_urn',
    label: 'Ceramic Urn',
    finish: 'ceramic',
    widthMeters: 0.24,
    heightMeters: 0.26,
    profilePoints: [
      { r: 0.23, y: 0 },
      { r: 0.36, y: 0.3 },
      { r: 0.44, y: 0.62 },
      { r: 0.28, y: 0.85 },
      { r: 0.32, y: 1 },
    ],
  },
  {
    id: 'glass_vase',
    label: 'Glass Vase',
    finish: 'glass',
    widthMeters: 0.19,
    heightMeters: 0.28,
    profilePoints: [
      { r: 0.3, y: 0 },
      { r: 0.34, y: 0.25 },
      { r: 0.27, y: 0.7 },
      { r: 0.33, y: 1 },
    ],
  },
  {
    id: 'stone_bowl',
    label: 'Stone Bowl',
    finish: 'matte_stone',
    widthMeters: 0.28,
    heightMeters: 0.14,
    profilePoints: [
      { r: 0.22, y: 0 },
      { r: 0.26, y: 0.25 },
      { r: 0.44, y: 0.65 },
      { r: 0.48, y: 1 },
    ],
  },
  {
    id: 'linen_wrap',
    label: 'Linen Wrap',
    finish: 'fabric',
    widthMeters: 0.22,
    heightMeters: 0.27,
    profilePoints: [
      { r: 0.12, y: 0 },
      { r: 0.2, y: 0.45 },
      { r: 0.38, y: 1 },
    ],
  },
];

const BOUQUET_COLOR_PRESETS = [
  { label: 'Scarlet & Cream', primary: '#C43C32', accent: '#F4EFE4', vessel: '#E6E0D4' },
  { label: 'Apricot & Ivory', primary: '#E28C5C', accent: '#FAF5EB', vessel: '#C9B8A3' },
  { label: 'White & Sage', primary: '#F8F6F0', accent: '#D9E1D2', vessel: '#D8D6CF' },
  { label: 'Crimson & Blush', primary: '#8F242A', accent: '#F2C5CB', vessel: '#DFD8CC' },
];

export interface BuiltinItemTransform {
  key: string;
  label: string;
  layerKey: BuiltinLayerKey;
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
  defaultX: number;
  defaultZ: number;
}

function createInitialBuiltinTransforms(): Record<string, BuiltinItemTransform> {
  const items: BuiltinItemTransform[] = [
    { key: 'builtin:florals', label: 'Center Poppy Florals', layerKey: 'florals', x: 0, y: 0, z: 0, rotY: 0, scale: 1, defaultX: 0, defaultZ: 0 },
    { key: 'builtin:urn', label: 'Ceramic Centerpiece Urn', layerKey: 'urn', x: 0, y: 0, z: 0, rotY: 0, scale: 1, defaultX: 0, defaultZ: 0 },
    { key: 'builtin:candle-0', label: 'Candle Left Front', layerKey: 'candles', x: -0.78, y: 0, z: 0.12, rotY: 0, scale: 1, defaultX: -0.78, defaultZ: 0.12 },
    { key: 'builtin:candle-1', label: 'Candle Left Back', layerKey: 'candles', x: -0.58, y: 0, z: -0.16, rotY: 0, scale: 1, defaultX: -0.58, defaultZ: -0.16 },
    { key: 'builtin:candle-2', label: 'Candle Right Back', layerKey: 'candles', x: 0.76, y: 0, z: -0.11, rotY: 0, scale: 1, defaultX: 0.76, defaultZ: -0.11 },
    { key: 'builtin:candle-3', label: 'Candle Right Front', layerKey: 'candles', x: 0.57, y: 0, z: 0.17, rotY: 0, scale: 1, defaultX: 0.57, defaultZ: 0.17 },
    { key: 'builtin:setting-0', label: 'Place Setting Front Left', layerKey: 'placeSettings', x: -0.95, y: 0, z: 0.56, rotY: 0, scale: 1, defaultX: -0.95, defaultZ: 0.56 },
    { key: 'builtin:setting-1', label: 'Place Setting Back Left', layerKey: 'placeSettings', x: -0.95, y: 0, z: -0.56, rotY: 0, scale: 1, defaultX: -0.95, defaultZ: -0.56 },
    { key: 'builtin:setting-2', label: 'Place Setting Front Center', layerKey: 'placeSettings', x: 0, y: 0, z: 0.56, rotY: 0, scale: 1, defaultX: 0, defaultZ: 0.56 },
    { key: 'builtin:setting-3', label: 'Place Setting Back Center', layerKey: 'placeSettings', x: 0, y: 0, z: -0.56, rotY: 0, scale: 1, defaultX: 0, defaultZ: -0.56 },
    { key: 'builtin:setting-4', label: 'Place Setting Front Right', layerKey: 'placeSettings', x: 0.95, y: 0, z: 0.56, rotY: 0, scale: 1, defaultX: 0.95, defaultZ: 0.56 },
    { key: 'builtin:setting-5', label: 'Place Setting Back Right', layerKey: 'placeSettings', x: 0.95, y: 0, z: -0.56, rotY: 0, scale: 1, defaultX: 0.95, defaultZ: -0.56 },
  ];
  return Object.fromEntries(items.map((item) => [item.key, item]));
}

const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _pointerNdc = new THREE.Vector2();
const _dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.025);
const _planeHit = new THREE.Vector3();
const _camFwd = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _camMove = new THREE.Vector3();

function sanitizeHexColor(hex: string | undefined, fallback: number): number {
  if (!hex) return fallback;
  const cleaned = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return parseInt(cleaned, 16);
  }
  return fallback;
}

function createLinenCanvasTexture(baseHex: number, maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const col = new THREE.Color(baseHex);
    const r = Math.round(col.r * 255);
    const g = Math.round(col.g * 255);
    const b = Math.round(col.b * 255);
    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < size; i += 3) {
      ctx.fillStyle = i % 6 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(60,50,38,0.045)';
      ctx.fillRect(i, 0, 1, size);
      ctx.fillRect(0, i, size, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 6);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function ThreeCenterpieceStage({
  onSelectZoneFromPreset,
  onSandboxOpenChange,
  persistedAssets,
  onSaveAsset,
  onRemoveAsset,
  onCaptureBriefSnapshot,
}: ThreeCenterpieceStageProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  // Showcase vs enlarged interactive sandbox
  const [sandboxOpen, setSandboxOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<SandboxTab>('items');
  const [dockOpen, setDockOpen] = useState(true);
  const [contextLost, setContextLost] = useState(false);

  // Table dimensions (cm), gridlines, & dressing state
  const [tableLengthCm, setTableLengthCm] = useState(340);
  const [tableWidthCm, setTableWidthCm] = useState(185);
  const [gridlinesOn, setGridlinesOn] = useState(false);
  const [palette, setPalette] = useState<PalettePreset>('poppy');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('centerpiece');
  const [exploded, setExploded] = useState(0);
  const [breezeOn, setBreezeOn] = useState(true);
  const [candleOn, setCandleOn] = useState(true);
  const [layerVisibility, setLayerVisibility] = useState<Record<BuiltinLayerKey, boolean>>(
    () => ({ ...DEFAULT_LAYER_VISIBILITY })
  );

  // Individual manual item arrangement (both built-in pieces and added items)
  const [builtinTransforms, setBuiltinTransforms] = useState<Record<string, BuiltinItemTransform>>(
    () => createInitialBuiltinTransforms()
  );
  const [customAssets, setCustomAssets] = useState<GeneratedDecorAssetSpec[]>(
    () => persistedAssets ?? []
  );
  const [selectedItemKey, setSelectedItemKey] = useState<string | null>(null);

  // Photo-to-3D modal inside sandbox
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [previewMimeType, setPreviewMimeType] = useState<string>('image/jpeg');
  const [itemHint, setItemHint] = useState('');
  const [isGeneratingAsset, setIsGeneratingAsset] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Custom Flowers Bouquet Builder modal state
  const [bouquetModalOpen, setBouquetModalOpen] = useState(false);
  const [bouquetName, setBouquetName] = useState('');
  const [bouquetAuthenticity, setBouquetAuthenticity] = useState<FlowerAuthenticity>('real');
  const [bouquetSpecies, setBouquetSpecies] = useState<BouquetFlowerType[]>(['poppy', 'rose']);
  const [bouquetVessel, setBouquetVessel] = useState<BouquetVesselStyle>('ceramic_urn');
  const [bouquetStemCount, setBouquetStemCount] = useState(9);
  const [bouquetScale, setBouquetScale] = useState(1.0);
  const [bouquetPrimaryBloom, setBouquetPrimaryBloom] = useState('#C43C32');
  const [bouquetAccentBloom, setBouquetAccentBloom] = useState('#F4EFE4');
  const [bouquetVesselColor, setBouquetVesselColor] = useState('#E6E0D4');
  const [bouquetIncludeFoliage, setBouquetIncludeFoliage] = useState(true);

  // Realistic Studio Picture state
  const [realismPrompt, setRealismPrompt] = useState(REALISM_PROMPT_PRESETS[0].prompt);
  const [isGeneratingPicture, setIsGeneratingPicture] = useState(false);
  const [pictureError, setPictureError] = useState<string | null>(null);
  const [activeStudioLook, setActiveStudioLook] = useState<StudioLookSpec | null>(null);
  const [generatedPictureUrl, setGeneratedPictureUrl] = useState<string | null>(null);

  const stateRef = useRef({
    sandboxOpen: false,
    tableLengthCm: 340,
    tableWidthCm: 185,
    gridlinesOn: false,
    palette: 'poppy' as PalettePreset,
    cameraPreset: 'centerpiece' as CameraPreset,
    cameraTransitioning: false,
    explodedTarget: 0,
    explodedCurrent: 0,
    breezeOn: true,
    candleOn: true,
    pointerX: 0,
    pointerY: 0,
    selectedItemKey: null as string | null,
    builtinTransforms: createInitialBuiltinTransforms(),
    customAssets: [] as GeneratedDecorAssetSpec[],
    layerVisibility: { ...DEFAULT_LAYER_VISIBILITY },
    studioLook: DEFAULT_STUDIO_LOOK,
  });

  const applyPaletteRef = useRef<((preset: PalettePreset) => void) | null>(null);
  const applyTableSizeRef = useRef<((lengthCm: number, widthCm: number) => void) | null>(null);
  const applyGridlinesRef = useRef<((visible: boolean) => void) | null>(null);
  const syncCustomAssetsRef = useRef<((assets: GeneratedDecorAssetSpec[]) => void) | null>(null);
  const applyLayerVisibilityRef = useRef<
    ((vis: Record<BuiltinLayerKey, boolean>) => void) | null
  >(null);
  const applyStudioLookRef = useRef<((look: StudioLookSpec) => void) | null>(null);
  const capturePictureRef = useRef<((look: StudioLookSpec) => string | null) | null>(null);
  const setControlsEnabledRef = useRef<((enabled: boolean) => void) | null>(null);

  useEffect(() => {
    stateRef.current.sandboxOpen = sandboxOpen;
    setControlsEnabledRef.current?.(sandboxOpen);
    onSandboxOpenChange?.(sandboxOpen);

    if (typeof document !== 'undefined') {
      document.body.style.overflow = sandboxOpen ? 'hidden' : '';
    }

    if (!sandboxOpen) {
      setCameraPreset('centerpiece');
      stateRef.current.cameraPreset = 'centerpiece';
      stateRef.current.cameraTransitioning = true;
      setSelectedItemKey(null);
    }

    const rafId = requestAnimationFrame(() => {
      window.dispatchEvent(new Event('resize'));
    });

    return () => {
      cancelAnimationFrame(rafId);
      if (typeof document !== 'undefined') {
        document.body.style.overflow = '';
      }
    };
  }, [sandboxOpen, onSandboxOpenChange]);

  // Escape key closes enlarged sandbox cleanly
  useEffect(() => {
    if (!sandboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !uploadModalOpen && !bouquetModalOpen) {
        setSandboxOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sandboxOpen, uploadModalOpen, bouquetModalOpen]);

  useEffect(() => {
    stateRef.current.tableLengthCm = tableLengthCm;
    stateRef.current.tableWidthCm = tableWidthCm;
    applyTableSizeRef.current?.(tableLengthCm, tableWidthCm);
  }, [tableLengthCm, tableWidthCm]);

  useEffect(() => {
    stateRef.current.gridlinesOn = gridlinesOn;
    applyGridlinesRef.current?.(gridlinesOn);
  }, [gridlinesOn]);

  useEffect(() => {
    stateRef.current.selectedItemKey = selectedItemKey;
  }, [selectedItemKey]);

  useEffect(() => {
    stateRef.current.builtinTransforms = builtinTransforms;
  }, [builtinTransforms]);

  useEffect(() => {
    stateRef.current.palette = palette;
    applyPaletteRef.current?.(palette);
  }, [palette]);

  useEffect(() => {
    stateRef.current.cameraPreset = cameraPreset;
    stateRef.current.cameraTransitioning = true;
  }, [cameraPreset]);

  useEffect(() => {
    stateRef.current.explodedTarget = exploded / 100;
  }, [exploded]);

  useEffect(() => {
    stateRef.current.breezeOn = breezeOn;
  }, [breezeOn]);

  useEffect(() => {
    stateRef.current.candleOn = candleOn;
  }, [candleOn]);

  useEffect(() => {
    stateRef.current.layerVisibility = layerVisibility;
    applyLayerVisibilityRef.current?.(layerVisibility);
  }, [layerVisibility]);

  useEffect(() => {
    if (persistedAssets) {
      setCustomAssets(persistedAssets);
    }
  }, [persistedAssets]);

  useEffect(() => {
    stateRef.current.customAssets = customAssets;
    syncCustomAssetsRef.current?.(customAssets);
  }, [customAssets]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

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

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 500;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = DEFAULT_STUDIO_LOOK.exposure;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    const bgColor = new THREE.Color(0xf2efe8);
    scene.background = bgColor;
    scene.fog = new THREE.FogExp2(0xf2efe8, 0.008);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.05, 300);
    camera.position.set(...CAMERA_PRESETS.centerpiece.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.centerpiece.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    // Unrestricted Free Camera Roam (full 360° orbit, unlimited zoom & pan)
    controls.minDistance = 0.1;
    controls.maxDistance = Infinity;
    controls.minPolarAngle = 0;
    controls.maxPolarAngle = Math.PI;
    controls.enablePan = true;
    controls.screenSpacePanning = true;
    controls.zoomSpeed = 1.25;
    controls.panSpeed = 1.15;
    controls.enabled = stateRef.current.sandboxOpen;

    setControlsEnabledRef.current = (enabled: boolean) => {
      controls.enabled = enabled;
    };

    controls.addEventListener('start', () => {
      stateRef.current.cameraTransitioning = false;
    });

    // Three-Point Studio Lighting (dynamically adjustable for Realistic Picture Studio)
    const hemiLight = new THREE.HemisphereLight(0xeef2f7, 0x9c8e78, 0.72);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.05);
    keyLight.position.set(4.5, 6.5, 3.8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 45;
    const d = 8.5;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xdbe4f0, 0.85);
    rimLight.position.set(-4.2, 3.5, -3.5);
    scene.add(rimLight);

    const candleGlow = new THREE.PointLight(0xffb56b, 1.35, 8.5, 1.4);
    candleGlow.position.set(-0.78, 1.08, 0.25);
    scene.add(candleGlow);

    // Wide Studio Ground for Free Roam
    const floorGeo = new THREE.CircleGeometry(150, 48);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xe8e3d9,
      roughness: 0.92,
      metalness: 0.0,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.78;
    floor.receiveShadow = true;
    scene.add(floor);

    const contactShadowTex = createRadialContactShadowTexture();
    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const tableShadowGeo = new THREE.PlaneGeometry(4.4, 2.7);
    const tableShadow = new THREE.Mesh(tableShadowGeo, contactShadowMat);
    tableShadow.rotation.x = -Math.PI / 2;
    tableShadow.position.set(0, -0.777, 0);
    scene.add(tableShadow);

    // Composite Table Decor Assembly
    const tableGroup = new THREE.Group();
    scene.add(tableGroup);

    const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    let linenTexture = createLinenCanvasTexture(PALETTE_CONFIGS.poppy.linenHex, maxAniso);

    // 1. Solid Oak Banquet Tabletop & Legs (Resizable via sliders & cm)
    const oakMat = new THREE.MeshStandardMaterial({
      color: 0x7b5c43,
      roughness: 0.68,
      metalness: 0.02,
    });
    const tableTopGeo = new THREE.BoxGeometry(3.4, 0.1, 1.85);
    const tableTop = new THREE.Mesh(tableTopGeo, oakMat);
    tableTop.position.set(0, -0.05, 0);
    tableTop.castShadow = true;
    tableTop.receiveShadow = true;
    tableGroup.add(tableTop);

    const legGeo = new THREE.CylinderGeometry(0.045, 0.035, 0.72, 14);
    const legSpecs: { mesh: THREE.Mesh; signX: number; signZ: number }[] = [];
    (
      [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as [number, number][]
    ).forEach(([signX, signZ]) => {
      const leg = new THREE.Mesh(legGeo, oakMat);
      leg.position.set(signX * 1.48, -0.43, signZ * 0.76);
      leg.castShadow = true;
      tableGroup.add(leg);
      legSpecs.push({ mesh: leg, signX, signZ });
    });

    // 1b. Table Placement Gridlines Overlay (10cm minor, 50cm major, scarlet center axes)
    const gridGroup = new THREE.Group();
    gridGroup.position.y = 0.035;
    gridGroup.visible = stateRef.current.gridlinesOn;
    tableGroup.add(gridGroup);

    const minorGridMat = new THREE.LineBasicMaterial({
      color: 0x2d2926,
      transparent: true,
      opacity: 0.19,
      depthWrite: false,
    });
    const majorGridMat = new THREE.LineBasicMaterial({
      color: 0x2d2926,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const axisGridMat = new THREE.LineBasicMaterial({
      color: 0xc43c32,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });

    const rebuildGridGeometry = (lengthM: number, widthM: number) => {
      while (gridGroup.children.length > 0) {
        const child = gridGroup.children.pop() as THREE.LineSegments;
        child.geometry.dispose();
      }
      const halfX = Math.max(0.05, lengthM / 2 - 0.015);
      const halfZ = Math.max(0.05, widthM / 2 - 0.015);
      const minorPts: number[] = [];
      const majorPts: number[] = [];
      const axisPts: number[] = [];

      // Perimeter outline
      majorPts.push(
        -halfX, 0, -halfZ, halfX, 0, -halfZ,
        halfX, 0, -halfZ, halfX, 0, halfZ,
        halfX, 0, halfZ, -halfX, 0, halfZ,
        -halfX, 0, halfZ, -halfX, 0, -halfZ
      );

      // Centerlines X=0 & Z=0
      axisPts.push(-halfX, 0.001, 0, halfX, 0.001, 0);
      axisPts.push(0, 0.001, -halfZ, 0, 0.001, halfZ);

      // Scale grid intervals cleanly on mega-sized tables while keeping 10cm accuracy up to 20m
      const maxSpan = Math.max(lengthM, widthM);
      const stepMeters = maxSpan > 40 ? 1.0 : maxSpan > 20 ? 0.5 : 0.1;

      const maxStepsX = Math.floor(halfX / stepMeters);
      for (let i = -maxStepsX; i <= maxStepsX; i++) {
        if (i === 0) continue;
        const x = i * stepMeters;
        const target = i % 5 === 0 ? majorPts : minorPts;
        target.push(x, 0, -halfZ, x, 0, halfZ);
      }

      const maxStepsZ = Math.floor(halfZ / stepMeters);
      for (let i = -maxStepsZ; i <= maxStepsZ; i++) {
        if (i === 0) continue;
        const z = i * stepMeters;
        const target = i % 5 === 0 ? majorPts : minorPts;
        target.push(-halfX, 0, z, halfX, 0, z);
      }

      const minorGeo = new THREE.BufferGeometry();
      minorGeo.setAttribute('position', new THREE.Float32BufferAttribute(minorPts, 3));
      gridGroup.add(new THREE.LineSegments(minorGeo, minorGridMat));

      const majorGeo = new THREE.BufferGeometry();
      majorGeo.setAttribute('position', new THREE.Float32BufferAttribute(majorPts, 3));
      gridGroup.add(new THREE.LineSegments(majorGeo, majorGridMat));

      const axisGeo = new THREE.BufferGeometry();
      axisGeo.setAttribute('position', new THREE.Float32BufferAttribute(axisPts, 3));
      gridGroup.add(new THREE.LineSegments(axisGeo, axisGridMat));
    };
    rebuildGridGeometry(stateRef.current.tableLengthCm / 100, stateRef.current.tableWidthCm / 100);

    // 1c. Active Selection Ring for manual item arrangement
    const selectionRingGeo = new THREE.RingGeometry(0.145, 0.17, 36);
    selectionRingGeo.rotateX(-Math.PI / 2);
    const selectionRingMat = new THREE.MeshBasicMaterial({
      color: 0xc43c32,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const selectionRing = new THREE.Mesh(selectionRingGeo, selectionRingMat);
    selectionRing.position.set(0, 0.036, 0);
    selectionRing.visible = false;
    tableGroup.add(selectionRing);

    // 2. Woven Belgian Linen Runner
    const linenGroup = new THREE.Group();
    linenGroup.userData.baseY = 0.022;
    linenGroup.userData.explodeOffset = 0.25;
    linenGroup.position.y = 0.022;
    tableGroup.add(linenGroup);

    const linenMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: linenTexture,
      roughness: 0.9,
      metalness: 0.0,
      sheen: 0.65,
      sheenRoughness: 0.75,
      sheenColor: new THREE.Color(0xfaf7f0),
    });
    const runnerGeo = new THREE.BoxGeometry(3.52, 0.018, 0.68);
    const runner = new THREE.Mesh(runnerGeo, linenMat);
    runner.receiveShadow = true;
    runner.castShadow = true;
    linenGroup.add(runner);

    // 3. Stoneware Chargers, Folded Napkins & Crystal Coupes (each individually movable)
    const placeSettingGroup = new THREE.Group();
    placeSettingGroup.userData.baseY = 0.045;
    placeSettingGroup.userData.explodeOffset = 0.55;
    placeSettingGroup.position.y = 0.045;
    tableGroup.add(placeSettingGroup);

    const stonewareMat = new THREE.MeshStandardMaterial({
      color: 0xddd7cb,
      roughness: 0.62,
      metalness: 0.04,
    });
    const napkinMat = new THREE.MeshPhysicalMaterial({
      color: PALETTE_CONFIGS.poppy.linenHex,
      roughness: 0.92,
      sheen: 0.7,
      sheenColor: new THREE.Color(0xffffff),
    });
    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0.0,
      roughness: 0.06,
      transmission: isSoftwareGl ? 0 : 0.88,
      transparent: true,
      opacity: isSoftwareGl ? 0.36 : 1.0,
      ior: 1.5,
      thickness: 0.14,
      clearcoat: 1.0,
      depthWrite: false,
    });

    const plateProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.16, 0.0),
      new THREE.Vector2(0.22, 0.024),
      new THREE.Vector2(0.225, 0.03),
      new THREE.Vector2(0.15, 0.012),
      new THREE.Vector2(0, 0.012),
    ];
    const plateGeo = new THREE.LatheGeometry(plateProfile, 28);

    const glassProfile = [
      new THREE.Vector2(0.055, 0),
      new THREE.Vector2(0.055, 0.008),
      new THREE.Vector2(0.01, 0.015),
      new THREE.Vector2(0.009, 0.14),
      new THREE.Vector2(0.075, 0.185),
      new THREE.Vector2(0.078, 0.255),
      new THREE.Vector2(0.073, 0.255),
      new THREE.Vector2(0.068, 0.19),
      new THREE.Vector2(0.009, 0.145),
    ];
    const glassGeo = new THREE.LatheGeometry(glassProfile, 22);
    const napkinGeo = new THREE.BoxGeometry(0.14, 0.024, 0.22);

    const movableItemMap = new Map<string, THREE.Object3D>();
    const settingGlassMeshes: THREE.Mesh[] = [];
    const settingPlateMeshes: THREE.Group[] = [];
    const settingCoords: [number, number][] = [
      [-0.95, 0.56],
      [-0.95, -0.56],
      [0, 0.56],
      [0, -0.56],
      [0.95, 0.56],
      [0.95, -0.56],
    ];
    settingCoords.forEach(([px, pz], idx) => {
      const settingKey = `builtin:setting-${idx}`;
      const settingRoot = new THREE.Group();
      settingRoot.position.set(px, 0, pz);
      settingRoot.userData.draggableKey = settingKey;
      placeSettingGroup.add(settingRoot);
      movableItemMap.set(settingKey, settingRoot);

      const plateUnit = new THREE.Group();
      const charger = new THREE.Mesh(plateGeo, stonewareMat);
      charger.castShadow = true;
      charger.receiveShadow = true;
      plateUnit.add(charger);

      const napkin = new THREE.Mesh(napkinGeo, napkinMat);
      napkin.position.set(0, 0.024, 0);
      napkin.castShadow = true;
      plateUnit.add(napkin);

      settingRoot.add(plateUnit);
      settingPlateMeshes.push(plateUnit);

      const glass = new THREE.Mesh(glassGeo, crystalMat);
      glass.position.set(0.25, 0, -(pz > 0 ? 0.14 : -0.14));
      glass.renderOrder = 3;
      settingRoot.add(glass);
      settingGlassMeshes.push(glass);
    });

    // 4. Centerpiece Ceramic Urn & Brass Candlesticks (each individually movable)
    const vesselGroup = new THREE.Group();
    vesselGroup.userData.baseY = 0.04;
    vesselGroup.userData.explodeOffset = 0.92;
    vesselGroup.position.y = 0.04;
    tableGroup.add(vesselGroup);

    const urnSubGroup = new THREE.Group();
    urnSubGroup.userData.draggableKey = 'builtin:urn';
    vesselGroup.add(urnSubGroup);
    movableItemMap.set('builtin:urn', urnSubGroup);

    const candlesSubGroup = new THREE.Group();
    vesselGroup.add(candlesSubGroup);

    const urnMat = new THREE.MeshPhysicalMaterial({
      color: PALETTE_CONFIGS.poppy.vesselHex,
      roughness: 0.34,
      metalness: 0.04,
      clearcoat: 0.45,
      clearcoatRoughness: 0.25,
    });
    const urnProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.11, 0),
      new THREE.Vector2(0.125, 0.04),
      new THREE.Vector2(0.21, 0.17),
      new THREE.Vector2(0.2, 0.29),
      new THREE.Vector2(0.135, 0.36),
      new THREE.Vector2(0.155, 0.41),
      new THREE.Vector2(0.13, 0.41),
      new THREE.Vector2(0.11, 0.34),
      new THREE.Vector2(0, 0.32),
    ];
    const urnGeo = new THREE.LatheGeometry(urnProfile, 28);
    const urnMesh = new THREE.Mesh(urnGeo, urnMat);
    urnMesh.castShadow = true;
    urnMesh.receiveShadow = true;
    urnSubGroup.add(urnMesh);

    const brassMat = new THREE.MeshPhysicalMaterial({
      color: 0xc9a35b,
      metalness: 0.92,
      roughness: 0.22,
      anisotropy: 0.75,
    });
    const waxMat = new THREE.MeshStandardMaterial({
      color: 0xf7eed8,
      roughness: 0.65,
      metalness: 0.0,
    });
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xffc66d });

    const holderProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.068, 0),
      new THREE.Vector2(0.062, 0.015),
      new THREE.Vector2(0.016, 0.03),
      new THREE.Vector2(0.014, 0.22),
      new THREE.Vector2(0.036, 0.245),
      new THREE.Vector2(0.025, 0.265),
      new THREE.Vector2(0, 0.265),
    ];
    const holderGeo = new THREE.LatheGeometry(holderProfile, 18);
    const taperGeo = new THREE.CylinderGeometry(0.013, 0.015, 0.34, 12);
    const flameGeo = new THREE.ConeGeometry(0.011, 0.042, 10);
    const flames: THREE.Mesh[] = [];

    [
      [-0.78, 0.12, 1.0],
      [-0.58, -0.16, 0.85],
      [0.76, -0.11, 1.0],
      [0.57, 0.17, 0.85],
    ].forEach(([cx, cz, scaleH], idx) => {
      const candleKey = `builtin:candle-${idx}`;
      const candleRoot = new THREE.Group();
      candleRoot.position.set(cx, 0, cz);
      candleRoot.userData.draggableKey = candleKey;
      candlesSubGroup.add(candleRoot);
      movableItemMap.set(candleKey, candleRoot);

      const holder = new THREE.Mesh(holderGeo, brassMat);
      holder.scale.y = scaleH;
      holder.castShadow = true;
      candleRoot.add(holder);

      const taper = new THREE.Mesh(taperGeo, waxMat);
      taper.position.set(0, 0.26 * scaleH + 0.17, 0);
      taper.castShadow = true;
      candleRoot.add(taper);

      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(0, 0.26 * scaleH + 0.36, 0);
      flames.push(flame);
      candleRoot.add(flame);
    });

    // 5. Optimized Sculpted 3D Botanical Poppies & Buds (individually movable as centerpiece bouquet)
    const floralGroup = new THREE.Group();
    floralGroup.userData.baseY = 0.36;
    floralGroup.userData.explodeOffset = 1.45;
    floralGroup.userData.draggableKey = 'builtin:florals';
    floralGroup.position.y = 0.36;
    tableGroup.add(floralGroup);
    movableItemMap.set('builtin:florals', floralGroup);

    const botanicalTextures = createBotanicalTextureSet(maxAniso);
    const sharedReceptacleGeos = createSharedReceptacleGeometries();

    const stemMat = new THREE.MeshStandardMaterial({
      color: 0x45583d,
      roughness: 0.78,
      metalness: 0.0,
    });
    const podMat = new THREE.MeshStandardMaterial({
      color: 0x526544,
      roughness: 0.72,
    });
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0x261d19,
      roughness: 0.85,
    });
    const antherGeo = new THREE.SphereGeometry(0.0028, 5, 4);
    const antherMat = new THREE.MeshStandardMaterial({ color: 0xd9a841, roughness: 0.6 });
    const filMat = new THREE.MeshStandardMaterial({ color: 0x1d1414, roughness: 0.8 });
    const budMat = new THREE.MeshStandardMaterial({ color: 0x5f7450, roughness: 0.78 });

    const petalMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: botanicalTextures.petalAlbedo,
      bumpMap: botanicalTextures.petalBump,
      bumpScale: 0.007,
      roughness: 0.52,
      metalness: 0.0,
      sheen: 0.85,
      sheenRoughness: 0.52,
      sheenColor: new THREE.Color(0xffb4a2),
      side: THREE.DoubleSide,
    });

    const outerPetalGeo = createSculptedPoppyPetalGeometry(0.84, 0.84, 0);
    const innerPetalGeo = createSculptedPoppyPetalGeometry(0.72, 0.74, 1);
    const seedPodGeo = createSeedPodGeometry();

    interface AnimatedBloom {
      group: THREE.Group;
      baseRotX: number;
      baseRotZ: number;
      phase: number;
    }
    const animatedBlooms: AnimatedBloom[] = [];

    const bloomSpecs = [
      { end: new THREE.Vector3(0.0, 0.6, 0.02), ctrl: new THREE.Vector3(0.04, 0.32, 0.02), scale: 1.15, isBud: false },
      { end: new THREE.Vector3(-0.24, 0.48, 0.12), ctrl: new THREE.Vector3(-0.1, 0.26, 0.06), scale: 0.96, isBud: false },
      { end: new THREE.Vector3(0.26, 0.5, -0.1), ctrl: new THREE.Vector3(0.12, 0.28, -0.05), scale: 1.0, isBud: false },
      { end: new THREE.Vector3(-0.14, 0.4, -0.2), ctrl: new THREE.Vector3(-0.07, 0.22, -0.1), scale: 0.9, isBud: false },
      { end: new THREE.Vector3(0.18, 0.38, 0.2), ctrl: new THREE.Vector3(0.08, 0.21, 0.1), scale: 0.88, isBud: false },
      { end: new THREE.Vector3(-0.34, 0.34, -0.06), ctrl: new THREE.Vector3(-0.16, 0.2, -0.02), scale: 0.84, isBud: false },
      { end: new THREE.Vector3(0.35, 0.33, 0.07), ctrl: new THREE.Vector3(0.18, 0.19, 0.04), scale: 0.84, isBud: false },
      { end: new THREE.Vector3(-0.11, 0.44, 0.19), ctrl: new THREE.Vector3(-0.06, 0.24, 0.1), scale: 0.92, isBud: true },
      { end: new THREE.Vector3(0.14, 0.46, -0.18), ctrl: new THREE.Vector3(0.08, 0.25, -0.09), scale: 0.88, isBud: true },
    ];

    bloomSpecs.forEach((spec, idx) => {
      const stemPivot = new THREE.Group();
      floralGroup.add(stemPivot);

      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(0, 0, 0),
        spec.ctrl,
        spec.end
      );
      const tubeGeo = new THREE.TubeGeometry(curve, 12, 0.0075, 6, false);
      const tube = new THREE.Mesh(tubeGeo, stemMat);
      tube.castShadow = true;
      stemPivot.add(tube);

      const headGroup = new THREE.Group();
      headGroup.position.copy(spec.end);
      headGroup.scale.setScalar(spec.scale);
      headGroup.lookAt(spec.end.clone().add(new THREE.Vector3(spec.end.x * 0.4, 1.0, spec.end.z * 0.4)));
      headGroup.rotateX(Math.PI * 0.35);
      stemPivot.add(headGroup);

      if (spec.isBud) {
        const bud = createPoppyBudGroup(stemMat, budMat);
        headGroup.add(bud);
      } else {
        const receptacle = createSeedPodReceptacle(
          seedPodGeo,
          podMat,
          crownMat,
          antherGeo,
          antherMat,
          filMat,
          sharedReceptacleGeos
        );
        receptacle.scale.setScalar(0.88);
        headGroup.add(receptacle);

        for (let p = 0; p < 6; p++) {
          const isInner = p >= 3;
          const angle = ((p % 3) / 3) * Math.PI * 2 + (isInner ? Math.PI / 3 : 0);
          const petal = new THREE.Mesh(isInner ? innerPetalGeo : outerPetalGeo, petalMat);
          const radialR = isInner ? 0.009 : 0.013;
          petal.position.set(
            Math.sin(angle) * radialR,
            isInner ? 0.008 : 0.004,
            Math.cos(angle) * radialR
          );
          petal.rotation.set(isInner ? 0.64 : 0.98, angle, 0, 'YXZ');
          petal.castShadow = !isInner;
          headGroup.add(petal);
        }
      }

      animatedBlooms.push({
        group: stemPivot,
        baseRotX: 0,
        baseRotZ: 0,
        phase: idx * 1.15,
      });
    });

    // 6. Sandbox Custom, Photo-to-3D & Custom Bouquet Items Container
    const customAssetsGroup = new THREE.Group();
    customAssetsGroup.userData.baseY = 0.032;
    customAssetsGroup.userData.explodeOffset = 0.72;
    customAssetsGroup.position.y = 0.032;
    tableGroup.add(customAssetsGroup);

    const activeAssetMeshes = new Map<string, THREE.Group>();

    applyTableSizeRef.current = (lengthCm: number, widthCm: number) => {
      const lengthM = Math.max(0.1, lengthCm) / 100;
      const widthM = Math.max(0.1, widthCm) / 100;

      tableTop.scale.set(lengthM / 3.4, 1, widthM / 1.85);
      const legX = Math.max(0.04, lengthM / 2 - Math.min(0.22, lengthM * 0.15));
      const legZ = Math.max(0.04, widthM / 2 - Math.min(0.16, widthM * 0.15));
      legSpecs.forEach(({ mesh, signX, signZ }) => {
        mesh.position.set(signX * legX, -0.43, signZ * legZ);
      });

      const runnerWidth = Math.max(0.06, Math.min(widthM * 0.38, widthM));
      runner.scale.set((lengthM + 0.12) / 3.52, 1, runnerWidth / 0.68);
      tableShadow.scale.set((lengthM + 1.0) / 4.4, (widthM + 0.85) / 2.7, 1);
      rebuildGridGeometry(lengthM, widthM);
    };
    applyTableSizeRef.current(stateRef.current.tableLengthCm, stateRef.current.tableWidthCm);

    applyGridlinesRef.current = (visible: boolean) => {
      gridGroup.visible = visible;
    };

    applyLayerVisibilityRef.current = (vis: Record<BuiltinLayerKey, boolean>) => {
      linenGroup.visible = vis.linen;
      settingPlateMeshes.forEach((m) => {
        m.visible = vis.placeSettings;
      });
      settingGlassMeshes.forEach((m) => {
        m.visible = vis.glassware;
      });
      urnSubGroup.visible = vis.urn;
      candlesSubGroup.visible = vis.candles;
      floralGroup.visible = vis.florals;
    };
    applyLayerVisibilityRef.current(stateRef.current.layerVisibility);

    syncCustomAssetsRef.current = (assets: GeneratedDecorAssetSpec[]) => {
      const nextIds = new Set(assets.map((a) => a.id));

      for (const [id, grp] of activeAssetMeshes.entries()) {
        if (!nextIds.has(id)) {
          customAssetsGroup.remove(grp);
          disposeDecorGroup(grp);
          activeAssetMeshes.delete(id);
          movableItemMap.delete(`asset:${id}`);
        }
      }

      assets.forEach((spec) => {
        if (!activeAssetMeshes.has(spec.id)) {
          const grp = buildDecorAssetGroup(spec, isSoftwareGl);
          const dragKey = `asset:${spec.id}`;
          grp.userData.draggableKey = dragKey;
          grp.position.set(spec.positionX, (spec.positionY ?? 0) + 0.36, spec.positionZ);
          grp.rotation.y = spec.rotationY;
          grp.scale.setScalar(spec.scaleFactor);
          customAssetsGroup.add(grp);
          activeAssetMeshes.set(spec.id, grp);
          movableItemMap.set(dragKey, grp);
        }
      });
    };
    syncCustomAssetsRef.current(stateRef.current.customAssets);

    applyPaletteRef.current = (preset: PalettePreset) => {
      const cfg = PALETTE_CONFIGS[preset];
      if (preset === 'poppy') {
        petalMat.map = botanicalTextures.petalAlbedo;
        petalMat.color.setHex(0xffffff);
      } else if (preset === 'cosmos') {
        petalMat.map = botanicalTextures.cosmosAlbedo;
        petalMat.color.setHex(0xffffff);
      } else {
        petalMat.map = null;
        petalMat.color.setHex(cfg.petalHex);
      }
      petalMat.needsUpdate = true;
      napkinMat.color.setHex(cfg.linenHex);
      urnMat.color.setHex(cfg.vesselHex);
      const newTex = createLinenCanvasTexture(cfg.linenHex, maxAniso);
      linenMat.map = newTex;
      linenMat.needsUpdate = true;
      linenTexture.dispose();
      linenTexture = newTex;
    };

    applyStudioLookRef.current = (look: StudioLookSpec) => {
      stateRef.current.studioLook = look;
      const bgHex = sanitizeHexColor(look.backgroundHex, 0xf2efe8);
      scene.background = new THREE.Color(bgHex);
      scene.fog = new THREE.FogExp2(bgHex, 0.008);
      floorMat.color.setHex(bgHex).multiplyScalar(0.96);

      renderer.toneMappingExposure = THREE.MathUtils.clamp(look.exposure || 1.08, 0.8, 1.5);
      keyLight.color.setHex(sanitizeHexColor(look.keyColorHex, 0xfff1dc));
      keyLight.intensity = THREE.MathUtils.clamp(look.keyIntensity ?? 2.05, 0.8, 3.2);
      keyLight.position.set(
        THREE.MathUtils.clamp(look.keyX ?? 4.5, -7, 7),
        THREE.MathUtils.clamp(look.keyY ?? 6.5, 2, 9),
        THREE.MathUtils.clamp(look.keyZ ?? 3.8, -6, 7)
      );

      hemiLight.color.setHex(sanitizeHexColor(look.hemiSkyHex, 0xeef2f7));
      hemiLight.groundColor.setHex(sanitizeHexColor(look.hemiGroundHex, 0x9c8e78));
      hemiLight.intensity = THREE.MathUtils.clamp(look.hemiIntensity ?? 0.72, 0.3, 1.3);

      rimLight.color.setHex(sanitizeHexColor(look.rimColorHex, 0xdbe4f0));
      rimLight.intensity = THREE.MathUtils.clamp(look.rimIntensity ?? 0.85, 0.3, 2.2);
    };

    capturePictureRef.current = (look: StudioLookSpec) => {
      const prevGrid = gridGroup.visible;
      const prevRing = selectionRing.visible;
      try {
        gridGroup.visible = false;
        selectionRing.visible = false;
        renderer.render(scene, camera);
        const srcCanvas = renderer.domElement;
        const outCanvas = document.createElement('canvas');
        outCanvas.width = srcCanvas.width;
        outCanvas.height = srcCanvas.height;
        const ctx = outCanvas.getContext('2d');
        if (!ctx) return srcCanvas.toDataURL('image/png');

        const contrast = THREE.MathUtils.clamp(look.contrastBoost ?? 1.06, 0.95, 1.24);
        const sat = 1.08;
        ctx.filter = `contrast(${contrast}) saturate(${sat})`;
        ctx.drawImage(srcCanvas, 0, 0);
        ctx.filter = 'none';

        // Subtle photographic highlight halation glaze
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = 0.08;
        ctx.filter = 'blur(8px) brightness(1.25)';
        ctx.drawImage(srcCanvas, 0, 0);
        ctx.restore();

        // Warmth/cool tint glaze
        const warmth = THREE.MathUtils.clamp(look.warmth ?? 0.02, -0.15, 0.2);
        if (Math.abs(warmth) > 0.005) {
          ctx.fillStyle =
            warmth > 0
              ? `rgba(255, 198, 128, ${warmth * 0.45})`
              : `rgba(176, 206, 245, ${Math.abs(warmth) * 0.4})`;
          ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);
        }

        // Subtle optical lens vignette
        const vig = THREE.MathUtils.clamp(look.vignette ?? 0.14, 0, 0.5);
        if (vig > 0.01) {
          const cx = outCanvas.width * 0.5;
          const cy = outCanvas.height * 0.5;
          const rad = Math.hypot(cx, cy);
          const vGrad = ctx.createRadialGradient(cx, cy, rad * 0.42, cx, cy, rad);
          vGrad.addColorStop(0, 'rgba(0,0,0,0)');
          vGrad.addColorStop(1, `rgba(16, 12, 9, ${vig})`);
          ctx.fillStyle = vGrad;
          ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);
        }

        return outCanvas.toDataURL('image/png');
      } catch {
        return null;
      } finally {
        gridGroup.visible = prevGrid;
        selectionRing.visible = prevRing;
      }
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let isVisible = true;
    const clock = new THREE.Clock();
    const raycaster = new THREE.Raycaster();
    const dragState: {
      activeKey: string | null;
      offsetX: number;
      offsetZ: number;
      downX: number;
      downY: number;
    } = {
      activeKey: null,
      offsetX: 0,
      offsetZ: 0,
      downX: 0,
      downY: 0,
    };

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const layeredGroups = [
      linenGroup,
      placeSettingGroup,
      customAssetsGroup,
      vesselGroup,
      floralGroup,
    ];

    const collectDraggableRoots = (): THREE.Object3D[] => {
      const targets: THREE.Object3D[] = [];
      movableItemMap.forEach((obj, key) => {
        if (key.startsWith('asset:')) {
          targets.push(obj);
        } else if (key === 'builtin:urn' && urnSubGroup.visible) {
          targets.push(obj);
        } else if (key === 'builtin:florals' && floralGroup.visible) {
          targets.push(obj);
        } else if (key.startsWith('builtin:candle-') && candlesSubGroup.visible) {
          targets.push(obj);
        } else if (
          key.startsWith('builtin:setting-') &&
          (stateRef.current.layerVisibility.placeSettings ||
            stateRef.current.layerVisibility.glassware)
        ) {
          targets.push(obj);
        }
      });
      return targets;
    };

    const pressedKeys = new Set<string>();

    const tick = () => {
      if (!isVisible) return;
      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();
      const st = stateRef.current;

      // Keyboard Free Camera Roam (WASD / Arrow keys / Q & E / Space)
      if (st.sandboxOpen && pressedKeys.size > 0) {
        const roamSpeed = (pressedKeys.has('shift') ? 7.5 : 3.2) * delta;
        camera.getWorldDirection(_camFwd);
        _camRight.crossVectors(_camFwd, camera.up).normalize();
        _camMove.set(0, 0, 0);

        if (pressedKeys.has('w') || pressedKeys.has('arrowup')) _camMove.addScaledVector(_camFwd, roamSpeed);
        if (pressedKeys.has('s') || pressedKeys.has('arrowdown')) _camMove.addScaledVector(_camFwd, -roamSpeed);
        if (pressedKeys.has('d') || pressedKeys.has('arrowright')) _camMove.addScaledVector(_camRight, roamSpeed);
        if (pressedKeys.has('a') || pressedKeys.has('arrowleft')) _camMove.addScaledVector(_camRight, -roamSpeed);
        if (pressedKeys.has('e') || pressedKeys.has(' ')) _camMove.y += roamSpeed;
        if (pressedKeys.has('q') || pressedKeys.has('c')) _camMove.y -= roamSpeed;

        if (_camMove.lengthSq() > 0) {
          camera.position.add(_camMove);
          controls.target.add(_camMove);
          st.cameraTransitioning = false;
        }
      }

      // Exploded layer separation
      const targetExplode = st.sandboxOpen ? st.explodedTarget : 0;
      st.explodedCurrent = THREE.MathUtils.damp(st.explodedCurrent, targetExplode, 6.5, delta);
      layeredGroups.forEach((grp) => {
        const baseY = grp.userData.baseY as number;
        const offset = grp.userData.explodeOffset as number;
        const floralExtraY =
          grp === floralGroup ? st.builtinTransforms['builtin:florals']?.y ?? 0 : 0;
        grp.position.y = baseY + st.explodedCurrent * offset + floralExtraY;
      });

      // Damped position/elevation/rotation/scale for built-in movable items (unrestricted)
      Object.values(st.builtinTransforms).forEach((t) => {
        const obj = movableItemMap.get(t.key);
        if (!obj) return;
        if (dragState.activeKey !== t.key) {
          obj.position.x = THREE.MathUtils.damp(obj.position.x, t.x, 10, delta);
          obj.position.z = THREE.MathUtils.damp(obj.position.z, t.z, 10, delta);
          if (t.key !== 'builtin:florals') {
            obj.position.y = THREE.MathUtils.damp(obj.position.y, t.y, 10, delta);
          }
        }
        obj.rotation.y = THREE.MathUtils.damp(obj.rotation.y, t.rotY, 10, delta);
        const targetScale = Math.max(0.05, t.scale ?? 1);
        const nextScale = THREE.MathUtils.damp(obj.scale.x, targetScale, 10, delta);
        obj.scale.setScalar(nextScale);
      });

      // Damped position/elevation/scale/rotation + gentle live botanical breeze for added sandbox 3D items
      const swayAmp = st.breezeOn && !prefersReduced ? 0.042 : 0.0;
      st.customAssets.forEach((spec, idx) => {
        const grp = activeAssetMeshes.get(spec.id);
        if (!grp) return;
        if (dragState.activeKey !== `asset:${spec.id}`) {
          grp.position.x = THREE.MathUtils.damp(grp.position.x, spec.positionX, 10, delta);
          grp.position.y = THREE.MathUtils.damp(grp.position.y, spec.positionY ?? 0, 10, delta);
          grp.position.z = THREE.MathUtils.damp(grp.position.z, spec.positionZ, 10, delta);
        }
        grp.rotation.y = THREE.MathUtils.damp(grp.rotation.y, spec.rotationY, 8, delta);
        const curScale = grp.scale.x;
        const nextScale = THREE.MathUtils.damp(curScale, Math.max(0.05, spec.scaleFactor), 8, delta);
        grp.scale.setScalar(nextScale);

        // Sway live real-flower bouquets gently while keeping faux silk bouquets poised
        grp.children.forEach((child) => {
          if (child.userData?.isLiveBotanical) {
            child.rotation.z = THREE.MathUtils.damp(
              child.rotation.z,
              Math.sin(elapsed * 1.4 + idx) * swayAmp * 0.7,
              5,
              delta
            );
            child.rotation.x = THREE.MathUtils.damp(
              child.rotation.x,
              Math.cos(elapsed * 1.15 + idx) * swayAmp * 0.45,
              5,
              delta
            );
          }
        });
      });

      // Selection indicator ring tracks selected item smoothly
      const selObj =
        st.sandboxOpen && st.selectedItemKey ? movableItemMap.get(st.selectedItemKey) : null;
      if (selObj) {
        selectionRing.visible = true;
        selectionRing.position.x = selObj.position.x;
        selectionRing.position.z = selObj.position.z;
        const pulseScale = 1 + Math.sin(elapsed * 4.5) * 0.04;
        selectionRing.scale.setScalar(pulseScale);
      } else {
        selectionRing.visible = false;
      }

      // Gentle turntable showcase motion when collapsed; interactive OrbitControls when enlarged
      if (!st.sandboxOpen && !prefersReduced) {
        const angle = elapsed * 0.18;
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          Math.sin(angle) * 3.15 + 0.65,
          2.5,
          delta
        );
        camera.position.y = THREE.MathUtils.damp(camera.position.y, 1.88, 2.5, delta);
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          Math.cos(angle) * 3.15 + 0.35,
          2.5,
          delta
        );
        controls.target.set(0, 0.62, 0);
      } else if (st.cameraTransitioning) {
        const presetCfg = CAMERA_PRESETS[st.cameraPreset];
        _targetPos.set(...presetCfg.pos);
        _targetLook.set(...presetCfg.target);

        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 5.5, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 5.5, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 5.5, delta);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 6.5, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 6.5, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 6.5, delta);

        if (camera.position.distanceTo(_targetPos) < 0.015) {
          st.cameraTransitioning = false;
        }
      }

      // Gentle breeze & pointer sway on centerpiece poppies
      animatedBlooms.forEach((b) => {
        const targetZ =
          b.baseRotZ + Math.sin(elapsed * 1.45 + b.phase) * swayAmp + st.pointerX * 0.035;
        const targetX =
          b.baseRotX + Math.cos(elapsed * 1.1 + b.phase) * (swayAmp * 0.65) + st.pointerY * 0.025;
        b.group.rotation.z = THREE.MathUtils.damp(b.group.rotation.z, targetZ, 5, delta);
        b.group.rotation.x = THREE.MathUtils.damp(b.group.rotation.x, targetX, 5, delta);
      });

      // Candlelight warmth
      const showCandles = st.candleOn && st.layerVisibility.candles;
      const baseCandleIntensity = st.studioLook.candleIntensity ?? 1.35;
      const targetIntensity = showCandles
        ? baseCandleIntensity + Math.sin(elapsed * 6.5) * 0.14
        : 0;
      candleGlow.intensity = THREE.MathUtils.damp(candleGlow.intensity, targetIntensity, 8, delta);
      flames.forEach((f, idx) => {
        f.visible = showCandles;
        if (showCandles && !prefersReduced) {
          const pulse = 1 + Math.sin(elapsed * 8 + idx) * 0.08;
          f.scale.set(1, pulse, 1);
        }
      });

      controls.update();
      renderer.render(scene, camera);

      if (prefersReduced) return;
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0].isIntersecting;
        if (isVisible) {
          clock.getDelta();
          cancelAnimationFrame(frameId);
          clearTimeout(frameId);
          tick();
        } else {
          cancelAnimationFrame(frameId);
          clearTimeout(frameId);
        }
      },
      { threshold: 0.05 }
    );
    observer.observe(container);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };

    const resizeObserver = new ResizeObserver(() => {
      handleResize();
    });
    resizeObserver.observe(container);

    const setNdcFromEvent = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      _pointerNdc.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      stateRef.current.pointerX = _pointerNdc.x;
      stateRef.current.pointerY = -_pointerNdc.y;
    };

    const findDraggableKey = (obj: THREE.Object3D | null): string | null => {
      let cur: THREE.Object3D | null = obj;
      while (cur) {
        if (typeof cur.userData?.draggableKey === 'string') {
          return cur.userData.draggableKey;
        }
        cur = cur.parent;
      }
      return null;
    };

    const handlePointerDown = (e: PointerEvent) => {
      dragState.downX = e.clientX;
      dragState.downY = e.clientY;
      if (!stateRef.current.sandboxOpen || e.button !== 0) return;

      setNdcFromEvent(e);
      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(collectDraggableRoots(), true);
      if (hits.length > 0) {
        const key = findDraggableKey(hits[0].object);
        const obj = key ? movableItemMap.get(key) : null;
        if (key && obj) {
          _dragPlane.constant = -(obj.position.y + 0.025);
          if (raycaster.ray.intersectPlane(_dragPlane, _planeHit)) {
            dragState.activeKey = key;
            dragState.offsetX = obj.position.x - _planeHit.x;
            dragState.offsetZ = obj.position.z - _planeHit.z;
            controls.enabled = false;
            stateRef.current.cameraTransitioning = false;
            setSelectedItemKey(key);
            container.style.cursor = 'grabbing';
          }
        }
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      setNdcFromEvent(e);
      if (!stateRef.current.sandboxOpen) return;

      if (dragState.activeKey) {
        const obj = movableItemMap.get(dragState.activeKey);
        if (obj) {
          raycaster.setFromCamera(_pointerNdc, camera);
          if (raycaster.ray.intersectPlane(_dragPlane, _planeHit)) {
            let nextX = _planeHit.x + dragState.offsetX;
            let nextZ = _planeHit.z + dragState.offsetZ;
            if (e.shiftKey) {
              nextX = Math.round(nextX * 20) / 20;
              nextZ = Math.round(nextZ * 20) / 20;
            }
            obj.position.x = nextX;
            obj.position.z = nextZ;
          }
        }
        return;
      }

      raycaster.setFromCamera(_pointerNdc, camera);
      const hoverHits = raycaster.intersectObjects(collectDraggableRoots(), true);
      container.style.cursor = hoverHits.length > 0 ? 'move' : 'grab';
    };

    const finishDrag = () => {
      if (!dragState.activeKey) return;
      const activeKey = dragState.activeKey;
      const obj = movableItemMap.get(activeKey);
      dragState.activeKey = null;
      controls.enabled = stateRef.current.sandboxOpen;
      container.style.cursor = stateRef.current.sandboxOpen ? 'grab' : 'pointer';

      if (!obj) return;
      const finalX = Number(obj.position.x.toFixed(2));
      const finalZ = Number(obj.position.z.toFixed(2));

      if (activeKey.startsWith('asset:')) {
        const id = activeKey.slice('asset:'.length);
        setCustomAssets((prev) =>
          prev.map((a) => {
            if (a.id !== id) return a;
            const updated = { ...a, positionX: finalX, positionZ: finalZ };
            onSaveAsset?.(updated);
            return updated;
          })
        );
      } else {
        setBuiltinTransforms((prev) => {
          const existing = prev[activeKey];
          if (!existing) return prev;
          return {
            ...prev,
            [activeKey]: { ...existing, x: finalX, z: finalZ },
          };
        });
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (dragState.activeKey) {
        finishDrag();
        return;
      }
      if (!stateRef.current.sandboxOpen) return;
      const moved = Math.hypot(e.clientX - dragState.downX, e.clientY - dragState.downY);
      if (moved > 6) return;

      setNdcFromEvent(e);
      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(collectDraggableRoots(), true);
      if (hits.length > 0) {
        const key = findDraggableKey(hits[0].object);
        if (key) setSelectedItemKey(key);
      } else {
        setSelectedItemKey(null);
      }
    };

    const handleKeyDownRoam = (e: KeyboardEvent) => {
      if (!stateRef.current.sandboxOpen) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      const k = e.key.toLowerCase();
      if (
        ['w', 'a', 's', 'd', 'q', 'e', 'c', ' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].includes(k)
      ) {
        if (k === ' ' || k.startsWith('arrow')) e.preventDefault();
        pressedKeys.add(k);
      }
    };

    const handleKeyUpRoam = (e: KeyboardEvent) => {
      pressedKeys.delete(e.key.toLowerCase());
    };

    const handleWindowBlur = () => {
      pressedKeys.clear();
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('keydown', handleKeyDownRoam);
    window.addEventListener('keyup', handleKeyUpRoam);
    window.addEventListener('blur', handleWindowBlur);
    container.addEventListener('pointermove', handlePointerMove);
    container.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', finishDrag);

    tick();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      observer.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleKeyDownRoam);
      window.removeEventListener('keyup', handleKeyUpRoam);
      window.removeEventListener('blur', handleWindowBlur);
      container.removeEventListener('pointermove', handlePointerMove);
      container.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', finishDrag);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.dispose();
      linenTexture.dispose();
      contactShadowTex.dispose();
      botanicalTextures.dispose();
      sharedReceptacleGeos.dispose();
      minorGridMat.dispose();
      majorGridMat.dispose();
      axisGridMat.dispose();
      selectionRingGeo.dispose();
      selectionRingMat.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh || (obj as THREE.LineSegments).isLineSegments) {
          const item = obj as THREE.Mesh | THREE.LineSegments;
          item.geometry.dispose();
          if (Array.isArray(item.material)) {
            item.material.forEach((m) => m.dispose());
          } else {
            item.material.dispose();
          }
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const handleTableDimensionChange = (nextLenCm: number, nextWidCm: number) => {
    const safeLen = Math.max(10, Math.round(nextLenCm));
    const safeWid = Math.max(10, Math.round(nextWidCm));
    setTableLengthCm(safeLen);
    setTableWidthCm(safeWid);
  };

  const handleAddCatalogItem = (template: SandboxCatalogTemplate) => {
    const slot = TABLE_SLOTS[customAssets.length % TABLE_SLOTS.length];
    const jitter = ((customAssets.length % 3) - 1) * 0.08;
    const created: GeneratedDecorAssetSpec = {
      ...template,
      id: `sandbox-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      positionX: Number((slot.x + jitter).toFixed(2)),
      positionY: 0,
      positionZ: slot.z,
      rotationY: 0,
      scaleFactor: 1,
    };
    setCustomAssets((prev) => [...prev, created]);
    setSelectedItemKey(`asset:${created.id}`);
    onSaveAsset?.(created);
  };

  const handleToggleBouquetSpecies = (species: BouquetFlowerType) => {
    setBouquetSpecies((prev) => {
      if (prev.includes(species)) {
        return prev.length > 1 ? prev.filter((s) => s !== species) : prev;
      }
      return [...prev, species];
    });
  };

  const handleCreateCustomBouquet = (e: FormEvent) => {
    e.preventDefault();
    const vesselMeta =
      BOUQUET_VESSEL_OPTIONS.find((v) => v.id === bouquetVessel) ?? BOUQUET_VESSEL_OPTIONS[0];
    const slot = TABLE_SLOTS[customAssets.length % TABLE_SLOTS.length];
    const speciesNames = bouquetSpecies
      .map((id) => BOUQUET_FLOWER_OPTIONS.find((o) => o.id === id)?.label.split(' ').pop() ?? id)
      .slice(0, 2)
      .join(' & ');
    const defaultLabel = `${bouquetAuthenticity === 'real' ? 'Fresh' : 'Faux Silk'} ${speciesNames} Bouquet`;
    const finalName = bouquetName.trim() || defaultLabel;

    const bouquetConfig: CustomBouquetSpec = {
      authenticity: bouquetAuthenticity,
      flowerTypes: bouquetSpecies,
      stemCount: Math.max(1, Math.round(bouquetStemCount)),
      vesselStyle: bouquetVessel,
      includeFoliage: bouquetIncludeFoliage,
    };

    const created: GeneratedDecorAssetSpec = {
      id: `bouquet-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: finalName,
      category: 'floral_bowl',
      materialFinish: vesselMeta.finish,
      primaryColorHex: bouquetVesselColor,
      secondaryColorHex: bouquetAuthenticity === 'real' ? '#4F6042' : '#7A7267',
      widthMeters: vesselMeta.widthMeters,
      heightMeters: vesselMeta.heightMeters,
      profilePoints: vesselMeta.profilePoints,
      hasHandles: false,
      hasFlorals: true,
      floralPalette: [bouquetPrimaryBloom, bouquetAccentBloom],
      hasCandleFlame: false,
      description: `${bouquetAuthenticity === 'real' ? 'Real fresh-cut' : 'Faux silk'} ${bouquetConfig.stemCount}-stem arrangement in ${vesselMeta.label.toLowerCase()}.`,
      bouquetConfig,
      positionX: slot.x,
      positionY: 0,
      positionZ: slot.z,
      rotationY: 0,
      scaleFactor: Math.max(0.05, bouquetScale),
    };

    setCustomAssets((prev) => [...prev, created]);
    setSelectedItemKey(`asset:${created.id}`);
    onSaveAsset?.(created);
    setBouquetModalOpen(false);
    setBouquetName('');
  };

  const handleToggleBuiltinLayer = (key: BuiltinLayerKey) => {
    setLayerVisibility((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleClearAllItems = () => {
    setLayerVisibility({
      linen: false,
      placeSettings: false,
      glassware: false,
      urn: false,
      candles: false,
      florals: false,
    });
    customAssets.forEach((a) => onRemoveAsset?.(a.id));
    setCustomAssets([]);
    setSelectedItemKey(null);
  };

  const handleResetSandboxTable = () => {
    setLayerVisibility({ ...DEFAULT_LAYER_VISIBILITY });
    setBuiltinTransforms(createInitialBuiltinTransforms());
    setTableLengthCm(340);
    setTableWidthCm(185);
    setExploded(0);
    setCameraPreset('centerpiece');
    setActiveStudioLook(null);
    applyStudioLookRef.current?.(DEFAULT_STUDIO_LOOK);
    stateRef.current.cameraPreset = 'centerpiece';
    stateRef.current.cameraTransitioning = true;
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setUploadError('Please upload a PNG, JPEG, or WebP image.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : null;
      if (result) {
        setPreviewDataUrl(result);
        setPreviewMimeType(file.type);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateAsset = async (e: FormEvent) => {
    e.preventDefault();
    if (!previewDataUrl) return;
    setIsGeneratingAsset(true);
    setUploadError(null);

    try {
      const res = await fetch('/api/generate-3d-asset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: previewDataUrl,
          mimeType: previewMimeType,
          itemHint,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate 3D asset from photo.');
      }

      const slot = TABLE_SLOTS[customAssets.length % TABLE_SLOTS.length];
      const created: GeneratedDecorAssetSpec = {
        ...data.asset,
        id: `custom-${Date.now()}`,
        thumbnailUrl: previewDataUrl,
        positionX: slot.x,
        positionY: 0,
        positionZ: slot.z,
        rotationY: 0,
        scaleFactor: 1,
      };

      setCustomAssets((prev) => [...prev, created]);
      setSelectedItemKey(`asset:${created.id}`);
      onSaveAsset?.(created);
      setUploadModalOpen(false);
      setPreviewDataUrl(null);
      setItemHint('');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to analyze image.');
    } finally {
      setIsGeneratingAsset(false);
    }
  };

  const buildTableItemSummary = useCallback(() => {
    const activeBuiltins = BUILTIN_TABLE_LAYERS.filter((l) => layerVisibility[l.key]).map(
      (l) => l.label
    );
    const added = customAssets.map((a) => a.name);
    const itemsList = [...activeBuiltins, ...added].join(', ') || 'Minimalist solid oak banquet table';
    return `${tableLengthCm}x${tableWidthCm}cm oak banquet table featuring: ${itemsList}`;
  }, [layerVisibility, customAssets, tableLengthCm, tableWidthCm]);

  const handleGenerateRealisticPicture = async (e: FormEvent) => {
    e.preventDefault();
    if (!realismPrompt.trim()) return;
    setIsGeneratingPicture(true);
    setPictureError(null);

    try {
      const res = await fetch('/api/sandbox-render-look', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: realismPrompt.trim(),
          itemSummary: buildTableItemSummary(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to generate realistic studio lighting.');
      }
      const look = data.look as StudioLookSpec;
      setActiveStudioLook(look);
      applyStudioLookRef.current?.(look);

      // Allow three lighting uniforms a frame to settle before capturing the studio still
      requestAnimationFrame(() => {
        const captured = capturePictureRef.current?.(look);
        if (captured) {
          setGeneratedPictureUrl(captured);
          onCaptureBriefSnapshot?.(captured);
        }
      });
    } catch (err) {
      setPictureError(err instanceof Error ? err.message : 'Failed to generate studio picture.');
    } finally {
      setIsGeneratingPicture(false);
    }
  };

  const handleSnapshotNow = () => {
    const look = activeStudioLook ?? DEFAULT_STUDIO_LOOK;
    const captured = capturePictureRef.current?.(look);
    if (captured) {
      setGeneratedPictureUrl(captured);
      onCaptureBriefSnapshot?.(captured);
    }
  };

  const handleDownloadPicture = () => {
    if (!generatedPictureUrl) return;
    const a = document.createElement('a');
    a.href = generatedPictureUrl;
    a.download = `yabes-table-render-${Date.now()}.png`;
    a.click();
  };

  const selectedAssetId =
    selectedItemKey?.startsWith('asset:') ? selectedItemKey.slice('asset:'.length) : null;
  const selectedAsset = selectedAssetId
    ? customAssets.find((a) => a.id === selectedAssetId) ?? null
    : null;
  const selectedBuiltin =
    selectedItemKey && !selectedItemKey.startsWith('asset:')
      ? builtinTransforms[selectedItemKey] ?? null
      : null;

  const updateSelectedAsset = (patch: Partial<GeneratedDecorAssetSpec>) => {
    if (!selectedAssetId) return;
    setCustomAssets((prev) =>
      prev.map((a) => {
        if (a.id !== selectedAssetId) return a;
        const updated = { ...a, ...patch };
        onSaveAsset?.(updated);
        return updated;
      })
    );
  };

  const updateSelectedBuiltin = (patch: Partial<BuiltinItemTransform>) => {
    if (!selectedBuiltin) return;
    setBuiltinTransforms((prev) => ({
      ...prev,
      [selectedBuiltin.key]: { ...prev[selectedBuiltin.key], ...patch },
    }));
  };

  const resetSelectedBuiltinSpot = () => {
    if (!selectedBuiltin) return;
    updateSelectedBuiltin({
      x: selectedBuiltin.defaultX,
      y: 0,
      z: selectedBuiltin.defaultZ,
      rotY: 0,
      scale: 1,
    });
  };

  const removeSelectedAsset = (id: string) => {
    setCustomAssets((prev) => prev.filter((a) => a.id !== id));
    onRemoveAsset?.(id);
    if (selectedAssetId === id) {
      setSelectedItemKey(null);
    }
  };

  const handleResetView = () => {
    setCameraPreset('centerpiece');
    setExploded(0);
    stateRef.current.cameraPreset = 'centerpiece';
    stateRef.current.cameraTransitioning = true;
  };

  return (
    <>
      {/* Placeholder spacer to prevent layout jump when enlarged */}
      {sandboxOpen && (
        <div
          aria-hidden="true"
          className="w-full h-[460px] md:h-[520px] rounded-2xl border border-[#1A1916]/10 bg-[#EFECE4]/50"
        />
      )}

      {/* Backdrop when enlarged into 3D Sandbox */}
      {sandboxOpen && (
        <div
          onClick={() => !uploadModalOpen && !bouquetModalOpen && setSandboxOpen(false)}
          className="fixed inset-0 z-[60] bg-[#1A1916]/60 transition-opacity"
        />
      )}

      {/* Single Live WebGL Stage: Compact Table Showcase -> Enlarged 3D Sandbox */}
      <div
        className={
          sandboxOpen
            ? 'fixed inset-2 sm:inset-4 md:inset-6 z-[70] rounded-2xl overflow-hidden border border-[#1A1916]/15 bg-[#FAF8F4] shadow-2xl flex flex-col'
            : 'relative w-full h-[460px] md:h-[520px] rounded-2xl overflow-hidden border border-[#1A1916]/10 bg-[#F2EFE8] group cursor-pointer'
        }
        onClick={() => {
          if (!sandboxOpen) {
            setSandboxOpen(true);
          }
        }}
      >
        {/* Top Header Bar (Only rendered when enlarged into Sandbox) */}
        {sandboxOpen && (
          <div className="px-4 sm:px-5 py-2.5 sm:py-3 bg-[#FAF8F4] border-b border-[#1A1916]/10 flex flex-wrap items-center justify-between gap-2 sm:gap-3 shrink-0">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[#C43C32] truncate">
                Interactive 3D Table Sandbox · {tableLengthCm} × {tableWidthCm} cm ·{' '}
                {PALETTE_CONFIGS[palette].label}
              </p>
              <h3 className="font-serif text-lg sm:text-xl font-semibold text-[#1A1916] truncate">
                Arrange Items &amp; Generate Realistic Photos
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('picture')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C43C32] hover:bg-[#A62F26] text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                <Camera className="w-3.5 h-3.5" />
                Generate Realistic Photo
              </button>
              <button
                type="button"
                onClick={handleClearAllItems}
                className="px-2.5 sm:px-3 py-1.5 rounded-lg border border-[#1A1916]/15 bg-white hover:bg-[#EFECE4] text-xs font-medium text-[#524E46] hover:text-[#1A1916] transition-colors cursor-pointer whitespace-nowrap"
              >
                Clear Table
              </button>
              <button
                type="button"
                onClick={handleResetSandboxTable}
                className="px-2.5 sm:px-3 py-1.5 rounded-lg border border-[#1A1916]/15 bg-white hover:bg-[#EFECE4] text-xs font-medium text-[#1A1916] transition-colors cursor-pointer whitespace-nowrap"
              >
                Reset Default
              </button>
              <button
                type="button"
                onClick={() => setSandboxOpen(false)}
                className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg bg-[#1A1916] hover:bg-[#C43C32] text-[#FAF8F4] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                Exit Sandbox
              </button>
            </div>
          </div>
        )}

        {/* Main Workspace Body */}
        <div
          className={
            sandboxOpen
              ? 'flex-1 min-h-0 min-w-0 flex flex-col lg:flex-row overflow-hidden'
              : 'relative w-full h-full overflow-hidden'
          }
        >
          {/* Left/Center 3D Viewport */}
          <div
            className={
              sandboxOpen
                ? 'relative flex-1 min-w-0 min-h-[220px] lg:min-h-0 overflow-hidden bg-[#F2EFE8]'
                : 'relative w-full h-full overflow-hidden bg-[#F2EFE8]'
            }
          >
            <div
              ref={mountRef}
              className={`w-full h-full ${
                sandboxOpen ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
              }`}
            />

            {contextLost && (
              <div className="absolute inset-0 flex items-center justify-center bg-[#F2EFE8] text-sm text-[#524E46]">
                Restoring 3D studio viewport...
              </div>
            )}

            {/* Compact Showcase Mode UI */}
            {!sandboxOpen && (
              <>
                <div className="pointer-events-none absolute top-4 left-4 md:top-5 md:left-5 bg-[#FAF8F4]/92 border border-[#1A1916]/10 rounded-lg px-3.5 py-2">
                  <p className="text-xs font-medium text-[#1A1916]">
                    Table Showcase · {PALETTE_CONFIGS[palette].label}
                  </p>
                  <p className="text-[11px] text-[#635E54]">
                    Click anywhere on the table to enlarge &amp; open the 3D sandbox
                  </p>
                </div>

                <div className="pointer-events-none absolute bottom-4 right-4 md:bottom-5 md:right-5">
                  <span className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1A1916] group-hover:bg-[#C43C32] text-[#FAF8F4] text-xs font-medium shadow-md transition-colors">
                    <Maximize2 className="w-3.5 h-3.5" />
                    Enlarge &amp; Open Sandbox
                  </span>
                </div>
              </>
            )}

            {/* Top-left subtle interaction badge in enlarged Sandbox */}
            {sandboxOpen && (
              <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#FAF8F4]/94 border border-[#1A1916]/12 text-[11px] font-medium text-[#1A1916]">
                  <Move className="w-3 h-3 text-[#C43C32]" />
                  Free roam: Orbit · Right-drag pan · Scroll zoom · WASD/QE fly · Drag any item anywhere
                </span>
                {gridlinesOn && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#1A1916] text-[#FAF8F4] text-[11px] font-mono">
                    {tableLengthCm} × {tableWidthCm} cm grid
                  </span>
                )}
              </div>
            )}

            {/* Enlarged Viewport Bottom Control Dock */}
            {sandboxOpen && (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 w-[min(820px,96%)] flex flex-col items-center pointer-events-none">
                <button
                  type="button"
                  onClick={() => setDockOpen((v) => !v)}
                  className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#FAF8F4]/96 border border-[#1A1916]/12 text-xs font-medium text-[#1A1916] hover:bg-white transition-colors cursor-pointer"
                >
                  {dockOpen ? (
                    <>
                      <ChevronDown className="w-3.5 h-3.5" />
                      Hide Viewport Controls
                    </>
                  ) : (
                    <>
                      <ChevronUp className="w-3.5 h-3.5" />
                      Show Viewport Controls
                    </>
                  )}
                </button>

                {dockOpen && (
                  <div className="pointer-events-auto w-full bg-[#FAF8F4]/96 border border-[#1A1916]/12 rounded-xl px-3.5 py-2.5 shadow-sm flex flex-wrap items-center justify-between gap-2">
                    <label className="flex items-center gap-2 text-xs text-[#524E46]">
                      <span className="font-medium text-[#1A1916] whitespace-nowrap">
                        Layer Inspect
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={exploded}
                        onChange={(e) => setExploded(Number(e.target.value))}
                        className="w-16 accent-[#C43C32] cursor-pointer"
                        aria-label="Inspect table setup layers"
                      />
                      <span className="font-mono text-[11px] tabular-nums w-8 text-right">
                        {exploded}%
                      </span>
                    </label>

                    <div className="flex items-center gap-1">
                      {(Object.keys(PALETTE_CONFIGS) as PalettePreset[]).map((key) => {
                        const cfg = PALETTE_CONFIGS[key];
                        const active = palette === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => {
                              setPalette(key);
                              onSelectZoneFromPreset?.(cfg.zoneName);
                            }}
                            className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              active
                                ? 'bg-[#1A1916] text-[#FAF8F4]'
                                : 'bg-[#EFECE4] text-[#524E46] hover:text-[#1A1916]'
                            }`}
                          >
                            <span
                              className="w-2 h-2 rounded-full border border-black/15 shrink-0"
                              style={{ backgroundColor: cfg.swatch }}
                              aria-hidden="true"
                            />
                            {cfg.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-1 bg-[#EFECE4] p-0.5 rounded-lg">
                      {(Object.keys(CAMERA_PRESETS) as CameraPreset[]).map((key) => {
                        const active = cameraPreset === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setCameraPreset(key)}
                            className={`px-2 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              active
                                ? 'bg-white text-[#1A1916] shadow-xs'
                                : 'text-[#635E54] hover:text-[#1A1916]'
                            }`}
                          >
                            {CAMERA_PRESETS[key].label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setGridlinesOn((v) => !v)}
                        aria-pressed={gridlinesOn}
                        title="Toggle 10 cm table gridlines"
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                          gridlinesOn
                            ? 'bg-[#1A1916] text-[#FAF8F4] border-[#1A1916]'
                            : 'bg-white text-[#524E46] border-[#1A1916]/12 hover:text-[#1A1916]'
                        }`}
                      >
                        <Grid3X3 className="w-3.5 h-3.5" />
                        Grid
                      </button>
                      <button
                        type="button"
                        onClick={() => setBreezeOn((v) => !v)}
                        aria-pressed={breezeOn}
                        title="Toggle meadow breeze"
                        className={`p-1.5 rounded-md border transition-colors cursor-pointer ${
                          breezeOn
                            ? 'bg-[#1A1916] text-[#FAF8F4] border-[#1A1916]'
                            : 'bg-white text-[#635E54] border-[#1A1916]/12 hover:text-[#1A1916]'
                        }`}
                      >
                        <Wind className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setCandleOn((v) => !v)}
                        aria-pressed={candleOn}
                        title="Toggle beeswax candlelight"
                        className={`p-1.5 rounded-md border transition-colors cursor-pointer ${
                          candleOn
                            ? 'bg-[#C43C32] text-white border-[#C43C32]'
                            : 'bg-white text-[#635E54] border-[#1A1916]/12 hover:text-[#1A1916]'
                        }`}
                      >
                        <Flame className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={handleResetView}
                        title="Reset 3D camera"
                        className="p-1.5 rounded-md border border-[#1A1916]/12 bg-white text-[#524E46] hover:text-[#1A1916] transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Sandbox & Realistic Picture Drawer */}
          {sandboxOpen && (
            <aside className="w-full h-[46%] max-h-[360px] lg:h-auto lg:max-h-none lg:w-[375px] xl:w-[400px] shrink-0 border-t lg:border-t-0 lg:border-l border-[#1A1916]/10 bg-[#FAF8F4] flex flex-col min-h-0 overflow-hidden">
              {/* Sandbox Mode Tabs */}
              <div className="p-3 border-b border-[#1A1916]/10 flex items-center gap-1.5 bg-[#F2EFE8] shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('items')}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    activeTab === 'items'
                      ? 'bg-[#1A1916] text-[#FAF8F4]'
                      : 'bg-white text-[#524E46] hover:text-[#1A1916] border border-[#1A1916]/10'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  Table &amp; Items ({customAssets.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('picture')}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    activeTab === 'picture'
                      ? 'bg-[#C43C32] text-[#FAF8F4]'
                      : 'bg-white text-[#524E46] hover:text-[#1A1916] border border-[#1A1916]/10'
                  }`}
                >
                  <Camera className="w-3.5 h-3.5" />
                  Realistic Photo
                </button>
              </div>

              {/* Tab Content Area */}
              <div className="flex-1 overflow-y-auto p-4 space-y-5">
                {activeTab === 'items' ? (
                  <>
                    {/* Section 0: Table Size (Sliders + Centimeters) & Gridlines */}
                    <div className="p-3.5 rounded-xl bg-white border border-[#1A1916]/12 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <Ruler className="w-3.5 h-3.5 text-[#C43C32]" />
                          <h4 className="text-xs font-semibold text-[#1A1916]">
                            Table Dimensions (cm)
                          </h4>
                        </div>
                        <button
                          type="button"
                          onClick={() => setGridlinesOn((v) => !v)}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                            gridlinesOn
                              ? 'bg-[#1A1916] text-[#FAF8F4] border-[#1A1916]'
                              : 'bg-[#FAF8F4] text-[#524E46] border-[#1A1916]/15 hover:text-[#1A1916]'
                          }`}
                        >
                          <Grid3X3 className="w-3 h-3" />
                          {gridlinesOn ? 'Grid On' : 'Add Gridlines'}
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {TABLE_SIZE_PRESETS.map((preset) => {
                          const isMatch =
                            tableLengthCm === preset.lengthCm && tableWidthCm === preset.widthCm;
                          return (
                            <button
                              key={preset.label}
                              type="button"
                              onClick={() =>
                                handleTableDimensionChange(preset.lengthCm, preset.widthCm)
                              }
                              className={`flex-1 py-1 px-2 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                                isMatch
                                  ? 'bg-[#1A1916] text-[#FAF8F4] border-[#1A1916]'
                                  : 'bg-[#FAF8F4] text-[#524E46] border-[#1A1916]/10 hover:border-[#1A1916]/30'
                              }`}
                            >
                              {preset.label} ({preset.lengthCm}×{preset.widthCm})
                            </button>
                          );
                        })}
                      </div>

                      <div className="space-y-2 text-[11px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#524E46] font-medium w-12">Length</span>
                          <input
                            type="range"
                            min={20}
                            max={Math.max(1200, tableLengthCm)}
                            step={5}
                            value={tableLengthCm}
                            onChange={(e) =>
                              handleTableDimensionChange(Number(e.target.value), tableWidthCm)
                            }
                            className="flex-1 accent-[#C43C32] cursor-pointer"
                            aria-label="Table length slider in cm"
                          />
                          <div className="flex items-center gap-1 shrink-0">
                            <input
                              type="number"
                              min={10}
                              value={tableLengthCm}
                              onChange={(e) =>
                                handleTableDimensionChange(
                                  Number(e.target.value) || 10,
                                  tableWidthCm
                                )
                              }
                              aria-label="Table length in centimeters"
                              className="w-16 px-1.5 py-0.5 rounded-md border border-[#1A1916]/15 bg-[#FAF8F4] font-mono text-[11px] text-right text-[#1A1916]"
                            />
                            <span className="text-[#635E54]">cm</span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#524E46] font-medium w-12">Width</span>
                          <input
                            type="range"
                            min={20}
                            max={Math.max(800, tableWidthCm)}
                            step={5}
                            value={tableWidthCm}
                            onChange={(e) =>
                              handleTableDimensionChange(tableLengthCm, Number(e.target.value))
                            }
                            className="flex-1 accent-[#C43C32] cursor-pointer"
                            aria-label="Table width slider in cm"
                          />
                          <div className="flex items-center gap-1 shrink-0">
                            <input
                              type="number"
                              min={10}
                              value={tableWidthCm}
                              onChange={(e) =>
                                handleTableDimensionChange(
                                  tableLengthCm,
                                  Number(e.target.value) || 10
                                )
                              }
                              aria-label="Table width in centimeters"
                              className="w-16 px-1.5 py-0.5 rounded-md border border-[#1A1916]/15 bg-[#FAF8F4] font-mono text-[11px] text-right text-[#1A1916]"
                            />
                            <span className="text-[#635E54]">cm</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Section 1: Selected Item Unrestricted Manual Arrangement Inspector */}
                    {(selectedAsset || selectedBuiltin) && (() => {
                      const posXCm = Math.round(
                        (selectedAsset ? selectedAsset.positionX : selectedBuiltin!.x) * 100
                      );
                      const posYCm = Math.round(
                        (selectedAsset ? (selectedAsset.positionY ?? 0) : selectedBuiltin!.y) * 100
                      );
                      const posZCm = Math.round(
                        (selectedAsset ? selectedAsset.positionZ : selectedBuiltin!.z) * 100
                      );
                      const rotDeg = Math.round(
                        ((selectedAsset ? selectedAsset.rotationY : selectedBuiltin!.rotY) * 180) /
                          Math.PI
                      );
                      const curScale = selectedAsset
                        ? selectedAsset.scaleFactor
                        : selectedBuiltin!.scale;
                      const spanX = Math.max(400, Math.round(tableLengthCm * 0.75), Math.abs(posXCm));
                      const spanZ = Math.max(300, Math.round(tableWidthCm * 0.75), Math.abs(posZCm));
                      const spanY = Math.max(200, Math.abs(posYCm));

                      return (
                        <div className="p-3.5 rounded-xl bg-white border-2 border-[#C43C32]/50 shadow-xs space-y-2.5 text-[11px]">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-[10px] font-semibold text-[#C43C32] uppercase tracking-wide">
                                Unrestricted Arrangement
                              </p>
                              <h5 className="text-xs font-semibold text-[#1A1916] truncate">
                                {selectedAsset ? selectedAsset.name : selectedBuiltin?.label}
                              </h5>
                            </div>
                            {selectedAsset ? (
                              <button
                                type="button"
                                onClick={() => removeSelectedAsset(selectedAsset.id)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#B42F25]/10 text-[#B42F25] hover:bg-[#B42F25] hover:text-white text-[11px] font-medium transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                                Remove
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={resetSelectedBuiltinSpot}
                                className="px-2 py-1 rounded-md bg-[#EFECE4] hover:bg-[#1A1916] text-[#1A1916] hover:text-white text-[11px] font-medium transition-colors cursor-pointer"
                              >
                                Reset Spot
                              </button>
                            )}
                          </div>

                          {selectedAsset && (
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[#524E46]">Quick Slot</span>
                              <select
                                aria-label="Table placement slot"
                                value={`${selectedAsset.positionX},${selectedAsset.positionZ}`}
                                onChange={(e) => {
                                  const [xStr, zStr] = e.target.value.split(',');
                                  updateSelectedAsset({
                                    positionX: Number(xStr),
                                    positionZ: Number(zStr),
                                  });
                                }}
                                className="px-2 py-1 rounded-md bg-[#FAF8F4] border border-[#1A1916]/12 text-[11px] text-[#1A1916]"
                              >
                                {TABLE_SLOTS.map((s) => (
                                  <option key={s.label} value={`${s.x},${s.z}`}>
                                    {s.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}

                          <div className="flex items-center justify-between gap-2 text-[#524E46]">
                            <span className="w-16 shrink-0">Left / Right</span>
                            <input
                              type="range"
                              min={-spanX}
                              max={spanX}
                              step={1}
                              value={posXCm}
                              onChange={(e) => {
                                const nextX = Number((Number(e.target.value) / 100).toFixed(2));
                                if (selectedAsset) updateSelectedAsset({ positionX: nextX });
                                else updateSelectedBuiltin({ x: nextX });
                              }}
                              className="flex-1 accent-[#C43C32] cursor-pointer"
                            />
                            <div className="flex items-center gap-0.5 shrink-0">
                              <input
                                type="number"
                                value={posXCm}
                                onChange={(e) => {
                                  const nextX = Number(((Number(e.target.value) || 0) / 100).toFixed(2));
                                  if (selectedAsset) updateSelectedAsset({ positionX: nextX });
                                  else updateSelectedBuiltin({ x: nextX });
                                }}
                                className="w-14 px-1 py-0.5 rounded border border-[#1A1916]/15 bg-[#FAF8F4] font-mono text-right text-[#1A1916]"
                              />
                              <span className="text-[10px] text-[#635E54]">cm</span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 text-[#524E46]">
                            <span className="w-16 shrink-0">Front / Back</span>
                            <input
                              type="range"
                              min={-spanZ}
                              max={spanZ}
                              step={1}
                              value={posZCm}
                              onChange={(e) => {
                                const nextZ = Number((Number(e.target.value) / 100).toFixed(2));
                                if (selectedAsset) updateSelectedAsset({ positionZ: nextZ });
                                else updateSelectedBuiltin({ z: nextZ });
                              }}
                              className="flex-1 accent-[#C43C32] cursor-pointer"
                            />
                            <div className="flex items-center gap-0.5 shrink-0">
                              <input
                                type="number"
                                value={posZCm}
                                onChange={(e) => {
                                  const nextZ = Number(((Number(e.target.value) || 0) / 100).toFixed(2));
                                  if (selectedAsset) updateSelectedAsset({ positionZ: nextZ });
                                  else updateSelectedBuiltin({ z: nextZ });
                                }}
                                className="w-14 px-1 py-0.5 rounded border border-[#1A1916]/15 bg-[#FAF8F4] font-mono text-right text-[#1A1916]"
                              />
                              <span className="text-[10px] text-[#635E54]">cm</span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 text-[#524E46]">
                            <span className="w-16 shrink-0">Height (Y)</span>
                            <input
                              type="range"
                              min={-spanY}
                              max={spanY}
                              step={1}
                              value={posYCm}
                              onChange={(e) => {
                                const nextY = Number((Number(e.target.value) / 100).toFixed(2));
                                if (selectedAsset) updateSelectedAsset({ positionY: nextY });
                                else updateSelectedBuiltin({ y: nextY });
                              }}
                              className="flex-1 accent-[#C43C32] cursor-pointer"
                            />
                            <div className="flex items-center gap-0.5 shrink-0">
                              <input
                                type="number"
                                value={posYCm}
                                onChange={(e) => {
                                  const nextY = Number(((Number(e.target.value) || 0) / 100).toFixed(2));
                                  if (selectedAsset) updateSelectedAsset({ positionY: nextY });
                                  else updateSelectedBuiltin({ y: nextY });
                                }}
                                className="w-14 px-1 py-0.5 rounded border border-[#1A1916]/15 bg-[#FAF8F4] font-mono text-right text-[#1A1916]"
                              />
                              <span className="text-[10px] text-[#635E54]">cm</span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 text-[#524E46]">
                            <span className="w-16 shrink-0">Rotate</span>
                            <input
                              type="range"
                              min={Math.min(-360, rotDeg)}
                              max={Math.max(360, rotDeg)}
                              step={5}
                              value={rotDeg}
                              onChange={(e) => {
                                const rad = (Number(e.target.value) * Math.PI) / 180;
                                if (selectedAsset) updateSelectedAsset({ rotationY: rad });
                                else updateSelectedBuiltin({ rotY: rad });
                              }}
                              className="flex-1 accent-[#C43C32] cursor-pointer"
                            />
                            <div className="flex items-center gap-0.5 shrink-0">
                              <input
                                type="number"
                                value={rotDeg}
                                onChange={(e) => {
                                  const rad = ((Number(e.target.value) || 0) * Math.PI) / 180;
                                  if (selectedAsset) updateSelectedAsset({ rotationY: rad });
                                  else updateSelectedBuiltin({ rotY: rad });
                                }}
                                className="w-14 px-1 py-0.5 rounded border border-[#1A1916]/15 bg-[#FAF8F4] font-mono text-right text-[#1A1916]"
                              />
                              <span className="text-[10px] text-[#635E54]">°</span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 text-[#524E46]">
                            <span className="w-16 shrink-0">Scale</span>
                            <input
                              type="range"
                              min={0.1}
                              max={Math.max(5, curScale)}
                              step={0.05}
                              value={curScale}
                              onChange={(e) => {
                                const nextScale = Math.max(0.05, Number(e.target.value));
                                if (selectedAsset) updateSelectedAsset({ scaleFactor: nextScale });
                                else updateSelectedBuiltin({ scale: nextScale });
                              }}
                              className="flex-1 accent-[#C43C32] cursor-pointer"
                            />
                            <div className="flex items-center gap-0.5 shrink-0">
                              <input
                                type="number"
                                min={0.05}
                                step={0.05}
                                value={Number(curScale.toFixed(2))}
                                onChange={(e) => {
                                  const nextScale = Math.max(0.05, Number(e.target.value) || 1);
                                  if (selectedAsset) updateSelectedAsset({ scaleFactor: nextScale });
                                  else updateSelectedBuiltin({ scale: nextScale });
                                }}
                                className="w-14 px-1 py-0.5 rounded border border-[#1A1916]/15 bg-[#FAF8F4] font-mono text-right text-[#1A1916]"
                              />
                              <span className="text-[10px] text-[#635E54]">x</span>
                            </div>
                          </div>
                        </div>
                      );
                    })()}

                    {/* Section 2: Add Studio Items, Custom Flowers Bouquet & Photo to 3D */}
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2">
                        <h4 className="text-xs font-semibold text-[#1A1916]">
                          Add Studio Items
                        </h4>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setBouquetModalOpen(true)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#1A1916] hover:bg-[#C43C32] text-white text-[11px] font-medium transition-colors cursor-pointer"
                          >
                            <Flower2 className="w-3 h-3" />
                            Custom Bouquet
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setUploadError(null);
                              setUploadModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#C43C32] hover:bg-[#A62F26] text-white text-[11px] font-medium transition-colors cursor-pointer"
                          >
                            <ImagePlus className="w-3 h-3" />
                            Photo to 3D
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        {SANDBOX_CATALOG_ITEMS.map((item) => (
                          <button
                            key={item.name}
                            type="button"
                            onClick={() => handleAddCatalogItem(item)}
                            className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-[#1A1916]/10 hover:border-[#C43C32]/50 text-left transition-colors cursor-pointer"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-[#1A1916] truncate">
                                {item.name}
                              </p>
                              <p className="text-[10px] text-[#635E54] capitalize truncate">
                                {item.materialFinish.replace('_', ' ')}
                              </p>
                            </div>
                            <Plus className="w-3.5 h-3.5 text-[#C43C32] shrink-0" />
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Section 3: Added Props & Custom Bouquets */}
                    <div>
                      <h4 className="text-xs font-semibold text-[#1A1916] mb-2">
                        Added Items &amp; Bouquets
                      </h4>

                      {customAssets.length === 0 ? (
                        <p className="text-xs text-[#635E54] bg-[#F2EFE8] rounded-xl p-3 border border-[#1A1916]/8">
                          No extra props added yet. Build a real or faux silk Custom Bouquet, add
                          a catalog piece, or upload a photo.
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          {customAssets.map((asset) => {
                            const key = `asset:${asset.id}`;
                            const isSelected = selectedItemKey === key;
                            return (
                              <div
                                key={asset.id}
                                className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 transition-colors ${
                                  isSelected
                                    ? 'bg-white border-[#C43C32] shadow-xs'
                                    : 'bg-white border-[#1A1916]/10'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => setSelectedItemKey(isSelected ? null : key)}
                                  className="flex-1 flex items-center gap-2 text-left min-w-0 cursor-pointer"
                                >
                                  <span
                                    className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/15"
                                    style={{
                                      backgroundColor:
                                        asset.floralPalette?.[0] ?? asset.primaryColorHex,
                                    }}
                                    aria-hidden="true"
                                  />
                                  <div className="min-w-0">
                                    <p className="text-xs font-medium text-[#1A1916] truncate">
                                      {asset.name}
                                    </p>
                                    <p className="text-[10px] text-[#635E54] truncate">
                                      {asset.bouquetConfig
                                        ? `${asset.bouquetConfig.authenticity === 'real' ? 'Real Fresh' : 'Fake / Faux Silk'} · ${asset.bouquetConfig.stemCount} stems`
                                        : `${Math.round(asset.positionX * 100)}cm, ${Math.round(asset.positionZ * 100)}cm`}
                                    </p>
                                  </div>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeSelectedAsset(asset.id)}
                                  title={`Remove ${asset.name}`}
                                  className="p-1 rounded-md text-[#B42F25] hover:bg-[#B42F25]/10 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Section 4: Movable Built-In Pieces & Layer Visibility */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="text-xs font-semibold text-[#1A1916]">
                          Arrange Built-In Pieces
                        </h4>
                        <button
                          type="button"
                          onClick={() => setBuiltinTransforms(createInitialBuiltinTransforms())}
                          className="text-[11px] text-[#635E54] hover:text-[#C43C32] underline cursor-pointer"
                        >
                          Reset All Spots
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 mb-3">
                        {Object.values(builtinTransforms).map((item) => {
                          const isSelected = selectedItemKey === item.key;
                          return (
                            <button
                              key={item.key}
                              type="button"
                              onClick={() =>
                                setSelectedItemKey(isSelected ? null : item.key)
                              }
                              className={`px-2.5 py-1.5 rounded-lg border text-left text-[11px] transition-colors cursor-pointer truncate ${
                                isSelected
                                  ? 'bg-[#1A1916] text-[#FAF8F4] border-[#1A1916]'
                                  : 'bg-white text-[#1A1916] border-[#1A1916]/10 hover:border-[#C43C32]/50'
                              }`}
                            >
                              {item.label}
                            </button>
                          );
                        })}
                      </div>

                      <h4 className="text-xs font-semibold text-[#1A1916] mb-2">
                        Base Table Dressing Visibility
                      </h4>
                      <div className="space-y-1.5">
                        {BUILTIN_TABLE_LAYERS.map((layer) => {
                          const visible = layerVisibility[layer.key];
                          return (
                            <div
                              key={layer.key}
                              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-[#1A1916]/10"
                            >
                              <div className="min-w-0">
                                <p
                                  className={`text-xs font-medium truncate ${
                                    visible ? 'text-[#1A1916]' : 'text-[#8C867B] line-through'
                                  }`}
                                >
                                  {layer.label}
                                </p>
                                <p className="text-[10px] text-[#635E54]">{layer.category}</p>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleToggleBuiltinLayer(layer.key)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                                  visible
                                    ? 'bg-[#EFECE4] text-[#524E46] hover:text-[#B42F25]'
                                    : 'bg-[#1A1916] text-[#FAF8F4] hover:bg-[#C43C32]'
                                }`}
                              >
                                {visible ? (
                                  <>
                                    <EyeOff className="w-3 h-3" />
                                    Remove
                                  </>
                                ) : (
                                  <>
                                    <Eye className="w-3 h-3" />
                                    Add Back
                                  </>
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </>
                ) : (
                  /* Tab 2: Prompt-Driven Realistic Studio Photo */
                  <form onSubmit={handleGenerateRealisticPicture} className="space-y-4">
                    <div>
                      <h4 className="text-xs font-semibold text-[#1A1916]">
                        Generate Realistic Photo with Custom Prompt
                      </h4>
                      <p className="text-[11px] text-[#635E54] mt-1 leading-relaxed">
                        Describe the daylight, shadow mood, and camera atmosphere you want, or pick
                        a preset below to render a realistic studio photograph of your arranged{' '}
                        {tableLengthCm} × {tableWidthCm} cm table.
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {REALISM_PROMPT_PRESETS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setRealismPrompt(preset.prompt)}
                          className="px-2.5 py-1 rounded-md bg-white border border-[#1A1916]/12 hover:border-[#C43C32] text-[11px] font-medium text-[#1A1916] transition-colors cursor-pointer"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-[#524E46] mb-1">
                        Custom Photo &amp; Lighting Prompt
                      </label>
                      <textarea
                        rows={3}
                        value={realismPrompt}
                        onChange={(e) => setRealismPrompt(e.target.value)}
                        placeholder="e.g. Golden hour sunlight across travertine and scarlet poppies, warm candle glow, 35mm editorial photo..."
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#1A1916]/14 text-xs text-[#1A1916] focus:outline-none focus:border-[#C43C32] resize-none"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        disabled={isGeneratingPicture || !realismPrompt.trim()}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-[#C43C32] hover:bg-[#A62F26] disabled:opacity-50 text-white text-xs font-medium transition-colors cursor-pointer"
                      >
                        {isGeneratingPicture ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                        {isGeneratingPicture
                          ? 'Staging Studio Photo...'
                          : 'Generate Realistic Photo'}
                      </button>

                      <button
                        type="button"
                        onClick={handleSnapshotNow}
                        title="Capture current 3D view directly"
                        className="px-3 py-2.5 rounded-lg border border-[#1A1916]/15 bg-white hover:bg-[#EFECE4] text-xs font-medium text-[#1A1916] transition-colors cursor-pointer"
                      >
                        Snapshot
                      </button>
                    </div>

                    {pictureError && (
                      <p className="text-xs text-[#B42F25] bg-[#B42F25]/8 border border-[#B42F25]/20 rounded-lg px-3 py-2">
                        {pictureError}
                      </p>
                    )}

                    {activeStudioLook && (
                      <div className="p-3 rounded-xl bg-[#F2EFE8] border border-[#1A1916]/10 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#1A1916]">
                            {activeStudioLook.title}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveStudioLook(null);
                              applyStudioLookRef.current?.(DEFAULT_STUDIO_LOOK);
                            }}
                            className="text-[11px] text-[#635E54] hover:text-[#1A1916] underline cursor-pointer"
                          >
                            Reset Light
                          </button>
                        </div>
                        <p className="text-[11px] text-[#524E46] leading-relaxed">
                          {activeStudioLook.artDirectionNote}
                        </p>
                      </div>
                    )}

                    {generatedPictureUrl && (
                      <div className="space-y-2.5 pt-2 border-t border-[#1A1916]/10">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-[#1A1916]">
                            Generated Realistic Photo
                          </span>
                          <div className="flex items-center gap-1.5">
                            {onCaptureBriefSnapshot && (
                              <button
                                type="button"
                                onClick={() => onCaptureBriefSnapshot(generatedPictureUrl)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#C43C32] hover:bg-[#A62F26] text-white text-[11px] font-medium transition-colors cursor-pointer"
                              >
                                Use in Decor Brief
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={handleDownloadPicture}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#1A1916] hover:bg-[#C43C32] text-white text-[11px] font-medium transition-colors cursor-pointer"
                            >
                              <Download className="w-3 h-3" />
                              Download PNG
                            </button>
                          </div>
                        </div>
                        <img
                          src={generatedPictureUrl}
                          alt="Generated realistic studio photograph of the arranged 3D banquet table"
                          className="w-full rounded-xl border border-[#1A1916]/12 shadow-sm object-cover"
                        />
                      </div>
                    )}
                  </form>
                )}
              </div>
            </aside>
          )}
        </div>

        {/* Custom Flowers Bouquet Designer Modal (Real Fresh vs. Fake/Faux Silk) */}
        <AnimatePresence>
          {bouquetModalOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setBouquetModalOpen(false)}
              className="fixed inset-0 z-[80] bg-[#1A1916]/55 flex items-center justify-center p-4"
            >
              <motion.form
                onSubmit={handleCreateCustomBouquet}
                initial={{ opacity: 0, y: 18, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.98 }}
                transition={{ duration: 0.24, ease: ATELIER_EASE }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-lg max-h-[90vh] flex flex-col bg-[#FAF8F4] border border-[#1A1916]/12 rounded-2xl shadow-xl overflow-hidden"
              >
                <div className="px-6 py-4 border-b border-[#1A1916]/10 flex items-center justify-between shrink-0">
                  <div>
                    <h3 className="font-serif text-2xl font-semibold text-[#1A1916]">
                      Custom Flowers Bouquet
                    </h3>
                    <p className="text-xs text-[#635E54]">
                      Compose a bespoke bouquet using real fresh botanicals or fake faux-silk stems.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBouquetModalOpen(false)}
                    aria-label="Close bouquet designer"
                    className="p-1.5 rounded-lg text-[#635E54] hover:text-[#1A1916] hover:bg-[#EFECE4] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-6 space-y-4 overflow-y-auto">
                  {/* Real vs Fake Flowers Toggle */}
                  <div>
                    <label className="block text-xs font-medium text-[#524E46] mb-1.5">
                      Stem &amp; Petal Material
                    </label>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setBouquetAuthenticity('real')}
                        className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                          bouquetAuthenticity === 'real'
                            ? 'bg-[#1A1916] text-[#FAF8F4] border-[#1A1916]'
                            : 'bg-white text-[#1A1916] border-[#1A1916]/12 hover:border-[#C43C32]'
                        }`}
                      >
                        <p className="text-xs font-semibold">Real Fresh Flowers</p>
                        <p
                          className={`text-[11px] mt-0.5 ${
                            bouquetAuthenticity === 'real' ? 'text-[#FAF8F4]/75' : 'text-[#635E54]'
                          }`}
                        >
                          Organic curved stems, velvety matte petals, sways in breeze
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setBouquetAuthenticity('fake')}
                        className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                          bouquetAuthenticity === 'fake'
                            ? 'bg-[#1A1916] text-[#FAF8F4] border-[#1A1916]'
                            : 'bg-white text-[#1A1916] border-[#1A1916]/12 hover:border-[#C43C32]'
                        }`}
                      >
                        <p className="text-xs font-semibold">Fake / Faux Silk Flowers</p>
                        <p
                          className={`text-[11px] mt-0.5 ${
                            bouquetAuthenticity === 'fake' ? 'text-[#FAF8F4]/75' : 'text-[#635E54]'
                          }`}
                        >
                          Wired architectural stems, satin-organza sheen, poised form
                        </p>
                      </button>
                    </div>
                  </div>

                  {/* Flower Species Mix */}
                  <div>
                    <label className="block text-xs font-medium text-[#524E46] mb-1.5">
                      Flower Species Mix (Select 1 or more)
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {BOUQUET_FLOWER_OPTIONS.map((sp) => {
                        const active = bouquetSpecies.includes(sp.id);
                        return (
                          <button
                            key={sp.id}
                            type="button"
                            onClick={() => handleToggleBouquetSpecies(sp.id)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#C43C32] text-white border-[#C43C32]'
                                : 'bg-white text-[#524E46] border-[#1A1916]/12 hover:border-[#1A1916]/35'
                            }`}
                          >
                            {sp.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Color Palette */}
                  <div>
                    <label className="block text-xs font-medium text-[#524E46] mb-1.5">
                      Bloom Palette
                    </label>
                    <div className="grid grid-cols-2 gap-1.5 mb-2">
                      {BOUQUET_COLOR_PRESETS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => {
                            setBouquetPrimaryBloom(preset.primary);
                            setBouquetAccentBloom(preset.accent);
                            setBouquetVesselColor(preset.vessel);
                          }}
                          className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white border border-[#1A1916]/12 hover:border-[#C43C32] text-[11px] font-medium text-[#1A1916] cursor-pointer"
                        >
                          <span className="flex -space-x-1 shrink-0">
                            <span
                              className="w-3 h-3 rounded-full border border-black/15"
                              style={{ backgroundColor: preset.primary }}
                            />
                            <span
                              className="w-3 h-3 rounded-full border border-black/15"
                              style={{ backgroundColor: preset.accent }}
                            />
                          </span>
                          <span className="truncate">{preset.label}</span>
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[11px]">
                      <label className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white border border-[#1A1916]/12">
                        <span className="text-[#524E46]">Primary</span>
                        <input
                          type="color"
                          value={bouquetPrimaryBloom}
                          onChange={(e) => setBouquetPrimaryBloom(e.target.value)}
                          className="w-6 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white border border-[#1A1916]/12">
                        <span className="text-[#524E46]">Accent</span>
                        <input
                          type="color"
                          value={bouquetAccentBloom}
                          onChange={(e) => setBouquetAccentBloom(e.target.value)}
                          className="w-6 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white border border-[#1A1916]/12">
                        <span className="text-[#524E46]">Vessel</span>
                        <input
                          type="color"
                          value={bouquetVesselColor}
                          onChange={(e) => setBouquetVesselColor(e.target.value)}
                          className="w-6 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Vessel / Wrap Style */}
                  <div>
                    <label className="block text-xs font-medium text-[#524E46] mb-1.5">
                      Vessel or Hand-Tied Wrap
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {BOUQUET_VESSEL_OPTIONS.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setBouquetVessel(v.id)}
                          className={`px-2.5 py-2 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                            bouquetVessel === v.id
                              ? 'bg-[#1A1916] text-[#FAF8F4] border-[#1A1916]'
                              : 'bg-white text-[#524E46] border-[#1A1916]/12 hover:border-[#1A1916]/35'
                          }`}
                        >
                          {v.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Stem Count & Scale (Unrestricted) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="space-y-1">
                      <div className="flex justify-between items-center text-[#524E46]">
                        <span>Stem Count</span>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min={1}
                            value={bouquetStemCount}
                            onChange={(e) =>
                              setBouquetStemCount(Math.max(1, Number(e.target.value) || 1))
                            }
                            className="w-14 px-1.5 py-0.5 rounded border border-[#1A1916]/15 bg-white font-mono text-right text-[#1A1916]"
                          />
                          <span>stems</span>
                        </div>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={Math.max(60, bouquetStemCount)}
                        step={1}
                        value={bouquetStemCount}
                        onChange={(e) => setBouquetStemCount(Number(e.target.value))}
                        className="w-full accent-[#C43C32] cursor-pointer"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between items-center text-[#524E46]">
                        <span>Bouquet Scale</span>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min={0.1}
                            step={0.05}
                            value={bouquetScale}
                            onChange={(e) =>
                              setBouquetScale(Math.max(0.1, Number(e.target.value) || 1))
                            }
                            className="w-14 px-1.5 py-0.5 rounded border border-[#1A1916]/15 bg-white font-mono text-right text-[#1A1916]"
                          />
                          <span>x</span>
                        </div>
                      </div>
                      <input
                        type="range"
                        min={0.2}
                        max={Math.max(4, bouquetScale)}
                        step={0.05}
                        value={bouquetScale}
                        onChange={(e) => setBouquetScale(Number(e.target.value))}
                        className="w-full accent-[#C43C32] cursor-pointer"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="inline-flex items-center gap-2 text-xs text-[#1A1916] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={bouquetIncludeFoliage}
                        onChange={(e) => setBouquetIncludeFoliage(e.target.checked)}
                        className="accent-[#C43C32] w-4 h-4 rounded cursor-pointer"
                      />
                      Include pinnate foliage &amp; meadow grass
                    </label>

                    <input
                      type="text"
                      value={bouquetName}
                      onChange={(e) => setBouquetName(e.target.value)}
                      placeholder="Optional bouquet name..."
                      className="flex-1 min-w-[170px] px-3 py-1.5 rounded-lg bg-white border border-[#1A1916]/12 text-xs text-[#1A1916] focus:outline-none focus:border-[#C43C32]"
                    />
                  </div>
                </div>

                <div className="px-6 py-4 bg-[#F2EFE8] border-t border-[#1A1916]/10 flex items-center justify-end gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => setBouquetModalOpen(false)}
                    className="px-4 py-2 text-xs font-medium text-[#524E46] hover:text-[#1A1916] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#C43C32] hover:bg-[#A62F26] text-white text-xs font-medium transition-colors cursor-pointer"
                  >
                    <Flower2 className="w-3.5 h-3.5" />
                    Add Bouquet to Table
                  </button>
                </div>
              </motion.form>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Upload Photo -> Generate 3D Asset Modal */}
        <AnimatePresence>
          {uploadModalOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => !isGeneratingAsset && setUploadModalOpen(false)}
              className="fixed inset-0 z-[80] bg-[#1A1916]/55 flex items-center justify-center p-4"
            >
              <motion.form
                onSubmit={handleGenerateAsset}
                initial={{ opacity: 0, y: 18, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.98 }}
                transition={{ duration: 0.24, ease: ATELIER_EASE }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md bg-[#FAF8F4] border border-[#1A1916]/12 rounded-2xl shadow-xl overflow-hidden"
              >
                <div className="px-6 py-4 border-b border-[#1A1916]/10 flex items-center justify-between">
                  <div>
                    <h3 className="font-serif text-2xl font-semibold text-[#1A1916]">
                      Photo to 3D Table Prop
                    </h3>
                    <p className="text-xs text-[#635E54]">
                      Upload a picture of a vase, glass, candle, or dish to place it in 3D.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isGeneratingAsset}
                    onClick={() => setUploadModalOpen(false)}
                    aria-label="Close upload modal"
                    className="p-1.5 rounded-lg text-[#635E54] hover:text-[#1A1916] hover:bg-[#EFECE4] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-6 space-y-4">
                  <label className="block border border-dashed border-[#1A1916]/25 hover:border-[#C43C32] rounded-xl bg-white p-5 text-center cursor-pointer transition-colors">
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleFileChange}
                      className="sr-only"
                    />
                    {previewDataUrl ? (
                      <div className="space-y-2">
                        <img
                          src={previewDataUrl}
                          alt="Uploaded decor item preview"
                          className="mx-auto max-h-44 rounded-lg object-contain"
                        />
                        <p className="text-xs text-[#635E54]">Click to replace photo</p>
                      </div>
                    ) : (
                      <div className="py-4 space-y-2">
                        <Upload className="w-6 h-6 mx-auto text-[#635E54]" />
                        <p className="text-sm font-medium text-[#1A1916]">
                          Choose a decor item photo
                        </p>
                        <p className="text-xs text-[#635E54]">PNG, JPEG, or WebP up to 7MB</p>
                      </div>
                    )}
                  </label>

                  <div>
                    <label className="block text-xs font-medium text-[#524E46] mb-1">
                      Optional Item Note
                    </label>
                    <input
                      type="text"
                      value={itemHint}
                      onChange={(e) => setItemHint(e.target.value)}
                      placeholder="e.g. tall ceramic pitcher, amber coupe, brass lantern"
                      className="w-full px-3 py-2 rounded-lg bg-white border border-[#1A1916]/12 text-xs text-[#1A1916] focus:outline-none focus:border-[#C43C32]"
                    />
                  </div>

                  {uploadError && (
                    <p className="text-xs text-[#B42F25] bg-[#B42F25]/8 border border-[#B42F25]/20 rounded-lg px-3 py-2">
                      {uploadError}
                    </p>
                  )}
                </div>

                <div className="px-6 py-4 bg-[#F2EFE8] border-t border-[#1A1916]/10 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    disabled={isGeneratingAsset}
                    onClick={() => setUploadModalOpen(false)}
                    className="px-4 py-2 text-xs font-medium text-[#524E46] hover:text-[#1A1916] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!previewDataUrl || isGeneratingAsset}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1A1916] hover:bg-[#C43C32] disabled:opacity-45 text-[#FAF8F4] text-xs font-medium transition-colors cursor-pointer"
                  >
                    {isGeneratingAsset && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    {isGeneratingAsset ? 'Generating 3D Asset...' : 'Generate & Add to Table'}
                  </button>
                </div>
              </motion.form>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}

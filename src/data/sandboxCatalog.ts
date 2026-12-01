import { GeneratedDecorAssetSpec } from '../types';

export type BuiltinLayerKey =
  | 'linen'
  | 'placeSettings'
  | 'glassware'
  | 'urn'
  | 'candles'
  | 'florals';

export interface BuiltinLayerMeta {
  key: BuiltinLayerKey;
  label: string;
  category: string;
}

export const BUILTIN_TABLE_LAYERS: BuiltinLayerMeta[] = [
  { key: 'florals', label: 'Iceland Poppy Florals', category: 'Botanical' },
  { key: 'urn', label: 'Ceramic Centerpiece Urn', category: 'Vessel' },
  { key: 'candles', label: 'Brass Taper Candlesticks', category: 'Lighting' },
  { key: 'glassware', label: 'Crystal Coupes', category: 'Glassware' },
  { key: 'placeSettings', label: 'Stoneware Chargers & Napkins', category: 'Tableware' },
  { key: 'linen', label: 'Belgian Linen Runner', category: 'Textile' },
];

export const DEFAULT_LAYER_VISIBILITY: Record<BuiltinLayerKey, boolean> = {
  linen: true,
  placeSettings: true,
  glassware: true,
  urn: true,
  candles: true,
  florals: true,
};

export type SandboxCatalogTemplate = Omit<
  GeneratedDecorAssetSpec,
  'id' | 'positionX' | 'positionZ' | 'rotationY' | 'scaleFactor'
>;

export const SANDBOX_CATALOG_ITEMS: SandboxCatalogTemplate[] = [
  {
    name: 'Scarlet Poppy Vase',
    category: 'floral_bowl',
    materialFinish: 'ceramic',
    primaryColorHex: '#DDD4C6',
    secondaryColorHex: '#8E806D',
    widthMeters: 0.22,
    heightMeters: 0.24,
    profilePoints: [
      { r: 0.24, y: 0 },
      { r: 0.34, y: 0.25 },
      { r: 0.44, y: 0.6 },
      { r: 0.3, y: 0.85 },
      { r: 0.33, y: 1 },
    ],
    hasHandles: false,
    hasFlorals: true,
    floralPalette: ['#C43C32', '#E56D4A'],
    hasCandleFlame: false,
    description: 'Hand-thrown stoneware bud vase with scarlet poppy stems.',
  },
  {
    name: 'Brass Taper Candle',
    category: 'candleholder',
    materialFinish: 'brushed_metal',
    primaryColorHex: '#C9A35B',
    secondaryColorHex: '#F7EED8',
    widthMeters: 0.12,
    heightMeters: 0.34,
    profilePoints: [
      { r: 0.42, y: 0 },
      { r: 0.36, y: 0.08 },
      { r: 0.14, y: 0.18 },
      { r: 0.12, y: 0.65 },
      { r: 0.24, y: 0.72 },
      { r: 0.14, y: 1 },
    ],
    hasHandles: false,
    hasFlorals: false,
    floralPalette: [],
    hasCandleFlame: true,
    description: 'Turned brushed-brass candlestick with warm lit beeswax taper.',
  },
  {
    name: 'Travertine Cosmos Bowl',
    category: 'floral_bowl',
    materialFinish: 'matte_stone',
    primaryColorHex: '#DFD8CC',
    secondaryColorHex: '#A79E8D',
    widthMeters: 0.28,
    heightMeters: 0.14,
    profilePoints: [
      { r: 0.22, y: 0 },
      { r: 0.24, y: 0.22 },
      { r: 0.44, y: 0.62 },
      { r: 0.48, y: 1 },
    ],
    hasHandles: false,
    hasFlorals: true,
    floralPalette: ['#FAF7F0', '#F2D6DC'],
    hasCandleFlame: false,
    description: 'Low carved travertine footed bowl holding ivory cosmos blooms.',
  },
  {
    name: 'Fluted Crystal Coupe',
    category: 'glassware',
    materialFinish: 'glass',
    primaryColorHex: '#F9FBFD',
    secondaryColorHex: '#D5DCE2',
    widthMeters: 0.14,
    heightMeters: 0.22,
    profilePoints: [
      { r: 0.38, y: 0 },
      { r: 0.1, y: 0.1 },
      { r: 0.09, y: 0.62 },
      { r: 0.45, y: 0.85 },
      { r: 0.48, y: 1 },
    ],
    hasHandles: false,
    hasFlorals: false,
    floralPalette: [],
    hasCandleFlame: false,
    description: 'Optical clear stemmed crystal coupe glass.',
  },
  {
    name: 'Terracotta Amphora',
    category: 'vessel',
    materialFinish: 'ceramic',
    primaryColorHex: '#BC6C4D',
    secondaryColorHex: '#633A2A',
    widthMeters: 0.22,
    heightMeters: 0.34,
    profilePoints: [
      { r: 0.2, y: 0 },
      { r: 0.38, y: 0.32 },
      { r: 0.44, y: 0.58 },
      { r: 0.22, y: 0.84 },
      { r: 0.27, y: 1 },
    ],
    hasHandles: true,
    hasFlorals: false,
    floralPalette: [],
    hasCandleFlame: false,
    description: 'Warm matte terracotta table pitcher with twin arched handles.',
  },
  {
    name: 'Glass Hurricane Lantern',
    category: 'candleholder',
    materialFinish: 'glass',
    primaryColorHex: '#F4F1EA',
    secondaryColorHex: '#463C32',
    widthMeters: 0.16,
    heightMeters: 0.26,
    profilePoints: [
      { r: 0.38, y: 0 },
      { r: 0.42, y: 0.22 },
      { r: 0.44, y: 0.66 },
      { r: 0.36, y: 1 },
    ],
    hasHandles: false,
    hasFlorals: false,
    floralPalette: [],
    hasCandleFlame: true,
    description: 'Clear glass hurricane cylinder protecting an inner pillar flame.',
  },
];

export const REALISM_PROMPT_PRESETS: { label: string; prompt: string }[] = [
  {
    label: 'Golden Hour',
    prompt:
      'Golden hour Tuscan terrace sunlight streaming from the right, warm honey shadows across linen, editorial 35mm photography',
  },
  {
    label: 'Candlelit Evening',
    prompt:
      'Intimate late-evening banquet in dim moody room lighting, warm glowing beeswax tapers and soft highlights on crystal glassware',
  },
  {
    label: 'Morning Conservatory',
    prompt:
      'Crisp overcast morning glasshouse daylight, clean travertine bounce light, natural petal sheen and soft neutral shadows',
  },
  {
    label: 'Gallery Spotlight',
    prompt:
      'Dramatic editorial studio key light with crisp rim light illuminating scarlet poppy petals against a warm stone backdrop',
  },
];

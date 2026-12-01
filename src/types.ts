export type TableZone =
  | 'Grand Conservatory'
  | 'Courtyard Terrace'
  | 'Glasshouse Pavilion'
  | 'Velvet Alcove';

export type SetupStatus = 'verified' | 'in_setup' | 'ready' | 'needs_attention';
export type RecapPeriod = 'today' | 'week' | 'month';

export type AtelierRole = 'crew' | 'admin' | 'developer';
export type AtelierLanguage = 'id' | 'en';
export type AtelierPage =
  | 'home'
  | 'calendar'
  | 'brief'
  | 'rundown'
  | 'rekap'
  | 'gudang'
  | 'studio3d'
  | 'admin';

export interface TablePieces {
  linens: number;
  chargers: number;
  tapers: number;
  vessels: number;
  stemware: number;
}

export interface DecorTableRecord {
  id: string;
  tableCode: string;
  title: string;
  zone: TableZone;
  leadWorker: string;
  shiftTime: string;
  scheduledDate: string; // YYYY-MM-DD
  period: RecapPeriod;
  floralRecipe: string;
  stemCount: number;
  hoursLogged: number;
  status: SetupStatus;
  pieces: TablePieces;
  damagedCount: number;
  notes: string;
  imageUrl?: string;
}

export interface LookbookArrangement {
  id: string;
  title: string;
  zone: string;
  seasonNote: string;
  imageUrl: string;
  linenSpec: string;
  vesselSpec: string;
  stemRecipe: string[];
  candleCount: number;
  tableCapacity: string;
  updatedAt?: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  category: 'Linens' | 'Tableware' | 'Candles' | 'Vessels';
  dispatched: number;
  returned: number;
  inCare: number;
  unit: string;
}

export type DealPaymentStatus = 'Lunas' | 'DP' | 'Pending';

export interface TeamCloserMember {
  id: string;
  name: string;
  email?: string;
  role: 'crew' | 'admin';
  closerColorHex: string;
  grantedBy?: string;
  updatedAt: string;
}

export interface MonthlyDealRecap {
  id: string;
  monthKey: string; // YYYY-MM e.g. '2026-08'
  dealingDate: string; // YYYY-MM-DD
  clientName: string;
  closerMemberId: string;
  jenisDecor: string;
  tempat: string;
  eventDate: string; // YYYY-MM-DD
  startTime?: string; // HH:mm e.g. '18:00'
  totalRp: number;
  transferRp: number;
  status: DealPaymentStatus;
  chargeRp?: number;
  verifiedBy?: string;
  notes?: string;
}

export interface RundownRow {
  id: string;
  noLabel: string; // '' allowed for sub-rows matching Screenshot 2
  waktu: string;
  durasi: string;
  agenda: string;
  pic: string;
  catatan: string;
}

export interface EventRundown {
  id: string;
  linkedDealId?: string;
  eventTitle: string; // e.g. "RUNDOWN MICHELL'S BIRTHDAY"
  subtitle: string; // e.g. "Waktu mulai: 19.00 WIB | Rundown fleksibel dan dapat disesuaikan dengan kondisi acara"
  accentHex: string; // '#FF00FF'
  rows: RundownRow[];
  updatedAt: string;
}

export interface EventDecorBrief {
  id: string;
  linkedDealId: string;
  eventTitle: string;
  clientName: string;
  tempat: string;
  eventDate: string; // YYYY-MM-DD
  jenisDecor: string;
  paletteColors: string[];
  paletteNotes: string;
  floralRecipe: string;
  linenTablewareSpec: string;
  lightingPropNotes: string;
  crewInstructions: string;
  attachedSnapshotUrl?: string;
  updatedAt: string;
}

export type GudangVariantKind = 'standard' | 'textile';

export interface GudangSlotItem {
  id: string;
  category: string;
  name: string;
  color?: string;
  sizeMeters?: string;
  qty: number;
  unit: string;
  variantKind: GudangVariantKind;
  notes?: string;
}

export interface GudangSlot {
  id: string;
  slotCode: string; // e.g. '01_Decor Utama'
  description: string; // e.g. 'Perlengkapan Dekorasi'
  bannerTitle?: string; // e.g. 'Perlengkapan Dekorasi Utama'
  items: GudangSlotItem[];
}

export interface AtelierSession {
  sessionToken: string;
  operatorName: string;
  email?: string;
  role: AtelierRole;
  authMethod: 'token' | 'google';
  memberId?: string;
}

export type AssetMaterialFinish =
  | 'ceramic'
  | 'glass'
  | 'brushed_metal'
  | 'matte_stone'
  | 'wood'
  | 'fabric';

export interface LatheProfilePoint {
  r: number;
  y: number;
}

export type FlowerAuthenticity = 'real' | 'fake';
export type BouquetFlowerType = 'poppy' | 'rose' | 'cosmos' | 'ranunculus' | 'chamomile';
export type BouquetVesselStyle = 'ceramic_urn' | 'glass_vase' | 'stone_bowl' | 'linen_wrap';

export interface CustomBouquetSpec {
  authenticity: FlowerAuthenticity;
  flowerTypes: BouquetFlowerType[];
  stemCount: number;
  vesselStyle: BouquetVesselStyle;
  includeFoliage: boolean;
}

export interface GeneratedDecorAssetSpec {
  id: string;
  name: string;
  category: 'vessel' | 'candleholder' | 'glassware' | 'plateware' | 'floral_bowl' | 'sculpture';
  materialFinish: AssetMaterialFinish;
  primaryColorHex: string;
  secondaryColorHex: string;
  widthMeters: number;
  heightMeters: number;
  profilePoints: LatheProfilePoint[];
  hasHandles: boolean;
  hasFlorals: boolean;
  floralPalette: string[];
  hasCandleFlame: boolean;
  description: string;
  thumbnailUrl?: string;
  bouquetConfig?: CustomBouquetSpec;
  positionX: number;
  positionY?: number;
  positionZ: number;
  rotationY: number;
  scaleFactor: number;
}

export interface StudioWeatherData {
  locationLabel: string;
  tempC: number;
  humidity: number;
  windKmh: number;
  condition: string;
  weatherCode: number;
  idealStorageC: string;
  idealHumidity: string;
  guidance: string;
}

export type TimeOfDayPeriod = 'morning' | 'afternoon' | 'dusk' | 'night';
export type TimeOfDayPreference = 'auto' | TimeOfDayPeriod;

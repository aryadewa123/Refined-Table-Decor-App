import type {
  DecorTableRecord,
  EventDecorBrief,
  InventoryItem,
  LookbookArrangement,
} from '../types';
import {
  INITIAL_DECOR_BRIEFS as RAW_BRIEFS,
  INITIAL_MONTHLY_DEALS,
  INITIAL_RUNDOWNS,
  INITIAL_TEAM_CLOSERS,
} from './atelierSeeds';
import conservatoryImg from '../assets/images/table_poppy_conservatory_1795811111811.jpg';
import courtyardImg from '../assets/images/table_courtyard_linen_1795811112119.jpg';
import glasshouseImg from '../assets/images/table_glasshouse_taper_1795811112391.jpg';
import alcoveImg from '../assets/images/table_velvet_alcove_1795811113584.jpg';
import prepImg from '../assets/images/table_botanical_prep_1795811113382.jpg';

export { INITIAL_MONTHLY_DEALS, INITIAL_RUNDOWNS, INITIAL_TEAM_CLOSERS };

const BRIEF_IMAGES: Record<string, string> = {
  'brief-nov-01': conservatoryImg,
  'brief-nov-02': glasshouseImg,
  'brief-sep-01': courtyardImg,
};

export const INITIAL_DECOR_BRIEFS: EventDecorBrief[] = RAW_BRIEFS.map((b) => ({
  ...b,
  attachedSnapshotUrl: b.attachedSnapshotUrl || BRIEF_IMAGES[b.id],
}));

export const LOOKBOOK_ARRANGEMENTS: LookbookArrangement[] = [
  {
    id: 'arr-conservatory',
    title: 'Yabes Conservatory Banquet',
    zone: 'Table & Floral Signature',
    seasonNote: 'Signature Long Table · 24 Guests',
    imageUrl: conservatoryImg,
    linenSpec: 'Alabaster washed Belgian linen runner, 420cm',
    vesselSpec: 'Hand-thrown bone ceramic urns & brass taper holders',
    stemRecipe: [
      'Scarlet Iceland Poppies (36 stems)',
      'Crimson Ranunculus (24 stems)',
      'Wild Meadow Oat Grass (18 bunches)',
      'Chamomile Sprigs (14 stems)',
    ],
    candleCount: 16,
    tableCapacity: '24 seats',
  },
  {
    id: 'arr-courtyard',
    title: 'Oat Linen & Chamomile Courtyard',
    zone: 'Garden & Stone Venue',
    seasonNote: 'Afternoon Stone Terrace · 12 Guests',
    imageUrl: courtyardImg,
    linenSpec: 'Natural oat-weave Belgian linen with frayed hem',
    vesselSpec: 'Low aged terracotta footed bowls',
    stemRecipe: [
      'Wild Feverfew Chamomile (30 stems)',
      'Apricot Garden Roses (18 stems)',
      'White Cosmos (16 stems)',
      'Queen Anne Lace (12 stems)',
    ],
    candleCount: 0,
    tableCapacity: '12 seats',
  },
  {
    id: 'arr-glasshouse',
    title: 'Travertine Minimalist Cosmos',
    zone: 'Intimate Glasshouse',
    seasonNote: 'Sunlit Architectural Setting · 8 Guests',
    imageUrl: glasshouseImg,
    linenSpec: 'Sage-gray linen napkins tied with dried poppy pods',
    vesselSpec: 'Fluted clear borosilicate bud vases',
    stemRecipe: [
      'Pure White Cosmos (16 stems)',
      'Dried Papaver Seed Pods (8 stems)',
      'Fine Meadow Feather Grass (10 stems)',
    ],
    candleCount: 6,
    tableCapacity: '8 seats',
  },
  {
    id: 'arr-alcove',
    title: 'Espresso Linen & Scarlet Ikebana',
    zone: 'Evening Dinner',
    seasonNote: 'Evening Hearth Table · 4 Guests',
    imageUrl: alcoveImg,
    linenSpec: 'Heavyweight espresso-taupe linen round drape',
    vesselSpec: 'Matte black stoneware kenzan bowl',
    stemRecipe: [
      'Scarlet Shirley Poppies (14 stems)',
      'Curved Pussy Willow Branches (6 stems)',
      'Wild Foxtail Grass (8 stems)',
    ],
    candleCount: 8,
    tableCapacity: '4 seats',
  },
  {
    id: 'arr-prep',
    title: 'Atelier Prep & Brass Finishers',
    zone: 'Studio Conditioning',
    seasonNote: 'Studio Conditioning Bench · Morning Shift',
    imageUrl: prepImg,
    linenSpec: 'Rose-clay & raw flax linen napkin bundles',
    vesselSpec: 'Salt-glazed stoneware crocks & brass snuffer trays',
    stemRecipe: [
      'Fresh-cut Red Poppies (60 stems conditioned)',
      'Wild Meadow Foliage (25 bunches)',
    ],
    candleCount: 24,
    tableCapacity: 'Prep Batch',
  },
];

export const INITIAL_DECOR_RECORDS: DecorTableRecord[] = [
  {
    id: 'rec-01',
    tableCode: 'TBL 01–04',
    title: 'Conservatory East Banquet',
    zone: 'Grand Conservatory',
    leadWorker: 'Arya Dewa',
    shiftTime: '08:30 – 12:30',
    scheduledDate: '2026-11-27',
    period: 'today',
    floralRecipe: 'Scarlet Poppies · Ranunculus · Meadow Grass',
    stemCount: 340,
    hoursLogged: 4.0,
    status: 'verified',
    pieces: {
      linens: 24,
      chargers: 24,
      tapers: 16,
      vessels: 8,
      stemware: 48,
    },
    damagedCount: 0,
    notes: 'All brass holders polished; beeswax tapers trimmed to 10mm prior to lighting.',
    imageUrl: conservatoryImg,
  },
];

export const INITIAL_INVENTORY: InventoryItem[] = [];

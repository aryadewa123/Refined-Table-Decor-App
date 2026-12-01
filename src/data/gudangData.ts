import type { GudangSlot } from '../types';

export const INITIAL_GUDANG_SLOTS: GudangSlot[] = [
  {
    id: 'slot-01',
    slotCode: '01_Decor Utama',
    description: 'Perlengkapan Dekorasi',
    bannerTitle: 'Perlengkapan Dekorasi Utama',
    items: [
      // Crystal
      { id: 'du-1', variantKind: 'standard', category: 'Crystal', name: 'XS Gold', qty: 10, unit: 'pcs' },
      { id: 'du-2', variantKind: 'standard', category: 'Crystal', name: 'S Gold', qty: 5, unit: 'pcs' },
      { id: 'du-3', variantKind: 'standard', category: 'Crystal', name: 'M Gold', qty: 4, unit: 'pcs' },
      { id: 'du-4', variantKind: 'standard', category: 'Crystal', name: 'L Gold', qty: 9, unit: 'pcs' },
      { id: 'du-5', variantKind: 'standard', category: 'Crystal', name: 'XL Gold', qty: 2, unit: 'pcs' },
      { id: 'du-6', variantKind: 'standard', category: 'Crystal', name: 'Vas Gold', qty: 8, unit: 'pcs' },
      { id: 'du-7', variantKind: 'standard', category: 'Crystal', name: 'Gelas L Gold', qty: 7, unit: 'pcs' },
      { id: 'du-8', variantKind: 'standard', category: 'Crystal', name: 'Gelas XL Gold', qty: 7, unit: 'pcs' },
      { id: 'du-9', variantKind: 'standard', category: 'Crystal', name: 'XS Silver', qty: 2, unit: 'pcs' },
      { id: 'du-10', variantKind: 'standard', category: 'Crystal', name: 'S Silver', qty: 2, unit: 'pcs' },
      { id: 'du-11', variantKind: 'standard', category: 'Crystal', name: 'M Silver', qty: 2, unit: 'pcs' },
      { id: 'du-12', variantKind: 'standard', category: 'Crystal', name: 'Tiang L Gold', qty: 1, unit: 'pcs' },
      { id: 'du-13', variantKind: 'standard', category: 'Crystal', name: 'Tiang XL Gold', qty: 1, unit: 'pcs' },
      { id: 'du-14', variantKind: 'standard', category: 'Crystal', name: 'Lampu Silver', qty: 2, unit: 'pcs' },

      // Lilin Gelas
      { id: 'du-15', variantKind: 'standard', category: 'Lilin Gelas', name: 'XS Putih', qty: 48, unit: 'pcs' },
      { id: 'du-16', variantKind: 'standard', category: 'Lilin Gelas', name: 'XS Warna-warni', qty: 48, unit: 'pcs' },
      { id: 'du-17', variantKind: 'standard', category: 'Lilin Gelas', name: 'XS Kuning', qty: 61, unit: 'pcs' },
      { id: 'du-18', variantKind: 'standard', category: 'Lilin Gelas', name: 'S', qty: 6, unit: 'pcs' },
      { id: 'du-19', variantKind: 'standard', category: 'Lilin Gelas', name: 'M', qty: 3, unit: 'pcs' },
      { id: 'du-20', variantKind: 'standard', category: 'Lilin Gelas', name: 'L', qty: 8, unit: 'pcs' },
      { id: 'du-21', variantKind: 'standard', category: 'Lilin Gelas', name: 'Jumbo', qty: 8, unit: 'pcs' },
      { id: 'du-22', variantKind: 'standard', category: 'Lilin Gelas', name: 'Leleh', qty: 6, unit: 'pcs' },

      // Frame
      { id: 'du-23', variantKind: 'standard', category: 'Frame', name: 'Coklat 4R', qty: 4, unit: 'pcs' },
      { id: 'du-24', variantKind: 'standard', category: 'Frame', name: 'Hitam 4R', qty: 6, unit: 'pcs' },
      { id: 'du-25', variantKind: 'standard', category: 'Frame', name: 'Putih 5R', qty: 1, unit: 'pcs' },
      { id: 'du-26', variantKind: 'standard', category: 'Frame', name: 'Standing', qty: 4, unit: 'pcs' },
      { id: 'du-27', variantKind: 'standard', category: 'Frame', name: 'Lilin Kecil', qty: 6, unit: 'pcs' },

      // Tusuk Sate
      { id: 'du-28', variantKind: 'standard', category: 'Tusuk Sate', name: 'Tusuk Sate', qty: 5, unit: 'pack' },

      // Candle Holder
      { id: 'du-29', variantKind: 'standard', category: 'Candle Holder', name: 'Kaca', qty: 12, unit: 'pcs' },
      { id: 'du-30', variantKind: 'standard', category: 'Candle Holder', name: 'Hitam', qty: 3, unit: 'pcs' },
      { id: 'du-31', variantKind: 'standard', category: 'Candle Holder', name: 'S Gold', qty: 4, unit: 'pcs' },
      { id: 'du-32', variantKind: 'standard', category: 'Candle Holder', name: 'M Gold', qty: 31, unit: 'pcs' },
      { id: 'du-33', variantKind: 'standard', category: 'Candle Holder', name: 'L Gold', qty: 4, unit: 'pcs' },

      // Mutiara
      { id: 'du-34', variantKind: 'standard', category: 'Mutiara', name: 'Mutiara (kresek merah)', qty: 1, unit: 'kresek' },

      // Gelas
      { id: 'du-35', variantKind: 'standard', category: 'Gelas', name: 'L', qty: 2, unit: '6pcs/box' },
      { id: 'du-36', variantKind: 'standard', category: 'Gelas', name: 'XL', qty: 11, unit: '6pcs/box' },

      // Tatakan kayu
      { id: 'du-37', variantKind: 'standard', category: 'Tatakan kayu', name: 'Bulat', qty: 12, unit: 'pcs' },
      { id: 'du-38', variantKind: 'standard', category: 'Tatakan kayu', name: 'Kayu', qty: 11, unit: 'pcs' },

      // Tier Kue
      { id: 'du-39', variantKind: 'standard', category: 'Tier Kue', name: 'Tingkat', qty: 2, unit: 'pcs' },
      { id: 'du-40', variantKind: 'standard', category: 'Tier Kue', name: 'Bulat M', qty: 1, unit: 'pcs' },
      { id: 'du-41', variantKind: 'standard', category: 'Tier Kue', name: 'Kotak', qty: 6, unit: 'pcs' },
      { id: 'du-42', variantKind: 'standard', category: 'Tier Kue', name: 'Aklirik', qty: 2, unit: 'pcs' },
      { id: 'du-43', variantKind: 'standard', category: 'Tier Kue', name: 'Bulat L', qty: 1, unit: 'pcs' },

      // Lilin Panjang
      { id: 'du-44', variantKind: 'standard', category: 'Lilin Panjang', name: 'Panjang Hitam', qty: 7, unit: 'pcs' },
      { id: 'du-45', variantKind: 'standard', category: 'Lilin Panjang', name: 'Panjang Putih', qty: 48, unit: 'pcs' },
      { id: 'du-46', variantKind: 'standard', category: 'Lilin Panjang', name: 'Tatakan Lilin', qty: 2, unit: 'pcs' },
      { id: 'du-47', variantKind: 'standard', category: 'Lilin Panjang', name: 'Lilin Asli Merah', qty: 12, unit: 'pcs' },
      { id: 'du-48', variantKind: 'standard', category: 'Lilin Panjang', name: 'Warna-warni', qty: 4, unit: 'pcs' },

      // Standing Nomor Meja
      { id: 'du-49', variantKind: 'standard', category: 'Standing Nomor Meja', name: 'Silver', qty: 18, unit: 'pcs' },

      // Box
      { id: 'du-50', variantKind: 'standard', category: 'Box', name: 'Gold', qty: 1, unit: 'pcs' },
      { id: 'du-51', variantKind: 'standard', category: 'Box', name: 'Silver', qty: 2, unit: 'pcs' },

      // Glass Dome & Tetarium
      { id: 'du-52', variantKind: 'standard', category: 'Glass Dome', name: 'Glass Dome', qty: 2, unit: 'pcs' },
      { id: 'du-53', variantKind: 'standard', category: 'Tetarium', name: 'Tetarium', qty: 2, unit: 'pcs' },

      // Vas
      { id: 'du-54', variantKind: 'standard', category: 'Vas', name: 'Gelas', qty: 12, unit: 'pcs' },
      { id: 'du-55', variantKind: 'standard', category: 'Vas', name: 'Mini Putih', qty: 12, unit: 'pcs' },
      { id: 'du-56', variantKind: 'standard', category: 'Vas', name: 'Putih S', qty: 3, unit: 'pcs' },
      { id: 'du-57', variantKind: 'standard', category: 'Vas', name: 'Putih M', qty: 7, unit: 'pcs' },
      { id: 'du-58', variantKind: 'standard', category: 'Vas', name: 'Putih L', qty: 5, unit: 'pcs' },
      { id: 'du-59', variantKind: 'standard', category: 'Vas', name: 'Jumbo', qty: 1, unit: 'pcs' },

      // Lampu Botol
      { id: 'du-60', variantKind: 'standard', category: 'Lampu Botol', name: 'Warna-warni', qty: 1, unit: 'pack' },

      // Right Block — Runner (textile)
      { id: 'du-r1', variantKind: 'textile', category: 'Runner', name: 'Runner Putih 1m', color: 'Putih', sizeMeters: '1', qty: 7, unit: 'pcs' },
      { id: 'du-r2', variantKind: 'textile', category: 'Runner', name: 'Runner Putih 2m', color: 'Putih', sizeMeters: '2', qty: 5, unit: 'pcs' },
      { id: 'du-r3', variantKind: 'textile', category: 'Runner', name: 'Runner Putih 3m', color: 'Putih', sizeMeters: '3', qty: 3, unit: 'pcs' },
      { id: 'du-r4', variantKind: 'textile', category: 'Runner', name: 'Runner Hitam 1m', color: 'Hitam', sizeMeters: '1', qty: 3, unit: 'pcs' },
      { id: 'du-r5', variantKind: 'textile', category: 'Runner', name: 'Runner Hitam 2m', color: 'Hitam', sizeMeters: '2', qty: 4, unit: 'pcs' },
      { id: 'du-r6', variantKind: 'textile', category: 'Runner', name: 'Runner Pink 1m', color: 'Pink', sizeMeters: '1', qty: 20, unit: 'pcs' },
      { id: 'du-r7', variantKind: 'textile', category: 'Runner', name: 'Runner Pink 3m', color: 'Pink', sizeMeters: '3', qty: 5, unit: 'pcs' },
      { id: 'du-r8', variantKind: 'textile', category: 'Runner', name: 'Runner Maroon 1m', color: 'Maroon', sizeMeters: '1', qty: 6, unit: 'pcs' },
      { id: 'du-r9', variantKind: 'textile', category: 'Runner', name: 'Runner Maroon 2m', color: 'Maroon', sizeMeters: '2', qty: 2, unit: 'pcs' },
      { id: 'du-r10', variantKind: 'textile', category: 'Runner', name: 'Runner Red Blood 3m', color: 'Red Blood', sizeMeters: '3', qty: 2, unit: 'pcs' },
      { id: 'du-r11', variantKind: 'textile', category: 'Runner', name: 'Runner Red Blood 4m', color: 'Red Blood', sizeMeters: '4', qty: 5, unit: 'pcs' },
      { id: 'du-r12', variantKind: 'textile', category: 'Runner', name: 'Runner Red Blood 5m', color: 'Red Blood', sizeMeters: '5', qty: 2, unit: 'pcs' },
      { id: 'du-r13', variantKind: 'textile', category: 'Runner', name: 'Runner Rosegold 1m', color: 'Rosegold', sizeMeters: '1', qty: 5, unit: 'pcs' },
      { id: 'du-r14', variantKind: 'textile', category: 'Runner', name: 'Runner Rosegold 2m', color: 'Rosegold', sizeMeters: '2', qty: 7, unit: 'pcs' },
      { id: 'du-r15', variantKind: 'textile', category: 'Runner', name: 'Runner Satin Rosegold 5m', color: 'Satin Rosegold', sizeMeters: '5', qty: 2, unit: 'pcs' },
      { id: 'du-r16', variantKind: 'textile', category: 'Runner', name: 'Runner Burgundy 1m', color: 'Burgundy', sizeMeters: '1', qty: 1, unit: 'pcs' },
      { id: 'du-r17', variantKind: 'textile', category: 'Runner', name: 'Runner Fushia 3m', color: 'Fushia', sizeMeters: '3', qty: 1, unit: 'pcs' },
      { id: 'du-r18', variantKind: 'textile', category: 'Runner', name: 'Runner Fushia 4m', color: 'Fushia', sizeMeters: '4', qty: 2, unit: 'pcs' },
      { id: 'du-r19', variantKind: 'textile', category: 'Runner', name: 'Runner Pink Boncafe 4m', color: 'Pink Boncafe', sizeMeters: '4', qty: 1, unit: 'pcs' },
      { id: 'du-r20', variantKind: 'textile', category: 'Runner', name: 'Runner Navy 2m', color: 'Navy', sizeMeters: '2', qty: 2, unit: 'pcs' },
      { id: 'du-r21', variantKind: 'textile', category: 'Runner', name: 'Runner Navy 3m', color: 'Navy', sizeMeters: '3', qty: 1, unit: 'pcs' },
      { id: 'du-r22', variantKind: 'textile', category: 'Runner', name: 'Runner Sky Blue 1m', color: 'Sky Blue', sizeMeters: '1', qty: 11, unit: 'pcs' },
      { id: 'du-r23', variantKind: 'textile', category: 'Runner', name: 'Runner Ash blue 1m', color: 'Ash blue', sizeMeters: '1', qty: 7, unit: 'pcs' },
      { id: 'du-r24', variantKind: 'textile', category: 'Runner', name: 'Runner Ash blue 2m', color: 'Ash blue', sizeMeters: '2', qty: 1, unit: 'pcs' },
      { id: 'du-r25', variantKind: 'textile', category: 'Runner', name: 'Runner Ash blue 3m', color: 'Ash blue', sizeMeters: '3', qty: 2, unit: 'pcs' },
      { id: 'du-r26', variantKind: 'textile', category: 'Runner', name: 'Runner Kuning 3m', color: 'Kuning', sizeMeters: '3', qty: 3, unit: 'pcs' },
      { id: 'du-r27', variantKind: 'textile', category: 'Runner', name: 'Runner Mustard 3m', color: 'Mustard', sizeMeters: '3', qty: 1, unit: 'pcs' },
      { id: 'du-r28', variantKind: 'textile', category: 'Runner', name: 'Runner Gold 3m', color: 'Gold', sizeMeters: '3', qty: 1, unit: 'pcs' },
      { id: 'du-r29', variantKind: 'textile', category: 'Runner', name: 'Runner Butter yellow satin 3m', color: 'Butter yellow satin', sizeMeters: '3', qty: 1, unit: 'pcs' },
      { id: 'du-r30', variantKind: 'textile', category: 'Runner', name: 'Runner Cream 2m', color: 'Cream', sizeMeters: '2', qty: 1, unit: 'pcs' },
      { id: 'du-r31', variantKind: 'textile', category: 'Runner', name: 'Runner Cream 3m', color: 'Cream', sizeMeters: '3', qty: 1, unit: 'pcs' },
      { id: 'du-r32', variantKind: 'textile', category: 'Runner', name: 'Runner Cream 6m', color: 'Cream', sizeMeters: '6', qty: 2, unit: 'pcs' },
      { id: 'du-r33', variantKind: 'textile', category: 'Runner', name: 'Runner Cream 7m', color: 'Cream', sizeMeters: '7', qty: 2, unit: 'pcs' },
      { id: 'du-r34', variantKind: 'textile', category: 'Runner', name: 'Runner Cream 9m', color: 'Cream', sizeMeters: '9', qty: 1, unit: 'pcs' },
      { id: 'du-r35', variantKind: 'textile', category: 'Runner', name: 'Runner Sage green 2m', color: 'Sage green', sizeMeters: '2', qty: 8, unit: 'pcs' },
      { id: 'du-r36', variantKind: 'textile', category: 'Runner', name: 'Runner Sage green 3m', color: 'Sage green', sizeMeters: '3', qty: 1, unit: 'pcs' },
      { id: 'du-r37', variantKind: 'textile', category: 'Runner', name: 'Runner Dark green 2m', color: 'Dark green', sizeMeters: '2', qty: 5, unit: 'pcs' },
      { id: 'du-r38', variantKind: 'textile', category: 'Runner', name: 'Runner Army 3m', color: 'Army', sizeMeters: '3', qty: 1, unit: 'pcs' },
      { id: 'du-r39', variantKind: 'textile', category: 'Runner', name: 'Runner Lilac 1m', color: 'Lilac', sizeMeters: '1', qty: 1, unit: 'pcs' },
      { id: 'du-r40', variantKind: 'textile', category: 'Runner', name: 'Runner Lilac 2m', color: 'Lilac', sizeMeters: '2', qty: 2, unit: 'pcs' },
      { id: 'du-r41', variantKind: 'textile', category: 'Runner', name: 'Runner Lilac 4m', color: 'Lilac', sizeMeters: '4', qty: 1, unit: 'pcs' },
      { id: 'du-r42', variantKind: 'textile', category: 'Runner', name: 'Runner Lilac 5m', color: 'Lilac', sizeMeters: '5', qty: 2, unit: 'pcs' },
      { id: 'du-r43', variantKind: 'textile', category: 'Runner', name: 'Runner Lilac Nude 4m', color: 'Lilac Nude', sizeMeters: '4', qty: 1, unit: 'pcs' },

      // Taplak starter slot ready for crew count
      { id: 'du-t1', variantKind: 'textile', category: 'Taplak', name: 'Taplak Putih Meja Panjang', color: 'Putih', sizeMeters: '3', qty: 4, unit: 'pcs' },
      { id: 'du-t2', variantKind: 'textile', category: 'Taplak', name: 'Taplak Hitam Meja Bundar', color: 'Hitam', sizeMeters: '2.5', qty: 3, unit: 'pcs' },
    ],
  },
  {
    id: 'slot-02',
    slotCode: '02_Perlengkapan Balon',
    description: 'Perlengkapan Balon',
    bannerTitle: 'Perlengkapan Balon',
    items: [
      { id: 'bl-1', variantKind: 'standard', category: 'Pompa & Mesin', name: 'Pompa Balon Elektrik Dual Nozzle', qty: 3, unit: 'unit' },
      { id: 'bl-2', variantKind: 'standard', category: 'Pompa & Mesin', name: 'Pompa Tangan Manual', qty: 6, unit: 'pcs' },
      { id: 'bl-3', variantKind: 'standard', category: 'Rangka & Pemberat', name: 'Batu Pemberat Balon Water Base', qty: 12, unit: 'pcs' },
      { id: 'bl-4', variantKind: 'standard', category: 'Aksesoris', name: 'Balloon Strip Garland 5m', qty: 18, unit: 'roll' },
      { id: 'bl-5', variantKind: 'standard', category: 'Aksesoris', name: 'Lem Balon (Glue Dots)', qty: 24, unit: 'roll' },
      { id: 'bl-6', variantKind: 'standard', category: 'Balon Chrome & Latex', name: 'Balon Latex Pastel Mix 12 inch', qty: 14, unit: 'pack' },
    ],
  },
  {
    id: 'slot-03',
    slotCode: '03_ATK',
    description: 'ATK & peralatan',
    bannerTitle: 'ATK & Peralatan Lapangan',
    items: [
      { id: 'atk-1', variantKind: 'standard', category: 'Pemotong & Perekat', name: 'Gunting Bunga Stainless', qty: 8, unit: 'pcs' },
      { id: 'atk-2', variantKind: 'standard', category: 'Pemotong & Perekat', name: 'Cutter Heavy Duty + Isi', qty: 6, unit: 'pcs' },
      { id: 'atk-3', variantKind: 'standard', category: 'Pemotong & Perekat', name: 'Double Tape 3M / Foam Tape', qty: 15, unit: 'roll' },
      { id: 'atk-4', variantKind: 'standard', category: 'Pengikat', name: 'Cable Ties Hitam & Putih', qty: 20, unit: 'pack' },
      { id: 'atk-5', variantKind: 'standard', category: 'Peralatan', name: 'Tang Potong Kawat', qty: 4, unit: 'pcs' },
      { id: 'atk-6', variantKind: 'standard', category: 'Alat Tulis', name: 'Spidol Permanen & Masking Tape', qty: 10, unit: 'set' },
    ],
  },
  {
    id: 'slot-04',
    slotCode: '04_Floris',
    description: 'Perlengkapan Floris',
    bannerTitle: 'Perlengkapan Floris',
    items: [
      { id: 'fl-1', variantKind: 'standard', category: 'Media Bunga', name: 'Oasis Basah (Wet Floral Foam)', qty: 36, unit: 'blok' },
      { id: 'fl-2', variantKind: 'standard', category: 'Media Bunga', name: 'Oasis Kering (Dry Foam)', qty: 18, unit: 'blok' },
      { id: 'fl-3', variantKind: 'standard', category: 'Florist Tape & Kawat', name: 'Floral Tape Hijau & Coklat', qty: 22, unit: 'roll' },
      { id: 'fl-4', variantKind: 'standard', category: 'Florist Tape & Kawat', name: 'Kawat Ikat Florist #20', qty: 8, unit: 'ikat' },
      { id: 'fl-5', variantKind: 'standard', category: 'Wrapping Bouquet', name: 'Cellophane Paper Matte Mix', qty: 30, unit: 'pack' },
      { id: 'fl-6', variantKind: 'standard', category: 'Perawatan', name: 'Ember Conditioning & Water Spray', qty: 10, unit: 'pcs' },
    ],
  },
  {
    id: 'slot-05',
    slotCode: '05_Lain-lain',
    description: 'Barang-barang Lain',
    bannerTitle: 'Barang-barang Lain',
    items: [
      { id: 'll-1', variantKind: 'standard', category: 'Operasional', name: 'Troli Lipat Angkut Barang', qty: 3, unit: 'unit' },
      { id: 'll-2', variantKind: 'standard', category: 'Operasional', name: 'Tangga Lipat Aluminium 2m', qty: 2, unit: 'unit' },
      { id: 'll-3', variantKind: 'standard', category: 'Packing', name: 'Container Box 65L Transparan', qty: 16, unit: 'box' },
      { id: 'll-4', variantKind: 'standard', category: 'Kebersihan', name: 'Lap Microfiber & Pembersih Kaca', qty: 12, unit: 'set' },
    ],
  },
  {
    id: 'slot-06',
    slotCode: '06_Bridal Shower',
    description: 'Perlengkapan Bridal Shower',
    bannerTitle: 'Perlengkapan Bridal Shower',
    items: [
      { id: 'bs-1', variantKind: 'standard', category: 'Properti Bride', name: 'Sash "Bride to Be" Satin Putih & Gold', qty: 10, unit: 'pcs' },
      { id: 'bs-2', variantKind: 'standard', category: 'Properti Bride', name: 'Veil Mutiara & Mahkota Mini', qty: 8, unit: 'pcs' },
      { id: 'bs-3', variantKind: 'standard', category: 'Table Decor', name: 'Napkin Ring Mutiara & Gold', qty: 40, unit: 'pcs' },
      { id: 'bs-4', variantKind: 'standard', category: 'Signage', name: 'Sign Board Akrilik "Bride to Be"', qty: 4, unit: 'pcs' },
    ],
  },
  {
    id: 'slot-07',
    slotCode: '07_Backdrop',
    description: 'Barang-barang Backrop',
    bannerTitle: 'Barang-barang Backrop',
    items: [
      { id: 'bd-1', variantKind: 'standard', category: 'Rangka Besi', name: 'Ring Arch Besi Gold 2.2m', qty: 3, unit: 'set' },
      { id: 'bd-2', variantKind: 'standard', category: 'Rangka Besi', name: 'Gawang Backdrop Kotak Adjustable', qty: 4, unit: 'set' },
      { id: 'bd-3', variantKind: 'standard', category: 'Panel & Papan', name: 'Panel Arch Kayu Curve 2m (Ivory)', qty: 4, unit: 'panel' },
      { id: 'bd-4', variantKind: 'standard', category: 'Kain Tirai', name: 'Kain Backdrop Tile & Satin Putih 3x3m', qty: 8, unit: 'lembar' },
      { id: 'bd-5', variantKind: 'standard', category: 'Pemberat', name: 'Sandbag Pemberat Kaki Backdrop', qty: 12, unit: 'pcs' },
    ],
  },
  {
    id: 'slot-08',
    slotCode: '08_Lampu Sorot',
    description: 'Peralatan Listrik',
    bannerTitle: 'Peralatan Listrik & Lampu Sorot',
    items: [
      { id: 'ls-1', variantKind: 'standard', category: 'Lampu Sorot', name: 'Par LED Warm White 54W', qty: 10, unit: 'unit' },
      { id: 'ls-2', variantKind: 'standard', category: 'Lampu Sorot', name: 'Lampu Sorot Tripod Standing', qty: 4, unit: 'set' },
      { id: 'ls-3', variantKind: 'standard', category: 'Lampu Hias', name: 'Fairy Light Warm White 10m', qty: 24, unit: 'roll' },
      { id: 'ls-4', variantKind: 'standard', category: 'Kabel & Roll', name: 'Kabel Roll Extension 15m', qty: 8, unit: 'unit' },
      { id: 'ls-5', variantKind: 'standard', category: 'Baterai', name: 'Baterai AA & AAA Cadangan', qty: 12, unit: 'pack' },
    ],
  },
  {
    id: 'slot-09',
    slotCode: '09_Tematik',
    description: 'Barang-barang Tematik',
    bannerTitle: 'Barang-barang Tematik',
    items: [
      { id: 'tm-1', variantKind: 'standard', category: 'Birthday', name: 'Neon Sign "Happy Birthday" Warm', qty: 4, unit: 'unit' },
      { id: 'tm-2', variantKind: 'standard', category: 'Engagement / Sangjit', name: 'Shuang Xi & Aksesoris Red Gold', qty: 3, unit: 'set' },
      { id: 'tm-3', variantKind: 'standard', category: 'Proposal / Romantic', name: 'Marry Me Marquee Letters LED', qty: 2, unit: 'set' },
      { id: 'tm-4', variantKind: 'standard', category: 'Aqiqah / Baby', name: 'Prop Boneka & Plinth Mini Pastel', qty: 6, unit: 'pcs' },
    ],
  },
];

import { FormEvent, useMemo, useState } from 'react';
import {
  Download,
  FolderPlus,
  Layers,
  Minus,
  Package,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useAtelierSession } from '../context/AtelierSessionContext';
import { useLanguage } from '../context/LanguageContext';
import type { GudangSlot, GudangSlotItem, GudangVariantKind } from '../types';
import { exportGudangXlsx } from '../utils/excelExports';

interface GudangInventoryHubProps {
  slots: GudangSlot[];
  onSaveSlots: (nextSlots: GudangSlot[]) => Promise<void>;
}

const TEXTILE_COLOR_SWATCH: Record<string, string> = {
  putih: '#FFFFFF',
  hitam: '#1F1F1F',
  pink: '#F59BB6',
  maroon: '#6E1E2B',
  'red blood': '#9E1B1B',
  rosegold: '#D9A18D',
  'satin rosegold': '#E2B3A0',
  burgundy: '#5C182B',
  fushia: '#D9268E',
  'pink boncafe': '#E47D99',
  navy: '#1E3050',
  'sky blue': '#89C4E8',
  'ash blue': '#7C94A8',
  kuning: '#F2C94C',
  mustard: '#D49B27',
  gold: '#D4AF37',
  'butter yellow satin': '#F6E299',
  cream: '#F3EAD3',
  'sage green': '#9CAF88',
  'dark green': '#264B35',
  army: '#4B5335',
  lilac: '#C3A6D6',
  'lilac nude': '#D1BACD',
};

function resolveTextileSwatch(colorName?: string): string {
  if (!colorName) return '#E7E2D8';
  const key = colorName.trim().toLowerCase();
  return TEXTILE_COLOR_SWATCH[key] || '#D9D2C5';
}

export function GudangInventoryHub({ slots, onSaveSlots }: GudangInventoryHubProps) {
  const { isAdmin } = useAtelierSession();
  const { t } = useLanguage();

  const [activeSlotId, setActiveSlotId] = useState<string>(slots[0]?.id || 'slot-01');
  const [searchQuery, setSearchQuery] = useState('');
  const [exporting, setExporting] = useState(false);

  // Add Slot Modal
  const [addSlotOpen, setAddSlotOpen] = useState(false);
  const [newSlotCode, setNewSlotCode] = useState('');
  const [newSlotDesc, setNewSlotDesc] = useState('');

  // Add Item Modal
  const [addItemOpen, setAddItemOpen] = useState(false);
  const [itemKind, setItemKind] = useState<GudangVariantKind>('standard');
  const [itemCategory, setItemCategory] = useState('');
  const [itemName, setItemName] = useState('');
  const [itemColor, setItemColor] = useState('');
  const [itemSizeMeters, setItemSizeMeters] = useState('');
  const [itemQty, setItemQty] = useState(1);
  const [itemUnit, setItemUnit] = useState('pcs');

  const activeSlot = slots.find((s) => s.id === activeSlotId) || slots[0];

  const totalItemsInWarehouse = useMemo(
    () => slots.reduce((acc, s) => acc + s.items.length, 0),
    [slots]
  );

  const totalUnitsInWarehouse = useMemo(
    () => slots.reduce((acc, s) => acc + s.items.reduce((sum, item) => sum + item.qty, 0), 0),
    [slots]
  );

  const filteredItems = useMemo(() => {
    if (!activeSlot) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeSlot.items;
    return activeSlot.items.filter(
      (item) =>
        item.category.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        (item.color && item.color.toLowerCase().includes(q)) ||
        (item.sizeMeters && item.sizeMeters.toLowerCase().includes(q))
    );
  }, [activeSlot, searchQuery]);

  const standardItems = useMemo(
    () => filteredItems.filter((i) => i.variantKind === 'standard'),
    [filteredItems]
  );

  const textileItems = useMemo(
    () => filteredItems.filter((i) => i.variantKind === 'textile'),
    [filteredItems]
  );

  const handleAdjustQty = async (slotId: string, itemId: string, delta: number) => {
    const next = slots.map((s) => {
      if (s.id !== slotId) return s;
      return {
        ...s,
        items: s.items.map((it) =>
          it.id === itemId ? { ...it, qty: Math.max(0, it.qty + delta) } : it
        ),
      };
    });
    await onSaveSlots(next);
  };

  const handleDeleteItem = async (slotId: string, itemId: string) => {
    const next = slots.map((s) => {
      if (s.id !== slotId) return s;
      return { ...s, items: s.items.filter((it) => it.id !== itemId) };
    });
    await onSaveSlots(next);
  };

  const handleCreateSlot = async (e: FormEvent) => {
    e.preventDefault();
    const numPrefix = String(slots.length + 1).padStart(2, '0');
    const cleanCode = newSlotCode.trim()
      ? newSlotCode.trim()
      : `${numPrefix}_Slot Baru`;
    const newSlot: GudangSlot = {
      id: `slot-${Date.now().toString(36)}`,
      slotCode: cleanCode,
      description: newSlotDesc.trim() || cleanCode,
      bannerTitle: newSlotDesc.trim() || cleanCode,
      items: [],
    };
    const next = [...slots, newSlot];
    await onSaveSlots(next);
    setActiveSlotId(newSlot.id);
    setNewSlotCode('');
    setNewSlotDesc('');
    setAddSlotOpen(false);
  };

  const handleCreateItem = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeSlot) return;
    const cat = itemCategory.trim() || (itemKind === 'textile' ? 'Runner' : 'Umum');
    const nameVal =
      itemKind === 'textile'
        ? `${cat} ${itemColor.trim()} ${itemSizeMeters.trim() ? `${itemSizeMeters.trim()}m` : ''}`.trim()
        : itemName.trim() || 'Barang Baru';

    const created: GudangSlotItem = {
      id: `gitem-${Date.now().toString(36)}`,
      variantKind: itemKind,
      category: cat,
      name: nameVal,
      color: itemKind === 'textile' ? itemColor.trim() || 'Putih' : undefined,
      sizeMeters: itemKind === 'textile' ? itemSizeMeters.trim() || '1' : undefined,
      qty: Math.max(0, Number(itemQty) || 0),
      unit: itemUnit.trim() || 'pcs',
    };

    const next = slots.map((s) =>
      s.id === activeSlot.id ? { ...s, items: [...s.items, created] } : s
    );
    await onSaveSlots(next);
    setItemCategory('');
    setItemName('');
    setItemColor('');
    setItemSizeMeters('');
    setItemQty(1);
    setItemUnit('pcs');
    setAddItemOpen(false);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportGudangXlsx(slots);
    } finally {
      setExporting(false);
    }
  };

  return (
    <section className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 space-y-6">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#C43C32]">{t.gudang.kicker}</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#1A1916] mt-0.5">
            {t.gudang.title}
          </h1>
          <p className="text-xs sm:text-sm text-[#524E46] mt-1 max-w-2xl">{t.gudang.desc}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              const nextNum = String(slots.length + 1).padStart(2, '0');
              setNewSlotCode(`${nextNum}_`);
              setAddSlotOpen(true);
            }}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#EFECE4] border border-[#1A1916]/15 text-xs sm:text-sm font-medium text-[#1A1916] cursor-pointer"
          >
            <FolderPlus className="w-4 h-4 text-[#C43C32]" />
            {t.gudang.addSlot}
          </button>

          <button
            type="button"
            onClick={() => setAddItemOpen(true)}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1A1916] hover:bg-[#C43C32] text-[#FAF8F4] text-xs sm:text-sm font-medium cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {t.gudang.addItem}
          </button>

          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExport()}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1F4E78] hover:bg-[#173B5B] text-white text-xs sm:text-sm font-medium cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            {exporting ? '...' : t.gudang.exportXlsx}
          </button>
        </div>
      </div>

      {/* Ringkasan Metrics Strip */}
      <div className="grid grid-cols-3 border-y border-[#1A1916]/12 divide-x divide-[#1A1916]/10 bg-white/70 rounded-xl px-4">
        <div className="py-3.5 pr-3">
          <p className="text-[11px] text-[#635E54]">Total Slot Gudang</p>
          <p className="font-serif text-2xl font-semibold tabular-nums text-[#1A1916]">
            {slots.length}
          </p>
        </div>
        <div className="py-3.5 px-4">
          <p className="text-[11px] text-[#635E54]">Jenis Barang</p>
          <p className="font-serif text-2xl font-semibold tabular-nums text-[#1A1916]">
            {totalItemsInWarehouse}
          </p>
        </div>
        <div className="py-3.5 pl-4">
          <p className="text-[11px] text-[#635E54]">Total Stok (Qty)</p>
          <p className="font-serif text-2xl font-semibold tabular-nums text-[#1A1916]">
            {totalUnitsInWarehouse}
          </p>
        </div>
      </div>

      {/* MOBILE SLOT CHIPS (< 1024px) */}
      <div className="lg:hidden flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {slots.map((slot) => {
          const active = activeSlot?.id === slot.id;
          return (
            <button
              key={slot.id}
              type="button"
              onClick={() => setActiveSlotId(slot.id)}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-left whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-[#1F4E78] text-white border-[#1F4E78]'
                  : 'bg-white text-[#1A1916] border-[#1A1916]/12'
              }`}
            >
              <span className="text-xs font-semibold block">{slot.slotCode}</span>
              <span className={`text-[10px] ${active ? 'text-white/80' : 'text-[#635E54]'}`}>
                {slot.items.length} item
              </span>
            </button>
          );
        })}
      </div>

      {/* Main Split Hub: 00_Ringkasan Directory (Left) + Active Slot Explorer (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* DESKTOP DIRECTORY HUB (00_Ringkasan) */}
        <aside className="hidden lg:block lg:col-span-4 bg-white border border-[#1A1916]/12 rounded-2xl overflow-hidden sticky top-20">
          <div className="bg-[#1F4E78] text-white px-4 py-3 flex items-center justify-between">
            <div>
              <p className="text-[11px] text-white/75">00_Ringkasan</p>
              <h2 className="font-serif text-lg font-semibold">DAFTAR BARANG GUDANG</h2>
            </div>
            <Layers className="w-4 h-4 text-white/80" />
          </div>

          <div className="divide-y divide-[#1A1916]/8">
            {slots.map((slot) => {
              const active = activeSlot?.id === slot.id;
              const qtyTotal = slot.items.reduce((acc, it) => acc + it.qty, 0);
              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => setActiveSlotId(slot.id)}
                  className={`w-full px-4 py-3 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    active ? 'bg-[#D9EAF7]/70' : 'hover:bg-[#FAF8F4]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className={`text-xs font-semibold truncate ${active ? 'text-[#1F4E78]' : 'text-[#1155CC]'}`}>
                      {slot.slotCode}
                    </p>
                    <p className="text-xs text-[#524E46] truncate mt-0.5">{slot.description}</p>
                  </div>
                  <div className="text-right shrink-0 font-mono tabular-nums">
                    <span className="text-xs font-semibold text-[#1A1916] block">{qtyTotal}</span>
                    <span className="text-[10px] text-[#635E54]">{slot.items.length} sku</span>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* ACTIVE SLOT STOCKROOM */}
        {activeSlot && (
          <div className="lg:col-span-8 space-y-5">
            {/* Slot Banner + Live Filter */}
            <div className="bg-white border border-[#1A1916]/12 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-mono text-[#1F4E78] font-medium">
                  {activeSlot.slotCode} · {activeSlot.items.length} items
                </p>
                <h2 className="font-serif text-2xl font-semibold text-[#1A1916]">
                  {activeSlot.bannerTitle || activeSlot.description}
                </h2>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-[#8E887E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.gudang.searchPlaceholder}
                  className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-xl bg-[#FAF8F4] border border-[#1A1916]/12 text-xs text-[#1A1916] focus:outline-none focus:ring-2 focus:ring-[#1F4E78]/25"
                />
              </div>
            </div>

            {filteredItems.length === 0 ? (
              <div className="bg-white border border-[#1A1916]/12 rounded-2xl p-10 text-center space-y-3">
                <Package className="w-8 h-8 mx-auto text-[#8E887E]" />
                <p className="font-serif text-xl text-[#1A1916]">Belum ada barang di slot ini</p>
                <button
                  type="button"
                  onClick={() => setAddItemOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1A1916] text-[#FAF8F4] text-xs font-medium cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {t.gudang.addItem}
                </button>
              </div>
            ) : (
              <>
                {/* Standard Equipment Block */}
                {standardItems.length > 0 && (
                  <div className="bg-white border border-[#1A1916]/12 rounded-2xl overflow-hidden">
                    <div className="bg-[#D9EAF7] border-b border-[#1A1916]/10 px-4 py-2.5 flex items-center justify-between">
                      <h3 className="text-xs font-semibold text-[#1F4E78]">
                        {t.gudang.standardBlockTitle}
                      </h3>
                      <span className="text-[11px] font-mono tabular-nums text-[#1F4E78]">
                        {standardItems.length} item
                      </span>
                    </div>

                    {/* Desktop Dense Table */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-xs border-collapse">
                        <thead>
                          <tr className="bg-[#FAF8F4] border-b border-[#1A1916]/10 text-[#524E46]">
                            <th className="py-2 px-4 text-left font-medium">Kategori</th>
                            <th className="py-2 px-4 text-left font-medium">Nama Barang</th>
                            <th className="py-2 px-3 text-center font-medium w-36">Qty</th>
                            <th className="py-2 px-3 text-left font-medium">Satuan</th>
                            <th className="py-2 px-3 text-right font-medium w-16">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#1A1916]/8">
                          {standardItems.map((item) => (
                            <tr key={item.id} className="hover:bg-[#FAF8F4]">
                              <td className="py-2 px-4 font-medium text-[#524E46]">{item.category}</td>
                              <td className="py-2 px-4 font-medium text-[#1A1916]">{item.name}</td>
                              <td className="py-2 px-3">
                                <div className="inline-flex items-center justify-center gap-1.5 w-full">
                                  <button
                                    type="button"
                                    onClick={() => void handleAdjustQty(activeSlot.id, item.id, -1)}
                                    className="w-7 h-7 rounded-lg border border-[#1A1916]/15 flex items-center justify-center hover:bg-[#EFECE4] cursor-pointer"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <span className="w-9 text-center font-mono tabular-nums font-semibold text-[#1A1916]">
                                    {item.qty}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => void handleAdjustQty(activeSlot.id, item.id, 1)}
                                    className="w-7 h-7 rounded-lg border border-[#1A1916]/15 flex items-center justify-center hover:bg-[#EFECE4] cursor-pointer"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>
                              </td>
                              <td className="py-2 px-3 text-[#635E54]">{item.unit}</td>
                              <td className="py-2 px-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteItem(activeSlot.id, item.id)}
                                  aria-label={`Hapus ${item.name}`}
                                  className="p-1.5 rounded text-[#8E887E] hover:text-[#C43C32] cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile One-Hand Stepper Cards */}
                    <div className="md:hidden divide-y divide-[#1A1916]/8">
                      {standardItems.map((item) => (
                        <div key={item.id} className="p-3.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-[11px] text-[#635E54]">{item.category}</p>
                            <p className="text-sm font-medium text-[#1A1916] truncate">{item.name}</p>
                            <p className="text-[11px] text-[#8E887E]">{item.unit}</p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => void handleAdjustQty(activeSlot.id, item.id, -1)}
                              className="min-w-[40px] min-h-[40px] rounded-xl border border-[#1A1916]/15 bg-[#FAF8F4] flex items-center justify-center"
                            >
                              <Minus className="w-4 h-4" />
                            </button>
                            <span className="w-9 text-center font-mono text-sm font-bold tabular-nums">
                              {item.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleAdjustQty(activeSlot.id, item.id, 1)}
                              className="min-w-[40px] min-h-[40px] rounded-xl border border-[#1A1916]/15 bg-[#FAF8F4] flex items-center justify-center"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Textile Block (Runner & Taplak) */}
                {textileItems.length > 0 && (
                  <div className="bg-white border border-[#1A1916]/12 rounded-2xl overflow-hidden">
                    <div className="bg-[#D9EAF7] border-b border-[#1A1916]/10 px-4 py-2.5 flex items-center justify-between">
                      <h3 className="text-xs font-semibold text-[#1F4E78]">
                        {t.gudang.textileBlockTitle}
                      </h3>
                      <span className="text-[11px] font-mono tabular-nums text-[#1F4E78]">
                        {textileItems.length} varian
                      </span>
                    </div>

                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-xs border-collapse">
                        <thead>
                          <tr className="bg-[#FAF8F4] border-b border-[#1A1916]/10 text-[#524E46]">
                            <th className="py-2 px-4 text-left font-medium">Kategori</th>
                            <th className="py-2 px-4 text-left font-medium">Warna</th>
                            <th className="py-2 px-3 text-center font-medium">Ukuran (m)</th>
                            <th className="py-2 px-3 text-center font-medium w-36">Qty</th>
                            <th className="py-2 px-3 text-left font-medium">Satuan</th>
                            <th className="py-2 px-3 text-right font-medium w-16">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#1A1916]/8">
                          {textileItems.map((item) => (
                            <tr key={item.id} className="hover:bg-[#FAF8F4]">
                              <td className="py-2 px-4 font-medium text-[#524E46]">{item.category}</td>
                              <td className="py-2 px-4">
                                <div className="flex items-center gap-2">
                                  <span
                                    className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0"
                                    style={{ backgroundColor: resolveTextileSwatch(item.color) }}
                                  />
                                  <span className="font-medium text-[#1A1916]">
                                    {item.color || item.name}
                                  </span>
                                </div>
                              </td>
                              <td className="py-2 px-3 text-center font-mono tabular-nums">
                                {item.sizeMeters || '—'} m
                              </td>
                              <td className="py-2 px-3">
                                <div className="inline-flex items-center justify-center gap-1.5 w-full">
                                  <button
                                    type="button"
                                    onClick={() => void handleAdjustQty(activeSlot.id, item.id, -1)}
                                    className="w-7 h-7 rounded-lg border border-[#1A1916]/15 flex items-center justify-center hover:bg-[#EFECE4] cursor-pointer"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <span className="w-9 text-center font-mono tabular-nums font-semibold">
                                    {item.qty}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => void handleAdjustQty(activeSlot.id, item.id, 1)}
                                    className="w-7 h-7 rounded-lg border border-[#1A1916]/15 flex items-center justify-center hover:bg-[#EFECE4] cursor-pointer"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>
                              </td>
                              <td className="py-2 px-3 text-[#635E54]">{item.unit}</td>
                              <td className="py-2 px-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteItem(activeSlot.id, item.id)}
                                  aria-label={`Hapus ${item.name}`}
                                  className="p-1.5 rounded text-[#8E887E] hover:text-[#C43C32] cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="md:hidden divide-y divide-[#1A1916]/8">
                      {textileItems.map((item) => (
                        <div key={item.id} className="p-3.5 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="w-5 h-5 rounded-full border border-black/20 shrink-0"
                              style={{ backgroundColor: resolveTextileSwatch(item.color) }}
                            />
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[#1A1916] truncate">
                                {item.category} · {item.color}
                              </p>
                              <p className="text-[11px] font-mono text-[#635E54]">
                                {item.sizeMeters || '—'} m · {item.unit}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => void handleAdjustQty(activeSlot.id, item.id, -1)}
                              className="min-w-[40px] min-h-[40px] rounded-xl border border-[#1A1916]/15 bg-[#FAF8F4] flex items-center justify-center"
                            >
                              <Minus className="w-4 h-4" />
                            </button>
                            <span className="w-8 text-center font-mono text-sm font-bold tabular-nums">
                              {item.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleAdjustQty(activeSlot.id, item.id, 1)}
                              className="min-w-[40px] min-h-[40px] rounded-xl border border-[#1A1916]/15 bg-[#FAF8F4] flex items-center justify-center"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Slot Delete Button for Admin if custom slot */}
                {isAdmin && slots.length > 9 && activeSlot.id.startsWith('slot-') && !['slot-01','slot-02','slot-03','slot-04','slot-05','slot-06','slot-07','slot-08','slot-09'].includes(activeSlot.id) && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={async () => {
                        const filtered = slots.filter((s) => s.id !== activeSlot.id);
                        await onSaveSlots(filtered);
                        setActiveSlotId(filtered[0]?.id || 'slot-01');
                      }}
                      className="text-xs text-[#C43C32] hover:underline cursor-pointer"
                    >
                      Hapus Slot Kustom Ini
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Modal: + Tambah Slot */}
      {addSlotOpen && (
        <div
          onClick={() => setAddSlotOpen(false)}
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end lg:items-center justify-center p-0 lg:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full lg:max-w-md rounded-t-3xl lg:rounded-2xl bg-[#FAF8F4] border border-[#1A1916]/15 p-6"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#1A1916]/10">
              <h3 className="font-serif text-2xl font-semibold text-[#1A1916]">
                {t.gudang.addSlot}
              </h3>
              <button
                type="button"
                onClick={() => setAddSlotOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#524E46] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateSlot} className="mt-4 space-y-4 text-xs sm:text-sm">
              <div>
                <label className="block text-xs font-medium text-[#524E46] mb-1">
                  Kode Sheet Slot (cth. 10_Meja Kursi)
                </label>
                <input
                  type="text"
                  required
                  value={newSlotCode}
                  onChange={(e) => setNewSlotCode(e.target.value)}
                  placeholder="10_Perlengkapan Baru"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white border border-[#1A1916]/15"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#524E46] mb-1">
                  Keterangan Slot
                </label>
                <input
                  type="text"
                  required
                  value={newSlotDesc}
                  onChange={(e) => setNewSlotDesc(e.target.value)}
                  placeholder="cth. Meja, Kursi & Plinth"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white border border-[#1A1916]/15"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-[#1A1916] hover:bg-[#C43C32] text-[#FAF8F4] font-medium cursor-pointer"
              >
                Buat Slot Gudang
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal: + Tambah Barang ke Slot Aktif */}
      {addItemOpen && activeSlot && (
        <div
          onClick={() => setAddItemOpen(false)}
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end lg:items-center justify-center p-0 lg:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full lg:max-w-md rounded-t-3xl lg:rounded-2xl bg-[#FAF8F4] border border-[#1A1916]/15 p-6"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#1A1916]/10">
              <div>
                <p className="text-[11px] font-mono text-[#1F4E78]">{activeSlot.slotCode}</p>
                <h3 className="font-serif text-2xl font-semibold text-[#1A1916]">
                  {t.gudang.addItem}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAddItemOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#524E46] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateItem} className="mt-4 space-y-4 text-xs sm:text-sm">
              <div className="grid grid-cols-2 gap-2 p-1 bg-[#EFECE4] rounded-xl">
                <button
                  type="button"
                  onClick={() => setItemKind('standard')}
                  className={`py-2 rounded-lg text-xs font-medium cursor-pointer ${
                    itemKind === 'standard' ? 'bg-white text-[#1A1916] shadow-xs' : 'text-[#524E46]'
                  }`}
                >
                  Barang Standar
                </button>
                <button
                  type="button"
                  onClick={() => setItemKind('textile')}
                  className={`py-2 rounded-lg text-xs font-medium cursor-pointer ${
                    itemKind === 'textile' ? 'bg-white text-[#1A1916] shadow-xs' : 'text-[#524E46]'
                  }`}
                >
                  Runner / Taplak
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#524E46] mb-1">
                  Kategori
                </label>
                <input
                  type="text"
                  required
                  value={itemCategory}
                  onChange={(e) => setItemCategory(e.target.value)}
                  placeholder={itemKind === 'textile' ? 'Runner / Taplak' : 'cth. Crystal, Vas, Candle Holder'}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white border border-[#1A1916]/15"
                />
              </div>

              {itemKind === 'standard' ? (
                <div>
                  <label className="block text-xs font-medium text-[#524E46] mb-1">
                    Nama Barang
                  </label>
                  <input
                    type="text"
                    required
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    placeholder="cth. Vas Gold Tinggi"
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white border border-[#1A1916]/15"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#524E46] mb-1">
                      Warna
                    </label>
                    <input
                      type="text"
                      required
                      value={itemColor}
                      onChange={(e) => setItemColor(e.target.value)}
                      placeholder="cth. Sage green"
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white border border-[#1A1916]/15"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#524E46] mb-1">
                      Ukuran (m)
                    </label>
                    <input
                      type="text"
                      required
                      value={itemSizeMeters}
                      onChange={(e) => setItemSizeMeters(e.target.value)}
                      placeholder="cth. 3"
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white border border-[#1A1916]/15 font-mono"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#524E46] mb-1">Qty</label>
                  <input
                    type="number"
                    min={0}
                    value={itemQty}
                    onChange={(e) => setItemQty(Number(e.target.value))}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white border border-[#1A1916]/15 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#524E46] mb-1">Satuan</label>
                  <input
                    type="text"
                    required
                    value={itemUnit}
                    onChange={(e) => setItemUnit(e.target.value)}
                    placeholder="pcs / pack / roll"
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white border border-[#1A1916]/15"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-[#1A1916] hover:bg-[#C43C32] text-[#FAF8F4] font-medium cursor-pointer"
              >
                Simpan ke {activeSlot.slotCode}
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

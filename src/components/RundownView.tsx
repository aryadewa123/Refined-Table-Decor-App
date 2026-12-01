import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import type { EventRundown, RundownRow } from '../types';
import { exportRundownXlsx } from '../utils/excelExports';

interface RundownViewProps {
  rundowns: EventRundown[];
  activeRundownId?: string;
  onSaveRundown: (rundown: EventRundown) => Promise<void>;
}

export function RundownView({
  rundowns,
  activeRundownId,
  onSaveRundown,
}: RundownViewProps) {
  const { t } = useLanguage();
  const [selectedId, setSelectedId] = useState<string>(
    activeRundownId || rundowns[0]?.id || ''
  );
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);

  const current =
    rundowns.find((r) => r.id === selectedId) || rundowns[0];

  const [draft, setDraft] = useState<EventRundown | null>(null);
  const working = draft && draft.id === current?.id ? draft : current;

  const updateWorking = (updater: (prev: EventRundown) => EventRundown) => {
    if (!working) return;
    setDraft(updater(working));
  };

  const handleSelectEvent = (id: string) => {
    setSelectedId(id);
    setDraft(null);
  };

  const handleCreateNew = async () => {
    const fresh: EventRundown = {
      id: `rd-${Date.now().toString(36)}`,
      eventTitle: 'RUNDOWN ACARA BARU',
      subtitle: 'Waktu mulai: 18.00 WIB | Rundown fleksibel dan dapat disesuaikan dengan kondisi acara',
      accentHex: '#FF00FF',
      updatedAt: new Date().toISOString(),
      rows: [
        {
          id: `rr-${Date.now()}`,
          noLabel: '1',
          waktu: '18.00–18.15',
          durasi: '15 menit',
          agenda: 'Opening & Penyambutan Tamu',
          pic: 'MC & Yabes Crew',
          catatan: 'Pastikan seluruh lilin & table decor siap sebelum tamu masuk.',
        },
      ],
    };
    await onSaveRundown(fresh);
    setSelectedId(fresh.id);
    setDraft(null);
  };

  const handleAddRow = (blankNo: boolean) => {
    if (!working) return;
    const numericNos = working.rows
      .map((r) => parseInt(r.noLabel, 10))
      .filter((n) => !Number.isNaN(n));
    const nextNo = numericNos.length > 0 ? String(Math.max(...numericNos) + 1) : '1';
    const newRow: RundownRow = {
      id: `rr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      noLabel: blankNo ? '' : nextNo,
      waktu: '20.00–20.15',
      durasi: '15 menit',
      agenda: '',
      pic: '',
      catatan: '',
    };
    updateWorking((prev) => ({
      ...prev,
      rows: [...prev.rows, newRow],
    }));
  };

  const handleMoveRow = (idx: number, dir: -1 | 1) => {
    if (!working) return;
    const target = idx + dir;
    if (target < 0 || target >= working.rows.length) return;
    updateWorking((prev) => {
      const next = [...prev.rows];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return { ...prev, rows: next };
    });
  };

  const handleSave = async () => {
    if (!working) return;
    setSaving(true);
    try {
      await onSaveRundown(working);
      setDraft(null);
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    if (!working) return;
    setExporting(true);
    try {
      await exportRundownXlsx(working);
    } finally {
      setExporting(false);
    }
  };

  if (!working) return null;

  return (
    <section className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 space-y-6">
      {/* Header & Actions */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#C43C32]">{t.rundown.kicker}</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#1A1916] mt-0.5">
            {t.rundown.title}
          </h1>
          <p className="text-xs sm:text-sm text-[#524E46] mt-1 max-w-2xl">{t.rundown.desc}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            aria-label={t.rundown.selectEvent}
            value={working.id}
            onChange={(e) => handleSelectEvent(e.target.value)}
            className="min-h-[42px] px-3 py-2 rounded-xl bg-white border border-[#1A1916]/15 text-xs sm:text-sm font-medium text-[#1A1916]"
          >
            {rundowns.map((r) => (
              <option key={r.id} value={r.id}>
                {r.eventTitle}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void handleCreateNew()}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#EFECE4] border border-[#1A1916]/15 text-xs font-medium text-[#1A1916] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {t.rundown.newRundown}
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1A1916] hover:bg-[#C43C32] text-[#FAF8F4] text-xs font-medium cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? '...' : 'Simpan'}
          </button>

          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExport()}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FF00FF] hover:bg-[#D400D4] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            {exporting ? '...' : t.rundown.exportXlsx}
          </button>
        </div>
      </div>

      {/* Title & Subtitle Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-white border border-[#1A1916]/12 rounded-2xl p-4">
        <div>
          <label className="block text-xs font-medium text-[#524E46] mb-1">
            {t.rundown.eventTitleLabel}
          </label>
          <input
            type="text"
            value={working.eventTitle}
            onChange={(e) =>
              updateWorking((prev) => ({ ...prev, eventTitle: e.target.value }))
            }
            className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#FAF8F4] border border-[#1A1916]/12 text-sm font-serif font-semibold"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#524E46] mb-1">
            {t.rundown.subtitleLabel}
          </label>
          <input
            type="text"
            value={working.subtitle}
            onChange={(e) =>
              updateWorking((prev) => ({ ...prev, subtitle: e.target.value }))
            }
            className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#FAF8F4] border border-[#1A1916]/12 text-xs italic"
          />
        </div>
      </div>

      {/* DESKTOP EXACT MAGENTA TEMPLATE PREVIEW & EDITOR (>= 1024px) */}
      <div className="hidden lg:block bg-white border border-[#1A1916]/20 rounded-xl overflow-hidden shadow-xs">
        {/* Row 1 Banner matching Screenshot 2 */}
        <div
          className="py-2.5 px-4 text-center text-white font-bold text-xl tracking-wide"
          style={{
            backgroundColor: working.accentHex || '#FF00FF',
            fontFamily: '"Times New Roman", Georgia, serif',
          }}
        >
          {working.eventTitle}
        </div>

        {/* Row 2 Italic Subtitle */}
        <div
          className="py-1.5 px-4 text-center text-xs italic text-[#222222] bg-white border-b border-[#D0D0D0]"
          style={{ fontFamily: '"Times New Roman", Georgia, serif' }}
        >
          {working.subtitle}
        </div>

        <div className="overflow-x-auto">
          <table
            className="w-full border-collapse text-xs text-[#111111]"
            style={{ fontFamily: '"Times New Roman", Georgia, serif' }}
          >
            <thead>
              <tr
                className="text-white font-bold text-center"
                style={{ backgroundColor: working.accentHex || '#FF00FF' }}
              >
                <th className="py-2 px-2 border-r border-white/35 w-14">No.</th>
                <th className="py-2 px-3 border-r border-white/35 w-32">Waktu</th>
                <th className="py-2 px-2.5 border-r border-white/35 w-24">Durasi</th>
                <th className="py-2 px-3 border-r border-white/35">Agenda</th>
                <th className="py-2 px-3 border-r border-white/35 w-40">PIC</th>
                <th className="py-2 px-3 border-r border-white/35">Catatan</th>
                <th className="py-2 px-2 w-24 bg-[#F2EFE8] text-[#111111] font-sans">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {working.rows.map((row, idx) => (
                <tr key={row.id} className="border-b border-[#D8D8D8] hover:bg-[#FAF8F4]">
                  <td className="p-1 border-r border-[#D8D8D8]">
                    <input
                      type="text"
                      value={row.noLabel}
                      onChange={(e) =>
                        updateWorking((prev) => ({
                          ...prev,
                          rows: prev.rows.map((r) =>
                            r.id === row.id ? { ...r, noLabel: e.target.value } : r
                          ),
                        }))
                      }
                      className="w-full text-center py-1 bg-transparent focus:bg-white focus:outline-1 focus:outline-[#FF00FF]"
                    />
                  </td>
                  <td className="p-1 border-r border-[#D8D8D8]">
                    <input
                      type="text"
                      value={row.waktu}
                      onChange={(e) =>
                        updateWorking((prev) => ({
                          ...prev,
                          rows: prev.rows.map((r) =>
                            r.id === row.id ? { ...r, waktu: e.target.value } : r
                          ),
                        }))
                      }
                      className="w-full text-center py-1 bg-transparent focus:bg-white focus:outline-1 focus:outline-[#FF00FF]"
                    />
                  </td>
                  <td className="p-1 border-r border-[#D8D8D8]">
                    <input
                      type="text"
                      value={row.durasi}
                      onChange={(e) =>
                        updateWorking((prev) => ({
                          ...prev,
                          rows: prev.rows.map((r) =>
                            r.id === row.id ? { ...r, durasi: e.target.value } : r
                          ),
                        }))
                      }
                      className="w-full text-center py-1 bg-transparent focus:bg-white focus:outline-1 focus:outline-[#FF00FF]"
                    />
                  </td>
                  <td className="p-1 border-r border-[#D8D8D8]">
                    <input
                      type="text"
                      value={row.agenda}
                      onChange={(e) =>
                        updateWorking((prev) => ({
                          ...prev,
                          rows: prev.rows.map((r) =>
                            r.id === row.id ? { ...r, agenda: e.target.value } : r
                          ),
                        }))
                      }
                      className="w-full py-1 px-1.5 bg-transparent focus:bg-white focus:outline-1 focus:outline-[#FF00FF]"
                    />
                  </td>
                  <td className="p-1 border-r border-[#D8D8D8]">
                    <input
                      type="text"
                      value={row.pic}
                      onChange={(e) =>
                        updateWorking((prev) => ({
                          ...prev,
                          rows: prev.rows.map((r) =>
                            r.id === row.id ? { ...r, pic: e.target.value } : r
                          ),
                        }))
                      }
                      className="w-full py-1 px-1.5 bg-transparent focus:bg-white focus:outline-1 focus:outline-[#FF00FF]"
                    />
                  </td>
                  <td className="p-1 border-r border-[#D8D8D8]">
                    <input
                      type="text"
                      value={row.catatan}
                      onChange={(e) =>
                        updateWorking((prev) => ({
                          ...prev,
                          rows: prev.rows.map((r) =>
                            r.id === row.id ? { ...r, catatan: e.target.value } : r
                          ),
                        }))
                      }
                      className="w-full py-1 px-1.5 bg-transparent focus:bg-white focus:outline-1 focus:outline-[#FF00FF]"
                    />
                  </td>
                  <td className="p-1 text-center font-sans whitespace-nowrap">
                    <div className="inline-flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => handleMoveRow(idx, -1)}
                        disabled={idx === 0}
                        aria-label="Move up"
                        className="p-1 rounded text-[#524E46] hover:bg-[#EFECE4] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveRow(idx, 1)}
                        disabled={idx === working.rows.length - 1}
                        aria-label="Move down"
                        className="p-1 rounded text-[#524E46] hover:bg-[#EFECE4] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateWorking((prev) => ({
                            ...prev,
                            rows: prev.rows.filter((r) => r.id !== row.id),
                          }))
                        }
                        aria-label="Delete row"
                        className="p-1 rounded text-[#8E887E] hover:text-[#C43C32] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* MOBILE CHRONOLOGICAL STAGE CARDS (< 1024px) */}
      <div className="lg:hidden space-y-3">
        <div
          className="rounded-2xl p-4 text-center text-white font-bold"
          style={{ backgroundColor: working.accentHex || '#FF00FF' }}
        >
          <p className="font-serif text-lg">{working.eventTitle}</p>
          <p className="text-[11px] font-normal italic text-white/90 mt-1">{working.subtitle}</p>
        </div>

        {working.rows.map((row, idx) => (
          <div
            key={row.id}
            className="bg-white border border-[#1A1916]/12 rounded-2xl p-4 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-mono">
                <span className="px-2 py-0.5 rounded bg-[#FF00FF]/12 text-[#800080] font-semibold">
                  {row.noLabel ? `#${row.noLabel}` : 'Sub'}
                </span>
                <span className="font-semibold text-[#1A1916]">{row.waktu}</span>
                <span className="text-[#635E54]">({row.durasi})</span>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateWorking((prev) => ({
                    ...prev,
                    rows: prev.rows.filter((r) => r.id !== row.id),
                  }))
                }
                aria-label="Hapus baris"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#8E887E] hover:text-[#C43C32]"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            <input
              type="text"
              value={row.agenda}
              onChange={(e) =>
                updateWorking((prev) => ({
                  ...prev,
                  rows: prev.rows.map((r) =>
                    r.id === row.id ? { ...r, agenda: e.target.value } : r
                  ),
                }))
              }
              placeholder="Agenda..."
              className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#FAF8F4] border border-[#1A1916]/10 text-sm font-medium"
            />

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={row.pic}
                onChange={(e) =>
                  updateWorking((prev) => ({
                    ...prev,
                    rows: prev.rows.map((r) =>
                      r.id === row.id ? { ...r, pic: e.target.value } : r
                    ),
                  }))
                }
                placeholder="PIC"
                className="min-h-[38px] px-2.5 py-1 rounded-xl bg-[#FAF8F4] border border-[#1A1916]/10 text-xs"
              />
              <input
                type="text"
                value={row.waktu}
                onChange={(e) =>
                  updateWorking((prev) => ({
                    ...prev,
                    rows: prev.rows.map((r) =>
                      r.id === row.id ? { ...r, waktu: e.target.value } : r
                    ),
                  }))
                }
                placeholder="Waktu"
                className="min-h-[38px] px-2.5 py-1 rounded-xl bg-[#FAF8F4] border border-[#1A1916]/10 text-xs font-mono"
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <input
                type="text"
                value={row.catatan}
                onChange={(e) =>
                  updateWorking((prev) => ({
                    ...prev,
                    rows: prev.rows.map((r) =>
                      r.id === row.id ? { ...r, catatan: e.target.value } : r
                    ),
                  }))
                }
                placeholder="Catatan..."
                className="flex-1 min-h-[38px] px-2.5 py-1 rounded-xl bg-[#FAF8F4] border border-[#1A1916]/10 text-xs"
              />
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handleMoveRow(idx, -1)}
                  disabled={idx === 0}
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border border-[#1A1916]/10 disabled:opacity-30"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleMoveRow(idx, 1)}
                  disabled={idx === working.rows.length - 1}
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border border-[#1A1916]/10 disabled:opacity-30"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add Row Controls */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => handleAddRow(false)}
          className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-[#EFECE4] border border-[#1A1916]/15 text-xs sm:text-sm font-medium text-[#1A1916] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {t.rundown.addRow}
        </button>
        <button
          type="button"
          onClick={() => handleAddRow(true)}
          className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-[#EFECE4] border border-[#1A1916]/15 text-xs sm:text-sm font-medium text-[#524E46] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {t.rundown.addSubRow}
        </button>
      </div>
    </section>
  );
}

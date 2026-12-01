import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Minus, Plus, X } from 'lucide-react';
import { DecorTableRecord, SetupStatus, TablePieces } from '../types';
import { ATELIER_EASE, ATELIER_SPRING } from './MotionPrimitives';

interface RecapDetailDrawerProps {
  record: DecorTableRecord | null;
  onClose: () => void;
  onSave: (updated: DecorTableRecord) => void;
}

const STATUS_OPTIONS: { value: SetupStatus; label: string }[] = [
  { value: 'verified', label: 'Verified' },
  { value: 'ready', label: 'Ready' },
  { value: 'in_setup', label: 'In Setup' },
  { value: 'needs_attention', label: 'Needs Check' },
];

const PIECE_LABELS: { key: keyof TablePieces; label: string }[] = [
  { key: 'linens', label: 'Linens & Napkins' },
  { key: 'chargers', label: 'Stoneware Chargers' },
  { key: 'tapers', label: 'Beeswax Tapers' },
  { key: 'vessels', label: 'Floral Vessels' },
  { key: 'stemware', label: 'Crystal Stemware' },
];

export function RecapDetailDrawer({ record, onClose, onSave }: RecapDetailDrawerProps) {
  const [draft, setDraft] = useState<DecorTableRecord | null>(record);

  useEffect(() => {
    setDraft(record);
  }, [record]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const adjustPiece = (key: keyof TablePieces, delta: number) => {
    if (!draft) return;
    setDraft({
      ...draft,
      pieces: {
        ...draft.pieces,
        [key]: Math.max(0, draft.pieces[key] + delta),
      },
    });
  };

  return (
    <AnimatePresence>
      {draft && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-[#1A1916]/45 backdrop-blur-xs flex justify-end"
        >
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.34, ease: ATELIER_EASE }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg h-full bg-[#FAF8F4] border-l border-[#1A1916]/12 flex flex-col justify-between overflow-y-auto"
          >
            <div className="p-6 md:p-8 space-y-6">
              <div className="flex items-start justify-between gap-4 border-b border-[#1A1916]/10 pb-5">
                <div>
                  <p className="text-xs font-mono text-[#635E54]">
                    {draft.tableCode} · {draft.zone}
                  </p>
                  <h3 className="font-serif text-3xl font-semibold text-[#1A1916] mt-1">
                    {draft.title}
                  </h3>
                  <p className="text-xs text-[#635E54] mt-1">
                    Lead: {draft.leadWorker} · Shift {draft.shiftTime}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close recap drawer"
                  className="p-2 rounded-lg text-[#635E54] hover:text-[#1A1916] hover:bg-[#EFECE4] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scheduled Date */}
              <div>
                <label className="block text-xs font-medium text-[#524E46] mb-2">
                  Scheduled Arrangement Date
                </label>
                <input
                  type="date"
                  value={draft.scheduledDate}
                  onChange={(e) => setDraft({ ...draft, scheduledDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-[#1A1916]/12 font-mono text-xs text-[#1A1916] focus:outline-none focus:border-[#C43C32]"
                />
              </div>

              {/* Status Selector */}
              <div>
                <p className="text-xs font-medium text-[#524E46] mb-2">Setup Status</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {STATUS_OPTIONS.map((opt) => {
                    const active = draft.status === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setDraft({ ...draft, status: opt.value })}
                        className={`px-3 py-2 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                          active
                            ? 'bg-[#1A1916] text-[#FAF8F4] border-[#1A1916]'
                            : 'bg-white text-[#524E46] border-[#1A1916]/12 hover:text-[#1A1916]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tactile Piece Count Steppers */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-medium text-[#524E46]">Table Piece Recap</p>
                  <span className="text-[11px] text-[#635E54]">Tap + / − to adjust</span>
                </div>
                <div className="divide-y divide-[#1A1916]/8 border border-[#1A1916]/10 rounded-xl bg-white">
                  {PIECE_LABELS.map(({ key, label }) => (
                    <div
                      key={key}
                      className="px-4 py-3 flex items-center justify-between gap-4"
                    >
                      <span className="text-sm text-[#1A1916]">{label}</span>
                      <div className="flex items-center gap-2">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.9 }}
                          transition={ATELIER_SPRING}
                          onClick={() => adjustPiece(key, -1)}
                          aria-label={`Decrease ${label}`}
                          className="w-8 h-8 rounded-lg border border-[#1A1916]/12 flex items-center justify-center text-[#524E46] hover:bg-[#EFECE4] hover:text-[#1A1916] cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </motion.button>
                        <span className="w-10 text-center font-mono text-sm font-medium tabular-nums text-[#1A1916]">
                          {draft.pieces[key]}
                        </span>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.9 }}
                          transition={ATELIER_SPRING}
                          onClick={() => adjustPiece(key, 1)}
                          aria-label={`Increase ${label}`}
                          className="w-8 h-8 rounded-lg border border-[#1A1916]/12 flex items-center justify-center text-[#524E46] hover:bg-[#EFECE4] hover:text-[#1A1916] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </motion.button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Damaged / Missing & Floral Stem Count */}
              <div className="grid grid-cols-2 gap-4">
                <div className="p-3.5 rounded-xl bg-white border border-[#1A1916]/10">
                  <p className="text-xs text-[#635E54] mb-2">Stems Placed</p>
                  <input
                    type="number"
                    min={0}
                    value={draft.stemCount}
                    onChange={(e) =>
                      setDraft({ ...draft, stemCount: Math.max(0, Number(e.target.value)) })
                    }
                    className="w-full font-mono text-lg font-medium tabular-nums text-[#1A1916] bg-transparent focus:outline-none border-b border-[#1A1916]/15 pb-1 focus:border-[#C43C32]"
                  />
                </div>
                <div className="p-3.5 rounded-xl bg-white border border-[#1A1916]/10">
                  <p className="text-xs text-[#635E54] mb-2">Damaged / Swapped</p>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({ ...draft, damagedCount: Math.max(0, draft.damagedCount - 1) })
                      }
                      aria-label="Decrease damaged count"
                      className="w-7 h-7 rounded-md border border-[#1A1916]/12 flex items-center justify-center text-[#524E46] hover:bg-[#EFECE4] cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="font-mono text-lg font-medium tabular-nums text-[#1A1916]">
                      {draft.damagedCount}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDraft({ ...draft, damagedCount: draft.damagedCount + 1 })}
                      aria-label="Increase damaged count"
                      className="w-7 h-7 rounded-md border border-[#1A1916]/12 flex items-center justify-center text-[#524E46] hover:bg-[#EFECE4] cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Worker Shift Notes */}
              <div>
                <label className="block text-xs font-medium text-[#524E46] mb-2">
                  Worker Handoff Notes
                </label>
                <textarea
                  rows={3}
                  value={draft.notes}
                  onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                  placeholder="Note any candle trims, spare swaps, or laundry notes..."
                  className="w-full rounded-xl bg-white border border-[#1A1916]/12 p-3 text-sm text-[#1A1916] placeholder:text-[#8E887E] focus:outline-none focus:border-[#C43C32]"
                />
              </div>
            </div>

            <div className="p-6 border-t border-[#1A1916]/10 bg-[#F2EFE8] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-[#524E46] hover:text-[#1A1916] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onSave(draft);
                  onClose();
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1A1916] hover:bg-[#C43C32] text-[#FAF8F4] text-sm font-medium transition-colors cursor-pointer"
              >
                <Check className="w-4 h-4" />
                Save Table Recap
              </button>
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

import { FormEvent, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { DecorTableRecord, TableZone } from '../types';
import { ATELIER_EASE } from './MotionPrimitives';

interface NewRecapModalProps {
  open: boolean;
  initialDate?: string;
  onClose: () => void;
  onCreate: (record: DecorTableRecord) => void;
}

const ZONES: TableZone[] = [
  'Grand Conservatory',
  'Courtyard Terrace',
  'Glasshouse Pavilion',
  'Velvet Alcove',
];

export function NewRecapModal({ open, initialDate, onClose, onCreate }: NewRecapModalProps) {
  const [tableCode, setTableCode] = useState('TBL 09–12');
  const [title, setTitle] = useState('');
  const [zone, setZone] = useState<TableZone>('Grand Conservatory');
  const [leadWorker, setLeadWorker] = useState('Arya Dewa');
  const [scheduledDate, setScheduledDate] = useState(initialDate || '2026-11-27');
  const [floralRecipe, setFloralRecipe] = useState('Scarlet Poppies · Meadow Oat Grass');
  const [stemCount, setStemCount] = useState(180);
  const [linens, setLinens] = useState(16);
  const [chargers, setChargers] = useState(16);
  const [tapers, setTapers] = useState(12);
  const [hoursLogged, setHoursLogged] = useState(3.5);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (open) {
      setScheduledDate(initialDate || '2026-11-27');
    }
  }, [open, initialDate]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const newRecord: DecorTableRecord = {
      id: `rec-${Date.now()}`,
      tableCode: tableCode.trim() || 'TBL NEW',
      title: title.trim(),
      zone,
      leadWorker: leadWorker.trim() || 'Studio Crew',
      shiftTime: 'Logged Just Now',
      scheduledDate: scheduledDate || '2026-11-27',
      period: scheduledDate === '2026-11-27' ? 'today' : 'month',
      floralRecipe: floralRecipe.trim() || 'Seasonal Atelier Mix',
      stemCount,
      hoursLogged,
      status: 'ready',
      pieces: {
        linens,
        chargers,
        tapers,
        vessels: Math.max(2, Math.round(linens / 3)),
        stemware: chargers * 2,
      },
      damagedCount: 0,
      notes: notes.trim() || 'Logged directly from shift station.',
      imageUrl: '/src/assets/images/table_poppy_conservatory_1795811111811.jpg',
    };

    onCreate(newRecord);
    setTitle('');
    setNotes('');
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-[#1A1916]/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.26, ease: ATELIER_EASE }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-[#FAF8F4] border border-[#1A1916]/12 rounded-2xl shadow-xl overflow-hidden"
          >
            <div className="px-6 py-5 border-b border-[#1A1916]/10 flex items-center justify-between">
              <div>
                <h3 className="font-serif text-2xl font-semibold text-[#1A1916]">
                  Log Shift Table Recap
                </h3>
                <p className="text-xs text-[#635E54] mt-0.5">
                  Record dressed tables, floral stems placed, and piece tallies.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close new recap modal"
                className="p-2 rounded-lg text-[#635E54] hover:text-[#1A1916] hover:bg-[#EFECE4] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#524E46] mb-1">
                    Table Code
                  </label>
                  <input
                    type="text"
                    value={tableCode}
                    onChange={(e) => setTableCode(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-white border border-[#1A1916]/12 text-sm font-mono focus:outline-none focus:border-[#C43C32]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#524E46] mb-1">
                    Setup Title
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Evening Conservatory Reception"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-white border border-[#1A1916]/12 text-sm focus:outline-none focus:border-[#C43C32]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#524E46] mb-1">Zone</label>
                  <select
                    value={zone}
                    onChange={(e) => setZone(e.target.value as TableZone)}
                    className="w-full px-3 py-2 rounded-lg bg-white border border-[#1A1916]/12 text-sm focus:outline-none focus:border-[#C43C32]"
                  >
                    {ZONES.map((z) => (
                      <option key={z} value={z}>
                        {z}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#524E46] mb-1">
                    Lead Worker
                  </label>
                  <input
                    type="text"
                    value={leadWorker}
                    onChange={(e) => setLeadWorker(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-white border border-[#1A1916]/12 text-sm focus:outline-none focus:border-[#C43C32]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#524E46] mb-1">
                    Scheduled Date
                  </label>
                  <input
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-white border border-[#1A1916]/12 text-sm font-mono focus:outline-none focus:border-[#C43C32]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#524E46] mb-1">
                  Floral Recipe
                </label>
                <input
                  type="text"
                  value={floralRecipe}
                  onChange={(e) => setFloralRecipe(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-[#1A1916]/12 text-sm focus:outline-none focus:border-[#C43C32]"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-[#635E54] mb-1">
                    Stems
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={stemCount}
                    onChange={(e) => setStemCount(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-lg bg-white border border-[#1A1916]/12 text-sm font-mono tabular-nums focus:outline-none focus:border-[#C43C32]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#635E54] mb-1">
                    Linens
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={linens}
                    onChange={(e) => setLinens(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-lg bg-white border border-[#1A1916]/12 text-sm font-mono tabular-nums focus:outline-none focus:border-[#C43C32]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#635E54] mb-1">
                    Chargers
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={chargers}
                    onChange={(e) => setChargers(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-lg bg-white border border-[#1A1916]/12 text-sm font-mono tabular-nums focus:outline-none focus:border-[#C43C32]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#635E54] mb-1">
                    Tapers
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={tapers}
                    onChange={(e) => setTapers(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-lg bg-white border border-[#1A1916]/12 text-sm font-mono tabular-nums focus:outline-none focus:border-[#C43C32]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#635E54] mb-1">
                    Hours
                  </label>
                  <input
                    type="number"
                    step={0.5}
                    min={0.5}
                    value={hoursLogged}
                    onChange={(e) => setHoursLogged(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-lg bg-white border border-[#1A1916]/12 text-sm font-mono tabular-nums focus:outline-none focus:border-[#C43C32]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#524E46] mb-1">
                  Shift Notes
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional setup details or missing item flags..."
                  className="w-full px-3 py-2 rounded-lg bg-white border border-[#1A1916]/12 text-sm focus:outline-none focus:border-[#C43C32]"
                />
              </div>
            </div>

            <div className="px-6 py-4 bg-[#F2EFE8] border-t border-[#1A1916]/10 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-[#524E46] hover:text-[#1A1916] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-[#1A1916] hover:bg-[#C43C32] text-[#FAF8F4] text-sm font-medium transition-colors cursor-pointer"
              >
                Add Recap Entry
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

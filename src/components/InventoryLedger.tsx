import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Download } from 'lucide-react';
import { DecorTableRecord, InventoryItem } from '../types';
import { downloadAtelierAdminCsv } from '../utils/csvExport';
import { ATELIER_EASE, ATELIER_SPRING, MotionViewTransition, ScrollRevealHeader, ScrollRevealSection } from './MotionPrimitives';

interface InventoryLedgerProps {
  items: InventoryItem[];
  records?: DecorTableRecord[];
}

type InventoryCategory = 'All' | InventoryItem['category'];
const CATEGORIES: InventoryCategory[] = ['All', 'Linens', 'Tableware', 'Candles', 'Vessels'];

export function InventoryLedger({ items, records = [] }: InventoryLedgerProps) {
  const [category, setCategory] = useState<InventoryCategory>('All');
  const [exportedRecently, setExportedRecently] = useState(false);
  const resetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const filtered = useMemo(() => {
    if (category === 'All') return items;
    return items.filter((item) => item.category === category);
  }, [items, category]);

  const handleExportCsv = () => {
    downloadAtelierAdminCsv(items, records);
    setExportedRecently(true);
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
    }
    resetTimerRef.current = window.setTimeout(() => {
      setExportedRecently(false);
    }, 2200);
  };

  return (
    <section id="inventory" className="py-16 md:py-20">
      <div className="max-w-[1280px] mx-auto px-6 md:px-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <ScrollRevealHeader
            kicker="03. Atelier Stock Return"
            title="Linen, Vessel & Tableware Recap"
            description="Track dispatched props versus items safely returned to studio shelves or held in steam-press care."
            descriptionClassName="max-w-xl"
          />

          <ScrollRevealSection delay={0.14} className="self-start md:self-auto">
            <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#EFECE4] border border-[#1A1916]/8 overflow-x-auto no-scrollbar">
              {CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`relative px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active ? 'text-[#1A1916]' : 'text-[#635E54] hover:text-[#1A1916]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="inventoryCategoryActive"
                        transition={ATELIER_SPRING}
                        className="absolute inset-0 bg-white rounded-lg shadow-xs"
                      />
                    )}
                    <span className="relative z-10">{cat}</span>
                  </button>
                );
              })}
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={ATELIER_SPRING}
              onClick={handleExportCsv}
              aria-label="Export inventory and shift recap records to CSV"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1A1916] hover:bg-[#C43C32] text-[#FAF8F4] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {exportedRecently ? (
                <>
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>Exported CSV</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5 shrink-0" />
                  <span>Export CSV</span>
                </>
              )}
            </motion.button>
            </div>
          </ScrollRevealSection>
        </div>

        <ScrollRevealSection delay={0.1}>
          <MotionViewTransition viewKey={category}>
          <div className="border-t border-[#1A1916]/12 divide-y divide-[#1A1916]/10">
            {filtered.map((item, idx) => {
              const returnRatio = Math.min(1, item.returned / Math.max(1, item.dispatched));
              const pct = Math.round(returnRatio * 100);
              return (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.28, delay: idx * 0.04, ease: ATELIER_EASE }}
                  className="py-5 grid grid-cols-1 md:grid-cols-12 items-center gap-4"
                >
                  <div className="md:col-span-5">
                    <p className="text-xs text-[#635E54]">{item.category}</p>
                    <h3 className="text-base font-medium text-[#1A1916] mt-0.5">{item.name}</h3>
                  </div>

                  <div className="md:col-span-4">
                    <div className="flex items-center justify-between text-xs text-[#635E54] mb-1.5">
                      <span>Return Completion</span>
                      <span className="font-mono tabular-nums text-[#1A1916]">{pct}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#E5E0D5] overflow-hidden">
                      <motion.div
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: returnRatio }}
                        transition={{ duration: 0.65, delay: 0.08 + idx * 0.05, ease: ATELIER_EASE }}
                        style={{ transformOrigin: 'left' }}
                        className="h-full w-full bg-[#1A1916] rounded-full"
                      />
                    </div>
                  </div>

                  <div className="md:col-span-3 flex items-center md:justify-end gap-6 text-xs">
                    <div>
                      <p className="text-[#635E54]">Returned</p>
                      <p className="font-mono font-medium tabular-nums text-[#1A1916] mt-0.5">
                        {item.returned} / {item.dispatched}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#635E54]">In Care</p>
                      <p className="font-mono font-medium tabular-nums text-[#C43C32] mt-0.5">
                        {item.inCare} {item.unit}
                      </p>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
          </MotionViewTransition>
        </ScrollRevealSection>
      </div>
    </section>
  );
}

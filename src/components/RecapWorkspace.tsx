import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  LayoutGrid,
  List,
  RefreshCw,
  Search,
  Sparkles,
} from 'lucide-react';
import { DecorTableRecord, RecapPeriod, SetupStatus, TableZone } from '../types';
import { AnimatedNumber } from './AnimatedNumber';
import {
  ATELIER_SPRING,
  MotionRecapCard,
  MotionViewTransition,
  OrganicPulseBar,
  RecapCardGrid,
  RecapCardSkeleton,
  RecapCardSyncOverlay,
  RecapLedgerSkeleton,
  ScrollRevealHeader,
  ScrollRevealSection,
} from './MotionPrimitives';

interface RecapWorkspaceProps {
  records: DecorTableRecord[];
  selectedZone: TableZone | 'All Zones';
  onSelectZone: (zone: TableZone | 'All Zones') => void;
  onToggleVerify: (id: string) => void;
  onOpenRecord: (record: DecorTableRecord) => void;
  onOpenNewRecap: () => void;
  isLoading?: boolean;
  syncingIds?: Set<string>;
  onRefresh?: () => void;
  highlightedRecordId?: string | null;
}

const PERIOD_TABS: { value: RecapPeriod; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This Week' },
  { value: 'month', label: 'This Month' },
];

const ZONE_TABS: (TableZone | 'All Zones')[] = [
  'All Zones',
  'Grand Conservatory',
  'Courtyard Terrace',
  'Glasshouse Pavilion',
  'Velvet Alcove',
];

function StatusLabel({ status }: { status: SetupStatus }) {
  if (status === 'verified') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2D5A3F]">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        Verified
      </span>
    );
  }
  if (status === 'ready') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1A1916]">
        <Sparkles className="w-3.5 h-3.5 shrink-0 text-[#635E54]" />
        Ready
      </span>
    );
  }
  if (status === 'in_setup') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8C5A1B]">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        In Setup
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B42F25]">
      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
      Needs Check
    </span>
  );
}

export function RecapWorkspace({
  records,
  selectedZone,
  onSelectZone,
  onToggleVerify,
  onOpenRecord,
  onOpenNewRecap,
  isLoading = false,
  syncingIds,
  onRefresh,
  highlightedRecordId = null,
}: RecapWorkspaceProps) {
  const [period, setPeriod] = useState<RecapPeriod>('today');
  const [viewMode, setViewMode] = useState<'cards' | 'ledger'>('cards');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((rec) => {
      const periodMatch =
        period === 'month'
          ? true
          : period === 'week'
            ? rec.period === 'today' || rec.period === 'week'
            : rec.period === 'today';
      const zoneMatch = selectedZone === 'All Zones' || rec.zone === selectedZone;
      const queryMatch =
        !q ||
        rec.title.toLowerCase().includes(q) ||
        rec.tableCode.toLowerCase().includes(q) ||
        rec.leadWorker.toLowerCase().includes(q) ||
        rec.floralRecipe.toLowerCase().includes(q);
      return periodMatch && zoneMatch && queryMatch;
    });
  }, [records, period, selectedZone, searchQuery]);

  const metrics = useMemo(() => {
    const totalTables = filteredRecords.length;
    const verifiedTables = filteredRecords.filter((r) => r.status === 'verified').length;
    const totalStems = filteredRecords.reduce((acc, r) => acc + r.stemCount, 0);
    const totalPieces = filteredRecords.reduce(
      (acc, r) =>
        acc +
        r.pieces.linens +
        r.pieces.chargers +
        r.pieces.tapers +
        r.pieces.vessels +
        r.pieces.stemware,
      0
    );
    const totalHours = filteredRecords.reduce((acc, r) => acc + r.hoursLogged, 0);
    return { totalTables, verifiedTables, totalStems, totalPieces, totalHours };
  }, [filteredRecords]);

  return (
    <section id="shift-recap" className="py-16 md:py-20 border-b border-[#1A1916]/10">
      <div className="max-w-[1280px] mx-auto px-6 md:px-10">
        {/* Section Header + Period Switcher */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <ScrollRevealHeader
            kicker="02. Worker Shift Recap"
            title="Comfortable Table & Floral Tally"
            description="Review dressed tables by shift or venue zone, confirm piece counts in one tap, and leave clear handoff notes for the closing crew."
          />

          {/* Segmented Period Tabs with shared layoutId slide */}
          <ScrollRevealSection delay={0.14} className="self-start lg:self-auto">
            <div className="flex items-center gap-3">
            <div
              role="tablist"
              aria-label="Recap timeframe"
              className="inline-flex items-center p-1 rounded-xl bg-[#EFECE4] border border-[#1A1916]/8"
            >
              {PERIOD_TABS.map((tab) => {
                const active = period === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setPeriod(tab.value)}
                    className={`relative px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active ? 'text-[#1A1916]' : 'text-[#635E54] hover:text-[#1A1916]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="recapPeriodActive"
                        transition={ATELIER_SPRING}
                        className="absolute inset-0 bg-white rounded-lg shadow-xs"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="inline-flex items-center p-1 rounded-xl bg-[#EFECE4] border border-[#1A1916]/8">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                aria-label="Card grid view"
                aria-pressed={viewMode === 'cards'}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  viewMode === 'cards' ? 'bg-white text-[#1A1916] shadow-xs' : 'text-[#635E54]'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('ledger')}
                aria-label="Compact ledger view"
                aria-pressed={viewMode === 'ledger'}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  viewMode === 'ledger' ? 'bg-white text-[#1A1916] shadow-xs' : 'text-[#635E54]'
                }`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>

            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={isLoading}
                aria-label="Sync shift recaps"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#EFECE4] border border-[#1A1916]/8 text-xs font-medium text-[#524E46] hover:text-[#1A1916] hover:bg-[#E7E2D6] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                <span>{isLoading ? 'Syncing' : 'Sync'}</span>
              </button>
            )}
            </div>
          </ScrollRevealSection>
        </div>

        {/* 4-Column Tabular KPI Strip + Zone Toolbar */}
        <ScrollRevealSection delay={0.06}>
          <div className="grid grid-cols-2 lg:grid-cols-4 border-y border-[#1A1916]/12 divide-y lg:divide-y-0 lg:divide-x divide-[#1A1916]/10 mb-8">
          <div className="py-5 pr-4 lg:px-6 lg:first:pl-0">
            <p className="text-xs text-[#635E54]">Table Clusters Verified</p>
            {isLoading ? (
              <OrganicPulseBar className="h-9 w-24 rounded-md mt-2" />
            ) : (
              <p className="font-serif text-3xl md:text-4xl font-semibold text-[#1A1916] mt-1 tabular-nums">
                <AnimatedNumber value={metrics.verifiedTables} />{' '}
                <span className="text-lg font-sans font-normal text-[#635E54]">
                  / {metrics.totalTables}
                </span>
              </p>
            )}
          </div>
          <div className="py-5 pl-4 lg:px-6">
            <p className="text-xs text-[#635E54]">Floral Stems Placed</p>
            {isLoading ? (
              <OrganicPulseBar className="h-9 w-24 rounded-md mt-2" delay={0.12} />
            ) : (
              <p className="font-serif text-3xl md:text-4xl font-semibold text-[#1A1916] mt-1 tabular-nums">
                <AnimatedNumber value={metrics.totalStems} />
              </p>
            )}
          </div>
          <div className="py-5 pr-4 lg:px-6">
            <p className="text-xs text-[#635E54]">Tableware &amp; Linens Tallied</p>
            {isLoading ? (
              <OrganicPulseBar className="h-9 w-24 rounded-md mt-2" delay={0.24} />
            ) : (
              <p className="font-serif text-3xl md:text-4xl font-semibold text-[#1A1916] mt-1 tabular-nums">
                <AnimatedNumber value={metrics.totalPieces} />
              </p>
            )}
          </div>
          <div className="py-5 pl-4 lg:px-6 lg:last:pr-0">
            <p className="text-xs text-[#635E54]">Crew Hours Logged</p>
            {isLoading ? (
              <OrganicPulseBar className="h-9 w-20 rounded-md mt-2" delay={0.36} />
            ) : (
              <p className="font-serif text-3xl md:text-4xl font-semibold text-[#1A1916] mt-1 tabular-nums">
                <AnimatedNumber value={metrics.totalHours} decimals={1} suffix="h" />
              </p>
            )}
          </div>
        </div>

        {/* Zone Category Tabs & Live Search Toolbar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 md:pb-0">
            {ZONE_TABS.map((zone) => {
              const active = selectedZone === zone;
              return (
                <button
                  key={zone}
                  type="button"
                  onClick={() => onSelectZone(zone)}
                  className={`relative px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'text-[#FAF8F4]' : 'text-[#524E46] hover:text-[#1A1916] hover:bg-[#EFECE4]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="zoneFilterActive"
                      transition={ATELIER_SPRING}
                      className="absolute inset-0 bg-[#1A1916] rounded-lg"
                    />
                  )}
                  <span className="relative z-10">{zone}</span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72 shrink-0">
            <Search className="w-4 h-4 text-[#8E887E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search table, worker, floral..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-white border border-[#1A1916]/12 text-xs text-[#1A1916] placeholder:text-[#8E887E] focus:outline-none focus:border-[#C43C32]"
            />
          </div>
        </div>
        </ScrollRevealSection>

        {/* Soft Fade + Slide-Up Data View Transition */}
        <ScrollRevealSection delay={0.1}>
          <MotionViewTransition
            viewKey={`${period}-${selectedZone}-${viewMode}-${isLoading ? 'loading' : 'ready'}`}
          >
          {isLoading ? (
            viewMode === 'cards' ? (
              <div
                aria-busy="true"
                aria-label="Loading table recaps"
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
              >
                {Array.from({ length: 6 }).map((_, idx) => (
                  <RecapCardSkeleton key={idx} index={idx} />
                ))}
              </div>
            ) : (
              <RecapLedgerSkeleton rows={6} />
            )
          ) : filteredRecords.length === 0 ? (
            <div className="py-16 px-6 text-center rounded-2xl border border-dashed border-[#1A1916]/15 bg-white/60">
              <p className="font-serif text-2xl font-medium text-[#1A1916]">
                No table setups match this filter
              </p>
              <p className="text-sm text-[#635E54] mt-1 mb-5">
                Clear the search filter or log a fresh table decor shift entry.
              </p>
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    onSelectZone('All Zones');
                    setPeriod('month');
                  }}
                  className="px-4 py-2 rounded-lg border border-[#1A1916]/15 bg-white text-xs font-medium text-[#1A1916] hover:bg-[#EFECE4] cursor-pointer"
                >
                  Reset Filters
                </button>
                <button
                  type="button"
                  onClick={onOpenNewRecap}
                  className="px-4 py-2 rounded-lg bg-[#1A1916] text-[#FAF8F4] text-xs font-medium hover:bg-[#C43C32] transition-colors cursor-pointer"
                >
                  Log Recap Entry
                </button>
              </div>
            </div>
          ) : viewMode === 'cards' ? (
            <RecapCardGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredRecords.map((rec) => {
                const totalPieces =
                  rec.pieces.linens +
                  rec.pieces.chargers +
                  rec.pieces.tapers +
                  rec.pieces.vessels +
                  rec.pieces.stemware;
                const isVerified = rec.status === 'verified';
                const isCardSyncing = Boolean(syncingIds?.has(rec.id));
                const isHighlighted = highlightedRecordId === rec.id;
                return (
                  <MotionRecapCard
                    key={rec.id}
                    isHighlighted={isHighlighted}
                    onClick={() => onOpenRecord(rec)}
                    className={`relative group bg-white rounded-xl overflow-hidden flex flex-col justify-between cursor-pointer transition-all duration-300 ${
                      isHighlighted
                        ? 'border border-[#C43C32] ring-2 ring-[#C43C32]/35 shadow-[0_14px_36px_-10px_rgba(196,60,50,0.28)]'
                        : 'border border-[#1A1916]/10 hover:border-[#1A1916]/25'
                    }`}
                  >
                    <AnimatePresence>
                      {isHighlighted && (
                        <motion.div
                          aria-hidden="true"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: [0.35, 0.75, 0.35] }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                          className="pointer-events-none absolute inset-0 z-10 rounded-xl ring-2 ring-inset ring-[#C43C32]/35 bg-gradient-to-br from-[#C43C32]/[0.05] via-transparent to-[#B97723]/[0.05]"
                        />
                      )}
                    </AnimatePresence>

                    <AnimatePresence>
                      {isCardSyncing && <RecapCardSyncOverlay />}
                    </AnimatePresence>

                    <div>
                      <div className="relative h-40 w-full overflow-hidden bg-[#EAE5DB]">
                        {rec.imageUrl ? (
                          <img
                            src={rec.imageUrl}
                            alt={rec.title}
                            referrerPolicy="no-referrer"
                            className={`w-full h-full object-cover transition-transform duration-500 ${
                              isHighlighted ? 'scale-105' : 'group-hover:scale-105'
                            }`}
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-xs text-[#635E54]">
                            {rec.zone}
                          </div>
                        )}
                        <AnimatePresence>
                          {isHighlighted && (
                            <motion.span
                              initial={{ opacity: 0, y: -6 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -4 }}
                              transition={ATELIER_SPRING}
                              className="absolute top-3 right-3 z-20 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#FAF8F4]/95 border border-[#C43C32]/35 text-[11px] font-medium text-[#B42F25] shadow-xs"
                            >
                              <Sparkles className="w-3 h-3" />
                              Calendar Match
                            </motion.span>
                          )}
                        </AnimatePresence>
                      </div>

                      <div className="p-5">
                        <div className="flex items-center justify-between gap-2 text-xs text-[#635E54] mb-1.5">
                          <span className="font-mono text-[#1A1916]">{rec.tableCode}</span>
                          <span>
                            {rec.zone} · {rec.shiftTime}
                          </span>
                        </div>

                        <h3 className="font-serif text-xl font-semibold text-[#1A1916] leading-snug">
                          {rec.title}
                        </h3>
                        <p className="text-xs text-[#635E54] mt-1 line-clamp-1">
                          {rec.floralRecipe}
                        </p>

                        <div className="mt-4 pt-3 border-t border-[#1A1916]/8 grid grid-cols-3 gap-2 text-xs">
                          <div>
                            <p className="text-[#635E54]">Lead</p>
                            <p className="font-medium text-[#1A1916] truncate mt-0.5">
                              {rec.leadWorker}
                            </p>
                          </div>
                          <div>
                            <p className="text-[#635E54]">Stems</p>
                            <p className="font-mono font-medium tabular-nums text-[#1A1916] mt-0.5">
                              {rec.stemCount}
                            </p>
                          </div>
                          <div>
                            <p className="text-[#635E54]">Pieces</p>
                            <p className="font-mono font-medium tabular-nums text-[#1A1916] mt-0.5">
                              {totalPieces}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="px-5 py-3.5 bg-[#FAF8F4] border-t border-[#1A1916]/8 flex items-center justify-between gap-3">
                      <StatusLabel status={rec.status} />
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        transition={ATELIER_SPRING}
                        disabled={isCardSyncing}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleVerify(rec.id);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 ${
                          isVerified
                            ? 'bg-[#EFECE4] text-[#524E46] hover:text-[#1A1916]'
                            : 'bg-[#1A1916] text-[#FAF8F4] hover:bg-[#C43C32]'
                        }`}
                      >
                        {isVerified ? 'Verified' : 'Mark Verified'}
                      </motion.button>
                    </div>
                  </MotionRecapCard>
                );
              })}
            </RecapCardGrid>
          ) : (
            <div className="bg-white border border-[#1A1916]/10 rounded-xl overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[780px]">
                <thead>
                  <tr className="border-b border-[#1A1916]/10 text-[11px] font-medium text-[#635E54]">
                    <th className="py-3.5 px-4">Code</th>
                    <th className="py-3.5 px-4">Table Setup &amp; Zone</th>
                    <th className="py-3.5 px-4">Lead Worker</th>
                    <th className="py-3.5 px-4 text-right">Stems</th>
                    <th className="py-3.5 px-4 text-right">Linens / Chargers</th>
                    <th className="py-3.5 px-4 text-right">Hours</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A1916]/8 text-sm">
                  {filteredRecords.map((rec) => {
                    const isVerified = rec.status === 'verified';
                    const isRowSyncing = Boolean(syncingIds?.has(rec.id));
                    const isHighlighted = highlightedRecordId === rec.id;
                    return (
                      <tr
                        key={rec.id}
                        aria-busy={isRowSyncing}
                        onClick={() => onOpenRecord(rec)}
                        className={`transition-colors duration-200 cursor-pointer ${
                          isHighlighted
                            ? 'bg-[#FFF5F3] shadow-[inset_3px_0_0_#C43C32]'
                            : 'hover:bg-[#FAF8F4]'
                        } ${isRowSyncing ? 'opacity-65' : ''}`}
                      >
                        <td className="py-3.5 px-4 font-mono text-xs text-[#635E54] whitespace-nowrap">
                          {rec.tableCode}
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-medium text-[#1A1916]">{rec.title}</p>
                          <p className="text-xs text-[#635E54]">
                            {rec.zone} · {rec.floralRecipe}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#1A1916] whitespace-nowrap">
                          {rec.leadWorker}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-[#1A1916]">
                          {rec.stemCount}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-[#1A1916]">
                          {rec.pieces.linens} / {rec.pieces.chargers}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-[#635E54]">
                          {rec.hoursLogged.toFixed(1)}h
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {isRowSyncing ? (
                            <OrganicPulseBar className="h-4 w-20 rounded-md" duration={1.8} />
                          ) : (
                            <StatusLabel status={rec.status} />
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            disabled={isRowSyncing}
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleVerify(rec.id);
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer disabled:opacity-60 ${
                              isVerified
                                ? 'bg-[#EFECE4] text-[#524E46] hover:text-[#1A1916]'
                                : 'bg-[#1A1916] text-[#FAF8F4] hover:bg-[#C43C32]'
                            }`}
                          >
                            {isVerified ? 'Verified' : 'Verify'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          </MotionViewTransition>
        </ScrollRevealSection>
      </div>
    </section>
  );
}

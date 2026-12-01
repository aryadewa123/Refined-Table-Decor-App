import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flower2,
  Sparkles,
} from 'lucide-react';
import { DecorTableRecord, SetupStatus, TableZone } from '../types';
import { AnimatedNumber } from './AnimatedNumber';
import { ATELIER_SPRING, MotionViewTransition, ScrollRevealHeader, ScrollRevealSection } from './MotionPrimitives';

interface BloomCalendarProps {
  records: DecorTableRecord[];
  selectedZone: TableZone | 'All Zones';
  onSelectZone: (zone: TableZone | 'All Zones') => void;
  onOpenRecord: (record: DecorTableRecord) => void;
  onToggleVerify: (id: string) => void;
  onScheduleForDate: (dateStr: string) => void;
  hoveredRecordId?: string | null;
  onHoverRecord?: (id: string | null) => void;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const TODAY_ISO = '2026-11-27';

function formatMonthTitle(year: number, monthIndex: number): string {
  return new Date(year, monthIndex, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

function formatReadableDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

function statusDotClass(status: SetupStatus): string {
  switch (status) {
    case 'verified':
      return 'bg-[#2D5A3F]';
    case 'in_setup':
      return 'bg-[#B97723]';
    case 'needs_attention':
      return 'bg-[#C43C32]';
    default:
      return 'bg-[#1A1916]';
  }
}

function statusLabelText(status: SetupStatus): string {
  switch (status) {
    case 'verified':
      return 'Verified';
    case 'in_setup':
      return 'In Setup';
    case 'needs_attention':
      return 'Needs Check';
    default:
      return 'Ready';
  }
}

interface CalendarCell {
  isoDate: string;
  dayNumber: number;
  inCurrentMonth: boolean;
}

function buildMonthGrid(year: number, monthIndex: number): CalendarCell[] {
  const firstDay = new Date(year, monthIndex, 1);
  // Convert Sun=0..Sat=6 to Mon=0..Sun=6
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, monthIndex, 0).getDate();

  const cells: CalendarCell[] = [];

  for (let i = startOffset - 1; i >= 0; i--) {
    const day = daysInPrevMonth - i;
    const prevDate = new Date(year, monthIndex - 1, day);
    const iso = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    cells.push({ isoDate: iso, dayNumber: day, inCurrentMonth: false });
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push({ isoDate: iso, dayNumber: d, inCurrentMonth: true });
  }

  const remainder = (7 - (cells.length % 7)) % 7;
  for (let d = 1; d <= remainder; d++) {
    const nextDate = new Date(year, monthIndex + 1, d);
    const iso = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push({ isoDate: iso, dayNumber: d, inCurrentMonth: false });
  }

  return cells;
}

export function BloomCalendar({
  records,
  selectedZone,
  onSelectZone,
  onOpenRecord,
  onToggleVerify,
  onScheduleForDate,
  hoveredRecordId = null,
  onHoverRecord,
}: BloomCalendarProps) {
  const [viewYear, setViewYear] = useState(2026);
  const [viewMonth, setViewMonth] = useState(10); // 0-indexed: 10 = November 2026
  const [selectedDate, setSelectedDate] = useState<string>(TODAY_ISO);

  const zoneFiltered = useMemo(() => {
    return records.filter(
      (rec) => selectedZone === 'All Zones' || rec.zone === selectedZone
    );
  }, [records, selectedZone]);

  const recordsByDate = useMemo(() => {
    const map = new Map<string, DecorTableRecord[]>();
    for (const rec of zoneFiltered) {
      const dateKey = rec.scheduledDate || TODAY_ISO;
      const list = map.get(dateKey) ?? [];
      list.push(rec);
      map.set(dateKey, list);
    }
    return map;
  }, [zoneFiltered]);

  const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;

  const monthStats = useMemo(() => {
    const inMonth = zoneFiltered.filter((r) => (r.scheduledDate || TODAY_ISO).startsWith(monthPrefix));
    const stems = inMonth.reduce((acc, r) => acc + r.stemCount, 0);
    const verified = inMonth.filter((r) => r.status === 'verified').length;
    return {
      totalSetups: inMonth.length,
      totalStems: stems,
      verifiedCount: verified,
    };
  }, [zoneFiltered, monthPrefix]);

  const calendarCells = useMemo(
    () => buildMonthGrid(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const selectedDayRecords = recordsByDate.get(selectedDate) ?? [];
  const selectedDayStems = selectedDayRecords.reduce((acc, r) => acc + r.stemCount, 0);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const jumpToToday = () => {
    setViewYear(2026);
    setViewMonth(10);
    setSelectedDate(TODAY_ISO);
  };

  return (
    <section id="bloom-calendar" className="py-16 md:py-20 border-b border-[#1A1916]/10 bg-[#FAF8F4]">
      <div className="max-w-[1280px] mx-auto px-6 md:px-10">
        {/* Section Header + Month Navigator */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <ScrollRevealHeader
            kicker="02. Bloom Calendar"
            title="Monthly Floral Arrangement Schedule"
            description="Browse scheduled table dressings by date, review daily stem counts across venue zones, and jump straight into any shift recap."
          />

          <ScrollRevealSection delay={0.14}>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={jumpToToday}
                className="px-3.5 py-2 rounded-lg bg-white border border-[#1A1916]/12 hover:bg-[#EFECE4] text-xs font-medium text-[#1A1916] transition-colors cursor-pointer"
              >
                Today · Nov 27
              </button>

              <div className="inline-flex items-center bg-white border border-[#1A1916]/12 rounded-lg overflow-hidden">
                <button
                  type="button"
                  onClick={goPrevMonth}
                  aria-label="Previous month"
                  className="p-2 text-[#524E46] hover:text-[#1A1916] hover:bg-[#EFECE4] transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-4 font-serif text-lg font-semibold text-[#1A1916] min-w-[156px] text-center">
                  {formatMonthTitle(viewYear, viewMonth)}
                </span>
                <button
                  type="button"
                  onClick={goNextMonth}
                  aria-label="Next month"
                  className="p-2 text-[#524E46] hover:text-[#1A1916] hover:bg-[#EFECE4] transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </ScrollRevealSection>
        </div>

        {/* Monthly Totals Hairline Bar & Zone Quick-Filter Row */}
        <ScrollRevealSection delay={0.06}>
          <div className="grid grid-cols-3 border-y border-[#1A1916]/12 divide-x divide-[#1A1916]/10 mb-8">
            <div className="py-4 pr-4">
              <p className="text-xs text-[#635E54]">Scheduled Setups</p>
              <p className="font-serif text-2xl md:text-3xl font-semibold text-[#1A1916] mt-0.5 tabular-nums">
                <AnimatedNumber value={monthStats.totalSetups} />
              </p>
            </div>
            <div className="py-4 px-4 md:px-6">
              <p className="text-xs text-[#635E54]">Monthly Floral Stems</p>
              <p className="font-serif text-2xl md:text-3xl font-semibold text-[#1A1916] mt-0.5 tabular-nums">
                <AnimatedNumber value={monthStats.totalStems} />
              </p>
            </div>
            <div className="py-4 pl-4 md:pl-6">
              <p className="text-xs text-[#635E54]">Verified Days &amp; Runs</p>
              <p className="font-serif text-2xl md:text-3xl font-semibold text-[#1A1916] mt-0.5 tabular-nums">
                <AnimatedNumber value={monthStats.verifiedCount} />{' '}
                <span className="text-base font-sans font-normal text-[#635E54]">
                  / {monthStats.totalSetups}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar mb-6">
            {(
              [
                'All Zones',
                'Grand Conservatory',
                'Courtyard Terrace',
                'Glasshouse Pavilion',
                'Velvet Alcove',
              ] as (TableZone | 'All Zones')[]
            ).map((zone) => {
              const active = selectedZone === zone;
              return (
                <button
                  key={zone}
                  type="button"
                  onClick={() => onSelectZone(zone)}
                  className={`relative px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'text-[#FAF8F4]' : 'text-[#524E46] hover:text-[#1A1916] hover:bg-[#EFECE4]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="calendarZoneActive"
                      transition={ATELIER_SPRING}
                      className="absolute inset-0 bg-[#1A1916] rounded-lg"
                    />
                  )}
                  <span className="relative z-10">{zone}</span>
                </button>
              );
            })}
          </div>
        </ScrollRevealSection>

        {/* Main 12-Column Calendar + Day Agenda Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* 7-Column Calendar Grid */}
          <ScrollRevealSection delay={0.08} className="lg:col-span-8">
            <div className="bg-white border border-[#1A1916]/12 rounded-2xl overflow-hidden">
            <div className="grid grid-cols-7 border-b border-[#1A1916]/10 bg-[#F2EFE8]">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="py-2.5 px-2 text-center text-[11px] font-medium tracking-wide text-[#635E54]"
                >
                  {day}
                </div>
              ))}
            </div>

            <MotionViewTransition viewKey={`${viewYear}-${viewMonth}-${selectedZone}`}>
              <div className="grid grid-cols-7 divide-x divide-y divide-[#1A1916]/8">
                {calendarCells.map((cell) => {
                  const dayItems = recordsByDate.get(cell.isoDate) ?? [];
                  const isSelected = cell.isoDate === selectedDate;
                  const isToday = cell.isoDate === TODAY_ISO;

                  return (
                    <button
                      key={cell.isoDate}
                      type="button"
                      onClick={() => setSelectedDate(cell.isoDate)}
                      className={`min-h-[96px] md:min-h-[112px] p-2 text-left flex flex-col justify-between transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#EFECE4]/85 ring-1 ring-inset ring-[#1A1916]'
                          : cell.inCurrentMonth
                            ? 'bg-white hover:bg-[#FAF8F4]'
                            : 'bg-[#F7F5F0]/70 text-[#8E887E] hover:bg-[#F2EFE8]/70'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span
                          className={`inline-flex items-center justify-center w-6 h-6 rounded-md font-mono text-xs tabular-nums ${
                            isToday
                              ? 'bg-[#C43C32] text-[#FAF8F4] font-semibold'
                              : isSelected
                                ? 'bg-[#1A1916] text-[#FAF8F4] font-semibold'
                                : cell.inCurrentMonth
                                  ? 'text-[#1A1916]'
                                  : 'text-[#8E887E]'
                          }`}
                        >
                          {cell.dayNumber}
                        </span>

                        {dayItems.length > 0 && (
                          <span className="font-mono text-[10px] tabular-nums text-[#635E54]">
                            {dayItems.reduce((s, r) => s + r.stemCount, 0)}s
                          </span>
                        )}
                      </div>

                      <div className="mt-1.5 space-y-1 w-full">
                        {dayItems.slice(0, 2).map((item) => {
                          const isHovered = hoveredRecordId === item.id;
                          return (
                            <div
                              key={item.id}
                              onMouseEnter={() => onHoverRecord?.(item.id)}
                              onMouseLeave={() => onHoverRecord?.(null)}
                              className={`flex items-center gap-1.5 px-1.5 py-0.5 rounded border text-[10px] truncate transition-all duration-200 ${
                                isHovered
                                  ? 'bg-[#FFF5F3] border-[#C43C32]/55 text-[#B42F25] shadow-[0_2px_8px_rgba(196,60,50,0.14)]'
                                  : 'bg-[#F7F5F0] border-[#1A1916]/8 text-[#1A1916]'
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusDotClass(item.status)}`}
                                aria-hidden="true"
                              />
                              <span className="truncate font-medium">{item.tableCode}</span>
                            </div>
                          );
                        })}
                        {dayItems.length > 2 && (
                          <p className="text-[10px] font-medium text-[#C43C32] pl-1">
                            +{dayItems.length - 2} more
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </MotionViewTransition>
            </div>
          </ScrollRevealSection>

          {/* Selected Day Floral Agenda Panel */}
          <ScrollRevealSection delay={0.14} className="lg:col-span-4 lg:sticky lg:top-24">
            <div className="bg-white border border-[#1A1916]/12 rounded-2xl p-5 md:p-6">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#1A1916]/10">
              <div>
                <p className="text-[11px] font-medium text-[#C43C32]">
                  {selectedDate === TODAY_ISO ? 'Today’s Schedule' : 'Selected Date'}
                </p>
                <h3 className="font-serif text-2xl font-semibold text-[#1A1916] leading-snug mt-0.5">
                  {formatReadableDate(selectedDate)}
                </h3>
                <p className="text-xs text-[#635E54] mt-1 font-mono tabular-nums">
                  {selectedDayRecords.length}{' '}
                  {selectedDayRecords.length === 1 ? 'arrangement' : 'arrangements'} ·{' '}
                  {selectedDayStems} stems
                </p>
              </div>
            </div>

            <MotionViewTransition viewKey={selectedDate}>
              {selectedDayRecords.length === 0 ? (
                <div className="py-10 text-center space-y-3">
                  <Flower2 className="w-6 h-6 mx-auto text-[#8E887E]" />
                  <p className="font-serif text-xl font-medium text-[#1A1916]">
                    No floral setups scheduled
                  </p>
                  <p className="text-xs text-[#635E54] max-w-xs mx-auto">
                    Add a table decor recap or pre-schedule an arrangement for this date.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#1A1916]/10 my-2">
                  {selectedDayRecords.map((rec) => {
                    const isVerified = rec.status === 'verified';
                    const isHovered = hoveredRecordId === rec.id;
                    return (
                      <div
                        key={rec.id}
                        onMouseEnter={() => onHoverRecord?.(rec.id)}
                        onMouseLeave={() => onHoverRecord?.(null)}
                        className={`py-4 px-2.5 -mx-2.5 rounded-xl space-y-2.5 transition-colors duration-200 ${
                          isHovered ? 'bg-[#FFF7F5]' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div
                            onClick={() => onOpenRecord(rec)}
                            className="cursor-pointer group flex-1 min-w-0"
                          >
                            <div className="flex items-center gap-2 text-[11px] text-[#635E54]">
                              <span className="font-mono text-[#1A1916]">{rec.tableCode}</span>
                              <span>·</span>
                              <span className="truncate">{rec.zone}</span>
                            </div>
                            <h4 className="font-serif text-lg font-semibold text-[#1A1916] group-hover:text-[#C43C32] transition-colors mt-0.5 leading-snug">
                              {rec.title}
                            </h4>
                          </div>

                          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#524E46] shrink-0">
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${statusDotClass(rec.status)}`}
                              aria-hidden="true"
                            />
                            {statusLabelText(rec.status)}
                          </span>
                        </div>

                        <p className="text-xs text-[#524E46]">{rec.floralRecipe}</p>

                        <div className="flex items-center justify-between text-[11px] text-[#635E54] font-mono tabular-nums">
                          <span>
                            {rec.leadWorker} · {rec.shiftTime}
                          </span>
                          <span>{rec.stemCount} stems</span>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => onOpenRecord(rec)}
                            className="px-3 py-1.5 rounded-lg border border-[#1A1916]/12 bg-[#FAF8F4] hover:bg-[#EFECE4] text-xs font-medium text-[#1A1916] transition-colors cursor-pointer"
                          >
                            Inspect Recap
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleVerify(rec.id)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                              isVerified
                                ? 'bg-[#EFECE4] text-[#2D5A3F]'
                                : 'bg-[#1A1916] hover:bg-[#C43C32] text-[#FAF8F4]'
                            }`}
                          >
                            {isVerified ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Verified
                              </>
                            ) : (
                              <>
                                <Sparkles className="w-3.5 h-3.5" />
                                Verify
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </MotionViewTransition>

            <button
              type="button"
              onClick={() => onScheduleForDate(selectedDate)}
              className="mt-4 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1A1916] hover:bg-[#C43C32] text-[#FAF8F4] text-xs font-medium transition-colors cursor-pointer"
            >
              <CalendarPlus className="w-4 h-4" />
              Schedule Arrangement for {selectedDate}
            </button>
            </div>
          </ScrollRevealSection>
        </div>
      </div>
    </section>
  );
}

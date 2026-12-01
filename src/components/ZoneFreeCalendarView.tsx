import { useMemo, useState } from 'react';
import {
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileSpreadsheet,
  FileText,
  ListChecks,
  MapPin,
  Pencil,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import type { EventRundown, MonthlyDealRecap, TeamCloserMember } from '../types';
import { DealFormModal } from './DealFormModal';

interface ZoneFreeCalendarViewProps {
  deals: MonthlyDealRecap[];
  members: TeamCloserMember[];
  rundowns?: EventRundown[];
  onOpenBriefForDeal: (deal: MonthlyDealRecap) => void;
  onOpenRundownForDeal: (deal: MonthlyDealRecap) => void;
  onOpenRekapMonth: (monthKey: string) => void;
  onSaveDeal: (deal: MonthlyDealRecap, isNew: boolean) => Promise<void>;
  onDeleteDeal?: (dealId: string) => Promise<void>;
}

const WEEKDAYS_ID = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const WEEKDAYS_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const TODAY_ISO = '2026-11-27';

interface CalendarCell {
  isoDate: string;
  dayNumber: number;
  inCurrentMonth: boolean;
}

function buildMonthGrid(year: number, monthIndex: number): CalendarCell[] {
  const firstDay = new Date(year, monthIndex, 1);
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

function extractRundownStartTime(rundown?: EventRundown): string | undefined {
  if (!rundown) return undefined;
  const subMatch = rundown.subtitle.match(/(\d{1,2}[.:]\d{2})/);
  if (subMatch) return subMatch[1].replace('.', ':');
  const firstRowTime = rundown.rows[0]?.waktu?.match(/(\d{1,2}[.:]\d{2})/);
  if (firstRowTime) return firstRowTime[1].replace('.', ':');
  return undefined;
}

export function ZoneFreeCalendarView({
  deals,
  members,
  rundowns = [],
  onOpenBriefForDeal,
  onOpenRundownForDeal,
  onOpenRekapMonth,
  onSaveDeal,
  onDeleteDeal,
}: ZoneFreeCalendarViewProps) {
  const { lang, t } = useLanguage();
  const [viewYear, setViewYear] = useState(2026);
  const [viewMonth, setViewMonth] = useState(7); // August 2026
  const [selectedDate, setSelectedDate] = useState<string>('2026-08-24');

  const [dealModalOpen, setDealModalOpen] = useState(false);
  const [editingDeal, setEditingDeal] = useState<MonthlyDealRecap | null>(null);

  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const rundownByDealId = useMemo(() => {
    const map = new Map<string, EventRundown>();
    rundowns.forEach((r) => {
      if (r.linkedDealId) map.set(r.linkedDealId, r);
    });
    return map;
  }, [rundowns]);

  const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;

  const resolveStartTime = (deal: MonthlyDealRecap): string => {
    if (deal.startTime && deal.startTime.trim()) return deal.startTime.trim();
    const linked = rundownByDealId.get(deal.id);
    return extractRundownStartTime(linked) || '18:00';
  };

  const dealsByDate = useMemo(() => {
    const map = new Map<string, MonthlyDealRecap[]>();
    for (const d of deals) {
      const list = map.get(d.eventDate) || [];
      list.push(d);
      map.set(d.eventDate, list);
    }
    return map;
  }, [deals]);

  const monthStats = useMemo(() => {
    const inMonth = deals.filter((d) => d.eventDate.startsWith(monthPrefix));
    const lunasCount = inMonth.filter((d) => d.status === 'Lunas').length;
    const pendingBalance = inMonth.reduce(
      (acc, d) => acc + Math.max(0, d.totalRp - d.transferRp),
      0
    );
    return {
      totalEvents: inMonth.length,
      lunasCount,
      pendingBalance,
    };
  }, [deals, monthPrefix]);

  const cells = useMemo(() => buildMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);
  const selectedDayDeals = dealsByDate.get(selectedDate) || [];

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

  const openCreateDealForSelectedDate = () => {
    setEditingDeal(null);
    setDealModalOpen(true);
  };

  const monthTitle = new Date(viewYear, viewMonth, 1).toLocaleDateString(
    lang === 'id' ? 'id-ID' : 'en-US',
    { month: 'long', year: 'numeric' }
  );

  const weekdays = lang === 'id' ? WEEKDAYS_ID : WEEKDAYS_EN;

  return (
    <section className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 space-y-6">
      {/* Header + Month Navigator (Zero Zones!) */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#C43C32]">{t.calendar.kicker}</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#1A1916] mt-0.5">
            {t.calendar.title}
          </h1>
          <p className="text-xs sm:text-sm text-[#524E46] mt-1 max-w-2xl">{t.calendar.desc}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setViewYear(2026);
              setViewMonth(10);
              setSelectedDate(TODAY_ISO);
            }}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-[#1A1916]/12 hover:bg-[#EFECE4] text-xs font-medium text-[#1A1916] cursor-pointer"
          >
            {t.calendar.todayBtn} · Nov 27
          </button>

          <div className="inline-flex items-center bg-white border border-[#1A1916]/12 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={goPrevMonth}
              aria-label="Previous month"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#524E46] hover:bg-[#EFECE4] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-4 font-serif text-lg font-semibold text-[#1A1916] min-w-[160px] text-center">
              {monthTitle}
            </span>
            <button
              type="button"
              onClick={goNextMonth}
              aria-label="Next month"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#524E46] hover:bg-[#EFECE4] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-3 border-y border-[#1A1916]/12 divide-x divide-[#1A1916]/10 bg-white/70 rounded-xl px-4">
        <div className="py-3.5 pr-3">
          <p className="text-[11px] text-[#635E54]">{t.calendar.scheduledEvents}</p>
          <p className="font-serif text-2xl font-semibold tabular-nums text-[#1A1916]">
            {monthStats.totalEvents}
          </p>
        </div>
        <div className="py-3.5 px-4">
          <p className="text-[11px] text-[#635E54]">{t.calendar.lunasEvents}</p>
          <p className="font-serif text-2xl font-semibold tabular-nums text-[#2D5A3F]">
            {monthStats.lunasCount} / {monthStats.totalEvents}
          </p>
        </div>
        <div className="py-3.5 pl-4">
          <p className="text-[11px] text-[#635E54]">{t.calendar.pendingBalance}</p>
          <p className="font-mono text-sm sm:text-lg font-semibold tabular-nums text-[#C43C32] mt-1">
            Rp {monthStats.pendingBalance.toLocaleString('en-US')}
          </p>
        </div>
      </div>

      {/* Calendar Grid + Day Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-white border border-[#1A1916]/12 rounded-2xl overflow-hidden">
          <div className="grid grid-cols-7 bg-[#F2EFE8] border-b border-[#1A1916]/10">
            {weekdays.map((day) => (
              <div
                key={day}
                className="py-2.5 text-center text-[11px] font-semibold text-[#635E54]"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-[#1A1916]/8">
            {cells.map((cell) => {
              const items = dealsByDate.get(cell.isoDate) || [];
              const isSelected = cell.isoDate === selectedDate;
              const isToday = cell.isoDate === TODAY_ISO;

              return (
                <button
                  key={cell.isoDate}
                  type="button"
                  onClick={() => setSelectedDate(cell.isoDate)}
                  className={`min-h-[92px] sm:min-h-[112px] p-1.5 sm:p-2 text-left flex flex-col justify-between transition-colors cursor-pointer overflow-hidden ${
                    isSelected
                      ? 'bg-[#EFECE4] ring-1 ring-inset ring-[#1A1916]'
                      : cell.inCurrentMonth
                        ? 'bg-white hover:bg-[#FAF8F4]'
                        : 'bg-[#F7F5F0]/70 text-[#8E887E]'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`inline-flex items-center justify-center w-6 h-6 rounded-md font-mono text-xs tabular-nums ${
                        isToday
                          ? 'bg-[#C43C32] text-white font-semibold'
                          : isSelected
                            ? 'bg-[#1A1916] text-white font-semibold'
                            : 'text-[#1A1916]'
                      }`}
                    >
                      {cell.dayNumber}
                    </span>
                    {items.length > 0 && (
                      <span className="text-[10px] font-mono tabular-nums text-[#635E54]">
                        {items.length}
                      </span>
                    )}
                  </div>

                  {/* Each day box strictly shows ONLY (jam start decor) and Venue/Lokasi Dekor */}
                  <div className="mt-1.5 space-y-1 w-full">
                    {items.slice(0, 2).map((deal) => {
                      const timeLabel = resolveStartTime(deal);
                      return (
                        <div
                          key={deal.id}
                          className="px-1.5 py-1 rounded bg-[#FAF8F4] border border-[#1A1916]/10 text-[10px] leading-tight overflow-hidden"
                        >
                          <p className="font-mono font-semibold tabular-nums text-[#C43C32] truncate">
                            {timeLabel}
                          </p>
                          <p className="font-medium text-[#1A1916] truncate">
                            {deal.tempat || '-'}
                          </p>
                        </div>
                      );
                    })}
                    {items.length > 2 && (
                      <p className="text-[10px] font-medium text-[#C43C32] pl-1">
                        +{items.length - 2}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Date Events Panel */}
        <div className="lg:col-span-4 bg-white border border-[#1A1916]/12 rounded-2xl p-5 space-y-4 lg:sticky lg:top-20">
          <div className="pb-3 border-b border-[#1A1916]/10 flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium text-[#C43C32] font-mono">{selectedDate}</p>
              <h2 className="font-serif text-2xl font-semibold text-[#1A1916] mt-0.5">
                {selectedDayDeals.length} {lang === 'id' ? 'Acara Terjadwal' : 'Scheduled Events'}
              </h2>
            </div>

            <button
              type="button"
              onClick={openCreateDealForSelectedDate}
              title={t.calendar.addDealForDate}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1A1916] hover:bg-[#C43C32] text-[#FAF8F4] text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              {lang === 'id' ? 'Tambah' : 'Add Deal'}
            </button>
          </div>

          {selectedDayDeals.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-xs text-[#635E54]">{t.calendar.noEventsDay}</p>
              <button
                type="button"
                onClick={openCreateDealForSelectedDate}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1A1916] hover:bg-[#C43C32] text-[#FAF8F4] text-xs font-medium cursor-pointer transition-colors"
              >
                <CalendarPlus className="w-4 h-4" />
                {t.calendar.addDealForDate}
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#1A1916]/10">
              {selectedDayDeals.map((deal) => {
                const closer = memberMap.get(deal.closerMemberId);
                const startTime = resolveStartTime(deal);
                return (
                  <div key={deal.id} className="py-3.5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-xs border border-black/15 shrink-0"
                            style={{ backgroundColor: closer?.closerColorHex || '#C43C32' }}
                          />
                          <h3 className="font-serif text-lg font-semibold text-[#1A1916] truncate">
                            {deal.clientName}
                          </h3>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#524E46] mt-1">
                          <span className="inline-flex items-center gap-1 font-mono font-medium text-[#C43C32]">
                            <Clock className="w-3 h-3" />
                            {startTime}
                          </span>
                          <span className="inline-flex items-center gap-1 truncate">
                            <MapPin className="w-3 h-3 text-[#635E54] shrink-0" />
                            {deal.tempat}
                          </span>
                        </div>
                        <p className="text-xs text-[#635E54] mt-0.5">{deal.jenisDecor}</p>
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold shrink-0 ${
                          deal.status === 'Lunas'
                            ? 'bg-[#D9EAD3] text-[#274E13]'
                            : deal.status === 'DP'
                              ? 'bg-[#FFF2CC] text-[#7F6000]'
                              : 'bg-[#F4CCCC] text-[#660000]'
                        }`}
                      >
                        {deal.status}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => onOpenBriefForDeal(deal)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1A1916] hover:bg-[#C43C32] text-[#FAF8F4] text-[11px] font-medium cursor-pointer"
                      >
                        <FileText className="w-3 h-3" />
                        {t.calendar.openBriefPdf}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenRundownForDeal(deal)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#1A1916]/15 bg-[#FAF8F4] hover:bg-[#EFECE4] text-[#1A1916] text-[11px] font-medium cursor-pointer"
                      >
                        <ListChecks className="w-3 h-3" />
                        {t.calendar.openRundown}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingDeal(deal);
                          setDealModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#1A1916]/15 bg-[#FAF8F4] hover:bg-[#EFECE4] text-[#1A1916] text-[11px] font-medium cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenRekapMonth(deal.monthKey)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#1A1916]/15 bg-[#FAF8F4] hover:bg-[#EFECE4] text-[#1A1916] text-[11px] font-medium cursor-pointer"
                      >
                        <FileSpreadsheet className="w-3 h-3" />
                        {t.calendar.openRekap}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Deal Modal triggered directly from Calendar */}
      <DealFormModal
        open={dealModalOpen}
        editingDeal={editingDeal}
        defaultDealingDate={TODAY_ISO}
        defaultEventDate={selectedDate}
        defaultStartTime="18:00"
        members={members}
        onClose={() => {
          setDealModalOpen(false);
          setEditingDeal(null);
        }}
        onSaveDeal={async (payload, isNew) => {
          await onSaveDeal(payload, isNew);
          setSelectedDate(payload.eventDate);
        }}
        onDeleteDeal={onDeleteDeal}
      />
    </section>
  );
}

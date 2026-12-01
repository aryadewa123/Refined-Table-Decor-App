import { useMemo, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { motion } from 'motion/react';
import { DecorTableRecord, TableZone } from '../types';
import { AnimatedNumber } from './AnimatedNumber';
import { ATELIER_SPRING, OrganicPulseBar, ScrollRevealHeader, ScrollRevealSection } from './MotionPrimitives';

interface WeeklyProductivitySummaryProps {
  records: DecorTableRecord[];
  selectedZone: TableZone | 'All Zones';
  isLoading?: boolean;
}

interface WeeklyBucket {
  weekKey: string;
  weekLabel: string;
  weekRangeLabel: string;
  stemCount: number;
  hoursLogged: number;
  tableCount: number;
  verifiedCount: number;
}

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function parseIsoDateLocal(iso: string): Date | null {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const [y, m, d] = parts;
  return new Date(y, m - 1, d);
}

function formatIsoDateLocal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getMondayOfWeek(date: Date): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = copy.getDay(); // 0 = Sun, 1 = Mon ...
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return copy;
}

function formatShortMonthDay(date: Date): string {
  return `${MONTH_SHORT[date.getMonth()]} ${date.getDate()}`;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload?: WeeklyBucket;
  }>;
}

function ProductivityTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const bucket = payload[0]?.payload;
  if (!bucket) return null;

  return (
    <div className="bg-white border border-[#1A1916]/12 rounded-xl shadow-sm px-4 py-3 text-xs min-w-[210px]">
      <p className="font-serif text-base font-semibold text-[#1A1916] mb-0.5">
        {bucket.weekRangeLabel}
      </p>
      <p className="text-[11px] text-[#635E54] mb-2.5 tabular-nums">
        {bucket.tableCount} {bucket.tableCount === 1 ? 'table setup' : 'table setups'} ·{' '}
        {bucket.verifiedCount} verified
      </p>
      <div className="space-y-1.5 pt-2 border-t border-[#1A1916]/8">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-2 text-[#524E46]">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#C43C32] shrink-0" />
            Stem Counts
          </span>
          <span className="font-mono font-medium text-[#1A1916] tabular-nums">
            {bucket.stemCount.toLocaleString()}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-2 text-[#524E46]">
            <span className="w-2.5 h-0.5 bg-[#1A1916] shrink-0" />
            Total Hours Logged
          </span>
          <span className="font-mono font-medium text-[#1A1916] tabular-nums">
            {bucket.hoursLogged.toFixed(1)}h
          </span>
        </div>
      </div>
    </div>
  );
}

export function WeeklyProductivitySummary({
  records,
  selectedZone,
  isLoading = false,
}: WeeklyProductivitySummaryProps) {
  const [scope, setScope] = useState<'studio' | 'zone'>('studio');

  const effectiveScope = selectedZone === 'All Zones' ? 'studio' : scope;

  const scopedRecords = useMemo(() => {
    if (effectiveScope === 'studio' || selectedZone === 'All Zones') {
      return records;
    }
    return records.filter((rec) => rec.zone === selectedZone);
  }, [records, effectiveScope, selectedZone]);

  const weeklyData = useMemo<WeeklyBucket[]>(() => {
    const grouped = new Map<
      string,
      {
        monday: Date;
        stemCount: number;
        hoursLogged: number;
        tableCount: number;
        verifiedCount: number;
      }
    >();

    let minMonday: Date | null = null;
    let maxMonday: Date | null = null;

    for (const rec of scopedRecords) {
      const parsed = parseIsoDateLocal(rec.scheduledDate);
      if (!parsed) continue;
      const monday = getMondayOfWeek(parsed);
      const key = formatIsoDateLocal(monday);

      if (!minMonday || monday.getTime() < minMonday.getTime()) {
        minMonday = monday;
      }
      if (!maxMonday || monday.getTime() > maxMonday.getTime()) {
        maxMonday = monday;
      }

      const existing = grouped.get(key) ?? {
        monday,
        stemCount: 0,
        hoursLogged: 0,
        tableCount: 0,
        verifiedCount: 0,
      };
      existing.stemCount += rec.stemCount;
      existing.hoursLogged += rec.hoursLogged;
      existing.tableCount += 1;
      if (rec.status === 'verified') existing.verifiedCount += 1;
      grouped.set(key, existing);
    }

    if (!minMonday || !maxMonday) return [];

    // Bridge contiguous weeks between earliest and latest scheduled recap (capped at 12 weeks)
    const buckets: WeeklyBucket[] = [];
    const cursor = new Date(
      minMonday.getFullYear(),
      minMonday.getMonth(),
      minMonday.getDate()
    );
    const maxTime = maxMonday.getTime();
    let guard = 0;

    while (cursor.getTime() <= maxTime && guard < 12) {
      const key = formatIsoDateLocal(cursor);
      const sunday = new Date(
        cursor.getFullYear(),
        cursor.getMonth(),
        cursor.getDate() + 6
      );
      const entry = grouped.get(key);
      buckets.push({
        weekKey: key,
        weekLabel: formatShortMonthDay(cursor),
        weekRangeLabel: `Week of ${formatShortMonthDay(cursor)} – ${formatShortMonthDay(sunday)}`,
        stemCount: entry ? entry.stemCount : 0,
        hoursLogged: entry ? Number(entry.hoursLogged.toFixed(2)) : 0,
        tableCount: entry ? entry.tableCount : 0,
        verifiedCount: entry ? entry.verifiedCount : 0,
      });

      cursor.setDate(cursor.getDate() + 7);
      guard += 1;
    }

    return buckets;
  }, [scopedRecords]);

  const totals = useMemo(() => {
    const totalHours = weeklyData.reduce((sum, w) => sum + w.hoursLogged, 0);
    const totalStems = weeklyData.reduce((sum, w) => sum + w.stemCount, 0);
    const stemsPerHour = totalHours > 0 ? Math.round(totalStems / totalHours) : 0;
    const peakWeek = weeklyData.reduce<WeeklyBucket | null>(
      (best, w) => (!best || w.stemCount > best.stemCount ? w : best),
      null
    );
    return {
      totalHours,
      totalStems,
      stemsPerHour,
      activeWeeks: weeklyData.filter((w) => w.tableCount > 0).length,
      peakWeekLabel: peakWeek ? peakWeek.weekLabel : '—',
    };
  }, [weeklyData]);

  return (
    <section
      id="productivity-summary"
      aria-label="Weekly productivity summary"
      className="py-14 md:py-16 border-b border-[#1A1916]/10 bg-[#FAF8F4]"
    >
      <div className="max-w-[1280px] mx-auto px-6 md:px-10">
        {/* Header + Scope Control */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <ScrollRevealHeader
            kicker="Weekly Lead Overview"
            title="Weekly Hours & Stem Cadence"
            titleClassName="[text-wrap:balance]"
            description="Compare crew hours logged against floral stems arranged by week to spot peak setup demand and pacing across shifts."
          />

          <ScrollRevealSection delay={0.14} className="self-start lg:self-auto">
            <div className="flex flex-wrap items-center gap-4">
            {/* Inline Legend */}
            <div className="flex items-center gap-5 text-xs text-[#524E46]">
              <span className="inline-flex items-center gap-2 whitespace-nowrap">
                <span className="w-3 h-3 rounded-xs bg-[#C43C32] shrink-0" />
                Stem Counts
              </span>
              <span className="inline-flex items-center gap-2 whitespace-nowrap">
                <span className="w-3.5 h-0.5 bg-[#1A1916] shrink-0" />
                Total Hours Logged
              </span>
            </div>

            {selectedZone !== 'All Zones' && (
              <div
                role="tablist"
                aria-label="Productivity scope"
                className="inline-flex items-center p-1 rounded-xl bg-[#EFECE4] border border-[#1A1916]/8"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={effectiveScope === 'studio'}
                  onClick={() => setScope('studio')}
                  className={`relative px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    effectiveScope === 'studio'
                      ? 'text-[#1A1916]'
                      : 'text-[#635E54] hover:text-[#1A1916]'
                  }`}
                >
                  {effectiveScope === 'studio' && (
                    <motion.span
                      layoutId="productivityScopeActive"
                      transition={ATELIER_SPRING}
                      className="absolute inset-0 bg-white rounded-lg shadow-xs"
                    />
                  )}
                  <span className="relative z-10">All Zones</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={effectiveScope === 'zone'}
                  onClick={() => setScope('zone')}
                  className={`relative px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    effectiveScope === 'zone'
                      ? 'text-[#1A1916]'
                      : 'text-[#635E54] hover:text-[#1A1916]'
                  }`}
                >
                  {effectiveScope === 'zone' && (
                    <motion.span
                      layoutId="productivityScopeActive"
                      transition={ATELIER_SPRING}
                      className="absolute inset-0 bg-white rounded-lg shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{selectedZone}</span>
                </button>
              </div>
            )}
            </div>
          </ScrollRevealSection>
        </div>

        {/* Chart Surface + Clean Summary Strip */}
        <ScrollRevealSection delay={0.1}>
          <div className="bg-white border border-[#1A1916]/10 rounded-xl p-5 md:p-6">
          {/* Compact Top Summary Metrics */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 pb-5 mb-6 border-b border-[#1A1916]/10">
            <div>
              <p className="text-xs text-[#635E54]">Total Hours Logged</p>
              {isLoading ? (
                <OrganicPulseBar className="h-8 w-20 rounded-md mt-1.5" />
              ) : (
                <p className="font-serif text-2xl md:text-3xl font-semibold text-[#1A1916] mt-0.5 tabular-nums">
                  <AnimatedNumber value={totals.totalHours} decimals={1} suffix="h" />
                </p>
              )}
            </div>
            <div>
              <p className="text-xs text-[#635E54]">Total Stem Counts</p>
              {isLoading ? (
                <OrganicPulseBar className="h-8 w-24 rounded-md mt-1.5" delay={0.1} />
              ) : (
                <p className="font-serif text-2xl md:text-3xl font-semibold text-[#C43C32] mt-0.5 tabular-nums">
                  <AnimatedNumber value={totals.totalStems} />
                </p>
              )}
            </div>
            <div>
              <p className="text-xs text-[#635E54]">Stems per Crew Hour</p>
              {isLoading ? (
                <OrganicPulseBar className="h-8 w-20 rounded-md mt-1.5" delay={0.2} />
              ) : (
                <p className="font-serif text-2xl md:text-3xl font-semibold text-[#1A1916] mt-0.5 tabular-nums">
                  <AnimatedNumber value={totals.stemsPerHour} />
                </p>
              )}
            </div>
            <div>
              <p className="text-xs text-[#635E54]">Peak Weekly Volume</p>
              {isLoading ? (
                <OrganicPulseBar className="h-8 w-24 rounded-md mt-1.5" delay={0.3} />
              ) : (
                <p className="font-serif text-2xl md:text-3xl font-semibold text-[#1A1916] mt-0.5">
                  {totals.peakWeekLabel}
                </p>
              )}
            </div>
          </div>

          {isLoading ? (
            <div
              aria-busy="true"
              aria-label="Loading weekly productivity chart"
              className="h-[290px] w-full flex flex-col justify-end gap-4 px-2 py-4"
            >
              <div className="flex-1 flex items-end gap-6 sm:gap-10 px-6">
                <OrganicPulseBar className="flex-1 h-[42%] rounded-t-md" delay={0} />
                <OrganicPulseBar className="flex-1 h-[64%] rounded-t-md" delay={0.14} />
                <OrganicPulseBar className="flex-1 h-[86%] rounded-t-md" delay={0.28} />
                <OrganicPulseBar className="flex-1 h-[54%] rounded-t-md" delay={0.42} />
              </div>
              <div className="h-px bg-[#1A1916]/10 w-full" />
            </div>
          ) : weeklyData.length === 0 ? (
            <div className="h-[260px] flex flex-col items-center justify-center text-center px-4">
              <p className="font-serif text-xl font-medium text-[#1A1916]">
                No weekly shift records available yet
              </p>
              <p className="text-xs text-[#635E54] mt-1">
                Log a shift recap with a scheduled date to chart weekly hours and stems.
              </p>
            </div>
          ) : (
            <div className="h-[290px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={weeklyData}
                  margin={{ top: 12, right: 16, left: 0, bottom: 4 }}
                >
                  <CartesianGrid
                    stroke="#1A1916"
                    strokeOpacity={0.08}
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="weekLabel"
                    tick={{ fill: '#635E54', fontSize: 12 }}
                    axisLine={{ stroke: '#1A1916', strokeOpacity: 0.14 }}
                    tickLine={false}
                    dy={8}
                  />
                  <YAxis
                    yAxisId="stems"
                    orientation="left"
                    tick={{ fill: '#635E54', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={48}
                    tickFormatter={(v: number) =>
                      v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v)
                    }
                  />
                  <YAxis
                    yAxisId="hours"
                    orientation="right"
                    tick={{ fill: '#635E54', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={44}
                    tickFormatter={(v: number) => `${v}h`}
                  />
                  <Tooltip
                    content={<ProductivityTooltip />}
                    cursor={{ fill: '#EFECE4', fillOpacity: 0.55 }}
                  />
                  <Bar
                    yAxisId="stems"
                    dataKey="stemCount"
                    name="Stem Counts"
                    fill="#C43C32"
                    fillOpacity={0.88}
                    radius={[6, 6, 0, 0]}
                    maxBarSize={52}
                  />
                  <Line
                    yAxisId="hours"
                    type="monotone"
                    dataKey="hoursLogged"
                    name="Total Hours Logged"
                    stroke="#1A1916"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#FAF8F4', stroke: '#1A1916', strokeWidth: 2 }}
                    activeDot={{ r: 6, fill: '#C43C32', stroke: '#FAF8F4', strokeWidth: 2 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
          </div>
        </ScrollRevealSection>
      </div>
    </section>
  );
}

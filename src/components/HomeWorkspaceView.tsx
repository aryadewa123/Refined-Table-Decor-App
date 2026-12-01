import { useMemo, useRef, useState } from 'react';
import { useScroll } from 'motion/react';
import {
  Box,
  Calendar,
  FileSpreadsheet,
  FileText,
  ListChecks,
  Package,
} from 'lucide-react';
import { useAtelierSession } from '../context/AtelierSessionContext';
import { useLanguage } from '../context/LanguageContext';
import type {
  AtelierPage,
  GudangSlot,
  LookbookArrangement,
  MonthlyDealRecap,
  StudioWeatherData,
  TimeOfDayPeriod,
} from '../types';
import { BloomHeroStateInfo, PoppyMeadow3DHero } from './PoppyMeadow3DHero';
import { RibbonLookbook } from './RibbonLookbook';
import { resolveLocalTimePeriod, StudioWeatherIndicator } from './StudioWeatherIndicator';
import { ScrollRevealSection } from './MotionPrimitives';

interface HomeWorkspaceViewProps {
  deals: MonthlyDealRecap[];
  gudangSlots: GudangSlot[];
  slides: LookbookArrangement[];
  onNavigate: (page: AtelierPage) => void;
}

function formatRpCompact(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString('en-US')}`;
}

export function HomeWorkspaceView({
  deals,
  gudangSlots,
  slides,
  onNavigate,
}: HomeWorkspaceViewProps) {
  const { session, isAdmin } = useAtelierSession();
  const { lang, t } = useLanguage();

  const heroTrackRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: heroTrackRef,
    offset: ['start start', 'end end'],
  });

  const [studioWeather, setStudioWeather] = useState<StudioWeatherData | null>(null);
  const [timePeriod, setTimePeriod] = useState<TimeOfDayPeriod>(() => resolveLocalTimePeriod());
  const [bloomInfo, setBloomInfo] = useState<BloomHeroStateInfo>({
    isManual: false,
    bloomAmount: 0,
    isFullBloom: false,
    scrollPhase: 0,
  });

  const activeMonthKey = useMemo(() => {
    const counts = new Map<string, number>();
    deals.forEach((d) => counts.set(d.monthKey, (counts.get(d.monthKey) || 0) + 1));
    let best = '2026-08';
    let bestCount = -1;
    counts.forEach((count, key) => {
      if (count > bestCount) {
        best = key;
        bestCount = count;
      }
    });
    return best;
  }, [deals]);

  const monthDeals = useMemo(
    () => deals.filter((d) => d.monthKey === activeMonthKey),
    [deals, activeMonthKey]
  );

  const monthStats = useMemo(() => {
    const revenue = monthDeals.reduce((sum, d) => sum + d.totalRp, 0);
    const lunasCount = monthDeals.filter((d) => d.status === 'Lunas').length;
    return {
      revenue,
      dealsCount: monthDeals.length,
      lunasCount,
      slotsCount: gudangSlots.length,
    };
  }, [monthDeals, gudangSlots.length]);

  const isDarkSky = timePeriod === 'night' || timePeriod === 'dusk';
  const heroOverlayOpacity = Math.max(0, 1 - Math.max(0, bloomInfo.scrollPhase - 0.62) / 0.25);

  const quickActions: Array<{
    page: AtelierPage;
    label: string;
    desc: string;
    icon: typeof FileSpreadsheet;
  }> = [
    {
      page: 'rekap',
      label: t.home.quickRekap,
      desc: lang === 'id' ? 'Template bulanan & Export .xlsx' : 'Monthly closer ledger & .xlsx',
      icon: FileSpreadsheet,
    },
    {
      page: 'rundown',
      label: t.home.quickRundown,
      desc: lang === 'id' ? 'Susunan acara & Export .xlsx' : 'Event schedule & .xlsx',
      icon: ListChecks,
    },
    {
      page: 'brief',
      label: t.home.quickBrief,
      desc: lang === 'id' ? 'Brief acara & Export PDF' : 'Per-event brief & A4 PDF',
      icon: FileText,
    },
    {
      page: 'gudang',
      label: t.home.quickGudang,
      desc: lang === 'id' ? '9 slot gudang & Export .xlsx' : '9 warehouse slots & .xlsx',
      icon: Package,
    },
    {
      page: 'calendar',
      label: t.nav.calendar,
      desc: lang === 'id' ? 'Jadwal bulanan tanpa zona' : 'Zone-free monthly calendar',
      icon: Calendar,
    },
    {
      page: 'studio3d',
      label: t.nav.studio3d,
      desc: lang === 'id' ? 'Simulasi meja & foto 3D' : 'Interactive 3D table sandbox',
      icon: Box,
    },
  ];

  return (
    <div>
      {/* 3D BOTANICAL POPPY MEADOW SCROLL STAGE (Petals bloom & fly off across the field on scroll) */}
      <div
        ref={heroTrackRef}
        className="relative h-[220vh] sm:h-[240vh] lg:-mt-[68px]"
      >
        <div className="sticky top-[52px] lg:top-0 h-[calc(100dvh-124px)] lg:h-[100dvh] w-full overflow-hidden">
          <PoppyMeadow3DHero
            scrollProgress={scrollYProgress}
            weather={studioWeather}
            timePeriod={timePeriod}
            onBloomStateChange={setBloomInfo}
          />

          {/* Floating Hero Editorial Typography & Weather Control Overlay */}
          <div
            className="relative z-10 max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-8 lg:pt-24 flex items-start justify-between gap-4 pointer-events-none transition-opacity duration-200"
            style={{ opacity: heroOverlayOpacity }}
          >
            <div className="max-w-xl pointer-events-auto">
              <p
                className={`text-xs font-medium tracking-wide ${
                  isDarkSky
                    ? 'text-[#F6B49B] drop-shadow-[0_1px_6px_rgba(0,0,0,0.5)]'
                    : 'text-[#B83228]'
                }`}
              >
                {t.home.kicker} · {session?.operatorName}
              </p>
              <h1
                className={`font-serif text-3xl sm:text-5xl lg:text-[54px] font-semibold tracking-tight leading-[1.06] mt-1.5 [text-wrap:balance] ${
                  isDarkSky
                    ? 'text-[#FAF8F4] drop-shadow-[0_2px_12px_rgba(0,0,0,0.45)]'
                    : 'text-[#1A1916] drop-shadow-[0_1px_12px_rgba(255,255,255,0.65)]'
                }`}
              >
                {t.home.title}
              </h1>
              <p
                className={`text-xs sm:text-sm mt-2.5 leading-relaxed max-w-md ${
                  isDarkSky
                    ? 'text-[#FAF8F4]/85 drop-shadow-[0_1px_8px_rgba(0,0,0,0.45)]'
                    : 'text-[#2C2924]'
                }`}
              >
                {t.home.subtitle}
              </p>

              <div className="flex flex-wrap items-center gap-2 mt-4">
                <button
                  type="button"
                  onClick={() => onNavigate('rekap')}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1A1916] hover:bg-[#C43C32] text-[#FAF8F4] text-xs font-medium shadow-sm transition-colors cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  {t.home.quickRekap}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('brief')}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/88 hover:bg-white border border-[#1A1916]/15 text-[#1A1916] text-xs font-medium shadow-xs transition-colors cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-[#C43C32]" />
                  {t.home.quickBrief}
                </button>
              </div>
            </div>

            <div className="pointer-events-auto bg-white/85 backdrop-blur-md rounded-xl border border-[#1A1916]/12 shadow-xs">
              <StudioWeatherIndicator
                onWeatherChange={setStudioWeather}
                onTimePeriodChange={setTimePeriod}
              />
            </div>
          </div>
        </div>
      </div>

      {/* WORKSPACE DASHBOARD SECTION BELOW THE BOTANICAL MEADOW */}
      <section className="relative z-10 bg-[#F7F5F0] max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 space-y-8">
        {/* Active Month Pulse & Quick Summary */}
        <ScrollRevealSection>
          <div className="bg-[#FAF8F4] border border-[#1A1916]/12 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1A1916]/10 pb-3">
              <span className="text-xs font-semibold text-[#1A1916]">{t.home.monthPulse}</span>
              <span className="text-xs font-mono text-[#635E54]">{activeMonthKey}</span>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="p-3.5 rounded-xl bg-white border border-[#1A1916]/10">
                <p className="text-[11px] text-[#635E54]">{t.home.totalRevenue}</p>
                <p className="font-mono text-lg sm:text-xl font-semibold tabular-nums text-[#1A1916] mt-1">
                  {formatRpCompact(monthStats.revenue)}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-white border border-[#1A1916]/10">
                <p className="text-[11px] text-[#635E54]">{t.home.totalDeals}</p>
                <p className="font-mono text-lg sm:text-xl font-semibold tabular-nums text-[#1A1916] mt-1">
                  {monthStats.dealsCount}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-white border border-[#1A1916]/10">
                <p className="text-[11px] text-[#635E54]">{t.home.lunasCount}</p>
                <p className="font-mono text-lg sm:text-xl font-semibold tabular-nums text-[#2F5D3A] mt-1">
                  {monthStats.lunasCount} / {monthStats.dealsCount}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-white border border-[#1A1916]/10">
                <p className="text-[11px] text-[#635E54]">{t.home.activeSlots}</p>
                <p className="font-mono text-lg sm:text-xl font-semibold tabular-nums text-[#1A1916] mt-1">
                  {monthStats.slotsCount}
                </p>
              </div>
            </div>
          </div>
        </ScrollRevealSection>

        {/* Quick Workspace Grid */}
        <ScrollRevealSection delay={0.05}>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {quickActions.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.page}
                  type="button"
                  onClick={() => onNavigate(item.page)}
                  className="p-4 rounded-2xl bg-white border border-[#1A1916]/12 hover:border-[#C43C32] text-left transition-colors cursor-pointer flex flex-col justify-between gap-3"
                >
                  <div className="w-9 h-9 rounded-xl bg-[#FAF8F4] border border-[#1A1916]/10 flex items-center justify-center text-[#C43C32]">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#1A1916]">{item.label}</p>
                    <p className="text-[11px] text-[#635E54] mt-0.5 leading-snug">{item.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </ScrollRevealSection>

      </section>

      {/* Scroll-driven Wavy Optical Lookbook Carousel */}
      <RibbonLookbook
        arrangements={slides}
        isAdmin={isAdmin}
        title={t.home.carouselTitle}
        description={t.home.carouselDesc}
        manageLabel={t.home.manageCarousel}
        onManageCarousel={() => onNavigate('admin')}
        onOpenBrief={() => onNavigate('brief')}
        lang={lang}
      />
    </div>
  );
}

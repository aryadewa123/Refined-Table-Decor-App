import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useAtelierSession } from '../context/AtelierSessionContext';
import { useLanguage } from '../context/LanguageContext';
import type { MonthlyDealRecap, TeamCloserMember } from '../types';
import { exportMonthlyRekapXlsx } from '../utils/excelExports';
import { DealFormModal } from './DealFormModal';

interface MonthlyRekapViewProps {
  deals: MonthlyDealRecap[];
  members: TeamCloserMember[];
  initialMonthKey?: string;
  onSaveDeal: (deal: MonthlyDealRecap, isNew: boolean) => Promise<void>;
  onDeleteDeal: (dealId: string) => Promise<void>;
  onOpenBriefForDeal?: (deal: MonthlyDealRecap) => void;
}

const MONTH_LABEL_ID: Record<string, string> = {
  '01': 'JANUARI',
  '02': 'FEBRUARI',
  '03': 'MARET',
  '04': 'APRIL',
  '05': 'MEI',
  '06': 'JUNI',
  '07': 'JULI',
  '08': 'AGUSTUS',
  '09': 'SEPTEMBER',
  '10': 'OKTOBER',
  '11': 'NOVEMBER',
  '12': 'DESEMBER',
};

const MONTH_LABEL_SHORT: Record<string, string> = {
  '01': 'Jan',
  '02': 'Feb',
  '03': 'Mar',
  '04': 'Apr',
  '05': 'Mei',
  '06': 'Jun',
  '07': 'Jul',
  '08': 'Agu',
  '09': 'Sep',
  '10': 'Okt',
  '11': 'Nov',
  '12': 'Des',
};

function formatRp(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString('en-US')}`;
}

function formatDealingDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

function formatEventDateReadable(iso: string): string {
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return `${Number(d)} ${MONTH_LABEL_SHORT[m] || m} ${y}`;
}

function formatMonthTabLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-');
  const label = MONTH_LABEL_SHORT[m] || monthKey;
  return `${label} ${y}`;
}

export function MonthlyRekapView({
  deals,
  members,
  initialMonthKey,
  onSaveDeal,
  onDeleteDeal,
  onOpenBriefForDeal,
}: MonthlyRekapViewProps) {
  const { isAdmin, session } = useAtelierSession();
  const { lang, t } = useLanguage();

  const availableMonths = useMemo(() => {
    const keys = new Set(deals.map((d) => d.monthKey));
    ['2026-08', '2026-09', '2026-10', '2026-11'].forEach((k) => keys.add(k));
    if (initialMonthKey) keys.add(initialMonthKey);
    return Array.from(keys).sort();
  }, [deals, initialMonthKey]);

  const [activeMonth, setActiveMonth] = useState<string>(initialMonthKey || '2026-08');
  const [closerFilter, setCloserFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [exporting, setExporting] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingDeal, setEditingDeal] = useState<MonthlyDealRecap | null>(null);

  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  const monthBaseDeals = useMemo(
    () => deals.filter((d) => d.monthKey === activeMonth),
    [deals, activeMonth]
  );

  const monthDeals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return monthBaseDeals.filter((d) => {
      if (closerFilter !== 'ALL' && d.closerMemberId !== closerFilter) return false;
      if (!q) return true;
      return (
        d.clientName.toLowerCase().includes(q) ||
        d.tempat.toLowerCase().includes(q) ||
        d.jenisDecor.toLowerCase().includes(q)
      );
    });
  }, [monthBaseDeals, closerFilter, searchQuery]);

  const monthTotals = useMemo(() => {
    const total = monthDeals.reduce((acc, d) => acc + d.totalRp, 0);
    const transferred = monthDeals.reduce((acc, d) => acc + d.transferRp, 0);
    const kurang = monthDeals.reduce((acc, d) => acc + Math.max(0, d.totalRp - d.transferRp), 0);
    const charge = monthDeals.reduce((acc, d) => acc + (d.chargeRp || 0), 0);
    const lunasCount = monthDeals.filter((d) => d.status === 'Lunas').length;
    const verifiedCount = monthDeals.filter((d) => Boolean(d.verifiedBy)).length;
    return { total, transferred, kurang, charge, lunasCount, verifiedCount };
  }, [monthDeals]);

  const [yearNum, monthNum] = activeMonth.split('-');
  const monthUpper = MONTH_LABEL_ID[monthNum] || activeMonth;

  const openAddModal = () => {
    setEditingDeal(null);
    setModalOpen(true);
  };

  const openEditModal = (deal: MonthlyDealRecap) => {
    setEditingDeal(deal);
    setModalOpen(true);
  };

  const handleToggleVerify = async (deal: MonthlyDealRecap) => {
    if (!isAdmin) return;
    await onSaveDeal(
      {
        ...deal,
        verifiedBy: deal.verifiedBy ? undefined : session?.operatorName || 'Admin',
      },
      false
    );
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportMonthlyRekapXlsx(deals, members, activeMonth);
    } finally {
      setExporting(false);
    }
  };

  return (
    <section className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 space-y-6">
      {/* Editorial Header & Actions */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#C43C32]">{t.rekap.kicker}</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#1A1916] mt-0.5 [text-wrap:balance]">
            {t.rekap.title} · {monthUpper} {yearNum}
          </h1>
          <p className="text-xs sm:text-sm text-[#524E46] mt-1 max-w-2xl">
            {lang === 'id'
              ? 'Pembukuan deal bulanan dengan ringkasan omzet, status pelunasan, dan Export .xlsx yang mempertahankan format warna sheet resmi.'
              : 'Monthly deal ledger with revenue summary, payment status, and .xlsx export preserving the formatted spreadsheet template.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={openAddModal}
            className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1A1916] hover:bg-[#C43C32] text-[#FAF8F4] text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {t.rekap.addDeal}
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExport()}
            title={
              lang === 'id'
                ? 'Download file .xlsx sesuai format spreadsheet resmi'
                : 'Download .xlsx matching the official spreadsheet format'
            }
            className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white hover:bg-[#EFECE4] border border-[#1A1916]/15 text-xs sm:text-sm font-medium text-[#1A1916] whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4 text-[#2D5A3F]" />
            {exporting ? '...' : t.rekap.exportXlsx}
          </button>
        </div>
      </div>

      {/* 4-Column Single-Elevation Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#1A1916]/12 rounded-2xl divide-y lg:divide-y-0 lg:divide-x divide-[#1A1916]/10 overflow-hidden">
        <div className="p-4 sm:p-5">
          <p className="text-[11px] text-[#635E54]">
            {lang === 'id' ? 'Total Omzet' : 'Total Revenue'} ({monthUpper})
          </p>
          <p className="font-mono text-lg sm:text-xl font-semibold tabular-nums text-[#1A1916] mt-1">
            {formatRp(monthTotals.total)}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-[11px] text-[#635E54]">
            {lang === 'id' ? 'Total Transfer Masuk' : 'Transferred'}
          </p>
          <p className="font-mono text-lg sm:text-xl font-semibold tabular-nums text-[#524E46] mt-1">
            {formatRp(monthTotals.transferred)}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-[11px] text-[#635E54]">
            {lang === 'id' ? 'Sisa Tagihan (Kurang)' : 'Outstanding (Kurang)'}
          </p>
          <p
            className={`font-mono text-lg sm:text-xl font-semibold tabular-nums mt-1 ${
              monthTotals.kurang > 0 ? 'text-[#C43C32]' : 'text-[#2D5A3F]'
            }`}
          >
            {formatRp(monthTotals.kurang)}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-[11px] text-[#635E54]">
            {lang === 'id' ? 'Status Lunas & Verifikasi' : 'Lunas & Verified'}
          </p>
          <p className="font-mono text-lg sm:text-xl font-semibold tabular-nums text-[#1A1916] mt-1">
            {monthTotals.lunasCount} / {monthDeals.length}
            <span className="text-xs font-sans font-normal text-[#635E54] ml-2">
              · {monthTotals.verifiedCount} {lang === 'id' ? 'verified' : 'verified'}
            </span>
          </p>
        </div>
      </div>

      {/* Month Segmented Switcher + Search + Closer Filter Bar */}
      <div className="space-y-3 border-y border-[#1A1916]/10 py-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Month Tabs */}
          <div className="flex items-center gap-1 p-1 bg-[#EFECE4]/80 rounded-xl overflow-x-auto no-scrollbar">
            {availableMonths.map((mKey) => {
              const active = activeMonth === mKey;
              return (
                <button
                  key={mKey}
                  type="button"
                  onClick={() => setActiveMonth(mKey)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1A1916] text-[#FAF8F4] shadow-xs'
                      : 'text-[#524E46] hover:text-[#1A1916] hover:bg-white/60'
                  }`}
                >
                  {formatMonthTabLabel(mKey)}
                </button>
              );
            })}
          </div>

          {/* Search Input */}
          <div className="relative w-full lg:w-72 shrink-0">
            <Search className="w-3.5 h-3.5 text-[#635E54] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                lang === 'id'
                  ? 'Cari klien, venue, atau jenis decor...'
                  : 'Search client, venue, or decor...'
              }
              className="w-full min-h-[38px] pl-8 pr-3 py-1.5 rounded-xl bg-white border border-[#1A1916]/12 text-xs text-[#1A1916] placeholder:text-[#8E887E] focus:outline-none focus:border-[#1A1916]"
            />
          </div>
        </div>

        {/* Closer Attribution Filter Bar */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          <span className="text-[11px] font-medium text-[#635E54] whitespace-nowrap shrink-0">
            {t.rekap.closerLegend}:
          </span>
          <button
            type="button"
            onClick={() => setCloserFilter('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              closerFilter === 'ALL'
                ? 'bg-[#1A1916] text-[#FAF8F4]'
                : 'bg-white border border-[#1A1916]/12 text-[#524E46] hover:text-[#1A1916]'
            }`}
          >
            {t.rekap.allClosers} ({monthBaseDeals.length})
          </button>
          {members.map((m) => {
            const active = closerFilter === m.id;
            const count = monthBaseDeals.filter((d) => d.closerMemberId === m.id).length;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setCloserFilter(active ? 'ALL' : m.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-all cursor-pointer ${
                  active
                    ? 'border-[#1A1916] bg-white text-[#1A1916] shadow-xs'
                    : 'border-[#1A1916]/12 bg-white text-[#524E46] hover:text-[#1A1916] hover:bg-[#FAF8F4]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="w-2.5 h-2.5 rounded-[2px] border border-black/15 shrink-0"
                  style={{ backgroundColor: m.closerColorHex }}
                />
                <span>{m.name}</span>
                <span className="font-mono tabular-nums text-[11px] text-[#8E887E]">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* DESKTOP REFINED EDITORIAL LEDGER (>= 1024px) */}
      <div className="hidden lg:block bg-white border border-[#1A1916]/12 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs text-[#1A1916]">
            <thead>
              <tr className="bg-[#FAF8F4] border-b border-[#1A1916]/12 text-[11px] font-semibold text-[#524E46]">
                <th className="py-3 pl-4 pr-2 text-center w-10">{t.rekap.columns.no}</th>
                <th className="py-3 px-3 text-left whitespace-nowrap">{t.rekap.columns.dealing}</th>
                <th className="py-3 px-3 text-left">{t.rekap.columns.client}</th>
                <th className="py-3 px-3 text-left">{t.rekap.columns.jenisDecor}</th>
                <th className="py-3 px-3 text-left">{t.rekap.columns.tempat}</th>
                <th className="py-3 px-3 text-left whitespace-nowrap">{t.rekap.columns.date}</th>
                <th className="py-3 px-3 text-right">{t.rekap.columns.total}</th>
                <th className="py-3 px-3 text-right">{t.rekap.columns.transfer}</th>
                <th className="py-3 px-3 text-right">{t.rekap.columns.kurang}</th>
                <th className="py-3 px-3 text-center">{t.rekap.columns.status}</th>
                <th className="py-3 px-3 text-right">{t.rekap.columns.charge}</th>
                <th className="py-3 pl-3 pr-4 text-right">{lang === 'id' ? 'Aksi' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A1916]/8">
              {monthDeals.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-12 text-center space-y-2">
                    <p className="text-sm font-medium text-[#1A1916]">
                      {lang === 'id'
                        ? `Belum ada data deal untuk filter ${monthUpper} ${yearNum}.`
                        : `No matching deals found for ${monthUpper} ${yearNum}.`}
                    </p>
                    <p className="text-xs text-[#635E54]">
                      {lang === 'id'
                        ? 'Ubah filter pencarian atau tambahkan deal baru ke pembukuan bulan ini.'
                        : 'Adjust search filters or log a new deal for this month.'}
                    </p>
                  </td>
                </tr>
              ) : (
                monthDeals.map((deal, idx) => {
                  const closer = memberMap.get(deal.closerMemberId);
                  const closerColor = closer?.closerColorHex || '#C43C32';
                  const isCrossMonth = deal.eventDate.slice(0, 7) !== deal.monthKey;
                  const kurang = Math.max(0, deal.totalRp - deal.transferRp);

                  return (
                    <tr
                      key={deal.id}
                      className="hover:bg-[#FAF8F4] transition-colors group"
                    >
                      <td className="py-3 pl-4 pr-2 text-center font-mono tabular-nums text-[#8E887E]">
                        {idx + 1}
                      </td>

                      <td className="py-3 px-3 font-mono tabular-nums whitespace-nowrap text-[#524E46]">
                        {formatDealingDate(deal.dealingDate)}
                      </td>

                      <td className="py-3 px-3 min-w-[165px]">
                        <p className="font-semibold text-[13px] text-[#1A1916] leading-snug">
                          {deal.clientName}
                        </p>
                        <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-[#635E54]">
                          <span
                            aria-hidden="true"
                            className="w-2.5 h-2.5 rounded-[2px] border border-black/15 shrink-0"
                            style={{ backgroundColor: closerColor }}
                          />
                          <span className="truncate">{closer?.name || 'Closer'}</span>
                        </div>
                      </td>

                      <td className="py-3 px-3 text-[#2C2924] max-w-[210px]">
                        <span className="line-clamp-2 leading-snug">{deal.jenisDecor}</span>
                      </td>

                      <td className="py-3 px-3 text-[#2C2924] max-w-[175px]">
                        <span className="line-clamp-2 leading-snug">{deal.tempat}</span>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <p
                          className={`font-mono tabular-nums font-medium ${
                            isCrossMonth ? 'text-[#5E4B8B]' : 'text-[#1A1916]'
                          }`}
                        >
                          {formatEventDateReadable(deal.eventDate)}
                        </p>
                        <div className="flex items-center gap-1.5 text-[11px] text-[#635E54] mt-0.5">
                          {deal.startTime && (
                            <span className="font-mono tabular-nums">{deal.startTime}</span>
                          )}
                          {deal.startTime && isCrossMonth && <span aria-hidden="true">·</span>}
                          {isCrossMonth && (
                            <span className="text-[#5E4B8B] font-medium">
                              {lang === 'id' ? 'Lintas bulan' : 'Cross-month'}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-[#1A1916] whitespace-nowrap">
                        {formatRp(deal.totalRp)}
                      </td>

                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#524E46] whitespace-nowrap">
                        {formatRp(deal.transferRp)}
                      </td>

                      <td
                        className={`py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap ${
                          kurang > 0 ? 'text-[#C43C32] font-semibold' : 'text-[#8E887E]'
                        }`}
                      >
                        {kurang > 0 ? formatRp(kurang) : '—'}
                      </td>

                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold ${
                            deal.status === 'Lunas'
                              ? 'text-[#2D5A3F]'
                              : deal.status === 'DP'
                                ? 'text-[#9A6700]'
                                : 'text-[#C43C32]'
                          }`}
                        >
                          {deal.status}
                        </span>
                      </td>

                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#524E46] whitespace-nowrap">
                        {deal.chargeRp && deal.chargeRp > 0 ? formatRp(deal.chargeRp) : '—'}
                      </td>

                      <td className="py-3 pl-3 pr-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          {onOpenBriefForDeal && (
                            <button
                              type="button"
                              onClick={() => onOpenBriefForDeal(deal)}
                              title="Buka Decor Brief PDF"
                              className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-[#1A1916] bg-[#F2EFE8] hover:bg-[#EFECE4] transition-colors cursor-pointer"
                            >
                              Brief
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditModal(deal)}
                            aria-label="Edit deal"
                            className="p-1.5 rounded-lg text-[#524E46] hover:text-[#1A1916] hover:bg-[#EFECE4] transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {isAdmin && (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleToggleVerify(deal)}
                                title={
                                  deal.verifiedBy
                                    ? `Verified by ${deal.verifiedBy}`
                                    : t.rekap.verifyDeal
                                }
                                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                  deal.verifiedBy
                                    ? 'text-[#2D5A3F] bg-[#E8F1EB]'
                                    : 'text-[#8E887E] hover:text-[#2D5A3F] hover:bg-[#FAF8F4]'
                                }`}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void onDeleteDeal(deal.id)}
                                aria-label="Delete deal"
                                className="p-1.5 rounded-lg text-[#8E887E] hover:text-[#C43C32] hover:bg-[#FDF2F2] transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>

            {monthDeals.length > 0 && (
              <tfoot>
                <tr className="bg-[#FAF8F4] border-t border-[#1A1916]/15 text-xs">
                  <td colSpan={6} className="py-3.5 pl-4 pr-3 text-left text-[#524E46]">
                    <span className="font-semibold text-[#1A1916] mr-3">{t.rekap.totalLabel}</span>
                    <span className="text-[11px] text-[#635E54]">
                      · {t.rekap.crossMonthHint}
                    </span>
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums font-bold text-[#1A1916] whitespace-nowrap">
                    {formatRp(monthTotals.total)}
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums font-medium text-[#524E46] whitespace-nowrap">
                    {formatRp(monthTotals.transferred)}
                  </td>
                  <td
                    className={`py-3.5 px-3 text-right font-mono tabular-nums font-bold whitespace-nowrap ${
                      monthTotals.kurang > 0 ? 'text-[#C43C32]' : 'text-[#2D5A3F]'
                    }`}
                  >
                    {formatRp(monthTotals.kurang)}
                  </td>
                  <td className="py-3.5 px-3 text-center text-[11px] font-mono tabular-nums text-[#635E54]">
                    {monthTotals.lunasCount}/{monthDeals.length}
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#524E46] whitespace-nowrap">
                    {monthTotals.charge > 0 ? formatRp(monthTotals.charge) : '—'}
                  </td>
                  <td className="py-3.5 pl-3 pr-4" />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* MOBILE NATIVE REKAP CARDS (< 1024px) */}
      <div className="lg:hidden space-y-2.5">
        {monthDeals.length === 0 ? (
          <div className="bg-white border border-[#1A1916]/12 rounded-2xl p-8 text-center text-xs text-[#635E54]">
            {lang === 'id'
              ? `Belum ada data deal untuk ${monthUpper} ${yearNum}.`
              : `No deals recorded for ${monthUpper} ${yearNum}.`}
          </div>
        ) : (
          monthDeals.map((deal) => {
            const closer = memberMap.get(deal.closerMemberId);
            const closerColor = closer?.closerColorHex || '#C43C32';
            const kurang = Math.max(0, deal.totalRp - deal.transferRp);
            const isCrossMonth = deal.eventDate.slice(0, 7) !== deal.monthKey;

            return (
              <div
                key={deal.id}
                onClick={() => openEditModal(deal)}
                className="bg-white border border-[#1A1916]/12 rounded-2xl p-4 space-y-2.5 active:scale-[0.99] transition-transform cursor-pointer"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="w-3 h-3 rounded-[2px] border border-black/15 shrink-0"
                        style={{ backgroundColor: closerColor }}
                      />
                      <h3 className="font-semibold text-base text-[#1A1916] truncate">
                        {deal.clientName}
                      </h3>
                    </div>
                    <p className="text-xs text-[#524E46] mt-0.5 truncate">
                      {deal.jenisDecor} · {deal.tempat}
                    </p>
                  </div>

                  <span
                    className={`text-xs font-semibold shrink-0 ${
                      deal.status === 'Lunas'
                        ? 'text-[#2D5A3F]'
                        : deal.status === 'DP'
                          ? 'text-[#9A6700]'
                          : 'text-[#C43C32]'
                    }`}
                  >
                    {deal.status}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#1A1916]/8 text-xs font-mono tabular-nums">
                  <span className={isCrossMonth ? 'text-[#5E4B8B] font-semibold' : 'text-[#635E54]'}>
                    {formatEventDateReadable(deal.eventDate)}
                    {deal.startTime ? ` · ${deal.startTime}` : ''}
                  </span>
                  <span className="font-semibold text-[#1A1916]">
                    {formatRp(deal.totalRp)}
                    {kurang > 0 ? ` (−${formatRp(kurang)})` : ''}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add / Edit Deal Modal */}
      <DealFormModal
        open={modalOpen}
        editingDeal={editingDeal}
        defaultDealingDate={`${activeMonth}-15`}
        defaultEventDate={`${activeMonth}-20`}
        defaultStartTime="18:00"
        members={members}
        onClose={() => {
          setModalOpen(false);
          setEditingDeal(null);
        }}
        onSaveDeal={async (payload, isNew) => {
          await onSaveDeal(payload, isNew);
          setActiveMonth(payload.monthKey);
        }}
        onDeleteDeal={onDeleteDeal}
      />
    </section>
  );
}

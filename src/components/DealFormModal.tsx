import { FormEvent, useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { useAtelierSession } from '../context/AtelierSessionContext';
import { useLanguage } from '../context/LanguageContext';
import type { DealPaymentStatus, MonthlyDealRecap, TeamCloserMember } from '../types';

interface DealFormModalProps {
  open: boolean;
  editingDeal?: MonthlyDealRecap | null;
  defaultDealingDate?: string;
  defaultEventDate?: string;
  defaultStartTime?: string;
  members: TeamCloserMember[];
  onClose: () => void;
  onSaveDeal: (deal: MonthlyDealRecap, isNew: boolean) => Promise<void>;
  onDeleteDeal?: (dealId: string) => Promise<void>;
}

function isDarkHex(hex: string): boolean {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 125;
}

function formatRp(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString('en-US')}`;
}

export function DealFormModal({
  open,
  editingDeal,
  defaultDealingDate = '2026-11-27',
  defaultEventDate = '2026-11-27',
  defaultStartTime = '18:00',
  members,
  onClose,
  onSaveDeal,
  onDeleteDeal,
}: DealFormModalProps) {
  const { isAdmin, session } = useAtelierSession();
  const { lang, t } = useLanguage();

  const [dealingDate, setDealingDate] = useState(defaultDealingDate);
  const [clientName, setClientName] = useState('');
  const [closerMemberId, setCloserMemberId] = useState(
    session?.memberId || members[0]?.id || 'closer-arya'
  );
  const [jenisDecor, setJenisDecor] = useState('Table Décor');
  const [tempat, setTempat] = useState('');
  const [eventDate, setEventDate] = useState(defaultEventDate);
  const [startTime, setStartTime] = useState(defaultStartTime);
  const [totalRp, setTotalRp] = useState(1500000);
  const [transferRp, setTransferRp] = useState(1500000);
  const [status, setStatus] = useState<DealPaymentStatus>('Lunas');
  const [chargeRp, setChargeRp] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const selectedCloser = memberMap.get(closerMemberId);

  useEffect(() => {
    if (!open) return;
    if (editingDeal) {
      setDealingDate(editingDeal.dealingDate);
      setEventDate(editingDeal.eventDate);
      setStartTime(editingDeal.startTime || '18:00');
      setClientName(editingDeal.clientName);
      setCloserMemberId(editingDeal.closerMemberId);
      setJenisDecor(editingDeal.jenisDecor);
      setTempat(editingDeal.tempat);
      setTotalRp(editingDeal.totalRp);
      setTransferRp(editingDeal.transferRp);
      setStatus(editingDeal.status);
      setChargeRp(editingDeal.chargeRp || 0);
    } else {
      setDealingDate(defaultDealingDate);
      setEventDate(defaultEventDate);
      setStartTime(defaultStartTime);
      setClientName('');
      setCloserMemberId(session?.memberId || members[0]?.id || 'closer-arya');
      setJenisDecor('Table Décor');
      setTempat('');
      setTotalRp(1500000);
      setTransferRp(1500000);
      setStatus('Lunas');
      setChargeRp(0);
    }
  }, [
    open,
    editingDeal,
    defaultDealingDate,
    defaultEventDate,
    defaultStartTime,
    session?.memberId,
    members,
  ]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!clientName.trim() || submitting) return;
    setSubmitting(true);
    try {
      const targetMonth = dealingDate.slice(0, 7) || eventDate.slice(0, 7) || '2026-11';
      const isNew = !editingDeal;
      const payload: MonthlyDealRecap = {
        id: editingDeal?.id || `deal-${Date.now().toString(36)}`,
        monthKey: targetMonth,
        dealingDate,
        clientName: clientName.trim(),
        closerMemberId,
        jenisDecor: jenisDecor.trim() || 'Table Décor',
        tempat: tempat.trim(),
        eventDate,
        startTime: startTime.trim() || undefined,
        totalRp: Math.max(0, Number(totalRp) || 0),
        transferRp: Math.max(0, Number(transferRp) || 0),
        status,
        chargeRp: Number(chargeRp) > 0 ? Number(chargeRp) : undefined,
        verifiedBy: editingDeal?.verifiedBy,
      };
      await onSaveDeal(payload, isNew);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end lg:items-center justify-center p-0 lg:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full lg:max-w-lg rounded-t-3xl lg:rounded-2xl bg-[#FAF8F4] border border-[#1A1916]/15 shadow-2xl p-6 max-h-[92dvh] overflow-y-auto"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#1A1916]/10">
          <h3 className="font-serif text-2xl font-semibold text-[#1A1916]">
            {editingDeal ? (lang === 'id' ? 'Edit Dealing' : 'Edit Deal') : t.rekap.addDeal}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#524E46] hover:bg-[#EFECE4] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-xs sm:text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#524E46] mb-1">
                Closer (Crew / Admin)
              </label>
              <select
                value={closerMemberId}
                onChange={(e) => setCloserMemberId(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white border border-[#1A1916]/15 text-[#1A1916]"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.role})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#524E46] mb-1">
                {t.rekap.columns.client} ({lang === 'id' ? 'Warna Excel' : 'Excel Color'})
              </label>
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="w-4 h-10 rounded-lg border border-black/15 shrink-0"
                  style={{ backgroundColor: selectedCloser?.closerColorHex || '#FFFFFF' }}
                />
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="cth. Kak Ardi"
                  style={{
                    backgroundColor: selectedCloser?.closerColorHex || '#FFFFFF',
                    color:
                      selectedCloser && isDarkHex(selectedCloser.closerColorHex)
                        ? '#FFFFFF'
                        : '#111111',
                  }}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#1A1916]/25 font-medium"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#524E46] mb-1">
                {t.rekap.columns.dealing}
              </label>
              <input
                type="date"
                required
                value={dealingDate}
                onChange={(e) => setDealingDate(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white border border-[#1A1916]/15 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#524E46] mb-1">
                {lang === 'id' ? 'Tanggal Acara' : 'Event Date'}
              </label>
              <input
                type="date"
                required
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white border border-[#1A1916]/15 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#524E46] mb-1">
                {lang === 'id' ? 'Jam Start Decor' : 'Decor Start Time'}
              </label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white border border-[#1A1916]/15 font-mono tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#524E46] mb-1">
              {t.rekap.columns.jenisDecor}
            </label>
            <input
              type="text"
              required
              value={jenisDecor}
              onChange={(e) => setJenisDecor(e.target.value)}
              placeholder="cth. Table Décor Birthday & Bouqet"
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white border border-[#1A1916]/15"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#524E46] mb-1">
              {lang === 'id' ? 'Venue / Lokasi Dekor' : 'Venue / Decor Location'}
            </label>
            <input
              type="text"
              required
              value={tempat}
              onChange={(e) => setTempat(e.target.value)}
              placeholder="cth. De Soematra / JW Marriot"
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white border border-[#1A1916]/15"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#524E46] mb-1">
                {t.rekap.columns.total} (Rp)
              </label>
              <input
                type="number"
                min={0}
                step={10000}
                value={totalRp}
                onChange={(e) => setTotalRp(Number(e.target.value))}
                className="w-full min-h-[42px] px-2.5 py-2 rounded-xl bg-white border border-[#1A1916]/15 font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#524E46] mb-1">
                {t.rekap.columns.transfer} (Rp)
              </label>
              <input
                type="number"
                min={0}
                step={10000}
                value={transferRp}
                onChange={(e) => setTransferRp(Number(e.target.value))}
                className="w-full min-h-[42px] px-2.5 py-2 rounded-xl bg-white border border-[#1A1916]/15 font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#524E46] mb-1">
                {t.rekap.columns.status}
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as DealPaymentStatus)}
                className="w-full min-h-[42px] px-2.5 py-2 rounded-xl bg-white border border-[#1A1916]/15"
              >
                <option value="Lunas">Lunas</option>
                <option value="DP">DP</option>
                <option value="Pending">Pending</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#524E46] mb-1">
                {t.rekap.columns.charge}
              </label>
              <input
                type="number"
                min={0}
                step={10000}
                value={chargeRp}
                onChange={(e) => setChargeRp(Number(e.target.value))}
                className="w-full min-h-[42px] px-2.5 py-2 rounded-xl bg-white border border-[#1A1916]/15 font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-[#1A1916]/10">
            <span className="text-xs font-mono tabular-nums text-[#635E54]">
              {t.rekap.columns.kurang}: {formatRp(Math.max(0, totalRp - transferRp))}
            </span>
            <div className="flex items-center gap-2">
              {editingDeal && isAdmin && onDeleteDeal && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={async () => {
                    setSubmitting(true);
                    try {
                      await onDeleteDeal(editingDeal.id);
                      onClose();
                    } finally {
                      setSubmitting(false);
                    }
                  }}
                  className="min-h-[42px] px-3 py-2 rounded-xl text-xs font-medium text-[#C43C32] hover:bg-[#FDF2F2] cursor-pointer disabled:opacity-50"
                >
                  {lang === 'id' ? 'Hapus' : 'Delete'}
                </button>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-[#1A1916] hover:bg-[#C43C32] text-[#FAF8F4] text-xs sm:text-sm font-medium cursor-pointer disabled:opacity-50"
              >
                {submitting
                  ? lang === 'id'
                    ? 'Menyimpan...'
                    : 'Saving...'
                  : lang === 'id'
                    ? 'Simpan'
                    : 'Save'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

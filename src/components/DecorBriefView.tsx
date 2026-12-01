import { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Plus,
  Printer,
  Save,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import type { EventDecorBrief, MonthlyDealRecap } from '../types';

interface DecorBriefViewProps {
  deals: MonthlyDealRecap[];
  briefs: EventDecorBrief[];
  activeBriefId?: string;
  latestStudioSnapshot?: string | null;
  onSaveBrief: (brief: EventDecorBrief) => Promise<void>;
  onOpen3DStudio: () => void;
}

export function DecorBriefView({
  deals,
  briefs,
  activeBriefId,
  latestStudioSnapshot,
  onSaveBrief,
  onOpen3DStudio,
}: DecorBriefViewProps) {
  const { t } = useLanguage();
  const [selectedBriefId, setSelectedBriefId] = useState<string>(
    activeBriefId || briefs[0]?.id || ''
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (activeBriefId) {
      setSelectedBriefId(activeBriefId);
    }
  }, [activeBriefId]);

  const current = briefs.find((b) => b.id === selectedBriefId) || briefs[0];
  const [draft, setDraft] = useState<EventDecorBrief | null>(null);
  const working = draft && draft.id === current?.id ? draft : current;

  const dealsWithoutBrief = useMemo(
    () => deals.filter((d) => !briefs.some((b) => b.linkedDealId === d.id)),
    [deals, briefs]
  );

  const updateWorking = (updater: (prev: EventDecorBrief) => EventDecorBrief) => {
    if (!working) return;
    setDraft(updater(working));
  };

  const handleCreateBriefFromDeal = async (deal: MonthlyDealRecap) => {
    const fresh: EventDecorBrief = {
      id: `brief-${deal.id}`,
      linkedDealId: deal.id,
      eventTitle: `${deal.jenisDecor} — ${deal.clientName}`,
      clientName: deal.clientName,
      tempat: deal.tempat,
      eventDate: deal.eventDate,
      jenisDecor: deal.jenisDecor,
      paletteColors: ['#FAF8F4', '#C43C32', '#D4AF37', '#4B5D47'],
      paletteNotes: 'Sesuaikan palet warna bunga dan runner dengan tema acara klien.',
      floralRecipe: 'Iceland Poppies, Garden Rose, Eucalyptus.',
      linenTablewareSpec: 'Runner meja utama, Vas, Lilin Gelas, Candle Holder.',
      lightingPropNotes: 'Par LED Warm White & Fairy Light.',
      crewInstructions: 'Tiba 2 jam sebelum acara untuk loading, instalasi, dan foto dokumentasi.',
      attachedSnapshotUrl: latestStudioSnapshot || undefined,
      updatedAt: new Date().toISOString(),
    };
    await onSaveBrief(fresh);
    setSelectedBriefId(fresh.id);
    setDraft(null);
  };

  const handleSave = async () => {
    if (!working) return;
    setSaving(true);
    try {
      await onSaveBrief(working);
      setDraft(null);
    } finally {
      setSaving(false);
    }
  };

  if (!working) return null;

  return (
    <section className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 space-y-6">
      {/* Non-print Action Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 print:hidden">
        <div>
          <p className="text-xs font-medium text-[#C43C32]">{t.brief.kicker}</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#1A1916] mt-0.5">
            {t.brief.title}
          </h1>
          <p className="text-xs sm:text-sm text-[#524E46] mt-1 max-w-2xl">{t.brief.desc}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            aria-label={t.brief.selectEvent}
            value={working.id}
            onChange={(e) => {
              setSelectedBriefId(e.target.value);
              setDraft(null);
            }}
            className="min-h-[42px] px-3 py-2 rounded-xl bg-white border border-[#1A1916]/15 text-xs sm:text-sm font-medium text-[#1A1916] max-w-[260px]"
          >
            {briefs.map((b) => (
              <option key={b.id} value={b.id}>
                {b.clientName} · {b.eventDate}
              </option>
            ))}
          </select>

          {dealsWithoutBrief.length > 0 && (
            <select
              aria-label="Buat brief dari deal"
              defaultValue=""
              onChange={(e) => {
                const deal = dealsWithoutBrief.find((d) => d.id === e.target.value);
                if (deal) void handleCreateBriefFromDeal(deal);
                e.currentTarget.value = '';
              }}
              className="min-h-[42px] px-3 py-2 rounded-xl bg-white border border-[#1A1916]/15 text-xs text-[#524E46]"
            >
              <option value="" disabled>
                + Buat dari Deal...
              </option>
              {dealsWithoutBrief.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.clientName} ({d.eventDate})
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-[#EFECE4] border border-[#1A1916]/15 text-xs sm:text-sm font-medium text-[#1A1916] cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? '...' : t.brief.saveBrief}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1A1916] hover:bg-[#C43C32] text-[#FAF8F4] text-xs sm:text-sm font-medium cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            {t.brief.exportPdf}
          </button>
        </div>
      </div>

      {/* Desktop Split: Composer Left + Live A4 Print Sheet Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Composer Form (Hidden on Print) */}
        <div className="lg:col-span-5 bg-white border border-[#1A1916]/12 rounded-2xl p-5 space-y-4 print:hidden">
          <div>
            <label className="block text-xs font-medium text-[#524E46] mb-1">Judul Acara</label>
            <input
              type="text"
              value={working.eventTitle}
              onChange={(e) => updateWorking((p) => ({ ...p, eventTitle: e.target.value }))}
              className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#FAF8F4] border border-[#1A1916]/12 text-sm font-medium"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#524E46] mb-1">Client</label>
              <input
                type="text"
                value={working.clientName}
                onChange={(e) => updateWorking((p) => ({ ...p, clientName: e.target.value }))}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#FAF8F4] border border-[#1A1916]/12 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#524E46] mb-1">Tempat / Venue</label>
              <input
                type="text"
                value={working.tempat}
                onChange={(e) => updateWorking((p) => ({ ...p, tempat: e.target.value }))}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#FAF8F4] border border-[#1A1916]/12 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#524E46] mb-1">
              {t.brief.paletteLabel}
            </label>
            <div className="flex items-center gap-2 mb-2">
              {working.paletteColors.map((hex, i) => (
                <input
                  key={i}
                  type="color"
                  value={hex}
                  onChange={(e) =>
                    updateWorking((p) => ({
                      ...p,
                      paletteColors: p.paletteColors.map((c, idx) =>
                        idx === i ? e.target.value : c
                      ),
                    }))
                  }
                  className="w-9 h-9 rounded-lg border border-[#1A1916]/15 cursor-pointer bg-transparent"
                />
              ))}
              <button
                type="button"
                onClick={() =>
                  updateWorking((p) => ({
                    ...p,
                    paletteColors: [...p.paletteColors, '#D4AF37'].slice(0, 6),
                  }))
                }
                className="w-9 h-9 rounded-lg border border-dashed border-[#1A1916]/25 flex items-center justify-center text-[#524E46] cursor-pointer"
                title="Tambah warna"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <textarea
              rows={2}
              value={working.paletteNotes}
              onChange={(e) => updateWorking((p) => ({ ...p, paletteNotes: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] border border-[#1A1916]/12 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#524E46] mb-1">
              {t.brief.floralLabel}
            </label>
            <textarea
              rows={2}
              value={working.floralRecipe}
              onChange={(e) => updateWorking((p) => ({ ...p, floralRecipe: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] border border-[#1A1916]/12 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#524E46] mb-1">
              {t.brief.linenLabel}
            </label>
            <textarea
              rows={2}
              value={working.linenTablewareSpec}
              onChange={(e) => updateWorking((p) => ({ ...p, linenTablewareSpec: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] border border-[#1A1916]/12 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#524E46] mb-1">
              {t.brief.lightingLabel}
            </label>
            <textarea
              rows={2}
              value={working.lightingPropNotes}
              onChange={(e) => updateWorking((p) => ({ ...p, lightingPropNotes: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] border border-[#1A1916]/12 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#524E46] mb-1">
              {t.brief.crewNotesLabel}
            </label>
            <textarea
              rows={3}
              value={working.crewInstructions}
              onChange={(e) => updateWorking((p) => ({ ...p, crewInstructions: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] border border-[#1A1916]/12 text-xs"
            />
          </div>

          <div className="pt-2 border-t border-[#1A1916]/10 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#524E46]">{t.brief.snapshotLabel}</span>
            <div className="flex items-center gap-2">
              {latestStudioSnapshot && (
                <button
                  type="button"
                  onClick={() =>
                    updateWorking((p) => ({ ...p, attachedSnapshotUrl: latestStudioSnapshot }))
                  }
                  className="px-3 py-1.5 rounded-lg bg-[#EFECE4] hover:bg-[#E4DFD4] text-xs font-medium text-[#1A1916] cursor-pointer"
                >
                  Tempel Snapshot 3D Terbaru
                </button>
              )}
              <button
                type="button"
                onClick={onOpen3DStudio}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#1A1916]/15 text-xs font-medium text-[#1A1916] cursor-pointer"
              >
                <Box className="w-3.5 h-3.5 text-[#C43C32]" />
                {t.brief.attachFrom3d}
              </button>
            </div>
          </div>
        </div>

        {/* LIVE PRINTABLE A4 DECOR BRIEF SHEET */}
        <article
          id="decor-brief-print-sheet"
          className="lg:col-span-7 bg-white border border-[#1A1916]/15 rounded-2xl p-6 sm:p-10 shadow-xs space-y-6"
        >
          {/* Editorial Masthead */}
          <header className="flex items-start justify-between gap-4 pb-5 border-b-2 border-[#1A1916]">
            <div>
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#C43C32] font-semibold">
                Yabes Atelier · Decor Brief
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1A1916] mt-1">
                {working.eventTitle}
              </h2>
              <p className="text-xs text-[#524E46] mt-1">
                {working.clientName} · {working.tempat} · {working.eventDate}
              </p>
            </div>

            <div className="text-right shrink-0">
              <p className="text-[11px] text-[#635E54]">Jenis Decor</p>
              <p className="text-xs font-semibold text-[#1A1916] mt-0.5">{working.jenisDecor}</p>
            </div>
          </header>

          {/* Visual 3D / Reference Photo */}
          {working.attachedSnapshotUrl && (
            <div className="rounded-xl overflow-hidden border border-[#1A1916]/12 aspect-[16/9] bg-[#F2EFE8]">
              <img
                src={working.attachedSnapshotUrl}
                alt={working.eventTitle}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          )}

          {/* Color Palette Row */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#635E54]">
              {t.brief.paletteLabel}
            </h3>
            <div className="flex flex-wrap items-center gap-2.5">
              {working.paletteColors.map((hex, idx) => (
                <div key={idx} className="flex items-center gap-1.5 text-xs font-mono">
                  <span
                    className="w-6 h-6 rounded-md border border-black/15"
                    style={{ backgroundColor: hex }}
                  />
                  <span className="text-[#524E46]">{hex.toUpperCase()}</span>
                </div>
              ))}
            </div>
            <p className="text-sm text-[#1A1916] leading-relaxed">{working.paletteNotes}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2 border-t border-[#1A1916]/10">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#635E54] mb-1.5">
                {t.brief.floralLabel}
              </h3>
              <p className="text-sm text-[#1A1916] leading-relaxed">{working.floralRecipe}</p>
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#635E54] mb-1.5">
                {t.brief.linenLabel}
              </h3>
              <p className="text-sm text-[#1A1916] leading-relaxed">{working.linenTablewareSpec}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2 border-t border-[#1A1916]/10">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#635E54] mb-1.5">
                {t.brief.lightingLabel}
              </h3>
              <p className="text-sm text-[#1A1916] leading-relaxed">{working.lightingPropNotes}</p>
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#635E54] mb-1.5">
                {t.brief.crewNotesLabel}
              </h3>
              <p className="text-sm text-[#1A1916] leading-relaxed">{working.crewInstructions}</p>
            </div>
          </div>

          <footer className="pt-4 border-t border-[#1A1916]/15 flex items-center justify-between text-[11px] text-[#635E54]">
            <span>Yabes Atelier · Production Handoff Sheet</span>
            <span className="font-mono">Updated {working.updatedAt.slice(0, 10)}</span>
          </footer>
        </article>
      </div>
    </section>
  );
}

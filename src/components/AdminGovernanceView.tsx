import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import {
  Check,
  ImagePlus,
  KeyRound,
  Plus,
  Save,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useAtelierSession } from '../context/AtelierSessionContext';
import { useLanguage } from '../context/LanguageContext';
import type { LookbookArrangement, TeamCloserMember } from '../types';

interface AdminGovernanceViewProps {
  members: TeamCloserMember[];
  slides: LookbookArrangement[];
  stats: {
    dealsCount: number;
    rundownsCount: number;
    briefsCount: number;
    gudangSlotsCount: number;
  };
  onAddMember: (member: {
    name: string;
    email?: string;
    role: 'crew' | 'admin';
    closerColorHex: string;
  }) => Promise<void>;
  onUpdateMember: (id: string, patch: Partial<TeamCloserMember>) => Promise<void>;
  onDeleteMember: (id: string) => Promise<void>;
  onRotateToken: (targetRole: 'crew' | 'admin', newToken: string) => Promise<void>;
  onSaveSlides: (slides: LookbookArrangement[]) => Promise<void>;
}

const MAX_UPLOAD_BYTES = 3_500_000;
const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);

export function AdminGovernanceView({
  members,
  slides,
  stats,
  onAddMember,
  onUpdateMember,
  onDeleteMember,
  onRotateToken,
  onSaveSlides,
}: AdminGovernanceViewProps) {
  const { isDeveloper, previewRole, setPreviewRole } = useAtelierSession();
  const { lang, t } = useLanguage();

  // Add Member Form State
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<'crew' | 'admin'>('crew');
  const [newColor, setNewColor] = useState('#FF00FF');
  const [addingMember, setAddingMember] = useState(false);

  // Token Rotation State
  const [crewTokenInput, setCrewTokenInput] = useState('');
  const [adminTokenInput, setAdminTokenInput] = useState('');
  const [tokenNotice, setTokenNotice] = useState<string | null>(null);
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [rotatingRole, setRotatingRole] = useState<'crew' | 'admin' | null>(null);

  // Carousel Slides Draft State
  const [draftSlides, setDraftSlides] = useState<LookbookArrangement[]>(slides);
  const [savingSlides, setSavingSlides] = useState(false);
  const [slideNotice, setSlideNotice] = useState<string | null>(null);
  const [slideError, setSlideError] = useState<string | null>(null);

  useEffect(() => {
    setDraftSlides(slides);
  }, [slides]);

  const handleAddMemberSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setAddingMember(true);
    try {
      await onAddMember({
        name: newName.trim(),
        email: newEmail.trim() || undefined,
        role: newRole,
        closerColorHex: newColor,
      });
      setNewName('');
      setNewEmail('');
      setNewRole('crew');
    } finally {
      setAddingMember(false);
    }
  };

  const handleRotate = async (role: 'crew' | 'admin') => {
    setTokenNotice(null);
    setTokenError(null);
    const val = role === 'crew' ? crewTokenInput : adminTokenInput;
    if (val.length < 4 || val.length > 64) {
      setTokenError(
        lang === 'id'
          ? 'Token baru harus 4–64 karakter (huruf besar/kecil sensitif).'
          : 'New token must be 4–64 characters (case-sensitive).'
      );
      return;
    }
    setRotatingRole(role);
    try {
      await onRotateToken(role, val);
      if (role === 'crew') setCrewTokenInput('');
      else setAdminTokenInput('');
      setTokenNotice(
        lang === 'id'
          ? `Access Token ${role === 'admin' ? 'Admin' : 'Crew'} berhasil diperbarui.`
          : `${role === 'admin' ? 'Admin' : 'Crew'} Access Token updated successfully.`
      );
    } catch (err) {
      setTokenError(err instanceof Error ? err.message : 'Failed to rotate token.');
    } finally {
      setRotatingRole(null);
    }
  };

  const handleSlideImageUpload = (slideId: string, e: ChangeEvent<HTMLInputElement>) => {
    setSlideError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_IMAGE_MIME.has(file.type)) {
      setSlideError(
        lang === 'id'
          ? 'Format gambar harus PNG, JPEG, atau WebP.'
          : 'Image must be PNG, JPEG, or WebP.'
      );
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setSlideError(
        lang === 'id'
          ? 'Ukuran foto terlalu besar (maksimal 3.5 MB).'
          : 'Image is too large (max 3.5 MB).'
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : null;
      if (result) {
        setDraftSlides((prev) =>
          prev.map((s) => (s.id === slideId ? { ...s, imageUrl: result } : s))
        );
      }
    };
    reader.readAsDataURL(file);
    e.currentTarget.value = '';
  };

  const handleAddSlide = () => {
    const newSlide: LookbookArrangement = {
      id: `arr-${Date.now().toString(36)}`,
      title: lang === 'id' ? 'Konsep Dekor Baru' : 'New Decor Concept',
      zone: 'Private Dining',
      seasonNote: 'Yabes Atelier Signature',
      imageUrl: draftSlides[0]?.imageUrl || '',
      linenSpec: 'Runner Satin Silk & Taplak Ivory',
      vesselSpec: 'Vas Keramik Matte & Candle Holder Kuningan',
      stemRecipe: ['Garden Rose', 'Iceland Poppy', 'Eucalyptus'],
      candleCount: 8,
      tableCapacity: '10 Tamu',
      updatedAt: new Date().toISOString(),
    };
    setDraftSlides((prev) => [...prev, newSlide]);
  };

  const handleSaveCarousel = async () => {
    setSlideNotice(null);
    setSlideError(null);
    setSavingSlides(true);
    try {
      await onSaveSlides(draftSlides);
      setSlideNotice(
        lang === 'id'
          ? 'Foto dan detail Carousel Lookbook berhasil disimpan.'
          : 'Lookbook Carousel photos & specs saved.'
      );
    } catch (err) {
      setSlideError(err instanceof Error ? err.message : 'Failed to save carousel slides.');
    } finally {
      setSavingSlides(false);
    }
  };

  return (
    <section className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 space-y-6">
      <div>
        <p className="text-xs font-medium text-[#C43C32]">{t.admin.kicker}</p>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#1A1916] mt-0.5">
          {t.admin.title}
        </h1>
        <p className="text-xs sm:text-sm text-[#524E46] mt-1 max-w-2xl">{t.admin.desc}</p>
      </div>

      {/* HIDDEN DEVELOPER CONTROL PANEL (Only rendered when role === 'developer') */}
      {isDeveloper && (
        <div className="bg-[#FAF0EE] border border-[#C43C32]/30 rounded-2xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#C43C32]" />
              <h2 className="text-sm font-semibold text-[#1A1916]">
                Developer Mode Controls (Hidden from Crew &amp; Admin)
              </h2>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-[#524E46]">Simulate View:</span>
              {(['developer', 'admin', 'crew'] as const).map((r) => {
                const active = (previewRole ?? 'developer') === r;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setPreviewRole(r === 'developer' ? null : r)}
                    className={`px-3 py-1 rounded-lg font-medium capitalize cursor-pointer ${
                      active
                        ? 'bg-[#1A1916] text-[#FAF8F4]'
                        : 'bg-white border border-[#1A1916]/15 text-[#1A1916]'
                    }`}
                  >
                    {r}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono tabular-nums pt-1">
            <div className="bg-white/80 rounded-xl px-3 py-2 border border-[#1A1916]/10">
              <span className="text-[#635E54] block font-sans">Monthly Deals</span>
              <span className="text-base font-semibold text-[#1A1916]">{stats.dealsCount}</span>
            </div>
            <div className="bg-white/80 rounded-xl px-3 py-2 border border-[#1A1916]/10">
              <span className="text-[#635E54] block font-sans">Rundowns</span>
              <span className="text-base font-semibold text-[#1A1916]">{stats.rundownsCount}</span>
            </div>
            <div className="bg-white/80 rounded-xl px-3 py-2 border border-[#1A1916]/10">
              <span className="text-[#635E54] block font-sans">Decor Briefs</span>
              <span className="text-base font-semibold text-[#1A1916]">{stats.briefsCount}</span>
            </div>
            <div className="bg-white/80 rounded-xl px-3 py-2 border border-[#1A1916]/10">
              <span className="text-[#635E54] block font-sans">Gudang Slots</span>
              <span className="text-base font-semibold text-[#1A1916]">{stats.gudangSlotsCount}</span>
            </div>
          </div>
        </div>
      )}

      {/* TOP GRID: TEAM ROSTER + TOKEN ROTATION */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Team Closers & Admin Privileges Roster */}
        <div className="lg:col-span-7 bg-white border border-[#1A1916]/12 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#C43C32]" />
              <h2 className="font-serif text-xl font-semibold text-[#1A1916]">
                {t.admin.rosterTitle}
              </h2>
            </div>
            <span className="text-xs font-mono text-[#635E54]">{members.length} members</span>
          </div>

          <div className="divide-y divide-[#1A1916]/8 border border-[#1A1916]/10 rounded-xl overflow-hidden">
            {members.map((member) => (
              <div
                key={member.id}
                className="p-3.5 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <label className="relative shrink-0 cursor-pointer" title="Warna Rekap Closer">
                    <input
                      type="color"
                      value={member.closerColorHex}
                      onChange={(e) =>
                        void onUpdateMember(member.id, { closerColorHex: e.target.value })
                      }
                      aria-label={`Closer color for ${member.name}`}
                      className="w-9 h-9 rounded-lg border border-black/15 cursor-pointer bg-transparent p-0.5"
                    />
                  </label>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#1A1916] truncate">
                        {member.name}
                      </span>
                      <span
                        className={`text-[11px] font-medium px-2 py-0.5 rounded-md ${
                          member.role === 'admin'
                            ? 'bg-[#1A1916] text-[#FAF8F4]'
                            : 'bg-[#EFECE4] text-[#524E46]'
                        }`}
                      >
                        {member.role === 'admin' ? 'Admin' : 'Crew'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#635E54] truncate">
                      {member.email || (lang === 'id' ? 'Login via Access Token' : 'Token access only')}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      void onUpdateMember(member.id, {
                        role: member.role === 'admin' ? 'crew' : 'admin',
                      })
                    }
                    className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                      member.role === 'admin'
                        ? 'border-[#1A1916]/15 bg-[#FAF8F4] text-[#524E46] hover:text-[#1A1916]'
                        : 'border-[#1A1916] bg-[#1A1916] text-[#FAF8F4] hover:bg-[#C43C32] hover:border-[#C43C32]'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5" />
                    {member.role === 'admin' ? t.admin.revokeAdmin : t.admin.grantAdmin}
                  </button>

                  {members.length > 1 && (
                    <button
                      type="button"
                      onClick={() => void onDeleteMember(member.id)}
                      aria-label={`Remove ${member.name}`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#B42F25] hover:bg-[#B42F25]/10 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Add Member Form */}
          <form
            onSubmit={handleAddMemberSubmit}
            className="pt-3 border-t border-[#1A1916]/10 space-y-3"
          >
            <p className="text-xs font-semibold text-[#1A1916] flex items-center gap-1.5">
              <UserPlus className="w-3.5 h-3.5 text-[#C43C32]" />
              {t.admin.addMember}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={lang === 'id' ? 'Nama Crew / Admin' : 'Member name'}
                className="sm:col-span-4 min-h-[40px] px-3 py-2 rounded-xl bg-[#FAF8F4] border border-[#1A1916]/12 text-xs"
              />
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="Email Google (opsional)"
                className="sm:col-span-4 min-h-[40px] px-3 py-2 rounded-xl bg-[#FAF8F4] border border-[#1A1916]/12 text-xs"
              />
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as 'crew' | 'admin')}
                className="sm:col-span-2 min-h-[40px] px-2.5 py-2 rounded-xl bg-[#FAF8F4] border border-[#1A1916]/12 text-xs"
              >
                <option value="crew">Crew</option>
                <option value="admin">Admin</option>
              </select>
              <div className="sm:col-span-2 flex items-center gap-2">
                <input
                  type="color"
                  value={newColor}
                  onChange={(e) => setNewColor(e.target.value)}
                  title="Warna closer Rekap"
                  className="w-10 h-10 rounded-xl border border-[#1A1916]/15 bg-transparent cursor-pointer"
                />
                <button
                  type="submit"
                  disabled={addingMember || !newName.trim()}
                  className="flex-1 min-h-[40px] inline-flex items-center justify-center rounded-xl bg-[#1A1916] hover:bg-[#C43C32] text-[#FAF8F4] text-xs font-medium cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          </form>
        </div>

        {/* Access Token Rotation Card */}
        <div className="lg:col-span-5 bg-white border border-[#1A1916]/12 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#C43C32]" />
            <h2 className="font-serif text-xl font-semibold text-[#1A1916]">
              {t.admin.tokenTitle}
            </h2>
          </div>
          <p className="text-xs text-[#524E46] leading-relaxed">
            {lang === 'id'
              ? 'Semua Access Token bersifat case-sensitive dan disimpan terenkripsi di server. Mengganti token akan otomatis menonaktifkan sesi token lama.'
              : 'All Access Tokens are strictly case-sensitive and hashed server-side. Rotating a token invalidates older token sessions.'}
          </p>

          <div className="space-y-3">
            <div className="p-3.5 rounded-xl bg-[#FAF8F4] border border-[#1A1916]/10 space-y-2">
              <label className="block text-xs font-medium text-[#1A1916]">
                {t.admin.rotateCrewToken}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="password"
                  value={crewTokenInput}
                  onChange={(e) => setCrewTokenInput(e.target.value)}
                  placeholder={t.admin.newTokenPlaceholder}
                  className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-white border border-[#1A1916]/12 text-xs font-mono"
                />
                <button
                  type="button"
                  disabled={rotatingRole === 'crew' || !crewTokenInput}
                  onClick={() => void handleRotate('crew')}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#1A1916] hover:bg-[#C43C32] text-[#FAF8F4] text-xs font-medium cursor-pointer disabled:opacity-50"
                >
                  {t.admin.saveToken}
                </button>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#FAF8F4] border border-[#1A1916]/10 space-y-2">
              <label className="block text-xs font-medium text-[#1A1916]">
                {t.admin.rotateAdminToken}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="password"
                  value={adminTokenInput}
                  onChange={(e) => setAdminTokenInput(e.target.value)}
                  placeholder={t.admin.newTokenPlaceholder}
                  className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-white border border-[#1A1916]/12 text-xs font-mono"
                />
                <button
                  type="button"
                  disabled={rotatingRole === 'admin' || !adminTokenInput}
                  onClick={() => void handleRotate('admin')}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#1A1916] hover:bg-[#C43C32] text-[#FAF8F4] text-xs font-medium cursor-pointer disabled:opacity-50"
                >
                  {t.admin.saveToken}
                </button>
              </div>
            </div>

            {tokenNotice && (
              <p className="text-xs text-[#2F5D3A] bg-[#E8F4EB] border border-[#2F5D3A]/20 rounded-xl px-3 py-2 flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 shrink-0" />
                {tokenNotice}
              </p>
            )}
            {tokenError && (
              <p className="text-xs text-[#B42F25] bg-[#FAF0EE] border border-[#B42F25]/25 rounded-xl px-3 py-2">
                {tokenError}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* LOOKBOOK CAROUSEL PHOTO MANAGER */}
      <div className="bg-white border border-[#1A1916]/12 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ImagePlus className="w-4 h-4 text-[#C43C32]" />
            <h2 className="font-serif text-xl font-semibold text-[#1A1916]">
              {t.admin.carouselTitle}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleAddSlide}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#EFECE4] border border-[#1A1916]/15 text-xs font-medium text-[#1A1916] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {lang === 'id' ? 'Tambah Slide' : 'Add Slide'}
            </button>
            <button
              type="button"
              disabled={savingSlides}
              onClick={() => void handleSaveCarousel()}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1A1916] hover:bg-[#C43C32] text-[#FAF8F4] text-xs font-medium cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {savingSlides
                ? '...'
                : lang === 'id'
                  ? 'Simpan Carousel'
                  : 'Save Carousel'}
            </button>
          </div>
        </div>

        {slideNotice && (
          <p className="text-xs text-[#2F5D3A] bg-[#E8F4EB] border border-[#2F5D3A]/20 rounded-xl px-3 py-2">
            {slideNotice}
          </p>
        )}
        {slideError && (
          <p className="text-xs text-[#B42F25] bg-[#FAF0EE] border border-[#B42F25]/25 rounded-xl px-3 py-2">
            {slideError}
          </p>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {draftSlides.map((slide, idx) => (
            <div
              key={slide.id}
              className="border border-[#1A1916]/12 rounded-2xl p-4 bg-[#FAF8F4] space-y-3"
            >
              <div className="flex items-start gap-3">
                <div className="w-28 h-24 rounded-xl overflow-hidden bg-[#E7E2D8] border border-[#1A1916]/12 shrink-0">
                  {slide.imageUrl ? (
                    <img
                      src={slide.imageUrl}
                      alt={slide.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : null}
                </div>

                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-[#635E54]">
                      Slide {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#1A1916]/15 text-[11px] font-medium text-[#1A1916] cursor-pointer hover:bg-[#EFECE4]">
                        <ImagePlus className="w-3 h-3 text-[#C43C32]" />
                        {lang === 'id' ? 'Ganti Foto' : 'Replace Photo'}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={(e) => handleSlideImageUpload(slide.id, e)}
                          className="sr-only"
                        />
                      </label>
                      {draftSlides.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setDraftSlides((prev) => prev.filter((s) => s.id !== slide.id))
                          }
                          aria-label={`Delete slide ${slide.title}`}
                          className="p-1.5 rounded-lg text-[#B42F25] hover:bg-[#B42F25]/10 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <input
                    type="text"
                    value={slide.title}
                    onChange={(e) =>
                      setDraftSlides((prev) =>
                        prev.map((s) => (s.id === slide.id ? { ...s, title: e.target.value } : s))
                      )
                    }
                    placeholder="Judul Slide"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#1A1916]/12 text-xs font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <input
                  type="text"
                  value={slide.zone}
                  onChange={(e) =>
                    setDraftSlides((prev) =>
                      prev.map((s) => (s.id === slide.id ? { ...s, zone: e.target.value } : s))
                    )
                  }
                  placeholder="Tema / Lokasi"
                  className="px-2.5 py-1.5 rounded-lg bg-white border border-[#1A1916]/12"
                />
                <input
                  type="text"
                  value={slide.tableCapacity}
                  onChange={(e) =>
                    setDraftSlides((prev) =>
                      prev.map((s) =>
                        s.id === slide.id ? { ...s, tableCapacity: e.target.value } : s
                      )
                    )
                  }
                  placeholder="Kapasitas / Durasi"
                  className="px-2.5 py-1.5 rounded-lg bg-white border border-[#1A1916]/12"
                />
              </div>

              <input
                type="url"
                value={slide.imageUrl.startsWith('data:') ? '' : slide.imageUrl}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val.trim()) {
                    setDraftSlides((prev) =>
                      prev.map((s) => (s.id === slide.id ? { ...s, imageUrl: val } : s))
                    );
                  }
                }}
                placeholder={
                  slide.imageUrl.startsWith('data:')
                    ? lang === 'id'
                      ? 'Foto terunggah (tersimpan di slide) atau tempel URL https://'
                      : 'Uploaded image attached (or paste https:// URL)'
                    : 'https://... (URL foto carousel)'
                }
                className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#1A1916]/12 text-xs font-mono"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <input
                  type="text"
                  value={slide.linenSpec}
                  onChange={(e) =>
                    setDraftSlides((prev) =>
                      prev.map((s) =>
                        s.id === slide.id ? { ...s, linenSpec: e.target.value } : s
                      )
                    )
                  }
                  placeholder="Spesifikasi Linen / Runner"
                  className="px-2.5 py-1.5 rounded-lg bg-white border border-[#1A1916]/12"
                />
                <input
                  type="text"
                  value={slide.vesselSpec}
                  onChange={(e) =>
                    setDraftSlides((prev) =>
                      prev.map((s) =>
                        s.id === slide.id ? { ...s, vesselSpec: e.target.value } : s
                      )
                    )
                  }
                  placeholder="Vas & Properti"
                  className="px-2.5 py-1.5 rounded-lg bg-white border border-[#1A1916]/12"
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

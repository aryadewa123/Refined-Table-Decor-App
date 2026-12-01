import { useState } from 'react';
import {
  Box,
  Calendar,
  FileSpreadsheet,
  FileText,
  Home,
  ListChecks,
  LogOut,
  Menu,
  Package,
  Shield,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useAtelierSession } from '../context/AtelierSessionContext';
import { useLanguage } from '../context/LanguageContext';
import type { AtelierPage } from '../types';

interface FloatingNavShellProps {
  activePage: AtelierPage;
  onSelectPage: (page: AtelierPage) => void;
}

export function FloatingNavShell({ activePage, onSelectPage }: FloatingNavShellProps) {
  const { session, effectiveRole, previewRole, setPreviewRole, isAdmin, isDeveloper, signOutSession } =
    useAtelierSession();
  const { lang, setLang, t } = useLanguage();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const navItems: Array<{ id: AtelierPage; label: string; icon: typeof Home; adminOnly?: boolean }> = [
    { id: 'home', label: t.nav.home, icon: Home },
    { id: 'calendar', label: t.nav.calendar, icon: Calendar },
    { id: 'brief', label: t.nav.brief, icon: FileText },
    { id: 'rundown', label: t.nav.rundown, icon: ListChecks },
    { id: 'rekap', label: t.nav.rekap, icon: FileSpreadsheet },
    { id: 'gudang', label: t.nav.gudang, icon: Package },
    { id: 'studio3d', label: t.nav.studio3d, icon: Box },
    ...(isAdmin ? [{ id: 'admin' as AtelierPage, label: t.nav.admin, icon: Shield, adminOnly: true }] : []),
  ];

  const mobilePrimary: Array<{ id: AtelierPage; label: string; icon: typeof Home }> = [
    { id: 'home', label: t.nav.home, icon: Home },
    { id: 'calendar', label: t.nav.calendar, icon: Calendar },
    { id: 'rekap', label: t.nav.rekap, icon: FileSpreadsheet },
    { id: 'gudang', label: t.nav.gudang, icon: Package },
  ];

  const handleNavClick = (page: AtelierPage) => {
    onSelectPage(page);
    setMobileDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      {/* DESKTOP FLOATING TOP BAR (>= 1024px) */}
      <header className="hidden lg:block sticky top-3 z-40 px-6 pointer-events-none print:hidden">
        <div className="max-w-[1260px] mx-auto pointer-events-auto rounded-2xl bg-white/88 backdrop-blur-md border border-[#1A1916]/12 shadow-[0_8px_30px_rgba(26,25,22,0.06)] px-5 h-14 flex items-center justify-between gap-4">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className="font-serif text-xl font-semibold tracking-tight text-[#1A1916] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Yabes Atelier
          </button>

          {/* Zone 2: Floating Nav Links */}
          <nav aria-label="Primary navigation" className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {navItems.map((item) => {
              const active = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`px-3 py-1.5 rounded-xl text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1A1916] text-[#FAF8F4]'
                      : 'text-[#524E46] hover:text-[#1A1916] hover:bg-[#F2EFE8]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Language Switch & Session Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center bg-[#F2EFE8] rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setLang('id')}
                className={`px-2 py-1 text-[11px] font-medium rounded-md cursor-pointer ${
                  lang === 'id' ? 'bg-white text-[#1A1916] shadow-xs' : 'text-[#635E54]'
                }`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2 py-1 text-[11px] font-medium rounded-md cursor-pointer ${
                  lang === 'en' ? 'bg-white text-[#1A1916] shadow-xs' : 'text-[#635E54]'
                }`}
              >
                EN
              </button>
            </div>

            {isDeveloper && (
              <div className="flex items-center gap-1 bg-[#FAF0EE] border border-[#C43C32]/25 rounded-lg px-2 py-1">
                <SlidersHorizontal className="w-3 h-3 text-[#C43C32]" />
                <select
                  aria-label="Developer role preview"
                  value={previewRole || 'developer'}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPreviewRole(val === 'developer' ? null : (val as 'crew' | 'admin'));
                  }}
                  className="bg-transparent text-[11px] font-medium text-[#1A1916] focus:outline-none cursor-pointer"
                >
                  <option value="developer">Dev</option>
                  <option value="admin">Preview Admin</option>
                  <option value="crew">Preview Crew</option>
                </select>
              </div>
            )}

            <button
              type="button"
              onClick={() => void signOutSession()}
              title={`${session?.operatorName || ''} (${effectiveRole})`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#1A1916]/12 bg-white hover:bg-[#EFECE4] text-xs font-medium text-[#1A1916] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="max-w-[92px] truncate">{session?.operatorName}</span>
              <LogOut className="w-3.5 h-3.5 text-[#635E54]" />
            </button>
          </div>
        </div>
      </header>

      {/* MOBILE COMPACT TOP BAR (< 1024px) — 52px height */}
      <header className="lg:hidden sticky top-0 z-30 h-[52px] bg-[#F7F5F0]/92 backdrop-blur-md border-b border-[#1A1916]/10 px-4 flex items-center justify-between gap-2 print:hidden">
        <button
          type="button"
          onClick={() => handleNavClick('home')}
          className="font-serif text-lg font-semibold text-[#1A1916] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Yabes Atelier
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex items-center bg-[#EFECE4] rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => setLang('id')}
              className={`px-2 py-1 text-[11px] font-medium rounded-md ${
                lang === 'id' ? 'bg-white text-[#1A1916]' : 'text-[#635E54]'
              }`}
            >
              ID
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-2 py-1 text-[11px] font-medium rounded-md ${
                lang === 'en' ? 'bg-white text-[#1A1916]' : 'text-[#635E54]'
              }`}
            >
              EN
            </button>
          </div>
          <button
            type="button"
            onClick={() => void signOutSession()}
            aria-label={t.nav.signOut}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-[#1A1916]/12 bg-white text-[#1A1916]"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* MOBILE FLOATING BOTTOM THUMB DOCK (< 1024px) */}
      <nav
        aria-label="Mobile thumb navigation"
        className="lg:hidden fixed bottom-2 left-2 right-2 z-40 h-[60px] rounded-2xl bg-white/94 backdrop-blur-md border border-[#1A1916]/12 shadow-[0_10px_28px_rgba(26,25,22,0.12)] grid grid-cols-5 items-center px-1 print:hidden"
      >
        {mobilePrimary.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`min-h-[46px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
                active ? 'text-[#C43C32]' : 'text-[#524E46]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-medium leading-none truncate max-w-[64px]">
                {item.label}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setMobileDrawerOpen((prev) => !prev)}
          className={`min-h-[46px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
            ['brief', 'rundown', 'studio3d', 'admin'].includes(activePage) || mobileDrawerOpen
              ? 'text-[#C43C32]'
              : 'text-[#524E46]'
          }`}
        >
          {mobileDrawerOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          <span className="text-[10px] font-medium leading-none">{t.nav.more}</span>
        </button>
      </nav>

      {/* Mobile Secondary Floor Sheet (Brief, Rundown, 3D Studio, Admin / Dev) */}
      {mobileDrawerOpen && (
        <div
          onClick={() => setMobileDrawerOpen(false)}
          className="lg:hidden fixed inset-0 z-30 bg-black/40 backdrop-blur-xs flex items-end pb-20 px-3 print:hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-3xl bg-[#FAF8F4] border border-[#1A1916]/12 p-4 shadow-xl space-y-2"
          >
            <div className="w-10 h-1 bg-[#1A1916]/20 rounded-full mx-auto mb-2" />
            <div className="grid grid-cols-2 gap-2">
              {navItems
                .filter((item) => !mobilePrimary.some((m) => m.id === item.id))
                .map((item) => {
                  const Icon = item.icon;
                  const active = activePage === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      className={`min-h-[48px] flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-left text-xs font-medium ${
                        active
                          ? 'bg-[#1A1916] text-[#FAF8F4] border-[#1A1916]'
                          : 'bg-white text-[#1A1916] border-[#1A1916]/12'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
            </div>

            {isDeveloper && (
              <div className="pt-2 border-t border-[#1A1916]/10 flex items-center justify-between text-xs">
                <span className="text-[#635E54]">Preview Mode</span>
                <select
                  value={previewRole || 'developer'}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPreviewRole(val === 'developer' ? null : (val as 'crew' | 'admin'));
                  }}
                  className="bg-white border border-[#1A1916]/15 rounded-lg px-2.5 py-1.5 text-xs"
                >
                  <option value="developer">Developer</option>
                  <option value="admin">Admin</option>
                  <option value="crew">Crew</option>
                </select>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

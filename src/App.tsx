import { useCallback, useEffect, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { ArrowLeft, FileText } from 'lucide-react';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import {
  INITIAL_DECOR_BRIEFS,
  INITIAL_MONTHLY_DEALS,
  INITIAL_RUNDOWNS,
  INITIAL_TEAM_CLOSERS,
  LOOKBOOK_ARRANGEMENTS,
} from './data/decorData';
import { INITIAL_GUDANG_SLOTS } from './data/gudangData';
import type {
  AtelierPage,
  EventDecorBrief,
  EventRundown,
  GeneratedDecorAssetSpec,
  GudangSlot,
  LookbookArrangement,
  MonthlyDealRecap,
  TeamCloserMember,
} from './types';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { AtelierSessionProvider, useAtelierSession } from './context/AtelierSessionContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { BotanicalLoginGate } from './components/BotanicalLoginGate';
import { FloatingNavShell } from './components/FloatingNavShell';
import { HomeWorkspaceView } from './components/HomeWorkspaceView';
import { ZoneFreeCalendarView } from './components/ZoneFreeCalendarView';
import { DecorBriefView } from './components/DecorBriefView';
import { RundownView } from './components/RundownView';
import { MonthlyRekapView } from './components/MonthlyRekapView';
import { GudangInventoryHub } from './components/GudangInventoryHub';
import { ThreeCenterpieceStage } from './components/ThreeCenterpieceStage';
import { AdminGovernanceView } from './components/AdminGovernanceView';
import { BotanicalToast, BotanicalToastStack } from './components/BotanicalToastStack';
import { db, handleFirestoreError, OperationType, sanitizeId, sanitizePropForFirestore } from './lib/firebase';

function YabesWorkspaceShell() {
  const { session, isAdmin, getSessionHeaders } = useAtelierSession();
  const { user, getAuthHeaders } = useAuth();
  const { lang } = useLanguage();

  const [activePage, setActivePage] = useState<AtelierPage>('home');
  const [teamMembers, setTeamMembers] = useState<TeamCloserMember[]>(INITIAL_TEAM_CLOSERS);
  const [carouselSlides, setCarouselSlides] = useState<LookbookArrangement[]>(LOOKBOOK_ARRANGEMENTS);
  const [monthlyDeals, setMonthlyDeals] = useState<MonthlyDealRecap[]>(INITIAL_MONTHLY_DEALS);
  const [rundowns, setRundowns] = useState<EventRundown[]>(INITIAL_RUNDOWNS);
  const [briefs, setBriefs] = useState<EventDecorBrief[]>(INITIAL_DECOR_BRIEFS);
  const [gudangSlots, setGudangSlots] = useState<GudangSlot[]>(INITIAL_GUDANG_SLOTS);
  const [persistedAssets, setPersistedAssets] = useState<GeneratedDecorAssetSpec[]>([]);

  const [selectedBriefId, setSelectedBriefId] = useState<string | undefined>(INITIAL_DECOR_BRIEFS[0]?.id);
  const [selectedRundownId, setSelectedRundownId] = useState<string | undefined>(INITIAL_RUNDOWNS[0]?.id);
  const [selectedRekapMonthKey, setSelectedRekapMonthKey] = useState<string>('2026-08');
  const [latestStudioSnapshot, setLatestStudioSnapshot] = useState<string | null>(null);
  const [, setSandboxOpen] = useState(false);

  const [toasts, setToasts] = useState<BotanicalToast[]>([]);
  const toastTimersRef = useRef<Map<string, number>>(new Map());

  const dismissToast = useCallback((id: string) => {
    const timer = toastTimersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
    };
  }, []);

  const pushToast = useCallback(
    (kicker: string, title: string, subtitle: string) => {
      const durationMs = 4200;
      const toastId = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [{ id: toastId, kicker, title, subtitle, durationMs }, ...prev].slice(0, 3));
      const timer = window.setTimeout(() => dismissToast(toastId), durationMs);
      toastTimersRef.current.set(toastId, timer);
    },
    [dismissToast]
  );

  // Redirect off Admin page if Developer switches into Crew preview
  useEffect(() => {
    if (activePage === 'admin' && !isAdmin) {
      setActivePage('home');
    }
  }, [activePage, isAdmin]);

  // Hydrate full Atelier workspace bundle upon successful Access Token / Google login
  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    const loadWorkspace = async () => {
      try {
        const res = await fetch('/api/workspace-bundle', {
          headers: getSessionHeaders(),
        });
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled) return;
        if (Array.isArray(data.teamMembers) && data.teamMembers.length > 0) {
          setTeamMembers(data.teamMembers);
        }
        if (Array.isArray(data.carouselSlides) && data.carouselSlides.length > 0) {
          setCarouselSlides(data.carouselSlides);
        } else {
          setCarouselSlides(LOOKBOOK_ARRANGEMENTS);
        }
        if (Array.isArray(data.monthlyDeals) && data.monthlyDeals.length > 0) {
          setMonthlyDeals(data.monthlyDeals);
        }
        if (Array.isArray(data.rundowns) && data.rundowns.length > 0) {
          setRundowns(data.rundowns);
        }
        if (Array.isArray(data.briefs) && data.briefs.length > 0) {
          const fallbackById = new Map(
            INITIAL_DECOR_BRIEFS.map((b) => [b.id, b.attachedSnapshotUrl])
          );
          setBriefs(
            (data.briefs as EventDecorBrief[]).map((b) => ({
              ...b,
              attachedSnapshotUrl: b.attachedSnapshotUrl || fallbackById.get(b.id),
            }))
          );
        }
        if (Array.isArray(data.gudangSlots) && data.gudangSlots.length > 0) {
          setGudangSlots(data.gudangSlots);
        }
      } catch (err) {
        console.error('Failed to load atelier workspace bundle:', err);
      }
    };
    void loadWorkspace();
    return () => {
      cancelled = true;
    };
  }, [session, getSessionHeaders]);

  // Optional 3D custom props persistence when Firebase user is also present
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const loadProps = async () => {
      try {
        const headers = await getAuthHeaders();
        const res = await fetch('/api/props', { headers });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (Array.isArray(data.props)) {
          setPersistedAssets(data.props);
        }
      } catch {
        // Non-blocking
      }
    };
    void loadProps();
    return () => {
      cancelled = true;
    };
  }, [user, getAuthHeaders]);

  const handleSaveCustomAsset = useCallback(
    async (asset: GeneratedDecorAssetSpec) => {
      setPersistedAssets((prev) => {
        const exists = prev.some((a) => a.id === asset.id);
        return exists ? prev.map((a) => (a.id === asset.id ? asset : a)) : [...prev, asset];
      });
      if (!user) return;
      try {
        const headers = await getAuthHeaders();
        await fetch(`/api/props/${encodeURIComponent(asset.id)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify({ prop: asset }),
        });
      } catch {
        // Ignore SQL sync errors if offline
      }
      const payload = sanitizePropForFirestore(user.uid, asset);
      const propPath = `users/${user.uid}/props/${payload.id}`;
      const propRef = doc(db, 'users', user.uid, 'props', payload.id);
      try {
        const snap = await getDoc(propRef);
        if (!snap.exists()) {
          await setDoc(propRef, {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(propRef, {
            positionX: payload.positionX,
            positionZ: payload.positionZ,
            rotationY: payload.rotationY,
            scaleFactor: payload.scaleFactor,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, propPath);
      }
    },
    [user, getAuthHeaders]
  );

  const handleRemoveCustomAsset = useCallback(
    async (assetId: string) => {
      setPersistedAssets((prev) => prev.filter((a) => a.id !== assetId));
      if (!user) return;
      try {
        const headers = await getAuthHeaders();
        await fetch(`/api/props/${encodeURIComponent(assetId)}`, {
          method: 'DELETE',
          headers,
        });
      } catch {
        // Ignore
      }
      const safeId = sanitizeId(assetId, 'prop');
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'props', safeId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/props/${safeId}`);
      }
    },
    [user, getAuthHeaders]
  );

  // Deal handlers
  const handleSaveDeal = async (deal: MonthlyDealRecap, isNew: boolean) => {
    const url = isNew ? '/api/deals-monthly' : `/api/deals-monthly/${encodeURIComponent(deal.id)}`;
    const res = await fetch(url, {
      method: isNew ? 'POST' : 'PUT',
      headers: { 'Content-Type': 'application/json', ...getSessionHeaders() },
      body: JSON.stringify(deal),
    });
    const data = await res.json();
    if (!res.ok) {
      pushToast('Error', deal.clientName, data?.error || 'Failed to save deal.');
      return;
    }
    if (Array.isArray(data.monthlyDeals)) {
      setMonthlyDeals(data.monthlyDeals);
    }
    pushToast('Rekap Deal', deal.clientName, `${deal.jenisDecor} · ${deal.status}`);
  };

  const handleDeleteDeal = async (dealId: string) => {
    const res = await fetch(`/api/deals-monthly/${encodeURIComponent(dealId)}`, {
      method: 'DELETE',
      headers: getSessionHeaders(),
    });
    const data = await res.json();
    if (res.ok && Array.isArray(data.monthlyDeals)) {
      setMonthlyDeals(data.monthlyDeals);
      pushToast('Rekap Deal', lang === 'id' ? 'Deal dihapus' : 'Deal removed', dealId);
    }
  };

  // Brief & Rundown save handlers
  const handleSaveBrief = async (brief: EventDecorBrief) => {
    const res = await fetch(`/api/briefs/${encodeURIComponent(brief.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getSessionHeaders() },
      body: JSON.stringify(brief),
    });
    const data = await res.json();
    if (!res.ok) {
      pushToast('Error', brief.clientName, data?.error || 'Failed to save brief.');
      return;
    }
    if (Array.isArray(data.briefs)) {
      setBriefs(data.briefs);
    }
    setSelectedBriefId(brief.id);
    pushToast('Decor Brief', brief.eventTitle, lang === 'id' ? 'Tersimpan' : 'Saved');
  };

  const handleSaveRundown = async (rundown: EventRundown) => {
    const res = await fetch(`/api/rundowns/${encodeURIComponent(rundown.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getSessionHeaders() },
      body: JSON.stringify(rundown),
    });
    const data = await res.json();
    if (!res.ok) {
      pushToast('Error', rundown.eventTitle, data?.error || 'Failed to save rundown.');
      return;
    }
    if (Array.isArray(data.rundowns)) {
      setRundowns(data.rundowns);
    }
    setSelectedRundownId(rundown.id);
    pushToast('Rundown', rundown.eventTitle, `${rundown.rows.length} rows`);
  };

  const handleSaveGudangSlots = async (nextSlots: GudangSlot[]) => {
    setGudangSlots(nextSlots);
    const res = await fetch('/api/gudang-slots', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getSessionHeaders() },
      body: JSON.stringify({ slots: nextSlots }),
    });
    const data = await res.json();
    if (res.ok && Array.isArray(data.gudangSlots)) {
      setGudangSlots(data.gudangSlots);
    }
  };

  // Cross-page navigation helpers (Calendar / Rekap -> Brief / Rundown)
  const openBriefForDeal = async (deal: MonthlyDealRecap) => {
    const existing = briefs.find((b) => b.linkedDealId === deal.id);
    if (existing) {
      setSelectedBriefId(existing.id);
      setActivePage('brief');
      return;
    }
    const created: EventDecorBrief = {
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
      crewInstructions: 'Tiba 2 jam sebelum acara untuk loading, instalasi, dan dokumentasi.',
      attachedSnapshotUrl: latestStudioSnapshot || undefined,
      updatedAt: new Date().toISOString(),
    };
    setBriefs((prev) => [...prev, created]);
    setSelectedBriefId(created.id);
    setActivePage('brief');
    await handleSaveBrief(created);
  };

  const openRundownForDeal = async (deal: MonthlyDealRecap) => {
    const existing =
      rundowns.find((r) => r.linkedDealId === deal.id) ||
      rundowns.find((r) => r.eventTitle.toLowerCase().includes(deal.clientName.toLowerCase()));
    if (existing) {
      setSelectedRundownId(existing.id);
      setActivePage('rundown');
      return;
    }
    const created: EventRundown = {
      id: `rd-${deal.id}`,
      linkedDealId: deal.id,
      eventTitle: `RUNDOWN ${deal.clientName.toUpperCase()}`,
      subtitle: 'Waktu mulai: 19.00 WIB | Rundown fleksibel dan dapat disesuaikan dengan kondisi acara',
      accentHex: '#FF00FF',
      updatedAt: new Date().toISOString(),
      rows: [
        {
          id: `rr-${Date.now()}`,
          noLabel: '1',
          waktu: '19.00–19.15',
          durasi: '15 menit',
          agenda: 'Opening MC & Persiapan Tamu',
          pic: 'MC & Team Decor',
          catatan: `Lokasi: ${deal.tempat}`,
        },
      ],
    };
    setRundowns((prev) => [...prev, created]);
    setSelectedRundownId(created.id);
    setActivePage('rundown');
    await handleSaveRundown(created);
  };

  // Admin handlers
  const handleAddMember = async (member: {
    name: string;
    email?: string;
    role: 'crew' | 'admin';
    closerColorHex: string;
  }) => {
    const res = await fetch('/api/team-members', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getSessionHeaders() },
      body: JSON.stringify(member),
    });
    const data = await res.json();
    if (res.ok && Array.isArray(data.teamMembers)) {
      setTeamMembers(data.teamMembers);
      pushToast('Admin Roster', member.name, `Added as ${member.role}`);
    }
  };

  const handleUpdateMember = async (id: string, patch: Partial<TeamCloserMember>) => {
    const res = await fetch(`/api/team-members/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getSessionHeaders() },
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (res.ok && Array.isArray(data.teamMembers)) {
      setTeamMembers(data.teamMembers);
    }
  };

  const handleDeleteMember = async (id: string) => {
    const res = await fetch(`/api/team-members/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: getSessionHeaders(),
    });
    const data = await res.json();
    if (res.ok && Array.isArray(data.teamMembers)) {
      setTeamMembers(data.teamMembers);
    }
  };

  const handleRotateToken = async (targetRole: 'crew' | 'admin', newToken: string) => {
    const res = await fetch('/api/access/tokens', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getSessionHeaders() },
      body: JSON.stringify({ targetRole, newToken }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || 'Failed to rotate token.');
    }
    pushToast('Security', `Token ${targetRole.toUpperCase()}`, 'Rotated successfully');
  };

  const handleSaveSlides = async (nextSlides: LookbookArrangement[]) => {
    const res = await fetch('/api/carousel-slides', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getSessionHeaders() },
      body: JSON.stringify({ slides: nextSlides }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || 'Failed to save carousel slides.');
    }
    if (Array.isArray(data.carouselSlides)) {
      setCarouselSlides(data.carouselSlides);
      pushToast('Lookbook', 'Carousel Slides', `${data.carouselSlides.length} slides saved`);
    }
  };

  if (!session) {
    return <BotanicalLoginGate />;
  }

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-[#1A1916]">
      <FloatingNavShell activePage={activePage} onSelectPage={setActivePage} />

      <main className="pb-24 lg:pb-12">
        {activePage === 'home' && (
          <HomeWorkspaceView
            deals={monthlyDeals}
            gudangSlots={gudangSlots}
            slides={carouselSlides}
            onNavigate={setActivePage}
          />
        )}

        {activePage === 'calendar' && (
          <ZoneFreeCalendarView
            deals={monthlyDeals}
            members={teamMembers}
            rundowns={rundowns}
            onOpenBriefForDeal={(deal) => void openBriefForDeal(deal)}
            onOpenRundownForDeal={(deal) => void openRundownForDeal(deal)}
            onOpenRekapMonth={(monthKey) => {
              setSelectedRekapMonthKey(monthKey);
              setActivePage('rekap');
            }}
            onSaveDeal={handleSaveDeal}
            onDeleteDeal={handleDeleteDeal}
          />
        )}

        {activePage === 'brief' && (
          <DecorBriefView
            deals={monthlyDeals}
            briefs={briefs}
            activeBriefId={selectedBriefId}
            latestStudioSnapshot={latestStudioSnapshot}
            onSaveBrief={handleSaveBrief}
            onOpen3DStudio={() => setActivePage('studio3d')}
          />
        )}

        {activePage === 'rundown' && (
          <RundownView
            rundowns={rundowns}
            activeRundownId={selectedRundownId}
            onSaveRundown={handleSaveRundown}
          />
        )}

        {activePage === 'rekap' && (
          <MonthlyRekapView
            deals={monthlyDeals}
            members={teamMembers}
            initialMonthKey={selectedRekapMonthKey}
            onSaveDeal={handleSaveDeal}
            onDeleteDeal={handleDeleteDeal}
            onOpenBriefForDeal={(deal) => void openBriefForDeal(deal)}
          />
        )}

        {activePage === 'gudang' && (
          <GudangInventoryHub
            slots={gudangSlots}
            onSaveSlots={handleSaveGudangSlots}
          />
        )}

        {activePage === 'studio3d' && (
          <section className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#C43C32]">3D Table Sandbox</p>
                <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#1A1916] mt-0.5">
                  {lang === 'id'
                    ? 'Simulasi Meja 3D & Lampiran Decor Brief'
                    : 'Interactive 3D Table & Brief Studio'}
                </h1>
              </div>

              <div className="flex items-center gap-2">
                {latestStudioSnapshot && (
                  <button
                    type="button"
                    onClick={() => setActivePage('brief')}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C43C32] hover:bg-[#A62F26] text-white text-xs font-medium cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    {lang === 'id' ? 'Tempel di Decor Brief PDF' : 'Attach to Decor Brief PDF'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActivePage('home')}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#1A1916]/15 text-xs font-medium text-[#1A1916] cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  {lang === 'id' ? 'Kembali' : 'Back'}
                </button>
              </div>
            </div>

            <ThreeCenterpieceStage
              onSandboxOpenChange={setSandboxOpen}
              persistedAssets={persistedAssets}
              onSaveAsset={handleSaveCustomAsset}
              onRemoveAsset={handleRemoveCustomAsset}
              onCaptureBriefSnapshot={(url) => {
                setLatestStudioSnapshot(url);
                pushToast(
                  '3D Snapshot Ready',
                  lang === 'id' ? 'Visual Meja Tersimpan' : 'Studio Snapshot Captured',
                  lang === 'id'
                    ? 'Buka tab Decor Brief untuk menempelkan ke PDF.'
                    : 'Open Decor Brief to attach it to your PDF.'
                );
              }}
            />
          </section>
        )}

        {activePage === 'admin' && isAdmin && (
          <AdminGovernanceView
            members={teamMembers}
            slides={carouselSlides}
            stats={{
              dealsCount: monthlyDeals.length,
              rundownsCount: rundowns.length,
              briefsCount: briefs.length,
              gudangSlotsCount: gudangSlots.length,
            }}
            onAddMember={handleAddMember}
            onUpdateMember={handleUpdateMember}
            onDeleteMember={handleDeleteMember}
            onRotateToken={handleRotateToken}
            onSaveSlides={handleSaveSlides}
          />
        )}
      </main>

      <footer className="app-footer border-t border-[#1A1916]/10 py-6 bg-[#F2EFE8] print:hidden hidden lg:block">
        <div className="max-w-[1260px] mx-auto px-6 flex items-center justify-between text-xs text-[#635E54]">
          <span className="font-serif text-sm font-semibold text-[#1A1916]">
            Yabes Atelier · Operations &amp; Excel Suite
          </span>
          <span>
            {teamMembers.length} Team Closers · {gudangSlots.length} Slot Gudang
          </span>
        </div>
      </footer>

      <BotanicalToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <LanguageProvider>
          <AtelierSessionProvider>
            <MotionConfig reducedMotion="user">
              <YabesWorkspaceShell />
            </MotionConfig>
          </AtelierSessionProvider>
        </LanguageProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}

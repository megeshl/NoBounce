import React, { useEffect, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import {
  BookOpen,
  Building2,
  ClipboardList,
  LayoutDashboard,
  Play,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';

import { DemoBar } from '@/components/DemoBar';
import { AuditLogDrawer, PrivacyDrawer } from '@/components/Drawers';
import { JudgeGuideModal } from '@/components/JudgeGuideModal';
import { LogoMark } from '@/components/LogoMark';
import { formatSimClock, useNoBounceStore, type AppView } from '@/engine/store';
import { ControlRoomView } from '@/views/ControlRoomView';
import { CrewView } from '@/views/CrewView';
import { HospitalConsoleView } from '@/views/HospitalConsoleView';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) ?? '';

const NAV_ITEMS: { id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'control', label: 'Control Room', icon: LayoutDashboard },
  { id: 'crew', label: 'Crew App', icon: Smartphone },
  { id: 'hospital', label: 'Hospital Console', icon: Building2 },
];

export default function App() {
  const {
    activeView,
    setActiveView,
    simSec,
    tickClock,
    loadLiveRoutes,
    startDemo,
    demoActive,
    setJudgeGuideOpen,
    setAuditDrawerOpen,
    setPrivacyDrawerOpen,
    preAlerts,
  } = useNoBounceStore();

  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const pendingAlertCount = preAlerts.filter((a) => a.status === 'pending').length;

  useEffect(() => {
    const onQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  // Attempt live OSRM road geometry on initial mount (silently falls back to precomputed polylines)
  useEffect(() => {
    void loadLiveRoutes();
  }, [loadLiveRoutes]);

  // Single shared simulation clock tick across all three views
  useEffect(() => {
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const delta = Math.min(0.5, (now - last) / 1000);
      last = now;
      tickClock(delta);
    }, 100);
    return () => window.clearInterval(timer);
  }, [tickClock]);

  // Keyboard navigation for fast demo presentation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (e.key === '1') setActiveView('control');
      if (e.key === '2') setActiveView('crew');
      if (e.key === '3') setActiveView('hospital');
      if (e.key === 'Escape') {
        setJudgeGuideOpen(false);
        setAuditDrawerOpen(false);
        setPrivacyDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setActiveView, setJudgeGuideOpen, setAuditDrawerOpen, setPrivacyDrawerOpen]);

  const appShell = (
    <div className="min-h-screen flex flex-col bg-[#0B1220] text-slate-100">
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-[1000] shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      {/* Top command header */}
      <header className="sticky top-0 z-[500] bg-[#0B1220]/95 backdrop-blur-md border-b border-[#1C2A45]">
        <div className="max-w-[1440px] mx-auto px-4 lg:px-6 h-16 flex items-center justify-between gap-4">
          {/* Wordmark */}
          <div className="flex items-center gap-2.5 shrink-0">
            <LogoMark className="w-8 h-8" />
            <span className="text-lg font-bold tracking-tight text-white whitespace-nowrap">
              NoBounce
            </span>
          </div>

          {/* Three-view switcher */}
          <nav
            className="flex items-center gap-1 bg-[#0F182A] p-1 rounded-xl border border-[#1C2A45]"
            aria-label="Primary application views"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  className={`px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#1C2A45] text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{item.label}</span>
                  {item.id === 'hospital' && pendingAlertCount > 0 && (
                    <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-amber-400 text-[#0B1220] font-mono text-[10px] font-bold">
                      {pendingAlertCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right actions: sim clock, judge's guide, audit log, Play Demo */}
          <div className="flex items-center gap-2 shrink-0">
            <span
              className="hidden xl:inline-flex items-center font-mono text-xs text-slate-300 tabular-nums px-2.5 py-1.5 rounded-lg bg-[#0F182A] border border-[#1C2A45] whitespace-nowrap"
              title="Shared simulation clock (Mumbai IST, starting 6:30 pm peak)"
            >
              {formatSimClock(simSec)} IST
            </span>

            <button
              type="button"
              onClick={() => setJudgeGuideOpen(true)}
              className="min-h-[36px] px-2.5 sm:px-3 rounded-lg bg-[#0F182A] border border-[#293C5E] text-xs font-medium text-slate-200 hover:text-white hover:bg-[#1C2A45] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              title="Open one-slide scoring formula & worked example"
            >
              <BookOpen className="w-3.5 h-3.5 text-sky-300" />
              <span className="hidden md:inline">Judge’s guide</span>
            </button>

            <button
              type="button"
              onClick={() => setAuditDrawerOpen(true)}
              className="min-h-[36px] px-2.5 rounded-lg bg-[#0F182A] border border-[#293C5E] text-xs font-medium text-slate-200 hover:text-white hover:bg-[#1C2A45] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              title="Open audit log drawer"
            >
              <ClipboardList className="w-3.5 h-3.5 text-slate-300" />
              <span className="hidden lg:inline">Audit</span>
            </button>

            <button
              type="button"
              onClick={startDemo}
              className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                demoActive
                  ? 'bg-[#1C2A45] text-[#2FBF71] border border-[#2FBF71]/50 hover:bg-[#243656]'
                  : 'bg-[#2FBF71] text-[#0B1220] hover:bg-[#27ad64]'
              }`}
            >
              <Play className="w-3.5 h-3.5" />
              <span>{demoActive ? 'Restart Demo' : 'Play Demo'}</span>
            </button>
          </div>
        </div>

        {/* Crisp tagline strip */}
        <div className="border-t border-[#1C2A45]/80 bg-[#080D17]/90">
          <div className="max-w-[1440px] mx-auto px-4 lg:px-6 py-1.5 flex items-center justify-between gap-4 text-[11px] sm:text-xs text-slate-400">
            <p className="truncate">
              Don’t send the ambulance to the nearest hospital. Send it to the nearest hospital that
              will actually say yes.
            </p>
            <span className="hidden md:inline whitespace-nowrap shrink-0 text-slate-500">
              Ghatkopar · Mumbai · 6:30 pm stroke scenario
            </span>
          </div>
        </div>
      </header>

      {/* Active Demo Mode timeline & controls */}
      <DemoBar />

      {/* Main view canvas */}
      <main className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeView}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
          >
            {activeView === 'control' && <ControlRoomView />}
            {activeView === 'crew' && <CrewView />}
            {activeView === 'hospital' && <HospitalConsoleView />}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Persistent safety & privacy footer banner */}
      <footer className="border-t border-[#1C2A45] bg-[#080D17] mt-auto">
        <div className="max-w-[1440px] mx-auto px-4 lg:px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
          <span className="font-medium text-slate-300">
            Decision support only. Does not delay an ambulance or override clinical judgement.
          </span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setPrivacyDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 text-slate-400 hover:text-white transition-colors whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#2FBF71]" />
              <span>Data minimisation (DPDP Act 2023)</span>
            </button>
            <button
              type="button"
              onClick={() => setAuditDrawerOpen(true)}
              className="text-slate-400 hover:text-white transition-colors whitespace-nowrap"
            >
              Audit log
            </button>
          </div>
        </div>
      </footer>

      {/* Modals & drawers */}
      <JudgeGuideModal />
      <AuditLogDrawer />
      <PrivacyDrawer />
    </div>
  );

  if (!MAPS_API_KEY) {
    return appShell;
  }

  return (
    <APIProvider
      apiKey={MAPS_API_KEY}
      language="en"
      region="IN"
      libraries={['marker', 'routes']}
    >
      {appShell}
    </APIProvider>
  );
}

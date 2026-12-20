import React from 'react';
import { Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';

import { DEMO_SCRIPT_STEPS, DEMO_TOTAL_SECONDS } from '@/data/scenario';
import { useNoBounceStore } from '@/engine/store';

export const DemoBar: React.FC = () => {
  const {
    demoActive,
    demoPaused,
    demoSpeed,
    demoSec,
    demoPhase,
    demoFollowView,
    startDemo,
    toggleDemoPause,
    setDemoSpeed,
    stepDemo,
    setDemoFollowView,
    resetScenario,
  } = useNoBounceStore();

  const currentStep =
    DEMO_SCRIPT_STEPS.find((s) => s.phase === demoPhase) ?? DEMO_SCRIPT_STEPS[0];
  const progressPct = Math.min(100, Math.max(0, (demoSec / DEMO_TOTAL_SECONDS) * 100));

  return (
    <AnimatePresence>
      {demoActive && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          className="bg-[#0F182A] border-b border-[#293C5E]"
        >
          <div className="max-w-[1440px] mx-auto px-4 lg:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
            {/* Step narration */}
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-mono text-[#2FBF71] font-semibold whitespace-nowrap">
                  Step {currentStep.id}/{DEMO_SCRIPT_STEPS.length}
                </span>
                <span className="text-slate-600">·</span>
                <span className="font-semibold text-white truncate">{currentStep.title}</span>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums whitespace-nowrap ml-auto sm:ml-2">
                  {Math.floor(demoSec)}s / {DEMO_TOTAL_SECONDS}s
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-snug line-clamp-2">
                {currentStep.caption}
              </p>
            </div>

            {/* Playback controls */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={demoSec >= DEMO_TOTAL_SECONDS ? startDemo : toggleDemoPause}
                className="min-h-[34px] px-3 rounded-lg bg-[#2FBF71] hover:bg-[#27ad64] text-[#0B1220] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                {demoPaused || demoSec >= DEMO_TOTAL_SECONDS ? (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>{demoSec >= DEMO_TOTAL_SECONDS ? 'Replay' : 'Resume'}</span>
                  </>
                ) : (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    <span>Pause</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={stepDemo}
                className="min-h-[34px] px-2.5 rounded-lg bg-[#131E33] border border-[#293C5E] text-slate-200 hover:text-white text-xs font-medium inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                title="Advance to next scripted demo step"
              >
                <SkipForward className="w-3.5 h-3.5" />
                <span>Step</span>
              </button>

              <div className="flex items-center rounded-lg bg-[#0B1220] border border-[#1C2A45] p-0.5">
                {([1, 2, 4] as const).map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => setDemoSpeed(spd)}
                    className={`px-2 py-1 rounded-md font-mono text-[11px] font-semibold transition-colors ${
                      demoSpeed === spd
                        ? 'bg-[#1C2A45] text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setDemoFollowView(!demoFollowView)}
                className={`hidden md:inline-flex min-h-[34px] px-2.5 rounded-lg border text-[11px] font-medium transition-colors whitespace-nowrap ${
                  demoFollowView
                    ? 'bg-[#131E33] border-[#2FBF71]/40 text-[#2FBF71]'
                    : 'bg-[#131E33] border-[#293C5E] text-slate-400'
                }`}
                title="Automatically switch between Crew, Hospital, and Control views as the demo progresses"
              >
                Auto-view {demoFollowView ? 'on' : 'off'}
              </button>

              <button
                type="button"
                onClick={resetScenario}
                className="min-h-[34px] px-2.5 rounded-lg bg-[#131E33] border border-[#293C5E] text-slate-300 hover:text-white text-xs inline-flex items-center gap-1 transition-colors"
                title="Stop demo and reset scenario"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Deterministic timeline progress track */}
          <div className="w-full h-1 bg-[#080D17]">
            <div
              className={`h-full transition-all duration-150 ${
                demoPhase === 'naive_route' || demoPhase === 'naive_bounce'
                  ? 'bg-[#E5484D]'
                  : 'bg-[#2FBF71]'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

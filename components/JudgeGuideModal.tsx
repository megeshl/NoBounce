import React from 'react';
import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';

import { DataLabel } from '@/components/DataLabel';
import { useNoBounceStore } from '@/engine/store';

export const JudgeGuideModal: React.FC = () => {
  const { judgeGuideOpen, setJudgeGuideOpen, startDemo } = useNoBounceStore();

  return (
    <AnimatePresence>
      {judgeGuideOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[950] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setJudgeGuideOpen(false)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl rounded-2xl bg-[#0F182A] border border-[#293C5E] p-6 md:p-8 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto subtle-scroll"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-xs text-[#2FBF71] font-semibold">
                    JUDGE’S GUIDE · ONE-SLIDE OVERVIEW
                  </span>
                  <DataLabel kind="SIMULATED" detail="Worked example" />
                </div>
                <h2 className="text-2xl font-bold text-white mt-1">
                  Why the nearest hospital can be the slower choice
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setJudgeGuideOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-[#1C2A45] transition-colors"
                aria-label="Close judge's guide"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Formula block */}
            <div className="rounded-2xl bg-[#0B1220] border border-[#1C2A45] p-4 font-mono text-xs sm:text-sm space-y-2 leading-relaxed">
              <div className="text-slate-300">
                <span className="text-sky-300 font-semibold">1. Hard filter:</span> Drop hospitals
                lacking required capability (e.g. Stroke = CT + Neurology).
              </div>
              <div className="text-slate-300">
                <span className="text-sky-300 font-semibold">2. P(accept):</span>{' '}
                0.20·cap + 0.30·(live · exp(−age/15) · tier) + 0.20·timeOfDay + 0.30·history
              </div>
              <div className="text-slate-300">
                <span className="text-[#2FBF71] font-semibold">3. ExpectedTime:</span> ETA_P50 +
                DoorToTx + (1 − P(accept)) × 25 min bounce penalty
              </div>
            </div>

            {/* Side-by-side worked example (21 min vs 16 min) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-[#E5484D]/10 border border-[#E5484D]/50 p-5 space-y-2">
                <div className="font-mono text-xs font-semibold text-[#E5484D]">
                  HOSPITAL A · NEAREST (6 MIN)
                </div>
                <div className="text-lg font-bold text-white">Ghatkopar Civic Hospital</div>
                <ul className="text-xs text-slate-200 space-y-1.5 pt-1">
                  <li>Travel ETA P50: <span className="font-mono font-semibold">6 min</span></li>
                  <li>Live signal: CT busy, no neurologist, static (38 min old)</li>
                  <li>
                    Acceptance probability:{' '}
                    <span className="font-mono font-semibold text-[#E5484D]">~40%</span>
                  </li>
                  <li>
                    Bounce risk: (1 − 0.40) × 25 = <span className="font-mono">+15.0 min</span>
                  </li>
                </ul>
                <div className="pt-3 border-t border-[#E5484D]/30 font-mono text-2xl font-bold text-white tabular-nums">
                  21.0 min expected
                </div>
              </div>

              <div className="rounded-2xl bg-[#2FBF71]/10 border border-[#2FBF71]/50 p-5 space-y-2">
                <div className="font-mono text-xs font-semibold text-[#2FBF71]">
                  HOSPITAL B · NOBOUNCE #1 (14 MIN)
                </div>
                <div className="text-lg font-bold text-white">Chembur Multispecialty</div>
                <ul className="text-xs text-slate-200 space-y-1.5 pt-1">
                  <li>Travel ETA P50: <span className="font-mono font-semibold">14 min</span></li>
                  <li>Live signal: CT free, neurologist on call, API (3 min old)</li>
                  <li>
                    Acceptance probability:{' '}
                    <span className="font-mono font-semibold text-[#2FBF71]">~92%</span>
                  </li>
                  <li>
                    Bounce risk: (1 − 0.92) × 25 = <span className="font-mono">+2.0 min</span>
                  </li>
                </ul>
                <div className="pt-3 border-t border-[#2FBF71]/30 font-mono text-2xl font-bold text-[#2FBF71] tabular-nums">
                  16.0 min expected
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#1C2A45]">
              <p className="text-xs text-slate-400">
                Parallel backup (Mulund Heart & Neuro) alerts automatically if the 90 s SLA lapses.
                Works with zero hospital API integration via crew handover feedback.
              </p>
              <button
                type="button"
                onClick={() => {
                  setJudgeGuideOpen(false);
                  startDemo();
                }}
                className="px-4 py-2 rounded-xl bg-[#2FBF71] hover:bg-[#27ad64] text-[#0B1220] text-xs font-semibold whitespace-nowrap transition-colors"
              >
                Play 100s demo
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

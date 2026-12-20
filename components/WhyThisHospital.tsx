import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Info } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

import { formatSourceLabel } from '@/engine/score';
import type { RankedHospital } from '@/engine/types';

interface WhyThisHospitalProps {
  item: RankedHospital;
  includeDoorToTreatment: boolean;
  onToggleDoorToTreatment: () => void;
  defaultOpen?: boolean;
}

export const WhyThisHospital: React.FC<WhyThisHospitalProps> = ({
  item,
  includeDoorToTreatment,
  onToggleDoorToTreatment,
  defaultOpen = false,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  const b = item.breakdown;

  const w1Part = b.weights.w1 * b.capabilityFit;
  const w2Part = b.weights.w2 * b.liveWeighted;
  const w3Part = b.weights.w3 * b.timeOfDayFactor;
  const w4Part = b.weights.w4 * b.learnedReliability;

  return (
    <div className="mt-3 pt-3 border-t border-[#1C2A45]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between text-xs font-medium text-slate-300 hover:text-white transition-colors"
      >
        <span className="inline-flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 text-slate-400" />
          <span>Why this hospital?</span>
        </span>
        {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
            className="mt-3 space-y-3 text-xs text-slate-300"
          >
            {/* Formula Summary */}
            <div className="rounded-xl bg-[#0B1220] border border-[#1C2A45] p-3 font-mono text-[11px] leading-relaxed space-y-1.5">
              <div className="text-slate-400">P(accept) = clamp(w₁·cap + w₂·live·fresh·tier + w₃·tod + w₄·hist)</div>
              <div className="text-slate-100 tabular-nums">
                = {w1Part.toFixed(3)} + {w2Part.toFixed(3)} + {w3Part.toFixed(3)} + {w4Part.toFixed(3)}
                {b.activeLoadPenalty > 0 && (
                  <span className="text-amber-300"> − {b.activeLoadPenalty.toFixed(2)} (surge)</span>
                )}{' '}
                = <span className="text-[#2FBF71] font-semibold">{Math.round(item.acceptProbability * 100)}%</span>
              </div>
              <div className="pt-1.5 border-t border-[#1C2A45] text-slate-400">
                ExpectedTime = ETA_P50{includeDoorToTreatment ? ' + DoorToTx' : ''} + (1 − P) × {b.penaltyToNextBestMin}m
              </div>
              <div className="text-slate-100 tabular-nums">
                = {item.route.etaP50Min}
                {includeDoorToTreatment ? ` + ${b.doorToTreatmentMin}` : ''} + (1 −{' '}
                {item.acceptProbability.toFixed(2)}) × {b.penaltyToNextBestMin} ={' '}
                <span className="text-white font-semibold">{item.expectedTimeMin.toFixed(1)} min</span>
              </div>
            </div>

            {/* Term-by-term table with hover tooltips */}
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[11px] px-1">
              <div
                className="flex justify-between gap-2"
                title="Static clinical capability fit for this emergency type (weight 0.20)"
              >
                <span className="text-slate-400 underline decoration-dotted decoration-slate-600 cursor-help">
                  Capability fit
                </span>
                <span className="font-mono tabular-nums text-slate-200">
                  {b.capabilityFit.toFixed(2)}
                </span>
              </div>

              <div
                className="flex justify-between gap-2"
                title="Exponential decay exp(-ageMinutes / 15) penalizes stale reports"
              >
                <span className="text-slate-400 underline decoration-dotted decoration-slate-600 cursor-help">
                  Freshness ({Math.round(b.ageMinutes)}m)
                </span>
                <span className="font-mono tabular-nums text-slate-200">
                  {b.freshness.toFixed(2)}
                </span>
              </div>

              <div
                className="flex justify-between gap-2"
                title="Source reliability weight: API 1.0, Status ping 0.7, Crew feedback 0.5, Static 0.3"
              >
                <span className="text-slate-400 underline decoration-dotted decoration-slate-600 cursor-help">
                  {formatSourceLabel(item.hospital.live.source)}
                </span>
                <span className="font-mono tabular-nums text-slate-200">
                  ×{b.sourceWeight.toFixed(1)}
                </span>
              </div>

              <div
                className="flex justify-between gap-2"
                title="Historical acceptance rate during the 18:00–21:00 evening peak slot (weight 0.20)"
              >
                <span className="text-slate-400 underline decoration-dotted decoration-slate-600 cursor-help">
                  6:30 pm slot
                </span>
                <span className="font-mono tabular-nums text-slate-200">
                  {Math.round(b.timeOfDayFactor * 100)}%
                </span>
              </div>

              <div
                className="flex justify-between gap-2"
                title="Learned historical reliability for this condition updated on every handover (weight 0.30)"
              >
                <span className="text-slate-400 underline decoration-dotted decoration-slate-600 cursor-help">
                  Learned history
                </span>
                <span className="font-mono tabular-nums text-slate-200">
                  {b.learnedReliability.toFixed(2)}
                </span>
              </div>

              <div
                className="flex justify-between gap-2"
                title="Median door-to-treatment minutes recorded for this hospital & emergency"
              >
                <span className="text-slate-400 underline decoration-dotted decoration-slate-600 cursor-help">
                  Door-to-tx
                </span>
                <span className="font-mono tabular-nums text-slate-200">
                  {b.doorToTreatmentMin} min
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-slate-400">
                Include door-to-treatment ({b.doorToTreatmentMin} min) in rank
              </span>
              <button
                type="button"
                onClick={onToggleDoorToTreatment}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                  includeDoorToTreatment
                    ? 'bg-[#2FBF71]/20 text-[#2FBF71] border border-[#2FBF71]/40'
                    : 'bg-[#1C2A45] text-slate-300 border border-[#293C5E] hover:text-white'
                }`}
              >
                {includeDoorToTreatment ? 'Included' : 'Travel + bounce'}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

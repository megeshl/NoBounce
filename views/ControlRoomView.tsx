import React, { useMemo } from 'react';
import {
  Activity,
  CloudRain,
  GitBranch,
  Play,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { motion } from 'framer-motion';

import { DataLabel } from '@/components/DataLabel';
import { MumbaiMap } from '@/components/MumbaiMap';
import { formatSourceLabel } from '@/engine/score';
import { useNoBounceStore } from '@/engine/store';

export const ControlRoomView: React.FC = () => {
  const {
    hospitals,
    routes,
    routesLoadedLive,
    ambulances,
    auditLog,
    selectedHospitalId,
    backupHospitalId,
    showNaiveComparison,
    toggleNaiveComparison,
    monsoonActive,
    toggleMonsoon,
    offlineTunnel,
    surgeActive,
    toggleSurgeDemo,
    bouncesAvoided,
    avgMinutesSaved,
    learningUpdates,
    getRanking,
    demoPhase,
    startDemo,
    setActiveView,
    setFocusedHospitalConsoleId,
  } = useNoBounceStore();

  const patient = useNoBounceStore((s) => s.patient);
  const includeDoorToTreatment = useNoBounceStore((s) => s.includeDoorToTreatment);
  const ranking = useMemo(
    () => getRanking(),
    [getRanking, hospitals, routes, patient, includeDoorToTreatment]
  );
  const nearest = ranking.nearestHospital;
  const filteredIds = ranking.filteredOut.map((f) => f.hospital.id);
  const amb2 = ambulances.find((a) => a.id === 'AMB-102');
  const amb2Hospital = amb2?.targetHospitalId
    ? hospitals.find((h) => h.id === amb2.targetHospitalId)
    : null;

  const isComparisonPhase = demoPhase === 'comparison';
  const showBounceRedirect = demoPhase === 'naive_bounce';

  const getEventColor = (kind: string) => {
    switch (kind) {
      case 'accept':
      case 'learning':
        return 'text-[#2FBF71]';
      case 'bounce':
      case 'decline':
      case 'timeout':
        return 'text-[#E5484D]';
      case 'fallback':
      case 'override':
        return 'text-amber-300';
      case 'surge':
        return 'text-sky-300';
      default:
        return 'text-slate-300';
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-6 py-5 space-y-5">
      {/* Split-screen finale banner during Demo Mode comparison step */}
      {isComparisonPhase && (
        <motion.section
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl bg-[#0F182A] border border-[#293C5E] overflow-hidden"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#1C2A45]">
            <div className="p-5 bg-[#E5484D]/10">
              <div className="font-mono text-[11px] text-[#E5484D] font-semibold">
                NAIVE NEAREST-HOSPITAL ROUTING
              </div>
              <div className="mt-1 font-mono text-4xl font-bold text-white tabular-nums">
                ~38 min
              </div>
              <p className="mt-1.5 text-xs text-red-100/85 leading-relaxed">
                Sent to Ghatkopar Civic Hospital (6 min) → No CT slot, no neurologist → bounced &
                redirected across evening traffic.
              </p>
            </div>

            <div className="p-5 bg-[#2FBF71]/10">
              <div className="font-mono text-[11px] text-[#2FBF71] font-semibold">
                NOBOUNCE DECISION SUPPORT
              </div>
              <div className="mt-1 font-mono text-4xl font-bold text-white tabular-nums">
                ~16 min
              </div>
              <p className="mt-1.5 text-xs text-emerald-100/85 leading-relaxed">
                Ranked Chembur Multispecialty #1 (92% accept), pre-alerted with P90 ETA, and
                kept Mulund Heart & Neuro ready as parallel backup.
              </p>
            </div>

            <div className="p-5 flex flex-col justify-center bg-[#131E33]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-slate-400">Minutes saved (simulated scenario)</span>
                <DataLabel kind="SIMULATED" />
              </div>
              <div className="mt-1 font-mono text-5xl font-bold text-[#2FBF71] tabular-nums">
                ~22 min
              </div>
              <p className="mt-1.5 text-xs text-slate-400">
                Illustrative stroke handover scenario. Decision support only.
              </p>
            </div>
          </div>
        </motion.section>
      )}

      {/* Top KPI & Control Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-[#131E33] border border-[#1C2A45] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Bounces avoided</span>
            <DataLabel kind="SIMULATED" />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-[#2FBF71] tabular-nums">
            {bouncesAvoided}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Illustrative shift scenario</div>
        </div>

        <div className="rounded-2xl bg-[#131E33] border border-[#1C2A45] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Avg expected time saved</span>
            <DataLabel kind="SIMULATED" />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-white tabular-nums">
            {avgMinutesSaved} min
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Illustrative scenario vs nearest</div>
        </div>

        <div className="rounded-2xl bg-[#131E33] border border-[#1C2A45] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Active fleet</span>
            <Activity className="w-3.5 h-3.5 text-sky-400" />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-white tabular-nums">
            {ambulances.length}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            {surgeActive && amb2Hospital
              ? `AMB-102 balanced → ${amb2Hospital.name.split(' ')[0]}`
              : 'AMB-101 active · Ghatkopar East'}
          </div>
        </div>

        <div className="rounded-2xl bg-[#131E33] border border-[#1C2A45] p-4 flex flex-col justify-between gap-2">
          <div className="text-xs text-slate-400">Scenario controls</div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleSurgeDemo}
              className={`flex-1 min-h-[36px] px-2.5 rounded-lg text-[11px] font-medium inline-flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap ${
                surgeActive
                  ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                  : 'bg-[#0B1220] border-[#293C5E] text-slate-200 hover:bg-[#1C2A45]'
              }`}
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>{surgeActive ? 'Clear surge' : 'Surge demo'}</span>
            </button>
            <button
              type="button"
              onClick={toggleMonsoon}
              className={`flex-1 min-h-[36px] px-2.5 rounded-lg text-[11px] font-medium inline-flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap ${
                monsoonActive
                  ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                  : 'bg-[#0B1220] border-[#293C5E] text-slate-200 hover:bg-[#1C2A45]'
              }`}
            >
              <CloudRain className="w-3.5 h-3.5" />
              <span>{monsoonActive ? 'Monsoon on' : 'Monsoon'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Dispatch Grid: Wide Map + Live Event Log */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_390px] gap-5 items-stretch">
        <div className="min-h-[470px] flex flex-col gap-3">
          <div className="flex-1 min-h-[420px]">
            <MumbaiMap
              ranked={ranking.allRanked}
              filteredHospitalIds={filteredIds}
              routes={routes}
              selectedHospitalId={selectedHospitalId}
              backupHospitalId={backupHospitalId}
              nearestHospitalId={nearest?.hospital.id ?? null}
              showNaiveComparison={showNaiveComparison}
              monsoonActive={monsoonActive}
              offlineTunnel={offlineTunnel}
              ambulances={ambulances}
              routesLoadedLive={routesLoadedLive}
              showBounceRedirect={showBounceRedirect}
              onSelectHospital={(id) => {
                setFocusedHospitalConsoleId(id);
                setActiveView('hospital');
              }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 px-1">
            <div className="flex items-center gap-3 text-xs text-slate-400">
              <button
                type="button"
                onClick={toggleNaiveComparison}
                className="underline decoration-slate-600 hover:text-white transition-colors"
              >
                {showNaiveComparison ? 'Hide red nearest route' : 'Compare red nearest route'}
              </button>
              <span className="text-slate-600">·</span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#2FBF71]" />
                Zero-PII tokens only
              </span>
            </div>

            {demoPhase === 'idle' && (
              <button
                type="button"
                onClick={startDemo}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2FBF71] hover:text-emerald-300 transition-colors"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Play 100s Ghatkopar stroke demo</span>
              </button>
            )}
          </div>
        </div>

        {/* Live Event Log */}
        <aside className="rounded-2xl bg-[#131E33] border border-[#1C2A45] p-4 flex flex-col max-h-[540px]">
          <div className="flex items-center justify-between pb-3 border-b border-[#1C2A45]">
            <h2 className="text-sm font-semibold text-white">Live event log</h2>
            <DataLabel kind="SIMULATED" />
          </div>

          <div className="flex-1 overflow-y-auto subtle-scroll divide-y divide-[#1C2A45] mt-1">
            {auditLog.map((ev) => (
              <div key={ev.id} className="py-2.5 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                  <span className={`font-semibold uppercase ${getEventColor(ev.kind)}`}>
                    {ev.kind}
                  </span>
                  <span className="text-slate-400 tabular-nums">{ev.simTimeLabel}</span>
                </div>
                <p className="text-slate-200 leading-relaxed">{ev.message}</p>
                <div className="text-[10px] text-slate-500">
                  {ev.actor}
                  {ev.caseToken ? ` · ${ev.caseToken}` : ''}
                </div>
              </div>
            ))}
          </div>
        </aside>
      </div>

      {/* Readiness Confidence Matrix */}
      <section className="rounded-2xl bg-[#131E33] border border-[#1C2A45] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-[#1C2A45]">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-semibold text-white">
              Hospital readiness & reliability table
            </h2>
            <DataLabel kind="SIMULATED" detail="6 fictional Mumbai facilities" />
          </div>
          {learningUpdates.length > 0 && (
            <div className="inline-flex items-center gap-1.5 font-mono text-xs text-[#2FBF71]">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>
                Latest learning: {learningUpdates[0].hospitalName.split(' ')[0]}{' '}
                {learningUpdates[0].previousReliability.toFixed(2)} →{' '}
                {learningUpdates[0].newReliability.toFixed(2)}
              </span>
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#1C2A45] text-slate-400 font-medium">
                <th className="py-2.5 px-5">Hospital</th>
                <th className="py-2.5 px-3">Source tier</th>
                <th className="py-2.5 px-3 text-right">Age</th>
                <th className="py-2.5 px-3 text-right">ETA (P50–P90)</th>
                <th className="py-2.5 px-3 text-right">P(accept)</th>
                <th className="py-2.5 px-3 text-right">Expected</th>
                <th className="py-2.5 px-5 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1C2A45]">
              {ranking.allRanked.map((r) => (
                <tr
                  key={r.hospital.id}
                  onClick={() => {
                    setFocusedHospitalConsoleId(r.hospital.id);
                    setActiveView('hospital');
                  }}
                  className="hover:bg-[#1C2A45]/50 cursor-pointer transition-colors"
                >
                  <td className="py-2.5 px-5 font-medium text-white">
                    {r.hospital.name}
                    <span className="text-slate-400 font-normal ml-2">
                      {r.hospital.locality}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-slate-300">
                    {formatSourceLabel(r.hospital.live.source)}
                  </td>
                  <td
                    className={`py-2.5 px-3 text-right font-mono tabular-nums ${
                      r.isStale ? 'text-amber-300' : 'text-slate-300'
                    }`}
                  >
                    {Math.round(r.breakdown.ageMinutes)}m
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-200">
                    {r.route.etaP50Min}–{r.route.etaP90Min}m
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-white font-semibold">
                    {Math.round(r.acceptProbability * 100)}%
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-white font-semibold">
                    {r.expectedTimeMin.toFixed(1)}m
                  </td>
                  <td className="py-2.5 px-5 text-right whitespace-nowrap">
                    <span
                      className={`font-semibold ${
                        r.confidenceLevel === 'high'
                          ? 'text-[#2FBF71]'
                          : r.confidenceLevel === 'medium'
                          ? 'text-amber-300'
                          : 'text-[#E5484D]'
                      }`}
                    >
                      {r.confidenceLevel === 'high'
                        ? 'High confidence'
                        : r.confidenceLevel === 'medium'
                        ? 'Moderate'
                        : 'Bounce risk'}
                    </span>
                  </td>
                </tr>
              ))}
              {ranking.filteredOut.map((f) => (
                <tr key={f.hospital.id} className="text-slate-500">
                  <td className="py-2.5 px-5">{f.hospital.name}</td>
                  <td className="py-2.5 px-3" colSpan={5}>
                    Hard-filtered out: lacks {f.missingCapabilities.join(', ')}
                  </td>
                  <td className="py-2.5 px-5 text-right font-mono text-[11px]">INELIGIBLE</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

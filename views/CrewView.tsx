import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  CloudRain,
  RefreshCw,
  Send,
  ShieldCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';

import { DataLabel } from '@/components/DataLabel';
import { MumbaiMap } from '@/components/MumbaiMap';
import { WhyThisHospital } from '@/components/WhyThisHospital';
import {
  CONDITION_LABELS,
  CONDITION_REQUIRED_CAPS,
  DPDP_EXCLUDED_FIELDS,
  OVERRIDE_REASONS,
} from '@/data/scenario';
import { useNoBounceStore } from '@/engine/store';
import type { EmergencyCondition } from '@/engine/types';

export const CrewView: React.FC = () => {
  const {
    patient,
    setPatientField,
    setPatientCondition,
    getRanking,
    routes,
    routesLoadedLive,
    selectedHospitalId,
    backupHospitalId,
    showNaiveComparison,
    toggleNaiveComparison,
    monsoonActive,
    toggleMonsoon,
    offlineTunnel,
    syncingNow,
    queuedActions,
    toggleOfflineTunnel,
    includeDoorToTreatment,
    toggleIncludeDoorToTreatment,
    ambulances,
    activeCaseToken,
    caseTokenExpired,
    activeOverride,
    overrideDestination,
    runRecommendation,
    sendPreAlert,
    setActiveView,
    setPrivacyDrawerOpen,
    demoPhase,
    preAlerts,
    learningUpdates,
  } = useNoBounceStore();

  const [overrideOpen, setOverrideOpen] = useState(false);
  const [overrideTargetId, setOverrideTargetId] = useState<string>('sion-general');
  const [overrideReason, setOverrideReason] = useState<string>(OVERRIDE_REASONS[0]);

  const hospitals = useNoBounceStore((s) => s.hospitals);
  const ranking = useMemo(
    () => getRanking(),
    [getRanking, hospitals, patient, routes, includeDoorToTreatment]
  );
  const nearest = ranking.nearestHospital;
  const filteredIds = ranking.filteredOut.map((f) => f.hospital.id);
  const primaryChoice = ranking.top3[0];
  const isNaiveBouncePhase = demoPhase === 'naive_bounce';
  const isNaiveRoutePhase = demoPhase === 'naive_route';
  const latestAlert = preAlerts.find((a) => a.status === 'pending' || a.status === 'accepted');

  const handleConfirmOverride = () => {
    overrideDestination(overrideTargetId, overrideReason);
    setOverrideOpen(false);
  };

  return (
    <div className="max-w-[1380px] mx-auto px-4 lg:px-6 py-5">
      <div className="grid grid-cols-1 lg:grid-cols-[430px_1fr] gap-6 items-start">
        {/* Centered / Anchored Mobile-Width Crew App Frame */}
        <div className="mx-auto w-full max-w-[430px] rounded-[2rem] bg-[#0F182A] border-2 border-[#293C5E] shadow-2xl shadow-black/50 overflow-hidden">
          {/* Mobile top status bar */}
          <div className="flex items-center justify-between px-5 py-3 bg-[#080D17] border-b border-[#1C2A45]">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold text-white">AMB-101</span>
              <span className="text-slate-500">·</span>
              <span className="font-mono text-[11px] text-slate-400">
                {caseTokenExpired ? `${activeCaseToken} (expired)` : activeCaseToken}
              </span>
            </div>

            <button
              type="button"
              onClick={toggleOfflineTunnel}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                offlineTunnel
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : syncingNow
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                  : 'bg-[#131E33] text-slate-300 border border-[#293C5E] hover:text-white'
              }`}
              title="Simulate losing cellular connection inside a tunnel"
            >
              {offlineTunnel ? (
                <>
                  <WifiOff className="w-3.5 h-3.5" />
                  <span>Tunnel (offline)</span>
                </>
              ) : syncingNow ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Syncing...</span>
                </>
              ) : (
                <>
                  <Wifi className="w-3.5 h-3.5 text-[#2FBF71]" />
                  <span>Online</span>
                </>
              )}
            </button>
          </div>

          <div className="p-4 space-y-4 max-h-[820px] overflow-y-auto subtle-scroll">
            {/* Offline cached queue notice */}
            <AnimatePresence>
              {(offlineTunnel || syncingNow) && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className={`rounded-xl px-3 py-2.5 text-xs border ${
                    offlineTunnel
                      ? 'bg-amber-500/10 border-amber-500/35 text-amber-200'
                      : 'bg-sky-500/10 border-sky-500/35 text-sky-200'
                  }`}
                >
                  {offlineTunnel ? (
                    <div className="flex items-center justify-between gap-2">
                      <span>Using cached ranking. {queuedActions.length} update(s) queued.</span>
                      <span className="font-mono text-[10px]">OFFLINE</span>
                    </div>
                  ) : (
                    <span>Signal restored. Syncing queued updates with Control Room...</span>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Naive Bounce Failure Banner (shown during Demo Mode step 3) */}
            <AnimatePresence>
              {isNaiveBouncePhase && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  className="rounded-2xl bg-[#E5484D]/15 border border-[#E5484D] p-4 text-red-100"
                >
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-[#E5484D] shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <div className="text-sm font-bold text-white">
                        No CT slot. No neurologist. Redirect.
                      </div>
                      <p className="text-xs text-red-100/90 leading-relaxed">
                        Naive distance-only routing sent AMB-101 to Ghatkopar Civic Hospital (6 min).
                        Reloading and redirecting adds ~32 minutes in 6:30 pm traffic.
                      </p>
                      <div className="pt-1 font-mono text-sm font-semibold text-[#E5484D] tabular-nums">
                        Elapsed to acceptance: ~38 min
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Minimal Patient Intake Card */}
            <section className="rounded-2xl bg-[#131E33] border border-[#1C2A45] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-white">Minimal intake</h2>
                <DataLabel kind="SIMULATED" detail="Ghatkopar 6:30 pm" />
              </div>

              {/* Emergency Condition Segmented Buttons */}
              <div className="grid grid-cols-3 gap-1.5">
                {(['stroke', 'stemi', 'trauma', 'obstetric', 'pediatric'] as EmergencyCondition[]).map(
                  (cond) => {
                    const active = patient.condition === cond;
                    return (
                      <button
                        key={cond}
                        type="button"
                        onClick={() => setPatientCondition(cond)}
                        className={`min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#2FBF71] text-[#0B1220] font-semibold'
                            : 'bg-[#0B1220] text-slate-300 border border-[#1C2A45] hover:border-[#293C5E]'
                        }`}
                      >
                        {CONDITION_LABELS[cond]}
                      </button>
                    );
                  }
                )}
              </div>

              {/* Age band & complaint */}
              <div className="grid grid-cols-[110px_1fr] gap-2.5 text-xs">
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-400">Age band</span>
                  <select
                    value={patient.ageBand}
                    onChange={(e) =>
                      setPatientField('ageBand', e.target.value as typeof patient.ageBand)
                    }
                    className="w-full h-9 rounded-lg bg-[#0B1220] border border-[#293C5E] px-2 text-slate-100 text-xs focus:outline-none focus:border-[#2FBF71]"
                  >
                    <option value="0-12">0–12 yrs</option>
                    <option value="13-39">13–39 yrs</option>
                    <option value="40-59">40–59 yrs</option>
                    <option value="60-74">60–74 yrs</option>
                    <option value="75+">75+ yrs</option>
                  </select>
                </label>

                <div className="space-y-1">
                  <span className="text-[11px] text-slate-400">Complaint</span>
                  <div className="h-9 flex items-center rounded-lg bg-[#0B1220] border border-[#1C2A45] px-2.5 text-slate-200 truncate">
                    {patient.complaintCategory}
                  </div>
                </div>
              </div>

              {/* Vitals Summary */}
              <div className="grid grid-cols-4 gap-2 pt-1">
                <div className="rounded-lg bg-[#0B1220] px-2 py-1.5">
                  <div className="text-[10px] text-slate-400">BP</div>
                  <div className="font-mono text-xs font-medium text-white tabular-nums">
                    {patient.vitals.bp}
                  </div>
                </div>
                <div className="rounded-lg bg-[#0B1220] px-2 py-1.5">
                  <div className="text-[10px] text-slate-400">HR</div>
                  <div className="font-mono text-xs font-medium text-white tabular-nums">
                    {patient.vitals.hr}
                  </div>
                </div>
                <div className="rounded-lg bg-[#0B1220] px-2 py-1.5">
                  <div className="text-[10px] text-slate-400">SpO₂</div>
                  <div className="font-mono text-xs font-medium text-white tabular-nums">
                    {patient.vitals.spo2}%
                  </div>
                </div>
                <div className="rounded-lg bg-[#0B1220] px-2 py-1.5">
                  <div className="text-[10px] text-slate-400">GCS</div>
                  <div className="font-mono text-xs font-medium text-white tabular-nums">
                    {patient.vitals.gcs}/15
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setPrivacyDrawerOpen(true)}
                className="w-full flex items-center justify-between text-[11px] text-slate-400 hover:text-slate-200 transition-colors pt-0.5"
              >
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#2FBF71]" />
                  <span>Minimal data only (DPDP Act 2023)</span>
                </span>
                <span className="underline decoration-slate-600">See fields</span>
              </button>

              <button
                type="button"
                onClick={runRecommendation}
                className="w-full min-h-[46px] rounded-xl bg-[#2FBF71] hover:bg-[#27ad64] active:scale-[0.99] text-[#0B1220] font-semibold text-sm flex items-center justify-center gap-2 transition-all"
              >
                <span>Recommend hospital</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </section>

            {/* Quick inline controls for route comparison & monsoon */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleNaiveComparison}
                className={`flex-1 min-h-[38px] rounded-xl text-xs font-medium border transition-colors whitespace-nowrap px-2 ${
                  showNaiveComparison
                    ? 'bg-[#E5484D]/15 border-[#E5484D]/50 text-red-200'
                    : 'bg-[#131E33] border-[#1C2A45] text-slate-300'
                }`}
              >
                {showNaiveComparison ? 'Hide nearest route' : 'Show nearest route'}
              </button>
              <button
                type="button"
                onClick={toggleMonsoon}
                className={`flex-1 min-h-[38px] rounded-xl text-xs font-medium border transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap px-2 ${
                  monsoonActive
                    ? 'bg-sky-500/15 border-sky-400/50 text-sky-200'
                    : 'bg-[#131E33] border-[#1C2A45] text-slate-300'
                }`}
              >
                <CloudRain className="w-3.5 h-3.5" />
                <span>{monsoonActive ? 'Monsoon on' : 'Monsoon layer'}</span>
              </button>
            </div>

            {/* Active override banner */}
            {activeOverride && (
              <div className="rounded-xl bg-amber-500/10 border border-amber-500/35 px-3 py-2 text-xs text-amber-200">
                Override active: routing to <strong>{activeOverride.hospitalName}</strong> ·{' '}
                {activeOverride.reason} ({activeOverride.simTimeLabel})
              </div>
            )}

            {/* Ranked Top-3 Hospital Cards */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-xs font-semibold text-slate-300">
                  Top 3 eligible ({CONDITION_REQUIRED_CAPS[patient.condition]})
                </h3>
                <span className="text-[11px] text-slate-400">
                  {ranking.filteredOut.length} filtered out
                </span>
              </div>

              {ranking.top3.map((item, idx) => {
                const isSelected = item.hospital.id === selectedHospitalId;
                const isNearest = item.hospital.id === nearest?.hospital.id;
                const isBackup = item.hospital.id === backupHospitalId && idx > 0;
                const isNaiveHighlight = isNaiveRoutePhase && isNearest;

                return (
                  <motion.div
                    key={item.hospital.id}
                    layout
                    className={`rounded-2xl p-4 border transition-colors ${
                      isNaiveHighlight
                        ? 'bg-[#E5484D]/12 border-[#E5484D]'
                        : isSelected
                        ? 'bg-[#131E33] border-[#2FBF71]'
                        : 'bg-[#131E33] border-[#1C2A45]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
                          <span
                            className={
                              idx === 0
                                ? 'text-[#2FBF71] font-semibold'
                                : isNearest
                                ? 'text-[#E5484D] font-semibold'
                                : 'text-amber-300'
                            }
                          >
                            #{idx + 1} {idx === 0 ? 'Recommended' : isBackup ? 'Backup' : isNearest ? 'Nearest' : 'Option'}
                          </span>
                          {item.isStale && (
                            <>
                              <span>·</span>
                              <span className="text-amber-300">
                                Stale ({Math.round(item.breakdown.ageMinutes)}m)
                              </span>
                            </>
                          )}
                        </div>
                        <h4 className="text-base font-semibold text-white mt-0.5">
                          {item.hospital.name}
                        </h4>
                      </div>

                      <div className="text-right shrink-0">
                        <div
                          className={`font-mono text-lg font-bold tabular-nums ${
                            idx === 0
                              ? 'text-[#2FBF71]'
                              : item.confidenceLevel === 'low'
                              ? 'text-[#E5484D]'
                              : 'text-slate-100'
                          }`}
                        >
                          {item.expectedTimeMin.toFixed(1)}m
                        </div>
                        <div className="text-[10px] text-slate-400">expected</div>
                      </div>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {item.route.etaP50Min}–{item.route.etaP90Min} min
                      </span>
                      <span className="text-slate-600">·</span>
                      <span>{Math.round(item.acceptProbability * 100)}% likely to accept</span>
                      <span className="text-slate-600">·</span>
                      <span className="text-slate-400">{item.route.distanceKm} km</span>
                    </div>

                    <p className="mt-2 text-xs text-slate-400 leading-relaxed">{item.reason}</p>

                    {item.route.avoidedFloodZones.length > 0 && (
                      <div className="mt-2 text-[11px] text-sky-300">
                        Flood zone avoided (rule-based): {item.route.avoidedFloodZones.join(', ')}
                      </div>
                    )}

                    {/* Action row for #1 hospital */}
                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          sendPreAlert(item.hospital.id);
                          setActiveView('hospital');
                        }}
                        className={`flex-1 min-h-[38px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                          idx === 0
                            ? 'bg-[#2FBF71]/20 text-[#2FBF71] border border-[#2FBF71]/50 hover:bg-[#2FBF71]/30'
                            : 'bg-[#0B1220] text-slate-200 border border-[#293C5E] hover:bg-[#1C2A45]'
                        }`}
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Pre-alert (P90 {item.route.etaP90Min}m)</span>
                      </button>

                      {idx === 0 && (
                        <button
                          type="button"
                          onClick={() => setOverrideOpen(true)}
                          className="min-h-[38px] px-3 rounded-xl text-xs font-medium bg-[#0B1220] text-slate-300 border border-[#293C5E] hover:text-white transition-colors whitespace-nowrap"
                        >
                          Override
                        </button>
                      )}
                    </div>

                    <WhyThisHospital
                      item={item}
                      includeDoorToTreatment={includeDoorToTreatment}
                      onToggleDoorToTreatment={toggleIncludeDoorToTreatment}
                    />
                  </motion.div>
                );
              })}

              {/* Filtered out note */}
              {ranking.filteredOut.length > 0 && (
                <div className="rounded-xl bg-[#0B1220] border border-[#1C2A45] px-3.5 py-2.5 text-[11px] text-slate-400">
                  <span className="text-slate-300 font-medium">Hard-filtered out:</span>{' '}
                  {ranking.filteredOut
                    .map((f) => `${f.hospital.name} (no ${f.missingCapabilities.join(', ')})`)
                    .join(' · ')}
                </div>
              )}
            </section>
          </div>
        </div>

        {/* Desktop companion map & context column so 1080p viewport feels balanced and informative */}
        <div className="hidden lg:flex flex-col gap-4 h-[calc(100vh-180px)] min-h-[600px] sticky top-6">
          <div className="flex-1 min-h-[400px]">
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
              showBounceRedirect={isNaiveBouncePhase}
              onSelectHospital={(id) => {
                setOverrideTargetId(id);
                setOverrideOpen(true);
              }}
            />
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="rounded-2xl bg-[#131E33] border border-[#1C2A45] p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">Recommended vs nearest</span>
                <DataLabel kind="SIMULATED" />
              </div>
              <div className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
                {primaryChoice ? `${primaryChoice.expectedTimeMin.toFixed(1)}m` : '—'}
                <span className="text-sm font-normal text-slate-400 ml-2">
                  vs {nearest ? `${nearest.expectedTimeMin.toFixed(1)}m` : '—'}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Includes 25 min bounce penalty weighted by (1 − P(accept)).
              </p>
            </div>

            <div className="rounded-2xl bg-[#131E33] border border-[#1C2A45] p-4">
              <div className="text-xs text-slate-400">Pre-alert status</div>
              <div className="mt-2 text-sm font-semibold text-white">
                {latestAlert
                  ? `${latestAlert.status === 'accepted' ? 'Accepted' : 'Awaiting reply'} · P90 ${latestAlert.etaP90Min} min`
                  : 'Ready to send'}
              </div>
              <p className="mt-1 text-xs text-slate-400">
                {latestAlert
                  ? `Token ${latestAlert.caseToken} active. 90-second reply SLA triggers parallel backup.`
                  : 'Click Pre-alert on any ranked card to open the hospital console.'}
              </p>
            </div>

            <div className="rounded-2xl bg-[#131E33] border border-[#1C2A45] p-4">
              <div className="text-xs text-slate-400">Zero-PII & Learning</div>
              <div className="mt-2 text-xs text-slate-200 leading-relaxed">
                Excluded: {DPDP_EXCLUDED_FIELDS.slice(0, 3).join(', ')}.
              </div>
              {learningUpdates.length > 0 ? (
                <div className="mt-1.5 font-mono text-xs text-[#2FBF71] tabular-nums">
                  Last update: {learningUpdates[0].previousReliability.toFixed(2)} →{' '}
                  {learningUpdates[0].newReliability.toFixed(2)}
                </div>
              ) : (
                <p className="mt-1.5 text-xs text-slate-400">
                  Reliability updates automatically after every handover.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Override Modal */}
      <AnimatePresence>
        {overrideOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[900] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setOverrideOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl bg-[#131E33] border border-[#293C5E] p-5 space-y-4 shadow-2xl"
            >
              <div>
                <h3 className="text-base font-semibold text-white">Override destination</h3>
                <p className="text-xs text-slate-400 mt-1">
                  Decision support never locks the crew. Choose a hospital and log a one-tap reason.
                </p>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs text-slate-300">Hospital</span>
                <select
                  value={overrideTargetId}
                  onChange={(e) => setOverrideTargetId(e.target.value)}
                  className="w-full h-10 rounded-xl bg-[#0B1220] border border-[#293C5E] px-3 text-sm text-white focus:outline-none focus:border-[#2FBF71]"
                >
                  {ranking.allRanked.map((r) => (
                    <option key={r.hospital.id} value={r.hospital.id}>
                      {r.hospital.name} ({r.route.etaP50Min}–{r.route.etaP90Min}m ·{' '}
                      {Math.round(r.acceptProbability * 100)}%)
                    </option>
                  ))}
                </select>
              </label>

              <div className="space-y-2">
                <span className="text-xs text-slate-300">One-tap reason</span>
                <div className="grid grid-cols-1 gap-1.5">
                  {OVERRIDE_REASONS.map((reason) => (
                    <button
                      key={reason}
                      type="button"
                      onClick={() => setOverrideReason(reason)}
                      className={`text-left px-3 py-2.5 rounded-xl text-xs font-medium border transition-colors ${
                        overrideReason === reason
                          ? 'bg-[#2FBF71]/15 border-[#2FBF71] text-white'
                          : 'bg-[#0B1220] border-[#1C2A45] text-slate-300 hover:border-[#293C5E]'
                      }`}
                    >
                      {reason}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOverrideOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmOverride}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#2FBF71] text-[#0B1220] hover:bg-[#27ad64] transition-colors"
                >
                  Confirm override
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

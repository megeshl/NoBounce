import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Send,
  Timer,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { motion } from 'framer-motion';

import { DataLabel } from '@/components/DataLabel';
import { CONDITION_LABELS } from '@/data/scenario';
import { formatSourceLabel } from '@/engine/score';
import { useNoBounceStore } from '@/engine/store';
import type { PreAlertRecord } from '@/engine/types';

export const HospitalConsoleView: React.FC = () => {
  const {
    hospitals,
    preAlerts,
    simSec,
    focusedHospitalConsoleId,
    setFocusedHospitalConsoleId,
    sendPreAlert,
    respondToPreAlert,
    triggerTimeoutFallback,
    learningUpdates,
    recordArrivalOutcome,
    patient,
    selectedHospitalId,
    backupHospitalId,
  } = useNoBounceStore();

  const activeHospital =
    hospitals.find((h) => h.id === focusedHospitalConsoleId) ?? hospitals[1];

  const primaryHospitalId = selectedHospitalId ?? 'chembur-multi';
  const backupId = backupHospitalId ?? 'mulund-neuro';

  const alertsForHospital = preAlerts.filter((a) => a.hospitalId === activeHospital.id);
  const latestBackupAlert = preAlerts.find(
    (a) => a.role === 'backup' && a.autoFallbackFrom
  );

  const renderChecklistRow = (label: string, ready: boolean) => (
    <div className="flex items-center justify-between py-2 border-b border-[#1C2A45] last:border-b-0 text-xs">
      <span className="text-slate-300">{label}</span>
      <span
        className={`inline-flex items-center gap-1 font-medium ${
          ready ? 'text-[#2FBF71]' : 'text-amber-300'
        }`}
      >
        {ready ? (
          <>
            <CheckCircle2 className="w-3.5 h-3.5" />
            Ready
          </>
        ) : (
          <>
            <AlertCircle className="w-3.5 h-3.5" />
            Verify
          </>
        )}
      </span>
    </div>
  );

  const renderPreAlertCard = (alert: PreAlertRecord) => {
    const remainingReplySec = Math.max(0, Math.round(alert.respondBySimSec - simSec));
    const replyPct = Math.min(100, Math.max(0, (remainingReplySec / 90) * 100));
    // Live ETA countdown updating in 60 sim-second steps
    const etaMinutesRemaining = Math.max(0, Math.ceil(alert.etaCountdownSec / 60));
    const isPending = alert.status === 'pending';

    return (
      <motion.div
        key={alert.id}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className={`rounded-2xl p-5 border space-y-4 ${
          alert.role === 'backup' && isPending
            ? 'bg-amber-500/8 border-amber-400/60'
            : alert.status === 'accepted'
            ? 'bg-[#2FBF71]/10 border-[#2FBF71]/60'
            : alert.status === 'declined' || alert.status === 'timed_out'
            ? 'bg-[#E5484D]/10 border-[#E5484D]/50'
            : 'bg-[#131E33] border-[#293C5E]'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
              <span className="text-white font-semibold">{alert.caseToken}</span>
              <span className="text-slate-500">·</span>
              <span className="text-slate-300">
                {alert.role === 'backup' ? 'PARALLEL BACKUP ALERT' : 'PRIMARY PRE-ALERT'}
              </span>
              {alert.autoFallbackFrom && (
                <>
                  <span className="text-slate-500">·</span>
                  <span className="text-amber-300 font-semibold">No restart delay</span>
                </>
              )}
            </div>
            <h3 className="text-lg font-bold text-white mt-1">
              Suspected {CONDITION_LABELS[alert.patient.condition]} · Age {alert.patient.ageBand}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {alert.patient.complaintCategory} · Unit {alert.ambulanceId}
              {alert.autoFallbackFrom
                ? ` · Auto-escalated from ${alert.autoFallbackFrom}`
                : ''}
            </p>
          </div>

          <div className="text-right shrink-0">
            <div className="text-[11px] text-slate-400">Live ETA (P90 {alert.etaP90Min}m)</div>
            <div className="font-mono text-2xl font-bold text-white tabular-nums inline-flex items-center gap-1.5">
              <Clock className="w-5 h-5 text-[#2FBF71]" />
              <span>{etaMinutesRemaining} min</span>
            </div>
          </div>
        </div>

        {/* Vitals Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="rounded-xl bg-[#0B1220] border border-[#1C2A45] px-3 py-2">
            <div className="text-[10px] text-slate-400">Blood pressure</div>
            <div className="font-mono text-sm font-semibold text-white tabular-nums">
              {alert.patient.vitals.bp}
            </div>
          </div>
          <div className="rounded-xl bg-[#0B1220] border border-[#1C2A45] px-3 py-2">
            <div className="text-[10px] text-slate-400">Heart rate</div>
            <div className="font-mono text-sm font-semibold text-white tabular-nums">
              {alert.patient.vitals.hr} bpm
            </div>
          </div>
          <div className="rounded-xl bg-[#0B1220] border border-[#1C2A45] px-3 py-2">
            <div className="text-[10px] text-slate-400">SpO₂</div>
            <div className="font-mono text-sm font-semibold text-white tabular-nums">
              {alert.patient.vitals.spo2}%
            </div>
          </div>
          <div className="rounded-xl bg-[#0B1220] border border-[#1C2A45] px-3 py-2">
            <div className="text-[10px] text-slate-400">GCS / Screen</div>
            <div className="font-mono text-sm font-semibold text-white tabular-nums">
              {alert.patient.vitals.gcs}/15
            </div>
          </div>
        </div>

        {/* Readiness Checklist */}
        <div className="rounded-xl bg-[#0B1220] border border-[#1C2A45] px-4 py-2">
          {renderChecklistRow('CT scanner slot reserved', alert.readinessChecklist.ctSlotReserved)}
          {renderChecklistRow(
            'Neurologist / specialist notified',
            alert.readinessChecklist.specialistNotified
          )}
          {renderChecklistRow('ED resuscitation team prepared', alert.readinessChecklist.teamPrepared)}
        </div>

        {/* 90-second reply timer & actions */}
        {isPending ? (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 text-slate-300">
                  <Timer className="w-3.5 h-3.5 text-amber-400" />
                  <span>90-second reply SLA timer</span>
                </span>
                <span className="font-mono font-semibold text-amber-300 tabular-nums">
                  {remainingReplySec}s remaining
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#0B1220] overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    remainingReplySec <= 25 ? 'bg-[#E5484D]' : 'bg-amber-400'
                  }`}
                  style={{ width: `${replyPct}%` }}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => respondToPreAlert(alert.id, 'accepted')}
                className="flex-1 min-w-[140px] min-h-[44px] rounded-xl bg-[#2FBF71] hover:bg-[#27ad64] text-[#0B1220] font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Accept</span>
              </button>

              <button
                type="button"
                onClick={() => respondToPreAlert(alert.id, 'declined')}
                className="flex-1 min-w-[140px] min-h-[44px] rounded-xl bg-[#E5484D] hover:bg-[#cf3c41] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <XCircle className="w-4 h-4" />
                <span>Cannot Accept</span>
              </button>

              {alert.role === 'primary' && (
                <button
                  type="button"
                  onClick={() => triggerTimeoutFallback(alert.id)}
                  className="min-h-[44px] px-4 rounded-xl bg-[#0B1220] border border-[#293C5E] text-xs font-medium text-amber-200 hover:bg-[#1C2A45] transition-colors whitespace-nowrap"
                >
                  Simulate 90s timeout
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between text-xs pt-1">
            <span
              className={`font-semibold ${
                alert.status === 'accepted' ? 'text-[#2FBF71]' : 'text-[#E5484D]'
              }`}
            >
              Status:{' '}
              {alert.status === 'accepted'
                ? 'Accepted — bay reserved'
                : alert.status === 'declined'
                ? 'Declined — parallel backup alerted'
                : 'Timed out (90 s) — parallel backup alerted'}
            </span>
            <span className="font-mono text-slate-400">Token {alert.caseToken}</span>
          </div>
        )}
      </motion.div>
    );
  };

  return (
    <div className="max-w-[1380px] mx-auto px-4 lg:px-6 py-5 space-y-5">
      {/* Header row with hospital switcher so judges can watch primary & backup consoles */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-white">Hospital Receiving Console</h1>
            <DataLabel kind="SIMULATED" detail="Zero-integration web panel" />
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Switch between hospitals to monitor primary pre-alerts and automatic parallel backup escalation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 bg-[#0F182A] p-1 rounded-xl border border-[#1C2A45]">
          {hospitals.slice(0, 4).map((h) => {
            const hasPending = preAlerts.some(
              (a) => a.hospitalId === h.id && a.status === 'pending'
            );
            const active = h.id === activeHospital.id;
            const roleTag =
              h.id === primaryHospitalId ? 'Primary' : h.id === backupId ? 'Backup' : '';
            return (
              <button
                key={h.id}
                type="button"
                onClick={() => setFocusedHospitalConsoleId(h.id)}
                className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  active
                    ? 'bg-[#1C2A45] text-white border border-[#293C5E]'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                <span>{h.name.split(' ')[0]}</span>
                {roleTag && (
                  <span
                    className={`text-[10px] font-mono ${
                      roleTag === 'Primary' ? 'text-[#2FBF71]' : 'text-amber-300'
                    }`}
                  >
                    {roleTag}
                  </span>
                )}
                {hasPending && (
                  <span className="w-2 h-2 rounded-full bg-amber-400" aria-label="Pending alert" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 2-column hospital console layout */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-start">
        <div className="space-y-4">
          {/* Active pre-alerts for focused hospital */}
          {alertsForHospital.length > 0 ? (
            alertsForHospital.map(renderPreAlertCard)
          ) : (
            <div className="rounded-2xl bg-[#131E33] border border-[#1C2A45] p-8 text-center space-y-3">
              <div className="text-base font-semibold text-white">
                No active pre-alerts at {activeHospital.name}
              </div>
              <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                Send a pre-alert from the Crew App or click below to dispatch the current Ghatkopar
                stroke case token directly to this console.
              </p>
              <button
                type="button"
                onClick={() => sendPreAlert(activeHospital.id)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2FBF71] hover:bg-[#27ad64] text-[#0B1220] text-xs font-semibold transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send test pre-alert here</span>
              </button>
            </div>
          )}

          {/* Parallel backup escalation mirror so both consoles are visible at once during timeout/decline */}
          {latestBackupAlert && latestBackupAlert.hospitalId !== activeHospital.id && (
            <div className="rounded-2xl bg-amber-500/10 border border-amber-400/50 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-mono text-amber-300 font-semibold">
                  PARALLEL BACKUP ESCALATION · NO RESTART DELAY
                </div>
                <div className="text-sm text-white font-medium mt-0.5">
                  {hospitals.find((h) => h.id === latestBackupAlert.hospitalId)?.name} alerted for{' '}
                  {latestBackupAlert.caseToken} (P90 {latestBackupAlert.etaP90Min} min)
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFocusedHospitalConsoleId(latestBackupAlert.hospitalId)}
                className="px-3.5 py-2 rounded-xl bg-amber-400 text-[#0B1220] text-xs font-semibold hover:bg-amber-300 transition-colors whitespace-nowrap"
              >
                Open backup console
              </button>
            </div>
          )}
        </div>

        {/* Right column: live facility status & learning loop */}
        <aside className="space-y-4">
          <div className="rounded-2xl bg-[#131E33] border border-[#1C2A45] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">{activeHospital.name}</h2>
              <DataLabel kind="SIMULATED" />
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl bg-[#0B1220] p-3">
                <div className="text-slate-400 text-[11px]">ICU beds free</div>
                <div className="font-mono text-lg font-bold text-white tabular-nums mt-0.5">
                  {activeHospital.live.icuBeds}
                </div>
              </div>
              <div className="rounded-xl bg-[#0B1220] p-3">
                <div className="text-slate-400 text-[11px]">Source tier</div>
                <div className="text-xs font-semibold text-slate-200 mt-1">
                  {formatSourceLabel(activeHospital.live.source)}
                </div>
              </div>
              <div className="rounded-xl bg-[#0B1220] p-3">
                <div className="text-slate-400 text-[11px]">CT slot</div>
                <div
                  className={`text-xs font-semibold mt-1 ${
                    activeHospital.live.ctSlotFree ? 'text-[#2FBF71]' : 'text-[#E5484D]'
                  }`}
                >
                  {activeHospital.live.ctSlotFree ? 'Available' : 'Busy / unconfirmed'}
                </div>
              </div>
              <div className="rounded-xl bg-[#0B1220] p-3">
                <div className="text-slate-400 text-[11px]">Neurologist</div>
                <div
                  className={`text-xs font-semibold mt-1 ${
                    activeHospital.live.neurologistOnCall ? 'text-[#2FBF71]' : 'text-[#E5484D]'
                  }`}
                >
                  {activeHospital.live.neurologistOnCall ? 'On call' : 'Unavailable'}
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-[#1C2A45] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Stroke reliability (learned)</span>
                <span className="font-mono font-semibold text-white tabular-nums">
                  {activeHospital.history.acceptRateByCondition.stroke.toFixed(2)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => recordArrivalOutcome(activeHospital.id, 'accepted')}
                  className="flex-1 py-1.5 rounded-lg bg-[#0B1220] border border-[#293C5E] text-[11px] font-medium text-[#2FBF71] hover:bg-[#1C2A45] transition-colors"
                >
                  Log Accepted
                </button>
                <button
                  type="button"
                  onClick={() => recordArrivalOutcome(activeHospital.id, 'bounced')}
                  className="flex-1 py-1.5 rounded-lg bg-[#0B1220] border border-[#293C5E] text-[11px] font-medium text-[#E5484D] hover:bg-[#1C2A45] transition-colors"
                >
                  Log Bounced
                </button>
              </div>
            </div>
          </div>

          {/* Learning loop update log */}
          <div className="rounded-2xl bg-[#131E33] border border-[#1C2A45] p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <TrendingUp className="w-4 h-4 text-[#2FBF71]" />
              <span>Learning loop</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Works with zero hospital integration, improves with every trip.
            </p>

            {learningUpdates.length > 0 ? (
              <div className="space-y-2 pt-1">
                {learningUpdates.slice(0, 4).map((u, idx) => (
                  <div
                    key={`${u.hospitalId}-${idx}`}
                    className="rounded-xl bg-[#0B1220] border border-[#1C2A45] px-3 py-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-white truncate">{u.hospitalName}</span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {u.timestampLabel}
                      </span>
                    </div>
                    <div className="mt-1 font-mono tabular-nums text-[11px]">
                      Reliability {u.previousReliability.toFixed(2)} →{' '}
                      <span
                        className={
                          u.newReliability >= u.previousReliability
                            ? 'text-[#2FBF71] font-semibold'
                            : 'text-[#E5484D] font-semibold'
                        }
                      >
                        {u.newReliability.toFixed(2)}
                      </span>{' '}
                      <span className="text-slate-400 font-sans">
                        ({u.outcome} · {patient.condition})
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl bg-[#0B1220] px-3 py-3 text-[11px] text-slate-400">
                Accept, decline, or log an arrival outcome to watch reliability scores adapt live.
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};

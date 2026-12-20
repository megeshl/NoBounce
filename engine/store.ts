import { create } from 'zustand';

import rawHospitals from '@/data/hospitals.json';
import {
  ACTIVE_TIME_SLOT,
  DEFAULT_CASE_TOKEN,
  DEFAULT_PATIENT_INTAKE,
  DEMO_SCRIPT_STEPS,
  DEMO_TOTAL_SECONDS,
  DPDP_SHARED_FIELDS,
  GHATKOPAR_START,
  SECOND_AMBULANCE_START,
  SIM_EPOCH_MS,
  SURGE_CASE_TOKEN,
} from '@/data/scenario';
import { buildAllFallbackRoutes, fetchLiveOsrmRoutes } from '@/engine/routing';
import { rankHospitals, updateHospitalReliability } from '@/engine/score';
import type {
  AmbulanceUnit,
  AuditEvent,
  EmergencyCondition,
  HospitalRecord,
  LearningUpdate,
  PatientIntake,
  PreAlertRecord,
  RankingResult,
  RouteEstimate,
} from '@/engine/types';

export type AppView = 'crew' | 'hospital' | 'control';

export interface OverrideRecord {
  hospitalId: string;
  hospitalName: string;
  reason: string;
  simTimeLabel: string;
}

export interface QueuedAction {
  id: string;
  label: string;
  payload: string;
}

export interface NoBounceState {
  // Navigation & overlays
  activeView: AppView;
  judgeGuideOpen: boolean;
  auditDrawerOpen: boolean;
  privacyDrawerOpen: boolean;

  // Simulation clock
  simSec: number; // seconds elapsed since 18:30:00
  clockRunning: boolean;

  // Toggles
  monsoonActive: boolean;
  offlineTunnel: boolean;
  syncingNow: boolean;
  showNaiveComparison: boolean;
  includeDoorToTreatment: boolean;
  surgeActive: boolean;

  // Data
  hospitals: HospitalRecord[];
  routes: Record<string, RouteEstimate>;
  routesLoadedLive: boolean;
  patient: PatientIntake;
  hasRecommended: boolean;
  selectedHospitalId: string | null;
  backupHospitalId: string | null;
  focusedHospitalConsoleId: string;
  activeCaseToken: string;
  caseTokenExpired: boolean;

  // Ambulances & pre-alerts
  ambulances: AmbulanceUnit[];
  preAlerts: PreAlertRecord[];
  activeOverride: OverrideRecord | null;
  queuedActions: QueuedAction[];
  auditLog: AuditEvent[];
  learningUpdates: LearningUpdate[];

  // Analytics counters (illustrative scenario)
  bouncesAvoided: number;
  avgMinutesSaved: number;

  // Demo mode state
  demoActive: boolean;
  demoPaused: boolean;
  demoSpeed: 1 | 2 | 4;
  demoSec: number;
  demoPhase:
    | 'idle'
    | 'intro'
    | 'naive_route'
    | 'naive_bounce'
    | 'nobounce_rank'
    | 'prealert'
    | 'fallback'
    | 'comparison';
  demoFollowView: boolean;

  // Derived helper
  getRanking: (activeLoadOverride?: Record<string, number>) => RankingResult;
  getSimTimeLabel: (offsetSec?: number) => string;

  // Actions
  setActiveView: (view: AppView) => void;
  setJudgeGuideOpen: (open: boolean) => void;
  setAuditDrawerOpen: (open: boolean) => void;
  setPrivacyDrawerOpen: (open: boolean) => void;
  setFocusedHospitalConsoleId: (id: string) => void;

  setPatientField: <K extends keyof PatientIntake>(key: K, value: PatientIntake[K]) => void;
  setPatientCondition: (condition: EmergencyCondition) => void;
  toggleMonsoon: () => void;
  toggleOfflineTunnel: () => void;
  toggleNaiveComparison: () => void;
  toggleIncludeDoorToTreatment: () => void;
  toggleSurgeDemo: () => void;

  loadLiveRoutes: () => Promise<void>;
  setRouteGeometry: (
    hospitalId: string,
    polyline: [number, number][],
    distanceKm: number,
    source: RouteEstimate['routeSource']
  ) => void;
  runRecommendation: () => void;
  sendPreAlert: (hospitalId?: string) => void;
  respondToPreAlert: (alertId: string, decision: 'accepted' | 'declined') => void;
  triggerTimeoutFallback: (alertId?: string) => void;
  overrideDestination: (hospitalId: string, reason: string) => void;
  recordArrivalOutcome: (hospitalId: string, outcome: 'accepted' | 'bounced') => void;

  // Simulation ticking & Demo Mode
  tickClock: (deltaRealSec: number) => void;
  startDemo: () => void;
  toggleDemoPause: () => void;
  setDemoSpeed: (speed: 1 | 2 | 4) => void;
  stepDemo: () => void;
  setDemoFollowView: (follow: boolean) => void;
  resetScenario: () => void;
}

const initialHospitals: HospitalRecord[] = JSON.parse(JSON.stringify(rawHospitals));
const initialRoutes = buildAllFallbackRoutes(initialHospitals, false);

export function formatSimClock(simSec: number): string {
  const totalSec = Math.max(0, Math.floor(simSec));
  const ms = SIM_EPOCH_MS + totalSec * 1000;
  const d = new Date(ms);
  const ist = new Date(d.getTime() + (330 + d.getTimezoneOffset()) * 60000);
  const hh = String(ist.getHours()).padStart(2, '0');
  const mm = String(ist.getMinutes()).padStart(2, '0');
  const ss = String(ist.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function makeInitialAuditLog(): AuditEvent[] {
  return [
    {
      id: 'ev-init-1',
      simTimeLabel: '18:30:00',
      simSec: 0,
      actor: 'Control Room',
      kind: 'routing',
      message: 'Dispatch opened for AMB-101 in Ghatkopar East (suspected stroke, evening peak).',
      caseToken: DEFAULT_CASE_TOKEN,
    },
    {
      id: 'ev-init-2',
      simTimeLabel: '18:30:00',
      simSec: 0,
      actor: 'NoBounce Engine',
      kind: 'routing',
      message: 'Loaded 6 fictional Mumbai hospitals; 18:00–21:00 congestion multiplier active.',
    },
  ];
}

function makeInitialAmbulances(): AmbulanceUnit[] {
  return [
    {
      id: 'AMB-101',
      label: 'AMB-101 (Primary)',
      lat: GHATKOPAR_START.lat,
      lng: GHATKOPAR_START.lng,
      originName: GHATKOPAR_START.name,
      condition: 'stroke',
      status: 'idle',
      targetHospitalId: null,
      progress: 0,
    },
  ];
}

function addAudit(
  events: AuditEvent[],
  simSec: number,
  actor: AuditEvent['actor'],
  kind: AuditEvent['kind'],
  message: string,
  extra?: Partial<AuditEvent>
): AuditEvent[] {
  const entry: AuditEvent = {
    id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    simTimeLabel: formatSimClock(simSec),
    simSec,
    actor,
    kind,
    message,
    ...extra,
  };
  return [entry, ...events].slice(0, 80);
}

const COMPLAINT_BY_CONDITION: Record<EmergencyCondition, PatientIntake['complaintCategory']> = {
  stroke: 'Focal weakness / slurred speech',
  stemi: 'Chest pain / diaphoresis',
  trauma: 'High-energy blunt trauma',
  obstetric: 'Acute obstetric distress',
  pediatric: 'Pediatric respiratory distress',
};

export const useNoBounceStore = create<NoBounceState>((set, get) => ({
  activeView: 'control',
  judgeGuideOpen: false,
  auditDrawerOpen: false,
  privacyDrawerOpen: false,

  simSec: 0,
  clockRunning: false,

  monsoonActive: false,
  offlineTunnel: false,
  syncingNow: false,
  showNaiveComparison: true,
  includeDoorToTreatment: false,
  surgeActive: false,

  hospitals: initialHospitals,
  routes: initialRoutes,
  routesLoadedLive: false,
  patient: { ...DEFAULT_PATIENT_INTAKE, vitals: { ...DEFAULT_PATIENT_INTAKE.vitals } },
  hasRecommended: true,
  selectedHospitalId: 'chembur-multi',
  backupHospitalId: 'mulund-neuro',
  focusedHospitalConsoleId: 'chembur-multi',
  activeCaseToken: DEFAULT_CASE_TOKEN,
  caseTokenExpired: false,

  ambulances: makeInitialAmbulances(),
  preAlerts: [],
  activeOverride: null,
  queuedActions: [],
  auditLog: makeInitialAuditLog(),
  learningUpdates: [],

  bouncesAvoided: 14,
  avgMinutesSaved: 19,

  demoActive: false,
  demoPaused: false,
  demoSpeed: 1,
  demoSec: 0,
  demoPhase: 'idle',
  demoFollowView: true,

  getRanking: (activeLoadOverride) => {
    const s = get();
    const activeLoad: Record<string, number> = activeLoadOverride ?? {};
    return rankHospitals(s.hospitals, {
      condition: s.patient.condition,
      routes: s.routes,
      simNowMs: SIM_EPOCH_MS + s.simSec * 1000,
      timeSlot: ACTIVE_TIME_SLOT,
      includeDoorToTreatment: s.includeDoorToTreatment,
      activeLoadByHospital: activeLoad,
    });
  },

  getSimTimeLabel: (offsetSec = 0) => formatSimClock(get().simSec + offsetSec),

  setActiveView: (view) => set({ activeView: view }),
  setJudgeGuideOpen: (open) => set({ judgeGuideOpen: open }),
  setAuditDrawerOpen: (open) => set({ auditDrawerOpen: open }),
  setPrivacyDrawerOpen: (open) => set({ privacyDrawerOpen: open }),
  setFocusedHospitalConsoleId: (id) => set({ focusedHospitalConsoleId: id }),

  setPatientField: (key, value) =>
    set((s) => ({
      patient: { ...s.patient, [key]: value },
    })),

  setPatientCondition: (condition) =>
    set((s) => {
      const nextPatient: PatientIntake = {
        ...s.patient,
        condition,
        complaintCategory: COMPLAINT_BY_CONDITION[condition],
      };
      const ranking = rankHospitals(s.hospitals, {
        condition,
        routes: s.routes,
        simNowMs: SIM_EPOCH_MS + s.simSec * 1000,
        timeSlot: ACTIVE_TIME_SLOT,
        includeDoorToTreatment: s.includeDoorToTreatment,
      });
      const primary = ranking.top3[0]?.hospital.id ?? null;
      const backup =
        ranking.top3.find((r) => r.hospital.id !== primary && r.hospital.id !== 'ghatkopar-civic')
          ?.hospital.id ??
        ranking.top3[1]?.hospital.id ??
        null;

      return {
        patient: nextPatient,
        selectedHospitalId: primary,
        backupHospitalId: backup,
        focusedHospitalConsoleId: primary ?? s.focusedHospitalConsoleId,
        auditLog: addAudit(
          s.auditLog,
          s.simSec,
          'Crew AMB-101',
          'routing',
          `Emergency type updated to ${condition.toUpperCase()}; re-ranked ${ranking.allRanked.length} eligible hospitals (${ranking.filteredOut.length} filtered out).`,
          { caseToken: s.activeCaseToken }
        ),
      };
    }),

  toggleMonsoon: () => {
    const nextMonsoon = !get().monsoonActive;
    const hospitals = get().hospitals;
    const fallbackRoutes = buildAllFallbackRoutes(hospitals, nextMonsoon);
    set((s) => ({
      monsoonActive: nextMonsoon,
      routes: fallbackRoutes,
      auditLog: addAudit(
        s.auditLog,
        s.simSec,
        'Control Room',
        'routing',
        nextMonsoon
          ? 'Monsoon flood layer enabled: Kurla Depot and Hindmata polygons blocked (rule-based detour).'
          : 'Monsoon flood layer cleared: normal peak-hour corridors restored.'
      ),
    }));
    void get().loadLiveRoutes();
  },

  toggleOfflineTunnel: () => {
    const wasOffline = get().offlineTunnel;
    if (!wasOffline) {
      set((s) => ({
        offlineTunnel: true,
        syncingNow: false,
        auditLog: addAudit(
          s.auditLog,
          s.simSec,
          'Crew AMB-101',
          'sync',
          'Connectivity lost (tunnel mode). Cached ranking retained locally; updates queued.'
        ),
      }));
      return;
    }

    // Reconnecting: show "Syncing..." briefly and flush queued actions
    const queuedCount = get().queuedActions.length;
    set((s) => ({
      offlineTunnel: false,
      syncingNow: true,
      auditLog: addAudit(
        s.auditLog,
        s.simSec,
        'Crew AMB-101',
        'sync',
        queuedCount > 0
          ? `Signal restored. Syncing ${queuedCount} queued update${queuedCount > 1 ? 's' : ''}...`
          : 'Signal restored. Local cache confirmed in sync.'
      ),
    }));

    setTimeout(() => {
      set((s) => ({
        syncingNow: false,
        queuedActions: [],
        auditLog:
          queuedCount > 0
            ? addAudit(
                s.auditLog,
                s.simSec,
                'System',
                'sync',
                `All ${queuedCount} queued update${queuedCount > 1 ? 's' : ''} synced cleanly.`
              )
            : s.auditLog,
      }));
    }, 1500);
  },

  toggleNaiveComparison: () =>
    set((s) => ({ showNaiveComparison: !s.showNaiveComparison })),

  toggleIncludeDoorToTreatment: () =>
    set((s) => ({
      includeDoorToTreatment: !s.includeDoorToTreatment,
      auditLog: addAudit(
        s.auditLog,
        s.simSec,
        'NoBounce Engine',
        'routing',
        !s.includeDoorToTreatment
          ? 'ExpectedTime now includes median door-to-treatment minutes.'
          : 'ExpectedTime now displays travel + bounce-risk penalty only.'
      ),
    })),

  toggleSurgeDemo: () => {
    const turningOn = !get().surgeActive;
    if (!turningOn) {
      set((s) => ({
        surgeActive: false,
        ambulances: s.ambulances.filter((a) => a.id !== 'AMB-102'),
        auditLog: addAudit(
          s.auditLog,
          s.simSec,
          'Control Room',
          'surge',
          'Surge simulation cleared (AMB-102 returned to reserve).'
        ),
      }));
      return;
    }

    // Place a second stroke ambulance near Vikhroli while AMB-101 holds Chembur Multispecialty
    const loadMap = { 'chembur-multi': 1 };
    const amb2Ranking = get().getRanking(loadMap);
    const assigned = amb2Ranking.top3[0]?.hospital.id ?? 'mulund-neuro';
    const assignedName =
      get().hospitals.find((h) => h.id === assigned)?.name ?? 'Mulund Heart & Neuro Centre';

    const secondAmb: AmbulanceUnit = {
      id: 'AMB-102',
      label: 'AMB-102 (Surge)',
      lat: SECOND_AMBULANCE_START.lat,
      lng: SECOND_AMBULANCE_START.lng,
      originName: SECOND_AMBULANCE_START.name,
      condition: 'stroke',
      status: 'en_route_nobounce',
      targetHospitalId: assigned,
      progress: 0.28,
    };

    set((s) => ({
      surgeActive: true,
      ambulances: [...s.ambulances.filter((a) => a.id !== 'AMB-102'), secondAmb],
      auditLog: addAudit(
        s.auditLog,
        s.simSec,
        'NoBounce Engine',
        'surge',
        `Surge balancing: AMB-101 holds Chembur slot, so AMB-102 (${SURGE_CASE_TOKEN}) routed to ${assignedName} to avoid double-stacking.`,
        { hospitalId: assigned, caseToken: SURGE_CASE_TOKEN }
      ),
    }));
  },

  loadLiveRoutes: async () => {
    const { hospitals, monsoonActive, offlineTunnel } = get();
    if (offlineTunnel) return;
    const liveRoutes = await fetchLiveOsrmRoutes(hospitals, GHATKOPAR_START, monsoonActive);
    const anyLive = Object.values(liveRoutes).some((r) => r.routeSource === 'osrm');
    set({ routes: liveRoutes, routesLoadedLive: anyLive });
  },

  setRouteGeometry: (hospitalId, polyline, distanceKm, source) => {
    set((s) => {
      const existing = s.routes[hospitalId];
      if (!existing || polyline.length < 2) return {};
      return {
        routes: {
          ...s.routes,
          [hospitalId]: {
            ...existing,
            polyline,
            distanceKm: distanceKm > 0.2 ? distanceKm : existing.distanceKm,
            routeSource: source,
          },
        },
        routesLoadedLive: true,
      };
    });
  },

  runRecommendation: () => {
    const s = get();
    const ranking = s.getRanking();
    const primary = ranking.top3[0];
    const backup =
      ranking.top3.find(
        (r) => r.hospital.id !== primary?.hospital.id && r.hospital.id !== 'ghatkopar-civic'
      ) ?? ranking.top3[1];

    set((state) => ({
      hasRecommended: true,
      selectedHospitalId: primary?.hospital.id ?? null,
      backupHospitalId: backup?.hospital.id ?? null,
      focusedHospitalConsoleId: primary?.hospital.id ?? state.focusedHospitalConsoleId,
      showNaiveComparison: true,
      caseTokenExpired: false,
      ambulances: state.ambulances.map((a) =>
        a.id === 'AMB-101'
          ? {
              ...a,
              status: 'en_route_nobounce',
              targetHospitalId: primary?.hospital.id ?? null,
              progress: Math.max(a.progress, 0.08),
            }
          : a
      ),
      auditLog: addAudit(
        state.auditLog,
        state.simSec,
        'NoBounce Engine',
        'routing',
        primary
          ? `Recommended ${primary.hospital.name} (${primary.expectedTimeMin.toFixed(1)} min expected, ${Math.round(primary.acceptProbability * 100)}% accept) with backup ${backup?.hospital.name ?? 'none'}.`
          : 'No eligible hospitals matched current criteria.',
        { hospitalId: primary?.hospital.id, caseToken: state.activeCaseToken }
      ),
    }));
  },

  sendPreAlert: (hospitalId) => {
    const s = get();
    const ranking = s.getRanking();
    const targetId = hospitalId ?? s.selectedHospitalId ?? ranking.top3[0]?.hospital.id;
    if (!targetId) return;

    if (s.offlineTunnel) {
      const targetName = s.hospitals.find((h) => h.id === targetId)?.name ?? targetId;
      set((state) => ({
        queuedActions: [
          ...state.queuedActions,
          {
            id: `q-${Date.now()}`,
            label: `Pre-alert to ${targetName}`,
            payload: `Token ${state.activeCaseToken}`,
          },
        ],
        auditLog: addAudit(
          state.auditLog,
          state.simSec,
          'Crew AMB-101',
          'sync',
          `Queued pre-alert to ${targetName} while offline in tunnel.`,
          { hospitalId: targetId, caseToken: state.activeCaseToken }
        ),
      }));
      return;
    }

    const targetRank = ranking.allRanked.find((r) => r.hospital.id === targetId);
    const etaP90 = targetRank?.route.etaP90Min ?? 19;
    const targetHospital = s.hospitals.find((h) => h.id === targetId);

    const newAlert: PreAlertRecord = {
      id: `alert-${targetId}-${Math.floor(s.simSec)}`,
      caseToken: s.activeCaseToken,
      ambulanceId: 'AMB-101',
      hospitalId: targetId,
      role: 'primary',
      status: 'pending',
      sentAtSimSec: s.simSec,
      respondBySimSec: s.simSec + 90,
      etaP90Min: etaP90,
      etaCountdownSec: etaP90 * 60,
      patient: { ...s.patient, vitals: { ...s.patient.vitals } },
      readinessChecklist: {
        ctSlotReserved: Boolean(targetHospital?.live.ctSlotFree),
        specialistNotified: Boolean(targetHospital?.live.neurologistOnCall),
        teamPrepared: true,
      },
    };

    set((state) => ({
      preAlerts: [
        newAlert,
        ...state.preAlerts.filter((p) => p.hospitalId !== targetId || p.status !== 'pending'),
      ],
      selectedHospitalId: targetId,
      focusedHospitalConsoleId: targetId,
      caseTokenExpired: false,
      clockRunning: true,
      ambulances: state.ambulances.map((a) =>
        a.id === 'AMB-101'
          ? { ...a, status: 'en_route_nobounce', targetHospitalId: targetId, progress: 0.16 }
          : a
      ),
      auditLog: addAudit(
        state.auditLog,
        state.simSec,
        'Crew AMB-101',
        'alert',
        `Pre-alert sent to ${targetHospital?.name ?? targetId} (P90 ETA ${etaP90} min, 90 s reply SLA). Minimal DPDP payload only.`,
        {
          hospitalId: targetId,
          caseToken: state.activeCaseToken,
          fieldsShared: DPDP_SHARED_FIELDS.map((f) => f.field),
        }
      ),
    }));
  },

  respondToPreAlert: (alertId, decision) => {
    const s = get();
    const targetAlert = s.preAlerts.find((a) => a.id === alertId);
    if (!targetAlert || targetAlert.status !== 'pending') return;

    const hospital = s.hospitals.find((h) => h.id === targetAlert.hospitalId);
    if (!hospital) return;

    if (decision === 'accepted') {
      const updatedAlerts = s.preAlerts.map((a) =>
        a.id === alertId
          ? { ...a, status: 'accepted' as const, respondedAtSimSec: s.simSec }
          : a
      );
      set((state) => ({
        preAlerts: updatedAlerts,
        selectedHospitalId: targetAlert.hospitalId,
        auditLog: addAudit(
          state.auditLog,
          state.simSec,
          'Hospital Console',
          'accept',
          `${hospital.name} ACCEPTED case ${targetAlert.caseToken}. Stroke bay & CT ready.`,
          { hospitalId: hospital.id, caseToken: targetAlert.caseToken }
        ),
      }));
      get().recordArrivalOutcome(hospital.id, 'accepted');
      return;
    }

    // Declined -> trigger immediate parallel backup alert ("No restart delay")
    set((state) => ({
      preAlerts: state.preAlerts.map((a) =>
        a.id === alertId
          ? { ...a, status: 'declined' as const, respondedAtSimSec: s.simSec }
          : a
      ),
      auditLog: addAudit(
        state.auditLog,
        state.simSec,
        'Hospital Console',
        'decline',
        `${hospital.name} marked CANNOT ACCEPT for ${targetAlert.caseToken}.`,
        { hospitalId: hospital.id, caseToken: targetAlert.caseToken }
      ),
    }));
    get().recordArrivalOutcome(hospital.id, 'bounced');
    get().triggerTimeoutFallback(alertId);
  },

  triggerTimeoutFallback: (alertId) => {
    const s = get();
    const primaryAlert = alertId
      ? s.preAlerts.find((a) => a.id === alertId)
      : s.preAlerts.find((a) => a.role === 'primary' && a.status === 'pending');

    const primaryHospitalId = primaryAlert?.hospitalId ?? s.selectedHospitalId ?? 'chembur-multi';
    const primaryName =
      s.hospitals.find((h) => h.id === primaryHospitalId)?.name ?? 'Primary hospital';

    const backupId =
      s.backupHospitalId && s.backupHospitalId !== primaryHospitalId
        ? s.backupHospitalId
        : 'mulund-neuro';
    const backupHospital = s.hospitals.find((h) => h.id === backupId);
    const backupRoute = s.routes[backupId];
    const etaP90 = backupRoute?.etaP90Min ?? 24;

    const alreadyBackup = s.preAlerts.some(
      (a) => a.hospitalId === backupId && a.status === 'pending'
    );

    const backupAlert: PreAlertRecord = {
      id: `alert-backup-${backupId}-${Math.floor(s.simSec)}`,
      caseToken: s.activeCaseToken,
      ambulanceId: 'AMB-101',
      hospitalId: backupId,
      role: 'backup',
      status: 'pending',
      sentAtSimSec: s.simSec,
      respondBySimSec: s.simSec + 90,
      etaP90Min: etaP90,
      etaCountdownSec: etaP90 * 60,
      patient: { ...s.patient, vitals: { ...s.patient.vitals } },
      readinessChecklist: {
        ctSlotReserved: Boolean(backupHospital?.live.ctSlotFree),
        specialistNotified: Boolean(backupHospital?.live.neurologistOnCall),
        teamPrepared: true,
      },
      autoFallbackFrom: primaryName,
    };

    set((state) => ({
      preAlerts: [
        ...(alreadyBackup ? [] : [backupAlert]),
        ...state.preAlerts.map((a) =>
          primaryAlert && a.id === primaryAlert.id && a.status === 'pending'
            ? { ...a, status: 'timed_out' as const, respondedAtSimSec: state.simSec }
            : a
        ),
      ],
      selectedHospitalId: backupId,
      focusedHospitalConsoleId: backupId,
      ambulances: state.ambulances.map((a) =>
        a.id === 'AMB-101'
          ? { ...a, status: 'en_route_nobounce', targetHospitalId: backupId, progress: 0.24 }
          : a
      ),
      auditLog: addAudit(
        addAudit(
          state.auditLog,
          state.simSec,
          'NoBounce Engine',
          'timeout',
          `90-second reply SLA expired at ${primaryName} (${state.activeCaseToken}).`,
          { hospitalId: primaryHospitalId, caseToken: state.activeCaseToken }
        ),
        state.simSec,
        'NoBounce Engine',
        'fallback',
        `Parallel backup alerted: ${backupHospital?.name ?? backupId} (P90 ETA ${etaP90} min) — No restart delay.`,
        {
          hospitalId: backupId,
          caseToken: state.activeCaseToken,
          fieldsShared: DPDP_SHARED_FIELDS.map((f) => f.field),
        }
      ),
    }));
  },

  overrideDestination: (hospitalId, reason) => {
    const s = get();
    const hospital = s.hospitals.find((h) => h.id === hospitalId);
    if (!hospital) return;

    const record: OverrideRecord = {
      hospitalId,
      hospitalName: hospital.name,
      reason,
      simTimeLabel: formatSimClock(s.simSec),
    };

    if (s.offlineTunnel) {
      set((state) => ({
        selectedHospitalId: hospitalId,
        activeOverride: record,
        queuedActions: [
          ...state.queuedActions,
          { id: `q-ov-${Date.now()}`, label: `Override → ${hospital.name}`, payload: reason },
        ],
        auditLog: addAudit(
          state.auditLog,
          state.simSec,
          'Crew AMB-101',
          'override',
          `Crew override (queued offline): ${hospital.name}. Reason: ${reason}.`,
          { hospitalId, caseToken: state.activeCaseToken }
        ),
      }));
      return;
    }

    set((state) => ({
      selectedHospitalId: hospitalId,
      focusedHospitalConsoleId: hospitalId,
      activeOverride: record,
      ambulances: state.ambulances.map((a) =>
        a.id === 'AMB-101' ? { ...a, targetHospitalId: hospitalId } : a
      ),
      auditLog: addAudit(
        state.auditLog,
        state.simSec,
        'Crew AMB-101',
        'override',
        `Crew overrode recommendation to ${hospital.name}. Reason: ${reason}.`,
        { hospitalId, caseToken: state.activeCaseToken }
      ),
    }));
  },

  recordArrivalOutcome: (hospitalId, outcome) => {
    const s = get();
    const idx = s.hospitals.findIndex((h) => h.id === hospitalId);
    if (idx === -1) return;

    const target = s.hospitals[idx];
    const { updatedHospital, previousReliability, newReliability } = updateHospitalReliability(
      target,
      s.patient.condition,
      ACTIVE_TIME_SLOT,
      outcome
    );

    const nextHospitals = [...s.hospitals];
    nextHospitals[idx] = updatedHospital;

    const update: LearningUpdate = {
      hospitalId,
      hospitalName: target.name,
      condition: s.patient.condition === 'pediatric' ? 'obstetric' : s.patient.condition,
      timeSlot: ACTIVE_TIME_SLOT,
      previousReliability,
      newReliability,
      outcome,
      timestampLabel: formatSimClock(s.simSec),
    };

    set((state) => ({
      hospitals: nextHospitals,
      learningUpdates: [update, ...state.learningUpdates].slice(0, 12),
      caseTokenExpired: outcome === 'accepted',
      bouncesAvoided:
        outcome === 'accepted' && hospitalId !== 'ghatkopar-civic'
          ? state.bouncesAvoided + 1
          : state.bouncesAvoided,
      ambulances: state.ambulances.map((a) =>
        a.id === 'AMB-101'
          ? { ...a, status: outcome === 'accepted' ? 'handover' : 'bounced', progress: 1 }
          : a
      ),
      auditLog: addAudit(
        state.auditLog,
        state.simSec,
        'NoBounce Engine',
        'learning',
        `Learning loop updated ${target.name} (${update.condition}, ${ACTIVE_TIME_SLOT}): Reliability ${previousReliability.toFixed(2)} → ${newReliability.toFixed(2)} after ${outcome} outcome.`,
        { hospitalId, caseToken: state.activeCaseToken }
      ),
    }));
  },

  tickClock: (deltaRealSec) => {
    const s = get();
    if (!s.clockRunning && !s.demoActive) return;

    // Demo Mode deterministic timeline driver
    if (s.demoActive && !s.demoPaused) {
      const nextDemoSec = Math.min(DEMO_TOTAL_SECONDS, s.demoSec + deltaRealSec * s.demoSpeed);
      const step =
        DEMO_SCRIPT_STEPS.find((st) => nextDemoSec >= st.startSec && nextDemoSec < st.endSec) ??
        DEMO_SCRIPT_STEPS[DEMO_SCRIPT_STEPS.length - 1];

      const prevPhase = s.demoPhase;
      const nextPhase = step.phase;
      const phaseChanged = prevPhase !== nextPhase;

      // Advance simulation clock proportionally (100 demo sec ≈ 12 min of scenario + 90s SLA)
      const nextSimSec = s.simSec + deltaRealSec * s.demoSpeed;

      // Update countdown timers on pending pre-alerts
      const updatedAlerts = s.preAlerts.map((a) =>
        a.status === 'pending'
          ? { ...a, etaCountdownSec: Math.max(0, a.etaCountdownSec - deltaRealSec * s.demoSpeed * 6) }
          : a
      );

      set({
        demoSec: nextDemoSec,
        demoPhase: nextPhase,
        simSec: nextSimSec,
        preAlerts: updatedAlerts,
        activeView: s.demoFollowView && phaseChanged ? step.recommendedView : s.activeView,
      });

      if (phaseChanged) {
        applyDemoPhaseTransition(nextPhase, get, set);
      } else {
        // Animate ambulance progress smoothly along active route
        updateDemoAmbulanceProgress(nextPhase, nextDemoSec, step.startSec, step.endSec, set);
      }

      if (nextDemoSec >= DEMO_TOTAL_SECONDS) {
        set({ demoPaused: true });
      }
      return;
    }

    // Normal ambient simulation ticking
    if (s.clockRunning) {
      const nextSimSec = s.simSec + deltaRealSec;
      set((state) => ({
        simSec: nextSimSec,
        preAlerts: state.preAlerts.map((a) =>
          a.status === 'pending'
            ? { ...a, etaCountdownSec: Math.max(0, a.etaCountdownSec - deltaRealSec) }
            : a
        ),
      }));

      const expiredPrimary = get().preAlerts.find(
        (a) => a.role === 'primary' && a.status === 'pending' && nextSimSec >= a.respondBySimSec
      );
      if (expiredPrimary) {
        get().triggerTimeoutFallback(expiredPrimary.id);
      }
    }
  },

  startDemo: () => {
    const freshHospitals: HospitalRecord[] = JSON.parse(JSON.stringify(rawHospitals));
    const freshRoutes = buildAllFallbackRoutes(freshHospitals, false);
    set({
      hospitals: freshHospitals,
      routes: freshRoutes,
      monsoonActive: false,
      offlineTunnel: false,
      syncingNow: false,
      surgeActive: false,
      includeDoorToTreatment: false,
      showNaiveComparison: true,
      activeOverride: null,
      caseTokenExpired: false,
      patient: { ...DEFAULT_PATIENT_INTAKE, vitals: { ...DEFAULT_PATIENT_INTAKE.vitals } },
      simSec: 0,
      clockRunning: false,
      demoActive: true,
      demoPaused: false,
      demoSec: 0,
      demoPhase: 'intro',
      selectedHospitalId: 'chembur-multi',
      backupHospitalId: 'mulund-neuro',
      focusedHospitalConsoleId: 'chembur-multi',
      preAlerts: [],
      learningUpdates: [],
      ambulances: makeInitialAmbulances(),
      activeView: get().demoFollowView ? 'control' : get().activeView,
      auditLog: addAudit(
        makeInitialAuditLog(),
        0,
        'System',
        'routing',
        'Demo Mode started: 100-second Ghatkopar stroke scenario (6:30 pm peak).'
      ),
    });
  },

  toggleDemoPause: () => set((s) => ({ demoPaused: !s.demoPaused })),

  setDemoSpeed: (speed) => set({ demoSpeed: speed }),

  stepDemo: () => {
    const s = get();
    const currentIdx = DEMO_SCRIPT_STEPS.findIndex((st) => st.phase === s.demoPhase);
    const nextIdx = currentIdx < 0 ? 0 : (currentIdx + 1) % DEMO_SCRIPT_STEPS.length;
    const targetStep = DEMO_SCRIPT_STEPS[nextIdx];

    if (!s.demoActive || nextIdx === 0) {
      get().startDemo();
      set({ demoPaused: true });
      return;
    }

    set({
      demoActive: true,
      demoPaused: true,
      demoSec: targetStep.startSec + 0.1,
      demoPhase: targetStep.phase,
      activeView: s.demoFollowView ? targetStep.recommendedView : s.activeView,
    });
    applyDemoPhaseTransition(targetStep.phase, get, set);
  },

  setDemoFollowView: (follow) => set({ demoFollowView: follow }),

  resetScenario: () => {
    const freshHospitals: HospitalRecord[] = JSON.parse(JSON.stringify(rawHospitals));
    const freshRoutes = buildAllFallbackRoutes(freshHospitals, false);
    set({
      hospitals: freshHospitals,
      routes: freshRoutes,
      monsoonActive: false,
      offlineTunnel: false,
      syncingNow: false,
      surgeActive: false,
      includeDoorToTreatment: false,
      showNaiveComparison: true,
      activeOverride: null,
      queuedActions: [],
      caseTokenExpired: false,
      patient: { ...DEFAULT_PATIENT_INTAKE, vitals: { ...DEFAULT_PATIENT_INTAKE.vitals } },
      simSec: 0,
      clockRunning: false,
      demoActive: false,
      demoPaused: false,
      demoSec: 0,
      demoPhase: 'idle',
      selectedHospitalId: 'chembur-multi',
      backupHospitalId: 'mulund-neuro',
      focusedHospitalConsoleId: 'chembur-multi',
      preAlerts: [],
      learningUpdates: [],
      bouncesAvoided: 14,
      avgMinutesSaved: 19,
      ambulances: makeInitialAmbulances(),
      auditLog: makeInitialAuditLog(),
    });
  },
}));

function applyDemoPhaseTransition(
  phase: NoBounceState['demoPhase'],
  get: () => NoBounceState,
  set: (partial: Partial<NoBounceState> | ((s: NoBounceState) => Partial<NoBounceState>)) => void
) {
  switch (phase) {
    case 'naive_route':
      set((s) => ({
        showNaiveComparison: true,
        selectedHospitalId: 'ghatkopar-civic',
        ambulances: s.ambulances.map((a) =>
          a.id === 'AMB-101'
            ? { ...a, status: 'en_route_naive', targetHospitalId: 'ghatkopar-civic', progress: 0.25 }
            : a
        ),
        auditLog: addAudit(
          s.auditLog,
          s.simSec,
          'System',
          'routing',
          'Naive baseline routes AMB-101 to nearest facility: Ghatkopar Civic Hospital (6 min).'
        ),
      }));
      break;
    case 'naive_bounce':
      set((s) => ({
        ambulances: s.ambulances.map((a) =>
          a.id === 'AMB-101'
            ? { ...a, status: 'bounced', targetHospitalId: 'ghatkopar-civic', progress: 1 }
            : a
        ),
        auditLog: addAudit(
          s.auditLog,
          s.simSec,
          'Hospital Console',
          'bounce',
          'BOUNCED at Ghatkopar Civic Hospital — No CT slot. No neurologist. Redirect adds ~32 min (~38 min total).',
          { hospitalId: 'ghatkopar-civic', caseToken: s.activeCaseToken }
        ),
      }));
      break;
    case 'nobounce_rank':
      set((s) => ({
        selectedHospitalId: 'chembur-multi',
        backupHospitalId: 'mulund-neuro',
        focusedHospitalConsoleId: 'chembur-multi',
        ambulances: s.ambulances.map((a) =>
          a.id === 'AMB-101'
            ? { ...a, status: 'en_route_nobounce', targetHospitalId: 'chembur-multi', progress: 0.15 }
            : a
        ),
        auditLog: addAudit(
          s.auditLog,
          s.simSec,
          'NoBounce Engine',
          'routing',
          'NoBounce ranks Chembur Multispecialty #1 (16.0 min expected, 92% accept) over Ghatkopar Civic (21.0 min expected, 40% accept).',
          { hospitalId: 'chembur-multi', caseToken: s.activeCaseToken }
        ),
      }));
      break;
    case 'prealert':
      get().sendPreAlert('chembur-multi');
      break;
    case 'fallback':
      get().triggerTimeoutFallback();
      break;
    case 'comparison':
      get().recordArrivalOutcome('mulund-neuro', 'accepted');
      set((s) => ({
        bouncesAvoided: 15,
        avgMinutesSaved: 22,
        ambulances: s.ambulances.map((a) =>
          a.id === 'AMB-101' ? { ...a, status: 'handover', progress: 1 } : a
        ),
      }));
      break;
    default:
      break;
  }
}

function updateDemoAmbulanceProgress(
  phase: NoBounceState['demoPhase'],
  demoSec: number,
  startSec: number,
  endSec: number,
  set: (partial: Partial<NoBounceState> | ((s: NoBounceState) => Partial<NoBounceState>)) => void
) {
  const frac = Math.min(1, Math.max(0, (demoSec - startSec) / Math.max(1, endSec - startSec)));
  if (phase === 'naive_route') {
    set((s) => ({
      ambulances: s.ambulances.map((a) =>
        a.id === 'AMB-101' ? { ...a, progress: frac } : a
      ),
    }));
  } else if (phase === 'nobounce_rank' || phase === 'prealert') {
    set((s) => ({
      ambulances: s.ambulances.map((a) =>
        a.id === 'AMB-101' ? { ...a, progress: 0.1 + frac * 0.45 } : a
      ),
    }));
  } else if (phase === 'fallback') {
    set((s) => ({
      ambulances: s.ambulances.map((a) =>
        a.id === 'AMB-101' ? { ...a, progress: 0.4 + frac * 0.45 } : a
      ),
    }));
  }
}

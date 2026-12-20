import type { EmergencyCondition, FloodZone, PatientIntake, TimeSlotKey } from '@/engine/types';

// Simulation clock epoch: 6:30 pm IST on a monsoon-ready weekday evening
export const SIM_EPOCH_ISO = '2026-12-20T18:30:00+05:30';
export const SIM_EPOCH_MS = Date.parse(SIM_EPOCH_ISO);
export const ACTIVE_TIME_SLOT: TimeSlotKey = '18:00-21:00';

export const GHATKOPAR_START = {
  name: 'Ghatkopar East (LBS Marg / Pant Nagar)',
  lat: 19.0860,
  lng: 72.9080,
};

export const SECOND_AMBULANCE_START = {
  name: 'Vikhroli Parksite (EEH Junction)',
  lat: 19.1045,
  lng: 72.9225,
};

export const DEFAULT_CASE_TOKEN = 'NB-GKP-4821';
export const SURGE_CASE_TOKEN = 'NB-VKL-4894';

export const DEFAULT_PATIENT_INTAKE: PatientIntake = {
  ageBand: '60-74',
  complaintCategory: 'Focal weakness / slurred speech',
  condition: 'stroke',
  vitals: {
    bp: '178/102',
    hr: 96,
    spo2: 95,
    gcs: 13,
    fastScore: 'FAST 3/3 (LKW 40 min)',
  },
};

export const CONDITION_LABELS: Record<EmergencyCondition, string> = {
  stroke: 'Stroke',
  stemi: 'STEMI',
  trauma: 'Trauma',
  obstetric: 'Obstetric',
  pediatric: 'Pediatric',
};

export const CONDITION_REQUIRED_CAPS: Record<EmergencyCondition, string> = {
  stroke: 'CT scanner + Neurology',
  stemi: 'Cath lab',
  trauma: 'Trauma team + Blood bank',
  obstetric: 'NICU',
  pediatric: 'NICU + Ventilators',
};

export const OVERRIDE_REASONS = [
  'Patient / family preference',
  'Active traffic blockade on route',
  'Crew clinical judgement',
  'Direct physician referral',
] as const;

export const DPDP_SHARED_FIELDS = [
  { field: 'Case token', example: DEFAULT_CASE_TOKEN, purpose: 'Anonymous correlation; expires on handover' },
  { field: 'Age band', example: '60-74', purpose: 'Clinical dose & protocol readiness' },
  { field: 'Suspected condition', example: 'Stroke', purpose: 'Specialty bay & CT slot preparation' },
  { field: 'Complaint category', example: 'Focal weakness / slurred speech', purpose: 'Triage team briefing' },
  { field: 'Vitals summary', example: 'BP 178/102 · HR 96 · SpO₂ 95% · GCS 13', purpose: 'Resuscitation prep' },
  { field: 'P90 ETA', example: '19 min', purpose: 'Time specialist & scanner arrival' },
] as const;

export const DPDP_EXCLUDED_FIELDS = [
  'Full name',
  'Aadhaar / ABHA ID',
  'Phone number',
  'Residential address',
  'Insurance / billing details',
] as const;

// Simulated Mumbai monsoon waterlogging zones (Hindmata & low-lying Kurla)
export const FLOOD_ZONES: FloodZone[] = [
  {
    id: 'kurla-lowlying',
    name: 'Kurla Depot & Bail Bazar',
    locality: 'Low-lying Kurla (SCLR / LBS)',
    polygon: [
      [19.0762, 72.8745],
      [19.0750, 72.8888],
      [19.0642, 72.8878],
      [19.0650, 72.8725],
    ],
  },
  {
    id: 'hindmata-flood',
    name: 'Hindmata Junction',
    locality: 'Dadar East / Dr. B.A. Road',
    polygon: [
      [19.0170, 72.8425],
      [19.0158, 72.8520],
      [19.0072, 72.8508],
      [19.0085, 72.8415],
    ],
  },
];

// Time-of-day congestion multiplier profile (simulated, 6:30 pm peak)
export interface CorridorProfile {
  corridorName: string;
  baseFreeFlowMin: number;
  peakMultiplier: number;
  p90SpreadFactor: number;
  distanceKm: number;
  affectedByFloodZone?: string;
  monsoonDetourExtraMin?: number;
}

export const CORRIDOR_PROFILES: Record<string, CorridorProfile> = {
  'ghatkopar-civic': {
    corridorName: 'LBS Marg South',
    baseFreeFlowMin: 4.3,
    peakMultiplier: 1.40,
    p90SpreadFactor: 1.45,
    distanceKm: 1.8,
  },
  'chembur-multi': {
    corridorName: 'Eastern Express Hwy South',
    baseFreeFlowMin: 9.8,
    peakMultiplier: 1.43,
    p90SpreadFactor: 1.36,
    distanceKm: 5.4,
  },
  'mulund-neuro': {
    corridorName: 'Eastern Express Hwy North',
    baseFreeFlowMin: 13.8,
    peakMultiplier: 1.30,
    p90SpreadFactor: 1.33,
    distanceKm: 11.2,
  },
  'sion-general': {
    corridorName: 'SCLR & Sion-Trombay Rd',
    baseFreeFlowMin: 10.6,
    peakMultiplier: 1.60,
    p90SpreadFactor: 1.41,
    distanceKm: 7.8,
    affectedByFloodZone: 'Kurla Depot & Bail Bazar',
    monsoonDetourExtraMin: 8,
  },
  'parel-tertiary': {
    corridorName: 'EEH & Dr. B.A. Road',
    baseFreeFlowMin: 13.8,
    peakMultiplier: 1.59,
    p90SpreadFactor: 1.36,
    distanceKm: 12.8,
    affectedByFloodZone: 'Hindmata Junction',
    monsoonDetourExtraMin: 8,
  },
  'bandra-medical': {
    corridorName: 'SCLR Westbound',
    baseFreeFlowMin: 12.5,
    peakMultiplier: 1.52,
    p90SpreadFactor: 1.38,
    distanceKm: 10.4,
    affectedByFloodZone: 'Kurla Depot & Bail Bazar',
    monsoonDetourExtraMin: 7,
  },
};

export interface DemoStep {
  id: number;
  startSec: number;
  endSec: number;
  title: string;
  caption: string;
  recommendedView: 'crew' | 'hospital' | 'control';
  phase: 'intro' | 'naive_route' | 'naive_bounce' | 'nobounce_rank' | 'prealert' | 'fallback' | 'comparison';
}

// 100-second deterministic scripted demo timeline
export const DEMO_SCRIPT_STEPS: DemoStep[] = [
  {
    id: 1,
    startSec: 0,
    endSec: 12,
    title: '6:30 pm · Stroke call in Ghatkopar',
    caption: 'Rush-hour traffic builds across Eastern Express Highway. Ambulance AMB-101 picks up a suspected stroke patient (age 60–74, FAST 3/3).',
    recommendedView: 'control',
    phase: 'intro',
  },
  {
    id: 2,
    startSec: 12,
    endSec: 26,
    title: 'Naive routing picks nearest hospital',
    caption: 'A distance-only system chooses Ghatkopar Civic Hospital (6 min away) despite stale data and no live CT confirmation.',
    recommendedView: 'crew',
    phase: 'naive_route',
  },
  {
    id: 3,
    startSec: 26,
    endSec: 40,
    title: 'Bounced at the door (~38 min lost)',
    caption: 'No CT slot. No neurologist on call. Crew must load back up and redirect to Chembur Multispecialty in evening traffic.',
    recommendedView: 'crew',
    phase: 'naive_bounce',
  },
  {
    id: 4,
    startSec: 40,
    endSec: 58,
    title: 'Reset & run NoBounce matching',
    caption: 'NoBounce filters out ineligible hospitals, decays stale signals, and ranks Chembur Multispecialty #1 (16 min expected vs 21 min).',
    recommendedView: 'crew',
    phase: 'nobounce_rank',
  },
  {
    id: 5,
    startSec: 58,
    endSec: 72,
    title: 'Pre-alert sent with P90 ETA (19 min)',
    caption: 'Zero PII leaves the ambulance — only case token NB-GKP-4821, vitals, and P90 ETA. A 90-second reply timer starts on the hospital console.',
    recommendedView: 'hospital',
    phase: 'prealert',
  },
  {
    id: 6,
    startSec: 72,
    endSec: 86,
    title: '90 s timeout → parallel backup alert',
    caption: 'When Chembur misses the 90-second SLA, Mulund Heart & Neuro Centre is alerted in parallel — no restart delay. Crew stays informed.',
    recommendedView: 'hospital',
    phase: 'fallback',
  },
  {
    id: 7,
    startSec: 86,
    endSec: 100,
    title: 'Result: ~22 minutes saved (simulated)',
    caption: 'Naive bounce workflow takes ~38 min to definitive stroke acceptance; NoBounce expects ~16 min and updates hospital reliability.',
    recommendedView: 'control',
    phase: 'comparison',
  },
];

export const DEMO_TOTAL_SECONDS = 100;

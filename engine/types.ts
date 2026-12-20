export type DataSourceTier = 'api' | 'status_ping' | 'crew_feedback' | 'static';

export type EmergencyCondition = 'stroke' | 'stemi' | 'trauma' | 'obstetric' | 'pediatric';

export type HistoryConditionKey = 'stroke' | 'stemi' | 'trauma' | 'obstetric';

export type TimeSlotKey =
  | '00:00-06:00'
  | '06:00-12:00'
  | '12:00-18:00'
  | '18:00-21:00'
  | '21:00-24:00';

export interface HospitalCapabilities {
  ct: boolean;
  mri: boolean;
  cathLab: boolean;
  neurosurgery: boolean;
  nicu: boolean;
  traumaTeam: boolean;
  bloodBank: boolean;
  ventilators: number;
}

export interface HospitalLiveStatus {
  icuBeds: number;
  ctSlotFree: boolean;
  neurologistOnCall: boolean;
  updatedAt: string;
  source: DataSourceTier;
}

export interface HospitalRecord {
  id: string;
  name: string;
  locality?: string;
  lat: number;
  lng: number;
  capabilities: HospitalCapabilities;
  live: HospitalLiveStatus;
  history: {
    acceptRateByCondition: Record<HistoryConditionKey, number>;
    acceptRateByTimeSlot: Record<TimeSlotKey, number>;
  };
  doorToTreatmentMin: Record<HistoryConditionKey, number>;
}

export interface RouteEstimate {
  hospitalId: string;
  etaP50Min: number;
  etaP90Min: number;
  distanceKm: number;
  corridorName: string;
  congestionMultiplier: number;
  polyline: [number, number][];
  avoidedFloodZones: string[];
  routeSource: 'osrm' | 'google_routes' | 'fallback';
}

export interface ScoreBreakdown {
  capabilityFit: number;
  liveSignal: number;
  ageMinutes: number;
  freshness: number;
  sourceWeight: number;
  liveWeighted: number;
  timeOfDayFactor: number;
  learnedReliability: number;
  activeLoadPenalty: number;
  weights: {
    w1: number;
    w2: number;
    w3: number;
    w4: number;
  };
  doorToTreatmentMin: number;
  includedDoorToTreatment: boolean;
  penaltyToNextBestMin: number;
  bounceRiskPenaltyMin: number;
}

export interface RankedHospital {
  hospital: HospitalRecord;
  route: RouteEstimate;
  acceptProbability: number;
  expectedTimeMin: number;
  expectedTimeWithDoorMin: number;
  reason: string;
  breakdown: ScoreBreakdown;
  isStale: boolean;
  confidenceLevel: 'high' | 'medium' | 'low';
}

export interface FilteredHospital {
  hospital: HospitalRecord;
  missingCapabilities: string[];
}

export interface RankingResult {
  top3: RankedHospital[];
  allRanked: RankedHospital[];
  filteredOut: FilteredHospital[];
  nearestHospital: RankedHospital | null;
}

export interface PatientIntake {
  ageBand: '0-12' | '13-39' | '40-59' | '60-74' | '75+';
  complaintCategory:
    | 'Focal weakness / slurred speech'
    | 'Chest pain / diaphoresis'
    | 'High-energy blunt trauma'
    | 'Acute obstetric distress'
    | 'Pediatric respiratory distress';
  condition: EmergencyCondition;
  vitals: {
    bp: string;
    hr: number;
    spo2: number;
    gcs: number;
    fastScore?: string;
  };
}

export interface PreAlertRecord {
  id: string;
  caseToken: string;
  ambulanceId: string;
  hospitalId: string;
  role: 'primary' | 'backup';
  status: 'pending' | 'accepted' | 'declined' | 'timed_out' | 'expired';
  sentAtSimSec: number;
  respondBySimSec: number;
  etaP90Min: number;
  etaCountdownSec: number;
  patient: PatientIntake;
  readinessChecklist: {
    ctSlotReserved: boolean;
    specialistNotified: boolean;
    teamPrepared: boolean;
  };
  respondedAtSimSec?: number;
  autoFallbackFrom?: string;
}

export interface AmbulanceUnit {
  id: string;
  label: string;
  lat: number;
  lng: number;
  originName: string;
  condition: EmergencyCondition;
  status: 'idle' | 'en_route_naive' | 'bounced' | 'en_route_nobounce' | 'handover';
  targetHospitalId: string | null;
  progress: number; // 0..1 along polyline
}

export interface AuditEvent {
  id: string;
  simTimeLabel: string;
  simSec: number;
  actor: 'Crew AMB-101' | 'Crew AMB-102' | 'NoBounce Engine' | 'Hospital Console' | 'Control Room' | 'System';
  kind: 'alert' | 'accept' | 'decline' | 'timeout' | 'fallback' | 'override' | 'learning' | 'sync' | 'routing' | 'bounce' | 'surge';
  message: string;
  hospitalId?: string;
  caseToken?: string;
  fieldsShared?: string[];
}

export interface LearningUpdate {
  hospitalId: string;
  hospitalName: string;
  condition: HistoryConditionKey;
  timeSlot: TimeSlotKey;
  previousReliability: number;
  newReliability: number;
  outcome: 'accepted' | 'bounced';
  timestampLabel: string;
}

export interface FloodZone {
  id: string;
  name: string;
  locality: string;
  polygon: [number, number][];
}

import type {
  DataSourceTier,
  EmergencyCondition,
  FilteredHospital,
  HistoryConditionKey,
  HospitalRecord,
  RankedHospital,
  RankingResult,
  RouteEstimate,
  ScoreBreakdown,
  TimeSlotKey,
} from '@/engine/types';

export const SOURCE_TIER_WEIGHTS: Record<DataSourceTier, number> = {
  api: 1.0,
  status_ping: 0.7,
  crew_feedback: 0.5,
  static: 0.3,
};

export const SCORE_WEIGHTS = {
  w1: 0.20, // capabilityFit
  w2: 0.30, // liveSignal * freshness * sourceWeight
  w3: 0.20, // timeOfDayFactor
  w4: 0.30, // learnedReliability
} as const;

export const DEFAULT_PENALTY_TO_NEXT_BEST_MIN = 25;
export const FRESHNESS_DECAY_MINUTES = 15;
export const STALE_THRESHOLD_MINUTES = 12;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function mapConditionToHistoryKey(condition: EmergencyCondition): HistoryConditionKey {
  if (condition === 'pediatric') return 'obstetric';
  return condition;
}

export function getRequiredCapabilitiesMissing(
  hospital: HospitalRecord,
  condition: EmergencyCondition
): string[] {
  const c = hospital.capabilities;
  const missing: string[] = [];

  switch (condition) {
    case 'stroke':
      if (!c.ct) missing.push('CT scanner');
      if (!c.neurosurgery) missing.push('Neurology / neurosurgery');
      break;
    case 'stemi':
      if (!c.cathLab) missing.push('Cath lab');
      break;
    case 'trauma':
      if (!c.traumaTeam) missing.push('Trauma team');
      if (!c.bloodBank) missing.push('Blood bank');
      break;
    case 'obstetric':
      if (!c.nicu) missing.push('NICU');
      break;
    case 'pediatric':
      if (!c.nicu) missing.push('NICU');
      if (c.ventilators < 4) missing.push('Pediatric ventilators');
      break;
  }

  return missing;
}

export function filterEligibleHospitals(
  hospitals: HospitalRecord[],
  condition: EmergencyCondition
): { eligible: HospitalRecord[]; filteredOut: FilteredHospital[] } {
  const eligible: HospitalRecord[] = [];
  const filteredOut: FilteredHospital[] = [];

  for (const hospital of hospitals) {
    const missing = getRequiredCapabilitiesMissing(hospital, condition);
    if (missing.length === 0) {
      eligible.push(hospital);
    } else {
      filteredOut.push({ hospital, missingCapabilities: missing });
    }
  }

  return { eligible, filteredOut };
}

export function computeFreshness(ageMinutes: number): number {
  const safeAge = Math.max(0, ageMinutes);
  return Math.exp(-safeAge / FRESHNESS_DECAY_MINUTES);
}

export function computeAgeMinutes(updatedAtIso: string, simNowMs: number): number {
  const updatedMs = Date.parse(updatedAtIso);
  if (Number.isNaN(updatedMs)) return 60;
  return Math.max(0, (simNowMs - updatedMs) / 60000);
}

export function computeCapabilityFit(
  hospital: HospitalRecord,
  condition: EmergencyCondition
): number {
  const c = hospital.capabilities;
  switch (condition) {
    case 'stroke': {
      let fit = 0.65;
      if (c.mri) fit += 0.15;
      if (c.cathLab) fit += 0.10;
      if (c.ventilators >= 10) fit += 0.10;
      return clamp(fit, 0, 1);
    }
    case 'stemi': {
      let fit = 0.70;
      if (c.ventilators >= 10) fit += 0.15;
      if (c.bloodBank) fit += 0.15;
      return clamp(fit, 0, 1);
    }
    case 'trauma': {
      let fit = 0.65;
      if (c.ct) fit += 0.15;
      if (c.neurosurgery) fit += 0.10;
      if (c.ventilators >= 12) fit += 0.10;
      return clamp(fit, 0, 1);
    }
    case 'obstetric':
    case 'pediatric': {
      let fit = 0.70;
      if (c.bloodBank) fit += 0.15;
      if (c.ventilators >= 10) fit += 0.15;
      return clamp(fit, 0, 1);
    }
  }
}

export function computeLiveSignal(
  hospital: HospitalRecord,
  condition: EmergencyCondition
): number {
  const { ctSlotFree, neurologistOnCall, icuBeds } = hospital.live;
  const bedFactor = clamp(icuBeds / 5, 0, 1);

  if (condition === 'stroke') {
    return clamp(
      (ctSlotFree ? 0.45 : 0) + (neurologistOnCall ? 0.40 : 0) + bedFactor * 0.15,
      0,
      1
    );
  }
  return clamp((ctSlotFree ? 0.35 : 0) + (neurologistOnCall ? 0.15 : 0) + bedFactor * 0.5, 0, 1);
}

export function formatSourceLabel(source: DataSourceTier): string {
  switch (source) {
    case 'api':
      return 'Hospital API';
    case 'status_ping':
      return 'Status ping';
    case 'crew_feedback':
      return 'Crew feedback';
    case 'static':
      return 'Static baseline';
  }
}

export function formatScoreReason(
  hospital: HospitalRecord,
  condition: EmergencyCondition,
  acceptProbability: number,
  ageMinutes: number,
  activeLoadCount: number
): string {
  const parts: string[] = [];
  if (condition === 'stroke') {
    parts.push(hospital.live.ctSlotFree ? 'CT free' : 'CT busy');
    parts.push(hospital.live.neurologistOnCall ? 'neurologist on call' : 'no neurologist');
  } else {
    parts.push(`${hospital.live.icuBeds} ICU beds`);
  }

  parts.push(`${Math.round(acceptProbability * 100)}% likely to accept`);

  if (ageMinutes < 1) {
    parts.push('updated just now');
  } else {
    parts.push(`data ${Math.round(ageMinutes)} min old`);
  }

  if (activeLoadCount > 0) {
    parts.push(`${activeLoadCount} inbound case${activeLoadCount > 1 ? 's' : ''}`);
  }

  return parts.join(', ');
}

export interface RankOptions {
  condition: EmergencyCondition;
  routes: Record<string, RouteEstimate>;
  simNowMs: number;
  timeSlot: TimeSlotKey;
  penaltyToNextBestMin?: number;
  includeDoorToTreatment?: boolean;
  /** Simulated active inbound ambulance load per hospital ID for surge balancing */
  activeLoadByHospital?: Record<string, number>;
}

export function rankHospitals(
  hospitals: HospitalRecord[],
  options: RankOptions
): RankingResult {
  const {
    condition,
    routes,
    simNowMs,
    timeSlot,
    penaltyToNextBestMin = DEFAULT_PENALTY_TO_NEXT_BEST_MIN,
    includeDoorToTreatment = false,
    activeLoadByHospital = {},
  } = options;

  const historyKey = mapConditionToHistoryKey(condition);
  const { eligible, filteredOut } = filterEligibleHospitals(hospitals, condition);

  const ranked: RankedHospital[] = eligible.map((hospital) => {
    const route = routes[hospital.id];
    const ageMinutes = computeAgeMinutes(hospital.live.updatedAt, simNowMs);
    const freshness = computeFreshness(ageMinutes);
    const sourceWeight = SOURCE_TIER_WEIGHTS[hospital.live.source];
    const capabilityFit = computeCapabilityFit(hospital, condition);
    const liveSignal = computeLiveSignal(hospital, condition);
    const liveWeighted = liveSignal * freshness * sourceWeight;
    const timeOfDayFactor = hospital.history.acceptRateByTimeSlot[timeSlot] ?? 0.7;
    const learnedReliability = hospital.history.acceptRateByCondition[historyKey] ?? 0.7;
    const activeLoadCount = activeLoadByHospital[hospital.id] ?? 0;
    // Surge balancing penalty when another ambulance is already assigned to the same hospital
    const activeLoadPenalty = activeLoadCount * 0.24;

    const rawAccept =
      SCORE_WEIGHTS.w1 * capabilityFit +
      SCORE_WEIGHTS.w2 * liveWeighted +
      SCORE_WEIGHTS.w3 * timeOfDayFactor +
      SCORE_WEIGHTS.w4 * learnedReliability -
      activeLoadPenalty;

    const acceptProbability = clamp(rawAccept, 0.05, 0.99);
    const doorToTreatmentMin = hospital.doorToTreatmentMin[historyKey] ?? 20;
    const bounceRiskPenaltyMin = (1 - acceptProbability) * penaltyToNextBestMin;
    const expectedTimeWithDoorMin = route.etaP50Min + doorToTreatmentMin + bounceRiskPenaltyMin;
    const expectedTimeMin = includeDoorToTreatment
      ? expectedTimeWithDoorMin
      : route.etaP50Min + bounceRiskPenaltyMin;

    const isStale = ageMinutes >= STALE_THRESHOLD_MINUTES || hospital.live.source === 'static';
    const confidenceLevel: 'high' | 'medium' | 'low' =
      acceptProbability >= 0.75 && !isStale
        ? 'high'
        : acceptProbability >= 0.52
        ? 'medium'
        : 'low';

    const breakdown: ScoreBreakdown = {
      capabilityFit,
      liveSignal,
      ageMinutes,
      freshness,
      sourceWeight,
      liveWeighted,
      timeOfDayFactor,
      learnedReliability,
      activeLoadPenalty,
      weights: { ...SCORE_WEIGHTS },
      doorToTreatmentMin,
      includedDoorToTreatment: includeDoorToTreatment,
      penaltyToNextBestMin,
      bounceRiskPenaltyMin,
    };

    return {
      hospital,
      route,
      acceptProbability,
      expectedTimeMin,
      expectedTimeWithDoorMin,
      reason: formatScoreReason(hospital, condition, acceptProbability, ageMinutes, activeLoadCount),
      breakdown,
      isStale,
      confidenceLevel,
    };
  });

  ranked.sort((a, b) => {
    if (Math.abs(a.expectedTimeMin - b.expectedTimeMin) > 0.05) {
      return a.expectedTimeMin - b.expectedTimeMin;
    }
    return a.route.etaP50Min - b.route.etaP50Min;
  });

  const nearestHospital =
    ranked.length > 0
      ? [...ranked].sort((a, b) => a.route.etaP50Min - b.route.etaP50Min)[0]
      : null;

  return {
    top3: ranked.slice(0, 3),
    allRanked: ranked,
    filteredOut,
    nearestHospital,
  };
}

// Learning loop update on handover outcome (exponential moving average with floor/ceiling)
export function updateHospitalReliability(
  hospital: HospitalRecord,
  condition: EmergencyCondition,
  timeSlot: TimeSlotKey,
  outcome: 'accepted' | 'bounced',
  learningRate = 0.16
): { updatedHospital: HospitalRecord; previousReliability: number; newReliability: number } {
  const historyKey = mapConditionToHistoryKey(condition);
  const previousReliability = hospital.history.acceptRateByCondition[historyKey];
  const target = outcome === 'accepted' ? 1.0 : 0.0;
  const newReliability = Number(
    clamp(previousReliability + learningRate * (target - previousReliability), 0.10, 0.98).toFixed(2)
  );

  const prevSlot = hospital.history.acceptRateByTimeSlot[timeSlot];
  const newSlot = Number(
    clamp(prevSlot + learningRate * 0.5 * (target - prevSlot), 0.10, 0.98).toFixed(2)
  );

  return {
    updatedHospital: {
      ...hospital,
      history: {
        acceptRateByCondition: {
          ...hospital.history.acceptRateByCondition,
          [historyKey]: newReliability,
        },
        acceptRateByTimeSlot: {
          ...hospital.history.acceptRateByTimeSlot,
          [timeSlot]: newSlot,
        },
      },
    },
    previousReliability,
    newReliability,
  };
}

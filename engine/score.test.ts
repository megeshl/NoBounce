import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';

import { buildAllFallbackRoutes } from './routing.ts';
import {
  computeFreshness,
  filterEligibleHospitals,
  rankHospitals,
  updateHospitalReliability,
} from './score.ts';
import type { HospitalRecord } from './types.ts';

const hospitalsPath = resolve(import.meta.dirname, '../data/hospitals.json');
const hospitals: HospitalRecord[] = JSON.parse(readFileSync(hospitalsPath, 'utf-8'));
const SIM_EPOCH_MS = Date.parse('2026-12-20T18:30:00+05:30');

describe('NoBounce matching engine', () => {
  it('filters out hospitals lacking required stroke capabilities', () => {
    const { eligible, filteredOut } = filterEligibleHospitals(hospitals, 'stroke');
    const filteredIds = filteredOut.map((f) => f.hospital.id);
    assert.ok(
      filteredIds.includes('bandra-medical'),
      'Bandra Medical Centre should be filtered out for stroke (no neurosurgery)'
    );
    assert.ok(
      eligible.some((h) => h.id === 'ghatkopar-civic'),
      'Ghatkopar Civic has static CT + neurosurgery so it passes hard filter'
    );
    assert.ok(
      eligible.some((h) => h.id === 'chembur-multi'),
      'Chembur Multispecialty should pass stroke capability filter'
    );
  });

  it('filters correctly for STEMI, trauma, and obstetric emergencies', () => {
    const stemi = filterEligibleHospitals(hospitals, 'stemi');
    assert.ok(
      stemi.filteredOut.some((f) => f.hospital.id === 'ghatkopar-civic'),
      'Ghatkopar Civic lacks cath lab for STEMI'
    );
    assert.ok(
      stemi.eligible.some((h) => h.id === 'bandra-medical'),
      'Bandra Medical has cath lab for STEMI'
    );

    const obstetric = filterEligibleHospitals(hospitals, 'obstetric');
    assert.ok(
      obstetric.filteredOut.some((f) => f.hospital.id === 'mulund-neuro'),
      'Mulund Heart & Neuro lacks NICU for obstetric'
    );
  });

  it('decays freshness exponentially with a 15-minute constant', () => {
    assert.equal(computeFreshness(0), 1);
    const f15 = computeFreshness(15);
    assert.ok(Math.abs(f15 - Math.exp(-1)) < 1e-6);
    assert.ok(computeFreshness(38) < 0.1, '38-minute-old static record should be heavily decayed');
  });

  it('ranks Hospital B (Chembur) ahead of nearest Hospital A (Ghatkopar Civic) in seeded stroke scenario', () => {
    const routes = buildAllFallbackRoutes(hospitals, false);
    const result = rankHospitals(hospitals, {
      condition: 'stroke',
      routes,
      simNowMs: SIM_EPOCH_MS,
      timeSlot: '18:00-21:00',
      includeDoorToTreatment: false,
    });

    assert.equal(result.top3.length, 3);
    assert.equal(result.nearestHospital?.hospital.id, 'ghatkopar-civic');
    assert.equal(result.top3[0].hospital.id, 'chembur-multi');
    assert.equal(result.top3[1].hospital.id, 'ghatkopar-civic');
    assert.equal(result.top3[2].hospital.id, 'mulund-neuro');

    const chembur = result.top3[0];
    const ghatkopar = result.top3[1];

    // Verify seeded values match the demo story: A (6 min, ~40%, ~21 min) vs B (14 min, ~92%, ~16 min)
    assert.equal(ghatkopar.route.etaP50Min, 6);
    assert.ok(ghatkopar.acceptProbability >= 0.37 && ghatkopar.acceptProbability <= 0.43);
    assert.ok(ghatkopar.expectedTimeMin >= 20.2 && ghatkopar.expectedTimeMin <= 21.8);

    assert.equal(chembur.route.etaP50Min, 14);
    assert.ok(chembur.acceptProbability >= 0.89 && chembur.acceptProbability <= 0.95);
    assert.ok(chembur.expectedTimeMin >= 15.2 && chembur.expectedTimeMin <= 16.8);

    assert.ok(chembur.expectedTimeMin < ghatkopar.expectedTimeMin);
    assert.match(chembur.reason, /CT free/);
    assert.match(chembur.reason, /neurologist on call/);
  });

  it('adds flood detour time to Kurla and Hindmata corridors when monsoon mode is active', () => {
    const dryRoutes = buildAllFallbackRoutes(hospitals, false);
    const wetRoutes = buildAllFallbackRoutes(hospitals, true);

    assert.ok(wetRoutes['sion-general'].etaP50Min > dryRoutes['sion-general'].etaP50Min);
    assert.ok(wetRoutes['sion-general'].avoidedFloodZones.includes('Kurla Depot & Bail Bazar'));
    assert.ok(wetRoutes['parel-tertiary'].etaP50Min > dryRoutes['parel-tertiary'].etaP50Min);
    assert.ok(wetRoutes['parel-tertiary'].avoidedFloodZones.includes('Hindmata Junction'));
    assert.equal(wetRoutes['mulund-neuro'].avoidedFloodZones.length, 0);
  });

  it('updates learned reliability upward on accepted outcome and downward on bounce', () => {
    const mulund = hospitals.find((h) => h.id === 'mulund-neuro')!;
    const accepted = updateHospitalReliability(mulund, 'stroke', '18:00-21:00', 'accepted');
    assert.ok(accepted.newReliability > accepted.previousReliability);

    const bounced = updateHospitalReliability(mulund, 'stroke', '18:00-21:00', 'bounced');
    assert.ok(bounced.newReliability < bounced.previousReliability);
  });

  it('spreads surge load when another ambulance is already inbound to top hospital', () => {
    const routes = buildAllFallbackRoutes(hospitals, false);
    const stressed = rankHospitals(hospitals, {
      condition: 'stroke',
      routes,
      simNowMs: SIM_EPOCH_MS,
      timeSlot: '18:00-21:00',
      activeLoadByHospital: { 'chembur-multi': 2 },
    });

    assert.notEqual(
      stressed.top3[0].hospital.id,
      'chembur-multi',
      'Surge balancing should route second ambulance away from overloaded Chembur'
    );
  });
});

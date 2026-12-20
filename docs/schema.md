# NoBounce Hospital Data Schema

All hospital records in `/data/hospitals.json` represent **fictional facilities** placed at approximate real Mumbai localities so no real hospital is implied to be unready or overcrowded.

Every record follows the contract below:

```json
{
  "id": "string — unique kebab-case identifier",
  "name": "string — fictional facility display name",
  "locality": "string — approximate Mumbai neighbourhood (optional metadata)",
  "lat": "number — WGS84 latitude",
  "lng": "number — WGS84 longitude",
  "capabilities": {
    "ct": "boolean — CT scanner installed",
    "mri": "boolean — MRI scanner installed",
    "cathLab": "boolean — Cardiac catheterisation lab available",
    "neurosurgery": "boolean — Stroke/neurosurgery capability",
    "nicu": "boolean — Neonatal intensive care unit",
    "traumaTeam": "boolean — 24x7 trauma surgical team",
    "bloodBank": "boolean — On-site blood bank",
    "ventilators": "number — Installed ventilator count"
  },
  "live": {
    "icuBeds": "number — currently reported free ICU beds",
    "ctSlotFree": "boolean — immediate CT bay availability",
    "neurologistOnCall": "boolean — stroke neurologist currently reachable",
    "updatedAt": "string — ISO-8601 timestamp of last telemetry update",
    "source": "\"api\" | \"status_ping\" | \"crew_feedback\" | \"static\""
  },
  "history": {
    "acceptRateByCondition": {
      "stroke": "number (0..1) — learned historical acceptance probability",
      "stemi": "number (0..1)",
      "trauma": "number (0..1)",
      "obstetric": "number (0..1)"
    },
    "acceptRateByTimeSlot": {
      "00:00-06:00": "number (0..1)",
      "06:00-12:00": "number (0..1)",
      "12:00-18:00": "number (0..1)",
      "18:00-21:00": "number (0..1)",
      "21:00-24:00": "number (0..1)"
    }
  },
  "doorToTreatmentMin": {
    "stroke": "number — median minutes from ED door to CT/thrombolysis",
    "stemi": "number — median minutes from ED door to balloon",
    "trauma": "number — median minutes from ED door to trauma bay intervention",
    "obstetric": "number — median minutes from ED door to obstetric intervention"
  }
}
```

## Source Reliability Tier Weights

| `live.source` | Weight | Operational meaning |
|---|---|---|
| `api` | `1.0` | Direct HL7/FHIR or hospital bed-board API feed |
| `status_ping` | `0.7` | Automated 1-tap WhatsApp / SMS / console heartbeat from charge nurse |
| `crew_feedback` | `0.5` | Derived from the last ambulance handover outcome |
| `static` | `0.3` | Baseline directory profile with no recent live confirmation |

## Freshness Decay

```
freshness = exp(-ageMinutes / 15)
```

At 0 minutes old, freshness is `1.00`. At 15 minutes old, freshness decays to `0.37`. At 38 minutes old, freshness drops to `0.08`, protecting crews from acting on stale availability reports.

## Matching Formula

```
P(accept) = clamp(
  0.20 * capabilityFit +
  0.30 * liveSignal * freshness * sourceWeight +
  0.20 * timeOfDayFactor +
  0.30 * learnedReliability,
  0.05, 0.99
)

ExpectedTime = ETA_P50 + doorToTreatment + (1 - P(accept)) * penaltyToNextBest
```

In the default demo view, `penaltyToNextBest` is `25 min` and `doorToTreatment` can be toggled into the ranking sum (off by default to highlight the pure travel + bounce-risk trade-off of `21 min` vs `16 min`).

## Privacy & DPDP Act 2023

Hospital records never carry patient PII. Incoming pre-alerts carry only an expiring case token, age band, complaint category, suspected condition, and vitals summary.

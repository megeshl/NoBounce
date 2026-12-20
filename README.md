# NoBounce

**Don't send the ambulance to the nearest hospital. Send it to the nearest hospital that will actually say yes.**

NoBounce is a decision-support system for ambulance crews, hospitals and dispatchers in Mumbai. It ranks hospitals by risk-adjusted expected time to treatment, pre-alerts the receiving team before the ambulance arrives, and alerts a backup hospital in parallel, even when hospitals share no live data.

Built for **Singularity 2.0 · Problem Statement PS-01: Golden-Hour Ambulance Routing & Hospital Pre-Alert (Mumbai)**.

---

## The problem

In Mumbai, ambulances are usually sent to the nearest hospital, which may have no ICU bed, CT slot or on-duty specialist at that moment. The patient is then "bounced" to another hospital, losing precious minutes in traffic. The gap is not a shortage of hospitals, but the lack of trustworthy real-time readiness information and of any way for the receiving team to prepare in advance.

Mumbai adds its own challenges: peak-hour congestion on WEH, EEH, LBS Marg, JVLR and Sion–Panvel, monsoon waterlogging in low-lying areas such as Hindmata and Kurla, and specialist capacity concentrated in south and central Mumbai.

## The solution

NoBounce has three parts:

| Component | Used by | What it does |
|---|---|---|
| **Crew App** | Ambulance crews | Minimal intake, ranked hospital recommendation with reasons, Mumbai-aware route, offline-capable |
| **Hospital Console** | ER desks | Pre-alert with live ETA, readiness checklist, one-tap Accept / Cannot Accept |
| **Control Room** | Dispatchers (108 and private operators) | City-wide view of ambulances and hospital readiness, event log, surge balancing |

## How hospital matching works

For each hospital and each emergency type (stroke, STEMI, trauma, obstetric, pediatric):

```
Expected time to treatment =
    ETA
  + door-to-treatment delay
  + P(reject) × time to the next-best hospital
```

The hospital with the lowest expected time wins.

**P(accept)** is built from:

1. **Capability fit:** hospitals lacking a required capability (CT, cath lab, neurosurgery, NICU, trauma team, blood bank) are filtered out.
2. **Live signal with freshness decay:** a bed or specialist update loses weight as it ages.
3. **Time-of-day patterns:** night and weekend specialist availability.
4. **Learned reliability:** the hospital's past acceptance rate per specialty and time slot.

**Worked example (illustrative):**

| Hospital | Distance | P(accept) | Expected time |
|---|---|---|---|
| A (nearest) | 6 min | 40% | 6 + 0.6 × 25 = **21 min** |
| B | 14 min | 92% | 14 + 0.08 × 25 = **16 min** |

B wins even though A is nearer, and the crew sees why: "CT free, neurologist on call, 92% likely to accept."

## What if a hospital has no live feed?

NoBounce uses the best available data tier for each hospital:

| Tier | Source | Trust |
|---|---|---|
| 1 | Hospital dashboard or API push (beds, on-call roster) | High, decays with age |
| 2 | One-tap status ping from the ER desk (WhatsApp / SMS) | Medium |
| 3 | Crew feedback from past arrivals (accepted / turned away) | Learned reliability |
| 4 | Static capability from open data (BMC/MCGM, OpenStreetMap) | Baseline |

Every arrival outcome updates that hospital's reliability, so the system works on day one with zero hospital integration and improves with use.

## Mumbai-aware routing

- Road routing on OpenStreetMap via OSRM or GraphHopper.
- Time-of-day congestion profiles for major corridors, producing a travel-time **range (P50 / P90)** instead of a single number. The hospital is told the P90 ETA so it prepares early.
- Monsoon layer: a flood-prone-zone blocklist that activates on rainfall alerts. *(Rule-based / simulated in this prototype.)*

## Pre-alert workflow

1. Crew or dispatcher enters minimal data: age band, complaint category, vitals, suspected condition.
2. Top 3 hospitals are ranked, with reasons.
3. Pre-alert goes to the chosen hospital with a live ETA refreshed every 60 seconds and Accept / Cannot Accept.
4. If there is no reply in about 90 seconds, or the hospital declines, the backup hospital is alerted automatically in parallel. No restart delay.
5. Arrival and outcome are logged and feed the learning loop.
6. The family receives an SMS with destination and ETA only, with no clinical details.

## Reliability, safety and privacy

- **Offline-first:** the crew app caches rankings and map tiles, keeps working in tunnels and underpasses, queues updates, and syncs on reconnect.
- **Decision support only:** NoBounce never delays an ambulance or overrides clinical judgement. The crew can always override with a one-tap logged reason.
- **Privacy (DPDP Act 2023):** data minimisation (no name, Aadhaar or address in the pre-alert), expiring case tokens, consent and audit logs, role-based access, encryption in transit and at rest.

## Real vs. simulated data

| Item | Status |
|---|---|
| Hospital locations, road network | **Real** (OpenStreetMap) |
| Hospital and ward information | **Real** (BMC/MCGM open data) [confirm what you actually used] |
| Routing engine | **Real** (OSRM / GraphHopper) |
| Beds, ICU, CT slots, on-call specialists | **Simulated** (documented JSON schema) |
| Hospital acceptance history | **Simulated** |
| Traffic profiles, flood zones | **Simulated / rule-based** |
| Hospital names in demo scenario | **Fictional** |
| Minutes-saved figures | **Illustrative scenario, not a measured result** |

## Architecture

```
Crew App ─┐
          ├─► API gateway ─► Matching engine (NoBounce Score)
Hospital  │                    ├─ Routing service (OSRM / GraphHopper)
Console ──┤                    ├─ Readiness-data service (freshness decay)
          │                    ├─ Notification service (push / SMS / WhatsApp)
Control   │                    └─ Learning loop (reliability updates)
Room ─────┘
                   Data: hospital capability schema · live readiness store
                         tokenised case log · traffic profiles
```

The matching logic is config-driven (capability schema + pluggable routing + data adapters), so a new city needs new hospital data and traffic profiles, not a redesign.

## Demo scenario

A stroke patient in Ghatkopar at 6:30 pm. The nearest hospital has no CT slot or neurologist. The demo compares the nearest-hospital route (bounce, delay) with the NoBounce route (direct to a ready hospital, with pre-alert and parallel backup).

## Tech stack

[Fill in what you actually used, for example:]
- Frontend: React, TypeScript, Tailwind
- Maps: Leaflet + OpenStreetMap
- Routing: OSRM / GraphHopper
- Backend: [Node.js / FastAPI]
- Data: JSON schema for simulated hospital feed

## Getting started

```bash
git clone [REPO_URL]
cd nobounce
npm install
npm run dev
```

Then open `http://localhost:[PORT]`.

## Project structure

```
/components   UI components
/views        Crew App, Hospital Console, Control Room
/engine       Matching and scoring logic
/data         hospitals.json (simulated feed)
/docs         Schema and design notes
```

## Impact and SDG alignment

- **SDG 3** (primary): fewer delays and bounces in time-critical care
- **SDG 9:** digital infrastructure for emergency services
- **SDG 11:** safer, more responsive cities
- **SDG 17:** a shared platform linking 108, private operators, BMC, private hospitals and traffic police

Impact estimates are modelled assumptions (for example, "if bounces fall by X%, Y minutes are saved per case"), not measured results.

## Roadmap

1. **Pilot:** 5–10 hospitals in one Mumbai zone, using Tier 2–4 data.
2. **Integrate:** connect to 108 dispatch and add hospital APIs.
3. **Scale:** all of Mumbai, then other metropolitan cities on the same engine.

## Limitations

- Hospital readiness data in this prototype is simulated.
- Traffic and flood layers are rule-based, not live.
- Acceptance probabilities are modelled and need real outcome data to calibrate.
- Not a medical device. Recommendations support, and never replace, trained crews and dispatchers.


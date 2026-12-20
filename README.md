# NoBounce

> **Don't send the ambulance to the nearest hospital. Send it to the nearest hospital that will actually say yes.**

NoBounce is a client-side hackathon prototype demonstrating bounce-avoidance decision support for ambulance crews, receiving hospitals, and dispatchers in Mumbai.

The scripted scenario models a **suspected stroke call in Ghatkopar East at 6:30 pm**: the nearest hospital (Ghatkopar Civic Hospital, 6 min away) has stale data and no live CT slot or neurologist, causing a naive system to bounce the patient (~38 min total). NoBounce routes the ambulance to Chembur Multispecialty (14 min away, ~92% acceptance probability, ~16 min expected), pre-alerts it with a P90 ETA, and escalates automatically in parallel to Mulund Heart & Neuro Centre if the 90-second reply timer expires.

---

## Run Instructions

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Everything runs in-browser with no backend required. Live OpenStreetMap tiles and public OSRM road geometry are fetched when online; offline fallbacks (SVG schematic map + precomputed Mumbai polylines) ensure the demo works reliably anywhere.

### Run Matching Engine Unit Tests

```bash
npx tsx --test engine/score.test.ts
```

Tests verify capability hard-filtering (stroke, STEMI, trauma, obstetric), exponential freshness decay, the seeded Hospital A vs Hospital B ranking, monsoon flood detours, the reliability learning loop, and surge load balancing.

---

## REAL vs SIMULATED Data

Every panel inside the app displays a quiet `REAL` or `SIMULATED` provenance tag.

| Layer | Status | Source / Details |
|---|---|---|
| Base map & Mumbai geography | **REAL** | Google Maps JavaScript API (`@vis.gl/react-google-maps`, dark mode) with SVG schematic fallback if offline or over quota |
| Road route geometry | **REAL** | Google Maps Routes API (`Route.computeRoutes`) with OSRM / precomputed polyline fallback |
| Hospital names & capacity | **SIMULATED** | 6 fictional facilities placed at approximate real Mumbai localities (`data/hospitals.json`) |
| Live CT slots, ICU beds & specialists | **SIMULATED** | Seeded scenario telemetry with mixed freshness & source tiers (`api`, `status_ping`, `crew_feedback`, `static`) |
| Historical acceptance rates | **SIMULATED** | Seeded per-condition and per-time-slot rates updated live by the learning loop |
| Traffic congestion multipliers | **SIMULATED** | Corridor-level 6:30 pm peak multipliers producing ETA P50–P90 ranges |
| Monsoon flood zones | **SIMULATED** | Rule-based polygons around Kurla Depot / Bail Bazar and Hindmata Junction |
| Analytics counters | **SIMULATED** | Illustrative shift metrics (bounces avoided, avg expected minutes saved) |

---

## Hospital Data Schema

See [`docs/schema.md`](./docs/schema.md) for the complete contract, source tier weights, freshness decay formula, and DPDP Act 2023 privacy rules.

Summary per hospital in `/data/hospitals.json`:

```json
{
  "id": "chembur-multi",
  "name": "Chembur Multispecialty",
  "lat": 19.0522,
  "lng": 72.8998,
  "capabilities": { "ct": true, "mri": true, "cathLab": true, "neurosurgery": true, "nicu": true, "traumaTeam": true, "bloodBank": true, "ventilators": 16 },
  "live": { "icuBeds": 6, "ctSlotFree": true, "neurologistOnCall": true, "updatedAt": "2026-12-20T18:27:00+05:30", "source": "api" },
  "history": { "acceptRateByCondition": { "stroke": 0.95, "stemi": 0.92, "trauma": 0.89, "obstetric": 0.91 }, "acceptRateByTimeSlot": { "18:00-21:00": 0.94 } },
  "doorToTreatmentMin": { "stroke": 18, "stemi": 26, "trauma": 16, "obstetric": 20 }
}
```

---

## Folder Structure

- `/data` — `hospitals.json`, precomputed Mumbai `routes.ts`, and `scenario.ts` (flood zones, congestion profiles, DPDP fields, 100s demo script)
- `/engine` — `types.ts`, pure `score.ts` matching engine & learning loop, `routing.ts` (OSRM + fallback), `store.ts` (Zustand shared clock & state), `score.test.ts`
- `/components` — `MumbaiMap.tsx` (Leaflet + SVG schematic), `WhyThisHospital.tsx`, `DemoBar.tsx`, `JudgeGuideModal.tsx`, `Drawers.tsx`, `DataLabel.tsx`, `LogoMark.tsx`
- `/views` — `ControlRoomView.tsx`, `CrewView.tsx`, `HospitalConsoleView.tsx`
- `/docs` — `schema.md`

---

## How to Record the 1:30–2:00 Demo Video

1. Record at **1920×1080 (1080p)** with the browser zoomed to `100%`.
2. Start on **Control Room** and optionally flash **Judge's guide** for ~5 seconds to anchor the `21.0 min vs 16.0 min` math.
3. Click **Play Demo** (top right) at **1x** speed (~100 seconds total, deterministic every run):
   - **0–12 s** — 6:30 pm Ghatkopar stroke call on the wide map.
   - **12–26 s** — Naive distance-only routing sends AMB-101 to Ghatkopar Civic (red dashed line).
   - **26–40 s** — Red bounce banner: *"No CT slot. No neurologist. Redirect."* (~38 min lost).
   - **40–58 s** — NoBounce resets, runs matching, and picks Chembur Multispecialty (green route, 16.0 min expected).
   - **58–72 s** — Hospital Console receives minimal DPDP pre-alert with P90 ETA and 90-second timer.
   - **72–86 s** — 90 s timeout triggers parallel alert to Mulund Heart & Neuro Centre (*"No restart delay"*).
   - **86–100 s** — Final split-screen comparison: **~38 min (naive bounce)** vs **~16 min (NoBounce)** — **~22 minutes saved (simulated)**.
4. Use **Pause / Step** or **2x / 4x** speed during rehearsals. Toggle **Monsoon**, **Tunnel (offline)**, **Surge demo**, or **Audit** afterwards for Q&A.
5. Keyboard shortcuts: `1` Control Room · `2` Crew App · `3` Hospital Console · `Esc` close modals/drawers.

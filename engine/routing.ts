import { FALLBACK_ROUTES, MONSOON_DETOUR_ROUTES } from '@/data/routes';
import { CORRIDOR_PROFILES, GHATKOPAR_START } from '@/data/scenario';
import type { HospitalRecord, RouteEstimate } from '@/engine/types';

export function buildFallbackRouteEstimate(
  hospital: HospitalRecord,
  monsoonActive: boolean
): RouteEstimate {
  const profile = CORRIDOR_PROFILES[hospital.id] ?? {
    corridorName: 'Mumbai arterial',
    baseFreeFlowMin: 12,
    peakMultiplier: 1.4,
    p90SpreadFactor: 1.35,
    distanceKm: 7.0,
  };

  const floodZone = monsoonActive ? profile.affectedByFloodZone : undefined;
  const detourExtra = floodZone ? profile.monsoonDetourExtraMin ?? 7 : 0;
  const etaP50Min = Math.round(profile.baseFreeFlowMin * profile.peakMultiplier + detourExtra);
  const etaP90Min = Math.max(
    etaP50Min + 3,
    Math.round(etaP50Min * profile.p90SpreadFactor)
  );

  const polyline =
    floodZone && MONSOON_DETOUR_ROUTES[hospital.id]
      ? MONSOON_DETOUR_ROUTES[hospital.id]
      : FALLBACK_ROUTES[hospital.id] ?? [
          [GHATKOPAR_START.lat, GHATKOPAR_START.lng],
          [hospital.lat, hospital.lng],
        ];

  return {
    hospitalId: hospital.id,
    etaP50Min,
    etaP90Min,
    distanceKm: floodZone ? Number((profile.distanceKm + 2.1).toFixed(1)) : profile.distanceKm,
    corridorName: floodZone ? `${profile.corridorName} (flood detour)` : profile.corridorName,
    congestionMultiplier: profile.peakMultiplier,
    polyline,
    avoidedFloodZones: floodZone ? [floodZone] : [],
    routeSource: 'fallback',
  };
}

export function buildAllFallbackRoutes(
  hospitals: HospitalRecord[],
  monsoonActive: boolean
): Record<string, RouteEstimate> {
  const result: Record<string, RouteEstimate> = {};
  for (const h of hospitals) {
    result[h.id] = buildFallbackRouteEstimate(h, monsoonActive);
  }
  return result;
}

// Fetch live OSRM road geometry; falls back silently to precomputed Mumbai polylines if offline or blocked.
export async function fetchLiveOsrmRoutes(
  hospitals: HospitalRecord[],
  origin: { lat: number; lng: number },
  monsoonActive: boolean,
  timeoutMs = 3500
): Promise<Record<string, RouteEstimate>> {
  const base = buildAllFallbackRoutes(hospitals, monsoonActive);
  if (typeof fetch === 'undefined') return base;

  const updates = await Promise.all(
    hospitals.map(async (hospital) => {
      const profile = CORRIDOR_PROFILES[hospital.id];
      // When monsoon flood detour is active on an affected corridor, keep the rule-based flood detour polyline
      if (monsoonActive && profile?.affectedByFloodZone) {
        return base[hospital.id];
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const url = `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${hospital.lng},${hospital.lat}?overview=full&geometries=geojson`;
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) return base[hospital.id];
        const json = await res.json();
        const route = json?.routes?.[0];
        const coords: [number, number][] = route?.geometry?.coordinates;
        if (!Array.isArray(coords) || coords.length < 2) {
          return base[hospital.id];
        }
        const latLngPolyline: [number, number][] = coords.map(([lng, lat]) => [lat, lng]);
        // Preserve deterministic seeded ETA P50/P90 ranges for reproducible demo math,
        // while upgrading polyline & distance from real OSRM road geometry.
        const osrmKm = Number(((route.distance ?? profile.distanceKm * 1000) / 1000).toFixed(1));
        return {
          ...base[hospital.id],
          distanceKm: osrmKm > 0.3 ? osrmKm : base[hospital.id].distanceKm,
          polyline: latLngPolyline,
          routeSource: 'osrm' as const,
        };
      } catch {
        return base[hospital.id];
      } finally {
        clearTimeout(timer);
      }
    })
  );

  const merged: Record<string, RouteEstimate> = {};
  for (const r of updates) {
    merged[r.hospitalId] = r;
  }
  return merged;
}

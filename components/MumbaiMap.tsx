import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APILoadingStatus,
  InfoWindow,
  Map as GoogleMap,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { CloudRain, Layers, Navigation } from 'lucide-react';

import { DataLabel } from '@/components/DataLabel';
import { BOUNCE_REDIRECT_ROUTE, interpolatePolyline, SURGE_AMBULANCE_ROUTES } from '@/data/routes';
import { CORRIDOR_PROFILES, FLOOD_ZONES, GHATKOPAR_START } from '@/data/scenario';
import { useNoBounceStore } from '@/engine/store';
import type { AmbulanceUnit, RankedHospital, RouteEstimate } from '@/engine/types';

interface MumbaiMapProps {
  ranked: RankedHospital[];
  filteredHospitalIds: string[];
  routes: Record<string, RouteEstimate>;
  selectedHospitalId: string | null;
  backupHospitalId: string | null;
  nearestHospitalId: string | null;
  showNaiveComparison: boolean;
  monsoonActive: boolean;
  offlineTunnel: boolean;
  ambulances: AmbulanceUnit[];
  routesLoadedLive: boolean;
  compact?: boolean;
  showBounceRedirect?: boolean;
  onSelectHospital?: (hospitalId: string) => void;
}

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) ?? '';

// Bounding box for offline SVG schematic fallback (central Mumbai: Parel south to Mulund north)
const SVG_BOUNDS = {
  minLat: 18.990,
  maxLat: 19.188,
  minLng: 72.824,
  maxLng: 72.976,
};

function projectToSvg(lat: number, lng: number, width = 800, height = 520): [number, number] {
  const x = ((lng - SVG_BOUNDS.minLng) / (SVG_BOUNDS.maxLng - SVG_BOUNDS.minLng)) * width;
  const y = height - ((lat - SVG_BOUNDS.minLat) / (SVG_BOUNDS.maxLat - SVG_BOUNDS.minLat)) * height;
  return [x, y];
}

function getMarkerColor(r?: RankedHospital, isFiltered?: boolean): string {
  if (isFiltered) return '#64748B';
  if (!r) return '#64748B';
  if (r.confidenceLevel === 'high') return '#2FBF71';
  if (r.confidenceLevel === 'medium') return '#F59E0B';
  return '#E5484D';
}

function isQuotaError(err: unknown): boolean {
  const msg = String(err ?? '');
  return (
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('QuotaExceededError') ||
    msg.includes('OverQuotaMapError')
  );
}

/**
 * Hospital marker using modern AdvancedMarkerElement + anchored InfoWindow.
 */
const HospitalAdvancedMarker: React.FC<{
  item: RankedHospital;
  isSelected: boolean;
  isBackup: boolean;
  isNearest: boolean;
  compact: boolean;
  infoOpen: boolean;
  onOpenInfo: () => void;
  onCloseInfo: () => void;
  onSelect?: () => void;
}> = ({
  item,
  isSelected,
  isBackup,
  isNearest,
  compact,
  infoOpen,
  onOpenInfo,
  onCloseInfo,
  onSelect,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const color = getMarkerColor(item, false);
  const borderColor = isSelected ? '#2FBF71' : isBackup ? '#F59E0B' : '#293C5E';

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: item.hospital.lat, lng: item.hospital.lng }}
        title={`${item.hospital.name} — ${Math.round(item.acceptProbability * 100)}% accept`}
        zIndex={isSelected ? 40 : isBackup ? 30 : 20}
        onClick={() => {
          onOpenInfo();
        }}
      >
        <div className="flex items-center gap-1.5 cursor-pointer select-none whitespace-nowrap">
          <span
            className="inline-flex items-center justify-center rounded-full font-bold text-[#0B1220]"
            style={{
              width: isSelected ? 22 : 18,
              height: isSelected ? 22 : 18,
              backgroundColor: color,
              border: '2.5px solid #0B1220',
              boxShadow: `0 0 0 ${isSelected ? 3 : 1.5}px ${color}66`,
              fontSize: 10,
            }}
          >
            H
          </span>
          {(!compact || isSelected || isNearest) && (
            <span
              className="px-2 py-0.5 rounded-md text-[11px] font-semibold text-slate-100 shadow-lg"
              style={{
                backgroundColor: 'rgba(11, 18, 32, 0.94)',
                border: `1px solid ${borderColor}`,
              }}
            >
              {item.hospital.name.split(' ')[0]} · {Math.round(item.acceptProbability * 100)}%
            </span>
          )}
        </div>
      </AdvancedMarker>

      {infoOpen && marker && (
        <InfoWindow anchor={marker} maxWidth={240} onCloseClick={onCloseInfo}>
          <div className="text-slate-900 p-0.5 space-y-1 text-xs leading-snug">
            <div className="font-bold text-sm">{item.hospital.name}</div>
            <div className="text-slate-600">
              ETA {item.route.etaP50Min}–{item.route.etaP90Min} min · Accept{' '}
              {Math.round(item.acceptProbability * 100)}%
            </div>
            <div className="font-semibold" style={{ color: color === '#F59E0B' ? '#B45309' : color }}>
              Expected {item.expectedTimeMin.toFixed(1)} min
            </div>
            {onSelect && (
              <button
                type="button"
                onClick={() => {
                  onSelect();
                  onCloseInfo();
                }}
                className="mt-1.5 inline-flex items-center px-2.5 py-1 rounded bg-slate-900 text-white text-[11px] font-medium hover:bg-slate-700"
              >
                Open hospital / override
              </button>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
};

/**
 * Imperative vector overlay manager + modern Routes API polyline upgrade inside <GoogleMap>.
 */
const GoogleMapLayers: React.FC<{
  ranked: RankedHospital[];
  filteredHospitalIds: string[];
  routes: Record<string, RouteEstimate>;
  selectedHospitalId: string | null;
  backupHospitalId: string | null;
  nearestHospitalId: string | null;
  showNaiveComparison: boolean;
  monsoonActive: boolean;
  showBounceRedirect: boolean;
  compact: boolean;
  ambulances: AmbulanceUnit[];
}> = ({
  ranked,
  filteredHospitalIds,
  routes,
  selectedHospitalId,
  backupHospitalId,
  nearestHospitalId,
  showNaiveComparison,
  monsoonActive,
  showBounceRedirect,
  compact,
  ambulances,
}) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const setRouteGeometry = useNoBounceStore((s) => s.setRouteGeometry);

  const overlaysRef = useRef<(google.maps.Polyline | google.maps.Polygon)[]>([]);
  const fittedRef = useRef(false);
  const lastRouteKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{ key: string; promise: Promise<void> } | null>(null);

  const surgeAmb = ambulances.find((a) => a.id === 'AMB-102');

  // Optional live Google Maps Routes API upgrade for the active selected destination (deduplicated & latched)
  useEffect(() => {
    if (!routesLib || !selectedHospitalId) return;
    const profile = CORRIDOR_PROFILES[selectedHospitalId];
    // Preserve rule-based flood detour polyline when monsoon blocks this corridor
    if (monsoonActive && profile?.affectedByFloodZone) return;

    const targetRank = ranked.find((r) => r.hospital.id === selectedHospitalId);
    if (!targetRank) return;

    const existing = routes[selectedHospitalId];
    if (existing?.routeSource === 'google_routes') return;

    const destLat = targetRank.hospital.lat;
    const destLng = targetRank.hospital.lng;
    const requestKey = `${GHATKOPAR_START.lat},${GHATKOPAR_START.lng}->${destLat},${destLng}`;
    if (lastRouteKeyRef.current === requestKey) return;
    if (inFlightRef.current?.key === requestKey) return;

    let cancelled = false;
    const request: google.maps.routes.ComputeRoutesRequest = {
      origin: { lat: GHATKOPAR_START.lat, lng: GHATKOPAR_START.lng },
      destination: { lat: destLat, lng: destLng },
      travelMode: 'DRIVING' as google.maps.TravelMode,
      fields: ['path', 'distanceMeters'],
    };

    const promise = routesLib.Route.computeRoutes(request)
      .then((response) => {
        if (cancelled) return;
        lastRouteKeyRef.current = requestKey;
        const route = response.routes?.[0];
        const path = route?.path;
        if (Array.isArray(path) && path.length >= 2) {
          const pts: [number, number][] = path.map((p) => {
            const raw = p as { lat: number | (() => number); lng: number | (() => number) };
            const lat = typeof raw.lat === 'function' ? raw.lat() : raw.lat;
            const lng = typeof raw.lng === 'function' ? raw.lng() : raw.lng;
            return [lat, lng];
          });
          const distKm = Number(((route?.distanceMeters ?? 0) / 1000).toFixed(1));
          setRouteGeometry(selectedHospitalId, pts, distKm, 'google_routes');
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          // Latch key so failed/quota requests never auto-retry in a loop
          lastRouteKeyRef.current = requestKey;
        }
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
      })
      .finally(() => {
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
      });

    inFlightRef.current = { key: requestKey, promise };

    return () => {
      cancelled = true;
    };
  }, [routesLib, selectedHospitalId, monsoonActive, ranked, routes, setRouteGeometry]);

  // Fit bounds once when map initializes
  useEffect(() => {
    if (!map || fittedRef.current || ranked.length === 0) return;
    const bounds = new google.maps.LatLngBounds();
    bounds.extend({ lat: GHATKOPAR_START.lat, lng: GHATKOPAR_START.lng });
    if (compact && selectedHospitalId && nearestHospitalId) {
      for (const id of [selectedHospitalId, nearestHospitalId]) {
        for (const [lat, lng] of routes[id]?.polyline ?? []) {
          bounds.extend({ lat, lng });
        }
      }
    } else {
      for (const r of ranked) {
        bounds.extend({ lat: r.hospital.lat, lng: r.hospital.lng });
      }
    }
    map.fitBounds(bounds, 44);
    fittedRef.current = true;
  }, [map, ranked, compact, selectedHospitalId, nearestHospitalId, routes]);

  // Draw imperative Polylines & Polygons inside useRef to avoid React state re-render loops
  useEffect(() => {
    if (!map) return;

    // Clear previous overlays
    for (const overlay of overlaysRef.current) {
      overlay.setMap(null);
    }
    overlaysRef.current = [];

    const created: (google.maps.Polyline | google.maps.Polygon)[] = [];

    // 1. Monsoon flood zone polygons
    if (monsoonActive) {
      for (const zone of FLOOD_ZONES) {
        const polygon = new google.maps.Polygon({
          paths: zone.polygon.map(([lat, lng]) => ({ lat, lng })),
          strokeColor: '#38BDF8',
          strokeOpacity: 0.9,
          strokeWeight: 1.5,
          fillColor: '#0284C7',
          fillOpacity: 0.30,
          map,
        });
        created.push(polygon);
      }
    }

    const dashedIcon = (color: string, opacity = 1): google.maps.IconSequence => ({
      icon: {
        path: 'M 0,-1 0,1',
        strokeOpacity: opacity,
        strokeColor: color,
        scale: 3,
      },
      offset: '0',
      repeat: '14px',
    });

    // 2. Naive nearest route (red dashed)
    if (showNaiveComparison && nearestHospitalId && routes[nearestHospitalId]) {
      const line = new google.maps.Polyline({
        path: routes[nearestHospitalId].polyline.map(([lat, lng]) => ({ lat, lng })),
        strokeOpacity: 0,
        icons: [dashedIcon('#E5484D', selectedHospitalId === nearestHospitalId ? 0.95 : 0.78)],
        zIndex: 10,
        map,
      });
      created.push(line);
    }

    // 3. Bounce redirect route during naive bounce phase
    if (showBounceRedirect) {
      const line = new google.maps.Polyline({
        path: BOUNCE_REDIRECT_ROUTE.map(([lat, lng]) => ({ lat, lng })),
        strokeOpacity: 0,
        icons: [dashedIcon('#E5484D', 0.95)],
        zIndex: 12,
        map,
      });
      created.push(line);
    }

    // 4. Backup route (amber dashed)
    if (backupHospitalId && backupHospitalId !== selectedHospitalId && routes[backupHospitalId]) {
      const line = new google.maps.Polyline({
        path: routes[backupHospitalId].polyline.map(([lat, lng]) => ({ lat, lng })),
        strokeOpacity: 0,
        icons: [dashedIcon('#F59E0B', 0.7)],
        zIndex: 8,
        map,
      });
      created.push(line);
    }

    // 5. NoBounce recommended / selected route (green solid)
    if (selectedHospitalId && routes[selectedHospitalId] && selectedHospitalId !== nearestHospitalId) {
      const line = new google.maps.Polyline({
        path: routes[selectedHospitalId].polyline.map(([lat, lng]) => ({ lat, lng })),
        strokeColor: '#2FBF71',
        strokeOpacity: 0.96,
        strokeWeight: compact ? 4 : 5,
        zIndex: 15,
        map,
      });
      created.push(line);
    }

    // 6. Surge second ambulance route
    if (surgeAmb?.targetHospitalId) {
      const surgePolyline =
        SURGE_AMBULANCE_ROUTES[surgeAmb.targetHospitalId] ??
        routes[surgeAmb.targetHospitalId]?.polyline;
      if (surgePolyline) {
        const line = new google.maps.Polyline({
          path: surgePolyline.map(([lat, lng]) => ({ lat, lng })),
          strokeOpacity: 0,
          icons: [dashedIcon('#38BDF8', 0.9)],
          zIndex: 11,
          map,
        });
        created.push(line);
      }
    }

    overlaysRef.current = created;

    return () => {
      for (const overlay of created) {
        overlay.setMap(null);
      }
      overlaysRef.current = [];
    };
  }, [
    map,
    routes,
    selectedHospitalId,
    backupHospitalId,
    nearestHospitalId,
    showNaiveComparison,
    monsoonActive,
    showBounceRedirect,
    compact,
    surgeAmb,
    filteredHospitalIds,
  ]);

  return null;
};

export const MumbaiMap: React.FC<MumbaiMapProps> = ({
  ranked,
  filteredHospitalIds,
  routes,
  selectedHospitalId,
  backupHospitalId,
  nearestHospitalId,
  showNaiveComparison,
  monsoonActive,
  offlineTunnel,
  ambulances,
  routesLoadedLive,
  compact = false,
  showBounceRedirect = false,
  onSelectHospital,
}) => {
  const [useSchematic, setUseSchematic] = useState(false);
  const [quotaError, setQuotaError] = useState(false);
  const [openInfoId, setOpenInfoId] = useState<string | null>(null);
  const apiStatus = useApiLoadingStatus();

  useEffect(() => {
    const onQuota = () => setQuotaError(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const primaryAmb = ambulances.find((a) => a.id === 'AMB-101');
  const surgeAmb = ambulances.find((a) => a.id === 'AMB-102');

  const activeFloodAvoided = useMemo(() => {
    if (!monsoonActive) return false;
    return Object.values(routes).some((r) => r.avoidedFloodZones.length > 0);
  }, [monsoonActive, routes]);

  const activeRouteSource = selectedHospitalId ? routes[selectedHospitalId]?.routeSource : undefined;

  const googleUnavailable =
    !MAPS_API_KEY ||
    quotaError ||
    apiStatus === APILoadingStatus.FAILED ||
    apiStatus === APILoadingStatus.AUTH_FAILURE;

  const shouldRenderSchematic = useSchematic || offlineTunnel || googleUnavailable;

  const handleCloseInfo = useCallback(() => setOpenInfoId(null), []);

  const toSvgPath = (coords: [number, number][]) =>
    coords
      .map(([lat, lng], i) => {
        const [x, y] = projectToSvg(lat, lng);
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  const primaryAmbPosition = useMemo(() => {
    if (!primaryAmb) return null;
    const poly =
      (primaryAmb.targetHospitalId && routes[primaryAmb.targetHospitalId]?.polyline) ||
      routes[selectedHospitalId ?? 'chembur-multi']?.polyline ||
      [[GHATKOPAR_START.lat, GHATKOPAR_START.lng]];
    const [lat, lng] = interpolatePolyline(poly, primaryAmb.progress);
    return { lat, lng };
  }, [primaryAmb, routes, selectedHospitalId]);

  const surgeAmbPosition = useMemo(() => {
    if (!surgeAmb?.targetHospitalId) return null;
    const poly = SURGE_AMBULANCE_ROUTES[surgeAmb.targetHospitalId] ?? [];
    if (poly.length === 0) return null;
    const [lat, lng] = interpolatePolyline(poly, surgeAmb.progress);
    return { lat, lng };
  }, [surgeAmb]);

  const labelDetail = shouldRenderSchematic
    ? offlineTunnel
      ? 'Offline schematic'
      : quotaError
      ? 'Quota fallback schematic'
      : !MAPS_API_KEY
      ? 'Schematic (no API key)'
      : 'Schematic fallback'
    : activeRouteSource === 'google_routes'
    ? 'Google Maps + Routes'
    : routesLoadedLive
    ? 'Google Maps + OSRM'
    : 'Google Maps + corridor';

  return (
    <div className="relative w-full h-full min-h-[240px] bg-[#0D1626] rounded-2xl overflow-hidden border border-[#1C2A45]">
      {!shouldRenderSchematic ? (
        <GoogleMap
          mapId="DEMO_MAP_ID"
          defaultCenter={{ lat: 19.088, lng: 72.898 }}
          defaultZoom={compact ? 11.5 : 12}
          colorScheme="DARK"
          gestureHandling="greedy"
          disableDefaultUI={false}
          mapTypeControl={false}
          streetViewControl={false}
          fullscreenControl={false}
          zoomControl={!compact}
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          style={{ width: '100%', height: '100%' }}
        >
          <GoogleMapLayers
            ranked={ranked}
            filteredHospitalIds={filteredHospitalIds}
            routes={routes}
            selectedHospitalId={selectedHospitalId}
            backupHospitalId={backupHospitalId}
            nearestHospitalId={nearestHospitalId}
            showNaiveComparison={showNaiveComparison}
            monsoonActive={monsoonActive}
            showBounceRedirect={showBounceRedirect}
            compact={compact}
            ambulances={ambulances}
          />

          {/* Hospital Advanced Markers */}
          {ranked.map((r) => (
            <HospitalAdvancedMarker
              key={r.hospital.id}
              item={r}
              isSelected={r.hospital.id === selectedHospitalId}
              isBackup={r.hospital.id === backupHospitalId}
              isNearest={r.hospital.id === nearestHospitalId}
              compact={compact}
              infoOpen={openInfoId === r.hospital.id}
              onOpenInfo={() => setOpenInfoId(r.hospital.id)}
              onCloseInfo={handleCloseInfo}
              onSelect={onSelectHospital ? () => onSelectHospital(r.hospital.id) : undefined}
            />
          ))}

          {/* Filtered out hospital markers */}
          {filteredHospitalIds.map((id) => {
            const poly = routes[id]?.polyline;
            const end = poly?.[poly.length - 1];
            if (!end) return null;
            return (
              <AdvancedMarker
                key={`filtered-${id}`}
                position={{ lat: end[0], lng: end[1] }}
                title="Filtered out — missing required specialty capability"
                zIndex={10}
              >
                <span className="inline-block w-3 h-3 rounded-full bg-slate-800 border-2 border-slate-500" />
              </AdvancedMarker>
            );
          })}

          {/* Primary Ambulance Marker */}
          {primaryAmb && primaryAmbPosition && (
            <AdvancedMarker
              position={primaryAmbPosition}
              title={`AMB-101 · ${primaryAmb.originName}`}
              zIndex={60}
            >
              <div
                className="px-2 py-0.5 rounded-full font-mono text-[10px] font-bold text-[#0B1220] border-2 border-[#0B1220] shadow-lg whitespace-nowrap"
                style={{
                  backgroundColor:
                    primaryAmb.status === 'bounced' || primaryAmb.status === 'en_route_naive'
                      ? '#E5484D'
                      : '#2FBF71',
                }}
              >
                AMB-101
              </div>
            </AdvancedMarker>
          )}

          {/* Surge Second Ambulance Marker */}
          {surgeAmb && surgeAmbPosition && (
            <AdvancedMarker
              position={surgeAmbPosition}
              title="AMB-102 · Surge balanced unit"
              zIndex={55}
            >
              <div className="px-2 py-0.5 rounded-full font-mono text-[10px] font-bold text-[#0B1220] bg-sky-400 border-2 border-[#0B1220] shadow-lg whitespace-nowrap">
                AMB-102
              </div>
            </AdvancedMarker>
          )}
        </GoogleMap>
      ) : (
        /* Crisp offline SVG schematic map of Mumbai Eastern Express corridor */
        <svg
          viewBox="0 0 800 520"
          className="w-full h-full block bg-[#0D1626]"
          role="img"
          aria-label="Schematic map of Ghatkopar, Chembur, Mulund, Sion, Parel, and Bandra hospitals"
        >
          <defs>
            <pattern id="nb-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#18243A" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="800" height="520" fill="url(#nb-grid)" />

          {/* Arabian Sea west / Thane Creek east indicative shading */}
          <path d="M0,0 L125,0 Q150,240 60,520 L0,520 Z" fill="#091220" />
          <path d="M800,0 L670,0 Q700,260 600,520 L800,520 Z" fill="#091220" />

          {/* Major road corridors (EEH + LBS + SCLR schematic) */}
          <path
            d={toSvgPath([
              [19.18, 72.96],
              [19.11, 72.927],
              [19.08, 72.911],
              [19.055, 72.90],
              [19.02, 72.852],
              [18.995, 72.84],
            ])}
            fill="none"
            stroke="#1F304F"
            strokeWidth="10"
            strokeLinecap="round"
          />
          <path
            d={toSvgPath([
              [19.086, 72.908],
              [19.071, 72.883],
              [19.064, 72.855],
              [19.054, 72.839],
            ])}
            fill="none"
            stroke="#1F304F"
            strokeWidth="6"
            strokeLinecap="round"
          />

          {/* Subtle locality labels */}
          <text x="412" y="294" fill="#475569" fontSize="10" fontFamily="Inter, sans-serif">
            Ghatkopar
          </text>
          <text x="615" y="76" fill="#475569" fontSize="10" fontFamily="Inter, sans-serif">
            Mulund
          </text>
          <text x="425" y="382" fill="#475569" fontSize="10" fontFamily="Inter, sans-serif">
            Chembur
          </text>
          <text x="150" y="362" fill="#475569" fontSize="10" fontFamily="Inter, sans-serif">
            Bandra
          </text>
          <text x="130" y="485" fill="#475569" fontSize="10" fontFamily="Inter, sans-serif">
            Parel
          </text>

          {/* Flood zones */}
          {monsoonActive &&
            FLOOD_ZONES.map((zone) => {
              const pts = zone.polygon
                .map(([lat, lng]) => projectToSvg(lat, lng).join(','))
                .join(' ');
              const [lx, ly] = projectToSvg(zone.polygon[0][0], zone.polygon[0][1]);
              return (
                <g key={zone.id}>
                  <polygon
                    points={pts}
                    fill="#0284C7"
                    fillOpacity="0.30"
                    stroke="#38BDF8"
                    strokeWidth="1.5"
                    strokeDasharray="5 4"
                  />
                  <text
                    x={lx}
                    y={ly - 6}
                    fill="#7DD3FC"
                    fontSize="10"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {zone.name}
                  </text>
                </g>
              );
            })}

          {/* Naive nearest red dashed route */}
          {showNaiveComparison && nearestHospitalId && routes[nearestHospitalId] && (
            <path
              d={toSvgPath(routes[nearestHospitalId].polyline)}
              fill="none"
              stroke="#E5484D"
              strokeWidth="4"
              strokeDasharray="8 6"
              strokeLinecap="round"
            />
          )}

          {/* Bounce redirect */}
          {showBounceRedirect && (
            <path
              d={toSvgPath(BOUNCE_REDIRECT_ROUTE)}
              fill="none"
              stroke="#E5484D"
              strokeWidth="3.5"
              strokeDasharray="4 6"
            />
          )}

          {/* Backup route */}
          {backupHospitalId && backupHospitalId !== selectedHospitalId && routes[backupHospitalId] && (
            <path
              d={toSvgPath(routes[backupHospitalId].polyline)}
              fill="none"
              stroke="#F59E0B"
              strokeWidth="2.5"
              strokeOpacity="0.65"
              strokeDasharray="5 6"
            />
          )}

          {/* Recommended green route */}
          {selectedHospitalId &&
            routes[selectedHospitalId] &&
            selectedHospitalId !== nearestHospitalId && (
              <path
                d={toSvgPath(routes[selectedHospitalId].polyline)}
                fill="none"
                stroke="#2FBF71"
                strokeWidth="5"
                strokeLinecap="round"
              />
            )}

          {/* Surge second ambulance route */}
          {surgeAmb?.targetHospitalId && SURGE_AMBULANCE_ROUTES[surgeAmb.targetHospitalId] && (
            <path
              d={toSvgPath(SURGE_AMBULANCE_ROUTES[surgeAmb.targetHospitalId])}
              fill="none"
              stroke="#38BDF8"
              strokeWidth="3.5"
              strokeDasharray="6 5"
            />
          )}

          {/* Hospital markers */}
          {ranked.map((r) => {
            const [x, y] = projectToSvg(r.hospital.lat, r.hospital.lng);
            const isSelected = r.hospital.id === selectedHospitalId;
            const color = getMarkerColor(r, false);
            return (
              <g
                key={r.hospital.id}
                transform={`translate(${x},${y})`}
                onClick={() => onSelectHospital?.(r.hospital.id)}
                className="cursor-pointer"
              >
                {isSelected && <circle r="15" fill={color} fillOpacity="0.20" />}
                <circle r="9" fill={color} stroke="#0B1220" strokeWidth="2.5" />
                <text
                  textAnchor="middle"
                  dy="3.5"
                  fill="#0B1220"
                  fontSize="9"
                  fontWeight="700"
                  fontFamily="Inter, sans-serif"
                >
                  H
                </text>
                <rect
                  x="13"
                  y="-11"
                  width="128"
                  height="22"
                  rx="5"
                  fill="#0B1220"
                  fillOpacity="0.92"
                  stroke={isSelected ? '#2FBF71' : '#293C5E'}
                  strokeWidth="1"
                />
                <text
                  x="20"
                  y="3.5"
                  fill="#F1F5F9"
                  fontSize="10.5"
                  fontWeight="600"
                  fontFamily="Inter, sans-serif"
                >
                  {r.hospital.name.split(' ')[0]} · {Math.round(r.acceptProbability * 100)}%
                </text>
              </g>
            );
          })}

          {/* Primary ambulance marker */}
          {primaryAmb &&
            primaryAmbPosition &&
            (() => {
              const [x, y] = projectToSvg(primaryAmbPosition.lat, primaryAmbPosition.lng);
              const color =
                primaryAmb.status === 'bounced' || primaryAmb.status === 'en_route_naive'
                  ? '#E5484D'
                  : '#2FBF71';
              return (
                <g transform={`translate(${x},${y})`}>
                  <rect
                    x="-28"
                    y="-12"
                    width="56"
                    height="22"
                    rx="11"
                    fill={color}
                    stroke="#0B1220"
                    strokeWidth="2"
                  />
                  <text
                    textAnchor="middle"
                    dy="3"
                    fill="#0B1220"
                    fontSize="9.5"
                    fontWeight="700"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    AMB-101
                  </text>
                </g>
              );
            })()}

          {/* Surge ambulance marker */}
          {surgeAmb &&
            surgeAmbPosition &&
            (() => {
              const [x, y] = projectToSvg(surgeAmbPosition.lat, surgeAmbPosition.lng);
              return (
                <g transform={`translate(${x},${y})`}>
                  <rect
                    x="-28"
                    y="-12"
                    width="56"
                    height="22"
                    rx="11"
                    fill="#38BDF8"
                    stroke="#0B1220"
                    strokeWidth="2"
                  />
                  <text
                    textAnchor="middle"
                    dy="3"
                    fill="#0B1220"
                    fontSize="9.5"
                    fontWeight="700"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    AMB-102
                  </text>
                </g>
              );
            })()}
        </svg>
      )}

      {/* Top overlay: REAL data label & schematic fallback switch */}
      <div className="pointer-events-none absolute top-3 left-3 right-3 z-[40] flex items-center justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-2 rounded-lg bg-[#0B1220]/90 border border-[#293C5E] px-2.5 py-1.5 backdrop-blur-sm">
          <DataLabel
            kind={shouldRenderSchematic && !routesLoadedLive ? 'SIMULATED' : 'REAL'}
            detail={labelDetail}
          />
        </div>

        <button
          type="button"
          onClick={() => setUseSchematic((v) => !v)}
          disabled={googleUnavailable}
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-lg bg-[#0B1220]/90 border border-[#293C5E] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-[#1C2A45] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 backdrop-blur-sm"
          title="Switch between Google Maps and offline SVG schematic map"
        >
          <Layers className="w-3.5 h-3.5 text-slate-300" />
          <span>{useSchematic ? 'Google Map' : 'Schematic'}</span>
        </button>
      </div>

      {/* Bottom overlay: legend & monsoon flood-zone avoided indicator */}
      <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-[40] flex flex-wrap items-end justify-between gap-2">
        {!compact && (
          <div className="pointer-events-auto flex flex-wrap items-center gap-3 rounded-lg bg-[#0B1220]/90 border border-[#293C5E] px-3 py-1.5 text-[11px] text-slate-300 backdrop-blur-sm">
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="w-3 h-1 rounded-full bg-[#2FBF71]" />
              NoBounce route
            </span>
            {showNaiveComparison && (
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="w-3 h-0.5 border-t-2 border-dashed border-[#E5484D]" />
                Naive nearest
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="w-3 h-0.5 border-t-2 border-dashed border-[#F59E0B]" />
              Backup
            </span>
            {surgeAmb && (
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <Navigation className="w-3 h-3 text-sky-400" />
                Surge unit
              </span>
            )}
          </div>
        )}

        {activeFloodAvoided && (
          <div className="pointer-events-auto inline-flex items-center gap-1.5 rounded-lg bg-sky-950/90 border border-sky-500/40 px-2.5 py-1 text-[11px] font-medium text-sky-200 whitespace-nowrap shrink-0 backdrop-blur-sm">
            <CloudRain className="w-3.5 h-3.5 text-sky-400" />
            <span>Flood zone avoided (rule-based)</span>
          </div>
        )}
      </div>
    </div>
  );
};

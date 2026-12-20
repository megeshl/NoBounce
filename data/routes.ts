// Precomputed Mumbai road-corridor polylines (lat, lng) for offline / OSRM-fallback reliability
// Start: Ghatkopar East (LBS Marg / Pant Nagar) -> 19.0860, 72.9080

export const FALLBACK_ROUTES: Record<string, [number, number][]> = {
  // Ghatkopar Civic Hospital via LBS Marg South
  'ghatkopar-civic': [
    [19.0860, 72.9080],
    [19.0846, 72.9056],
    [19.0825, 72.9035],
    [19.0807, 72.9022],
    [19.0792, 72.9015],
  ],

  // Chembur Multispecialty via Eastern Express Highway South -> Diamond Garden
  'chembur-multi': [
    [19.0860, 72.9080],
    [19.0828, 72.9102],
    [19.0781, 72.9114],
    [19.0715, 72.9118],
    [19.0652, 72.9109],
    [19.0598, 72.9078],
    [19.0556, 72.9034],
    [19.0522, 72.8998],
  ],

  // Mulund Heart & Neuro Centre via Eastern Express Highway North (clear of Kurla & Hindmata)
  'mulund-neuro': [
    [19.0860, 72.9080],
    [19.0928, 72.9145],
    [19.1041, 72.9228],
    [19.1180, 72.9316],
    [19.1325, 72.9410],
    [19.1476, 72.9489],
    [19.1618, 72.9538],
    [19.1726, 72.9565],
  ],

  // Sion General normal route via Kurla SCLR corridor
  'sion-general': [
    [19.0860, 72.9080],
    [19.0802, 72.8998],
    [19.0736, 72.8902],
    [19.0695, 72.8812],
    [19.0612, 72.8748],
    [19.0510, 72.8686],
    [19.0402, 72.8619],
  ],

  // Parel Tertiary Care normal route via EEH -> Dadar Hindmata -> Dr. B.A. Road
  'parel-tertiary': [
    [19.0860, 72.9080],
    [19.0785, 72.9112],
    [19.0665, 72.9102],
    [19.0562, 72.9005],
    [19.0468, 72.8824],
    [19.0355, 72.8648],
    [19.0241, 72.8531],
    [19.0124, 72.8469],
    [19.0020, 72.8425],
  ],

  // Bandra Medical Centre normal route via SCLR Westbound
  'bandra-medical': [
    [19.0860, 72.9080],
    [19.0784, 72.8984],
    [19.0706, 72.8842],
    [19.0680, 72.8685],
    [19.0628, 72.8542],
    [19.0574, 72.8456],
    [19.0544, 72.8398],
  ],
};

// Monsoon flood-avoidance detours bypassing Kurla Depot & Hindmata waterlogging polygons
export const MONSOON_DETOUR_ROUTES: Record<string, [number, number][]> = {
  'sion-general': [
    [19.0860, 72.9080],
    [19.0828, 72.9102],
    [19.0715, 72.9118],
    [19.0595, 72.9074],
    [19.0472, 72.8962],
    [19.0428, 72.8810],
    [19.0408, 72.8705],
    [19.0402, 72.8619],
  ],
  'parel-tertiary': [
    [19.0860, 72.9080],
    [19.0785, 72.9112],
    [19.0665, 72.9102],
    [19.0532, 72.8975],
    [19.0410, 72.8825],
    [19.0278, 72.8688],
    [19.0156, 72.8618],
    [19.0068, 72.8535],
    [19.0020, 72.8425],
  ],
  'bandra-medical': [
    [19.0860, 72.9080],
    [19.0894, 72.8950],
    [19.0872, 72.8780],
    [19.0831, 72.8620],
    [19.0725, 72.8508],
    [19.0612, 72.8434],
    [19.0544, 72.8398],
  ],
};

// Redirect route used when naive routing bounces at Ghatkopar Civic Hospital
export const BOUNCE_REDIRECT_ROUTE: [number, number][] = [
  [19.0792, 72.9015],
  [19.0756, 72.9068],
  [19.0694, 72.9105],
  [19.0610, 72.9082],
  [19.0556, 72.9034],
  [19.0522, 72.8998],
];

// Second ambulance (AMB-102) surge balancing route from Vikhroli Parksite to Mulund Heart & Neuro
export const SURGE_AMBULANCE_ROUTES: Record<string, [number, number][]> = {
  'chembur-multi': [
    [19.1045, 72.9225],
    [19.0928, 72.9145],
    [19.0828, 72.9102],
    [19.0715, 72.9118],
    [19.0598, 72.9078],
    [19.0522, 72.8998],
  ],
  'mulund-neuro': [
    [19.1045, 72.9225],
    [19.1180, 72.9316],
    [19.1325, 72.9410],
    [19.1476, 72.9489],
    [19.1618, 72.9538],
    [19.1726, 72.9565],
  ],
};

// Helper to interpolate an ambulance marker position along a polyline
export function interpolatePolyline(
  points: [number, number][],
  progress: number
): [number, number] {
  if (points.length === 0) return [19.0860, 72.9080];
  if (points.length === 1 || progress <= 0) return points[0];
  if (progress >= 1) return points[points.length - 1];

  const totalSegments = points.length - 1;
  const scaled = progress * totalSegments;
  const idx = Math.min(totalSegments - 1, Math.floor(scaled));
  const localT = scaled - idx;
  const [lat1, lng1] = points[idx];
  const [lat2, lng2] = points[idx + 1];
  return [lat1 + (lat2 - lat1) * localT, lng1 + (lng2 - lng1) * localT];
}

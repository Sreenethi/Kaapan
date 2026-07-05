// ── Supply Corridors — Corrected to actual mountain passes (not route names) ──
export const CORRIDORS = [
  {
    id: 'C-01',
    name: 'Zoji La',
    shortName: 'ZL',
    region: 'Ladakh / J&K',
    passes: ['Zoji La (3,528 m)'],
    waypoints: [
      { lat: 34.3400, lng: 74.8333 }, // Srinagar
      { lat: 34.2167, lng: 75.4667 }, // Sonamarg
      { lat: 34.2667, lng: 75.4667 }, // Zoji La (key point)
      { lat: 34.2000, lng: 75.6500 }, // Drass
      { lat: 34.1526, lng: 77.5771 }, // Leh
    ],
    forwardPosts: ['Finger 4 Post', 'Kargil', 'Drass'],
    supplyType: 'Road',
    alternateRoutes: ['Via Baralacha La (+180 km)', 'IAF Helicopter'],
    strategicImportance: 'CRITICAL',
    weatherLocation: { lat: 34.2667, lng: 75.4667, name: 'Zoji La' },
    altitude: 3528,
    openMonths: 'May–Dec',
    distance_km: 434,
  },
  {
    id: 'C-02',
    name: 'Baralacha La',
    shortName: 'BL',
    region: 'Himachal Pradesh / Ladakh',
    passes: ['Baralacha La (4,890 m)'],
    waypoints: [
      { lat: 32.2396, lng: 77.1887 }, // Manali
      { lat: 32.4180, lng: 76.9530 }, // Keylong
      { lat: 32.7333, lng: 77.2667 }, // Baralacha La (key point)
      { lat: 33.0840, lng: 76.5840 }, // Sarchu
      { lat: 34.1526, lng: 77.5771 }, // Leh
    ],
    forwardPosts: ['Siachen Base', 'Nyoma', 'Karzok'],
    supplyType: 'Road',
    alternateRoutes: ['Helicopter from Manali (AIR)', 'Zoji La + Srinagar route'],
    strategicImportance: 'CRITICAL',
    weatherLocation: { lat: 32.7333, lng: 77.2667, name: 'Baralacha La' },
    altitude: 4890,
    openMonths: 'Jun–Sep',
    distance_km: 479,
  },
  {
    id: 'C-03',
    name: 'Khardung La',
    shortName: 'KDL',
    region: 'North Ladakh',
    passes: ['Khardung La (5,359 m)'],
    waypoints: [
      { lat: 34.1526, lng: 77.5771 }, // Leh
      { lat: 34.2790, lng: 77.6030 }, // Khardung La (key point)
      { lat: 34.4960, lng: 77.5670 }, // Nubra Valley
      { lat: 34.8480, lng: 77.5330 }, // Turtuk
    ],
    forwardPosts: ['Turtuk', 'Siachen Base', 'DBO'],
    supplyType: 'Road',
    alternateRoutes: ['Alternate via Tanglang La', 'DBO Airstrip (IAF)'],
    strategicImportance: 'HIGH',
    weatherLocation: { lat: 34.2790, lng: 77.6030, name: 'Khardung La' },
    altitude: 5359,
    openMonths: 'May–Nov',
    distance_km: 140,
  },
  {
    id: 'C-04',
    name: 'DSDBO Road',
    shortName: 'DSDBO',
    region: 'North Ladakh',
    passes: ['Darbuk–Shyok–DBO'],
    waypoints: [
      { lat: 34.2500, lng: 77.6900 }, // Darbuk
      { lat: 34.5000, lng: 77.9200 }, // Shyok
      { lat: 35.1500, lng: 77.8500 }, // DSDBO key point
      { lat: 35.3833, lng: 77.9833 }, // DBO
    ],
    forwardPosts: ['Daulat Beg Oldi', 'Siachen'],
    supplyType: 'Road + Air',
    alternateRoutes: ['Aerial resupply only — DBO Airstrip (IAF AN-32 / C-17)'],
    strategicImportance: 'CRITICAL',
    weatherLocation: { lat: 35.1500, lng: 77.8500, name: 'DSDBO Road' },
    altitude: 5000,
    openMonths: 'Apr–Oct',
    distance_km: 255,
  },
  {
    id: 'C-05',
    name: 'Sela Pass',
    shortName: 'SP',
    region: 'Arunachal Pradesh',
    passes: ['Sela Pass (4,170 m)'],
    waypoints: [
      { lat: 26.6338, lng: 92.7927 }, // Tezpur
      { lat: 27.2590, lng: 92.5820 }, // Bomdila
      { lat: 27.5100, lng: 92.0700 }, // Sela Pass (key point)
      { lat: 27.5859, lng: 91.8583 }, // Tawang
    ],
    forwardPosts: ['Tawang FWD', 'Bumla ALP', 'Zemithang'],
    supplyType: 'Road + Air',
    alternateRoutes: ['Reroute via Bomdila (+90 km)', 'Tawang Helipad (IAF)'],
    strategicImportance: 'HIGH',
    weatherLocation: { lat: 27.5100, lng: 92.0700, name: 'Sela Pass' },
    altitude: 4170,
    openMonths: 'Apr–Nov',
    distance_km: 318,
  },
];

// ── Forward Posts ─────────────────────────────────────────────────────────────
export const FORWARD_POSTS = [
  { id: 'P-01', name: 'Daulat Beg Oldi', lat: 35.3833, lng: 77.9833, altitude: 5065, corridor: 'C-04', fol_days: 12, rations_days: 15 },
  { id: 'P-02', name: 'Siachen Base',    lat: 35.4167, lng: 77.1167, altitude: 3620, corridor: 'C-02', fol_days: 8,  rations_days: 10 },
  { id: 'P-03', name: 'Finger 4 Post',   lat: 33.8833, lng: 78.9167, altitude: 4270, corridor: 'C-01', fol_days: 5,  rations_days: 7  },
  { id: 'P-04', name: 'Tawang FWD',      lat: 27.5859, lng: 91.8583, altitude: 2669, corridor: 'C-05', fol_days: 14, rations_days: 18 },
  { id: 'P-05', name: 'Bumla ALP',       lat: 27.9500, lng: 91.9167, altitude: 4380, corridor: 'C-05', fol_days: 3,  rations_days: 5  },
];

// ── Risk Thresholds (used for display only — ML model now drives predictions) ─
export const RISK_THRESHOLDS = {
  HIGH:   { probability: 0.65 },
  MEDIUM: { probability: 0.40 },
};

// ── OSRM Alternate Routes ─────────────────────────────────────────────────────
export const ALTERNATE_ROUTES = {
  'C-01': { mode: 'ROAD', name: 'Via Baralacha La', extraKm: 180 },
  'C-02': { mode: 'AIR',  name: 'Helicopter from Manali', extraKm: 0 },
  'C-03': { mode: 'ROAD', name: 'Via Tanglang La', extraKm: 60 },
  'C-04': { mode: 'AIR',  name: 'DBO Airstrip (IAF)', extraKm: 0 },
  'C-05': { mode: 'ROAD', name: 'Via Bomdila', extraKm: 90 },
};

// ── Map defaults ──────────────────────────────────────────────────────────────
export const MAP_CENTER = { lat: 33.9, lng: 77.6 };
export const MAP_ZOOM   = 7;

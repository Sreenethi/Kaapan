const express = require('express');
const router  = express.Router();
const { getAllCorridorStatus } = require('../services/firestoreService');

// Static corridor metadata — corrected to actual mountain passes (C-01…C-05)
const CORRIDOR_META = [
  {
    id: 'C-01',
    name: 'Zoji La',
    shortName: 'ZL',
    region: 'Ladakh / J&K',
    passes: ['Zoji La (3,528 m)'],
    forwardPosts: ['Finger 4 Post', 'Kargil', 'Drass'],
    alternateRoutes: ['Via Baralacha La (+180 km)', 'IAF Helicopter'],
    distance_km: 434,
    altitude: 3528,
  },
  {
    id: 'C-02',
    name: 'Baralacha La',
    shortName: 'BL',
    region: 'Himachal Pradesh / Ladakh',
    passes: ['Baralacha La (4,890 m)'],
    forwardPosts: ['Siachen Base', 'Nyoma', 'Karzok'],
    alternateRoutes: ['Helicopter from Manali (AIR)'],
    distance_km: 479,
    altitude: 4890,
  },
  {
    id: 'C-03',
    name: 'Khardung La',
    shortName: 'KDL',
    region: 'North Ladakh',
    passes: ['Khardung La (5,359 m)'],
    forwardPosts: ['Turtuk', 'Siachen Base', 'DBO'],
    alternateRoutes: ['Alternate via Tanglang La', 'DBO Airstrip (IAF)'],
    distance_km: 140,
    altitude: 5359,
  },
  {
    id: 'C-04',
    name: 'DSDBO Road',
    shortName: 'DSDBO',
    region: 'North Ladakh',
    passes: ['Darbuk–Shyok–DBO'],
    forwardPosts: ['Daulat Beg Oldi', 'Siachen'],
    alternateRoutes: ['Aerial resupply only — DBO Airstrip (IAF AN-32 / C-17)'],
    distance_km: 255,
    altitude: 5000,
  },
  {
    id: 'C-05',
    name: 'Sela Pass',
    shortName: 'SP',
    region: 'Arunachal Pradesh',
    passes: ['Sela Pass (4,170 m)'],
    forwardPosts: ['Tawang FWD', 'Bumla ALP', 'Zemithang'],
    alternateRoutes: ['Reroute via Bomdila (+90 km)', 'Tawang Helipad (IAF)'],
    distance_km: 318,
    altitude: 4170,
  },
];

/**
 * GET /routes
 * Returns corridor metadata merged with live Firestore risk status.
 */
router.get('/', async (req, res) => {
  try {
    const liveStatus = await getAllCorridorStatus();
    const statusMap  = Object.fromEntries(liveStatus.map((s) => [s.corridorId || s.id, s]));

    const corridors = CORRIDOR_META.map((meta) => ({
      ...meta,
      ...(statusMap[meta.id] || { level: 'LOW', risk_label: 'LOW', score: 0 }),
    }));

    res.json({ success: true, corridors });
  } catch (err) {
    console.error('[routes] Error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;

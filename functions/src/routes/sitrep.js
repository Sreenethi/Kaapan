const express  = require('express');
const router   = express.Router();
const axios    = require('axios');
const { generateSitrep }      = require('../services/geminiService');
const { getAllCorridorStatus, getRecentAlerts } = require('../services/firestoreService');

const ML_SERVER_URL = process.env.ML_SERVER_URL || 'http://localhost:8000';

/**
 * POST /sitrep
 * Reads Firestore corridor + alert data, runs SimPy simulation,
 * then generates an AI SITREP via Gemini using the improved prompt.
 */
router.post('/', async (req, res) => {
  try {
    const [corridors, alerts] = await Promise.all([
      getAllCorridorStatus(),
      getRecentAlerts(10),
    ]);

    // Build corridor risk map for simulation
    const corridorRisks = {};
    corridors.forEach((c) => { corridorRisks[c.corridorId || c.id] = c.level || 'LOW'; });

    // Call SimPy simulation
    let simResults = null;
    try {
      const simRes = await axios.post(`${ML_SERVER_URL}/simulate`,
        { corridor_risks: corridorRisks }, { timeout: 15000 });
      simResults = simRes.data;
    } catch (e) {
      console.warn('[sitrep] SimPy unavailable:', e.message);
    }

    // Get rerouting recommendations for HIGH corridors
    const highCorridors = corridors.filter((c) => c.level === 'HIGH');
    const reroutes = [];
    for (const c of highCorridors) {
      try {
        const r = await axios.post(`${ML_SERVER_URL}/route/recommend`,
          { corridor_id: c.corridorId || c.id }, { timeout: 8000 });
        reroutes.push(r.data);
      } catch (_) {}
    }

    const sitrep = await generateSitrep(alerts, corridors, simResults, reroutes);
    res.json({ success: true, sitrep, generatedAt: new Date().toISOString() });
  } catch (err) {
    console.error('[sitrep] Error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;

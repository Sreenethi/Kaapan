const express  = require('express');
const router   = express.Router();
const axios    = require('axios');
const { fetchWeatherForLocation }   = require('../services/weatherService');
const { parseWeather }              = require('../utils/logic');
const { savePrediction, saveAlert } = require('../services/firestoreService');

const ML_SERVER_URL = process.env.ML_SERVER_URL || 'http://localhost:8000';

const CORRIDORS = [
  { id: 'C-01', name: 'Zoji La',      weatherLocation: { lat: 34.2667, lng: 75.4667 } },
  { id: 'C-02', name: 'Baralacha La', weatherLocation: { lat: 32.7333, lng: 77.2667 } },
  { id: 'C-03', name: 'Khardung La',  weatherLocation: { lat: 34.2790, lng: 77.6030 } },
  { id: 'C-04', name: 'DSDBO Road',   weatherLocation: { lat: 35.1500, lng: 77.8500 } },
  { id: 'C-05', name: 'Sela Pass',    weatherLocation: { lat: 27.5100, lng: 92.0700 } },
];

/**
 * POST /predict
 * Fetches live weather for each corridor, calls FastAPI /predict for ML inference,
 * stores result in Firestore. Falls back to rule engine if ML server is unavailable.
 */
router.post('/', async (req, res) => {
  const results = [];

  for (const corridor of CORRIDORS) {
    try {
      const { lat, lng } = corridor.weatherLocation;
      const rawWeather   = await fetchWeatherForLocation(lat, lng);
      const weather      = parseWeather(rawWeather);

      let prediction;

      try {
        // ── Call FastAPI ML server ────────────────────────────────────────────
        const mlRes = await axios.post(`${ML_SERVER_URL}/predict`, {
          corridor_id:      corridor.id,
          snowfall_cm:      weather.snowfall_mm / 10, // mm → cm
          windspeed_kmph:   weather.wind_kmh,
          temp_min_celsius: weather.temp_celsius,
          precipitation_mm: weather.snowfall_mm,      // proxy
        }, { timeout: 10000 });

        const ml = mlRes.data;
        prediction = {
          corridorId:         corridor.id,
          corridorName:       corridor.name,
          level:              ml.risk_label,
          probability:        ml.probability,
          uncertainty_lower:  ml.uncertainty_lower,
          uncertainty_upper:  ml.uncertainty_upper,
          model_version:      ml.model_version,
          weather,
          source:             'ml',
        };
      } catch (mlErr) {
        // ── Fallback to rule engine if ML server down ────────────────────────
        console.warn(`[predict] ML server unavailable for ${corridor.id}: ${mlErr.message}`);
        const { assessRisk } = require('../utils/logic');
        const assessment = assessRisk(weather);
        prediction = {
          corridorId:   corridor.id,
          corridorName: corridor.name,
          ...assessment,
          weather,
          source:       'rule_engine_fallback',
        };
      }

      // Save to Firestore
      await savePrediction(corridor.id, prediction);

      // Create alert if not LOW
      if (prediction.level !== 'LOW') {
        await saveAlert({
          corridorId:     corridor.id,
          corridorName:   corridor.name,
          level:          prediction.level,
          probability:    prediction.probability,
          message:        prediction.factors
            ? prediction.factors.join(' · ')
            : `${Math.round((prediction.probability || 0) * 100)}% disruption probability`,
          recommendation: prediction.recommendation || '',
        });
      }

      results.push(prediction);
    } catch (err) {
      console.error(`[predict] Error for ${corridor.id}:`, err.message);
      results.push({ corridorId: corridor.id, error: err.message });
    }
  }

  res.json({ success: true, predictions: results, timestamp: new Date().toISOString() });
});

module.exports = router;

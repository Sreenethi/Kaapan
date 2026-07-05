const axios  = require('axios');
const config = require('../config');

/**
 * Fetches current weather for a given lat/lng from OpenWeatherMap.
 * Returns the raw API response body.
 */
async function fetchWeatherForLocation(lat, lng) {
  const url = `${config.WEATHER_BASE_URL}/weather`;
  const res = await axios.get(url, {
    params: {
      lat,
      lon: lng,
      appid: config.WEATHER_API_KEY,
      // Note: temp is returned in Kelvin; logic.js converts to Celsius
    },
    timeout: 8000,
  });
  return res.data;
}

/**
 * Fetches weather for all corridors.
 * corridors: array of { id, weatherLocation: { lat, lng, name } }
 * Returns: Map<corridorId, rawWeather>
 */
async function fetchAllCorridorWeather(corridors) {
  const results = await Promise.allSettled(
    corridors.map(async (corridor) => {
      const { lat, lng } = corridor.weatherLocation;
      const raw = await fetchWeatherForLocation(lat, lng);
      return { corridorId: corridor.id, raw };
    })
  );

  const weatherMap = {};
  results.forEach((result, i) => {
    const corridorId = corridors[i].id;
    if (result.status === 'fulfilled') {
      weatherMap[corridorId] = result.value.raw;
    } else {
      console.error(`[weatherService] Failed for ${corridorId}:`, result.reason?.message);
      weatherMap[corridorId] = null;
    }
  });

  return weatherMap;
}

module.exports = { fetchWeatherForLocation, fetchAllCorridorWeather };

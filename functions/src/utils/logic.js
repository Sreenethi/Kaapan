/**
 * Rule-based risk scoring engine.
 * Inputs:  weather object from OpenWeatherMap
 * Outputs: { level, score, factors, recommendation }
 */

const THRESHOLDS = {
  HIGH: {
    snowfall_mm:  30,
    wind_kmh:     70,
    visibility_m: 200,
    temp_celsius: -20,
  },
  MEDIUM: {
    snowfall_mm:  10,
    wind_kmh:     40,
    visibility_m: 1000,
    temp_celsius: -10,
  },
};

/**
 * Parses raw OpenWeatherMap current-weather response into a normalised object.
 */
function parseWeather(rawWeather) {
  const snow      = rawWeather.snow?.['1h'] || rawWeather.snow?.['3h'] || 0;
  const windMs    = rawWeather.wind?.speed  || 0;
  const windKmh   = Math.round(windMs * 3.6);
  const visMeters = rawWeather.visibility   || 10000;
  const tempC     = rawWeather.main?.temp != null
    ? Math.round(rawWeather.main.temp - 273.15) // Kelvin → Celsius
    : 0;

  return {
    snowfall_mm:  snow,
    wind_kmh:     windKmh,
    visibility_m: visMeters,
    temp_celsius: tempC,
    description:  rawWeather.weather?.[0]?.description || 'clear',
    humidity:     rawWeather.main?.humidity || 0,
    pressure:     rawWeather.main?.pressure || 1013,
  };
}

/**
 * Scores the weather and returns risk assessment.
 */
function assessRisk(weather) {
  const { snowfall_mm, wind_kmh, visibility_m, temp_celsius } = weather;
  const factors  = [];
  let   score    = 0;

  // Snowfall scoring
  if (snowfall_mm >= THRESHOLDS.HIGH.snowfall_mm) {
    score += 40;
    factors.push(`Heavy snowfall (${snowfall_mm} mm)`);
  } else if (snowfall_mm >= THRESHOLDS.MEDIUM.snowfall_mm) {
    score += 20;
    factors.push(`Moderate snowfall (${snowfall_mm} mm)`);
  }

  // Wind scoring
  if (wind_kmh >= THRESHOLDS.HIGH.wind_kmh) {
    score += 30;
    factors.push(`Severe winds (${wind_kmh} km/h)`);
  } else if (wind_kmh >= THRESHOLDS.MEDIUM.wind_kmh) {
    score += 15;
    factors.push(`Strong winds (${wind_kmh} km/h)`);
  }

  // Visibility scoring
  if (visibility_m <= THRESHOLDS.HIGH.visibility_m) {
    score += 20;
    factors.push(`Near-zero visibility (${visibility_m} m)`);
  } else if (visibility_m <= THRESHOLDS.MEDIUM.visibility_m) {
    score += 10;
    factors.push(`Reduced visibility (${visibility_m} m)`);
  }

  // Temperature scoring
  if (temp_celsius <= THRESHOLDS.HIGH.temp_celsius) {
    score += 10;
    factors.push(`Extreme cold (${temp_celsius}°C)`);
  } else if (temp_celsius <= THRESHOLDS.MEDIUM.temp_celsius) {
    score += 5;
    factors.push(`Sub-zero temperature (${temp_celsius}°C)`);
  }

  // Determine level
  let level;
  if (score >= 40)      level = 'HIGH';
  else if (score >= 20) level = 'MEDIUM';
  else                  level = 'LOW';

  // Recommendation
  const recommendations = {
    HIGH:   'Immediate halt of road convoys. Activate airlift protocol. Alert forward posts.',
    MEDIUM: 'Reduce convoy speed. Deploy road-clearing teams. Monitor every 2 hours.',
    LOW:    'Conditions nominal. Proceed with standard convoy protocols.',
  };

  return {
    level,
    score,
    factors: factors.length ? factors : ['Conditions within safe parameters'],
    recommendation: recommendations[level],
    disruptionProbability: Math.min(score, 100),
  };
}

module.exports = { parseWeather, assessRisk };

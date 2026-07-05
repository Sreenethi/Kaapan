// helpers.js — no imports needed; thresholds inlined below

const _WX = {
  HIGH:   { snowfall_mm: 30, wind_kmh: 70, visibility_m: 200,  temp_celsius: -20 },
  MEDIUM: { snowfall_mm: 10, wind_kmh: 40, visibility_m: 1000, temp_celsius: -10 },
};

/**
 * Returns 'HIGH' | 'MEDIUM' | 'LOW' based on weather data.
 */
export function getRiskLevel(weather) {
  const { snowfall_mm = 0, wind_kmh = 0, visibility_m = 10000, temp_celsius = 0 } = weather || {};

  if (
    snowfall_mm >= _WX.HIGH.snowfall_mm ||
    wind_kmh    >= _WX.HIGH.wind_kmh    ||
    visibility_m <= _WX.HIGH.visibility_m ||
    temp_celsius <= _WX.HIGH.temp_celsius
  ) return 'HIGH';

  if (
    snowfall_mm >= _WX.MEDIUM.snowfall_mm ||
    wind_kmh    >= _WX.MEDIUM.wind_kmh    ||
    visibility_m <= _WX.MEDIUM.visibility_m ||
    temp_celsius <= _WX.MEDIUM.temp_celsius
  ) return 'MEDIUM';

  return 'LOW';
}

/**
 * Returns Tailwind colour classes for a risk level.
 */
export function getRiskColors(level) {
  switch (level) {
    case 'HIGH':   return { bg: 'bg-red-500/20',   text: 'text-red-400',   border: 'border-red-500/40',   hex: '#ef4444' };
    case 'MEDIUM': return { bg: 'bg-amber-500/20', text: 'text-amber-400', border: 'border-amber-500/40', hex: '#f59e0b' };
    default:       return { bg: 'bg-green-500/20', text: 'text-green-400', border: 'border-green-500/40', hex: '#22c55e' };
  }
}

/**
 * Returns the polyline colour for Google Maps.
 */
export function getPolylineColor(level) {
  return getRiskColors(level).hex;
}

/**
 * Returns badge CSS class string.
 */
export function getRiskBadgeClass(level) {
  switch (level) {
    case 'HIGH':   return 'badge-high';
    case 'MEDIUM': return 'badge-medium';
    default:       return 'badge-low';
  }
}

// ── Time Formatting ───────────────────────────────────────────────────────────

export function formatTimestamp(ts) {
  if (!ts) return '—';
  const date = ts?.toDate ? ts.toDate() : new Date(ts);
  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  });
}

export function formatDate(ts) {
  if (!ts) return '—';
  const date = ts?.toDate ? ts.toDate() : new Date(ts);
  return date.toLocaleDateString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
  });
}

export function timeAgo(ts) {
  if (!ts) return '—';
  const date  = ts?.toDate ? ts.toDate() : new Date(ts);
  const delta = Math.floor((Date.now() - date.getTime()) / 1000);
  if (delta < 60)   return `${delta}s ago`;
  if (delta < 3600) return `${Math.floor(delta / 60)}m ago`;
  return `${Math.floor(delta / 3600)}h ago`;
}

// ── Disruption Reason Builder ─────────────────────────────────────────────────

export function buildDisruptionReason(weather) {
  const reasons = [];
  if (!weather) return 'Insufficient weather data';
  if (weather.snowfall_mm >= _WX.HIGH.snowfall_mm)    reasons.push(`Heavy snowfall (${weather.snowfall_mm}mm)`);
  if (weather.wind_kmh    >= _WX.MEDIUM.wind_kmh)     reasons.push(`High winds (${weather.wind_kmh} km/h)`);
  if (weather.visibility_m <= _WX.MEDIUM.visibility_m) reasons.push(`Low visibility (${weather.visibility_m}m)`);
  if (weather.temp_celsius <= _WX.MEDIUM.temp_celsius) reasons.push(`Extreme cold (${weather.temp_celsius}°C)`);
  return reasons.length ? reasons.join(' · ') : 'Conditions within safe parameters';
}

// ── Misc Helpers ──────────────────────────────────────────────────────────────

export function capitalize(str) {
  return str ? str.charAt(0).toUpperCase() + str.slice(1).toLowerCase() : '';
}

export function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

/** Returns estimated days until critical shortage given disruption duration */
export function estimateCriticalDays(corridorId) {
  const stockDays = {
    'C-01': 5,
    'C-02': 7,
    'C-03': 4,
    'C-04': 3,
    'C-05': 6,
  };
  return stockDays[corridorId] ?? 5;
}

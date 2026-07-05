const { GoogleGenerativeAI } = require('@google/generative-ai');
const config = require('../config');

const genAI = new GoogleGenerativeAI(config.GEMINI_API_KEY);

/**
 * Generates a 120-word military SITREP using the improved prompt template.
 */
async function generateSitrep(alerts, corridors, simResults, reroutes) {
  const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

  const highCorridors = corridors
    .filter((c) => c.level === 'HIGH')
    .map((c) => {
      const prob = c.probability != null ? `${Math.round(c.probability * 100)}%` : 'N/A';
      const unc  = c.uncertainty_upper != null
        ? `±${Math.round((c.uncertainty_upper - (c.probability || 0)) * 100)}%`
        : '';
      return `${c.corridorId || c.id} (${c.corridorName || c.name}): ${prob} ${unc}`;
    }).join(', ') || 'None';

  const criticalPosts = simResults?.posts
    ?.filter((p) => p.status === 'CRITICAL' || p.status === 'WARNING')
    .map((p) => `${p.name}: FOL critical day ${p.fol_critical_day}`)
    .join(', ') || 'None';

  const rerouteText = reroutes.length
    ? reroutes.map((r) => r.recommendation).join('; ')
    : 'No reroutes required';

  const weatherSnap = corridors.slice(0, 3)
    .map((c) => {
      const w = c.weather;
      if (!w) return `${c.corridorId}: no data`;
      return `${c.corridorId}: snow=${w.snowfall_mm ?? 0}mm wind=${w.wind_kmh ?? 0}km/h temp=${w.temp_celsius ?? 0}°C`;
    }).join('; ');

  const systemPrompt = `You are KAAPPAAN, an AI logistics intelligence assistant for Indian Army forward base supply operations along the LAC. Generate concise situation reports for logistics commanders. Use military brevity. Plain text only. Maximum 120 words.`;

  const userPrompt = `Generate sitrep.
HIGH RISK corridors: ${highCorridors}
Affected posts reaching critical: ${criticalPosts}
Recommended actions: ${rerouteText}
Current weather snapshot: ${weatherSnap}`;

  const result = await model.generateContent([
    { role: 'user', parts: [{ text: systemPrompt + '\n\n' + userPrompt }] },
  ]);
  return result.response.text();
}

module.exports = { generateSitrep };

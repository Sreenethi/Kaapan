// Centralised env-var access for Firebase Functions
// All keys come from functions/.env (loaded automatically by Firebase)

module.exports = {
  GEMINI_API_KEY:  process.env.GEMINI_API_KEY  || '',
  WEATHER_API_KEY: process.env.WEATHER_API_KEY || '',
  WEATHER_BASE_URL: 'https://api.openweathermap.org/data/2.5',
};

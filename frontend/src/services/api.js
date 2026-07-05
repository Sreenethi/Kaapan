// Base URL for the deployed Firebase Function (or emulator)
const BASE_URL = import.meta.env.VITE_FUNCTIONS_URL
  || 'http://127.0.0.1:5001/YOUR_PROJECT_ID/us-central1/api';

async function apiFetch(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `API error ${res.status}`);
  return data;
}

/**
 * Triggers the prediction engine for all corridors.
 */
export async function runPrediction() {
  return apiFetch('/predict', { method: 'POST' });
}

/**
 * Requests a SITREP from the Gemini AI.
 */
export async function requestSitrep() {
  return apiFetch('/sitrep', { method: 'POST' });
}

/**
 * Fetches corridor metadata + live risk from backend.
 */
export async function fetchCorridors() {
  return apiFetch('/routes');
}

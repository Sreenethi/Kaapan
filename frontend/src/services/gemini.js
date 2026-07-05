// Frontend Gemini service — thin proxy to the backend /sitrep endpoint.
// The actual API key lives in functions/.env; the frontend never sees it.
export { requestSitrep as generateSitrep } from './api';

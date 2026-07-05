const { initializeApp, getApps } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');

// ── Initialise Firebase Admin ─────────────────────────────────────────────────
if (!getApps().length) {
  let projectId = 'kaapan-demo'; // safe fallback for emulator

  if (process.env.FIREBASE_CONFIG) {
    try { projectId = JSON.parse(process.env.FIREBASE_CONFIG).projectId || projectId; } catch (_) {}
  } else if (process.env.GCLOUD_PROJECT) {
    projectId = process.env.GCLOUD_PROJECT;
  }

  initializeApp({ projectId });
}

const db = getFirestore();

// ── Collections ───────────────────────────────────────────────────────────────
const ALERTS_COL    = 'alerts';
const CORRIDORS_COL = 'corridorStatus';

/**
 * Writes a prediction result for a corridor into Firestore.
 */
async function savePrediction(corridorId, prediction) {
  const doc = {
    corridorId,
    ...prediction,
    updatedAt: FieldValue.serverTimestamp(),
  };
  await db.collection(CORRIDORS_COL).doc(corridorId).set(doc, { merge: true });
}

/**
 * Creates a new alert document in Firestore.
 */
async function saveAlert(alert) {
  const doc = {
    ...alert,
    createdAt: FieldValue.serverTimestamp(),
    read: false,
  };
  await db.collection(ALERTS_COL).add(doc);
}

/**
 * Returns current status of all corridors.
 */
async function getAllCorridorStatus() {
  const snap = await db.collection(CORRIDORS_COL).get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/**
 * Returns the most recent N alerts.
 */
async function getRecentAlerts(limit = 50) {
  const snap = await db
    .collection(ALERTS_COL)
    .orderBy('createdAt', 'desc')
    .limit(limit)
    .get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

module.exports = { savePrediction, saveAlert, getAllCorridorStatus, getRecentAlerts };

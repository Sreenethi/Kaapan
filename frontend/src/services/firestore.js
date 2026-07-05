import {
  collection,
  doc,
  onSnapshot,
  query,
  orderBy,
  limit,
  getDocs,
} from 'firebase/firestore';
import { db } from './firebase';

const ALERTS_COL      = 'alerts';
const CORRIDORS_COL   = 'corridorStatus';
const ML_PREDS_COL    = 'corridor_predictions';

/**
 * Subscribes to real-time alert updates.
 */
export function listenToAlerts(callback, alertLimit = 30) {
  if (!db) { callback([]); return () => {}; }
  const q = query(
    collection(db, ALERTS_COL),
    orderBy('createdAt', 'desc'),
    limit(alertLimit)
  );
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  }, () => callback([]));
}

/**
 * Subscribes to real-time corridor status.
 * Merges rule-engine results (corridorStatus) with ML predictions (corridor_predictions).
 * ML predictions take priority when available.
 */
export function listenToCorridorStatus(callback) {
  if (!db) { callback({}); return () => {}; }

  let ruleData = {};
  let mlData   = {};

  function merge() {
    const merged = {};
    // Start with rule engine data
    Object.entries(ruleData).forEach(([id, s]) => { merged[id] = { ...s }; });
    // Overlay ML predictions (these have probability, uncertainty, risk_label)
    Object.entries(mlData).forEach(([id, ml]) => {
      merged[id] = {
        ...(merged[id] || {}),
        ...ml,
        // Normalise field names so components work with both sources
        level: ml.risk_label || merged[id]?.level || 'LOW',
      };
    });
    callback(merged);
  }

  const unsubRule = onSnapshot(collection(db, CORRIDORS_COL), (snap) => {
    ruleData = {};
    snap.docs.forEach((d) => {
      ruleData[d.data().corridorId || d.id] = { id: d.id, ...d.data() };
    });
    merge();
  }, () => {});

  const unsubML = onSnapshot(collection(db, ML_PREDS_COL), (snap) => {
    mlData = {};
    snap.docs.forEach((d) => {
      mlData[d.data().corridorId || d.id] = { id: d.id, ...d.data() };
    });
    merge();
  }, () => {});

  // Return combined unsubscribe
  return () => { unsubRule(); unsubML(); };
}

/**
 * One-time fetch of all corridor statuses.
 */
export async function getCorridorStatus() {
  if (!db) return [];
  const snap = await getDocs(collection(db, CORRIDORS_COL));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

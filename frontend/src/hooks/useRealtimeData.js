import { useEffect, useState } from 'react';
import { listenToAlerts, listenToCorridorStatus } from '../services/firestore';

/**
 * Subscribes to real-time alert feed from Firestore.
 * Returns { alerts, loading }
 */
export function useRealtimeAlerts() {
  const [alerts,  setAlerts]  = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = listenToAlerts((data) => {
      setAlerts(data);
      setLoading(false);
    });
    return unsub;
  }, []);

  return { alerts, loading };
}

/**
 * Subscribes to real-time corridor status from Firestore.
 * Returns { statusMap, loading }
 * statusMap: Map<corridorId, { level, score, factors, weather, ... }>
 */
export function useRealtimeCorridors() {
  const [statusMap, setStatusMap] = useState({});
  const [loading,   setLoading]   = useState(true);

  useEffect(() => {
    const unsub = listenToCorridorStatus((data) => {
      setStatusMap(data);
      setLoading(false);
    });
    return unsub;
  }, []);

  return { statusMap, loading };
}

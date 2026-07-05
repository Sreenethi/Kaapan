import { useState, useEffect } from 'react';
import { doc, setDoc, serverTimestamp, collection, query, orderBy, limit, onSnapshot } from 'firebase/firestore';
import { db } from '../services/firebase';
import { getRiskColors, timeAgo } from '../utils/helpers';

// ── Dispatch Panel for one HIGH corridor ─────────────────────────────────────
function DispatchPanel({ alert, user }) {
  const [action,   setAction]   = useState('');
  const [reason,   setReason]   = useState('');
  const [loading,  setLoading]  = useState(false);
  const [done,     setDone]     = useState(false);
  const [auditLog, setAuditLog] = useState([]);

  // Live audit log for this corridor
  useEffect(() => {
    if (!db || !alert.corridorId) return;
    const q = query(
      collection(db, 'dispatches'),
      orderBy('timestamp', 'desc'),
      limit(5)
    );
    return onSnapshot(q, (snap) => {
      setAuditLog(snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter((d) => d.corridorId === alert.corridorId)
      );
    });
  }, [alert.corridorId]);

  async function handleDispatch(selectedAction) {
    if (selectedAction === 'REJECTED' && !reason.trim()) return;
    setLoading(true);
    try {
      await setDoc(
        doc(db, 'dispatches', `${alert.corridorId}_${Date.now()}`),
        {
          corridorId:   alert.corridorId,
          corridorName: alert.corridorName,
          action:       selectedAction,
          reason:       reason || null,
          officerUid:   user?.uid || 'unknown',
          officerName:  user?.displayName || 'Officer',
          riskLevel:    alert.level,
          probability:  alert.probability || null,
          timestamp:    serverTimestamp(),
        }
      );
      setAction(selectedAction);
      setDone(true);
    } catch (e) {
      console.error('Dispatch write failed:', e);
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className={`mt-2 rounded-lg p-2 text-xs border ${
        action === 'CONFIRMED'
          ? 'border-green-500/30 bg-green-500/10 text-green-400'
          : 'border-slate-600 bg-navy-700 text-slate-400'
      }`}>
        ✓ {action === 'CONFIRMED' ? 'Reroute confirmed' : 'Rejected'} by {user?.displayName || 'Officer'}
      </div>
    );
  }

  return (
    <div className="mt-2 rounded-lg border border-amber-500/20 bg-amber-500/5 p-3">
      <p className="text-xs font-semibold text-amber-400 mb-1">⚠ DISPATCH REQUIRED</p>
      <p className="text-xs text-slate-400 mb-2">
        {alert.corridorName} is HIGH risk. Authorize reroute?
      </p>

      {action === 'REJECTED' && (
        <input
          className="w-full bg-navy-700 border border-navy-600 rounded px-2 py-1 text-xs text-slate-200 mb-2 focus:outline-none focus:border-teal-400"
          placeholder="Rejection reason (required)…"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      )}

      <div className="flex gap-2">
        <button
          id={`dispatch-confirm-${alert.corridorId}`}
          onClick={() => handleDispatch('CONFIRMED')}
          disabled={loading}
          className="btn-primary py-1 px-3 text-xs flex-1 disabled:opacity-50"
        >
          ✓ Confirm Reroute
        </button>
        <button
          id={`dispatch-reject-${alert.corridorId}`}
          onClick={() => action === 'REJECTED' ? handleDispatch('REJECTED') : setAction('REJECTED')}
          disabled={loading}
          className="btn-danger py-1 px-3 text-xs flex-1 disabled:opacity-50"
        >
          ✕ Reject
        </button>
      </div>

      {/* Audit log */}
      {auditLog.length > 0 && (
        <div className="mt-3 border-t border-navy-600 pt-2">
          <p className="text-xs text-slate-500 mb-1 uppercase tracking-wider">Recent decisions</p>
          {auditLog.map((entry) => (
            <div key={entry.id} className="text-xs text-slate-500 flex justify-between">
              <span className={entry.action === 'CONFIRMED' ? 'text-green-400' : 'text-red-400'}>
                {entry.action}
              </span>
              <span>{entry.officerName}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Alert Item ────────────────────────────────────────────────────────────────
function AlertItem({ alert, index, user }) {
  const colors = getRiskColors(alert.level);
  const probPct = alert.probability != null ? `${Math.round(alert.probability * 100)}%` : null;

  return (
    <div
      className="animate-slide-in border-l-2 pl-3 py-2 mb-3 rounded-r-lg bg-navy-700/50"
      style={{ borderColor: colors.hex, animationDelay: `${index * 40}ms` }}
    >
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-2">
          <span className={`text-xs font-semibold uppercase tracking-wider ${colors.text}`}>
            {alert.level}
          </span>
          {probPct && (
            <span className="text-xs font-mono font-bold" style={{ color: colors.hex }}>
              {probPct}
            </span>
          )}
        </div>
        <span className="text-xs text-slate-500 font-mono">{timeAgo(alert.createdAt)}</span>
      </div>
      <p className="text-sm text-slate-200 font-medium">{alert.corridorName}</p>
      <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{alert.message}</p>
      {alert.recommendation && (
        <p className="text-xs text-teal mt-1 italic">{alert.recommendation}</p>
      )}

      {/* Dispatch panel for HIGH alerts */}
      {alert.level === 'HIGH' && db && (
        <DispatchPanel alert={alert} user={user} />
      )}
    </div>
  );
}

function AlertSkeleton() {
  return (
    <div className="animate-pulse space-y-2 mb-3">
      {[70, 100, 80].map((w, i) => (
        <div key={i} className={`h-3 bg-navy-700 rounded`} style={{ width: `${w}%` }} />
      ))}
    </div>
  );
}

// ── AlertPanel ────────────────────────────────────────────────────────────────
export default function AlertPanel({ alerts, loading, user }) {
  const highCount   = alerts.filter((a) => a.level === 'HIGH').length;
  const mediumCount = alerts.filter((a) => a.level === 'MEDIUM').length;

  return (
    <div className="flex flex-col h-full">
      <div className="panel-header">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse" />
          <h2 className="panel-title">Live Alerts</h2>
        </div>
        <div className="flex items-center gap-2 text-xs">
          {highCount > 0 && <span className="badge-high">{highCount} HIGH</span>}
          {mediumCount > 0 && <span className="badge-medium">{mediumCount} MED</span>}
          {alerts.length === 0 && !loading && <span className="badge-low">ALL CLEAR</span>}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pr-1">
        {loading ? (
          <><AlertSkeleton /><AlertSkeleton /></>
        ) : alerts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <div className="text-3xl mb-2">✅</div>
            <p className="text-sm font-medium text-green-400">All corridors nominal</p>
            <p className="text-xs text-slate-500 mt-1">No active disruption alerts</p>
          </div>
        ) : (
          alerts.map((alert, i) => (
            <AlertItem key={alert.id} alert={alert} index={i} user={user} />
          ))
        )}
      </div>
    </div>
  );
}

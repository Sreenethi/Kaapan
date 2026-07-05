import { useState, useEffect } from 'react';
import { signOut }            from 'firebase/auth';
import { auth }               from '../services/firebase';
import { runPrediction }      from '../services/api';
import { useRealtimeAlerts, useRealtimeCorridors } from '../hooks/useRealtimeData';
import { CORRIDORS }          from '../utils/constants';
import RouteCard              from '../components/RouteCard';
import MapView                from '../components/MapView';
import AlertPanel             from '../components/AlertPanel';
import SitrepPanel            from '../components/SitrepPanel';
import SimulationPanel        from '../components/SimulationPanel';

const TAB_ALERTS = 'alerts';
const TAB_SITREP = 'sitrep';
const TAB_SIM    = 'sim';

export default function Dashboard({ user }) {
  const { alerts,    loading: alertsLoading }    = useRealtimeAlerts();
  const { statusMap, loading: corridorsLoading } = useRealtimeCorridors();

  const [selectedCorridor, setSelectedCorridor] = useState(null);
  const [rightTab,          setRightTab]          = useState(TAB_ALERTS);
  const [refreshing,        setRefreshing]        = useState(false);
  const [lastRefresh,       setLastRefresh]       = useState(null);
  const [refreshError,      setRefreshError]      = useState('');

  const highCount = alerts.filter((a) => a.level === 'HIGH').length;

  // Auto-refresh predictions on mount
  useEffect(() => { handleRefresh(); }, []); // eslint-disable-line

  async function handleRefresh() {
    setRefreshing(true);
    setRefreshError('');
    try {
      await runPrediction();
      setLastRefresh(new Date());
    } catch (err) {
      setRefreshError('Prediction refresh failed — check API connection');
      console.error(err);
    } finally {
      setRefreshing(false);
    }
  }

  function handleSignOut() {
    signOut(auth);
  }

  return (
    <div className="h-screen flex flex-col bg-navy-900 overflow-hidden">

      {/* ── Top Bar ── */}
      <header className="flex items-center justify-between px-5 py-3 border-b border-navy-700 bg-navy-800/80 backdrop-blur-sm flex-shrink-0 z-20">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center text-lg"
            style={{ background: 'linear-gradient(135deg, #00d4aa33, #00d4aa66)', border: '1px solid #00d4aa44' }}>
            🛡️
          </div>
          <div>
            <h1 className="text-sm font-bold text-slate-100 tracking-tight leading-none">KAAPPAAN</h1>
            <p className="text-xs text-teal font-mono leading-none mt-0.5">LOGISTICS INTELLIGENCE</p>
          </div>
        </div>

        {/* Status indicators */}
        <div className="flex items-center gap-4 text-xs">
          {highCount > 0 && (
            <div className="flex items-center gap-1.5 text-red-400 font-semibold animate-pulse">
              <span className="w-2 h-2 rounded-full bg-red-400" />
              {highCount} CRITICAL
            </div>
          )}
          <div className="flex items-center gap-1.5 text-slate-400">
            <span className="w-2 h-2 rounded-full bg-green-400" />
            LIVE
          </div>
          {lastRefresh && (
            <span className="text-slate-500 font-mono">
              Refreshed {lastRefresh.toLocaleTimeString('en-IN', { hour12: false })}
            </span>
          )}
          {refreshError && (
            <span className="text-amber-400 text-xs">{refreshError}</span>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <button
            id="refresh-btn"
            onClick={handleRefresh}
            disabled={refreshing}
            className="btn-ghost flex items-center gap-1.5 py-1.5 px-3 disabled:opacity-60"
          >
            <span className={refreshing ? 'animate-spin' : ''}>↻</span>
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </button>
          <div className="flex items-center gap-2 pl-3 border-l border-navy-600">
            <div className="w-6 h-6 rounded-full bg-teal-400/20 flex items-center justify-center text-xs font-bold text-teal">
              {user?.displayName?.[0] || 'U'}
            </div>
            <button onClick={handleSignOut} className="text-xs text-slate-500 hover:text-slate-300 transition-colors">
              Sign out
            </button>
          </div>
        </div>
      </header>

      {/* ── Main Content ── */}
      <div className="flex flex-1 overflow-hidden">

        {/* ── Left Panel — Corridors ── */}
        <aside className="w-72 flex-shrink-0 border-r border-navy-700 bg-navy-800/40 flex flex-col overflow-hidden">
          <div className="px-4 pt-4 pb-2 flex-shrink-0 border-b border-navy-700">
            <div className="flex items-center justify-between mb-1">
              <h2 className="panel-title">Corridors</h2>
              <span className="text-xs text-slate-500">{CORRIDORS.length} routes</span>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {CORRIDORS.map((corridor) => (
              <RouteCard
                key={corridor.id}
                corridor={corridor}
                status={statusMap[corridor.id]}
                selected={selectedCorridor === corridor.id}
                onClick={() => setSelectedCorridor(
                  selectedCorridor === corridor.id ? null : corridor.id
                )}
              />
            ))}
          </div>
        </aside>

        {/* ── Centre — Map ── */}
        <main className="flex-1 relative overflow-hidden">
          {corridorsLoading && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 bg-navy-800 border border-navy-600 rounded-full px-4 py-1.5 text-xs text-teal flex items-center gap-2">
              <div className="w-3 h-3 border border-teal-400 border-t-transparent rounded-full animate-spin" />
              Loading corridor data…
            </div>
          )}
          <MapView
            statusMap={statusMap}
            selectedCorridorId={selectedCorridor}
            onCorridorSelect={setSelectedCorridor}
          />
        </main>

        {/* ── Right Panel — Tabs ── */}
        <aside className="w-80 flex-shrink-0 border-l border-navy-700 bg-navy-800/40 flex flex-col overflow-hidden">
          {/* Tab bar */}
          <div className="flex border-b border-navy-700 flex-shrink-0">
            {[
              { id: TAB_ALERTS, label: 'Alerts',     badge: highCount > 0 ? highCount : null },
              { id: TAB_SITREP, label: 'SITREP' },
              { id: TAB_SIM,    label: 'Simulate' },
            ].map((tab) => (
              <button
                key={tab.id}
                id={`tab-${tab.id}`}
                onClick={() => setRightTab(tab.id)}
                className={`
                  flex-1 py-3 text-xs font-semibold uppercase tracking-wider transition-all duration-150 relative
                  ${rightTab === tab.id
                    ? 'text-teal border-b-2 border-teal-400'
                    : 'text-slate-500 hover:text-slate-300'}
                `}
              >
                {tab.label}
                {tab.badge && (
                  <span className="ml-1.5 bg-red-500 text-white text-xs rounded-full px-1.5 py-0.5 font-bold">
                    {tab.badge}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Tab content */}
          <div className="flex-1 overflow-hidden p-4">
            {rightTab === TAB_ALERTS && (
              <AlertPanel alerts={alerts} loading={alertsLoading} user={user} />
            )}
            {rightTab === TAB_SITREP && (
              <SitrepPanel />
            )}
            {rightTab === TAB_SIM && (
              <SimulationPanel statusMap={statusMap} user={user} />
            )}
          </div>
        </aside>

      </div>
    </div>
  );
}

import { useState, useEffect } from 'react';
import { Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS, CategoryScale, LinearScale,
  BarElement, Tooltip, Legend,
} from 'chart.js';
import { requestSitrep } from '../services/api';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../services/firebase';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

const ML_URL = import.meta.env.VITE_ML_SERVER_URL || 'http://localhost:8000';

export default function SimulationPanel({ statusMap, user }) {
  const [simData,  setSimData]  = useState(null);
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState('');
  const [airlifts, setAirlifts] = useState({});

  async function runSimulation() {
    setLoading(true);
    setError('');
    try {
      // Build corridor risk map from Firestore status
      const corridorRisks = {};
      Object.entries(statusMap || {}).forEach(([id, s]) => {
        corridorRisks[id] = s.risk_label || s.level || 'LOW';
      });

      const res = await fetch(`${ML_URL}/simulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ corridor_risks: corridorRisks }),
      });
      if (!res.ok) throw new Error(`Status ${res.status}`);
      setSimData(await res.json());
    } catch (err) {
      setError(`Simulation failed: ${err.message}. Is the FastAPI server running?`);
    } finally {
      setLoading(false);
    }
  }

  async function requestAirlift(post) {
    if (!db) return;
    setAirlifts((prev) => ({ ...prev, [post.post_id]: 'loading' }));
    try {
      await setDoc(
        doc(db, 'airlift_requests', `${post.post_id}_${Date.now()}`),
        {
          postId:        post.post_id,
          postName:      post.name,
          fol_critical:  post.fol_critical_day,
          rations_critical: post.rations_critical_day,
          requestedBy:   user?.uid || 'unknown',
          officerName:   user?.displayName || 'Officer',
          status:        'REQUESTED',
          timestamp:     serverTimestamp(),
        }
      );
      setAirlifts((prev) => ({ ...prev, [post.post_id]: 'done' }));
    } catch (e) {
      setAirlifts((prev) => ({ ...prev, [post.post_id]: 'error' }));
    }
  }

  const posts = simData?.posts || [];

  // Chart data
  const chartData = {
    labels: posts.map((p) => p.name.split(' ').slice(0, 2).join(' ')),
    datasets: [
      {
        label: 'FOL Critical (days)',
        data: posts.map((p) => Math.min(p.fol_critical_day, 30)),
        backgroundColor: posts.map((p) =>
          p.fol_critical_day <= 3 ? '#ef444488' :
          p.fol_critical_day <= 7 ? '#f59e0b88' : '#22c55e88'
        ),
        borderColor: posts.map((p) =>
          p.fol_critical_day <= 3 ? '#ef4444' :
          p.fol_critical_day <= 7 ? '#f59e0b' : '#22c55e'
        ),
        borderWidth: 1,
      },
      {
        label: 'Rations Critical (days)',
        data: posts.map((p) => Math.min(p.rations_critical_day, 30)),
        backgroundColor: posts.map((p) =>
          p.rations_critical_day <= 3 ? '#ef444855' :
          p.rations_critical_day <= 7 ? '#f59e0b55' : '#22c55e55'
        ),
        borderColor: posts.map((p) =>
          p.rations_critical_day <= 3 ? '#ef4444' :
          p.rations_critical_day <= 7 ? '#f59e0b' : '#22c55e'
        ),
        borderWidth: 1,
        borderDash: [4, 2],
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { labels: { color: '#94a3b8', font: { size: 10 } } },
      tooltip: { callbacks: { label: (ctx) => ` ${ctx.raw} days` } },
    },
    scales: {
      x: { ticks: { color: '#64748b', font: { size: 10 } }, grid: { color: '#1e3a5f' } },
      y: { ticks: { color: '#64748b' }, grid: { color: '#1e3a5f' }, min: 0, max: 30,
           title: { display: true, text: 'Days until critical', color: '#64748b', font: { size: 10 } } },
    },
  };

  return (
    <div className="flex flex-col h-full">
      <div className="panel-header">
        <div className="flex items-center gap-2">
          <span>🎯</span>
          <h2 className="panel-title">Supply Simulation</h2>
        </div>
        {simData && (
          <span className="text-xs text-slate-500 font-mono">{simData.simulation_days}d forecast</span>
        )}
      </div>

      {/* Run button */}
      <button
        id="run-simpy-btn"
        onClick={runSimulation}
        disabled={loading}
        className="btn-primary w-full flex items-center justify-center gap-2 mb-4 disabled:opacity-60"
      >
        {loading ? (
          <><div className="w-3.5 h-3.5 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" />
          Running SimPy…</>
        ) : '▶ Run Supply Simulation'}
      </button>

      {error && (
        <div className="text-xs text-amber-400 bg-amber-500/10 border border-amber-500/30 rounded-lg p-2 mb-3">
          {error}
        </div>
      )}

      {simData && (
        <div className="flex-1 overflow-y-auto space-y-4 animate-fade-in-up">
          {/* Bar chart */}
          <div className="h-40">
            <Bar data={chartData} options={chartOptions} />
          </div>

          {/* Post list */}
          <div className="space-y-2">
            {posts.map((post) => {
              const isCrit    = post.status === 'CRITICAL';
              const isWarn    = post.status === 'WARNING';
              const airliftSt = airlifts[post.post_id];

              return (
                <div
                  key={post.post_id}
                  className={`rounded-lg border p-3 ${
                    isCrit ? 'border-red-500/40 bg-red-500/10' :
                    isWarn ? 'border-amber-500/40 bg-amber-500/10' :
                    'border-navy-600 bg-navy-700/50'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-slate-500">#{post.priority_rank}</span>
                      <span className="text-sm font-semibold text-slate-200">{post.name}</span>
                    </div>
                    <span className={`text-xs font-semibold uppercase ${
                      isCrit ? 'text-red-400' : isWarn ? 'text-amber-400' : 'text-green-400'
                    }`}>{post.status}</span>
                  </div>
                  <div className="flex gap-4 text-xs text-slate-400 mb-2">
                    <span>FOL: <span className={`font-mono font-bold ${isCrit ? 'text-red-400' : 'text-slate-300'}`}>
                      day {post.fol_critical_day}</span></span>
                    <span>Rations: <span className={`font-mono font-bold ${isCrit ? 'text-red-400' : 'text-slate-300'}`}>
                      day {post.rations_critical_day}</span></span>
                  </div>
                  {(isCrit || isWarn) && db && (
                    <button
                      id={`airlift-${post.post_id}`}
                      onClick={() => requestAirlift(post)}
                      disabled={!!airliftSt}
                      className="text-xs btn-danger py-1 px-3 w-full disabled:opacity-60"
                    >
                      {airliftSt === 'loading' ? 'Requesting…' :
                       airliftSt === 'done'    ? '✓ Airlift Requested' :
                       airliftSt === 'error'   ? '✕ Failed' :
                       '🚁 Request Airlift'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {!simData && !loading && (
        <div className="flex flex-col items-center justify-center py-8 text-center flex-1">
          <div className="text-4xl mb-3 opacity-30">📊</div>
          <p className="text-sm text-slate-500">
            Run the SimPy simulation to see 30-day supply forecasts for all forward posts.
          </p>
          <p className="text-xs text-slate-600 mt-2">Requires FastAPI server on port 8000</p>
        </div>
      )}
    </div>
  );
}

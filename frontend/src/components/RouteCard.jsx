import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS, CategoryScale, LinearScale,
  PointElement, LineElement, Tooltip,
} from 'chart.js';
import { getRiskColors } from '../utils/helpers';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip);

const IMPORTANCE_COLOR = {
  CRITICAL: 'text-red-400',
  HIGH: 'text-amber-400',
};

function ProbabilitySparkline({ history, color }) {
  if (!history || history.length < 2) return null;
  const labels = history.map((_, i) => `${i}h`);
  return (
    <div className="h-10 mt-2">
      <Line
        data={{
          labels,
          datasets: [{
            data: history,
            borderColor: color,
            borderWidth: 1.5,
            pointRadius: 0,
            tension: 0.4,
            fill: true,
            backgroundColor: color + '22',
          }],
        }}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false }, tooltip: { enabled: false } },
          scales: {
            x: { display: false },
            y: { display: false, min: 0, max: 1 },
          },
        }}
      />
    </div>
  );
}

export default function RouteCard({ corridor, status, selected, onClick }) {
  const level    = status?.risk_label || status?.level || 'LOW';
  const prob     = status?.probability ?? null;
  const lower    = status?.uncertainty_lower ?? null;
  const upper    = status?.uncertainty_upper ?? null;
  const colors   = getRiskColors(level);
  const isHigh   = level === 'HIGH';
  const probPct  = prob != null ? Math.round(prob * 100) : null;
  const uncPct   = (upper != null && prob != null)
    ? Math.round((upper - prob) * 100) : null;

  // Sparkline: last 8 probability readings (from history if available, else random demo)
  const history = status?.probabilityHistory
    || (prob != null ? Array.from({ length: 8 }, (_, i) =>
        Math.max(0, Math.min(1, prob + (Math.random() - 0.5) * 0.1))) : null);

  return (
    <button
      onClick={onClick}
      className={`
        w-full text-left rounded-xl border p-4 transition-all duration-200 cursor-pointer
        ${selected
          ? 'border-teal-400/60 bg-navy-700 glow-teal'
          : 'border-navy-600 bg-navy-800 hover:border-navy-500 hover:bg-navy-700'}
        ${isHigh ? 'glow-red' : ''}
      `}
      id={`route-card-${corridor.id}`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 mb-1">
        <div className="flex-1 min-w-0">
          <p className="text-xs text-slate-500 font-mono uppercase tracking-wider">{corridor.id}</p>
          <p className="text-sm font-semibold text-slate-100 leading-tight truncate">{corridor.name}</p>
        </div>
        {/* Risk badge */}
        <span className={
          level === 'HIGH' ? 'badge-high' :
          level === 'MEDIUM' ? 'badge-medium' : 'badge-low'
        }>{level}</span>
      </div>

      {/* Region */}
      <p className="text-xs text-slate-500 mb-2">{corridor.region}
        {corridor.strategicImportance && (
          <span className={`ml-2 font-medium ${IMPORTANCE_COLOR[corridor.strategicImportance] || 'text-slate-400'}`}>
            · {corridor.strategicImportance}
          </span>
        )}
      </p>

      {/* Probability display */}
      {probPct != null ? (
        <div className="mb-2">
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono" style={{ color: colors.hex }}>
              {probPct}%
            </span>
            <span className="text-xs text-slate-400">disruption risk</span>
            {uncPct != null && (
              <span className="text-xs text-slate-500 ml-auto">±{uncPct}%</span>
            )}
          </div>
          {/* Probability bar */}
          <div className="w-full bg-navy-700 rounded-full h-1.5 mt-1">
            <div className="h-1.5 rounded-full transition-all duration-700"
              style={{ width: `${probPct}%`, backgroundColor: colors.hex }} />
          </div>
          {/* Sparkline */}
          <ProbabilitySparkline history={history} color={colors.hex} />
        </div>
      ) : status?.score != null ? (
        <div className="mb-2">
          <div className="flex justify-between text-xs text-slate-500 mb-1">
            <span>Risk Score</span>
            <span className="font-mono" style={{ color: colors.hex }}>{status.score}/100</span>
          </div>
          <div className="w-full bg-navy-700 rounded-full h-1.5">
            <div className="h-1.5 rounded-full" style={{ width: `${status.score}%`, backgroundColor: colors.hex }} />
          </div>
        </div>
      ) : null}

      {/* Weather quick-stats */}
      {status?.weather && (
        <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 mb-2 text-xs">
          {[
            ['Snow', `${status.weather.snowfall_mm ?? 0}mm`],
            ['Wind', `${status.weather.wind_kmh ?? 0}km/h`],
            ['Vis',  `${status.weather.visibility_m ?? '-'}m`],
            ['Temp', `${status.weather.temp_celsius ?? '-'}°C`],
          ].map(([label, val]) => (
            <div key={label}>
              <span className="text-slate-500">{label} </span>
              <span className="font-mono font-semibold" style={{ color: colors.hex }}>{val}</span>
            </div>
          ))}
        </div>
      )}

      {/* Forward posts */}
      <div className="flex flex-wrap gap-1 mt-1">
        {corridor.forwardPosts?.slice(0, 3).map((p) => (
          <span key={p} className="text-xs bg-navy-700 border border-navy-600 text-slate-400 px-1.5 py-0.5 rounded">
            {p}
          </span>
        ))}
      </div>
    </button>
  );
}

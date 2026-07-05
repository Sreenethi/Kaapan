import { useState } from 'react';
import { requestSitrep } from '../services/api';

export default function SitrepPanel() {
  const [sitrep,     setSitrep]     = useState('');
  const [loading,    setLoading]    = useState(false);
  const [error,      setError]      = useState('');
  const [generatedAt,setGeneratedAt]= useState('');

  async function handleGenerate() {
    setLoading(true);
    setError('');
    setSitrep('');
    try {
      const res = await requestSitrep();
      setSitrep(res.sitrep);
      setGeneratedAt(new Date(res.generatedAt).toLocaleTimeString('en-IN', { hour12: false }));
    } catch (err) {
      setError(err.message || 'Failed to generate SITREP');
    } finally {
      setLoading(false);
    }
  }

  // Format the sitrep text into styled sections
  function renderSitrep(text) {
    const lines = text.split('\n');
    return lines.map((line, i) => {
      if (line.startsWith('CLASSIFICATION:') || line.startsWith('DTG:') || line.startsWith('FROM:') || line.startsWith('TO:') || line.startsWith('SUBJECT:')) {
        const [key, ...rest] = line.split(':');
        return (
          <div key={i} className="flex gap-2 text-xs mb-0.5">
            <span className="text-slate-500 min-w-[90px] font-mono">{key}:</span>
            <span className="text-slate-300">{rest.join(':').trim()}</span>
          </div>
        );
      }
      if (/^\d\.\s/.test(line)) {
        return <p key={i} className="text-sm font-semibold text-teal mt-3 mb-1">{line}</p>;
      }
      if (line.startsWith('---')) {
        return <hr key={i} className="border-navy-600 my-2" />;
      }
      if (line.trim() === '') return <div key={i} className="h-1" />;
      return <p key={i} className="text-xs text-slate-300 leading-relaxed">{line}</p>;
    });
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="panel-header">
        <div className="flex items-center gap-2">
          <span className="text-base">📋</span>
          <h2 className="panel-title">AI SITREP</h2>
        </div>
        {generatedAt && (
          <span className="text-xs text-slate-500 font-mono">{generatedAt}</span>
        )}
      </div>

      {/* Generate button */}
      <button
        id="generate-sitrep-btn"
        onClick={handleGenerate}
        disabled={loading}
        className="btn-primary w-full flex items-center justify-center gap-2 mb-4 disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {loading ? (
          <>
            <div className="w-3.5 h-3.5 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" />
            Generating SITREP…
          </>
        ) : (
          <><span>⚡</span> Generate SITREP</>
        )}
      </button>

      {/* Content area */}
      <div className="flex-1 overflow-y-auto">
        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-400">
            ⚠ {error}
          </div>
        )}

        {!sitrep && !loading && !error && (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <div className="text-4xl mb-3 opacity-30">📄</div>
            <p className="text-sm text-slate-500">Click Generate to produce an AI-written military situation report based on current corridor data.</p>
          </div>
        )}

        {sitrep && (
          <div className="animate-fade-in-up bg-navy-900/50 border border-navy-600 rounded-lg p-4 font-mono text-xs leading-relaxed">
            {renderSitrep(sitrep)}
          </div>
        )}
      </div>
    </div>
  );
}

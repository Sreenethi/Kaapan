import { useState } from 'react';
import { signInWithPopup, GoogleAuthProvider } from 'firebase/auth';
import { auth } from '../services/firebase';

export default function Login() {
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState('');

  async function handleGoogleLogin() {
    setLoading(true);
    setError('');
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (err) {
      setError(err.message || 'Authentication failed');
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-navy-900 flex items-center justify-center relative overflow-hidden">

      {/* Background grid lines */}
      <div className="absolute inset-0 opacity-5"
        style={{
          backgroundImage: 'linear-gradient(#00d4aa 1px, transparent 1px), linear-gradient(90deg, #00d4aa 1px, transparent 1px)',
          backgroundSize: '40px 40px'
        }}
      />

      {/* Animated corner brackets */}
      {['top-6 left-6', 'top-6 right-6', 'bottom-6 left-6', 'bottom-6 right-6'].map((pos, i) => (
        <div key={i} className={`absolute ${pos} w-8 h-8 border-2 border-teal-400/30`}
          style={{
            borderRight: i % 2 === 0 ? 'none' : undefined,
            borderLeft:  i % 2 !== 0 ? 'none' : undefined,
            borderBottom:i < 2 ? 'none' : undefined,
            borderTop:   i >= 2 ? 'none' : undefined,
          }}
        />
      ))}

      {/* Login card */}
      <div className="relative z-10 w-full max-w-sm mx-4">
        <div className="card border-navy-600 text-center animate-fade-in-up">

          {/* Shield icon */}
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl flex items-center justify-center text-3xl"
            style={{ background: 'linear-gradient(135deg, #00d4aa22, #00d4aa44)', border: '1px solid #00d4aa44' }}>
            🛡️
          </div>

          {/* Title */}
          <h1 className="text-2xl font-bold text-slate-100 tracking-tight mb-1">
            KAAPPAAN
          </h1>
          <p className="text-xs text-teal font-mono tracking-widest mb-1">காப்பான்</p>
          <p className="text-xs text-slate-500 mb-1">AI Military Logistics Intelligence</p>

          {/* Classification banner */}
          <div className="mt-4 mb-6 py-1.5 px-3 rounded border border-amber-500/30 bg-amber-500/10">
            <p className="text-xs text-amber-400 font-semibold tracking-widest uppercase">
              ⚠ RESTRICTED SYSTEM — AUTHORISED ACCESS ONLY
            </p>
          </div>

          {/* Sign in button */}
          <button
            id="google-signin-btn"
            onClick={handleGoogleLogin}
            disabled={loading}
            className="w-full flex items-center justify-center gap-3 bg-white hover:bg-slate-100 text-slate-800 font-semibold py-3 px-4 rounded-xl transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-slate-400 border-t-transparent rounded-full animate-spin" />
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
            )}
            {loading ? 'Authenticating...' : 'Sign in with Google'}
          </button>

          {error && (
            <p className="mt-3 text-xs text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg p-2">
              {error}
            </p>
          )}

          {/* Footer */}
          <p className="mt-6 text-xs text-slate-600">
            Indian Army Supply Chain Command · KAAPPAAN v1.0
          </p>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { onAuthStateChanged }  from 'firebase/auth';
import { auth, isFirebaseConfigured } from './services/firebase';
import Login     from './pages/Login';
import Dashboard from './pages/Dashboard';

// ── Setup screen shown when .env is not filled in ──────────────────────────
function SetupScreen() {
  return (
    <div className="min-h-screen bg-navy-900 flex items-center justify-center p-6">
      <div className="max-w-lg w-full">
        <div className="card border-amber-500/30 bg-amber-500/5 animate-fade-in-up">
          <div className="flex items-center gap-3 mb-4">
            <span className="text-2xl">⚙️</span>
            <div>
              <h1 className="text-lg font-bold text-slate-100">KAAPPAAN — Setup Required</h1>
              <p className="text-xs text-amber-400">Configuration incomplete</p>
            </div>
          </div>

          <p className="text-sm text-slate-300 mb-5">
            Your <code className="text-teal bg-navy-700 px-1.5 py-0.5 rounded text-xs">frontend/.env</code> file
            is empty. Fill in the following values to launch the dashboard:
          </p>

          <div className="space-y-2 text-xs font-mono bg-navy-900 border border-navy-600 rounded-lg p-4">
            {[
              ['VITE_FIREBASE_API_KEY',            'Firebase Console → Project Settings → Web App'],
              ['VITE_FIREBASE_AUTH_DOMAIN',         'e.g. your-project.firebaseapp.com'],
              ['VITE_FIREBASE_PROJECT_ID',          'e.g. kaapan-abc12'],
              ['VITE_FIREBASE_STORAGE_BUCKET',      'e.g. your-project.appspot.com'],
              ['VITE_FIREBASE_MESSAGING_SENDER_ID', 'Firebase Console → Project Settings'],
              ['VITE_FIREBASE_APP_ID',              'Firebase Console → Project Settings'],
              ['VITE_MAPS_API_KEY',                 'Google Cloud Console → Credentials'],
              ['VITE_FUNCTIONS_URL',                'http://127.0.0.1:5001/PROJECT_ID/us-central1/api'],
            ].map(([key, hint]) => (
              <div key={key}>
                <span className="text-teal">{key}</span>
                <span className="text-slate-600">=</span>
                <span className="text-slate-500 font-sans text-xs ml-2">← {hint}</span>
              </div>
            ))}
          </div>

          <p className="mt-4 text-xs text-slate-500">
            After filling in the values, <strong className="text-slate-300">restart the dev server</strong> (Ctrl+C → npm run dev).
          </p>
        </div>
      </div>
    </div>
  );
}

// ── Loading screen ──────────────────────────────────────────────────────────
function LoadingScreen() {
  return (
    <div className="min-h-screen bg-navy-900 flex items-center justify-center">
      <div className="text-center">
        <div className="w-10 h-10 border-2 border-teal-400 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-sm text-slate-400">Initialising KAAPPAAN…</p>
      </div>
    </div>
  );
}

// ── App root ────────────────────────────────────────────────────────────────
export default function App() {
  const [user,    setUser]    = useState(undefined);
  const [loading, setLoading] = useState(true);

  // Show setup screen immediately if Firebase isn't configured
  if (!isFirebaseConfigured) {
    return <SetupScreen />;
  }

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
    return unsub;
  }, []);

  if (loading) return <LoadingScreen />;

  return user ? <Dashboard user={user} /> : <Login />;
}

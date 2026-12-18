import { useCallback, useEffect, useState } from 'react';
import { fetchCurrentUser } from './api/client';
import { DashboardPage } from './components/DashboardPage';
import { LoginScreen } from './components/LoginScreen';
import type { AuthUser } from './types/kudos';

export function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);

  const loadSession = useCallback(async () => {
    setCheckingSession(true);
    setSessionError(null);
    try {
      const currentUser = await fetchCurrentUser();
      setUser(currentUser);
    } catch (err) {
      setSessionError(
        err instanceof Error ? err.message : 'Unable to connect to the Kudos server.'
      );
    } finally {
      setCheckingSession(false);
    }
  }, []);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  if (checkingSession) {
    return (
      <div
        className="flex min-h-screen items-center justify-center bg-slate-50 px-4"
        aria-label="Checking session"
      >
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5 shadow-xs">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
          <span className="text-sm font-medium text-slate-700">Loading workspace...</span>
        </div>
      </div>
    );
  }

  if (sessionError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div
          role="alert"
          className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-xs"
        >
          <h1 className="text-base font-semibold text-slate-900">Connection Error</h1>
          <p className="mt-1.5 text-sm text-rose-700">{sessionError}</p>
          <button
            type="button"
            onClick={() => void loadSession()}
            className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginScreen onLoginSuccess={setUser} />;
  }

  return <DashboardPage user={user} onLoggedOut={() => setUser(null)} />;
}

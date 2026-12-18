import { useEffect, useState } from 'react';
import { ApiClientError, fetchDevUsers, loginDevUser } from '../api/client';
import type { AuthUser } from '../types/kudos';
import { getInitials } from '../utils/format';

interface LoginScreenProps {
  onLoginSuccess: (user: AuthUser) => void;
  /** Strictly defaults to non-production builds; never enabled in production bundles. */
  allowDevAuth?: boolean;
}

export function LoginScreen({
  onLoginSuccess,
  allowDevAuth = true,
}: LoginScreenProps) {
  const isDevAuthActive = import.meta.env.DEV && !import.meta.env.PROD && allowDevAuth;
  const [devUsers, setDevUsers] = useState<AuthUser[]>([]);
  const [devEndpointAvailable, setDevEndpointAvailable] = useState<boolean>(isDevAuthActive);
  const [loadingUsers, setLoadingUsers] = useState<boolean>(isDevAuthActive);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isDevAuthActive) {
      setDevEndpointAvailable(false);
      setLoadingUsers(false);
      return;
    }

    let cancelled = false;
    setLoadingUsers(true);
    setError(null);

    fetchDevUsers()
      .then((users) => {
        if (!cancelled) {
          setDevUsers(users);
          setDevEndpointAvailable(true);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiClientError && (err.status === 404 || err.status === 403)) {
          setDevEndpointAvailable(false);
        } else {
          setError(err instanceof Error ? err.message : 'Unable to load available accounts.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingUsers(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isDevAuthActive]);

  const handleDevLogin = async (userId: string) => {
    setSubmittingId(userId);
    setError(null);
    try {
      const user = await loginDevUser(userId);
      onLoginSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed. Please try again.');
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-50 via-indigo-50/40 to-slate-100 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-600 text-lg font-bold text-white shadow-sm">
            K
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Kudos</h1>
          <p className="mt-1 text-sm text-slate-600">
            Celebrate colleagues and share team appreciation
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
          >
            {error}
          </div>
        )}

        {!(import.meta.env.DEV && !import.meta.env.PROD && devEndpointAvailable) ? (
          <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-5 text-center">
            <h2 className="text-sm font-semibold text-slate-900">Organization Sign-In Required</h2>
            <p className="text-sm text-slate-600">
              Please authenticate through your organization&apos;s single sign-on (SSO) portal to
              access the Kudos dashboard.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex w-full items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              Retry Session Check
            </button>
          </div>
        ) : loadingUsers ? (
          <div className="space-y-2.5" aria-label="Loading local accounts">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-14 animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                Local Development Sign-In
              </h2>
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                Dev Only
              </span>
            </div>

            <div className="space-y-2">
              {devUsers.map((account) => {
                const isSigningIn = submittingId === account.id;
                return (
                  <button
                    key={account.id}
                    type="button"
                    disabled={submittingId !== null}
                    onClick={() => handleDevLogin(account.id)}
                    className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left transition hover:border-indigo-300 hover:bg-indigo-50/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">
                        {getInitials(account.name)}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium text-slate-900">
                            {account.name}
                          </span>
                          {account.role === 'ADMIN' && (
                            <span className="rounded-full bg-purple-100 px-2 py-0.5 text-[11px] font-semibold text-purple-800">
                              ADMIN
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs text-slate-500">
                          {account.department ?? account.email}
                        </p>
                      </div>
                    </div>
                    <span className="ml-3 shrink-0 text-xs font-semibold text-indigo-600">
                      {isSigningIn ? 'Signing in...' : 'Sign in'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import {
  deleteKudos,
  fetchKudosFeed,
  hideKudos,
  logoutUser,
  unhideKudos,
} from '../api/client';
import type { AuthUser, KudosItem } from '../types/kudos';
import { getInitials } from '../utils/format';
import { AdminModerationView } from './AdminModerationView';
import { GiveKudosForm } from './GiveKudosForm';
import { KudosFeed } from './KudosFeed';
import { ModerationModal, type ModerationModalMode } from './ModerationModal';

interface DashboardPageProps {
  user: AuthUser;
  onLoggedOut: () => void;
}

type ActiveTab = 'feed' | 'moderation';

export function DashboardPage({ user, onLoggedOut }: DashboardPageProps) {
  const isAdmin = user.role === 'ADMIN';
  const [activeTab, setActiveTab] = useState<ActiveTab>('feed');

  const [feedItems, setFeedItems] = useState<KudosItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [feedLoading, setFeedLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const [moderationRefreshToken, setModerationRefreshToken] = useState(0);
  const [modalTarget, setModalTarget] = useState<{
    mode: ModerationModalMode;
    kudos: KudosItem;
  } | null>(null);

  const loadFeed = useCallback(async () => {
    setFeedLoading(true);
    setFeedError(null);
    try {
      const data = await fetchKudosFeed(null, 20);
      setFeedItems(data.items);
      setNextCursor(data.nextCursor);
    } catch (err) {
      setFeedError(err instanceof Error ? err.message : 'Unable to load kudos feed.');
    } finally {
      setFeedLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFeed();
  }, [loadFeed]);

  const handleLoadMore = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    setFeedError(null);
    try {
      const data = await fetchKudosFeed(nextCursor, 20);
      setFeedItems((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        return [...prev, ...data.items.filter((item) => !seen.has(item.id))];
      });
      setNextCursor(data.nextCursor);
    } catch (err) {
      setFeedError(err instanceof Error ? err.message : 'Unable to load older kudos.');
    } finally {
      setLoadingMore(false);
    }
  };

  const handleKudosCreated = (created: KudosItem) => {
    setFeedItems((prev) => [created, ...prev.filter((item) => item.id !== created.id)]);
    if (isAdmin) {
      setModerationRefreshToken((n) => n + 1);
    }
  };

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await logoutUser();
    } finally {
      setSigningOut(false);
      onLoggedOut();
    }
  };

  const handleConfirmModeration = async (reason?: string) => {
    if (!modalTarget || !isAdmin) return;
    const { mode, kudos } = modalTarget;

    if (mode === 'hide') {
      await hideKudos(kudos.id, reason ?? '');
      setFeedItems((prev) => prev.filter((item) => item.id !== kudos.id));
      setModerationRefreshToken((n) => n + 1);
    } else if (mode === 'unhide') {
      await unhideKudos(kudos.id, reason);
      setModerationRefreshToken((n) => n + 1);
      await loadFeed();
    } else {
      await deleteKudos(kudos.id, reason);
      setFeedItems((prev) => prev.filter((item) => item.id !== kudos.id));
      setModerationRefreshToken((n) => n + 1);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white">
                K
              </span>
              <span className="text-lg font-bold tracking-tight text-slate-900">Kudos</span>
            </div>

            {isAdmin && (
              <nav aria-label="Dashboard sections" className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('feed')}
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    activeTab === 'feed'
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  Public Feed
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('moderation')}
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    activeTab === 'moderation'
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  Moderation
                </button>
              </nav>
            )}
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700"
              >
                {getInitials(user.name)}
              </span>
              <div className="hidden text-left sm:block">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-medium text-slate-900">{user.name}</span>
                  {isAdmin && (
                    <span className="rounded-full bg-purple-100 px-2 py-0.5 text-[10px] font-semibold text-purple-800">
                      ADMIN
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500">{user.department ?? user.email}</p>
              </div>
            </div>

            <button
              type="button"
              disabled={signingOut}
              onClick={handleLogout}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              {signingOut ? 'Signing out...' : 'Sign out'}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {isAdmin && activeTab === 'moderation' ? (
          <AdminModerationView
            refreshToken={moderationRefreshToken}
            onRequestAction={(mode, kudos) => setModalTarget({ mode, kudos })}
          />
        ) : (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
            <div className="lg:sticky lg:top-24 lg:col-span-5">
              <GiveKudosForm onKudosCreated={handleKudosCreated} />
            </div>

            <div className="lg:col-span-7">
              <KudosFeed
                items={feedItems}
                loading={feedLoading}
                loadingMore={loadingMore}
                error={feedError}
                hasMore={nextCursor !== null}
                isAdmin={isAdmin}
                onRetry={() => void loadFeed()}
                onLoadMore={() => void handleLoadMore()}
                onHideClick={(kudos) => setModalTarget({ mode: 'hide', kudos })}
                onDeleteClick={(kudos) => setModalTarget({ mode: 'delete', kudos })}
              />
            </div>
          </div>
        )}
      </main>

      {modalTarget && isAdmin && (
        <ModerationModal
          mode={modalTarget.mode}
          kudos={modalTarget.kudos}
          onClose={() => setModalTarget(null)}
          onConfirm={handleConfirmModeration}
        />
      )}
    </div>
  );
}

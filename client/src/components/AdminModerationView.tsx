import { useCallback, useEffect, useState } from 'react';
import { fetchModerationKudos } from '../api/client';
import type { KudosItem, ModeratedKudosItem } from '../types/kudos';
import { formatFullTimestamp, formatRelativeTime, getInitials } from '../utils/format';
import type { ModerationModalMode } from './ModerationModal';

interface AdminModerationViewProps {
  refreshToken: number;
  onRequestAction: (mode: ModerationModalMode, kudos: KudosItem) => void;
}

export function AdminModerationView({ refreshToken, onRequestAction }: AdminModerationViewProps) {
  const [statusFilter, setStatusFilter] = useState<'hidden' | 'all'>('hidden');
  const [items, setItems] = useState<ModeratedKudosItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchModerationKudos(statusFilter, null, 20);
      setItems(data.items);
      setNextCursor(data.nextCursor);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load moderation queue.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial, refreshToken]);

  const handleLoadMore = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    setError(null);
    try {
      const data = await fetchModerationKudos(statusFilter, nextCursor, 20);
      setItems((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        return [...prev, ...data.items.filter((item) => !seen.has(item.id))];
      });
      setNextCursor(data.nextCursor);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load more items.');
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <section aria-labelledby="moderation-heading" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="moderation-heading" className="text-lg font-semibold text-slate-900">
            Content Moderation
          </h2>
          <p className="text-sm text-slate-600">
            Review hidden kudos, restore cleared messages, or permanently delete violations.
          </p>
        </div>

        <div
          role="group"
          aria-label="Moderation status filter"
          className="inline-flex rounded-xl border border-slate-200 bg-white p-1"
        >
          <button
            type="button"
            onClick={() => setStatusFilter('hidden')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              statusFilter === 'hidden'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Hidden only
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              statusFilter === 'all'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All kudos
          </button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3" aria-label="Loading moderation items">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
            />
          ))}
        </div>
      ) : error && items.length === 0 ? (
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center">
          <p className="text-sm font-medium text-rose-800">{error}</p>
          <button
            type="button"
            onClick={() => void loadInitial()}
            className="mt-3 rounded-lg bg-rose-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-800"
          >
            Retry
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-sm font-medium text-slate-800">
            {statusFilter === 'hidden'
              ? 'No hidden kudos messages'
              : 'No kudos messages found'}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Moderated items will appear here with full audit details.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <article
              key={item.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700"
                  >
                    {getInitials(item.sender.name)}
                  </span>
                  <div>
                    <p className="text-sm text-slate-900">
                      <span className="font-semibold">{item.sender.name}</span>
                      <span className="mx-1.5 text-slate-400">→</span>
                      <span className="font-semibold text-indigo-700">{item.recipient.name}</span>
                    </p>
                    <time
                      dateTime={item.createdAt}
                      title={formatFullTimestamp(item.createdAt)}
                      className="text-xs text-slate-500"
                    >
                      Submitted {formatRelativeTime(item.createdAt)}
                    </time>
                  </div>
                </div>

                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    item.isVisible
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {item.isVisible ? 'Visible' : 'Hidden'}
                </span>
              </div>

              <p className="mt-3 text-sm whitespace-pre-wrap break-words text-slate-800">
                {item.message}
              </p>

              {(item.reasonForModeration || item.moderatedAt) && (
                <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                  <p>
                    <span className="font-semibold text-slate-800">Audit:</span>{' '}
                    {item.moderator ? `Moderated by ${item.moderator.name}` : 'Moderated'}
                    {item.moderatedAt ? ` · ${formatFullTimestamp(item.moderatedAt)}` : ''}
                  </p>
                  {item.reasonForModeration && (
                    <p className="mt-0.5">
                      <span className="font-semibold text-slate-800">Reason:</span>{' '}
                      {item.reasonForModeration}
                    </p>
                  )}
                </div>
              )}

              <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                {item.isVisible ? (
                  <button
                    type="button"
                    onClick={() => onRequestAction('hide', item)}
                    className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100"
                  >
                    Hide
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onRequestAction('unhide', item)}
                    className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
                  >
                    Unhide
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onRequestAction('delete', item)}
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                >
                  Delete
                </button>
              </div>
            </article>
          ))}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
            >
              {error}
            </div>
          )}

          {nextCursor && (
            <div className="pt-2 text-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={handleLoadMore}
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
              >
                {loadingMore ? 'Loading more...' : 'Load more'}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

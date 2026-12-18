import type { KudosItem } from '../types/kudos';
import { KudosCard } from './KudosCard';

interface KudosFeedProps {
  items: KudosItem[];
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  hasMore: boolean;
  isAdmin: boolean;
  onRetry: () => void;
  onLoadMore: () => void;
  onHideClick: (kudos: KudosItem) => void;
  onDeleteClick: (kudos: KudosItem) => void;
}

export function KudosFeed({
  items,
  loading,
  loadingMore,
  error,
  hasMore,
  isAdmin,
  onRetry,
  onLoadMore,
  onHideClick,
  onDeleteClick,
}: KudosFeedProps) {
  return (
    <section aria-labelledby="public-feed-heading" className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 id="public-feed-heading" className="text-lg font-semibold text-slate-900">
            Recent Kudos
          </h2>
          <p className="text-sm text-slate-600">Public feed of team appreciation</p>
        </div>
        {!loading && items.length > 0 && (
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
            Showing {items.length}
          </span>
        )}
      </div>

      {loading ? (
        <div className="space-y-3" aria-label="Loading kudos feed">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
            >
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-slate-200" />
                <div className="space-y-2">
                  <div className="h-3.5 w-48 rounded bg-slate-200" />
                  <div className="h-3 w-28 rounded bg-slate-100" />
                </div>
              </div>
              <div className="mt-4 h-3.5 w-full rounded bg-slate-100" />
            </div>
          ))}
        </div>
      ) : error && items.length === 0 ? (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center"
        >
          <p className="text-sm font-medium text-rose-800">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 rounded-lg bg-rose-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-rose-800"
          >
            Try Again
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-sm font-medium text-slate-800">No kudos yet</p>
          <p className="mt-1 text-sm text-slate-500">
            Be the first to recognize a colleague using the Give Kudos form.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <KudosCard
              key={item.id}
              kudos={item}
              isAdmin={isAdmin}
              onHideClick={onHideClick}
              onDeleteClick={onDeleteClick}
            />
          ))}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
            >
              {error}
            </div>
          )}

          {hasMore && (
            <div className="pt-2 text-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={onLoadMore}
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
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

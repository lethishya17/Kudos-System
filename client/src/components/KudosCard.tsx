import type { KudosItem } from '../types/kudos';
import { formatFullTimestamp, formatRelativeTime, getInitials } from '../utils/format';

interface KudosCardProps {
  kudos: KudosItem;
  isAdmin?: boolean;
  onHideClick?: (kudos: KudosItem) => void;
  onDeleteClick?: (kudos: KudosItem) => void;
}

export function KudosCard({
  kudos,
  isAdmin = false,
  onHideClick,
  onDeleteClick,
}: KudosCardProps) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700"
          >
            {getInitials(kudos.sender.name)}
          </span>
          <div className="min-w-0">
            <p className="text-sm text-slate-900">
              <span className="font-semibold">{kudos.sender.name}</span>
              <span className="mx-1.5 text-slate-400" aria-hidden="true">
                →
              </span>
              <span className="sr-only"> gave kudos to </span>
              <span className="font-semibold text-indigo-700">{kudos.recipient.name}</span>
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {[kudos.sender.department, kudos.recipient.department].filter(Boolean).join(' · ') ||
                'Team Appreciation'}
            </p>
          </div>
        </div>

        <time
          dateTime={kudos.createdAt}
          title={formatFullTimestamp(kudos.createdAt)}
          className="shrink-0 text-xs font-medium text-slate-500"
        >
          {formatRelativeTime(kudos.createdAt)}
        </time>
      </div>

      <p className="mt-3.5 text-sm leading-relaxed whitespace-pre-wrap break-words text-slate-800">
        {kudos.message}
      </p>

      {isAdmin && (onHideClick || onDeleteClick) && (
        <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
          {onHideClick && (
            <button
              type="button"
              onClick={() => onHideClick(kudos)}
              className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 transition hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
            >
              Hide
            </button>
          )}
          {onDeleteClick && (
            <button
              type="button"
              onClick={() => onDeleteClick(kudos)}
              className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 transition hover:bg-rose-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
            >
              Delete
            </button>
          )}
        </div>
      )}
    </article>
  );
}

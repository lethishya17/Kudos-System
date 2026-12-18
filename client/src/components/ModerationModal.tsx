import { useEffect, useId, useState, type FormEvent } from 'react';
import type { KudosItem } from '../types/kudos';

export type ModerationModalMode = 'hide' | 'unhide' | 'delete';

interface ModerationModalProps {
  mode: ModerationModalMode;
  kudos: KudosItem;
  onClose: () => void;
  onConfirm: (reason?: string) => Promise<void>;
}

const MAX_REASON_LENGTH = 500;

export function ModerationModal({ mode, kudos, onClose, onConfirm }: ModerationModalProps) {
  const titleId = useId();
  const reasonId = useId();
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, submitting]);

  const title =
    mode === 'hide'
      ? 'Hide Kudos Message'
      : mode === 'unhide'
        ? 'Restore Kudos Message'
        : 'Delete Kudos Message';

  const confirmLabel =
    mode === 'hide'
      ? submitting
        ? 'Hiding...'
        : 'Confirm Hide'
      : mode === 'unhide'
        ? submitting
          ? 'Restoring...'
          : 'Confirm Unhide'
        : submitting
          ? 'Deleting...'
          : 'Delete Permanently';

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const trimmed = reason.trim();
    if (mode === 'hide' && trimmed.length === 0) {
      setError('Please enter a reason for hiding this kudos message.');
      return;
    }

    if (trimmed.length > MAX_REASON_LENGTH) {
      setError(`Reason cannot exceed ${MAX_REASON_LENGTH} characters.`);
      return;
    }

    setSubmitting(true);
    try {
      await onConfirm(trimmed.length > 0 ? trimmed : undefined);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Moderation action failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
      >
        <h3 id={titleId} className="text-lg font-semibold text-slate-900">
          {title}
        </h3>

        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
          <p className="font-semibold text-slate-900">
            {kudos.sender.name} → {kudos.recipient.name}
          </p>
          <p className="mt-1 line-clamp-3 whitespace-pre-wrap break-words text-slate-600">
            {kudos.message}
          </p>
        </div>

        {mode === 'delete' && (
          <p className="mt-3 text-sm text-rose-700">
            This permanently removes the kudos record from the database and cannot be undone.
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <div className="flex items-center justify-between">
              <label htmlFor={reasonId} className="block text-sm font-medium text-slate-700">
                {mode === 'hide' ? 'Reason for moderation (required)' : 'Audit reason (optional)'}
              </label>
              <span className="text-xs text-slate-500">
                {reason.length} / {MAX_REASON_LENGTH}
              </span>
            </div>
            <textarea
              id={reasonId}
              rows={3}
              maxLength={MAX_REASON_LENGTH}
              disabled={submitting}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (error) setError(null);
              }}
              placeholder={
                mode === 'hide'
                  ? 'e.g., Violates workplace tone guidelines'
                  : 'Optional note for moderation audit log'
              }
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-100"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
            >
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`rounded-xl px-4 py-2 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-60 ${
                mode === 'delete'
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : mode === 'hide'
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-indigo-600 hover:bg-indigo-700'
              }`}
            >
              {confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

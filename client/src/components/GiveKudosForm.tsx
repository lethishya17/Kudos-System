import { useId, useState, type FormEvent } from 'react';
import { createKudos } from '../api/client';
import type { Colleague, KudosItem } from '../types/kudos';
import { RecipientSelect } from './RecipientSelect';

const MAX_MESSAGE_LENGTH = 500;

interface GiveKudosFormProps {
  onKudosCreated: (kudos: KudosItem) => void;
}

export function GiveKudosForm({ onKudosCreated }: GiveKudosFormProps) {
  const textareaId = useId();
  const [selectedRecipient, setSelectedRecipient] = useState<Colleague | null>(null);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const trimmedLength = message.trim().length;
  const remaining = MAX_MESSAGE_LENGTH - message.length;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (!selectedRecipient) {
      setError('Please select a colleague to recognize.');
      return;
    }

    const trimmed = message.trim();
    if (trimmed.length === 0) {
      setError('Please write a short appreciation message.');
      return;
    }

    if (trimmed.length > MAX_MESSAGE_LENGTH) {
      setError(`Message cannot exceed ${MAX_MESSAGE_LENGTH} characters.`);
      return;
    }

    setSubmitting(true);
    try {
      const created = await createKudos(selectedRecipient.id, trimmed);
      onKudosCreated(created);
      setSuccessMessage(`Kudos sent to ${selectedRecipient.name}!`);
      setSelectedRecipient(null);
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send kudos. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-labelledby="give-kudos-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="mb-4">
        <h2 id="give-kudos-heading" className="text-lg font-semibold text-slate-900">
          Give Kudos
        </h2>
        <p className="mt-0.5 text-sm text-slate-600">
          Recognize a colleague on the public team dashboard.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <RecipientSelect
          selectedRecipient={selectedRecipient}
          onSelect={(colleague) => {
            setSelectedRecipient(colleague);
            if (error) setError(null);
          }}
          disabled={submitting}
        />

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor={textareaId} className="block text-sm font-medium text-slate-700">
              Appreciation message
            </label>
            <span
              className={`text-xs font-medium ${
                remaining <= 40 ? 'text-amber-700' : 'text-slate-500'
              }`}
            >
              {message.length} / {MAX_MESSAGE_LENGTH}
            </span>
          </div>
          <textarea
            id={textareaId}
            rows={4}
            maxLength={MAX_MESSAGE_LENGTH}
            disabled={submitting}
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              if (error) setError(null);
              if (successMessage) setSuccessMessage(null);
            }}
            placeholder="Share what you appreciated about their help or work..."
            className="mt-1.5 w-full resize-y rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 shadow-xs transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-100"
          />
          {trimmedLength === 0 && message.length > 0 && (
            <p className="mt-1 text-xs text-amber-700">Message cannot be only whitespace.</p>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
          >
            {error}
          </div>
        )}

        {successMessage && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800"
          >
            {successMessage}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? 'Sending Kudos...' : 'Send Kudos'}
        </button>
      </form>
    </section>
  );
}

import { useEffect, useId, useState } from 'react';
import { fetchColleagues } from '../api/client';
import type { Colleague } from '../types/kudos';
import { getInitials } from '../utils/format';

interface RecipientSelectProps {
  selectedRecipient: Colleague | null;
  onSelect: (colleague: Colleague | null) => void;
  disabled?: boolean;
}

export function RecipientSelect({
  selectedRecipient,
  onSelect,
  disabled = false,
}: RecipientSelectProps) {
  const inputId = useId();
  const listboxId = useId();
  const [search, setSearch] = useState('');
  const [colleagues, setColleagues] = useState<Colleague[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      setLoading(true);
      setError(null);
      fetchColleagues(search)
        .then((users) => {
          if (!cancelled) {
            setColleagues(users);
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setError(err instanceof Error ? err.message : 'Failed to load colleagues');
          }
        })
        .finally(() => {
          if (!cancelled) {
            setLoading(false);
          }
        });
    }, 150);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search]);

  if (selectedRecipient) {
    return (
      <div>
        <span className="block text-sm font-medium text-slate-700">Colleague</span>
        <div className="mt-1.5 flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50/60 px-3 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-semibold text-white">
              {getInitials(selectedRecipient.name)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-900">
                {selectedRecipient.name}
              </p>
              <p className="truncate text-xs text-slate-600">
                {selectedRecipient.department ?? selectedRecipient.email}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              onSelect(null);
              setSearch('');
              setIsOpen(true);
            }}
            className="ml-3 shrink-0 rounded-md px-2 py-1 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-50"
          >
            Change
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      <label htmlFor={inputId} className="block text-sm font-medium text-slate-700">
        Select a colleague
      </label>
      <div className="relative mt-1.5">
        <input
          id={inputId}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-autocomplete="list"
          disabled={disabled}
          value={search}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setSearch(e.target.value);
            setIsOpen(true);
          }}
          placeholder="Search by name or email..."
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 shadow-xs transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-100"
        />
      </div>

      {isOpen && (
        <div
          id={listboxId}
          role="listbox"
          aria-label="Colleagues"
          className="mt-1.5 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-md"
        >
          {loading ? (
            <p className="px-3 py-2.5 text-xs text-slate-500">Loading colleagues...</p>
          ) : error ? (
            <p role="alert" className="px-3 py-2.5 text-xs text-rose-600">
              {error}
            </p>
          ) : colleagues.length === 0 ? (
            <p className="px-3 py-2.5 text-xs text-slate-500">No matching colleagues found.</p>
          ) : (
            colleagues.map((colleague) => (
              <button
                key={colleague.id}
                type="button"
                role="option"
                aria-selected={false}
                onClick={() => {
                  onSelect(colleague);
                  setSearch('');
                  setIsOpen(false);
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition hover:bg-indigo-50 focus-visible:bg-indigo-50 focus-visible:outline-none"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
                  {getInitials(colleague.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900">{colleague.name}</p>
                  <p className="truncate text-xs text-slate-500">
                    {colleague.department
                      ? `${colleague.department} · ${colleague.email}`
                      : colleague.email}
                  </p>
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

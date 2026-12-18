import type {
  AuthUser,
  Colleague,
  FeedResponse,
  KudosItem,
  ModerationFeedResponse,
} from '../types/kudos';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.name = 'ApiClientError';
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    credentials: 'include',
    ...init,
    headers: {
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });

  if (response.status === 204) {
    return undefined as T;
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const errPayload = (data as { error?: { code?: string; message?: string } } | null)?.error;
    throw new ApiClientError(
      response.status,
      errPayload?.code ?? 'HTTP_ERROR',
      errPayload?.message ?? `Request failed with status ${response.status}`
    );
  }

  return data as T;
}

export async function fetchCurrentUser(): Promise<AuthUser | null> {
  try {
    const data = await requestJson<{ user: AuthUser }>('/api/me');
    return data.user;
  } catch (err) {
    if (err instanceof ApiClientError && err.status === 401) {
      return null;
    }
    throw err;
  }
}

export async function fetchDevUsers(): Promise<AuthUser[]> {
  const data = await requestJson<{ users: AuthUser[] }>('/api/auth/dev-users');
  return data.users;
}

export async function loginDevUser(userId: string): Promise<AuthUser> {
  const data = await requestJson<{ user: AuthUser }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ userId }),
  });
  return data.user;
}

export async function logoutUser(): Promise<void> {
  await requestJson<void>('/api/auth/logout', { method: 'POST' });
}

export async function fetchColleagues(search?: string): Promise<Colleague[]> {
  const params = new URLSearchParams();
  if (search && search.trim()) {
    params.set('search', search.trim());
  }
  const qs = params.toString();
  const data = await requestJson<{ users: Colleague[] }>(`/api/users${qs ? `?${qs}` : ''}`);
  return data.users;
}

export async function fetchKudosFeed(cursor?: string | null, limit = 20): Promise<FeedResponse> {
  const params = new URLSearchParams({ limit: String(limit) });
  if (cursor) {
    params.set('cursor', cursor);
  }
  return requestJson<FeedResponse>(`/api/kudos?${params.toString()}`);
}

export async function createKudos(recipientId: string, message: string): Promise<KudosItem> {
  const data = await requestJson<{ kudos: KudosItem }>('/api/kudos', {
    method: 'POST',
    body: JSON.stringify({ recipientId, message }),
  });
  return data.kudos;
}

export async function fetchModerationKudos(
  status: 'hidden' | 'all' = 'hidden',
  cursor?: string | null,
  limit = 20
): Promise<ModerationFeedResponse> {
  const params = new URLSearchParams({ status, limit: String(limit) });
  if (cursor) {
    params.set('cursor', cursor);
  }
  return requestJson<ModerationFeedResponse>(`/api/kudos/moderation?${params.toString()}`);
}

export async function hideKudos(id: string, reason: string): Promise<void> {
  await requestJson(`/api/kudos/${encodeURIComponent(id)}/hide`, {
    method: 'PATCH',
    body: JSON.stringify({ reason }),
  });
}

export async function unhideKudos(id: string, reason?: string): Promise<void> {
  await requestJson(`/api/kudos/${encodeURIComponent(id)}/unhide`, {
    method: 'PATCH',
    body: JSON.stringify(reason ? { reason } : {}),
  });
}

export async function deleteKudos(id: string, reason?: string): Promise<void> {
  await requestJson(`/api/kudos/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    body: JSON.stringify(reason ? { reason } : {}),
  });
}

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { LoginScreen } from './components/LoginScreen';
import type { AuthUser, Colleague, KudosItem, ModeratedKudosItem } from './types/kudos';

const MEMBER_USER: AuthUser = {
  id: '11111111-1111-4111-8111-111111111101',
  email: 'jordan.lee@company.internal',
  name: 'Jordan Lee',
  department: 'Engineering',
  role: 'USER',
};

const ADMIN_USER: AuthUser = {
  id: '11111111-1111-4111-8111-111111111105',
  email: 'morgan.patel@company.internal',
  name: 'Morgan Patel',
  department: 'People Ops',
  role: 'ADMIN',
};

const COLLEAGUES: Colleague[] = [
  {
    id: '11111111-1111-4111-8111-111111111102',
    email: 'alex.rivera@company.internal',
    name: 'Alex Rivera',
    department: 'Design',
  },
  {
    id: '11111111-1111-4111-8111-111111111103',
    email: 'samira.khan@company.internal',
    name: 'Samira Khan',
    department: 'Product',
  },
];

const INITIAL_KUDOS: KudosItem[] = [
  {
    id: '22222222-2222-4222-8222-222222222201',
    message: 'Thanks for shipping the release! <script>alert("xss")</script>',
    createdAt: '2026-12-18T11:00:00.000Z',
    sender: { id: MEMBER_USER.id, name: MEMBER_USER.name, department: MEMBER_USER.department },
    recipient: { id: COLLEAGUES[0].id, name: COLLEAGUES[0].name, department: COLLEAGUES[0].department },
  },
];

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Kudos Frontend Application', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('hides dev login completely when allowDevAuth is false (production mode)', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    render(<LoginScreen onLoginSuccess={vi.fn()} allowDevAuth={false} />);

    expect(screen.getByText(/Organization Sign-In Required/i)).toBeInTheDocument();
    expect(screen.queryByText(/Local Development Sign-In/i)).not.toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('allows signing in via dev login and hides admin UI from regular USER', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url === '/api/me') return jsonResponse({ error: { message: 'Auth required' } }, 401);
      if (url === '/api/auth/dev-users') return jsonResponse({ users: [MEMBER_USER, ADMIN_USER] });
      if (url === '/api/auth/login' && method === 'POST') {
        return jsonResponse({ user: MEMBER_USER });
      }
      if (url.startsWith('/api/users')) return jsonResponse({ users: COLLEAGUES });
      if (url.startsWith('/api/kudos?')) {
        return jsonResponse({ items: INITIAL_KUDOS, nextCursor: null });
      }
      return jsonResponse({}, 404);
    });

    render(<App />);

    const jordanButton = await screen.findByRole('button', { name: /Jordan Lee/i });
    fireEvent.click(jordanButton);

    await screen.findByRole('heading', { name: /Give Kudos/i });
    expect(screen.queryByRole('button', { name: /^Moderation$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Hide$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Delete$/i })).not.toBeInTheDocument();

    // Renders literal text safely without executing HTML/script
    expect(
      await screen.findByText('Thanks for shipping the release! <script>alert("xss")</script>')
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalled();
  });

  it('validates form inputs, submits kudos, and paginates the feed via cursor', async () => {
    const secondPageItem: KudosItem = {
      id: '22222222-2222-4222-8222-222222222202',
      message: 'Older page kudos item',
      createdAt: '2026-12-17T10:00:00.000Z',
      sender: { id: COLLEAGUES[1].id, name: COLLEAGUES[1].name, department: COLLEAGUES[1].department },
      recipient: { id: MEMBER_USER.id, name: MEMBER_USER.name, department: MEMBER_USER.department },
    };

    const createdItem: KudosItem = {
      id: '22222222-2222-4222-8222-222222222299',
      message: 'Awesome sprint demo today!',
      createdAt: '2026-12-18T12:00:00.000Z',
      sender: { id: MEMBER_USER.id, name: MEMBER_USER.name, department: MEMBER_USER.department },
      recipient: { id: COLLEAGUES[0].id, name: COLLEAGUES[0].name, department: COLLEAGUES[0].department },
    };

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url === '/api/me') return jsonResponse({ user: MEMBER_USER });
      if (url.startsWith('/api/users')) {
        const search = new URL(url, 'http://localhost').searchParams.get('search')?.toLowerCase();
        const filtered = search
          ? COLLEAGUES.filter((c) => c.name.toLowerCase().includes(search))
          : COLLEAGUES;
        return jsonResponse({ users: filtered });
      }
      if (url === '/api/kudos?limit=20') {
        return jsonResponse({ items: INITIAL_KUDOS, nextCursor: 'cursor-page-2' });
      }
      if (url.includes('cursor=cursor-page-2')) {
        return jsonResponse({ items: [secondPageItem], nextCursor: null });
      }
      if (url === '/api/kudos' && method === 'POST') {
        return jsonResponse({ kudos: createdItem }, 201);
      }
      return jsonResponse({}, 404);
    });

    render(<App />);

    await screen.findByRole('heading', { name: /Give Kudos/i });

    // Validation when submitting without recipient
    fireEvent.click(screen.getByRole('button', { name: /Send Kudos/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Please select a colleague/i);

    // Search and select colleague
    const searchInput = screen.getByRole('combobox', { name: /Select a colleague/i });
    fireEvent.focus(searchInput);
    fireEvent.change(searchInput, { target: { value: 'Alex' } });

    const option = await screen.findByRole('option', { name: /Alex Rivera/i });
    fireEvent.click(option);

    // Validation on empty message
    fireEvent.click(screen.getByRole('button', { name: /Send Kudos/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Please write a short appreciation message/i);

    // Type message and verify character counter
    const textarea = screen.getByLabelText(/Appreciation message/i);
    fireEvent.change(textarea, { target: { value: 'Awesome sprint demo today!' } });
    expect(screen.getByText('26 / 500')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Send Kudos/i }));

    await screen.findByText(/Kudos sent to Alex Rivera!/i);
    expect(screen.getByText('Awesome sprint demo today!')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /Select a colleague/i })).toHaveValue('');

    // Load more cursor pagination
    const loadMoreBtn = screen.getByRole('button', { name: /Load more/i });
    fireEvent.click(loadMoreBtn);
    await screen.findByText('Older page kudos item');
    expect(screen.queryByRole('button', { name: /Load more/i })).not.toBeInTheDocument();
  });

  it('supports admin hide from public feed, unhide, and delete in Moderation dashboard', async () => {
    let publicFeed: KudosItem[] = [...INITIAL_KUDOS];
    let hiddenItems: ModeratedKudosItem[] = [];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url === '/api/me') return jsonResponse({ user: ADMIN_USER });
      if (url.startsWith('/api/users')) return jsonResponse({ users: COLLEAGUES });
      if (url.startsWith('/api/kudos?')) {
        return jsonResponse({ items: publicFeed, nextCursor: null });
      }
      if (url.startsWith('/api/kudos/moderation')) {
        return jsonResponse({ items: hiddenItems, nextCursor: null });
      }
      if (url.endsWith('/hide') && method === 'PATCH') {
        const target = publicFeed[0];
        publicFeed = [];
        hiddenItems = [
          {
            ...target,
            isVisible: false,
            moderatedBy: ADMIN_USER.id,
            moderatedAt: '2026-12-18T12:15:00.000Z',
            reasonForModeration: 'Inappropriate tone',
            moderator: { id: ADMIN_USER.id, name: ADMIN_USER.name },
          },
        ];
        return jsonResponse({ kudos: { id: target.id, isVisible: false } });
      }
      if (url.endsWith('/unhide') && method === 'PATCH') {
        const target = hiddenItems[0];
        hiddenItems = [];
        publicFeed = [
          {
            id: target.id,
            message: target.message,
            createdAt: target.createdAt,
            sender: target.sender,
            recipient: target.recipient,
          },
        ];
        return jsonResponse({ kudos: { id: target.id, isVisible: true } });
      }
      if (url.startsWith('/api/kudos/') && method === 'DELETE') {
        publicFeed = [];
        hiddenItems = [];
        return jsonResponse({ deleted: true, id: INITIAL_KUDOS[0].id });
      }
      return jsonResponse({}, 404);
    });

    render(<App />);

    // Admin sees Hide & Delete buttons on public feed
    await screen.findByRole('button', { name: /^Hide$/i });
    fireEvent.click(screen.getByRole('button', { name: /^Hide$/i }));

    const dialog = await screen.findByRole('dialog');
    // Confirm without reason shows validation
    fireEvent.click(within(dialog).getByRole('button', { name: /Confirm Hide/i }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/Please enter a reason/i);

    fireEvent.change(within(dialog).getByLabelText(/Reason for moderation/i), {
      target: { value: 'Inappropriate tone' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /Confirm Hide/i }));

    // Item disappears from public feed
    await waitFor(() => {
      expect(screen.getByText(/No kudos yet/i)).toBeInTheDocument();
    });

    // Switch to Moderation tab and verify hidden item + audit reason + Unhide
    fireEvent.click(screen.getByRole('button', { name: /^Moderation$/i }));
    await screen.findByText(/Inappropriate tone/i);
    fireEvent.click(screen.getByRole('button', { name: /^Unhide$/i }));

    const unhideDialog = await screen.findByRole('dialog');
    fireEvent.click(within(unhideDialog).getByRole('button', { name: /Confirm Unhide/i }));

    await screen.findByText(/No hidden kudos messages/i);

    // Switch back to Public Feed -> restored item is visible and can be deleted
    fireEvent.click(screen.getByRole('button', { name: /^Public Feed$/i }));
    await screen.findByRole('button', { name: /^Delete$/i });
    fireEvent.click(screen.getByRole('button', { name: /^Delete$/i }));

    const deleteDialog = await screen.findByRole('dialog');
    fireEvent.click(within(deleteDialog).getByRole('button', { name: /Delete Permanently/i }));

    await waitFor(() => {
      expect(screen.getByText(/No kudos yet/i)).toBeInTheDocument();
    });
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import type { AdminUser } from '@/types/api';

const { loginMock, setupMock } = vi.hoisted(() => ({ loginMock: vi.fn(), setupMock: vi.fn() }));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ status: 'guest', login: loginMock, setup: setupMock }),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import { AdminLoginPage, AdminSetupPage } from './AuthPages';

const ADMIN: AdminUser = {
  id: 'admin-1',
  email: 'owner@example.com',
  name: 'Owner Admin',
  role: 'SUPER_ADMIN',
  avatarUrl: null,
  isActive: true,
  lastLoginAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
};

function renderAt(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin/setup" element={<AdminSetupPage />} />
          <Route path="/admin/dashboard" element={<div>Dashboard destination</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('AdminLoginPage', () => {
  beforeEach(() => {
    loginMock.mockReset();
    vi.spyOn(api, 'get').mockResolvedValue({ needsSetup: false, setupEnabled: true } as never);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('signs in and redirects to the dashboard', async () => {
    loginMock.mockResolvedValueOnce(ADMIN);
    renderAt('/admin/login')

    fireEvent.change(await screen.findByLabelText(/Email address/), { target: { value: ' owner@example.com ' } });
    fireEvent.change(screen.getByLabelText(/Password/), { target: { value: 'CorrectHorse1' } });
    fireEvent.click(screen.getByRole('button', { name: /^sign in/i }));

    await waitFor(() => expect(loginMock).toHaveBeenCalledWith({ email: 'owner@example.com', password: 'CorrectHorse1' }));
    expect(await screen.findByText('Dashboard destination')).toBeInTheDocument();
  });

  it('shows the API error when credentials are rejected', async () => {
    loginMock.mockRejectedValueOnce(new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password'));
    renderAt('/admin/login')

    fireEvent.change(await screen.findByLabelText(/Email address/), { target: { value: 'owner@example.com' } });
    fireEvent.change(screen.getByLabelText(/Password/), { target: { value: 'wrong-password' } });
    fireEvent.click(screen.getByRole('button', { name: /^sign in/i }));

    expect(await screen.findByText('Invalid email or password')).toBeInTheDocument();
    expect(screen.queryByText('Dashboard destination')).toBeNull();
  });

  it('redirects to first-time setup when no administrator exists', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ needsSetup: true, setupEnabled: true } as never);
    renderAt('/admin/login')

    expect(await screen.findByText('Create the owner account')).toBeInTheDocument();
  });
});

describe('AdminSetupPage', () => {
  beforeEach(() => {
    setupMock.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('explains when setup is already complete', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ needsSetup: false, setupEnabled: true } as never);
    renderAt('/admin/setup')

    expect(await screen.findByText(/setup is already complete/i)).toBeInTheDocument();
  });

  it('explains when SETUP_TOKEN is missing on the server', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ needsSetup: true, setupEnabled: false } as never);
    renderAt('/admin/setup')

    expect(await screen.findByText(/first-time setup is disabled/i)).toBeInTheDocument();
  });

  it('creates the owner account when setup is enabled', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ needsSetup: true, setupEnabled: true } as never);
    setupMock.mockResolvedValueOnce(ADMIN);
    renderAt('/admin/setup')

    fireEvent.change((await screen.findAllByLabelText(/Full name/))[0]!, { target: { value: 'Owner Admin' } });
    fireEvent.change(screen.getByLabelText(/Email address/), { target: { value: 'owner@example.com' } });
    fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: 'CorrectHorse1' } });
    fireEvent.change(screen.getByLabelText(/Setup token/), { target: { value: ' secret-token ' } });
    fireEvent.click(screen.getByRole('button', { name: /create owner account/i }));

    await waitFor(() =>
      expect(setupMock).toHaveBeenCalledWith({
        name: 'Owner Admin',
        email: 'owner@example.com',
        password: 'CorrectHorse1',
        setupToken: 'secret-token',
      }),
    );
    expect(await screen.findByText('Dashboard destination')).toBeInTheDocument();
  });
});

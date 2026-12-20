import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, apiRequest, getAccessToken, publicApi, readCookie, refreshSession, setAccessToken, setSessionExpiredHandler } from './api';
import type { AuthResponse } from '@/types/api';

function jsonResponse(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => (body === undefined ? '' : JSON.stringify(body)),
    json: async () => body,
  } as unknown as Response;
}

const ADMIN: AuthResponse['admin'] = {
  id: 'admin-1',
  email: 'owner@example.com',
  name: 'Owner',
  role: 'SUPER_ADMIN',
  avatarUrl: null,
  isActive: true,
  lastLoginAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
};

const SESSION: AuthResponse = { admin: ADMIN, accessToken: 'fresh-token', expiresIn: 900 };

describe('api client', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    setAccessToken(null);
    setSessionExpiredHandler(null);
  });

  afterEach(() => {
    document.cookie = 'pv_csrf=; Max-Age=0; path=/';
    vi.unstubAllGlobals();
  });

  it('reads cookies and returns null for missing ones', () => {
    document.cookie = 'pv_csrf=csrf-123; path=/';
    expect(readCookie('pv_csrf')).toBe('csrf-123');
    expect(readCookie('missing')).toBeNull();
  });

  it('refuses to refresh without a CSRF cookie', async () => {
    expect(await refreshSession()).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('exchanges the refresh cookie for an access token with the CSRF header', async () => {
    document.cookie = 'pv_csrf=csrf-abc; path=/';
    fetchMock.mockResolvedValueOnce(jsonResponse(200, SESSION));

    const session = await refreshSession();

    expect(session?.accessToken).toBe('fresh-token');
    expect(getAccessToken()).toBe('fresh-token');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/v1/auth/refresh');
    expect(init.method).toBe('POST');
    expect(init.credentials).toBe('include');
    expect((init.headers as Record<string, string>)['X-CSRF-Token']).toBe('csrf-abc');
  });

  it('returns null when the refresh endpoint rejects the session', async () => {
    document.cookie = 'pv_csrf=csrf-abc; path=/';
    setAccessToken('stale-token');
    fetchMock.mockResolvedValueOnce(jsonResponse(401, { error: { code: 'UNAUTHENTICATED', message: 'Expired' } }));

    expect(await refreshSession()).toBeNull();
    expect(getAccessToken()).toBeNull();
  });

  it('sends the bearer token, refreshes on 401 and retries the request once', async () => {
    document.cookie = 'pv_csrf=csrf-abc; path=/';
    setAccessToken('expired-token');

    fetchMock
      .mockResolvedValueOnce(jsonResponse(401, { error: { code: 'TOKEN_EXPIRED', message: 'Expired' } }))
      .mockResolvedValueOnce(jsonResponse(200, SESSION))
      .mockResolvedValueOnce(jsonResponse(200, { admin: ADMIN }));

    const result = await api.get<{ admin: typeof ADMIN }>('/auth/me', { auth: true });

    expect(result.admin.email).toBe('owner@example.com');
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const [, firstInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect((firstInit.headers as Record<string, string>).Authorization).toBe('Bearer expired-token');
    const [, retryInit] = fetchMock.mock.calls[2] as [string, RequestInit];
    expect((retryInit.headers as Record<string, string>).Authorization).toBe('Bearer fresh-token');
  });

  it('notifies the session-expired handler when refresh cannot recover the request', async () => {
    setAccessToken('expired-token');
    const expired = vi.fn();
    setSessionExpiredHandler(expired);
    fetchMock
      .mockResolvedValueOnce(jsonResponse(401, { error: { code: 'TOKEN_EXPIRED', message: 'Expired' } }))
      .mockResolvedValueOnce(jsonResponse(401, { error: { code: 'UNAUTHENTICATED', message: 'No cookie' } }));

    await expect(api.get('/admin/projects', { auth: true })).rejects.toBeInstanceOf(ApiError);
    expect(expired).toHaveBeenCalledTimes(1);
    expect(getAccessToken()).toBeNull();
  });

  it('maps validation errors to ApiError with field errors', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(400, {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Validation failed',
          details: { fieldErrors: { slug: ['Invalid slug'] } },
        },
      }),
    );

    const error = await api.post('/admin/projects', { slug: '!' }, { auth: true }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe('VALIDATION_ERROR');
    expect(apiError.fieldError('slug')).toBe('Invalid slug');
    expect(apiError.message).toBe('Validation failed');
  });

  it('uses a friendly message for rate limited responses', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(429, {}));
    const error = (await apiRequest('/auth/login', { method: 'POST', body: {} }).catch((err: unknown) => err)) as ApiError;
    expect(error.status).toBe(429);
    expect(error.message).toMatch(/too many requests/i);
  });

  it('serialises JSON bodies with the correct content type', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(201, { id: 'msg-1' }));
    await publicApi.post('/contact', { name: 'Avazbek' });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/v1/public/contact');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/json');
    expect(JSON.parse(String(init.body))).toEqual({ name: 'Avazbek' });
  });

  it('returns undefined for 204 responses', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(204, undefined));
    await expect(api.delete('/admin/projects/1', { auth: true })).resolves.toBeUndefined();
  });
});

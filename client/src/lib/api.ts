import { API_PREFIX } from '@portfolio/shared';
import type { AuthResponse } from '@/types/api';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors: Record<string, string[]>;
  readonly details: unknown;

  constructor(status: number, code: string, message: string, fieldErrors: Record<string, string[]> = {}, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
    this.details = details;
  }

  /** Returns the first validation message for a field, if any. */
  fieldError(field: string): string | undefined {
    return this.fieldErrors[field]?.[0];
  }
}

/* ------------------------------------------------------------------ */
/* In-memory access token + silent refresh via HttpOnly cookie          */
/* ------------------------------------------------------------------ */

let accessToken: string | null = null;
let sessionExpiredHandler: (() => void) | null = null;
let refreshInFlight: Promise<AuthResponse | null> | null = null;

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function setSessionExpiredHandler(handler: (() => void) | null): void {
  sessionExpiredHandler = handler;
}

export function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const prefix = `${name}=`;
  const entry = document.cookie.split('; ').find((row) => row.startsWith(prefix));
  if (!entry) return null;
  try {
    return decodeURIComponent(entry.slice(prefix.length));
  } catch {
    return null;
  }
}

/**
 * Rotates the session using the HttpOnly refresh cookie. The server requires a
 * double-submit CSRF header matching the readable `pv_csrf` cookie. Concurrent
 * callers share one in-flight request so a refresh token is never reused.
 */
export function refreshSession(): Promise<AuthResponse | null> {
  if (refreshInFlight) return refreshInFlight;

  const request = (async (): Promise<AuthResponse | null> => {
    const csrf = readCookie('pv_csrf');
    if (!csrf) {
      accessToken = null;
      return null;
    }
    try {
      const response = await fetch(`${API_PREFIX}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-CSRF-Token': csrf, Accept: 'application/json' },
      });
      if (!response.ok) {
        accessToken = null;
        return null;
      }
      const data = (await response.json()) as AuthResponse;
      accessToken = data.accessToken;
      return data;
    } catch {
      return null;
    }
  })();

  refreshInFlight = request;
  void request.finally(() => {
    if (refreshInFlight === request) refreshInFlight = null;
  });
  return request;
}

/* ------------------------------------------------------------------ */
/* Core fetch wrapper                                                   */
/* ------------------------------------------------------------------ */

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** JSON body (ignored when `formData` is provided). */
  body?: unknown;
  formData?: FormData;
  /** Send the in-memory access token and transparently refresh on 401. */
  auth?: boolean;
  signal?: AbortSignal;
  headers?: Record<string, string>;
  keepalive?: boolean;
}

function buildQuery(params?: Record<string, unknown>): string {
  if (!params) return '';
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    search.set(key, String(value));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

async function parseResponse<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  let data: unknown;
  try {
    data = text ? JSON.parse(text) : undefined;
  } catch {
    data = undefined;
  }
  if (!response.ok) {
    const payload = (data ?? {}) as {
      error?: { code?: string; message?: string; details?: { fieldErrors?: Record<string, string[]> } & Record<string, unknown> };
      message?: string;
    };
    const error = payload.error;
    const fieldErrors = (error?.details?.fieldErrors ?? {}) as Record<string, string[]>;
    const code = error?.code ?? `HTTP_${response.status}`;
    let message = error?.message ?? payload.message ?? `Request failed (${response.status})`;
    if (response.status === 429) {
      message = error?.message || 'Too many requests. Please wait a moment and try again.';
    }
    throw new ApiError(response.status, code, message, fieldErrors, error?.details);
  }
  return data as T;
}

async function rawRequest(path: string, options: RequestOptions = {}): Promise<Response> {
  const { method = 'GET', body, formData, auth = false, signal, headers = {}, keepalive } = options;
  const finalHeaders: Record<string, string> = { Accept: 'application/json', ...headers };
  let payload: BodyInit | undefined;

  if (formData) {
    payload = formData;
  } else if (body !== undefined) {
    finalHeaders['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  if (auth && accessToken) finalHeaders.Authorization = `Bearer ${accessToken}`;

  return fetch(`${API_PREFIX}${path}`, {
    method,
    credentials: 'include',
    headers: finalHeaders,
    body: payload,
    signal,
    keepalive,
  });
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { auth = false } = options;

  if (auth && !accessToken) {
    await refreshSession().catch(() => null);
  }

  let response = await rawRequest(path, options);

  if (response.status === 401 && auth) {
    const refreshed = await refreshSession();
    if (refreshed) {
      response = await rawRequest(path, options);
    }
    if (response.status === 401) {
      setAccessToken(null);
      sessionExpiredHandler?.();
    }
  }

  return parseResponse<T>(response);
}

export const api = {
  get: <T>(path: string, options: Omit<RequestOptions, 'method' | 'body'> = {}) =>
    apiRequest<T>(path, { ...options, method: 'GET' }),
  post: <T>(path: string, body?: unknown, options: Omit<RequestOptions, 'method' | 'body'> = {}) =>
    apiRequest<T>(path, { ...options, method: 'POST', body }),
  put: <T>(path: string, body?: unknown, options: Omit<RequestOptions, 'method' | 'body'> = {}) =>
    apiRequest<T>(path, { ...options, method: 'PUT', body }),
  patch: <T>(path: string, body?: unknown, options: Omit<RequestOptions, 'method' | 'body'> = {}) =>
    apiRequest<T>(path, { ...options, method: 'PATCH', body }),
  delete: <T>(path: string, options: Omit<RequestOptions, 'method' | 'body'> = {}) =>
    apiRequest<T>(path, { ...options, method: 'DELETE' }),
};

/* ------------------------------------------------------------------ */
/* Public (unauthenticated) endpoints                                   */
/* ------------------------------------------------------------------ */

export const publicApi = {
  get: <T>(path: string, params?: Record<string, unknown>, options: { signal?: AbortSignal; auth?: boolean } = {}) =>
    apiRequest<T>(`/public${path}${buildQuery(params)}`, {
      method: 'GET',
      auth: options.auth ?? false,
      signal: options.signal,
    }),
  post: <T>(path: string, body?: unknown, options: { auth?: boolean; keepalive?: boolean; headers?: Record<string, string> } = {}) =>
    apiRequest<T>(`/public${path}`, {
      method: 'POST',
      body,
      auth: options.auth ?? false,
      keepalive: options.keepalive,
      headers: options.headers,
    }),
};

/* ------------------------------------------------------------------ */
/* Auth endpoints                                                       */
/* ------------------------------------------------------------------ */

export const authApi = {
  async login(payload: { email: string; password: string }): Promise<AuthResponse> {
    const data = await apiRequest<AuthResponse>('/auth/login', { method: 'POST', body: payload });
    accessToken = data.accessToken;
    return data;
  },
  async setup(payload: { name: string; email: string; password: string; setupToken: string }): Promise<AuthResponse> {
    const data = await apiRequest<AuthResponse>('/auth/setup', { method: 'POST', body: payload });
    accessToken = data.accessToken;
    return data;
  },
  async logout(): Promise<void> {
    const csrf = readCookie('pv_csrf');
    try {
      await apiRequest('/auth/logout', {
        method: 'POST',
        auth: true,
        headers: csrf ? { 'X-CSRF-Token': csrf } : {},
      });
    } catch {
      // The local session is cleared regardless of the server response.
    } finally {
      accessToken = null;
    }
  },
};

export { buildQuery };

'use client'

import { useAuthStore } from '@/stores/auth'
import type { AuthUser } from '@/stores/auth'

export class ApiError extends Error {
  status: number
  payload: unknown

  constructor(message: string, status: number, payload?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.payload = payload
  }
}

type RequestOptions = Omit<RequestInit, 'body'> & {
  body?: unknown
  token?: string | null
  skipAuth?: boolean
  retried?: boolean
}

type AuthBundle = {
  access_token: string
  user: AuthUser
}

let refreshInFlight: Promise<AuthBundle | null> | null = null
let refreshCompletedAt = 0

async function refreshSession(): Promise<AuthBundle | null> {
  const state = useAuthStore.getState()
  // Several requests can hit 401 together. Reuse the token that was just
  // refreshed instead of starting another rotation that invalidates it.
  if (Date.now() - refreshCompletedAt < 3000 && state.accessToken && state.user) {
    return { access_token: state.accessToken, user: state.user }
  }
  if (!refreshInFlight) {
    refreshInFlight = fetch('/api/user/auth/refresh', {
      method: 'POST',
      credentials: 'include',
    })
      .then(async (response) => {
        if (!response.ok) return null
        const payload = (await response.json()) as {
          success?: boolean
          data?: AuthBundle
        }
        if (!payload.success || !payload.data?.access_token || !payload.data.user) return null
        useAuthStore.getState().setSession(payload.data.user, payload.data.access_token)
        return payload.data
      })
      .catch(() => null)
      .finally(() => {
        refreshInFlight = null
        refreshCompletedAt = Date.now()
      })
  }
  return refreshInFlight
}

function buildHeaders(options: RequestOptions): Headers {
  const headers = new Headers(options.headers)
  if (!(options.body instanceof FormData) && options.body !== undefined) {
    headers.set('Content-Type', 'application/json')
  }
  const token = options.token ?? useAuthStore.getState().accessToken
  if (token && !options.skipAuth) {
    headers.set('Authorization', `Bearer ${token}`)
  }
  return headers
}

export async function ensureSession(): Promise<boolean> {
  if (useAuthStore.getState().user) return true
  return Boolean(await refreshSession())
}

export async function apiFetch<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const response = await fetch(path, {
    ...options,
    credentials: 'include',
    headers: buildHeaders(options),
    body:
      options.body instanceof FormData
        ? options.body
        : options.body === undefined
          ? undefined
          : JSON.stringify(options.body),
  })

  const contentType = response.headers.get('content-type') ?? ''
  const payload = contentType.includes('application/json')
    ? await response.json()
    : await response.text()

  if (!response.ok) {
    const message =
      typeof payload === 'object' && payload && 'message' in payload
        ? String((payload as { message?: unknown }).message)
        : `Request failed with status ${response.status}`
    if (response.status === 401) {
      if (!options.retried && !options.skipAuth) {
        const refreshed = await refreshSession()
        if (refreshed) {
          return apiFetch<T>(path, {
            ...options,
            token: refreshed.access_token,
            retried: true,
          })
        }
      }
      useAuthStore.getState().clear()
    }
    throw new ApiError(message, response.status, payload)
  }

  if (payload && typeof payload === 'object' && 'success' in payload) {
    const result = payload as { success: boolean; message?: string; data?: T }
    if (!result.success) {
      throw new ApiError(result.message ?? 'Request failed', response.status, payload)
    }
    return result.data as T
  }

  return payload as T
}

export const api = {
  get: <T>(path: string, options?: RequestOptions) =>
    apiFetch<T>(path, { ...options, method: 'GET' }),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    apiFetch<T>(path, { ...options, method: 'POST', body }),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    apiFetch<T>(path, { ...options, method: 'PUT', body }),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    apiFetch<T>(path, { ...options, method: 'PATCH', body }),
  delete: <T>(path: string, options?: RequestOptions) =>
    apiFetch<T>(path, { ...options, method: 'DELETE' }),
}

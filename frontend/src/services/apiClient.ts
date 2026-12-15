export interface ApiErrorPayload {
  success?: boolean
  error?: string
  message?: string
  fieldErrors?: Record<string, string>
}

export class ApiClientError extends Error {
  status: number
  code: string
  fieldErrors: Record<string, string>

  constructor(
    status: number,
    code: string,
    message: string,
    fieldErrors: Record<string, string> = {},
  ) {
    super(message)
    this.name = 'ApiClientError'
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors
  }
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  body?: unknown
  headers?: Record<string, string>
  skipAuthRefresh?: boolean
  baseUrlOverride?: string
  fetcher?: typeof fetch
}

function readEnvBaseUrl(): string {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env
  const raw = env?.VITE_API_BASE_URL ?? ''
  return raw.trim().replace(/\/+$/, '')
}

export const API_BASE_URL = readEnvBaseUrl()

export function isBackendConfigured(baseUrl = API_BASE_URL): boolean {
  return Boolean(baseUrl)
}

function isLoopbackHostname(hostname: string): boolean {
  const norm = hostname.trim().toLowerCase()
  return norm === 'localhost' || norm === '127.0.0.1' || norm === '[::1]'
}

const VERCEL_PROXIED_API_ORIGIN = 'https://vision-care-api.onrender.com'

function isVercelHostedHostname(hostname: string): boolean {
  const norm = hostname.trim().toLowerCase()
  return norm.endsWith('.vercel.app') && norm.length > '.vercel.app'.length
}

/**
 * Resolve the effective base URL for `fetch()`.
 * 1. In Vite development, when the frontend page and `VITE_API_BASE_URL` sit on different loopback
 *    hostnames (e.g. `localhost:5173` vs `127.0.0.1:5000`), browsers treat them as cross-site and
 *    block `SameSite=Lax` cookies on XHR/fetch. Returning `""` routes requests through Vite's
 *    same-origin dev proxy so HttpOnly cookies remain first-party.
 * 2. On Vercel deployments (`*.vercel.app`) targeting the hosted Render API, returning `""` routes
 *    through Vercel's same-origin `/api/*` proxy rewrite in `vercel.json` so HttpOnly auth cookies
 *    are stored and sent as first-party cookies without third-party cookie blocking.
 */
export function resolveEffectiveApiBaseUrl(
  configuredBaseUrl: string,
  opts?: { isDev?: boolean; currentHostname?: string },
): string {
  const normalized = configuredBaseUrl.trim().replace(/\/+$/, '')
  if (!normalized) return ''

  const env = (import.meta as unknown as { env?: { DEV?: boolean } }).env
  const isDev = opts?.isDev ?? Boolean(env?.DEV)
  const currentHost =
    opts?.currentHostname ??
    (typeof window !== 'undefined' ? window.location.hostname : '')

  if (!isDev) {
    if (
      currentHost &&
      isVercelHostedHostname(currentHost) &&
      normalized.toLowerCase() === VERCEL_PROXIED_API_ORIGIN
    ) {
      return ''
    }
    return normalized
  }

  if (!currentHost || !isLoopbackHostname(currentHost)) return normalized

  try {
    const parsedTarget = new URL(normalized)
    if (
      isLoopbackHostname(parsedTarget.hostname) &&
      parsedTarget.hostname.toLowerCase() !== currentHost.toLowerCase()
    ) {
      return ''
    }
  } catch {
    return normalized
  }

  return normalized
}

async function parseJsonSafe(response: Response): Promise<Record<string, unknown> | null> {
  try {
    const data: unknown = await response.json()
    return typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/**
 * Shared JSON API client supporting httpOnly cookie sessions, CSRF custom header,
 * automatic single access-token refresh on 401, and structured errors without silent demo fallback.
 */
export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const configuredBaseUrl = (options.baseUrlOverride ?? API_BASE_URL).trim().replace(/\/+$/, '')
  if (!configuredBaseUrl) {
    throw new ApiClientError(
      0,
      'BACKEND_UNCONFIGURED',
      'Flask backend API URL (VITE_API_BASE_URL) is not configured.',
    )
  }

  const baseUrl =
    options.baseUrlOverride !== undefined
      ? configuredBaseUrl
      : resolveEffectiveApiBaseUrl(configuredBaseUrl)

  const fetcher = options.fetcher ?? fetch
  const method = options.method ?? 'GET'
  const url = `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`

  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
    ...(options.headers ?? {}),
  }
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  const execute = async (): Promise<Response> => {
    try {
      return await fetcher(url, {
        method,
        credentials: 'include',
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      })
    } catch {
      throw new ApiClientError(
        0,
        'NETWORK_ERROR',
        'Unable to reach the Sakharkar Vision Care backend server. Check that Flask is running and reachable.',
      )
    }
  }

  let response = await execute()

  if (
    response.status === 401 &&
    !options.skipAuthRefresh &&
    !path.startsWith('/api/auth/login') &&
    !path.startsWith('/api/auth/register') &&
    !path.startsWith('/api/auth/refresh')
  ) {
    try {
      const refreshRes = await fetcher(`${baseUrl}/api/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
      })
      if (refreshRes.ok) {
        response = await execute()
      }
    } catch {
      // Fall through cleanly to return the 401 error below.
    }
  }

  const payload = await parseJsonSafe(response)
  if (!response.ok) {
    const errPayload = (payload ?? {}) as ApiErrorPayload
    throw new ApiClientError(
      response.status,
      errPayload.error || 'REQUEST_FAILED',
      errPayload.message || `Request failed with HTTP ${response.status}.`,
      errPayload.fieldErrors ?? {},
    )
  }

  return (payload ?? { success: true }) as T
}

import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ApiClientError,
  apiRequest,
  resolveEffectiveApiBaseUrl,
} from '../src/services/apiClient.ts'

test('resolveEffectiveApiBaseUrl routes Vercel hosted deployments through same-origin /api proxy', () => {
  assert.equal(
    resolveEffectiveApiBaseUrl('https://vision-care-api.onrender.com', {
      isDev: false,
      currentHostname: 'vision-care-beige.vercel.app',
    }),
    '',
  )

  assert.equal(
    resolveEffectiveApiBaseUrl('https://vision-care-api.onrender.com/', {
      isDev: false,
      currentHostname: 'vision-care-git-main-preview.vercel.app',
    }),
    '',
  )

  assert.equal(
    resolveEffectiveApiBaseUrl('https://vision-care-api.onrender.com', {
      isDev: false,
      currentHostname: 'sakharkarvision.example.com',
    }),
    'https://vision-care-api.onrender.com',
  )

  assert.equal(
    resolveEffectiveApiBaseUrl('https://custom-api.example.com', {
      isDev: false,
      currentHostname: 'vision-care-beige.vercel.app',
    }),
    'https://custom-api.example.com',
  )

  assert.equal(
    resolveEffectiveApiBaseUrl('http://127.0.0.1:5000', {
      isDev: true,
      currentHostname: 'localhost',
    }),
    '',
  )
})

test('apiRequest sends credentials, X-Requested-With, Idempotency-Key and refreshes on 401', async () => {
  const calls: Array<{ url: string; method?: string; headers?: Record<string, string>; credentials?: RequestCredentials }> = []
  let attempt = 0

  const mockFetcher: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input.toString()
    calls.push({
      url,
      method: init?.method,
      headers: (init?.headers as Record<string, string>) ?? {},
      credentials: init?.credentials,
    })

    if (url.endsWith('/api/auth/refresh')) {
      return new Response(JSON.stringify({ success: true, user: { id: 'u1' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    attempt += 1
    if (attempt === 1) {
      return new Response(JSON.stringify({ error: 'TOKEN_EXPIRED', message: 'Expired' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    return new Response(JSON.stringify({ success: true, order: { orderId: 'SVC-1001' } }), {
      status: 201,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const res = await apiRequest<{ success: boolean; order: { orderId: string } }>('/api/orders', {
    method: 'POST',
    body: { paymentMethod: 'cod' },
    headers: { 'Idempotency-Key': 'idem-test-123' },
    baseUrlOverride: 'https://vision-care-api.onrender.com',
    fetcher: mockFetcher,
  })

  assert.equal(res.order.orderId, 'SVC-1001')
  assert.equal(calls.length, 3)
  assert.equal(calls[0].url, 'https://vision-care-api.onrender.com/api/orders')
  assert.equal(calls[0].credentials, 'include')
  assert.equal(calls[0].headers?.['X-Requested-With'], 'XMLHttpRequest')
  assert.equal(calls[0].headers?.['Idempotency-Key'], 'idem-test-123')
  assert.equal(calls[1].url, 'https://vision-care-api.onrender.com/api/auth/refresh')
  assert.equal(calls[1].credentials, 'include')
  assert.equal(calls[2].url, 'https://vision-care-api.onrender.com/api/orders')
})

test('apiRequest surfaces ApiClientError(401) when session refresh cannot recover auth', async () => {
  const failingFetcher: typeof fetch = async () =>
    new Response(
      JSON.stringify({ error: 'UNAUTHORIZED', message: 'Authentication is required.' }),
      { status: 401, headers: { 'Content-Type': 'application/json' } },
    )

  await assert.rejects(
    () =>
      apiRequest('/api/orders', {
        method: 'POST',
        body: {},
        baseUrlOverride: 'https://vision-care-api.onrender.com',
        fetcher: failingFetcher,
      }),
    (err: unknown) =>
      err instanceof ApiClientError && err.status === 401 && err.code === 'UNAUTHORIZED',
  )
})

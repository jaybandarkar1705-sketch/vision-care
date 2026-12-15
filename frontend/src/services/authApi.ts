import type { CustomerProfile } from '../types/account'
import { ApiClientError, apiRequest } from './apiClient.ts'

export interface ApiUser {
  id: string
  fullName: string
  email: string
  phone: string
  role?: 'customer' | 'admin'
  status?: string
}

export interface AuthResponse {
  success: boolean
  message?: string
  user: ApiUser
}

export function toCustomerProfile(user: ApiUser): CustomerProfile {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role ?? 'customer',
    status: user.status ?? 'active',
    isDemo: false,
  }
}

export function registerCustomer(payload: {
  fullName: string
  email: string
  phone: string
  password: string
  confirmPassword: string
}) {
  return apiRequest<AuthResponse>('/api/auth/register', {
    method: 'POST',
    body: payload,
    skipAuthRefresh: true,
  })
}

export function loginCustomer(payload: { email: string; password: string }) {
  return apiRequest<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: payload,
    skipAuthRefresh: true,
  })
}

export function googleLogin(credential: string) {
  return apiRequest<AuthResponse>('/api/auth/google', {
    method: 'POST',
    body: { credential },
    skipAuthRefresh: true,
  })
}

export function logoutCustomer() {
  return apiRequest<{ success: boolean; message?: string }>('/api/auth/logout', {
    method: 'POST',
    skipAuthRefresh: true,
  })
}

export function fetchCurrentSession() {
  return apiRequest<{ success: boolean; user: ApiUser }>('/api/auth/me', {
    method: 'GET',
  })
}

/**
 * Confirm that the browser stored and returned the HttpOnly session cookie after
 * login/registration so checkout and account requests never proceed with a missing cookie.
 */
export async function verifyPersistedSession(): Promise<ApiUser> {
  try {
    const res = await fetchCurrentSession()
    return res.user
  } catch (err) {
    if (err instanceof ApiClientError && err.status === 401) {
      throw new ApiClientError(
        401,
        'SESSION_COOKIE_BLOCKED',
        'Sign-in succeeded, but your browser did not retain the session cookie. Enable cookies for this site and sign in again.',
      )
    }
    throw err
  }
}

export function requestPasswordReset(email: string) {
  return apiRequest<{ success: boolean; message: string }>('/api/auth/forgot-password', {
    method: 'POST',
    body: { email },
    skipAuthRefresh: true,
  })
}

export function resetPassword(payload: {
  token: string
  password: string
  confirmPassword: string
}) {
  return apiRequest<{ success: boolean; message: string }>('/api/auth/reset-password', {
    method: 'POST',
    body: payload,
    skipAuthRefresh: true,
  })
}

import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
  DEFAULT_DEMO_ADDRESSES,
  DEFAULT_DEMO_PROFILE,
  SAMPLE_DEMO_ORDERS,
} from '../data/accountDemoData'
import {
  ApiClientError,
  type ApiUser,
  createAddressApi,
  deleteAddressApi,
  fetchAddressesApi,
  fetchCurrentSession,
  fetchMyOrdersApi,
  isBackendConfigured,
  logoutCustomer,
  toCustomerProfile,
  updateAddressApi,
  updateProfileApi,
} from '../services'
import type {
  AuthMode,
  CustomerOrder,
  CustomerProfile,
  SavedAddress,
} from '../types/account'
import type { DemoOrderRecord } from '../types/order'
import type { AddressInputValues } from '../utils/addressValidation'
import { AccountContext } from './accountStore'

const AUTH_MODE_KEY = 'svc_demo_auth_mode'
const PROFILE_STORAGE_KEY = 'svc_demo_profile'
const ADDRESSES_STORAGE_KEY = 'svc_demo_addresses'
const DEMO_ORDER_SESSION_KEY = 'svc_latest_demo_order'
const LIVE_ORDER_SESSION_KEY = 'svc_latest_order'

function loadInitialDemoAuthMode(): AuthMode {
  try {
    const raw = window.sessionStorage.getItem(AUTH_MODE_KEY)
    return raw === 'demo-preview' ? 'demo-preview' : 'unauthenticated'
  } catch {
    return 'unauthenticated'
  }
}

function loadDemoProfile(): CustomerProfile {
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY)
    if (!raw) return DEFAULT_DEMO_PROFILE
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return DEFAULT_DEMO_PROFILE
    const rec = parsed as Record<string, unknown>
    if (
      typeof rec.fullName === 'string' &&
      typeof rec.email === 'string' &&
      typeof rec.phone === 'string'
    ) {
      return {
        id: typeof rec.id === 'string' ? rec.id : DEFAULT_DEMO_PROFILE.id,
        fullName: rec.fullName,
        email: rec.email,
        phone: rec.phone,
        role: 'customer',
        isDemo: true,
      }
    }
    return DEFAULT_DEMO_PROFILE
  } catch {
    return DEFAULT_DEMO_PROFILE
  }
}

function loadDemoAddresses(): SavedAddress[] {
  try {
    const raw = window.localStorage.getItem(ADDRESSES_STORAGE_KEY)
    if (!raw) return DEFAULT_DEMO_ADDRESSES
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return DEFAULT_DEMO_ADDRESSES
    return parsed.filter((entry): entry is SavedAddress => {
      if (typeof entry !== 'object' || entry === null) return false
      const r = entry as Record<string, unknown>
      return (
        typeof r.id === 'string' &&
        typeof r.label === 'string' &&
        typeof r.recipientName === 'string' &&
        typeof r.phone === 'string' &&
        typeof r.houseFlat === 'string' &&
        typeof r.streetArea === 'string' &&
        typeof r.city === 'string' &&
        typeof r.state === 'string' &&
        typeof r.pincode === 'string' &&
        typeof r.isDefault === 'boolean'
      )
    })
  } catch {
    return DEFAULT_DEMO_ADDRESSES
  }
}

function loadSessionDemoOrder(): DemoOrderRecord | null {
  try {
    const raw = window.sessionStorage.getItem(DEMO_ORDER_SESSION_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return null
    const rec = parsed as Record<string, unknown>
    return typeof rec.orderId === 'string' && rec.isDemoOrder === true
      ? (parsed as DemoOrderRecord)
      : null
  } catch {
    return null
  }
}

function addressesToPayload(address: SavedAddress): AddressInputValues {
  return {
    label: address.label,
    recipientName: address.recipientName,
    phone: address.phone,
    houseFlat: address.houseFlat,
    streetArea: address.streetArea,
    city: address.city,
    state: address.state,
    pincode: address.pincode,
    landmark: address.landmark,
  }
}

/**
 * Unified Customer Account provider connecting to Flask REST APIs when authenticated,
 * while keeping Demo Preview mode cleanly separated for offline UI preview.
 */
export function AccountProvider({ children }: { children: ReactNode }) {
  const [authMode, setAuthMode] = useState<AuthMode>(loadInitialDemoAuthMode)
  const [isSessionLoading, setIsSessionLoading] = useState<boolean>(
    () => isBackendConfigured() && loadInitialDemoAuthMode() !== 'demo-preview',
  )
  const [isDataLoading, setIsDataLoading] = useState<boolean>(false)
  const [apiError, setApiError] = useState<string | null>(null)

  const [demoProfile, setDemoProfile] = useState<CustomerProfile>(loadDemoProfile)
  const [demoAddresses, setDemoAddresses] = useState<SavedAddress[]>(loadDemoAddresses)
  const [sessionDemoOrder, setSessionDemoOrder] = useState<DemoOrderRecord | null>(
    loadSessionDemoOrder,
  )

  const [backendProfile, setBackendProfile] = useState<CustomerProfile | null>(null)
  const [backendAddresses, setBackendAddresses] = useState<SavedAddress[]>([])
  const [backendOrders, setBackendOrders] = useState<CustomerOrder[]>([])

  const expireBackendSession = useCallback((message?: string) => {
    setAuthMode('unauthenticated')
    setBackendProfile(null)
    setBackendAddresses([])
    setBackendOrders([])
    if (message) {
      setApiError(message)
    }
  }, [])

  const loadBackendPortalData = useCallback(async () => {
    if (!isBackendConfigured()) return
    setIsDataLoading(true)
    setApiError(null)
    try {
      const [fetchedAddresses, fetchedOrders] = await Promise.all([
        fetchAddressesApi(),
        fetchMyOrdersApi(),
      ])
      setBackendAddresses(fetchedAddresses)
      setBackendOrders(fetchedOrders)
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        expireBackendSession('Your session could not be verified. Please sign in again.')
        return
      }
      const msg =
        err instanceof ApiClientError
          ? err.message
          : 'Unable to load customer account data from backend.'
      setApiError(msg)
    } finally {
      setIsDataLoading(false)
    }
  }, [expireBackendSession])

  // Restore real cookie session cleanly on initial load when backend is configured.
  useEffect(() => {
    if (!isBackendConfigured()) return
    if (authMode === 'demo-preview') return

    let cancelled = false
    void (async () => {
      try {
        const res = await fetchCurrentSession()
        if (cancelled) return
        setBackendProfile(toCustomerProfile(res.user))
        setAuthMode('authenticated')
        if (res.user.role !== 'admin') {
          await loadBackendPortalData()
        }
      } catch {
        if (!cancelled) {
          setBackendProfile(null)
          setAuthMode('unauthenticated')
        }
      } finally {
        if (!cancelled) {
          setIsSessionLoading(false)
        }
      }
    })()

    return () => {
      cancelled = true
    }
    // Run once at provider mount to inspect cookie session cleanly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Keep session demo order synchronized when demo checkout places a preview order.
  useEffect(() => {
    const onDemoOrderUpdated = () => {
      setSessionDemoOrder(loadSessionDemoOrder())
    }
    window.addEventListener('svc-demo-order-updated', onDemoOrderUpdated)
    return () => window.removeEventListener('svc-demo-order-updated', onDemoOrderUpdated)
  }, [])

  useEffect(() => {
    try {
      if (authMode === 'demo-preview') {
        window.sessionStorage.setItem(AUTH_MODE_KEY, 'demo-preview')
      } else {
        window.sessionStorage.removeItem(AUTH_MODE_KEY)
      }
    } catch {
      // Ignore storage restrictions gracefully.
    }
  }, [authMode])

  useEffect(() => {
    try {
      window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(demoProfile))
    } catch {
      // Ignore storage restrictions gracefully.
    }
  }, [demoProfile])

  useEffect(() => {
    try {
      window.localStorage.setItem(ADDRESSES_STORAGE_KEY, JSON.stringify(demoAddresses))
    } catch {
      // Ignore storage restrictions gracefully.
    }
  }, [demoAddresses])

  const establishBackendSession = useCallback(
    (user: ApiUser) => {
      setApiError(null)
      setBackendProfile((prev) => {
        const next = toCustomerProfile(user)
        if (
          prev &&
          prev.id === next.id &&
          prev.fullName === next.fullName &&
          prev.email === next.email &&
          prev.phone === next.phone &&
          prev.role === next.role &&
          prev.status === next.status
        ) {
          return prev
        }
        return next
      })
      setAuthMode('authenticated')
      setIsSessionLoading(false)
      if (user.role !== 'admin') {
        void loadBackendPortalData()
      }
    },
    [loadBackendPortalData],
  )

  const enterDemoMode = useCallback(() => {
    setApiError(null)
    setAuthMode('demo-preview')
    setIsSessionLoading(false)
  }, [])

  const exitDemoMode = useCallback(() => {
    setAuthMode('unauthenticated')
  }, [])

  const logout = useCallback(async () => {
    const currentMode = authMode
    setApiError(null)
    setAuthMode('unauthenticated')
    setBackendProfile(null)
    setBackendAddresses([])
    setBackendOrders([])

    if (currentMode === 'authenticated') {
      try {
        window.sessionStorage.removeItem(LIVE_ORDER_SESSION_KEY)
      } catch {
        // Ignore storage restrictions gracefully.
      }
    }

    if (currentMode === 'authenticated' && isBackendConfigured()) {
      try {
        await logoutCustomer()
      } catch {
        // Session state already cleared locally; server cookie revocation failed silently only if offline.
      }
    }
  }, [authMode])

  const prependRecordedOrder = useCallback((order: CustomerOrder) => {
    setBackendOrders((prev) => [
      order,
      ...prev.filter((candidate) => candidate.orderId !== order.orderId),
    ])
  }, [])

  const updateProfile = useCallback(
    async (updates: { fullName: string; email: string; phone: string }) => {
      if (authMode === 'authenticated') {
        const res = await updateProfileApi(updates)
        setBackendProfile(toCustomerProfile(res.user))
        return
      }
      setDemoProfile((prev) => ({
        ...prev,
        fullName: updates.fullName.trim(),
        email: updates.email.trim(),
        phone: updates.phone.trim(),
      }))
    },
    [authMode],
  )

  const addAddress = useCallback(
    async (values: AddressInputValues, setDefault: boolean) => {
      if (authMode === 'authenticated') {
        await createAddressApi(values, setDefault)
        const refreshed = await fetchAddressesApi()
        setBackendAddresses(refreshed)
        return
      }

      const newId = `addr-${Date.now()}`
      setDemoAddresses((prev) => {
        const shouldBeDefault = setDefault || prev.length === 0
        const normalizedPrev = shouldBeDefault
          ? prev.map((a) => ({ ...a, isDefault: false }))
          : prev
        const created: SavedAddress = {
          id: newId,
          label: values.label.trim(),
          recipientName: values.recipientName.trim(),
          phone: values.phone.trim(),
          houseFlat: values.houseFlat.trim(),
          streetArea: values.streetArea.trim(),
          city: values.city.trim(),
          state: values.state.trim(),
          pincode: values.pincode.trim(),
          landmark: values.landmark?.trim() || undefined,
          isDefault: shouldBeDefault,
        }
        return [created, ...normalizedPrev]
      })
    },
    [authMode],
  )

  const updateAddress = useCallback(
    async (id: string, values: AddressInputValues, setDefault: boolean) => {
      if (authMode === 'authenticated') {
        await updateAddressApi(id, values, setDefault)
        const refreshed = await fetchAddressesApi()
        setBackendAddresses(refreshed)
        return
      }

      setDemoAddresses((prev) =>
        prev.map((addr) => {
          if (addr.id !== id) {
            return setDefault ? { ...addr, isDefault: false } : addr
          }
          return {
            ...addr,
            label: values.label.trim(),
            recipientName: values.recipientName.trim(),
            phone: values.phone.trim(),
            houseFlat: values.houseFlat.trim(),
            streetArea: values.streetArea.trim(),
            city: values.city.trim(),
            state: values.state.trim(),
            pincode: values.pincode.trim(),
            landmark: values.landmark?.trim() || undefined,
            isDefault: setDefault ? true : addr.isDefault,
          }
        }),
      )
    },
    [authMode],
  )

  const deleteAddress = useCallback(
    async (id: string) => {
      if (authMode === 'authenticated') {
        await deleteAddressApi(id)
        const refreshed = await fetchAddressesApi()
        setBackendAddresses(refreshed)
        return
      }

      setDemoAddresses((prev) => {
        const remaining = prev.filter((addr) => addr.id !== id)
        if (remaining.length > 0 && !remaining.some((a) => a.isDefault)) {
          return remaining.map((addr, idx) =>
            idx === 0 ? { ...addr, isDefault: true } : addr,
          )
        }
        return remaining
      })
    },
    [authMode],
  )

  const setDefaultAddress = useCallback(
    async (id: string) => {
      if (authMode === 'authenticated') {
        const target = backendAddresses.find((a) => a.id === id)
        if (!target) return
        await updateAddressApi(id, addressesToPayload(target), true)
        const refreshed = await fetchAddressesApi()
        setBackendAddresses(refreshed)
        return
      }

      setDemoAddresses((prev) =>
        prev.map((addr) => ({ ...addr, isDefault: addr.id === id })),
      )
    },
    [authMode, backendAddresses],
  )

  const demoOrders = useMemo<CustomerOrder[]>(() => {
    if (!sessionDemoOrder) return SAMPLE_DEMO_ORDERS
    const converted: CustomerOrder = {
      ...sessionDemoOrder,
      isDemoOrder: true,
      isSampleData: false,
      status: 'Pending',
      timeline: [
        {
          status: 'Pending',
          timestamp: sessionDemoOrder.createdAt,
          note: 'Demo checkout summary generated locally (Stage 6 preview)',
        },
      ],
    }
    return [converted, ...SAMPLE_DEMO_ORDERS]
  }, [sessionDemoOrder])

  const isBackendAuthenticated = authMode === 'authenticated' && backendProfile !== null
  const isDemoMode = authMode === 'demo-preview'

  return (
    <AccountContext.Provider
      value={{
        authMode,
        isBackendAuthenticated,
        isDemoMode,
        isDemoAuthenticated: isBackendAuthenticated || isDemoMode,
        isSessionLoading,
        isDataLoading,
        apiError,
        profile: isBackendAuthenticated ? backendProfile : demoProfile,
        addresses: isBackendAuthenticated ? backendAddresses : demoAddresses,
        orders: isBackendAuthenticated ? backendOrders : demoOrders,
        establishBackendSession,
        expireBackendSession,
        enterDemoMode,
        exitDemoMode,
        logout,
        refreshAccountData: loadBackendPortalData,
        prependRecordedOrder,
        updateProfile,
        addAddress,
        updateAddress,
        deleteAddress,
        setDefaultAddress,
      }}
    >
      {children}
    </AccountContext.Provider>
  )
}

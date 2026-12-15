import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  ApiClientError,
  addToWishlistApi,
  fetchWishlistApi,
  isBackendConfigured,
  removeFromWishlistApi,
} from '../services'
import type { Product } from '../types/product'
import { useAccount } from './accountStore'
import { WishlistContext } from './commerceContext'
import {
  type WishlistMergeResult,
  syncGuestWishlistWithServer,
} from './guestSyncHelpers'

const WISHLIST_STORAGE_KEY = 'svc_wishlist_ids'

function loadInitialWishlist(): string[] {
  try {
    const raw = window.localStorage.getItem(WISHLIST_STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return Array.from(
      new Set(parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)),
    )
  } catch {
    return []
  }
}

/**
 * Shared wishlist provider persisting locally in guest/demo mode
 * and merging + syncing with MongoDB via /api/wishlist when a customer authenticates.
 */
export function WishlistProvider({ children }: { children: ReactNode }) {
  const { isBackendAuthenticated, profile } = useAccount()
  const isCustomerAuthenticated = isBackendAuthenticated && profile.role !== 'admin'
  const sessionKey = isCustomerAuthenticated ? profile.id || profile.email : ''

  const [localWishlistIds, setLocalWishlistIds] = useState<string[]>(loadInitialWishlist)
  const [serverIds, setServerIds] = useState<string[]>([])
  const [serverProducts, setServerProducts] = useState<Product[] | null>(null)
  const [wishlistSyncError, setWishlistSyncError] = useState<string | null>(null)
  const [isWishlistSyncing, setIsWishlistSyncing] = useState(false)
  const [syncRetryTick, setSyncRetryTick] = useState(0)

  const localIdsRef = useRef<string[]>(localWishlistIds)
  const authGenerationRef = useRef(0)
  const inFlightSessionRef = useRef<string | null>(null)
  const inFlightPromiseRef = useRef<Promise<WishlistMergeResult> | null>(null)
  const completedSessionRef = useRef<string | null>(null)
  const wasCustomerAuthedRef = useRef(isCustomerAuthenticated)

  useEffect(() => {
    localIdsRef.current = localWishlistIds
  }, [localWishlistIds])

  useEffect(() => {
    try {
      if (localWishlistIds.length === 0) {
        window.localStorage.removeItem(WISHLIST_STORAGE_KEY)
      } else {
        window.localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(localWishlistIds))
      }
    } catch {
      // Ignore storage restrictions gracefully.
    }
  }, [localWishlistIds])

  useEffect(() => {
    if (!isCustomerAuthenticated || !isBackendConfigured()) {
      if (wasCustomerAuthedRef.current && !isCustomerAuthenticated) {
        authGenerationRef.current += 1
        inFlightSessionRef.current = null
        inFlightPromiseRef.current = null
        completedSessionRef.current = null
        setServerIds([])
        setServerProducts(null)
        setWishlistSyncError(null)
        setIsWishlistSyncing(false)
      }
      wasCustomerAuthedRef.current = isCustomerAuthenticated
      return
    }
    wasCustomerAuthedRef.current = true

    if (completedSessionRef.current === sessionKey && localIdsRef.current.length === 0) {
      return
    }

    let cancelled = false
    const capturedGen = authGenerationRef.current

    let mergePromise: Promise<WishlistMergeResult>
    if (inFlightSessionRef.current === sessionKey && inFlightPromiseRef.current) {
      mergePromise = inFlightPromiseRef.current
    } else {
      inFlightSessionRef.current = sessionKey
      setIsWishlistSyncing(true)
      setWishlistSyncError(null)
      mergePromise = syncGuestWishlistWithServer(localIdsRef.current, {
        fetchWishlist: fetchWishlistApi,
        addToWishlist: addToWishlistApi,
      }).finally(() => {
        if (inFlightSessionRef.current === sessionKey) {
          inFlightSessionRef.current = null
          inFlightPromiseRef.current = null
        }
      })
      inFlightPromiseRef.current = mergePromise
    }

    void mergePromise.then((result) => {
      if (cancelled || authGenerationRef.current !== capturedGen) {
        return
      }

      if (result.wishlist !== null) {
        setServerIds(result.wishlist.productIds)
        setServerProducts(result.wishlist.products)
      }
      setLocalWishlistIds(result.remainingGuestIds)
      setWishlistSyncError(result.errorMessage)
      setIsWishlistSyncing(false)

      if (result.errorMessage === null && result.remainingGuestIds.length === 0) {
        completedSessionRef.current = sessionKey
      }
    })

    return () => {
      cancelled = true
    }
  }, [isCustomerAuthenticated, sessionKey, syncRetryTick])

  const retryWishlistSync = useCallback(() => {
    if (!isCustomerAuthenticated || !isBackendConfigured()) return
    if (inFlightPromiseRef.current !== null) return
    completedSessionRef.current = null
    setSyncRetryTick((t) => t + 1)
  }, [isCustomerAuthenticated])

  const activeIds = useMemo(() => {
    if (!isCustomerAuthenticated) return localWishlistIds
    if (localWishlistIds.length === 0) return serverIds
    return Array.from(new Set([...serverIds, ...localWishlistIds]))
  }, [isCustomerAuthenticated, serverIds, localWishlistIds])

  const isWishlisted = useCallback(
    (productId: string) => activeIds.includes(productId),
    [activeIds],
  )

  const toggleWishlist = useCallback(
    (productId: string) => {
      if (isCustomerAuthenticated && isBackendConfigured()) {
        const existsOnServer = serverIds.includes(productId)
        const existsLocally = localWishlistIds.includes(productId)
        if (!existsOnServer && existsLocally) {
          setLocalWishlistIds((prev) => prev.filter((id) => id !== productId))
          return
        }

        setWishlistSyncError(null)
        const req = existsOnServer
          ? removeFromWishlistApi(productId)
          : addToWishlistApi(productId)
        void req
          .then((res) => {
            setServerIds(res.productIds)
            setServerProducts(res.products)
          })
          .catch((err) => {
            setWishlistSyncError(
              err instanceof ApiClientError ? err.message : 'Unable to update saved wishlist.',
            )
          })
        return
      }

      setLocalWishlistIds((prev) =>
        prev.includes(productId)
          ? prev.filter((id) => id !== productId)
          : [...prev, productId],
      )
    },
    [isCustomerAuthenticated, serverIds, localWishlistIds],
  )

  const removeFromWishlist = useCallback(
    (productId: string) => {
      setLocalWishlistIds((prev) => prev.filter((id) => id !== productId))
      if (isCustomerAuthenticated && isBackendConfigured()) {
        if (!serverIds.includes(productId)) return
        setWishlistSyncError(null)
        void removeFromWishlistApi(productId)
          .then((res) => {
            setServerIds(res.productIds)
            setServerProducts(res.products)
          })
          .catch((err) => {
            setWishlistSyncError(
              err instanceof ApiClientError ? err.message : 'Unable to remove saved item.',
            )
          })
      }
    },
    [isCustomerAuthenticated, serverIds],
  )

  const clearWishlist = useCallback(() => {
    setLocalWishlistIds([])
    if (isCustomerAuthenticated && isBackendConfigured()) {
      const copy = [...serverIds]
      setWishlistSyncError(null)
      void Promise.all(copy.map((id) => removeFromWishlistApi(id)))
        .then(() => {
          setServerIds([])
          setServerProducts([])
        })
        .catch((err) => {
          setWishlistSyncError(
            err instanceof ApiClientError ? err.message : 'Unable to clear server wishlist.',
          )
        })
    }
  }, [isCustomerAuthenticated, serverIds])

  const activeProducts =
    isCustomerAuthenticated && localWishlistIds.length === 0 ? serverProducts : null

  return (
    <WishlistContext.Provider
      value={{
        wishlistIds: activeIds,
        wishlistProducts: activeProducts,
        wishlistCount: activeIds.length,
        wishlistSyncError,
        isWishlistSyncing,
        isWishlisted,
        toggleWishlist,
        removeFromWishlist,
        clearWishlist,
        retryWishlistSync,
      }}
    >
      {children}
    </WishlistContext.Provider>
  )
}

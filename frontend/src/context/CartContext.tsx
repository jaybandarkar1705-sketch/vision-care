import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  ApiClientError,
  type ServerCartPayload,
  addCartItemApi,
  fetchServerCartApi,
  isBackendConfigured,
  removeCartItemApi,
  updateCartItemApi,
} from '../services'
import { DEMO_PRODUCTS } from '../data/productsData'
import type { DemoOrderRecord } from '../types/order'
import type { ProductVariant } from '../types/product'
import { sanitizeQuantity } from '../utils/cartPricing'
import { resolveProductImage } from '../utils/productAssets'
import { getEffectivePrice } from '../utils/productPricing'
import { useAccount } from './accountStore'
import { CartContext } from './commerceContext'
import type { AddToCartOptions, CartItem } from './commerceContext'
import {
  type CartMergeResult,
  deduplicateGuestCartItems,
  mergeCartItemsForDisplay,
  normalizeCartLineKey,
  syncGuestCartWithServer,
} from './guestSyncHelpers'

const CART_STORAGE_KEY = 'svc_cart_items'
const COUPON_STORAGE_KEY = 'svc_cart_coupon'
const DEMO_ORDER_SESSION_KEY = 'svc_latest_demo_order'
const LIVE_ORDER_SESSION_KEY = 'svc_latest_order'

function loadInitialCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    const filtered = parsed.filter((item): item is CartItem => {
      if (typeof item !== 'object' || item === null) return false
      const record = item as Record<string, unknown>
      const variant = record.variant as Record<string, unknown> | undefined
      return (
        typeof record.productId === 'string' &&
        typeof record.quantity === 'number' &&
        Number.isFinite(record.quantity) &&
        record.quantity >= 1 &&
        typeof variant === 'object' &&
        variant !== null &&
        typeof variant.name === 'string' &&
        typeof variant.hex === 'string'
      )
    })
    return deduplicateGuestCartItems(filtered).map((item) =>
      typeof item.image === 'string'
        ? { ...item, image: resolveProductImage(item.image, item.slug ?? item.productId) }
        : item,
    )
  } catch {
    return []
  }
}

function loadInitialCoupon(): string {
  try {
    return window.localStorage.getItem(COUPON_STORAGE_KEY) ?? ''
  } catch {
    return ''
  }
}

function loadInitialOrder(): DemoOrderRecord | null {
  try {
    const liveRaw = window.sessionStorage.getItem(LIVE_ORDER_SESSION_KEY)
    if (liveRaw) {
      const parsed: unknown = JSON.parse(liveRaw)
      if (typeof parsed === 'object' && parsed !== null) {
        const record = parsed as Record<string, unknown>
        if (typeof record.orderId === 'string') return parsed as DemoOrderRecord
      }
    }
    const demoRaw = window.sessionStorage.getItem(DEMO_ORDER_SESSION_KEY)
    if (!demoRaw) return null
    const parsed: unknown = JSON.parse(demoRaw)
    if (typeof parsed !== 'object' || parsed === null) return null
    const record = parsed as Record<string, unknown>
    return typeof record.orderId === 'string' && record.isDemoOrder === true
      ? (parsed as DemoOrderRecord)
      : null
  } catch {
    return null
  }
}

function getDemoCartItemMeta(productId: string): AddToCartOptions | undefined {
  const matched = DEMO_PRODUCTS.find((item) => item.id === productId)
  if (!matched) return undefined
  return {
    unitPriceInr: getEffectivePrice(matched),
    name: matched.name,
    slug: matched.slug,
    image: resolveProductImage(matched.images[0], matched.slug),
    stockCount: Math.max(1, matched.stockCount || 1),
    category: matched.category,
  }
}

function mapServerCartItems(payload: ServerCartPayload | null): CartItem[] {
  if (!payload) return []
  return payload.items.map((line) => ({
    productId: line.productId,
    variant: line.variant,
    quantity: line.quantity,
    unitPriceInr: line.unitPriceInr,
    name: line.name,
    slug: line.slug,
    image: resolveProductImage(line.image, line.slug),
    stockCount: line.stockCount,
    category: line.category,
  }))
}

/**
 * Shared cart provider persisting local items for guest/demo sessions and
 * merging + syncing cart CRUD cleanly with MongoDB when a customer authenticates.
 */
export function CartProvider({ children }: { children: ReactNode }) {
  const { isBackendAuthenticated, profile } = useAccount()
  const isCustomerAuthenticated = isBackendAuthenticated && profile.role !== 'admin'
  const sessionKey = isCustomerAuthenticated ? profile.id || profile.email : ''

  const [localItems, setLocalItems] = useState<CartItem[]>(loadInitialCart)
  const [serverCart, setServerCart] = useState<ServerCartPayload | null>(null)
  const [cartSyncError, setCartSyncError] = useState<string | null>(null)
  const [isCartSyncing, setIsCartSyncing] = useState(false)
  const [appliedCouponCode, setAppliedCouponCode] = useState<string>(loadInitialCoupon)
  const [latestDemoOrder, setLatestDemoOrder] = useState<DemoOrderRecord | null>(loadInitialOrder)
  const [syncRetryTick, setSyncRetryTick] = useState(0)

  const localItemsRef = useRef<CartItem[]>(localItems)
  const appliedCouponRef = useRef<string>(appliedCouponCode)
  const authGenerationRef = useRef(0)
  const inFlightSessionRef = useRef<string | null>(null)
  const inFlightPromiseRef = useRef<Promise<CartMergeResult> | null>(null)
  const completedSessionRef = useRef<string | null>(null)
  const wasCustomerAuthedRef = useRef(isCustomerAuthenticated)

  useEffect(() => {
    localItemsRef.current = localItems
    appliedCouponRef.current = appliedCouponCode
  }, [localItems, appliedCouponCode])

  useEffect(() => {
    try {
      if (localItems.length === 0) {
        window.localStorage.removeItem(CART_STORAGE_KEY)
      } else {
        window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(localItems))
      }
    } catch {
      // Ignore storage restrictions gracefully.
    }
  }, [localItems])

  useEffect(() => {
    try {
      if (appliedCouponCode) {
        window.localStorage.setItem(COUPON_STORAGE_KEY, appliedCouponCode)
      } else {
        window.localStorage.removeItem(COUPON_STORAGE_KEY)
      }
    } catch {
      // Ignore storage restrictions gracefully.
    }
  }, [appliedCouponCode])

  useEffect(() => {
    const backendReady = isBackendConfigured()
    if (!isCustomerAuthenticated || !backendReady) {
      if (wasCustomerAuthedRef.current && !isCustomerAuthenticated) {
        authGenerationRef.current += 1
        inFlightSessionRef.current = null
        inFlightPromiseRef.current = null
        completedSessionRef.current = null
        setServerCart(null)
        setCartSyncError(null)
        setIsCartSyncing(false)
        setLatestDemoOrder(loadInitialOrder())
      }
      wasCustomerAuthedRef.current = isCustomerAuthenticated
      return
    }
    wasCustomerAuthedRef.current = true

    if (completedSessionRef.current === sessionKey && localItemsRef.current.length === 0) {
      return
    }

    let cancelled = false
    const capturedGen = authGenerationRef.current

    let mergePromise: Promise<CartMergeResult>
    if (inFlightSessionRef.current === sessionKey && inFlightPromiseRef.current) {
      mergePromise = inFlightPromiseRef.current
    } else {
      inFlightSessionRef.current = sessionKey
      setIsCartSyncing(true)
      setCartSyncError(null)
      mergePromise = syncGuestCartWithServer(
        localItemsRef.current,
        appliedCouponRef.current,
        {
          fetchServerCart: fetchServerCartApi,
          addCartItem: addCartItemApi,
          updateCartItem: updateCartItemApi,
        },
      ).finally(() => {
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

      if (result.serverCart !== null) {
        setServerCart(result.serverCart)
      }
      setLocalItems(result.remainingGuestItems)
      setCartSyncError(result.errorMessage)
      setIsCartSyncing(false)

      if (result.errorMessage === null && result.remainingGuestItems.length === 0) {
        completedSessionRef.current = sessionKey
      }
    })

    return () => {
      cancelled = true
    }
  }, [isCustomerAuthenticated, sessionKey, syncRetryTick])

  // Re-fetch server pricing only on subsequent coupon edits after initial session merge finished.
  useEffect(() => {
    if (!isCustomerAuthenticated || !isBackendConfigured()) return
    if (inFlightPromiseRef.current !== null) return
    if (completedSessionRef.current !== sessionKey) return

    let cancelled = false
    void (async () => {
      try {
        const res = await fetchServerCartApi(appliedCouponCode || undefined)
        if (!cancelled) {
          setServerCart(res)
          setCartSyncError(null)
        }
      } catch (err) {
        if (!cancelled) {
          setCartSyncError(
            err instanceof ApiClientError ? err.message : 'Could not sync cart coupon with backend.',
          )
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [isCustomerAuthenticated, sessionKey, appliedCouponCode])

  const retryCartSync = useCallback(() => {
    if (!isCustomerAuthenticated || !isBackendConfigured()) return
    if (inFlightPromiseRef.current !== null) return
    completedSessionRef.current = null
    setSyncRetryTick((t) => t + 1)
  }, [isCustomerAuthenticated])

  const addToCart = useCallback(
    (
      productId: string,
      variant: ProductVariant,
      quantity = 1,
      maxAvailable = 99,
      options?: AddToCartOptions,
    ) => {
      const safeAdd = sanitizeQuantity(quantity, maxAvailable)

      if (isCustomerAuthenticated && isBackendConfigured()) {
        setCartSyncError(null)
        void addCartItemApi({
          productId,
          variantName: variant.name,
          variantHex: variant.hex,
          quantity: safeAdd,
        })
          .then((payload) => setServerCart(payload))
          .catch((err) => {
            setCartSyncError(
              err instanceof ApiClientError ? err.message : 'Unable to add item to server cart.',
            )
          })
        return
      }

      const fallbackMeta = getDemoCartItemMeta(productId)
      const resolvedMeta: AddToCartOptions = {
        unitPriceInr: options?.unitPriceInr ?? fallbackMeta?.unitPriceInr,
        name: options?.name ?? fallbackMeta?.name,
        slug: options?.slug ?? fallbackMeta?.slug,
        image: options?.image ?? fallbackMeta?.image,
        stockCount: options?.stockCount ?? fallbackMeta?.stockCount,
        category: options?.category ?? fallbackMeta?.category,
      }
      const normalizedImage =
        resolvedMeta.image !== undefined
          ? resolveProductImage(resolvedMeta.image, resolvedMeta.slug ?? productId)
          : undefined

      setLocalItems((prev) => {
        const targetKey = normalizeCartLineKey(productId, variant.name)
        const idx = prev.findIndex(
          (item) => normalizeCartLineKey(item.productId, item.variant.name) === targetKey,
        )
        if (idx === -1) {
          return [
            ...prev,
            {
              productId,
              variant,
              quantity: safeAdd,
              ...(resolvedMeta.unitPriceInr !== undefined
                ? { unitPriceInr: resolvedMeta.unitPriceInr }
                : {}),
              ...(resolvedMeta.name ? { name: resolvedMeta.name } : {}),
              ...(resolvedMeta.slug ? { slug: resolvedMeta.slug } : {}),
              ...(normalizedImage ? { image: normalizedImage } : {}),
              ...(resolvedMeta.stockCount !== undefined
                ? { stockCount: resolvedMeta.stockCount }
                : {}),
              ...(resolvedMeta.category ? { category: resolvedMeta.category } : {}),
            },
          ]
        }
        return prev.map((item, i) =>
          i === idx
            ? {
                ...item,
                quantity: sanitizeQuantity(item.quantity + safeAdd, maxAvailable),
                unitPriceInr: item.unitPriceInr ?? resolvedMeta.unitPriceInr,
                name: item.name ?? resolvedMeta.name,
                slug: item.slug ?? resolvedMeta.slug,
                image: item.image ?? normalizedImage,
                stockCount: item.stockCount ?? resolvedMeta.stockCount,
                category: item.category ?? resolvedMeta.category,
              }
            : item,
        )
      })
    },
    [isCustomerAuthenticated],
  )

  const updateQuantity = useCallback(
    (productId: string, variantName: string, quantity: number, maxAvailable = 99) => {
      const clamped = sanitizeQuantity(quantity, maxAvailable)
      const targetKey = normalizeCartLineKey(productId, variantName)

      if (isCustomerAuthenticated && isBackendConfigured()) {
        const isUnsyncedLocal = localItemsRef.current.some(
          (item) => normalizeCartLineKey(item.productId, item.variant.name) === targetKey,
        )
        const isOnServer = Boolean(
          serverCart?.items.some(
            (item) => normalizeCartLineKey(item.productId, item.variant.name) === targetKey,
          ),
        )
        if (isUnsyncedLocal && !isOnServer) {
          setLocalItems((prev) =>
            prev.map((item) =>
              normalizeCartLineKey(item.productId, item.variant.name) === targetKey
                ? { ...item, quantity: clamped }
                : item,
            ),
          )
          return
        }

        setCartSyncError(null)
        void updateCartItemApi(productId, { quantity: clamped, variantName })
          .then((payload) => setServerCart(payload))
          .catch((err) => {
            setCartSyncError(
              err instanceof ApiClientError ? err.message : 'Unable to update cart quantity.',
            )
          })
        return
      }

      setLocalItems((prev) =>
        prev.map((item) =>
          normalizeCartLineKey(item.productId, item.variant.name) === targetKey
            ? { ...item, quantity: clamped }
            : item,
        ),
      )
    },
    [isCustomerAuthenticated, serverCart],
  )

  const removeFromCart = useCallback(
    (productId: string, variantName: string) => {
      const targetKey = normalizeCartLineKey(productId, variantName)

      setLocalItems((prev) =>
        prev.filter(
          (item) => normalizeCartLineKey(item.productId, item.variant.name) !== targetKey,
        ),
      )

      if (isCustomerAuthenticated && isBackendConfigured()) {
        const isOnServer = Boolean(
          serverCart?.items.some(
            (item) => normalizeCartLineKey(item.productId, item.variant.name) === targetKey,
          ),
        )
        if (!isOnServer) return
        setCartSyncError(null)
        void removeCartItemApi(productId, variantName)
          .then((payload) => setServerCart(payload))
          .catch((err) => {
            setCartSyncError(
              err instanceof ApiClientError ? err.message : 'Unable to remove cart item.',
            )
          })
      }
    },
    [isCustomerAuthenticated, serverCart],
  )

  const clearCart = useCallback(() => {
    setCartSyncError(null)
    if (isCustomerAuthenticated && isBackendConfigured() && serverCart) {
      const currentLines = [...serverCart.items]
      setServerCart({
        ...serverCart,
        items: [],
        totalCount: 0,
        pricing: {
          subtotalInr: 0,
          discountInr: 0,
          shippingInr: 0,
          finalTotalInr: 0,
          appliedCouponCode: null,
          freeShippingRemainingInr: 3999,
        },
      })
      void Promise.all(
        currentLines.map((line) => removeCartItemApi(line.productId, line.variant.name)),
      ).catch(() => {})
    }
    setLocalItems([])
    setAppliedCouponCode('')
  }, [isCustomerAuthenticated, serverCart])

  const applyCoupon = useCallback((code: string) => {
    setAppliedCouponCode(code.trim().toUpperCase())
  }, [])

  const removeCoupon = useCallback(() => {
    setAppliedCouponCode('')
  }, [])

  const saveDemoOrder = useCallback((order: DemoOrderRecord) => {
    setLatestDemoOrder(order)
    try {
      if (order.isDemoOrder) {
        window.sessionStorage.removeItem(LIVE_ORDER_SESSION_KEY)
        window.sessionStorage.setItem(DEMO_ORDER_SESSION_KEY, JSON.stringify(order))
        window.dispatchEvent(new Event('svc-demo-order-updated'))
      } else {
        window.sessionStorage.setItem(LIVE_ORDER_SESSION_KEY, JSON.stringify(order))
      }
    } catch {
      // Ignore storage restrictions gracefully.
    }
  }, [])

  const items = useMemo(() => {
    if (!isCustomerAuthenticated) return localItems
    return mergeCartItemsForDisplay(mapServerCartItems(serverCart), localItems)
  }, [isCustomerAuthenticated, serverCart, localItems])

  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0)

  return (
    <CartContext.Provider
      value={{
        items,
        totalCount,
        appliedCouponCode,
        latestDemoOrder,
        cartSyncError,
        isCartSyncing,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        retryCartSync,
        applyCoupon,
        removeCoupon,
        saveDemoOrder,
      }}
    >
      {children}
    </CartContext.Provider>
  )
}

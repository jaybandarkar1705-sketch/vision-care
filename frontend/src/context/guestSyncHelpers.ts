import { ApiClientError } from '../services/apiClient.ts'
import type { ApiWishlistPayload } from '../services/accountApi.ts'
import type { ServerCartItem, ServerCartPayload } from '../services/shopApi.ts'
import { sanitizeQuantity } from '../utils/cartPricing.ts'
import type { CartItem } from './commerceContext.ts'

export function normalizeCartLineKey(productId: string, variantName: string): string {
  return `${productId.trim()}::${variantName.trim().toLowerCase()}`
}

/**
 * Collapse duplicate product + variant entries in guest storage by combining quantities.
 */
export function deduplicateGuestCartItems(items: CartItem[]): CartItem[] {
  const byKey = new Map<string, CartItem>()

  for (const item of items) {
    if (!item.productId || !item.variant?.name) continue
    const key = normalizeCartLineKey(item.productId, item.variant.name)
    const maxAvail = Math.max(1, item.stockCount ?? 99)
    const cleanQty = sanitizeQuantity(item.quantity, maxAvail)
    const existing = byKey.get(key)

    if (!existing) {
      byKey.set(key, {
        ...item,
        variant: {
          name: item.variant.name.trim(),
          hex: item.variant.hex,
        },
        quantity: cleanQty,
      })
      continue
    }

    const combinedCap = Math.max(1, existing.stockCount ?? item.stockCount ?? 99)
    byKey.set(key, {
      ...existing,
      quantity: sanitizeQuantity(existing.quantity + cleanQty, combinedCap),
      unitPriceInr: existing.unitPriceInr ?? item.unitPriceInr,
      name: existing.name ?? item.name,
      slug: existing.slug ?? item.slug,
      image: existing.image ?? item.image,
      stockCount: existing.stockCount ?? item.stockCount,
      category: existing.category ?? item.category,
    })
  }

  return Array.from(byKey.values())
}

/**
 * Merge confirmed server cart items with any still-unsynced local guest items for display
 * so items never disappear mid-transition or when an API merge fails.
 */
export function mergeCartItemsForDisplay(
  serverItems: CartItem[],
  unsyncedGuestItems: CartItem[],
): CartItem[] {
  if (unsyncedGuestItems.length === 0) return serverItems

  const merged = serverItems.map((line) => ({ ...line }))
  const indexByKey = new Map<string, number>()
  merged.forEach((line, idx) => {
    indexByKey.set(normalizeCartLineKey(line.productId, line.variant.name), idx)
  })

  for (const guest of deduplicateGuestCartItems(unsyncedGuestItems)) {
    const key = normalizeCartLineKey(guest.productId, guest.variant.name)
    const existingIdx = indexByKey.get(key)
    if (existingIdx === undefined) {
      indexByKey.set(key, merged.length)
      merged.push(guest)
      continue
    }

    const current = merged[existingIdx]
    const cap = Math.max(1, current.stockCount ?? guest.stockCount ?? 99)
    merged[existingIdx] = {
      ...current,
      quantity: sanitizeQuantity(current.quantity + guest.quantity, cap),
    }
  }

  return merged
}

export interface CartSyncDeps {
  fetchServerCart: (coupon?: string) => Promise<ServerCartPayload>
  addCartItem: (payload: {
    productId: string
    variantName: string
    variantHex: string
    quantity: number
  }) => Promise<ServerCartPayload>
  updateCartItem: (
    productId: string,
    payload: { quantity: number; variantName: string },
  ) => Promise<ServerCartPayload>
}

export interface CartMergeResult {
  serverCart: ServerCartPayload | null
  remainingGuestItems: CartItem[]
  syncedCount: number
  errorMessage: string | null
}

function readErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiClientError) return err.message
  if (err instanceof Error && err.message.trim()) return err.message
  return fallback
}

function findMatchingServerLine(
  serverCart: ServerCartPayload,
  guestItem: CartItem,
): ServerCartItem | undefined {
  const targetKey = normalizeCartLineKey(guestItem.productId, guestItem.variant.name)
  return serverCart.items.find(
    (line) => normalizeCartLineKey(line.productId, line.variant.name) === targetKey,
  )
}

/**
 * Synchronize guest local cart lines with the customer's MongoDB cart.
 * Combines quantities on matching product + variant pairs cleanly, strips each synced item
 * from the remaining list once persisted, and preserves unsynced guest items on API errors.
 */
export async function syncGuestCartWithServer(
  guestItems: CartItem[],
  couponCode: string,
  deps: CartSyncDeps,
): Promise<CartMergeResult> {
  const deduped = deduplicateGuestCartItems(guestItems)

  let latestServerCart: ServerCartPayload
  try {
    latestServerCart = await deps.fetchServerCart(couponCode || undefined)
  } catch (err) {
    return {
      serverCart: null,
      remainingGuestItems: deduped,
      syncedCount: 0,
      errorMessage:
        deduped.length > 0
          ? `${readErrorMessage(err, 'Unable to reach cart service.')} Your guest cart items remain saved locally.`
          : readErrorMessage(err, 'Could not sync cart with backend.'),
    }
  }

  if (deduped.length === 0) {
    return {
      serverCart: latestServerCart,
      remainingGuestItems: [],
      syncedCount: 0,
      errorMessage: null,
    }
  }

  const remaining: CartItem[] = []
  let syncedCount = 0
  let firstError: string | null = null

  for (const guestItem of deduped) {
    const existing = findMatchingServerLine(latestServerCart, guestItem)
    try {
      if (existing) {
        const cap = Math.max(1, existing.stockCount)
        const desiredQty = Math.min(cap, existing.quantity + guestItem.quantity)
        if (desiredQty > existing.quantity) {
          latestServerCart = await deps.updateCartItem(guestItem.productId, {
            quantity: desiredQty,
            variantName: existing.variant.name,
          })
        }
      } else {
        latestServerCart = await deps.addCartItem({
          productId: guestItem.productId,
          variantName: guestItem.variant.name,
          variantHex: guestItem.variant.hex,
          quantity: guestItem.quantity,
        })
      }
      syncedCount += 1
    } catch (err) {
      remaining.push(guestItem)
      if (!firstError) {
        firstError = readErrorMessage(err, 'Unable to merge a guest cart item with your account.')
      }
    }
  }

  return {
    serverCart: latestServerCart,
    remainingGuestItems: remaining,
    syncedCount,
    errorMessage: firstError
      ? `${firstError} Unsynced guest cart items have been preserved locally.`
      : null,
  }
}

export interface WishlistSyncDeps {
  fetchWishlist: () => Promise<ApiWishlistPayload>
  addToWishlist: (productId: string) => Promise<ApiWishlistPayload>
}

export interface WishlistMergeResult {
  wishlist: ApiWishlistPayload | null
  remainingGuestIds: string[]
  syncedCount: number
  errorMessage: string | null
}

/**
 * Synchronize guest wishlist IDs with the authenticated customer's MongoDB wishlist,
 * preserving unsynced IDs on API failure and avoiding duplicate server writes.
 */
export async function syncGuestWishlistWithServer(
  guestIds: string[],
  deps: WishlistSyncDeps,
): Promise<WishlistMergeResult> {
  const deduped = Array.from(
    new Set(guestIds.map((id) => id.trim()).filter((id) => id.length > 0)),
  )

  let latestWishlist: ApiWishlistPayload
  try {
    latestWishlist = await deps.fetchWishlist()
  } catch (err) {
    return {
      wishlist: null,
      remainingGuestIds: deduped,
      syncedCount: 0,
      errorMessage:
        deduped.length > 0
          ? `${readErrorMessage(err, 'Unable to load server wishlist.')} Saved guest items remain stored locally.`
          : readErrorMessage(err, 'Unable to sync wishlist with backend.'),
    }
  }

  if (deduped.length === 0) {
    return {
      wishlist: latestWishlist,
      remainingGuestIds: [],
      syncedCount: 0,
      errorMessage: null,
    }
  }

  const remaining: string[] = []
  let syncedCount = 0
  let firstError: string | null = null

  for (const id of deduped) {
    if (latestWishlist.productIds.includes(id)) {
      syncedCount += 1
      continue
    }
    try {
      latestWishlist = await deps.addToWishlist(id)
      syncedCount += 1
    } catch (err) {
      remaining.push(id)
      if (!firstError) {
        firstError = readErrorMessage(err, 'Unable to sync one or more wishlist frames.')
      }
    }
  }

  return {
    wishlist: latestWishlist,
    remainingGuestIds: remaining,
    syncedCount,
    errorMessage: firstError
      ? `${firstError} Unsynced wishlist frames have been preserved locally.`
      : null,
  }
}

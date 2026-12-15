import { createContext, useContext } from 'react'
import type { DemoOrderRecord } from '../types/order'
import type { Product, ProductCategory, ProductVariant } from '../types/product'

export interface WishlistContextValue {
  wishlistIds: string[]
  wishlistProducts: Product[] | null
  wishlistCount: number
  wishlistSyncError: string | null
  isWishlistSyncing: boolean
  isWishlisted: (productId: string) => boolean
  toggleWishlist: (productId: string) => void
  removeFromWishlist: (productId: string) => void
  clearWishlist: () => void
  retryWishlistSync: () => void
}

export interface CartItem {
  productId: string
  variant: ProductVariant
  quantity: number
  unitPriceInr?: number
  name?: string
  slug?: string
  image?: string
  stockCount?: number
  category?: ProductCategory
}

export interface AddToCartOptions {
  unitPriceInr?: number
  name?: string
  slug?: string
  image?: string
  stockCount?: number
  category?: ProductCategory
}

export interface CartContextValue {
  items: CartItem[]
  totalCount: number
  appliedCouponCode: string
  latestDemoOrder: DemoOrderRecord | null
  cartSyncError: string | null
  isCartSyncing: boolean
  addToCart: (
    productId: string,
    variant: ProductVariant,
    quantity?: number,
    maxAvailable?: number,
    options?: AddToCartOptions,
  ) => void
  updateQuantity: (
    productId: string,
    variantName: string,
    quantity: number,
    maxAvailable?: number,
  ) => void
  removeFromCart: (productId: string, variantName: string) => void
  clearCart: () => void
  retryCartSync: () => void
  applyCoupon: (code: string) => void
  removeCoupon: () => void
  saveDemoOrder: (order: DemoOrderRecord) => void
}

export const WishlistContext = createContext<WishlistContextValue | null>(null)
export const CartContext = createContext<CartContextValue | null>(null)

export function useWishlist(): WishlistContextValue {
  const ctx = useContext(WishlistContext)
  if (!ctx) {
    throw new Error('useWishlist must be used within a WishlistProvider')
  }
  return ctx
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext)
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider')
  }
  return ctx
}

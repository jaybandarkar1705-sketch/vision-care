import type { Product, ProductCategory, ProductVariant } from '../types/product'
import { getEffectivePrice } from './productPricing.ts'

export interface RawCartLine {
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

export interface DetailedCartLine {
  product: Product
  variant: ProductVariant
  quantity: number
  unitPriceInr: number
  lineSubtotalInr: number
}

export interface CartCalculationItem {
  product: Product
  quantity: number
}

export function resolveDetailedCartItems(
  rawItems: RawCartLine[],
  catalog: Product[],
): DetailedCartLine[] {
  const byId = new Map(catalog.map((item) => [item.id, item]))
  const resolved: DetailedCartLine[] = []

  for (const raw of rawItems) {
    const matched = byId.get(raw.productId)
    const product: Product | null =
      matched ??
      (raw.name && typeof raw.unitPriceInr === 'number'
        ? {
            id: raw.productId,
            slug: raw.slug ?? raw.productId,
            name: raw.name,
            category: raw.category ?? 'eyeglasses',
            collectionTag: 'classic',
            frameType: 'full-rim',
            priceInr: raw.unitPriceInr,
            inStock: (raw.stockCount ?? 1) > 0,
            stockCount: raw.stockCount ?? 1,
            isNewArrival: false,
            createdAt: '',
            isDemo: false,
            shortDescription: '',
            description: '',
            images: raw.image ? [raw.image] : [],
            alt: raw.name,
            variants: [raw.variant],
          }
        : null)

    if (!product) continue
    const safeQty = sanitizeQuantity(raw.quantity, Math.max(1, product.stockCount || 10))
    const unitPriceInr = getEffectivePrice(product)
    resolved.push({
      product,
      variant: raw.variant,
      quantity: safeQty,
      unitPriceInr,
      lineSubtotalInr: unitPriceInr * safeQty,
    })
  }

  return resolved
}

export interface CouponRule {
  code: string
  description: string
  type: 'percent' | 'flat'
  value: number
  minSubtotalInr: number
}

export const SHIPPING_CONFIG = {
  freeShippingThresholdInr: 3999,
  standardShippingInr: 149,
} as const

export const DEMO_COUPONS: Record<string, CouponRule> = {
  VISION10: {
    code: 'VISION10',
    description: '10% off demo order subtotal',
    type: 'percent',
    value: 10,
    minSubtotalInr: 0,
  },
  WELCOME300: {
    code: 'WELCOME300',
    description: '₹300 off demo orders of ₹2,500 or more',
    type: 'flat',
    value: 300,
    minSubtotalInr: 2500,
  },
}

export interface CartTotals {
  subtotalInr: number
  discountInr: number
  shippingInr: number
  finalTotalInr: number
  appliedCoupon: CouponRule | null
  couponError: string | null
  freeShippingRemainingInr: number
}

export function sanitizeQuantity(requested: number, maxAvailable = 99): number {
  if (!Number.isFinite(requested)) return 1
  const cap = Math.max(1, Math.floor(maxAvailable))
  return Math.min(cap, Math.max(1, Math.floor(requested)))
}

/**
 * Dynamically computes subtotal, coupon discount, shipping, and final total.
 */
export function calculateCartTotals(
  items: CartCalculationItem[],
  rawCouponCode = '',
): CartTotals {
  const subtotalInr = items.reduce((sum, entry) => {
    const unit = getEffectivePrice(entry.product)
    const qty = Math.max(0, Math.floor(entry.quantity))
    return sum + unit * qty
  }, 0)

  let appliedCoupon: CouponRule | null = null
  let couponError: string | null = null
  let discountInr = 0

  const normalizedCode = rawCouponCode.trim().toUpperCase()
  if (normalizedCode) {
    const matched = DEMO_COUPONS[normalizedCode]
    if (!matched) {
      couponError = `Coupon "${normalizedCode}" was not recognized.`
    } else if (subtotalInr < matched.minSubtotalInr) {
      couponError = `Code ${matched.code} requires a minimum subtotal of ₹${matched.minSubtotalInr.toLocaleString('en-IN')}.`
    } else {
      appliedCoupon = matched
      discountInr =
        matched.type === 'percent'
          ? Math.round((subtotalInr * matched.value) / 100)
          : Math.min(subtotalInr, matched.value)
    }
  }

  const discountedSubtotal = Math.max(0, subtotalInr - discountInr)
  const qualifiesFreeShipping =
    subtotalInr === 0 || discountedSubtotal >= SHIPPING_CONFIG.freeShippingThresholdInr

  const shippingInr = qualifiesFreeShipping ? 0 : SHIPPING_CONFIG.standardShippingInr
  const finalTotalInr = subtotalInr === 0 ? 0 : discountedSubtotal + shippingInr
  const freeShippingRemainingInr = qualifiesFreeShipping
    ? 0
    : Math.max(0, SHIPPING_CONFIG.freeShippingThresholdInr - discountedSubtotal)

  return {
    subtotalInr,
    discountInr,
    shippingInr,
    finalTotalInr,
    appliedCoupon,
    couponError,
    freeShippingRemainingInr,
  }
}

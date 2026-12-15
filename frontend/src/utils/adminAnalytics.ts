import type { CustomerOrder, OrderStatus } from '../types/account'
import type { ProductUpsertPayload } from '../types/admin'

export const ORDER_STATUS_LIST: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
]

export interface StatusSummaryItem {
  status: OrderStatus
  count: number
}

export interface DailySalesPoint {
  dateKey: string
  label: string
  revenueInr: number
  orderCount: number
}

export interface TopSellingProductRow {
  productId: string
  slug: string
  name: string
  unitsSold: number
  revenueInr: number
  image: string
}

export interface AdminOrderFilterCriteria {
  search: string
  status: 'All' | OrderStatus
  datePreset: 'all' | 'today' | '7d' | '30d' | 'custom'
  fromDate?: string
  toDate?: string
}

export type ProductFormErrors = Partial<
  Record<
    | 'name'
    | 'slug'
    | 'priceInr'
    | 'discountPriceInr'
    | 'stockCount'
    | 'description'
    | 'images'
    | 'variants',
    string
  >
>

/**
 * Compute status counts across persisted orders without fabricating values.
 */
export function computeOrderStatusBreakdown(orders: CustomerOrder[]): StatusSummaryItem[] {
  const counts = new Map<OrderStatus, number>(ORDER_STATUS_LIST.map((s) => [s, 0]))
  for (const order of orders) {
    counts.set(order.status, (counts.get(order.status) ?? 0) + 1)
  }
  return ORDER_STATUS_LIST.map((status) => ({
    status,
    count: counts.get(status) ?? 0,
  }))
}

/**
 * Group non-cancelled persisted orders chronologically by date for the real sales chart.
 */
export function computeSalesSeries(orders: CustomerOrder[], maxDays = 10): DailySalesPoint[] {
  const byDate = new Map<string, { revenueInr: number; orderCount: number }>()

  for (const order of orders) {
    if (order.status === 'Cancelled') continue
    const parsed = new Date(order.createdAt)
    if (Number.isNaN(parsed.getTime())) continue
    const key = parsed.toISOString().slice(0, 10)
    const prev = byDate.get(key) ?? { revenueInr: 0, orderCount: 0 }
    byDate.set(key, {
      revenueInr: prev.revenueInr + (Number(order.pricing?.finalTotalInr) || 0),
      orderCount: prev.orderCount + 1,
    })
  }

  return Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-maxDays)
    .map(([dateKey, agg]) => {
      const dt = new Date(`${dateKey}T00:00:00Z`)
      const label = dt.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        timeZone: 'UTC',
      })
      return {
        dateKey,
        label,
        revenueInr: agg.revenueInr,
        orderCount: agg.orderCount,
      }
    })
}

/**
 * Rank persisted SKUs across non-cancelled orders by units sold and line revenue.
 */
export function computeTopSellingProducts(
  orders: CustomerOrder[],
  limit = 5,
): TopSellingProductRow[] {
  const map = new Map<string, TopSellingProductRow>()

  for (const order of orders) {
    if (order.status === 'Cancelled') continue
    for (const item of order.items) {
      const key = item.productId || item.slug
      const existing = map.get(key)
      if (existing) {
        existing.unitsSold += Number(item.quantity) || 0
        existing.revenueInr += Number(item.lineTotalInr) || 0
      } else {
        map.set(key, {
          productId: item.productId,
          slug: item.slug,
          name: item.name,
          unitsSold: Number(item.quantity) || 0,
          revenueInr: Number(item.lineTotalInr) || 0,
          image: item.image,
        })
      }
    }
  }

  return Array.from(map.values())
    .sort((a, b) => b.unitsSold - a.unitsSold || b.revenueInr - a.revenueInr)
    .slice(0, limit)
}

/**
 * Filter admin orders by search term (orderId / customer name / email), status, and date window.
 */
export function filterAdminOrders(
  orders: CustomerOrder[],
  criteria: AdminOrderFilterCriteria,
  now = new Date(),
): CustomerOrder[] {
  const query = criteria.search.trim().toLowerCase()

  let startMs: number | null = null
  let endMs: number | null = null

  if (criteria.datePreset === 'today') {
    const start = new Date(now)
    start.setHours(0, 0, 0, 0)
    startMs = start.getTime()
  } else if (criteria.datePreset === '7d') {
    startMs = now.getTime() - 7 * 24 * 60 * 60 * 1000
  } else if (criteria.datePreset === '30d') {
    startMs = now.getTime() - 30 * 24 * 60 * 60 * 1000
  } else if (criteria.datePreset === 'custom') {
    if (criteria.fromDate) {
      const parsedFrom = new Date(`${criteria.fromDate}T00:00:00`)
      if (!Number.isNaN(parsedFrom.getTime())) startMs = parsedFrom.getTime()
    }
    if (criteria.toDate) {
      const parsedTo = new Date(`${criteria.toDate}T23:59:59.999`)
      if (!Number.isNaN(parsedTo.getTime())) endMs = parsedTo.getTime()
    }
  }

  return orders.filter((order) => {
    if (criteria.status !== 'All' && order.status !== criteria.status) {
      return false
    }

    if (query) {
      const haystack = [
        order.orderId,
        order.customer.fullName,
        order.customer.email,
        order.customer.phone,
      ]
        .join(' ')
        .toLowerCase()
      if (!haystack.includes(query)) return false
    }

    if (startMs !== null || endMs !== null) {
      const createdMs = new Date(order.createdAt).getTime()
      if (Number.isNaN(createdMs)) return false
      if (startMs !== null && createdMs < startMs) return false
      if (endMs !== null && createdMs > endMs) return false
    }

    return true
  })
}

/**
 * Validate product create/update payloads consistently with backend Flask rules.
 */
export function validateProductForm(payload: Partial<ProductUpsertPayload>): ProductFormErrors {
  const errors: ProductFormErrors = {}

  const name = (payload.name ?? '').trim()
  if (name.length < 2) {
    errors.name = 'Product name must be at least 2 characters.'
  }

  const slug = (payload.slug ?? '').trim()
  if (slug && !/^[a-z0-9-]+$/.test(slug)) {
    errors.slug = 'Slug may only contain lowercase letters, numbers, and hyphens.'
  }

  const price = Number(payload.priceInr)
  if (!Number.isInteger(price) || price <= 0) {
    errors.priceInr = 'Price must be a whole number greater than 0.'
  }

  if (payload.discountPriceInr !== undefined && payload.discountPriceInr !== null) {
    const disc = Number(payload.discountPriceInr)
    if (!Number.isInteger(disc) || disc <= 0) {
      errors.discountPriceInr = 'Discount price must be greater than 0.'
    } else if (Number.isInteger(price) && price > 0 && disc >= price) {
      errors.discountPriceInr = 'Discount price must be lower than regular price.'
    }
  }

  const stock = Number(payload.stockCount)
  if (!Number.isInteger(stock) || stock < 0) {
    errors.stockCount = 'Stock quantity must be 0 or greater.'
  }

  const description = (payload.description ?? '').trim()
  if (description.length < 10) {
    errors.description = 'Description must be at least 10 characters.'
  }

  const images = payload.images ?? []
  if (!Array.isArray(images) || images.filter((img) => img.trim().length > 0).length === 0) {
    errors.images = 'Add at least one valid product image URL or uploaded preview.'
  }

  const variants = payload.variants ?? []
  if (
    !Array.isArray(variants) ||
    variants.length === 0 ||
    variants.some(
      (v) => !v.name.trim() || !/^#[0-9a-fA-F]{3,8}$/.test(v.hex.trim()),
    )
  ) {
    errors.variants = 'At least one colour finish with name and valid hex code is required.'
  }

  return errors
}

export function hasProductFormErrors(errors: ProductFormErrors): boolean {
  return Object.values(errors).some(Boolean)
}

import type { CustomerOrder } from '../types/account'
import type {
  CustomerDetails,
  PaymentMethod,
  ShippingAddress,
} from '../types/order'
import type { ProductCategory, ProductVariant } from '../types/product'
import { apiRequest } from './apiClient.ts'

export interface ServerCartItem {
  productId: string
  slug: string
  name: string
  category: ProductCategory
  variant: ProductVariant
  unitPriceInr: number
  quantity: number
  stockCount: number
  lineTotalInr: number
  image: string
}

export interface ServerCartPayload {
  items: ServerCartItem[]
  totalCount: number
  pricing: {
    subtotalInr: number
    discountInr: number
    shippingInr: number
    finalTotalInr: number
    appliedCouponCode: string | null
    freeShippingRemainingInr: number
  }
  couponError?: string | null
}

export async function fetchServerCartApi(coupon?: string): Promise<ServerCartPayload> {
  const qs = coupon ? `?coupon=${encodeURIComponent(coupon)}` : ''
  const res = await apiRequest<{ success: boolean; cart: ServerCartPayload }>(
    `/api/cart${qs}`,
  )
  return res.cart
}

export async function addCartItemApi(payload: {
  productId: string
  variantName: string
  variantHex: string
  quantity: number
}): Promise<ServerCartPayload> {
  const res = await apiRequest<{ success: boolean; cart: ServerCartPayload }>(
    '/api/cart/items',
    {
      method: 'POST',
      body: payload,
    },
  )
  return res.cart
}

export async function updateCartItemApi(
  productId: string,
  payload: { quantity: number; variantName: string },
): Promise<ServerCartPayload> {
  const res = await apiRequest<{ success: boolean; cart: ServerCartPayload }>(
    `/api/cart/items/${encodeURIComponent(productId)}`,
    {
      method: 'PUT',
      body: payload,
    },
  )
  return res.cart
}

export async function removeCartItemApi(
  productId: string,
  variantName?: string,
): Promise<ServerCartPayload> {
  const qs = variantName ? `?variant=${encodeURIComponent(variantName)}` : ''
  const res = await apiRequest<{ success: boolean; cart: ServerCartPayload }>(
    `/api/cart/items/${encodeURIComponent(productId)}${qs}`,
    { method: 'DELETE' },
  )
  return res.cart
}

export async function createOrderApi(
  payload: {
    customer: CustomerDetails
    shippingAddress: ShippingAddress
    paymentMethod: PaymentMethod
    upiHandle?: string
    couponCode?: string
    items: Array<{ productId: string; variantName: string; variantHex: string; quantity: number }>
  },
  idempotencyKey: string,
): Promise<CustomerOrder> {
  const res = await apiRequest<{ success: boolean; order: CustomerOrder }>('/api/orders', {
    method: 'POST',
    body: payload,
    headers: {
      'Idempotency-Key': idempotencyKey,
    },
  })
  return res.order
}

export async function fetchMyOrdersApi(): Promise<CustomerOrder[]> {
  const res = await apiRequest<{ success: boolean; orders: CustomerOrder[] }>('/api/orders')
  return res.orders ?? []
}

export async function fetchMyOrderApi(orderId: string): Promise<CustomerOrder> {
  const res = await apiRequest<{ success: boolean; order: CustomerOrder }>(
    `/api/orders/${encodeURIComponent(orderId)}`,
  )
  return res.order
}

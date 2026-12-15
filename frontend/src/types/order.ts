import type { ProductCategory } from './product'

export type PaymentMethod = 'upi' | 'card' | 'cod'

export interface CustomerDetails {
  fullName: string
  email: string
  phone: string
}

export interface ShippingAddress {
  houseFlat: string
  streetArea: string
  city: string
  state: string
  pincode: string
  landmark?: string
}

export interface OrderLineItem {
  productId: string
  slug: string
  name: string
  category: ProductCategory
  variantName: string
  variantHex: string
  unitPriceInr: number
  quantity: number
  lineTotalInr: number
  image: string
}

export interface OrderPricingSummary {
  subtotalInr: number
  discountInr: number
  shippingInr: number
  finalTotalInr: number
  appliedCouponCode: string | null
}

/**
 * API-ready demo order record structured for future Flask + MongoDB integration.
 * Never holds payment card numbers or sensitive secrets.
 */
export interface DemoOrderRecord {
  id?: string
  orderId: string
  isDemoOrder: boolean
  createdAt: string
  updatedAt?: string
  status: 'demo-preview' | 'Pending' | 'Confirmed' | 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled'
  customer: CustomerDetails
  shippingAddress: ShippingAddress
  paymentMethod: PaymentMethod
  paymentStatus?: string
  upiHandle?: string
  paymentStatusNote: string
  items: OrderLineItem[]
  pricing: OrderPricingSummary
}

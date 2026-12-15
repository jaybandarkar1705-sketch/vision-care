import type { DemoOrderRecord, PaymentMethod, ShippingAddress } from './order'

export type AuthMode = 'unauthenticated' | 'authenticated' | 'demo-preview'

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled'

export interface CustomerProfile {
  id: string
  fullName: string
  email: string
  phone: string
  role?: 'customer' | 'admin'
  status?: string
  isDemo: boolean
}

export interface SavedAddress extends ShippingAddress {
  id: string
  label: string
  recipientName: string
  phone: string
  isDefault: boolean
}

export interface OrderTimelineStep {
  status: OrderStatus
  note: string
  timestamp?: string
}

export interface CustomerOrder extends Omit<DemoOrderRecord, 'status' | 'isDemoOrder'> {
  isDemoOrder: boolean
  isSampleData: boolean
  status: OrderStatus
  paymentMethod: PaymentMethod
  paymentStatus?: string
  timeline: OrderTimelineStep[]
}

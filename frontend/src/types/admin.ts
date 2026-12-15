import type { CustomerOrder } from './account'
import type {
  ProductCategory,
  ProductCollectionTag,
  ProductSpecification,
  ProductVariant,
  FrameType,
} from './product'

export interface AdminMetrics {
  totalProducts: number
  totalOrders: number
  totalCustomers: number
  lowStockProducts: number
  outOfStockProducts: number
  nonCancelledOrderTotalInr: number
}

export interface AdminDashboardResponse {
  success: boolean
  metrics: AdminMetrics
  recentOrders: CustomerOrder[]
}

export interface AdminCustomerRecord {
  id: string
  fullName: string
  email: string
  phone: string
  role: 'customer' | 'admin'
  status: string
  createdAt: string
  updatedAt: string
  orderCount: number
}

export interface ProductUpsertPayload {
  name: string
  slug?: string
  category: ProductCategory
  collectionTag: ProductCollectionTag
  frameType: FrameType
  priceInr: number
  discountPriceInr?: number | null
  stockCount: number
  expectedVersion?: number
  expectedStockCount?: number
  stockDelta?: number
  inStock: boolean
  status?: 'active' | 'archived'
  featured: boolean
  isNewArrival: boolean
  frameMaterial?: string | null
  shortDescription?: string
  description: string
  images: string[]
  alt?: string
  variants: ProductVariant[]
  specifications?: ProductSpecification[]
}

export type ProductCategory = 'eyeglasses' | 'sunglasses' | 'premium-glasses'

export type FrameType = 'full-rim' | 'semi-rimless' | 'round' | 'square' | 'aviator'

export type ProductCollectionTag = 'classic' | 'minimal' | 'premium-frames'

export type ProductSortOption = 'newest' | 'price-asc' | 'price-desc'

export type PriceRangeFilter = 'all' | 'under-3500' | '3500-4999' | '5000-plus'

export interface ProductVariant {
  name: string
  hex: string
}

export interface ProductSpecification {
  label: string
  value: string
}

export interface Product {
  id: string
  slug: string
  name: string
  category: ProductCategory
  collectionTag: ProductCollectionTag
  frameType: FrameType
  priceInr: number
  discountPriceInr?: number
  inStock: boolean
  stockCount: number
  status?: 'active' | 'archived' | string
  version?: number
  featured?: boolean
  isNewArrival: boolean
  createdAt: string
  updatedAt?: string
  isDemo?: boolean
  frameMaterial?: string | null
  shortDescription: string
  description: string
  images: string[]
  rawImages?: string[]
  alt: string
  variants: ProductVariant[]
  /** Only populated once client-confirmed specifications are provided */
  specifications?: ProductSpecification[]
}

export interface ProductFilterState {
  search: string
  category: 'all' | ProductCategory
  priceRange: PriceRangeFilter
  frameType: 'all' | FrameType
  inStockOnly: boolean
  sortBy: ProductSortOption
}

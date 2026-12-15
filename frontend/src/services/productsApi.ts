import type { Product, ProductFilterState } from '../types/product'
import { normalizeAdminProduct, normalizeApiProduct } from '../utils/productAssets'
import { apiRequest } from './apiClient.ts'

export interface ProductsListResponse {
  success: boolean
  products: Product[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export interface ProductsQueryParams extends Partial<ProductFilterState> {
  page?: number
  limit?: number
  status?: 'all' | 'active' | 'archived'
}

export async function fetchProducts(
  filters: ProductsQueryParams = {},
): Promise<ProductsListResponse> {
  const params = new URLSearchParams()
  if (filters.search?.trim()) params.set('search', filters.search.trim())
  if (filters.category && filters.category !== 'all') params.set('category', filters.category)
  if (filters.frameType && filters.frameType !== 'all') params.set('frameType', filters.frameType)
  if (filters.priceRange && filters.priceRange !== 'all') params.set('priceRange', filters.priceRange)
  if (filters.inStockOnly) params.set('inStockOnly', 'true')
  if (filters.sortBy) params.set('sortBy', filters.sortBy)
  if (filters.page && filters.page > 0) params.set('page', String(filters.page))
  if (filters.limit && filters.limit > 0) params.set('limit', String(filters.limit))

  const qs = params.toString()
  const res = await apiRequest<ProductsListResponse>(
    qs ? `/api/products?${qs}` : '/api/products',
    { method: 'GET', skipAuthRefresh: true },
  )

  return {
    ...res,
    products: (res.products ?? []).map(normalizeApiProduct),
  }
}

export async function fetchAdminProductsApi(
  filters: ProductsQueryParams = {},
): Promise<ProductsListResponse> {
  const params = new URLSearchParams()
  if (filters.search?.trim()) params.set('search', filters.search.trim())
  if (filters.category && filters.category !== 'all') params.set('category', filters.category)
  if (filters.frameType && filters.frameType !== 'all') params.set('frameType', filters.frameType)
  if (filters.priceRange && filters.priceRange !== 'all') params.set('priceRange', filters.priceRange)
  if (filters.status && filters.status !== 'all') params.set('status', filters.status)
  if (filters.inStockOnly) params.set('inStockOnly', 'true')
  if (filters.sortBy) params.set('sortBy', filters.sortBy)
  if (filters.page && filters.page > 0) params.set('page', String(filters.page))
  if (filters.limit && filters.limit > 0) params.set('limit', String(filters.limit))

  const qs = params.toString()
  const res = await apiRequest<ProductsListResponse>(
    qs ? `/api/admin/products?${qs}` : '/api/admin/products',
  )

  return {
    ...res,
    products: (res.products ?? []).map(normalizeAdminProduct),
  }
}

export async function fetchProductByIdOrSlug(identifier: string): Promise<Product> {
  const res = await apiRequest<{ success: boolean; product: Product }>(
    `/api/products/${encodeURIComponent(identifier)}`,
    { method: 'GET', skipAuthRefresh: true },
  )
  return normalizeApiProduct(res.product)
}

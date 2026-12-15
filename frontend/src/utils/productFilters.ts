import { getEffectivePrice } from './productPricing.ts'
import type {
  PriceRangeFilter,
  Product,
  ProductCategory,
  ProductFilterState,
} from '../types/product'

export const DEFAULT_PRODUCT_FILTERS: ProductFilterState = {
  search: '',
  category: 'all',
  priceRange: 'all',
  frameType: 'all',
  inStockOnly: false,
  sortBy: 'newest',
}

function matchesPriceRange(price: number, range: PriceRangeFilter): boolean {
  if (range === 'under-3500') return price < 3500
  if (range === '3500-4999') return price >= 3500 && price <= 4999
  if (range === '5000-plus') return price >= 5000
  return true
}

function safeTimestamp(iso: string | undefined): number {
  if (!iso) return 0
  const ts = new Date(iso).getTime()
  return Number.isFinite(ts) ? ts : 0
}

/**
 * Pure filtering and sorting pipeline shared by listing pages and unit tests.
 */
export function filterAndSortProducts(
  products: Product[],
  filters: ProductFilterState,
): Product[] {
  const query = filters.search.trim().toLowerCase()
  const filterCat = filters.category.trim().toLowerCase()
  const filterFrame = filters.frameType.trim().toLowerCase()

  const filtered = products.filter((product) => {
    const prodCat = String(product.category ?? '').trim().toLowerCase()
    const prodFrame = String(product.frameType ?? '').trim().toLowerCase()

    if (filterCat !== 'all' && prodCat !== filterCat) {
      return false
    }
    if (filterFrame !== 'all' && prodFrame !== filterFrame) {
      return false
    }
    if (filters.inStockOnly && !product.inStock) {
      return false
    }

    const effectivePrice = getEffectivePrice(product)
    if (!matchesPriceRange(effectivePrice, filters.priceRange)) {
      return false
    }

    if (query) {
      const haystack = `${product.name} ${product.shortDescription} ${prodFrame} ${prodCat}`.toLowerCase()
      if (!haystack.includes(query)) {
        return false
      }
    }

    return true
  })

  return [...filtered].sort((a, b) => {
    if (filters.sortBy === 'price-asc') {
      return getEffectivePrice(a) - getEffectivePrice(b)
    }
    if (filters.sortBy === 'price-desc') {
      return getEffectivePrice(b) - getEffectivePrice(a)
    }
    // newest
    return safeTimestamp(b.createdAt) - safeTimestamp(a.createdAt)
  })
}

export function countActiveFilters(
  filters: ProductFilterState,
  lockedCategory?: ProductCategory,
): number {
  let count = 0
  if (filters.search.trim()) count += 1
  if (!lockedCategory && filters.category !== 'all') count += 1
  if (filters.priceRange !== 'all') count += 1
  if (filters.frameType !== 'all') count += 1
  if (filters.inStockOnly) count += 1
  return count
}

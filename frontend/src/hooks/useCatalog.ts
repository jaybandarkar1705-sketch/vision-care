import { useCallback, useEffect, useState } from 'react'
import { DEMO_PRODUCTS } from '../data/productsData'
import {
  ApiClientError,
  type ProductsQueryParams,
  fetchProductByIdOrSlug,
  fetchProducts,
  isBackendConfigured,
} from '../services'
import type { Product } from '../types/product'

export interface CatalogState {
  products: Product[]
  isLoading: boolean
  error: string | null
  isDemoCatalog: boolean
  reload: () => void
}

const MAX_CATALOG_PAGES = 20

/**
 * Fetch all catalog pages from `/api/products` so collections beyond page 1 (24 items)
 * are never silently truncated.
 */
export async function fetchAllCatalogProducts(
  fetcher: (params?: ProductsQueryParams) => ReturnType<typeof fetchProducts> = fetchProducts,
): Promise<Product[]> {
  const allProducts: Product[] = []
  const firstPage = await fetcher({ page: 1, limit: 50 })
  allProducts.push(...firstPage.products)

  const totalPages = Math.min(MAX_CATALOG_PAGES, Math.max(1, firstPage.pagination?.totalPages ?? 1))
  for (let page = 2; page <= totalPages; page += 1) {
    const nextPage = await fetcher({ page, limit: 50 })
    allProducts.push(...nextPage.products)
  }

  return allProducts
}

/**
 * Provides MongoDB catalog via Flask `/api/products` when `VITE_API_BASE_URL` is configured,
 * or explicitly labeled Demo Inventory when no backend URL is set.
 * Never falls back silently to demo products if a live API request fails.
 */
export function useCatalogProducts(): CatalogState {
  const configured = isBackendConfigured()
  const [products, setProducts] = useState<Product[]>(() =>
    configured ? [] : DEMO_PRODUCTS,
  )
  const [isLoading, setIsLoading] = useState<boolean>(configured)
  const [error, setError] = useState<string | null>(null)
  const [reloadTick, setReloadTick] = useState(0)

  const reload = useCallback(() => {
    setReloadTick((prev) => prev + 1)
  }, [])

  useEffect(() => {
    if (!configured) return

    let cancelled = false
    void (async () => {
      setIsLoading(true)
      setError(null)
      try {
        const fetched = await fetchAllCatalogProducts()
        if (!cancelled) {
          setProducts(fetched)
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ApiClientError
              ? err.message
              : 'Unable to fetch products from backend API.',
          )
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [configured, reloadTick])

  return {
    products,
    isLoading,
    error,
    isDemoCatalog: !configured,
    reload,
  }
}

export interface ProductDetailState {
  product: Product | null
  relatedProducts: Product[]
  isLoading: boolean
  error: string | null
  isNotFound: boolean
  reload: () => void
}

/**
 * Fetch a single product detail by slug/ID from Flask `/api/products/:id` when configured,
 * or from Demo Inventory when backend URL is unset.
 */
export function useProductDetail(slugOrId: string | undefined): ProductDetailState {
  const configured = isBackendConfigured()
  const [product, setProduct] = useState<Product | null>(() =>
    configured ? null : DEMO_PRODUCTS.find((item) => item.slug === slugOrId) ?? null,
  )
  const [relatedProducts, setRelatedProducts] = useState<Product[]>(() => {
    if (configured) return []
    const local = DEMO_PRODUCTS.find((item) => item.slug === slugOrId)
    if (!local) return []
    return DEMO_PRODUCTS.filter(
      (item) => item.id !== local.id && item.category === local.category,
    ).slice(0, 3)
  })
  const [isLoading, setIsLoading] = useState<boolean>(configured)
  const [error, setError] = useState<string | null>(null)
  const [isNotFound, setIsNotFound] = useState<boolean>(() =>
    configured ? false : !DEMO_PRODUCTS.some((item) => item.slug === slugOrId),
  )
  const [reloadTick, setReloadTick] = useState(0)

  const reload = useCallback(() => {
    setReloadTick((prev) => prev + 1)
  }, [])

  useEffect(() => {
    if (!configured || !slugOrId) return

    let cancelled = false
    void (async () => {
      setIsLoading(true)
      setError(null)
      setIsNotFound(false)
      try {
        const fetched = await fetchProductByIdOrSlug(slugOrId)
        if (cancelled) return
        setProduct(fetched)

        try {
          const siblingRes = await fetchProducts({ category: fetched.category })
          if (!cancelled) {
            setRelatedProducts(
              siblingRes.products
                .filter((item) => item.id !== fetched.id)
                .slice(0, 3),
            )
          }
        } catch {
          if (!cancelled) setRelatedProducts([])
        }
      } catch (err) {
        if (cancelled) return
        if (err instanceof ApiClientError && err.status === 404) {
          setIsNotFound(true)
          setProduct(null)
        } else {
          setError(
            err instanceof ApiClientError
              ? err.message
              : 'Unable to load product details from backend API.',
          )
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [configured, slugOrId, reloadTick])

  return {
    product,
    relatedProducts,
    isLoading,
    error,
    isNotFound,
    reload,
  }
}

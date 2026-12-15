import type { ProductCategory } from '../types/product'

export const PRODUCT_CATEGORY_LABELS: Record<ProductCategory, string> = {
  eyeglasses: 'Eyeglasses',
  sunglasses: 'Sunglasses',
  'premium-glasses': 'Premium Glasses',
}

export const PRODUCT_CATEGORY_PATHS: Record<ProductCategory, string> = {
  eyeglasses: '/eyeglasses',
  sunglasses: '/sunglasses',
  'premium-glasses': '/premium-glasses',
}

/**
 * Normalize raw API or user-supplied category values into canonical storefront keys.
 */
export function normalizeProductCategory(raw: unknown): ProductCategory {
  const cleaned = typeof raw === 'string' ? raw.trim().toLowerCase() : ''
  if (cleaned === 'sunglasses' || cleaned === 'sunglass' || cleaned === 'sunwear') {
    return 'sunglasses'
  }
  if (
    cleaned === 'premium-glasses' ||
    cleaned === 'premium glasses' ||
    cleaned === 'premium_glasses' ||
    cleaned === 'premium'
  ) {
    return 'premium-glasses'
  }
  return 'eyeglasses'
}

/**
 * Resolve human-readable display label for a normalized or raw product category.
 */
export function getProductCategoryLabel(category: ProductCategory | string | undefined): string {
  return PRODUCT_CATEGORY_LABELS[normalizeProductCategory(category)]
}

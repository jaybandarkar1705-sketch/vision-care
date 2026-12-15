import { DEMO_PRODUCTS } from '../data/productsData'
import type { Product } from '../types/product'
import { resolveProductImages } from './productAssets'

export const FEATURED_SHOWCASE_SLUGS = [
  'royal-titanium',
  'classic-black',
  'aviator-pro',
  'signature-luxe',
  'aurelia-matte-navy-optical',
  'kairo-brushed-gold-round',
  'verona-deep-navy-sunglasses',
  'solstice-havana-tortoise-sun',
] as const

export const FEATURED_RATING_BY_SLUG: Record<string, string> = {
  'royal-titanium': '4.9',
  'classic-black': '4.8',
  'aviator-pro': '4.8',
  'signature-luxe': '4.9',
  'executive-gold': '4.9',
  'elite-carbon': '4.9',
  'aurelia-matte-navy-optical': '4.8',
  'kairo-brushed-gold-round': '4.9',
  'verona-deep-navy-sunglasses': '4.7',
  'solstice-havana-tortoise-sun': '4.8',
}

/**
 * Select the 4 homepage featured products cleanly from the active product catalog.
 * Only falls back to DEMO_PRODUCTS when explicitly requested (offline/demo catalog mode),
 * never masking a live API failure or empty live database.
 */
export function selectFeaturedShowcaseProducts(
  catalogProducts: Product[],
  demoProducts: Product[] = DEMO_PRODUCTS,
  limit = 4,
  options?: { allowDemoFallback?: boolean },
): Product[] {
  const allowDemoFallback = options?.allowDemoFallback ?? false

  if (catalogProducts.length > 0) {
    const bySlug = new Map(catalogProducts.map((product) => [product.slug, product]))
    const picked: Product[] = []
    const seenIds = new Set<string>()

    for (const slug of FEATURED_SHOWCASE_SLUGS) {
      const match = bySlug.get(slug)
      if (match && !seenIds.has(match.id)) {
        seenIds.add(match.id)
        picked.push(match)
      }
    }

    for (const item of catalogProducts) {
      if (picked.length >= limit) break
      if (item.featured && !seenIds.has(item.id)) {
        seenIds.add(item.id)
        picked.push(item)
      }
    }

    for (const item of catalogProducts) {
      if (picked.length >= limit) break
      if (!seenIds.has(item.id)) {
        seenIds.add(item.id)
        picked.push(item)
      }
    }

    return picked.slice(0, limit)
  }

  if (!allowDemoFallback) {
    return []
  }

  const demoBySlug = new Map(demoProducts.map((product) => [product.slug, product]))
  const fallback: Product[] = []

  for (const slug of FEATURED_SHOWCASE_SLUGS) {
    const match = demoBySlug.get(slug)
    if (match) {
      fallback.push({
        ...match,
        images: resolveProductImages(match.images, match.slug),
      })
    }
  }

  return fallback.slice(0, limit)
}

import type { SyntheticEvent } from 'react'
import catEyeglassesImg from '../assets/eyewear/cat-eyeglasses.jpg'
import catSunglassesImg from '../assets/eyewear/cat-sunglasses.jpg'
import gallery02Img from '../assets/eyewear/gallery/gallery-02-gold-teal-sun.jpg'
import gallery03Img from '../assets/eyewear/gallery/gallery-03-optical-boutique-wall.jpg'
import gallery04Img from '../assets/eyewear/gallery/gallery-04-evening-optical.jpg'
import gallery05Img from '../assets/eyewear/gallery/gallery-05-crystal-sun.jpg'
import gallery06Img from '../assets/eyewear/gallery/gallery-06-crystal-optical-portrait.jpg'
import gallery07Img from '../assets/eyewear/gallery/gallery-07-tortoise-bridge-sun.jpg'
import gallery11Img from '../assets/eyewear/gallery/gallery-11-gunmetal-semirimless.jpg'
import gallery13Img from '../assets/eyewear/gallery/gallery-13-coastal-wayfarer.jpg'
import gallery14Img from '../assets/eyewear/gallery/gallery-14-cafe-crystal-sun.jpg'
import galleryOpticalStoneImg from '../assets/eyewear/gallery-optical-stone.jpg'
import galleryTitaniumOakImg from '../assets/eyewear/gallery-titanium-oak.jpg'
import heroBlackOpticalImg from '../assets/eyewear/hero-black-optical.jpg'
import heroClearOpticalImg from '../assets/eyewear/hero-clear-optical.jpg'
import heroTortoiseSunglassesImg from '../assets/eyewear/hero-tortoise-sunglasses.jpg'
import prodNavySunglassesImg from '../assets/eyewear/prod-navy-sunglasses.jpg'
import prodRoundTitaniumImg from '../assets/eyewear/prod-round-titanium.jpg'
import prodAviatorProImg from '../assets/eyewear/products/prod-aviator-pro.jpg'
import prodEliteCarbonImg from '../assets/eyewear/products/prod-elite-carbon.jpg'
import prodExecutiveGoldImg from '../assets/eyewear/products/prod-executive-gold.jpg'
import prodSportEdgeImg from '../assets/eyewear/products/prod-sport-edge.jpg'
import prodUrbanSquareImg from '../assets/eyewear/products/prod-urban-square.jpg'
import { DEMO_PRODUCTS } from '../data/productsData'
import type {
  FrameType,
  Product,
  ProductCollectionTag,
} from '../types/product'
import {
  normalizeAssetSlug,
  parseAssetImageUri,
  type ParsedAssetImageUri,
  resolveAssetReferenceWithMap,
  resolveFallbackFromMap,
} from './assetUri.ts'
import {
  PRODUCT_CATEGORY_LABELS,
  PRODUCT_CATEGORY_PATHS,
  getProductCategoryLabel,
  normalizeProductCategory,
} from './productCategory.ts'

export {
  PRODUCT_CATEGORY_LABELS,
  PRODUCT_CATEGORY_PATHS,
  getProductCategoryLabel,
  normalizeProductCategory,
  parseAssetImageUri,
  type ParsedAssetImageUri,
}

const CLIENT_DEMO_ASSET_MAP: Record<string, string[]> = {
  'classic-black': [heroBlackOpticalImg, gallery04Img],
  'urban-square': [prodUrbanSquareImg, catEyeglassesImg],
  'slim-metal': [gallery11Img, prodRoundTitaniumImg],
  'clear-frame': [heroClearOpticalImg, gallery06Img],
  'aviator-pro': [prodAviatorProImg, gallery07Img],
  'urban-shades': [heroTortoiseSunglassesImg, prodNavySunglassesImg],
  'retro-round': [gallery02Img, gallery05Img],
  'sport-edge': [prodSportEdgeImg, gallery13Img],
  'royal-titanium': [galleryTitaniumOakImg, prodRoundTitaniumImg],
  'executive-gold': [prodExecutiveGoldImg, gallery03Img],
  'elite-carbon': [prodEliteCarbonImg, catSunglassesImg],
  'signature-luxe': [galleryOpticalStoneImg, gallery14Img],
}

const SLUG_IMAGES_MAP = new Map<string, string[]>([
  ...DEMO_PRODUCTS.map((product) => [normalizeAssetSlug(product.slug), product.images] as const),
  ...Object.entries(CLIENT_DEMO_ASSET_MAP).map(
    ([slug, urls]) => [normalizeAssetSlug(slug), urls] as const,
  ),
])

export const DEFAULT_FALLBACK_IMAGE = DEMO_PRODUCTS[0]?.images[0] ?? ''

export function getFallbackProductImage(slug: string, index = 0): string {
  return resolveFallbackFromMap(slug, index, SLUG_IMAGES_MAP, DEFAULT_FALLBACK_IMAGE)
}

/**
 * Resolve seeded `asset://<slug>/<index>` keys returned by MongoDB into local bundled
 * eyewear photographs while preserving safe HTTP(S)/raster data URLs and falling back safely.
 */
export function resolveProductImages(images: string[], slug: string): string[] {
  if (!Array.isArray(images) || images.length === 0) {
    return (
      SLUG_IMAGES_MAP.get(normalizeAssetSlug(slug)) ??
      (DEFAULT_FALLBACK_IMAGE ? [DEFAULT_FALLBACK_IMAGE] : [])
    )
  }

  return images.map((entry, idx) =>
    resolveAssetReferenceWithMap(entry, slug, idx, SLUG_IMAGES_MAP, DEFAULT_FALLBACK_IMAGE),
  )
}

/**
 * Resolve a single cart or order item image via `resolveProductImages`, guaranteeing a safe fallback.
 */
export function resolveProductImage(image: string | null | undefined, slug: string): string {
  const candidates = typeof image === 'string' && image.trim().length > 0 ? [image] : []
  return resolveProductImages(candidates, slug)[0] ?? DEFAULT_FALLBACK_IMAGE
}

/**
 * Runtime image error handler that applies a bundled fallback once without triggering infinite loops.
 */
export function handleProductImageError(
  event: SyntheticEvent<HTMLImageElement>,
  slug: string,
): boolean {
  const img = event.currentTarget
  if (img.dataset.svcFallbackApplied === '1') return false
  const fallback = getFallbackProductImage(slug, 0)
  img.dataset.svcFallbackApplied = '1'
  if (fallback && img.src !== fallback) {
    img.src = fallback
    return true
  }
  return false
}

const KNOWN_FRAME_TYPES = new Set<FrameType>([
  'full-rim',
  'semi-rimless',
  'round',
  'square',
  'aviator',
])
const KNOWN_COLLECTION_TAGS = new Set<ProductCollectionTag>([
  'classic',
  'minimal',
  'premium-frames',
])

function normalizeProductInternal(
  product: Product,
  preserveDemoFlag: boolean,
): Product {
  const rawImages = Array.isArray(product.images) ? [...product.images] : []
  const rawFrameType =
    typeof product.frameType === 'string' ? product.frameType.trim().toLowerCase() : ''
  const rawTag =
    typeof product.collectionTag === 'string' ? product.collectionTag.trim().toLowerCase() : ''
  const stockCount = Number.isFinite(Number(product.stockCount))
    ? Math.max(0, Number(product.stockCount))
    : 0
  const rawStatus =
    typeof product.status === 'string' && product.status.trim()
      ? product.status.trim().toLowerCase()
      : 'active'
  const variants =
    Array.isArray(product.variants) && product.variants.length > 0
      ? product.variants
      : [{ name: 'Classic Finish', hex: '#101B2D' }]

  return {
    ...product,
    category: normalizeProductCategory(product.category),
    frameType: KNOWN_FRAME_TYPES.has(rawFrameType as FrameType)
      ? (rawFrameType as FrameType)
      : 'full-rim',
    collectionTag: KNOWN_COLLECTION_TAGS.has(rawTag as ProductCollectionTag)
      ? (rawTag as ProductCollectionTag)
      : 'classic',
    stockCount,
    inStock: Boolean(product.inStock) && stockCount > 0,
    status: rawStatus,
    variants,
    createdAt: product.createdAt || product.updatedAt || '',
    isDemo: preserveDemoFlag ? Boolean(product.isDemo) : false,
    rawImages,
    images: resolveProductImages(rawImages, product.slug),
  }
}

export function normalizeApiProduct(product: Product): Product {
  return normalizeProductInternal(product, false)
}

export function normalizeAdminProduct(product: Product): Product {
  return normalizeProductInternal(product, true)
}

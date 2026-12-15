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
  ...DEMO_PRODUCTS.map((product) => [product.slug, product.images] as const),
  ...Object.entries(CLIENT_DEMO_ASSET_MAP),
])

export const DEFAULT_FALLBACK_IMAGE = DEMO_PRODUCTS[0]?.images[0] ?? ''
const ASSET_IMAGE_URI_PATTERN = /^asset:\/\/([a-z0-9]+(?:-[a-z0-9]+)*)\/([1-9]\d{0,2})$/
const RASTER_DATA_URL_PREFIX = /^data:image\/(?:jpeg|jpg|png|webp);base64,/i
const BASE64_BODY_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/

export interface ParsedAssetImageUri {
  assetSlug: string
  imageIndex: number
}

export function getFallbackProductImage(slug: string, index = 0): string {
  const safeIndex = Number.isFinite(index) && index >= 0 ? Math.trunc(index) : 0
  const fallbackSet = SLUG_IMAGES_MAP.get(slug)
  if (fallbackSet && fallbackSet.length > 0) {
    return fallbackSet[safeIndex % fallbackSet.length]
  }
  return DEFAULT_FALLBACK_IMAGE
}

function isSafeRenderableImageUrl(trimmed: string): boolean {
  if (!trimmed || /[\r\n\0]/.test(trimmed)) return false

  if (RASTER_DATA_URL_PREFIX.test(trimmed)) {
    const commaIdx = trimmed.indexOf(',')
    const payload = trimmed.slice(commaIdx + 1).replace(/\s+/g, '')
    return payload.length > 0 && BASE64_BODY_PATTERN.test(payload)
  }

  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//')
  }

  try {
    const parsed = new URL(trimmed)
    return (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      parsed.hostname.length > 0
    )
  } catch {
    return false
  }
}

/**
 * Parse canonical `asset://<slug>/<1-based-index>` references into target asset slug and 0-based index.
 */
export function parseAssetImageUri(entry: string): ParsedAssetImageUri | null {
  const match = ASSET_IMAGE_URI_PATTERN.exec(entry.trim())
  if (!match) return null
  const [, assetSlug, oneBasedIndex] = match
  const parsed = Number.parseInt(oneBasedIndex, 10)
  if (!Number.isFinite(parsed) || parsed < 1) return null
  return {
    assetSlug,
    imageIndex: parsed - 1,
  }
}

function resolveAssetEntry(entry: unknown, fallbackSlug: string, fallbackIdx: number): string {
  if (typeof entry !== 'string') {
    return getFallbackProductImage(fallbackSlug, fallbackIdx)
  }

  const trimmed = entry.trim()
  if (!trimmed) {
    return getFallbackProductImage(fallbackSlug, fallbackIdx)
  }

  if (trimmed.startsWith('asset://')) {
    const parsed = parseAssetImageUri(trimmed)
    if (parsed) {
      const targetSet = SLUG_IMAGES_MAP.get(parsed.assetSlug) ?? SLUG_IMAGES_MAP.get(fallbackSlug)
      if (targetSet && targetSet.length > 0) {
        return targetSet[parsed.imageIndex % targetSet.length]
      }
      return DEFAULT_FALLBACK_IMAGE
    }
    return getFallbackProductImage(fallbackSlug, fallbackIdx)
  }

  if (isSafeRenderableImageUrl(trimmed)) {
    return trimmed
  }

  return getFallbackProductImage(fallbackSlug, fallbackIdx)
}

/**
 * Resolve seeded `asset://<slug>/<index>` keys returned by MongoDB into local bundled
 * eyewear photographs while preserving safe HTTP(S)/raster data URLs and falling back safely.
 */
export function resolveProductImages(images: string[], slug: string): string[] {
  if (!Array.isArray(images) || images.length === 0) {
    return SLUG_IMAGES_MAP.get(slug) ?? (DEFAULT_FALLBACK_IMAGE ? [DEFAULT_FALLBACK_IMAGE] : [])
  }

  return images.map((entry, idx) => resolveAssetEntry(entry, slug, idx))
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
): void {
  const img = event.currentTarget
  if (img.dataset.svcFallbackApplied === '1') return
  const fallback = getFallbackProductImage(slug, 0)
  img.dataset.svcFallbackApplied = '1'
  if (fallback && img.src !== fallback) {
    img.src = fallback
  }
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

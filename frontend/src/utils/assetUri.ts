export const EXPECTED_CATALOG_ASSET_SLUGS = [
  'classic-black',
  'urban-square',
  'slim-metal',
  'clear-frame',
  'aviator-pro',
  'urban-shades',
  'retro-round',
  'sport-edge',
  'royal-titanium',
  'executive-gold',
  'elite-carbon',
  'signature-luxe',
] as const

const ASSET_PATH_PATTERN = /^([a-z0-9]+(?:-[a-z0-9]+)*)\/([1-9]\d{0,2})$/i
const RASTER_DATA_URL_PREFIX = /^data:image\/(?:jpeg|jpg|png|webp);base64,/i
const BASE64_BODY_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/

export interface ParsedAssetImageUri {
  assetSlug: string
  imageIndex: number
}

export function normalizeAssetSlug(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().toLowerCase() : ''
}

export function isSafeRenderableImageUrl(trimmed: string): boolean {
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
 * Parse canonical `asset://<slug>/<1-based-index>` references into a lowercase asset slug and 0-based index.
 */
export function parseAssetImageUri(entry: string): ParsedAssetImageUri | null {
  const trimmed = entry.trim()
  if (trimmed.slice(0, 8).toLowerCase() !== 'asset://') return null
  const match = ASSET_PATH_PATTERN.exec(trimmed.slice(8))
  if (!match) return null
  const [, rawSlug, oneBasedIndex] = match
  const parsed = Number.parseInt(oneBasedIndex, 10)
  if (!Number.isFinite(parsed) || parsed < 1) return null
  return {
    assetSlug: normalizeAssetSlug(rawSlug),
    imageIndex: parsed - 1,
  }
}

export function resolveFallbackFromMap(
  slug: string,
  index: number,
  slugImagesMap: ReadonlyMap<string, readonly string[]>,
  defaultFallback: string,
): string {
  const safeIndex = Number.isFinite(index) && index >= 0 ? Math.trunc(index) : 0
  const fallbackSet = slugImagesMap.get(normalizeAssetSlug(slug))
  if (fallbackSet && fallbackSet.length > 0) {
    return fallbackSet[safeIndex % fallbackSet.length]
  }
  return defaultFallback
}

export function resolveAssetReferenceWithMap(
  entry: unknown,
  fallbackSlug: string,
  fallbackIdx: number,
  slugImagesMap: ReadonlyMap<string, readonly string[]>,
  defaultFallback: string,
): string {
  if (typeof entry !== 'string') {
    return resolveFallbackFromMap(fallbackSlug, fallbackIdx, slugImagesMap, defaultFallback)
  }

  const trimmed = entry.trim()
  if (!trimmed) {
    return resolveFallbackFromMap(fallbackSlug, fallbackIdx, slugImagesMap, defaultFallback)
  }

  if (trimmed.slice(0, 8).toLowerCase() === 'asset://') {
    const parsed = parseAssetImageUri(trimmed)
    if (parsed) {
      const targetSet =
        slugImagesMap.get(parsed.assetSlug) ??
        slugImagesMap.get(normalizeAssetSlug(fallbackSlug))
      if (targetSet && targetSet.length > 0) {
        return targetSet[parsed.imageIndex % targetSet.length]
      }
      return defaultFallback
    }
    return resolveFallbackFromMap(fallbackSlug, fallbackIdx, slugImagesMap, defaultFallback)
  }

  if (isSafeRenderableImageUrl(trimmed)) {
    return trimmed
  }

  return resolveFallbackFromMap(fallbackSlug, fallbackIdx, slugImagesMap, defaultFallback)
}

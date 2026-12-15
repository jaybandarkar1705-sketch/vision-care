import assert from 'node:assert/strict'
import test from 'node:test'
import type { Product } from '../src/types/product.ts'
import {
  EXPECTED_CATALOG_ASSET_SLUGS,
  isSafeRenderableImageUrl,
  parseAssetImageUri,
  resolveAssetReferenceWithMap,
} from '../src/utils/assetUri.ts'
import {
  PRODUCT_CATEGORY_LABELS,
  PRODUCT_CATEGORY_PATHS,
  getProductCategoryLabel,
  normalizeProductCategory,
} from '../src/utils/productCategory.ts'
import {
  DEFAULT_PRODUCT_FILTERS,
  countActiveFilters,
  filterAndSortProducts,
} from '../src/utils/productFilters.ts'
import { formatInr, getEffectivePrice } from '../src/utils/productPricing.ts'

const SAMPLE_CATALOG: Product[] = [
  {
    id: '1',
    slug: 'classic-black',
    name: 'Classic Black',
    category: 'eyeglasses',
    collectionTag: 'classic',
    frameType: 'full-rim',
    priceInr: 1499,
    inStock: true,
    stockCount: 18,
    isNewArrival: false,
    createdAt: '2026-12-14T10:00:00Z',
    shortDescription: 'Classic matte black frame',
    description: 'Demonstration optical frame',
    images: ['asset://classic-black/1'],
    alt: 'Classic Black',
    variants: [{ name: 'Matte Black', hex: '#242B33' }],
  },
  {
    id: '2',
    slug: 'aviator-pro',
    name: 'Aviator Pro',
    category: 'sunglasses',
    collectionTag: 'classic',
    frameType: 'aviator',
    priceInr: 2499,
    inStock: true,
    stockCount: 15,
    isNewArrival: true,
    createdAt: '2026-12-14T11:00:00Z',
    shortDescription: 'Brushed metal aviator sunglasses',
    description: 'Demonstration aviator sunglasses',
    images: ['asset://aviator-pro/1'],
    alt: 'Aviator Pro',
    variants: [{ name: 'Gold', hex: '#C6A46A' }],
  },
  {
    id: '3',
    slug: 'royal-titanium',
    name: 'Royal Titanium',
    category: 'premium-glasses',
    collectionTag: 'premium-frames',
    frameType: 'round',
    priceInr: 4999,
    inStock: true,
    stockCount: 8,
    isNewArrival: true,
    createdAt: '2026-12-14T12:00:00Z',
    shortDescription: 'Signature titanium optical profile',
    description: 'Demonstration flagship frame',
    images: ['asset://royal-titanium/1'],
    alt: 'Royal Titanium',
    variants: [{ name: 'Champagne Gold', hex: '#C6A46A' }],
  },
  {
    id: '4',
    slug: 'elite-carbon',
    name: 'Elite Carbon',
    category: 'premium-glasses',
    collectionTag: 'premium-frames',
    frameType: 'square',
    priceInr: 5999,
    inStock: true,
    stockCount: 5,
    isNewArrival: true,
    createdAt: '2026-12-14T13:00:00Z',
    shortDescription: 'Matte forged carbon square frame',
    description: 'Demonstration architectural square frame',
    images: ['asset://elite-carbon/1'],
    alt: 'Elite Carbon',
    variants: [{ name: 'Matte Carbon', hex: '#242B33' }],
  },
]

test('normalizeProductCategory and category labels handle all three collections', () => {
  assert.equal(normalizeProductCategory('Eyeglasses'), 'eyeglasses')
  assert.equal(normalizeProductCategory('Sunglasses'), 'sunglasses')
  assert.equal(normalizeProductCategory('Premium Glasses'), 'premium-glasses')
  assert.equal(normalizeProductCategory('premium-glasses'), 'premium-glasses')

  assert.equal(getProductCategoryLabel('premium-glasses'), 'Premium Glasses')
  assert.equal(PRODUCT_CATEGORY_LABELS['premium-glasses'], 'Premium Glasses')
  assert.equal(PRODUCT_CATEGORY_PATHS['premium-glasses'], '/premium-glasses')
})

test('filterAndSortProducts isolates Premium Glasses, price bands, and sorting', () => {
  const premiumOnly = filterAndSortProducts(SAMPLE_CATALOG, {
    ...DEFAULT_PRODUCT_FILTERS,
    category: 'premium-glasses',
    sortBy: 'price-asc',
  })
  assert.deepEqual(
    premiumOnly.map((item) => item.slug),
    ['royal-titanium', 'elite-carbon'],
  )

  const overFiveK = filterAndSortProducts(SAMPLE_CATALOG, {
    ...DEFAULT_PRODUCT_FILTERS,
    priceRange: '5000-plus',
  })
  assert.deepEqual(
    overFiveK.map((item) => item.slug),
    ['elite-carbon'],
  )

  assert.equal(countActiveFilters({ ...DEFAULT_PRODUCT_FILTERS, category: 'premium-glasses' }), 1)
  assert.equal(
    countActiveFilters(
      { ...DEFAULT_PRODUCT_FILTERS, category: 'premium-glasses' },
      'premium-glasses',
    ),
    0,
  )
})

test('pricing formatter formats INR cleanly for demo catalog items', () => {
  assert.equal(getEffectivePrice(SAMPLE_CATALOG[2]), 4999)
  assert.equal(formatInr(5999), '₹5,999')
})

test('parseAssetImageUri and resolver map all sunglasses and catalog asset URIs cleanly', () => {
  assert.deepEqual(parseAssetImageUri('asset://aviator-pro/1'), {
    assetSlug: 'aviator-pro',
    imageIndex: 0,
  })
  assert.deepEqual(parseAssetImageUri('asset://Urban-Shades/2'), {
    assetSlug: 'urban-shades',
    imageIndex: 1,
  })
  assert.equal(parseAssetImageUri('asset://../secret/1'), null)
  assert.equal(parseAssetImageUri('asset://sport-edge/0'), null)

  assert.equal(isSafeRenderableImageUrl('/assets/prod-aviator-pro.jpg'), true)
  assert.equal(isSafeRenderableImageUrl('https://cdn.example.com/frame.jpg'), true)
  assert.equal(isSafeRenderableImageUrl('javascript:alert(1)'), false)
  assert.equal(isSafeRenderableImageUrl('data:image/svg+xml,<svg/>'), false)
  assert.equal(isSafeRenderableImageUrl('//evil.example/img.jpg'), false)

  const mockSlugMap = new Map<string, readonly string[]>(
    EXPECTED_CATALOG_ASSET_SLUGS.map((slug) => [
      slug,
      [`/assets/${slug}-1.jpg`, `/assets/${slug}-2.jpg`],
    ]),
  )

  for (const slug of EXPECTED_CATALOG_ASSET_SLUGS) {
    assert.equal(
      resolveAssetReferenceWithMap(
        `asset://${slug}/1`,
        slug,
        0,
        mockSlugMap,
        '/assets/fallback.jpg',
      ),
      `/assets/${slug}-1.jpg`,
    )
    assert.equal(
      resolveAssetReferenceWithMap(
        `asset://${slug.toUpperCase()}/2`,
        slug,
        1,
        mockSlugMap,
        '/assets/fallback.jpg',
      ),
      `/assets/${slug}-2.jpg`,
    )
  }

  assert.equal(
    resolveAssetReferenceWithMap(
      'javascript:alert(1)',
      'Sport-Edge',
      0,
      mockSlugMap,
      '/assets/fallback.jpg',
    ),
    '/assets/sport-edge-1.jpg',
  )
})

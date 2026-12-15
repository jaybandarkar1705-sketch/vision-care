
import { useEffect, useMemo, useState } from 'react'
import { ArrowUpDown, SlidersHorizontal, X } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { Badge, Button } from '../../components/common'
import { AppShell, Container, Footer, Navbar, Section } from '../../components/layout'
import {
  ProductFilters,
  ProductGrid,
  QuickViewModal,
} from '../../components/product'
import { useCatalogProducts } from '../../hooks/useCatalog'
import { FRAME_TYPE_LABELS } from '../../data/productsData'
import type {
  Product,
  ProductCategory,
  ProductFilterState,
  ProductSortOption,
} from '../../types/product'
import { cn } from '../../utils/cn'
import { getProductCategoryLabel } from '../../utils/productAssets'
import {
  countActiveFilters,
  DEFAULT_PRODUCT_FILTERS,
  filterAndSortProducts,
} from '../../utils/productFilters'

export interface ProductListingPageProps {
  lockedCategory?: ProductCategory
}

const COLLECTION_COPY: Record<
  'all' | ProductCategory,
  { title: string; eyebrow: string; description: string; liveDescription: string }
> = {
  all: {
    eyebrow: 'Sakharkar Vision Care · Demo Catalog',
    title: 'Curated Eyewear Collection',
    description:
      'Explore optical eyeglasses and sculpted sunglasses using clearly marked replaceable demo inventory.',
    liveDescription:
      'Explore optical eyeglasses and sculpted sunglasses across the Sakharkar Vision Care catalog.',
  },
  eyeglasses: {
    eyebrow: 'Optical Collection · Demo Inventory',
    title: 'Eyeglasses',
    description:
      'Everyday full-rim, round, square, and semi-rimless optical frame styles curated for balanced wear.',
    liveDescription:
      'Everyday full-rim, round, square, and semi-rimless optical frame styles curated for balanced wear.',
  },
  sunglasses: {
    eyebrow: 'Sunwear Collection · Demo Inventory',
    title: 'Sunglasses',
    description:
      'Classic dark acetate, tortoiseshell, crystal, and metal sunwear silhouettes crafted for bright outdoor hours.',
    liveDescription:
      'Classic dark acetate, tortoiseshell, crystal, and metal sunwear silhouettes crafted for bright outdoor hours.',
  },
  'premium-glasses': {
    eyebrow: 'Signature Collection · Client Demonstration',
    title: 'Premium Glasses',
    description:
      'Refined titanium, forged carbon, and brushed gold eyewear tailored for understated everyday distinction.',
    liveDescription:
      'Refined titanium, forged carbon, and brushed gold eyewear crafted in the Sakharkar Vision Care signature collection.',
  },
}

function ProductListingWorkspace({
  lockedCategory,
  initialQuery,
  onClearUrlQuery,
}: {
  lockedCategory?: ProductCategory
  initialQuery: string
  onClearUrlQuery: () => void
}) {
  const {
    products: catalogProducts,
    isLoading,
    error,
    isDemoCatalog,
    reload,
  } = useCatalogProducts()

  const [filters, setFilters] = useState<ProductFilterState>({
    ...DEFAULT_PRODUCT_FILTERS,
    category: lockedCategory ?? 'all',
    search: initialQuery,
  })

  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null)

  const scopeKey = lockedCategory ?? 'all'
  const copy = COLLECTION_COPY[scopeKey]

  useEffect(() => {
    document.title = `${copy.title} | Sakharkar Vision Care`
  }, [copy.title])

  const collectionPool = useMemo(() => {
    if (!lockedCategory) return catalogProducts
    return catalogProducts.filter(
      (item) => String(item.category ?? '').trim().toLowerCase() === lockedCategory,
    )
  }, [catalogProducts, lockedCategory])

  const filteredProducts = useMemo(
    () => filterAndSortProducts(catalogProducts, filters),
    [catalogProducts, filters],
  )

  const activeFilterCount = countActiveFilters(filters, lockedCategory)

  const handleClearFilters = () => {
    setFilters({
      ...DEFAULT_PRODUCT_FILTERS,
      category: lockedCategory ?? 'all',
    })
    onClearUrlQuery()
  }

  return (
    <AppShell header={<Navbar />} footer={<Footer />}>
      <Section surface="navy" spacing="md" className="border-b border-gold/25">
        <Container>
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-2xl space-y-3">
              <Badge variant="gold" dot>
                {isDemoCatalog
                  ? copy.eyebrow
                  : 'Sakharkar Vision Care · Live MongoDB Catalog'}
              </Badge>

              <h1 className="font-display text-4xl font-semibold text-ivory md:text-5xl">
                {copy.title}
              </h1>

              <p className="text-sm leading-relaxed text-ivory/80 md:text-base">
                {isDemoCatalog ? copy.description : copy.liveDescription}
              </p>
            </div>

            <nav aria-label="Collection categories" className="flex flex-wrap gap-2">
              {(
                [
                  { to: '/products', label: 'All Eyewear', key: 'all' },
                  { to: '/eyeglasses', label: 'Eyeglasses', key: 'eyeglasses' },
                  { to: '/sunglasses', label: 'Sunglasses', key: 'sunglasses' },
                  { to: '/premium-glasses', label: 'Premium Glasses', key: 'premium-glasses' },
                ] as const
              ).map((tab) => {
                const isActive = scopeKey === tab.key

                return (
                  <Link
                    key={tab.key}
                    to={tab.to}
                    className={cn(
                      'rounded-full border px-4 py-2 text-xs font-semibold tracking-[0.04em] transition-colors',
                      isActive
                        ? 'border-teal bg-teal text-ivory'
                        : 'border-ivory/25 bg-navy-elevated/70 text-ivory/85 hover:border-gold hover:text-gold',
                    )}
                  >
                    {tab.label}
                  </Link>
                )
              })}
            </nav>
          </div>
        </Container>
      </Section>

      <Section surface="ivory" spacing="md">
        <Container>
          <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
            <ProductFilters
              filters={filters}
              onChange={setFilters}
              onClear={handleClearFilters}
              lockedCategory={lockedCategory}
              totalResults={filteredProducts.length}
              isMobileOpen={mobileFiltersOpen}
              onCloseMobile={() => setMobileFiltersOpen(false)}
            />

            <div className="min-w-0 flex-1 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--svc-radius-lg)] border border-ivory-border bg-ivory-pure p-3.5 shadow-[var(--svc-shadow-xs)] sm:px-5">
                <div className="flex items-center gap-3">
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<SlidersHorizontal className="size-3.5" />}
                    onClick={() => setMobileFiltersOpen(true)}
                    className="lg:hidden"
                  >
                    Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
                  </Button>

                  <p className="text-xs font-medium text-charcoal-muted sm:text-sm">
                    {error ? (
                      'Catalog unavailable'
                    ) : isLoading ? (
                      `Loading ${copy.title.toLowerCase()}...`
                    ) : (
                      <>
                        Showing{' '}
                        <span className="font-semibold text-navy">
                          {filteredProducts.length}
                        </span>{' '}
                        of {collectionPool.length} {isDemoCatalog ? 'demo ' : ''}
                        {collectionPool.length === 1 ? 'frame' : 'frames'}
                      </>
                    )}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <label
                    htmlFor="product-sort"
                    className="hidden items-center gap-1.5 text-xs font-semibold text-navy sm:inline-flex"
                  >
                    <ArrowUpDown className="size-3.5 text-teal" aria-hidden="true" />
                    <span>Sort</span>
                  </label>

                  <select
                    id="product-sort"
                    value={filters.sortBy}
                    onChange={(e) =>
                      setFilters((prev) => ({
                        ...prev,
                        sortBy: e.target.value as ProductSortOption,
                      }))
                    }
                    className="min-h-9 cursor-pointer rounded-[var(--svc-radius-sm)] border border-ivory-border bg-ivory px-3 py-1.5 text-xs font-medium text-navy outline-none transition-colors focus:border-teal sm:text-sm"
                  >
                    <option value="newest">Newest</option>
                    <option value="price-asc">Price: Low to High</option>
                    <option value="price-desc">Price: High to Low</option>
                  </select>
                </div>
              </div>

              {activeFilterCount > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  {filters.search.trim() && (
                    <button
                      type="button"
                      onClick={() => setFilters((prev) => ({ ...prev, search: '' }))}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-teal/35 bg-[var(--svc-teal-soft)] px-3 py-1 text-xs font-medium text-navy"
                    >
                      <span>Search: &ldquo;{filters.search.trim()}&rdquo;</span>
                      <X className="size-3" aria-hidden="true" />
                    </button>
                  )}

                  {!lockedCategory && filters.category !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setFilters((prev) => ({ ...prev, category: 'all' }))}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-teal/35 bg-[var(--svc-teal-soft)] px-3 py-1 text-xs font-medium text-navy capitalize"
                    >
                      <span>{getProductCategoryLabel(filters.category)}</span>
                      <X className="size-3" aria-hidden="true" />
                    </button>
                  )}

                  {filters.priceRange !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setFilters((prev) => ({ ...prev, priceRange: 'all' }))}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-teal/35 bg-[var(--svc-teal-soft)] px-3 py-1 text-xs font-medium text-navy"
                    >
                      <span>
                        Price:{' '}
                        {filters.priceRange === 'under-3500'
                          ? 'Under ₹3,500'
                          : filters.priceRange === '3500-4999'
                            ? '₹3,500–₹4,999'
                            : '₹5,000+'}
                      </span>
                      <X className="size-3" aria-hidden="true" />
                    </button>
                  )}

                  {filters.frameType !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setFilters((prev) => ({ ...prev, frameType: 'all' }))}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-teal/35 bg-[var(--svc-teal-soft)] px-3 py-1 text-xs font-medium text-navy"
                    >
                      <span>Style: {FRAME_TYPE_LABELS[filters.frameType]}</span>
                      <X className="size-3" aria-hidden="true" />
                    </button>
                  )}

                  {filters.inStockOnly && (
                    <button
                      type="button"
                      onClick={() => setFilters((prev) => ({ ...prev, inStockOnly: false }))}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-teal/35 bg-[var(--svc-teal-soft)] px-3 py-1 text-xs font-medium text-navy"
                    >
                      <span>In Stock Only</span>
                      <X className="size-3" aria-hidden="true" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="cursor-pointer px-2 text-xs font-semibold text-teal hover:underline"
                  >
                    Clear All Filters
                  </button>
                </div>
              )}

              {error ? (
                <div className="space-y-4 rounded-[var(--svc-radius-lg)] border border-danger/35 bg-ivory-pure p-8 text-center">
                  <h2 className="font-display text-2xl font-semibold text-navy">
                    Unable to Load Storefront Catalog
                  </h2>
                  <p className="mx-auto max-w-md text-sm text-charcoal-muted">
                    {error}
                  </p>
                  <Button variant="primary" size="md" onClick={reload}>
                    Retry Request
                  </Button>
                </div>
              ) : isLoading ? (
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
                  {[1, 2, 3, 4, 5, 6].map((idx) => (
                    <div
                      key={idx}
                      aria-hidden="true"
                      className="h-80 animate-pulse rounded-[var(--svc-radius-lg)] border border-ivory-border bg-ivory-pure"
                    />
                  ))}
                </div>
              ) : (
                <ProductGrid
                  products={filteredProducts}
                  onQuickView={setQuickViewProduct}
                  onClearFilters={handleClearFilters}
                  isDemoCatalog={isDemoCatalog}
                  catalogCount={collectionPool.length}
                  hasActiveFilters={activeFilterCount > 0}
                  collectionLabel={copy.title}
                  lockedCategory={lockedCategory}
                  onReload={reload}
                />
              )}
            </div>
          </div>
        </Container>
      </Section>

      <QuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
      />
    </AppShell>
  )
}

export function ProductListingPage({ lockedCategory }: ProductListingPageProps) {
  const [searchParams, setSearchParams] = useSearchParams()
  const urlQuery = searchParams.get('q') ?? ''

  return (
    <ProductListingWorkspace
      key={`${lockedCategory ?? 'all'}:${urlQuery}`}
      lockedCategory={lockedCategory}
      initialQuery={urlQuery}
      onClearUrlQuery={() => {
        if (searchParams.has('q')) {
          setSearchParams({}, { replace: true })
        }
      }}
    />
  )
}

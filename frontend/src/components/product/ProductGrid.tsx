import { Glasses, SearchX } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Product, ProductCategory } from '../../types/product'
import { Button, Card } from '../common'
import { ProductCard } from './ProductCard'

export interface ProductGridProps {
  products: Product[]
  onQuickView?: (product: Product) => void
  onClearFilters?: () => void
  isDemoCatalog?: boolean
  catalogCount?: number
  hasActiveFilters?: boolean
  collectionLabel?: string
  lockedCategory?: ProductCategory
  onReload?: () => void
}

/**
 * Responsive product grid distinguishing empty collection inventory from active filter mismatches.
 */
export function ProductGrid({
  products,
  onQuickView,
  onClearFilters,
  isDemoCatalog = false,
  catalogCount,
  hasActiveFilters = false,
  collectionLabel,
  lockedCategory,
  onReload,
}: ProductGridProps) {
  if (products.length === 0) {
    const isEmptyCollection = catalogCount === 0 && !hasActiveFilters
    const itemLabel = isDemoCatalog ? 'demo frames' : 'frames'

    return (
      <Card
        variant="outlined"
        padding="lg"
        className="flex flex-col items-center justify-center gap-4 py-16 text-center"
      >
        <div className="flex size-14 items-center justify-center rounded-full border border-ivory-border bg-ivory-pure text-teal">
          {isEmptyCollection ? (
            <Glasses className="size-6" aria-hidden="true" />
          ) : (
            <SearchX className="size-6" aria-hidden="true" />
          )}
        </div>
        <div className="max-w-md space-y-1.5">
          <h3 className="font-display text-2xl font-semibold text-navy">
            {isEmptyCollection
              ? `No ${collectionLabel ? collectionLabel.toLowerCase() : 'eyewear'} available yet`
              : 'No matching eyewear found'}
          </h3>
          <p className="text-sm text-charcoal-muted">
            {isEmptyCollection
              ? isDemoCatalog
                ? 'No demo frames are currently available in this collection.'
                : 'No frames are currently listed in this collection in the live catalog.'
              : `No ${itemLabel} matched your active search or filter criteria. Try adjusting or clearing your filters.`}
          </p>
        </div>
        {isEmptyCollection ? (
          <div className="flex flex-wrap justify-center gap-3">
            {onReload && (
              <Button variant="primary" size="sm" onClick={onReload}>
                Refresh Catalog
              </Button>
            )}
            {lockedCategory && (
              <Link
                to="/products"
                className="inline-flex min-h-9 items-center rounded-[var(--svc-radius-md)] border border-navy/25 px-4 text-xs font-semibold text-navy transition-colors hover:bg-navy/5"
              >
                View All Eyewear
              </Link>
            )}
          </div>
        ) : (
          onClearFilters && (
            <Button variant="primary" size="sm" onClick={onClearFilters}>
              Clear All Filters
            </Button>
          )
        )}
      </Card>
    )
  }

  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
      {products.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          onQuickView={onQuickView}
        />
      ))}
    </div>
  )
}

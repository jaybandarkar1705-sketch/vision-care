import { RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react'
import { FRAME_TYPE_LABELS } from '../../data/productsData'
import type {
  FrameType,
  PriceRangeFilter,
  ProductCategory,
  ProductFilterState,
} from '../../types/product'
import { cn } from '../../utils/cn'
import { countActiveFilters } from '../../utils/productFilters'
import { Badge, Button, Card, Input } from '../common'

export interface ProductFiltersProps {
  filters: ProductFilterState
  onChange: (next: ProductFilterState) => void
  onClear: () => void
  lockedCategory?: ProductCategory
  totalResults: number
  isMobileOpen: boolean
  onCloseMobile: () => void
}

const CATEGORY_OPTIONS: Array<{ value: ProductFilterState['category']; label: string }> = [
  { value: 'all', label: 'All Eyewear' },
  { value: 'eyeglasses', label: 'Eyeglasses' },
  { value: 'sunglasses', label: 'Sunglasses' },
  { value: 'premium-glasses', label: 'Premium Glasses' },
]

const PRICE_OPTIONS: Array<{ value: PriceRangeFilter; label: string }> = [
  { value: 'all', label: 'All Prices' },
  { value: 'under-3500', label: 'Under ₹3,500' },
  { value: '3500-4999', label: '₹3,500 – ₹4,999' },
  { value: '5000-plus', label: '₹5,000 & Above' },
]

const FRAME_OPTIONS: Array<{ value: 'all' | FrameType; label: string }> = [
  { value: 'all', label: 'All Styles' },
  { value: 'full-rim', label: FRAME_TYPE_LABELS['full-rim'] },
  { value: 'semi-rimless', label: FRAME_TYPE_LABELS['semi-rimless'] },
  { value: 'round', label: FRAME_TYPE_LABELS.round },
  { value: 'square', label: FRAME_TYPE_LABELS.square },
  { value: 'aviator', label: FRAME_TYPE_LABELS.aviator },
]

interface FilterPanelBodyProps {
  filters: ProductFilterState
  onChange: (next: ProductFilterState) => void
  onClear: () => void
  lockedCategory?: ProductCategory
  activeCount: number
}

function FilterPanelBody({
  filters,
  onChange,
  onClear,
  lockedCategory,
  activeCount,
}: FilterPanelBodyProps) {
  return (
    <div className="space-y-6">
      {/* Header & Clear Action */}
      <div className="flex items-center justify-between gap-2 border-b border-ivory-border pb-3">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="size-4 text-teal" aria-hidden="true" />
          <h2 className="font-display text-xl font-semibold text-navy">Filters</h2>
          {activeCount > 0 && (
            <Badge variant="teal" size="sm">
              {activeCount}
            </Badge>
          )}
        </div>

        {activeCount > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-teal hover:underline"
          >
            <RotateCcw className="size-3" aria-hidden="true" />
            <span>Clear</span>
          </button>
        )}
      </div>

      {/* Search by Name */}
      <Input
        label="Search Frames"
        type="search"
        placeholder="e.g. Aurelia, Gold, Tortoise..."
        value={filters.search}
        onChange={(e) => onChange({ ...filters, search: e.target.value })}
        leftIcon={<Search className="size-4" />}
        rightElement={
          filters.search ? (
            <button
              type="button"
              onClick={() => onChange({ ...filters, search: '' })}
              aria-label="Clear search query"
              className="cursor-pointer rounded p-1 text-charcoal-muted hover:text-navy"
            >
              <X className="size-3.5" />
            </button>
          ) : undefined
        }
      />

      {/* Category (Shown when viewing All Eyewear) */}
      {!lockedCategory && (
        <div className="space-y-2.5">
          <p className="text-xs font-semibold tracking-[0.12em] text-navy uppercase">
            Category
          </p>
          <div className="flex flex-wrap gap-2">
            {CATEGORY_OPTIONS.map((opt) => {
              const selected = filters.category === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChange({ ...filters, category: opt.value })}
                  aria-pressed={selected}
                  className={cn(
                    'cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                    selected
                      ? 'border-navy bg-navy text-ivory'
                      : 'border-ivory-border bg-ivory-pure text-charcoal hover:border-teal hover:text-teal',
                  )}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Price Range */}
      <div className="space-y-2.5">
        <p className="text-xs font-semibold tracking-[0.12em] text-navy uppercase">
          Price Range
        </p>
        <div className="flex flex-col gap-1.5">
          {PRICE_OPTIONS.map((opt) => {
            const selected = filters.priceRange === opt.value
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange({ ...filters, priceRange: opt.value })}
                aria-pressed={selected}
                className={cn(
                  'flex cursor-pointer items-center justify-between rounded-[var(--svc-radius-sm)] border px-3 py-2 text-left text-xs font-medium transition-colors',
                  selected
                    ? 'border-teal bg-[var(--svc-teal-soft)] text-navy'
                    : 'border-ivory-border bg-ivory-pure text-charcoal hover:border-gold',
                )}
              >
                <span>{opt.label}</span>
                {selected && <span className="size-2 rounded-full bg-teal" />}
              </button>
            )
          })}
        </div>
      </div>

      {/* Frame Type */}
      <div className="space-y-2.5">
        <p className="text-xs font-semibold tracking-[0.12em] text-navy uppercase">
          Frame Silhouette
        </p>
        <div className="flex flex-wrap gap-2">
          {FRAME_OPTIONS.map((opt) => {
            const selected = filters.frameType === opt.value
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange({ ...filters, frameType: opt.value })}
                aria-pressed={selected}
                className={cn(
                  'cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                  selected
                    ? 'border-teal bg-teal text-ivory'
                    : 'border-ivory-border bg-ivory-pure text-charcoal hover:border-teal hover:text-teal',
                )}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Availability */}
      <div className="space-y-2.5 border-t border-ivory-border pt-4">
        <p className="text-xs font-semibold tracking-[0.12em] text-navy uppercase">
          Availability
        </p>
        <label className="flex cursor-pointer items-center justify-between rounded-[var(--svc-radius-sm)] border border-ivory-border bg-ivory-pure px-3.5 py-2.5 text-sm text-navy select-none">
          <span>In Stock Only</span>
          <input
            type="checkbox"
            checked={filters.inStockOnly}
            onChange={(e) => onChange({ ...filters, inStockOnly: e.target.checked })}
            className="size-4 cursor-pointer rounded border-ivory-border accent-teal"
          />
        </label>
      </div>
    </div>
  )
}

/**
 * Responsive product filter sidebar on desktop and slide-over filter sheet on mobile.
 */
export function ProductFilters({
  filters,
  onChange,
  onClear,
  lockedCategory,
  totalResults,
  isMobileOpen,
  onCloseMobile,
}: ProductFiltersProps) {
  const activeCount = countActiveFilters(filters, lockedCategory)

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside aria-label="Product filters" className="hidden lg:block lg:w-72 lg:shrink-0">
        <Card variant="elevated" padding="md" className="sticky top-24">
          <FilterPanelBody
            filters={filters}
            onChange={onChange}
            onClear={onClear}
            lockedCategory={lockedCategory}
            activeCount={activeCount}
          />
        </Card>
      </aside>

      {/* Mobile Slide-Over Filter Drawer */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-[var(--svc-z-drawer)] flex justify-end bg-navy/70 backdrop-blur-xs lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Filter eyewear"
          onClick={onCloseMobile}
        >
          <div
            className="flex h-full w-full max-w-sm flex-col bg-ivory p-5 shadow-[var(--svc-shadow-lg)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-ivory-border pb-3">
              <span className="font-display text-2xl font-semibold text-navy">
                Refine Eyewear
              </span>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close filters"
                className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-ivory-border bg-ivory-pure text-navy hover:border-teal"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto pr-1">
              <FilterPanelBody
                filters={filters}
                onChange={onChange}
                onClear={onClear}
                lockedCategory={lockedCategory}
                activeCount={activeCount}
              />
            </div>

            <div className="mt-4 flex gap-3 border-t border-ivory-border pt-4">
              {activeCount > 0 && (
                <Button variant="outline" size="md" onClick={onClear} className="flex-1">
                  Reset
                </Button>
              )}
              <Button variant="primary" size="md" onClick={onCloseMobile} className="flex-1">
                Show {totalResults} {totalResults === 1 ? 'Frame' : 'Frames'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

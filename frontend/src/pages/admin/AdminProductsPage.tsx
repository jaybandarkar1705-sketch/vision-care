import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Glasses,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import { AdminConfirmDialog, ProductFormModal } from '../../components/admin'
import { Badge, Button, Card } from '../../components/common'
import { FRAME_TYPE_LABELS } from '../../data/productsData'
import {
  ApiClientError,
  createAdminProductApi,
  deleteAdminProductApi,
  fetchAdminProductsApi,
  updateAdminProductApi,
} from '../../services'
import { svcEase } from '../../styles/motion'
import type { ProductUpsertPayload } from '../../types/admin'
import type { Product, ProductCategory, ProductSortOption } from '../../types/product'
import { getProductCategoryLabel, handleProductImageError } from '../../utils/productAssets'
import { formatInr, getEffectivePrice } from '../../utils/productPricing'

type AvailabilityFilter = 'all' | 'in-stock' | 'out-of-stock'
type StatusFilter = 'all' | 'active' | 'archived'

/**
 * Admin Product Management workspace supporting live search, filters, sorting,
 * pagination, Add/Edit modal with image upload preview, and confirmed deletion.
 */
export function AdminProductsPage() {
  const prefersReducedMotion = Boolean(useReducedMotion())
  const [products, setProducts] = useState<Product[]>([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalItems, setTotalItems] = useState(0)

  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<'all' | ProductCategory>('all')
  const [availability, setAvailability] = useState<AvailabilityFilter>('all')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [sortBy, setSortBy] = useState<ProductSortOption>('newest')

  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [reloadTick, setReloadTick] = useState(0)

  const triggerReload = () => {
    setIsLoading(true)
    setError(null)
    setReloadTick((t) => t + 1)
  }

  useEffect(() => {
    document.title = 'Product Management | Admin · Sakharkar Vision Care'
    let cancelled = false
    const useOutOfStockLocalFilter = availability === 'out-of-stock'

    fetchAdminProductsApi({
      search,
      category,
      status: statusFilter,
      inStockOnly: availability === 'in-stock',
      sortBy,
      page: useOutOfStockLocalFilter ? 1 : page,
      limit: useOutOfStockLocalFilter ? 50 : 12,
    })
      .then((res) => {
        if (cancelled) return
        if (useOutOfStockLocalFilter) {
          const outItems = res.products.filter((item) => !item.inStock || item.stockCount <= 0)
          setProducts(outItems)
          setTotalItems(outItems.length)
          setTotalPages(1)
        } else {
          if (
            res.products.length === 0 &&
            res.pagination.totalPages >= 1 &&
            page > res.pagination.totalPages
          ) {
            setPage(res.pagination.totalPages)
            return
          }
          setProducts(res.products)
          setTotalItems(res.pagination.total)
          setTotalPages(res.pagination.totalPages)
        }
        setError(null)
      })
      .catch((err) => {
        if (cancelled) return
        setError(
          err instanceof ApiClientError ? err.message : 'Unable to load products from backend.',
        )
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [search, category, availability, statusFilter, sortBy, page, reloadTick])

  const handleSaveProduct = async (payload: ProductUpsertPayload, existingId?: string) => {
    if (existingId) {
      await updateAdminProductApi(existingId, payload)
      setFeedback(`Updated "${payload.name}" in catalog.`)
    } else {
      await createAdminProductApi(payload)
      setFeedback(`Added "${payload.name}" to catalog.`)
    }
    triggerReload()
  }

  const handleConfirmDelete = async () => {
    if (!deletingProduct) return
    setIsDeleting(true)
    setError(null)
    try {
      await deleteAdminProductApi(deletingProduct.id)
      setFeedback(`Deleted "${deletingProduct.name}" from catalog.`)
      setDeletingProduct(null)
      triggerReload()
    } catch (err) {
      setDeletingProduct(null)
      setError(err instanceof ApiClientError ? err.message : 'Failed to delete product.')
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: svcEase }}
      className="space-y-6"
    >
      {/* Top Toolbar */}
      <Card variant="elevated" padding="md" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-semibold text-navy">
              Catalog Inventory ({totalItems})
            </h2>
            <p className="text-xs text-charcoal-muted">
              Create, update, feature, or remove eyewear SKUs persisted in MongoDB.
            </p>
          </div>
          <Button
            variant="primary"
            size="md"
            leftIcon={<Plus className="size-4" aria-hidden="true" />}
            onClick={() => {
              setEditingProduct(null)
              setModalOpen(true)
            }}
          >
            Add Product
          </Button>
        </div>

        {/* Search & Filters */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-charcoal-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder="Search name or material..."
              aria-label="Search products"
              className="min-h-10 w-full rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory pr-3 pl-9 text-sm text-navy outline-none focus:border-teal"
            />
          </div>

          <select
            aria-label="Filter by category"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value as 'all' | ProductCategory)
              setPage(1)
            }}
            className="min-h-10 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory px-3 text-sm text-navy outline-none focus:border-teal"
          >
            <option value="all">All Categories</option>
            <option value="eyeglasses">Eyeglasses</option>
            <option value="sunglasses">Sunglasses</option>
            <option value="premium-glasses">Premium Glasses</option>
          </select>

          <select
            aria-label="Filter by availability"
            value={availability}
            onChange={(e) => {
              setAvailability(e.target.value as AvailabilityFilter)
              setPage(1)
            }}
            className="min-h-10 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory px-3 text-sm text-navy outline-none focus:border-teal"
          >
            <option value="all">All Availability</option>
            <option value="in-stock">In Stock Only</option>
            <option value="out-of-stock">Out of Stock</option>
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as StatusFilter)
              setPage(1)
            }}
            className="min-h-10 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory px-3 text-sm text-navy outline-none focus:border-teal"
          >
            <option value="all">Active &amp; Archived</option>
            <option value="active">Active Only</option>
            <option value="archived">Archived Only</option>
          </select>

          <select
            aria-label="Sort products"
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as ProductSortOption)
              setPage(1)
            }}
            className="min-h-10 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory px-3 text-sm text-navy outline-none focus:border-teal"
          >
            <option value="newest">Sort: Newest</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
          </select>
        </div>
      </Card>

      {/* Banners */}
      {feedback && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-[var(--svc-radius-md)] border border-teal/35 bg-teal/10 px-4 py-3 text-sm font-medium text-navy"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="size-4 shrink-0 text-teal" aria-hidden="true" />
            <span>{feedback}</span>
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="cursor-pointer text-xs font-semibold text-teal hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-[var(--svc-radius-md)] border border-danger/35 bg-[var(--svc-danger-soft)] px-4 py-3 text-sm text-danger"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </span>
          <button
            type="button"
            onClick={triggerReload}
            className="cursor-pointer text-xs font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* Product Table / List */}
      <Card variant="elevated" padding="md">
        {isLoading ? (
          <div className="space-y-3 py-4">
            {[1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="h-16 animate-pulse rounded-[var(--svc-radius-md)] bg-ivory-muted"
              />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full border border-gold/40 bg-ivory text-teal">
              <Glasses className="size-6" aria-hidden="true" />
            </div>
            <h3 className="font-display text-2xl font-semibold text-navy">No Products Found</h3>
            <p className="mx-auto max-w-md text-sm text-charcoal-muted">
              No eyewear SKUs match the current filters, or MongoDB `products` collection is
              currently empty. Add a product or run `python scripts\seed_products.py`.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-ivory-border text-xs font-semibold tracking-wider text-charcoal-muted uppercase">
                <tr>
                  <th className="py-3 pr-4">Product</th>
                  <th className="py-3 pr-4">Category</th>
                  <th className="py-3 pr-4">Price</th>
                  <th className="py-3 pr-4">Stock</th>
                  <th className="py-3 pr-4">Highlights</th>
                  <th className="py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-border">
                {products.map((product) => {
                  const effective = getEffectivePrice(product)
                  return (
                    <tr key={product.id} className="hover:bg-ivory/60">
                      <td className="py-3.5 pr-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={product.images[0]}
                            alt={product.alt}
                            onError={(e) => handleProductImageError(e, product.slug)}
                            className="size-12 shrink-0 rounded-[var(--svc-radius-sm)] border border-ivory-border object-cover"
                          />
                          <div className="min-w-0">
                            <p className="font-semibold text-navy">{product.name}</p>
                            <p className="text-xs text-charcoal-muted">/{product.slug}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 pr-4">
                        <span className="font-medium text-navy">
                          {getProductCategoryLabel(product.category)}
                        </span>
                        <p className="text-xs text-charcoal-muted">
                          {FRAME_TYPE_LABELS[product.frameType]}
                        </p>
                      </td>
                      <td className="py-3.5 pr-4 tabular-nums">
                        <span className="font-semibold text-navy">{formatInr(effective)}</span>
                        {product.discountPriceInr && (
                          <p className="text-xs text-charcoal-muted line-through">
                            {formatInr(product.priceInr)}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 pr-4">
                        <Badge
                          variant={
                            !product.inStock || product.stockCount === 0
                              ? 'danger'
                              : product.stockCount <= 5
                                ? 'gold'
                                : 'teal'
                          }
                          size="sm"
                          dot
                        >
                          {!product.inStock || product.stockCount === 0
                            ? 'Out of Stock'
                            : `${product.stockCount} Units`}
                        </Badge>
                      </td>
                      <td className="py-3.5 pr-4">
                        <div className="flex flex-wrap gap-1">
                          {product.status === 'archived' && (
                            <Badge variant="danger" size="sm">
                              Archived
                            </Badge>
                          )}
                          {product.isDemo && (
                            <Badge variant="ivory" size="sm">
                              Demo Sample
                            </Badge>
                          )}
                          {product.featured && (
                            <Badge variant="gold" size="sm">
                              Featured
                            </Badge>
                          )}
                          {product.isNewArrival && (
                            <Badge variant="outline" size="sm">
                              New
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProduct(product)
                              setModalOpen(true)
                            }}
                            aria-label={`Edit ${product.name}`}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-[var(--svc-radius-sm)] border border-ivory-border px-2.5 py-1.5 text-xs font-semibold text-navy transition-colors hover:border-teal hover:text-teal"
                          >
                            <Pencil className="size-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingProduct(product)}
                            aria-label={`Delete ${product.name}`}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-[var(--svc-radius-sm)] border border-danger/30 px-2.5 py-1.5 text-xs font-semibold text-danger transition-colors hover:bg-danger/10"
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between border-t border-ivory-border pt-4 text-xs sm:text-sm">
            <span className="text-charcoal-muted">
              Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                leftIcon={<ChevronLeft className="size-4" aria-hidden="true" />}
              >
                Prev
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                rightIcon={<ChevronRight className="size-4" aria-hidden="true" />}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>

      <ProductFormModal
        open={modalOpen}
        product={editingProduct}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSaveProduct}
      />

      <AdminConfirmDialog
        open={Boolean(deletingProduct)}
        title="Delete Product?"
        description={
          deletingProduct
            ? `Permanently delete "${deletingProduct.name}" from MongoDB? Existing order snapshots remain intact, while storefront browsing will no longer display this frame.`
            : ''
        }
        confirmLabel="Delete Product"
        tone="danger"
        isLoading={isDeleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeletingProduct(null)}
      />
    </motion.div>
  )
}

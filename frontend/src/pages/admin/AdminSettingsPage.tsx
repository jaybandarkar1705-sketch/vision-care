import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  CheckCircle2,
  Info,
  Lock,
  Sparkles,
  Store,
} from 'lucide-react'
import { Badge, Button, Card } from '../../components/common'
import {
  ApiClientError,
  fetchAdminInventoryApi,
  updateAdminProductApi,
} from '../../services'
import { svcEase } from '../../styles/motion'
import type { Product } from '../../types/product'
import { getProductCategoryLabel, handleProductImageError } from '../../utils/productAssets'
import { formatInr, getEffectivePrice } from '../../utils/productPricing'

/**
 * Admin Store Settings interface:
 * - Homepage Featured Products connects directly to MongoDB via `PUT /api/products/:id`.
 * - Unsupported global settings (store contact, address, category taxonomy, banners) are
 *   honestly displayed as pending backend integration rather than fake-saved.
 */
export function AdminSettingsPage() {
  const prefersReducedMotion = Boolean(useReducedMotion())
  const [products, setProducts] = useState<Product[]>([])
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [reloadTick, setReloadTick] = useState(0)

  const triggerReload = () => {
    setIsLoading(true)
    setError(null)
    setReloadTick((t) => t + 1)
  }

  useEffect(() => {
    document.title = 'Store Settings | Admin · Sakharkar Vision Care'
    let cancelled = false

    fetchAdminInventoryApi()
      .then((list) => {
        if (cancelled) return
        setProducts(list.filter((item) => item.status !== 'archived'))
        setError(null)
      })
      .catch((err) => {
        if (cancelled) return
        setError(
          err instanceof ApiClientError ? err.message : 'Unable to fetch storefront products.',
        )
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [reloadTick])

  const handleToggleFeatured = async (product: Product) => {
    const nextFeatured = !product.featured
    setTogglingId(product.id)
    setError(null)
    setNotice(null)
    try {
      const updated = await updateAdminProductApi(product.id, { featured: nextFeatured })
      setProducts((prev) => prev.map((p) => (p.id === product.id ? updated : p)))
      setNotice(
        updated.featured
          ? `"${updated.name}" marked as Featured in MongoDB.`
          : `"${updated.name}" removed from Featured items.`,
      )
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Unable to update featured status.',
      )
    } finally {
      setTogglingId(null)
    }
  }

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: svcEase }}
      className="space-y-6"
    >
      {/* Live Supported Feature: Homepage Featured Products */}
      <Card variant="elevated" padding="md" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ivory-border pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Sparkles className="size-4 text-teal" aria-hidden="true" />
              <h2 className="font-display text-2xl font-semibold text-navy">
                Featured Eyewear Selection
              </h2>
              <Badge variant="teal" size="sm" dot>
                Live MongoDB Sync
              </Badge>
            </div>
            <p className="text-xs text-charcoal-muted">
              Toggle the `featured` flag on real MongoDB products using `PUT /api/products/:id`.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={triggerReload}>
            Refresh
          </Button>
        </div>

        {notice && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-[var(--svc-radius-md)] border border-teal/35 bg-teal/10 px-4 py-3 text-sm font-medium text-navy"
          >
            <CheckCircle2 className="size-4 shrink-0 text-teal" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-[var(--svc-radius-md)] border border-danger/35 bg-[var(--svc-danger-soft)] px-4 py-3 text-sm text-danger"
          >
            <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {isLoading ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((idx) => (
              <div key={idx} className="h-24 animate-pulse rounded bg-ivory-muted" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <p className="py-8 text-center text-sm text-charcoal-muted">
            No products available yet in MongoDB to mark as featured.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {products.map((product) => (
              <div
                key={product.id}
                className="flex items-center justify-between gap-3 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory/40 p-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <img
                    src={product.images[0]}
                    alt={product.alt}
                    onError={(e) => handleProductImageError(e, product.slug)}
                    className="size-12 shrink-0 rounded-[var(--svc-radius-sm)] border border-ivory-border object-cover"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-navy">{product.name}</p>
                    <p className="text-xs text-charcoal-muted">
                      {formatInr(getEffectivePrice(product))} ·{' '}
                      <span>{getProductCategoryLabel(product.category)}</span>
                    </p>
                  </div>
                </div>
                <Button
                  variant={product.featured ? 'primary' : 'outline'}
                  size="sm"
                  isLoading={togglingId === product.id}
                  onClick={() => void handleToggleFeatured(product)}
                >
                  {product.featured ? 'Featured' : 'Feature'}
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Honest Pending Settings Sections */}
      <Card variant="outlined" padding="md" className="border-gold/45 bg-ivory-pure space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ivory-border pb-4">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 size-5 shrink-0 text-gold" aria-hidden="true" />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-2xl font-semibold text-navy">
                  Brand, Contact, Category & Banner Configuration
                </h2>
                <Badge variant="gold" size="sm">
                  Pending Backend Settings API
                </Badge>
              </div>
              <p className="text-xs leading-relaxed text-charcoal-muted sm:text-sm">
                The fields below currently render storefront placeholder values and do not have a
                dedicated Stage 8 settings endpoint yet. Editing is disabled so changes are never
                falsely reported as persisted.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="space-y-3 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-semibold text-navy">
                <Store className="size-4 text-teal" aria-hidden="true" />
                <span>Store Information</span>
              </span>
              <Lock className="size-3.5 text-charcoal-muted" aria-hidden="true" />
            </div>
            <p className="text-xs text-charcoal-muted">
              Official Brand Name: <strong className="text-navy">Sakharkar Vision Care</strong>
            </p>
            <p className="text-xs text-charcoal-muted">
              Tagline: &ldquo;See the World in Style.&rdquo;
            </p>
          </div>

          <div className="space-y-3 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-navy">Contact & Address Details</span>
              <Lock className="size-3.5 text-charcoal-muted" aria-hidden="true" />
            </div>
            <p className="text-xs text-charcoal-muted">
              Phone, support email, and storefront clinic address are pending confirmed client copy
              and a `/api/admin/settings` MongoDB endpoint.
            </p>
          </div>

          <div className="space-y-3 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-navy">Active Storefront Categories</span>
              <Lock className="size-3.5 text-charcoal-muted" aria-hidden="true" />
            </div>
            <p className="text-xs text-charcoal-muted">
              Current backend schema supports: <strong className="text-navy">Eyeglasses</strong>,{' '}
              <strong className="text-navy">Sunglasses</strong>, and{' '}
              <strong className="text-navy">Premium Glasses</strong>, plus collection tags (`classic`,
              `minimal`, `premium-frames`).
            </p>
          </div>

          <div className="space-y-3 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-navy">Promotional Banners</span>
              <Lock className="size-3.5 text-charcoal-muted" aria-hidden="true" />
            </div>
            <p className="text-xs text-charcoal-muted">
              Dynamic homepage promotional banner overrides await a dedicated settings API and
              client campaign copy.
            </p>
          </div>
        </div>
      </Card>
    </motion.div>
  )
}

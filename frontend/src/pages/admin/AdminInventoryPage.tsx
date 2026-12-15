import { useEffect, useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  AlertTriangle,
  Boxes,
  CheckCircle2,
  Info,
  Search,
} from 'lucide-react'
import { AdminKpiCard } from '../../components/admin'
import { Badge, Button, Card } from '../../components/common'
import {
  ApiClientError,
  fetchAdminInventoryApi,
  updateAdminProductApi,
} from '../../services'
import { svcEase } from '../../styles/motion'
import type { Product } from '../../types/product'
import { getProductCategoryLabel, handleProductImageError } from '../../utils/productAssets'
import { cn } from '../../utils/cn'

type StockFilter = 'all' | 'low' | 'out'

/**
 * Admin Inventory control panel displaying live MongoDB stock levels,
 * low/out-of-stock filters, and direct stock count updates.
 */
export function AdminInventoryPage() {
  const prefersReducedMotion = Boolean(useReducedMotion())
  const [inventory, setInventory] = useState<Product[]>([])
  const [draftStock, setDraftStock] = useState<Record<string, string>>({})
  const [savingId, setSavingId] = useState<string | null>(null)
  const [filter, setFilter] = useState<StockFilter>('all')
  const [search, setSearch] = useState('')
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
    document.title = 'Inventory Management | Admin · Sakharkar Vision Care'
    let cancelled = false

    fetchAdminInventoryApi()
      .then((list) => {
        if (cancelled) return
        setInventory(list)
        const initialMap: Record<string, string> = {}
        for (const item of list) {
          initialMap[item.id] = String(item.stockCount)
        }
        setDraftStock(initialMap)
        setError(null)
      })
      .catch((err) => {
        if (cancelled) return
        setError(
          err instanceof ApiClientError ? err.message : 'Unable to fetch inventory from backend.',
        )
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [reloadTick])

  const counts = useMemo(() => {
    const active = inventory.filter((p) => p.status !== 'archived')
    const out = active.filter((p) => !p.inStock || p.stockCount <= 0).length
    const low = active.filter((p) => p.inStock && p.stockCount > 0 && p.stockCount <= 5).length
    const healthy = active.filter((p) => p.inStock && p.stockCount > 5).length
    return { total: inventory.length, healthy, low, out }
  }, [inventory])

  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return inventory.filter((item) => {
      const isArchived = item.status === 'archived'
      if (filter === 'out' && (isArchived || (item.inStock && item.stockCount > 0))) return false
      if (
        filter === 'low' &&
        (isArchived || !item.inStock || item.stockCount <= 0 || item.stockCount > 5)
      ) {
        return false
      }
      if (q && !`${item.name} ${item.slug} ${item.category}`.toLowerCase().includes(q)) {
        return false
      }
      return true
    })
  }, [inventory, filter, search])

  const refreshAfterConflict = async (conflictMessage: string) => {
    setError(conflictMessage)
    try {
      const latest = await fetchAdminInventoryApi()
      setInventory(latest)
      const latestMap: Record<string, string> = {}
      for (const item of latest) {
        latestMap[item.id] = String(item.stockCount)
      }
      setDraftStock(latestMap)
    } catch {
      // Preserve primary conflict banner if background refresh fails
    }
  }

  const handleSaveStock = async (product: Product) => {
    const raw = draftStock[product.id] ?? String(product.stockCount)
    const parsed = Number(raw)
    if (!Number.isInteger(parsed) || parsed < 0) {
      setError(`Stock for "${product.name}" must be a whole number (0 or greater).`)
      return
    }

    setSavingId(product.id)
    setError(null)
    setNotice(null)
    try {
      const updated = await updateAdminProductApi(product.id, {
        stockCount: parsed,
        inStock: parsed > 0,
        expectedStockCount: product.stockCount,
        ...(product.version !== undefined ? { expectedVersion: product.version } : {}),
      })
      setInventory((prev) => prev.map((row) => (row.id === product.id ? updated : row)))
      setDraftStock((prev) => ({ ...prev, [product.id]: String(updated.stockCount) }))
      setNotice(`Updated stock for "${updated.name}" to ${updated.stockCount} unit(s).`)
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 409) {
        await refreshAfterConflict(err.message)
      } else {
        setError(err instanceof ApiClientError ? err.message : 'Unable to update stock count.')
      }
    } finally {
      setSavingId(null)
    }
  }

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: svcEase }}
      className="space-y-6"
    >
      {/* Summary Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <AdminKpiCard label="Total SKUs" value={counts.total} icon={Boxes} tone="navy" />
        <AdminKpiCard label="Healthy Stock (>5)" value={counts.healthy} icon={CheckCircle2} tone="teal" />
        <AdminKpiCard label="Low Stock (1–5)" value={counts.low} icon={AlertTriangle} tone="gold" />
        <AdminKpiCard
          label="Out of Stock"
          value={counts.out}
          icon={AlertCircle}
          tone={counts.out > 0 ? 'danger' : 'teal'}
        />
      </div>

      {/* Scope Disclosure on Stock Audit History */}
      <div className="flex items-start gap-2.5 rounded-[var(--svc-radius-md)] border border-gold/40 bg-ivory-pure p-3.5 text-xs leading-relaxed text-charcoal-muted sm:text-sm">
        <Info className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden="true" />
        <span>
          Displays real-time stock quantities from MongoDB `products` (sorted lowest first) with
          atomic checkout decrements. Per-event stock movement history logs await a dedicated
          audit collection in Stage 10+.
        </span>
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
          className="flex items-center justify-between gap-2 rounded-[var(--svc-radius-md)] border border-danger/35 bg-[var(--svc-danger-soft)] px-4 py-3 text-sm text-danger"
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

      {/* Filter & Table */}
      <Card variant="elevated" padding="md" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'all', label: `All (${counts.total})` },
                { id: 'low', label: `Low Stock (${counts.low})` },
                { id: 'out', label: `Out of Stock (${counts.out})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={cn(
                  'cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors',
                  filter === tab.id
                    ? 'border-navy bg-navy text-ivory'
                    : 'border-ivory-border bg-ivory text-charcoal hover:border-teal',
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-charcoal-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search inventory..."
              aria-label="Search inventory products"
              className="min-h-10 w-full rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory pr-3 pl-9 text-sm text-navy outline-none focus:border-teal"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-3 py-4">
            {[1, 2, 3].map((idx) => (
              <div key={idx} className="h-14 animate-pulse rounded bg-ivory-muted" />
            ))}
          </div>
        ) : visibleRows.length === 0 ? (
          <p className="py-10 text-center text-sm text-charcoal-muted">
            No products match this inventory view.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="border-b border-ivory-border text-xs font-semibold tracking-wider text-charcoal-muted uppercase">
                <tr>
                  <th className="py-3 pr-4">Frame</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 pr-4">Current Stock</th>
                  <th className="py-3 pr-4">Adjust Quantity</th>
                  <th className="py-3 text-right">Save</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-border">
                {visibleRows.map((product) => {
                  const isArchived = product.status === 'archived'
                  const isOut = !isArchived && (!product.inStock || product.stockCount === 0)
                  const isLow = !isArchived && !isOut && product.stockCount <= 5
                  const dirty = draftStock[product.id] !== String(product.stockCount)
                  return (
                    <tr key={product.id} className="hover:bg-ivory/60">
                      <td className="py-3.5 pr-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={product.images[0]}
                            alt={product.alt}
                            onError={(e) => handleProductImageError(e, product.slug)}
                            className="size-10 shrink-0 rounded-[var(--svc-radius-sm)] border border-ivory-border object-cover"
                          />
                          <div>
                            <p className="font-semibold text-navy">{product.name}</p>
                            <p className="text-xs text-charcoal-muted">
                              {getProductCategoryLabel(product.category)}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 pr-4">
                        <Badge
                          variant={isArchived ? 'ivory' : isOut ? 'danger' : isLow ? 'gold' : 'teal'}
                          size="sm"
                          dot
                        >
                          {isArchived
                            ? 'Archived'
                            : isOut
                              ? 'Out of Stock'
                              : isLow
                                ? 'Low Stock'
                                : 'In Stock'}
                        </Badge>
                      </td>
                      <td className="py-3.5 pr-4 font-semibold text-navy tabular-nums">
                        {product.stockCount}
                      </td>
                      <td className="py-3.5 pr-4">
                        <input
                          type="number"
                          min={0}
                          step={1}
                          value={draftStock[product.id] ?? String(product.stockCount)}
                          onChange={(e) =>
                            setDraftStock((prev) => ({
                              ...prev,
                              [product.id]: e.target.value,
                            }))
                          }
                          aria-label={`Stock quantity for ${product.name}`}
                          className="min-h-9 w-24 rounded-[var(--svc-radius-sm)] border border-ivory-border bg-ivory-pure px-2.5 text-sm font-medium text-navy outline-none focus:border-teal"
                        />
                      </td>
                      <td className="py-3.5 text-right">
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={!dirty || savingId === product.id}
                          isLoading={savingId === product.id}
                          onClick={() => void handleSaveStock(product)}
                        >
                          Update
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </motion.div>
  )
}

import { useEffect, useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { AlertCircle, CheckCircle2, Eye, Package, Search } from 'lucide-react'
import { OrderStatusBadge } from '../../components/account'
import { OrderDetailDrawer } from '../../components/admin'
import { Badge, Button, Card } from '../../components/common'
import {
  ApiClientError,
  fetchAdminOrdersApi,
  updateAdminOrderStatusApi,
} from '../../services'
import { svcEase } from '../../styles/motion'
import type { CustomerOrder, OrderStatus } from '../../types/account'
import {
  type AdminOrderFilterCriteria,
  ORDER_STATUS_LIST,
  filterAdminOrders,
} from '../../utils/adminAnalytics'
import { formatInr } from '../../utils/productPricing'

function formatDate(iso: string): string {
  const dt = new Date(iso)
  if (Number.isNaN(dt.getTime())) return iso
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

/**
 * Admin Order Management workspace supporting Order ID / customer search,
 * status & date filtering, complete snapshot inspection, and confirmed status updates.
 */
export function AdminOrdersPage() {
  const prefersReducedMotion = Boolean(useReducedMotion())
  const [orders, setOrders] = useState<CustomerOrder[]>([])
  const [selectedOrder, setSelectedOrder] = useState<CustomerOrder | null>(null)

  const [criteria, setCriteria] = useState<AdminOrderFilterCriteria>({
    search: '',
    status: 'All',
    datePreset: 'all',
    fromDate: '',
    toDate: '',
  })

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
    document.title = 'Order Management | Admin · Sakharkar Vision Care'
    let cancelled = false

    fetchAdminOrdersApi()
      .then((list) => {
        if (cancelled) return
        setOrders(list)
        setError(null)
      })
      .catch((err) => {
        if (cancelled) return
        setError(
          err instanceof ApiClientError ? err.message : 'Unable to fetch orders from backend.',
        )
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [reloadTick])

  const filteredOrders = useMemo(
    () => filterAdminOrders(orders, criteria),
    [orders, criteria],
  )

  const handleUpdateOrderStatus = async (
    orderId: string,
    nextStatus: OrderStatus,
    note?: string,
  ) => {
    const updated = await updateAdminOrderStatusApi(orderId, nextStatus, note)
    setOrders((prev) => prev.map((o) => (o.orderId === updated.orderId ? updated : o)))
    setSelectedOrder(updated)
    setNotice(`Order ${updated.orderId} status updated to ${updated.status}.`)
  }

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: svcEase }}
      className="space-y-6"
    >
      {/* Search & Filters */}
      <Card variant="elevated" padding="md" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-semibold text-navy">
              Customer Orders ({filteredOrders.length})
            </h2>
            <p className="text-xs text-charcoal-muted">
              Search, audit payment status, and manage order lifecycle updates.
            </p>
          </div>
          {(criteria.search || criteria.status !== 'All' || criteria.datePreset !== 'all') && (
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setCriteria({
                  search: '',
                  status: 'All',
                  datePreset: 'all',
                  fromDate: '',
                  toDate: '',
                })
              }
            >
              Reset Filters
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-charcoal-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={criteria.search}
              onChange={(e) => setCriteria((prev) => ({ ...prev, search: e.target.value }))}
              placeholder="Order ID, customer name or email..."
              aria-label="Search orders"
              className="min-h-10 w-full rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory pr-3 pl-9 text-sm text-navy outline-none focus:border-teal"
            />
          </div>

          <select
            aria-label="Filter by order status"
            value={criteria.status}
            onChange={(e) =>
              setCriteria((prev) => ({
                ...prev,
                status: e.target.value as 'All' | OrderStatus,
              }))
            }
            className="min-h-10 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory px-3 text-sm text-navy outline-none focus:border-teal"
          >
            <option value="All">All Statuses</option>
            {ORDER_STATUS_LIST.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by date range"
            value={criteria.datePreset}
            onChange={(e) =>
              setCriteria((prev) => ({
                ...prev,
                datePreset: e.target.value as AdminOrderFilterCriteria['datePreset'],
              }))
            }
            className="min-h-10 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory px-3 text-sm text-navy outline-none focus:border-teal"
          >
            <option value="all">All Dates</option>
            <option value="today">Today</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="custom">Custom Date Range</option>
          </select>
        </div>

        {criteria.datePreset === 'custom' && (
          <div className="grid grid-cols-1 gap-3 border-t border-ivory-border pt-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs font-semibold text-navy">
              <span>From Date</span>
              <input
                type="date"
                value={criteria.fromDate ?? ''}
                onChange={(e) => setCriteria((prev) => ({ ...prev, fromDate: e.target.value }))}
                className="min-h-10 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory px-3 text-sm text-navy outline-none focus:border-teal"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-navy">
              <span>To Date</span>
              <input
                type="date"
                value={criteria.toDate ?? ''}
                onChange={(e) => setCriteria((prev) => ({ ...prev, toDate: e.target.value }))}
                className="min-h-10 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory px-3 text-sm text-navy outline-none focus:border-teal"
              />
            </label>
          </div>
        )}
      </Card>

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-[var(--svc-radius-md)] border border-teal/35 bg-teal/10 px-4 py-3 text-sm font-medium text-navy"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="size-4 shrink-0 text-teal" aria-hidden="true" />
            <span>{notice}</span>
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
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

      {/* Orders Table */}
      <Card variant="elevated" padding="md">
        {isLoading ? (
          <div className="space-y-3 py-4">
            {[1, 2, 3, 4].map((idx) => (
              <div key={idx} className="h-16 animate-pulse rounded bg-ivory-muted" />
            ))}
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full border border-gold/40 bg-ivory text-teal">
              <Package className="size-6" aria-hidden="true" />
            </div>
            <h3 className="font-display text-2xl font-semibold text-navy">No Orders Found</h3>
            <p className="mx-auto max-w-md text-sm text-charcoal-muted">
              No persisted MongoDB orders match the active filters yet.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-ivory-border text-xs font-semibold tracking-wider text-charcoal-muted uppercase">
                <tr>
                  <th className="py-3 pr-4">Order ID</th>
                  <th className="py-3 pr-4">Customer</th>
                  <th className="py-3 pr-4">Items</th>
                  <th className="py-3 pr-4">Order Status</th>
                  <th className="py-3 pr-4">Payment</th>
                  <th className="py-3 pr-4 text-right">Total</th>
                  <th className="py-3 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-border">
                {filteredOrders.map((order) => {
                  const unitCount = order.items.reduce((sum, item) => sum + item.quantity, 0)
                  return (
                    <tr key={order.orderId} className="hover:bg-ivory/60">
                      <td className="py-3.5 pr-4">
                        <p className="font-semibold text-navy">{order.orderId}</p>
                        <p className="text-xs text-charcoal-muted">{formatDate(order.createdAt)}</p>
                      </td>
                      <td className="py-3.5 pr-4">
                        <p className="font-medium text-navy">{order.customer.fullName}</p>
                        <p className="text-xs text-charcoal-muted">{order.customer.email}</p>
                      </td>
                      <td className="py-3.5 pr-4 text-xs text-charcoal-muted">
                        {unitCount} {unitCount === 1 ? 'frame' : 'frames'}
                      </td>
                      <td className="py-3.5 pr-4">
                        <OrderStatusBadge status={order.status} />
                      </td>
                      <td className="py-3.5 pr-4">
                        <div className="flex flex-col items-start gap-1">
                          <Badge variant="outline" size="sm">
                            {order.paymentStatus ?? 'pending'}
                          </Badge>
                          <span className="text-[11px] uppercase text-charcoal-muted">
                            {order.paymentMethod}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 pr-4 text-right font-semibold text-navy tabular-nums">
                        {formatInr(order.pricing.finalTotalInr)}
                      </td>
                      <td className="py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(order)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--svc-radius-sm)] border border-ivory-border px-3 py-1.5 text-xs font-semibold text-navy transition-colors hover:border-teal hover:text-teal"
                        >
                          <Eye className="size-3.5" aria-hidden="true" />
                          <span>Inspect</span>
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <OrderDetailDrawer
        order={selectedOrder}
        onClose={() => setSelectedOrder(null)}
        onUpdateStatus={handleUpdateOrderStatus}
      />
    </motion.div>
  )
}

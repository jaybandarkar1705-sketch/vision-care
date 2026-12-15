import { useEffect, useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Clock,
  Glasses,
  IndianRupee,
  Package,
  RefreshCw,
  TrendingUp,
  Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { OrderStatusBadge } from '../../components/account'
import { AdminKpiCard, AdminSalesChart } from '../../components/admin'
import { Badge, Button, Card } from '../../components/common'
import {
  ApiClientError,
  fetchAdminDashboardApi,
  fetchAdminInventoryApi,
  fetchAdminOrdersApi,
} from '../../services'
import { svcEase } from '../../styles/motion'
import type { CustomerOrder } from '../../types/account'
import type { AdminMetrics } from '../../types/admin'
import type { Product } from '../../types/product'
import {
  computeOrderStatusBreakdown,
  computeSalesSeries,
  computeTopSellingProducts,
} from '../../utils/adminAnalytics'
import { getProductCategoryLabel, resolveProductImages } from '../../utils/productAssets'
import { formatInr } from '../../utils/productPricing'

function formatDate(iso: string): string {
  const dt = new Date(iso)
  if (Number.isNaN(dt.getTime())) return iso
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

/**
 * Admin Overview Dashboard displaying real MongoDB metrics, daily sales chart,
 * order status summary, top-selling products, low-stock alerts, and recent orders.
 */
export function AdminDashboardPage() {
  const prefersReducedMotion = Boolean(useReducedMotion())
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null)
  const [orders, setOrders] = useState<CustomerOrder[]>([])
  const [inventory, setInventory] = useState<Product[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadTick, setReloadTick] = useState(0)

  const triggerReload = () => {
    setIsLoading(true)
    setError(null)
    setReloadTick((t) => t + 1)
  }

  useEffect(() => {
    document.title = 'Admin Dashboard | Sakharkar Vision Care'
    let cancelled = false

    Promise.all([
      fetchAdminDashboardApi(),
      fetchAdminOrdersApi(),
      fetchAdminInventoryApi(),
    ])
      .then(([dashRes, allOrders, allInventory]) => {
        if (cancelled) return
        setMetrics(dashRes.metrics)
        setOrders(allOrders)
        setInventory(allInventory)
        setError(null)
      })
      .catch((err) => {
        if (cancelled) return
        setError(
          err instanceof ApiClientError
            ? err.message
            : 'Unable to load admin dashboard metrics from the backend.',
        )
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [reloadTick])

  const statusBreakdown = useMemo(() => computeOrderStatusBreakdown(orders), [orders])
  const salesSeries = useMemo(() => computeSalesSeries(orders), [orders])
  const topProducts = useMemo(() => computeTopSellingProducts(orders, 5), [orders])

  const pendingOrdersCount = useMemo(
    () => orders.filter((order) => order.status === 'Pending').length,
    [orders],
  )

  const lowStockItems = useMemo(
    () =>
      inventory
        .filter((item) => item.status !== 'archived' && (!item.inStock || item.stockCount <= 5))
        .slice(0, 6),
    [inventory],
  )

  const recentOrders = useMemo(() => orders.slice(0, 6), [orders])

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((idx) => (
            <div
              key={idx}
              aria-hidden="true"
              className="h-32 animate-pulse rounded-[var(--svc-radius-lg)] border border-ivory-border bg-ivory-pure"
            />
          ))}
        </div>
        <div className="h-64 animate-pulse rounded-[var(--svc-radius-lg)] border border-ivory-border bg-ivory-pure" />
      </div>
    )
  }

  if (error) {
    return (
      <Card variant="elevated" padding="lg" className="space-y-4 text-center py-12">
        <AlertCircle className="mx-auto size-8 text-danger" aria-hidden="true" />
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-semibold text-navy">
            Failed to Load Admin Dashboard
          </h2>
          <p className="mx-auto max-w-md text-sm text-charcoal-muted">{error}</p>
        </div>
        <div className="pt-1">
          <Button variant="primary" size="md" onClick={triggerReload}>
            Retry Request
          </Button>
        </div>
      </Card>
    )
  }

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: svcEase }}
      className="space-y-6"
    >
      {/* Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-charcoal-muted sm:text-sm">
          Live operational metrics calculated directly from MongoDB collections.
        </p>
        <Button
          variant="outline"
          size="sm"
          leftIcon={<RefreshCw className="size-3.5" aria-hidden="true" />}
          onClick={triggerReload}
        >
          Refresh Data
        </Button>
      </div>

      {/* 6 Core KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <AdminKpiCard
          label="Total Sales"
          value={formatInr(metrics?.nonCancelledOrderTotalInr ?? 0)}
          subtitle="Non-cancelled orders total"
          icon={IndianRupee}
          tone="teal"
        />
        <AdminKpiCard
          label="Total Orders"
          value={metrics?.totalOrders ?? 0}
          subtitle="All recorded customer orders"
          icon={Package}
          tone="navy"
        />
        <AdminKpiCard
          label="Total Customers"
          value={metrics?.totalCustomers ?? 0}
          subtitle="Registered customer accounts"
          icon={Users}
          tone="gold"
        />
        <AdminKpiCard
          label="Total Products"
          value={metrics?.totalProducts ?? 0}
          subtitle="Active & archived catalog SKUs"
          icon={Glasses}
          tone="navy"
        />
        <AdminKpiCard
          label="Pending Orders"
          value={pendingOrdersCount}
          subtitle="Orders awaiting confirmation"
          icon={Clock}
          tone="gold"
        />
        <AdminKpiCard
          label="Low Stock Products"
          value={(metrics?.lowStockProducts ?? 0) + (metrics?.outOfStockProducts ?? 0)}
          subtitle={`${metrics?.outOfStockProducts ?? 0} out of stock · ${metrics?.lowStockProducts ?? 0} low`}
          icon={AlertTriangle}
          tone={
            (metrics?.lowStockProducts ?? 0) + (metrics?.outOfStockProducts ?? 0) > 0
              ? 'danger'
              : 'teal'
          }
        />
      </div>

      {/* Sales Overview Chart + Order Status Summary */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <AdminSalesChart series={salesSeries} />
        </div>

        <Card variant="elevated" padding="md" className="space-y-4 xl:col-span-5">
          <div className="flex items-center justify-between border-b border-ivory-border pb-3">
            <div>
              <h2 className="font-display text-xl font-semibold text-navy">Order Status Summary</h2>
              <p className="text-xs text-charcoal-muted">Distribution across lifecycle stages</p>
            </div>
            <Link to="/admin/orders" className="text-xs font-semibold text-teal hover:underline">
              Manage Orders →
            </Link>
          </div>

          {orders.length === 0 ? (
            <div className="py-10 text-center text-sm text-charcoal-muted">
              No orders recorded yet.
            </div>
          ) : (
            <div className="space-y-3 pt-1">
              {statusBreakdown.map((row) => {
                const pct = orders.length > 0 ? Math.round((row.count / orders.length) * 100) : 0
                return (
                  <div key={row.status} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <OrderStatusBadge status={row.status} />
                      <span className="font-semibold text-navy tabular-nums">
                        {row.count} <span className="font-normal text-charcoal-muted">({pct}%)</span>
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-ivory-muted">
                      <div
                        style={{ width: `${pct}%` }}
                        className={`h-full rounded-full transition-all duration-300 ${
                          row.status === 'Cancelled'
                            ? 'bg-danger'
                            : row.status === 'Delivered' || row.status === 'Shipped'
                              ? 'bg-teal'
                              : row.status === 'Pending'
                                ? 'bg-gold'
                                : 'bg-navy'
                        }`}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Top-Selling Products & Low-Stock Alerts */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card variant="elevated" padding="md" className="space-y-4">
          <div className="flex items-center justify-between border-b border-ivory-border pb-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="size-4 text-teal" aria-hidden="true" />
              <h2 className="font-display text-xl font-semibold text-navy">Top-Selling Products</h2>
            </div>
            <Link to="/admin/products" className="text-xs font-semibold text-teal hover:underline">
              Catalog →
            </Link>
          </div>

          {topProducts.length === 0 ? (
            <div className="py-10 text-center text-sm text-charcoal-muted">
              No product sales recorded yet. Top sellers calculate automatically from persisted
              non-cancelled orders.
            </div>
          ) : (
            <ul className="divide-y divide-ivory-border">
              {topProducts.map((item, idx) => {
                const thumb = resolveProductImages(
                  item.image ? [item.image] : [],
                  item.slug,
                )[0]
                return (
                  <li
                    key={`${item.productId}-${idx}`}
                    className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-ivory text-xs font-bold text-navy">
                        {idx + 1}
                      </span>
                      <img
                        src={thumb}
                        alt={item.name}
                        className="size-11 shrink-0 rounded-[var(--svc-radius-sm)] border border-ivory-border object-cover"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-navy">{item.name}</p>
                        <p className="text-xs text-charcoal-muted">
                          {item.unitsSold} {item.unitsSold === 1 ? 'unit' : 'units'} sold
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 font-semibold text-teal tabular-nums">
                      {formatInr(item.revenueInr)}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>

        <Card variant="elevated" padding="md" className="space-y-4">
          <div className="flex items-center justify-between border-b border-ivory-border pb-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="size-4 text-[#8A6B36]" aria-hidden="true" />
              <h2 className="font-display text-xl font-semibold text-navy">Low-Stock Alerts</h2>
            </div>
            <Link to="/admin/inventory" className="text-xs font-semibold text-teal hover:underline">
              Update Stock →
            </Link>
          </div>

          {lowStockItems.length === 0 ? (
            <div className="py-10 text-center text-sm text-charcoal-muted">
              {inventory.length === 0
                ? 'No catalog products found in MongoDB.'
                : 'All catalog items currently hold healthy stock levels (> 5 units).'}
            </div>
          ) : (
            <ul className="divide-y divide-ivory-border">
              {lowStockItems.map((product) => (
                <li
                  key={product.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-navy">{product.name}</p>
                    <p className="text-xs text-charcoal-muted">
                      {getProductCategoryLabel(product.category)}
                    </p>
                  </div>
                  <Badge
                    variant={!product.inStock || product.stockCount === 0 ? 'danger' : 'gold'}
                    size="sm"
                    dot
                  >
                    {product.stockCount === 0 || !product.inStock
                      ? 'Out of Stock'
                      : `${product.stockCount} Left`}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Recent Orders Table */}
      <Card variant="elevated" padding="md" className="space-y-4">
        <div className="flex items-center justify-between border-b border-ivory-border pb-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-navy">Recent Orders</h2>
            <p className="text-xs text-charcoal-muted">Latest customer orders from MongoDB</p>
          </div>
          <Link
            to="/admin/orders"
            className="inline-flex items-center gap-1 text-xs font-semibold text-teal hover:underline sm:text-sm"
          >
            <span>All Orders</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <p className="py-10 text-center text-sm text-charcoal-muted">
            No customer orders have been placed yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="border-b border-ivory-border text-xs font-semibold tracking-wider text-charcoal-muted uppercase">
                <tr>
                  <th className="py-2.5 pr-4">Order ID</th>
                  <th className="py-2.5 pr-4">Customer</th>
                  <th className="py-2.5 pr-4">Date</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 pr-4">Payment</th>
                  <th className="py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-border">
                {recentOrders.map((order) => (
                  <tr key={order.orderId} className="hover:bg-ivory/60">
                    <td className="py-3 pr-4 font-semibold text-navy">{order.orderId}</td>
                    <td className="py-3 pr-4">
                      <p className="font-medium text-navy">{order.customer.fullName}</p>
                      <p className="text-xs text-charcoal-muted">{order.customer.email}</p>
                    </td>
                    <td className="py-3 pr-4 text-xs text-charcoal-muted">
                      {formatDate(order.createdAt)}
                    </td>
                    <td className="py-3 pr-4">
                      <OrderStatusBadge status={order.status} />
                    </td>
                    <td className="py-3 pr-4">
                      <Badge variant="outline" size="sm">
                        {order.paymentStatus ?? 'pending'}
                      </Badge>
                    </td>
                    <td className="py-3 text-right font-semibold text-navy tabular-nums">
                      {formatInr(order.pricing.finalTotalInr)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </motion.div>
  )
}

import { useEffect, useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Info, Package } from 'lucide-react'
import { Link } from 'react-router-dom'
import { OrderStatusBadge } from '../../components/account'
import { Badge, Card } from '../../components/common'
import { useAccount } from '../../context'
import { svcEase } from '../../styles/motion'
import type { OrderStatus } from '../../types/account'
import { cn } from '../../utils/cn'
import { handleProductImageError, resolveProductImage } from '../../utils/productAssets'
import { formatInr } from '../../utils/productPricing'

const ORDER_FILTER_OPTIONS: ('All' | OrderStatus)[] = [
  'All',
  'Pending',
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
]

function formatPaymentLabel(method: 'upi' | 'card' | 'cod'): string {
  if (method === 'upi') return 'UPI (Demo)'
  if (method === 'card') return 'Credit / Debit Card (Demo)'
  return 'Cash on Delivery (Demo)'
}

function formatDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

/**
 * Customer Orders listing page with status filters and transparent demo/sample labeling.
 */
export function AccountOrdersPage() {
  const prefersReducedMotion = Boolean(useReducedMotion())
  const { orders, isBackendAuthenticated } = useAccount()
  const [statusFilter, setStatusFilter] = useState<'All' | OrderStatus>('All')

  useEffect(() => {
    document.title = 'My Orders | Sakharkar Vision Care'
  }, [])

  const filteredOrders = useMemo(() => {
    if (statusFilter === 'All') return orders
    return orders.filter((order) => order.status === statusFilter)
  }, [orders, statusFilter])

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: svcEase }}
      className="space-y-6"
    >
      {!isBackendAuthenticated && (
        <Card variant="outlined" padding="md" className="border-gold/45 bg-ivory-pure">
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 size-5 shrink-0 text-gold" aria-hidden="true" />
            <div className="space-y-1 text-xs leading-relaxed sm:text-sm">
              <p className="font-semibold text-navy">Sample & Demo Order History</p>
              <p className="text-charcoal-muted">
                Orders shown below combine any Demo Checkout preview created in your browser with
                clearly labeled sample placeholder records so you can inspect tracking statuses.
              </p>
            </div>
          </div>
        </Card>
      )}

      {/* Header + Filter Chips */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-2xl font-semibold text-navy sm:text-3xl">
            My Orders ({filteredOrders.length})
          </h2>
          <Link to="/products" className="text-xs font-semibold text-teal hover:underline sm:text-sm">
            Shop Eyewear Collection →
          </Link>
        </div>

        <div
          role="group"
          aria-label="Filter orders by status"
          className="flex flex-wrap items-center gap-2"
        >
          {ORDER_FILTER_OPTIONS.map((option) => {
            const count =
              option === 'All'
                ? orders.length
                : orders.filter((o) => o.status === option).length
            const active = statusFilter === option
            return (
              <button
                key={option}
                type="button"
                onClick={() => setStatusFilter(option)}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
                  active
                    ? 'border-navy bg-navy text-ivory'
                    : 'border-ivory-border bg-ivory-pure text-charcoal hover:border-teal/60 hover:text-navy',
                )}
              >
                <span>{option}</span>
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.5 text-[10px] tabular-nums',
                    active ? 'bg-ivory/15 text-ivory' : 'bg-ivory-muted text-charcoal-muted',
                  )}
                >
                  {count}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Orders List */}
      {filteredOrders.length === 0 ? (
        <Card variant="elevated" padding="lg" className="py-12 text-center space-y-4">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full border border-gold/40 bg-ivory text-teal">
            <Package className="size-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h3 className="font-display text-xl font-semibold text-navy">
              No Orders With Status &ldquo;{statusFilter}&rdquo;
            </h3>
            <p className="text-sm text-charcoal-muted">
              Select &ldquo;All&rdquo; to view all sample and demo preview orders in this session.
            </p>
          </div>
          {statusFilter !== 'All' && (
            <button
              type="button"
              onClick={() => setStatusFilter('All')}
              className="inline-flex cursor-pointer items-center rounded-[var(--svc-radius-md)] bg-teal px-5 py-2.5 text-sm font-semibold text-ivory hover:bg-teal-hover"
            >
              Show All Orders
            </button>
          )}
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const totalQty = order.items.reduce((acc, item) => acc + item.quantity, 0)
            return (
              <Card key={order.orderId} variant="elevated" padding="md" className="space-y-4">
                {/* Order Top Metadata */}
                <div className="flex flex-col justify-between gap-3 border-b border-ivory-border pb-3 sm:flex-row sm:items-center">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-lg font-semibold text-navy">
                        {order.orderId}
                      </span>
                      <OrderStatusBadge status={order.status} />
                      {order.isDemoOrder && (
                        <Badge variant="outline">
                          {order.isSampleData ? 'Sample Placeholder' : 'Demo Checkout Preview'}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-charcoal-muted">
                      Ordered on {formatDate(order.createdAt)} · Payment:{' '}
                      {order.isDemoOrder
                        ? formatPaymentLabel(order.paymentMethod)
                        : order.paymentMethod.toUpperCase()}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:text-right">
                    <div>
                      <p className="text-[11px] font-semibold tracking-wider text-charcoal-muted uppercase">
                        Order Total ({totalQty} {totalQty === 1 ? 'item' : 'items'})
                      </p>
                      <p className="font-display text-xl font-semibold text-navy tabular-nums">
                        {formatInr(order.pricing.finalTotalInr)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Line Items Preview */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {order.items.map((item) => (
                    <div
                      key={`${order.orderId}-${item.productId}-${item.variantName}`}
                      className="flex items-center gap-3 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory/50 p-2.5"
                    >
                      <img
                        src={resolveProductImage(item.image, item.slug)}
                        alt={item.name}
                        onError={(e) => handleProductImageError(e, item.slug)}
                        className="size-14 shrink-0 rounded-[var(--svc-radius-sm)] border border-ivory-border object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <Link
                          to={`/products/${item.slug}`}
                          className="block truncate text-sm font-semibold text-navy hover:text-teal"
                        >
                          {item.name}
                        </Link>
                        <p className="text-xs text-charcoal-muted">
                          {item.variantName} · Qty {item.quantity}
                        </p>
                        <p className="text-xs font-semibold text-navy tabular-nums">
                          {formatInr(item.lineTotalInr)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Footer Action */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <p className="text-xs text-charcoal-muted">{order.paymentStatusNote}</p>
                  <Link
                    to={`/account/orders/${encodeURIComponent(order.orderId)}`}
                    className="inline-flex items-center gap-1.5 rounded-[var(--svc-radius-md)] bg-navy px-4 py-2 text-xs font-semibold text-ivory transition-colors hover:bg-teal sm:text-sm"
                  >
                    <span>Track & View Details</span>
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </motion.div>
  )
}

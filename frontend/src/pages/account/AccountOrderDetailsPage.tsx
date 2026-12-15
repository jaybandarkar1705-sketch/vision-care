import { useEffect } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import {
  ArrowLeft,
  Check,
  CreditCard,
  Info,
  MapPin,
  Package,
  XCircle,
} from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { OrderStatusBadge } from '../../components/account'
import { Badge, Card } from '../../components/common'
import { useAccount } from '../../context'
import { svcEase } from '../../styles/motion'
import type { OrderStatus } from '../../types/account'
import { cn } from '../../utils/cn'
import { handleProductImageError, resolveProductImage } from '../../utils/productAssets'
import { formatInr } from '../../utils/productPricing'

const TRACKER_STEPS: Exclude<OrderStatus, 'Cancelled'>[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
]

function formatDateTime(iso?: string): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatPaymentMethod(method: 'upi' | 'card' | 'cod', upiHandle?: string): string {
  if (method === 'upi') {
    return upiHandle ? `UPI (${upiHandle}) — Demo` : 'UPI — Demo'
  }
  if (method === 'card') return 'Credit / Debit Card — Demo (details not stored)'
  return 'Cash on Delivery — Demo'
}

/**
 * Detailed Order view with a visual progress tracker across Pending → Delivered
 * or transparent Cancelled state, itemized eyewear rows, and shipping details.
 */
export function AccountOrderDetailsPage() {
  const prefersReducedMotion = Boolean(useReducedMotion())
  const { orderId } = useParams()
  const { orders } = useAccount()

  const decodedId = orderId ? decodeURIComponent(orderId) : ''
  const order = orders.find((candidate) => candidate.orderId === decodedId)

  useEffect(() => {
    document.title = order
      ? `Order ${order.orderId} | Sakharkar Vision Care`
      : 'Order Not Found | Sakharkar Vision Care'
  }, [order])

  if (!order) {
    return (
      <Card variant="elevated" padding="lg" className="py-12 text-center space-y-4">
        <div className="mx-auto flex size-14 items-center justify-center rounded-full border border-gold/40 bg-ivory text-navy">
          <Package className="size-6" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h2 className="font-display text-2xl font-semibold text-navy">Order Not Found</h2>
          <p className="mx-auto max-w-md text-sm text-charcoal-muted">
            We could not locate an order matching &ldquo;{decodedId}&rdquo; in your current demo
            session.
          </p>
        </div>
        <Link
          to="/account/orders"
          className="inline-flex items-center gap-2 rounded-[var(--svc-radius-md)] bg-teal px-5 py-2.5 text-sm font-semibold text-ivory hover:bg-teal-hover"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>Back to My Orders</span>
        </Link>
      </Card>
    )
  }

  const isCancelled = order.status === 'Cancelled'
  const activeStepIndex = isCancelled
    ? -1
    : TRACKER_STEPS.indexOf(order.status as Exclude<OrderStatus, 'Cancelled'>)

  const timelineByStatus = new Map(order.timeline.map((step) => [step.status, step]))

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: svcEase }}
      className="space-y-6"
    >
      {/* Back Link & Header */}
      <div className="flex flex-col justify-between gap-3 border-b border-ivory-border pb-4 sm:flex-row sm:items-center">
        <div className="space-y-1.5">
          <Link
            to="/account/orders"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal hover:underline"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span>Back to My Orders</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-2xl font-semibold text-navy sm:text-3xl">
              {order.orderId}
            </h2>
            <OrderStatusBadge status={order.status} />
            {order.isDemoOrder && (
              <Badge variant="outline">
                {order.isSampleData ? 'Sample Placeholder' : 'Demo Checkout'}
              </Badge>
            )}
          </div>
          <p className="text-xs text-charcoal-muted">
            Created on {formatDateTime(order.createdAt)}
          </p>
        </div>

        <div className="sm:text-right">
          <span className="text-xs font-semibold tracking-wider text-charcoal-muted uppercase">
            Order Total
          </span>
          <p className="font-display text-2xl font-semibold text-navy tabular-nums">
            {formatInr(order.pricing.finalTotalInr)}
          </p>
        </div>
      </div>

      {/* Honest Disclaimer */}
      <div className="flex items-start gap-2.5 rounded-[var(--svc-radius-md)] border border-gold/40 bg-ivory-pure p-3.5 text-xs leading-relaxed text-charcoal-muted sm:text-sm">
        <Info className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden="true" />
        <span>{order.paymentStatusNote}</span>
      </div>

      {/* Visual Order Progress Tracker */}
      <Card variant="elevated" padding="lg" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-xl font-semibold text-navy">Order Progress Tracker</h3>
          <OrderStatusBadge status={order.status} />
        </div>

        {isCancelled ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-[var(--svc-radius-md)] border border-danger/35 bg-danger/5 p-4 text-sm">
              <XCircle className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-semibold text-danger">
                  {order.isDemoOrder ? 'Order Cancelled (Sample Preview)' : 'Order Cancelled'}
                </p>
                <p className="text-xs leading-relaxed text-charcoal">
                  {timelineByStatus.get('Cancelled')?.note ??
                    'This sample order was marked as cancelled before dispatch.'}
                </p>
                {timelineByStatus.get('Cancelled')?.timestamp && (
                  <p className="text-[11px] text-charcoal-muted">
                    Updated: {formatDateTime(timelineByStatus.get('Cancelled')?.timestamp)}
                  </p>
                )}
              </div>
            </div>

            {order.timeline.length > 0 && (
              <ol className="space-y-2 border-l-2 border-ivory-border pl-4 text-xs">
                {order.timeline.map((step) => (
                  <li key={`${step.status}-${step.timestamp ?? ''}`} className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-navy">{step.status}</span>
                      {step.timestamp && (
                        <span className="text-charcoal-muted">{formatDateTime(step.timestamp)}</span>
                      )}
                    </div>
                    <p className="text-charcoal-muted">{step.note}</p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            {/* Step Progress Track */}
            <ol
              aria-label="Order fulfillment progress"
              className="grid grid-cols-1 gap-4 md:grid-cols-5 md:gap-2"
            >
              {TRACKER_STEPS.map((step, index) => {
                const completed = index <= activeStepIndex
                const isCurrent = index === activeStepIndex
                const timelineEntry = timelineByStatus.get(step)
                return (
                  <li
                    key={step}
                    className="relative flex items-start gap-3 md:flex-col md:items-center md:text-center"
                  >
                    {/* Desktop Connector Line */}
                    {index < TRACKER_STEPS.length - 1 && (
                      <div
                        aria-hidden="true"
                        className={cn(
                          'hidden md:block absolute top-4 left-[calc(50%+18px)] right-[calc(-50%+18px)] h-0.5',
                          index < activeStepIndex ? 'bg-teal' : 'bg-ivory-border',
                        )}
                      />
                    )}

                    <div
                      className={cn(
                        'relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition-colors',
                        isCurrent
                          ? 'border-gold bg-navy text-ivory ring-4 ring-gold/25'
                          : completed
                            ? 'border-teal bg-teal text-ivory'
                            : 'border-ivory-border bg-ivory-pure text-charcoal-muted',
                      )}
                    >
                      {completed ? (
                        <Check className="size-4" aria-hidden="true" />
                      ) : (
                        <span>{index + 1}</span>
                      )}
                    </div>

                    <div className="space-y-0.5">
                      <p
                        className={cn(
                          'text-xs font-semibold sm:text-sm',
                          completed ? 'text-navy' : 'text-charcoal-muted',
                        )}
                      >
                        {step}
                      </p>
                      {timelineEntry?.timestamp && (
                        <p className="text-[11px] text-charcoal-muted">
                          {formatDateTime(timelineEntry.timestamp)}
                        </p>
                      )}
                    </div>
                  </li>
                )
              })}
            </ol>

            {/* Activity Notes Log */}
            {order.timeline.length > 0 && (
              <div className="rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory/60 p-4 space-y-2.5">
                <p className="text-xs font-semibold tracking-wider text-charcoal-muted uppercase">
                  Status Log
                </p>
                <ul className="space-y-2 text-xs">
                  {order.timeline.map((step) => (
                    <li key={`${step.status}-${step.timestamp ?? ''}`} className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between">
                      <div>
                        <span className="font-semibold text-navy">{step.status}:</span>{' '}
                        <span className="text-charcoal">{step.note}</span>
                      </div>
                      {step.timestamp && (
                        <span className="shrink-0 text-charcoal-muted">
                          {formatDateTime(step.timestamp)}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Itemized Products */}
      <Card variant="elevated" padding="md" className="space-y-4">
        <h3 className="font-display text-xl font-semibold text-navy border-b border-ivory-border pb-3">
          Items in Order ({order.items.reduce((sum, item) => sum + item.quantity, 0)})
        </h3>

        <div className="divide-y divide-ivory-border">
          {order.items.map((item) => (
            <div
              key={`${item.productId}-${item.variantName}`}
              className="flex flex-col justify-between gap-4 py-3.5 first:pt-1 last:pb-1 sm:flex-row sm:items-center"
            >
              <div className="flex items-center gap-4">
                <Link to={`/products/${item.slug}`} className="shrink-0">
                  <img
                    src={resolveProductImage(item.image, item.slug)}
                    alt={item.name}
                    onError={(e) => handleProductImageError(e, item.slug)}
                    className="size-16 rounded-[var(--svc-radius-md)] border border-ivory-border object-cover"
                  />
                </Link>
                <div className="space-y-1">
                  <Link
                    to={`/products/${item.slug}`}
                    className="font-display text-lg font-semibold text-navy hover:text-teal"
                  >
                    {item.name}
                  </Link>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-charcoal-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="size-3 rounded-full ring-1 ring-navy/25"
                        style={{ backgroundColor: item.variantHex }}
                        aria-hidden="true"
                      />
                      <span>{item.variantName}</span>
                    </span>
                    <span>·</span>
                    <span>Unit: {formatInr(item.unitPriceInr)}</span>
                    <span>·</span>
                    <span>Qty: {item.quantity}</span>
                  </div>
                </div>
              </div>

              <div className="font-semibold text-navy tabular-nums sm:text-right">
                {formatInr(item.lineTotalInr)}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Delivery & Payment Breakdown */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card variant="elevated" padding="md" className="space-y-3">
          <div className="flex items-center gap-2 border-b border-ivory-border pb-2.5">
            <MapPin className="size-4 text-teal" aria-hidden="true" />
            <h3 className="font-display text-lg font-semibold text-navy">Delivery Details</h3>
          </div>
          <div className="space-y-1 text-sm text-charcoal">
            <p className="font-semibold text-navy">{order.customer.fullName}</p>
            <p>
              {order.shippingAddress.houseFlat}, {order.shippingAddress.streetArea}
            </p>
            <p>
              {order.shippingAddress.city}, {order.shippingAddress.state} -{' '}
              {order.shippingAddress.pincode}
            </p>
            {order.shippingAddress.landmark && (
              <p className="text-xs text-charcoal-muted">
                Landmark: {order.shippingAddress.landmark}
              </p>
            )}
            <p className="pt-2 text-xs text-charcoal-muted">
              {order.customer.email} · {order.customer.phone}
            </p>
          </div>
        </Card>

        <Card variant="elevated" padding="md" className="space-y-3">
          <div className="flex items-center gap-2 border-b border-ivory-border pb-2.5">
            <CreditCard className="size-4 text-teal" aria-hidden="true" />
            <h3 className="font-display text-lg font-semibold text-navy">Payment & Summary</h3>
          </div>
          <p className="text-xs font-medium text-charcoal-muted">
            Method: {formatPaymentMethod(order.paymentMethod, order.upiHandle)}
          </p>
          <dl className="space-y-2 border-t border-ivory-border pt-2.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-charcoal-muted">Subtotal</dt>
              <dd className="font-medium text-navy tabular-nums">
                {formatInr(order.pricing.subtotalInr)}
              </dd>
            </div>
            {order.pricing.discountInr > 0 && (
              <div className="flex justify-between text-teal">
                <dt>
                  Discount
                  {order.pricing.appliedCouponCode
                    ? ` (${order.pricing.appliedCouponCode})`
                    : ''}
                </dt>
                <dd className="font-medium tabular-nums">
                  -{formatInr(order.pricing.discountInr)}
                </dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-charcoal-muted">Delivery Charges</dt>
              <dd className="font-medium text-navy tabular-nums">
                {order.pricing.shippingInr === 0 ? 'Complimentary' : formatInr(order.pricing.shippingInr)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-ivory-border pt-2 text-base font-bold text-navy">
              <dt>Final Total</dt>
              <dd className="tabular-nums">{formatInr(order.pricing.finalTotalInr)}</dd>
            </div>
          </dl>
        </Card>
      </div>
    </motion.div>
  )
}

import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { AlertCircle, CreditCard, MapPin, User, X } from 'lucide-react'
import { ApiClientError } from '../../services'
import { svcEase } from '../../styles/motion'
import type { CustomerOrder, OrderStatus } from '../../types/account'
import { ORDER_STATUS_LIST } from '../../utils/adminAnalytics'
import { resolveProductImages } from '../../utils/productAssets'
import { formatInr } from '../../utils/productPricing'
import { OrderStatusBadge } from '../account'
import { Badge, Button } from '../common'
import { AdminConfirmDialog } from './AdminConfirmDialog'

export interface OrderDetailDrawerProps {
  order: CustomerOrder | null
  onClose: () => void
  onUpdateStatus: (orderId: string, nextStatus: OrderStatus, note?: string) => Promise<void>
}

function formatDateTime(iso?: string): string {
  if (!iso) return ''
  const dt = new Date(iso)
  if (Number.isNaN(dt.getTime())) return iso
  return dt.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function OrderDrawerInner({
  order,
  onClose,
  onUpdateStatus,
}: {
  order: CustomerOrder
  onClose: () => void
  onUpdateStatus: (orderId: string, nextStatus: OrderStatus, note?: string) => Promise<void>
}) {
  const prefersReducedMotion = Boolean(useReducedMotion())
  const [selectedStatus, setSelectedStatus] = useState<OrderStatus>(order.status)
  const [auditNote, setAuditNote] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [isUpdating, setIsUpdating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isUpdating && !confirmOpen) {
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isUpdating, confirmOpen, onClose])

  const handleConfirmStatusUpdate = async () => {
    setError(null)
    setIsUpdating(true)
    try {
      await onUpdateStatus(order.orderId, selectedStatus, auditNote)
      setConfirmOpen(false)
      setAuditNote('')
    } catch (err) {
      setConfirmOpen(false)
      setError(
        err instanceof ApiClientError ? err.message : 'Unable to update order status.',
      )
    } finally {
      setIsUpdating(false)
    }
  }

  const unchanged = selectedStatus === order.status

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-order-drawer-title"
      className="fixed inset-0 z-50 flex justify-end"
    >
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => !isUpdating && onClose()}
        className="fixed inset-0 bg-navy/60 backdrop-blur-xs"
        aria-hidden="true"
      />

      <motion.aside
        initial={prefersReducedMotion ? false : { x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ duration: 0.25, ease: svcEase }}
        className="relative z-10 flex h-full w-full max-w-xl flex-col bg-ivory-pure shadow-[var(--svc-shadow-lg)]"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-gold/25 bg-navy px-6 py-5 text-ivory">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="admin-order-drawer-title" className="font-display text-2xl font-semibold">
                {order.orderId}
              </h2>
              <OrderStatusBadge status={order.status} />
            </div>
            <p className="text-xs text-ivory/75">
              Placed {formatDateTime(order.createdAt)}
            </p>
          </div>
          <button
            type="button"
            disabled={isUpdating}
            onClick={onClose}
            aria-label="Close order drawer"
            className="cursor-pointer rounded-full p-1.5 text-ivory/80 hover:bg-ivory/10 hover:text-ivory"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[var(--svc-radius-md)] border border-danger/35 bg-[var(--svc-danger-soft)] p-3.5 text-sm text-danger"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {/* Status Update Panel */}
          <div className="space-y-3 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory/70 p-4">
            <h3 className="font-display text-lg font-semibold text-navy">
              Update Order Status
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-xs font-semibold text-navy">
                <span>Order Status</span>
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value as OrderStatus)}
                  className="min-h-10 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory-pure px-3 text-sm text-charcoal outline-none focus:border-teal"
                >
                  {ORDER_STATUS_LIST.map((statusOption) => (
                    <option key={statusOption} value={statusOption}>
                      {statusOption}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 text-xs font-semibold text-navy">
                <span>Audit Note (Optional)</span>
                <input
                  type="text"
                  value={auditNote}
                  onChange={(e) => setAuditNote(e.target.value)}
                  placeholder="Optional staff note..."
                  className="min-h-10 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory-pure px-3 text-sm text-charcoal outline-none focus:border-teal"
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <p className="text-[11px] text-charcoal-muted">
                {selectedStatus === 'Cancelled'
                  ? 'Cancelling restores item stock automatically on the backend.'
                  : 'Confirmation is requested before saving status changes.'}
              </p>
              <Button
                variant="primary"
                size="sm"
                disabled={unchanged || isUpdating}
                onClick={() => setConfirmOpen(true)}
              >
                Update Status
              </Button>
            </div>
          </div>

          {/* Customer & Shipping */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 rounded-[var(--svc-radius-md)] border border-ivory-border p-4 text-sm">
              <div className="flex items-center gap-2 font-semibold text-navy">
                <User className="size-4 text-teal" aria-hidden="true" />
                <span>Customer</span>
              </div>
              <p className="font-medium text-navy">{order.customer.fullName}</p>
              <p className="text-xs text-charcoal-muted break-all">{order.customer.email}</p>
              <p className="text-xs text-charcoal-muted">{order.customer.phone}</p>
            </div>

            <div className="space-y-1.5 rounded-[var(--svc-radius-md)] border border-ivory-border p-4 text-sm">
              <div className="flex items-center gap-2 font-semibold text-navy">
                <MapPin className="size-4 text-teal" aria-hidden="true" />
                <span>Shipping Snapshot</span>
              </div>
              <p className="text-charcoal">{order.shippingAddress.houseFlat}</p>
              <p className="text-xs text-charcoal-muted">{order.shippingAddress.streetArea}</p>
              <p className="text-xs text-charcoal-muted">
                {order.shippingAddress.city}, {order.shippingAddress.state} -{' '}
                {order.shippingAddress.pincode}
              </p>
              {order.shippingAddress.landmark && (
                <p className="text-[11px] text-charcoal-muted">
                  Landmark: {order.shippingAddress.landmark}
                </p>
              )}
            </div>
          </div>

          {/* Payment Disclosure (Never falsely marked paid) */}
          <div className="space-y-2 rounded-[var(--svc-radius-md)] border border-ivory-border p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold text-navy">
                <CreditCard className="size-4 text-teal" aria-hidden="true" />
                <span>Payment Details</span>
              </div>
              <Badge variant={order.paymentStatus === 'paid' ? 'teal' : 'gold'} size="sm">
                Status: {order.paymentStatus ?? 'pending'}
              </Badge>
            </div>
            <p className="text-xs text-charcoal-muted">
              Method: <span className="font-semibold uppercase text-navy">{order.paymentMethod}</span>
              {order.upiHandle ? ` (${order.upiHandle})` : ''}
            </p>
            <p className="text-xs leading-relaxed text-charcoal-muted">
              {order.paymentStatusNote}
            </p>
          </div>

          {/* Items */}
          <div className="space-y-3">
            <h3 className="font-display text-lg font-semibold text-navy">
              Order Items ({order.items.reduce((sum, item) => sum + item.quantity, 0)})
            </h3>
            <div className="divide-y divide-ivory-border rounded-[var(--svc-radius-md)] border border-ivory-border">
              {order.items.map((item) => {
                const resolvedImg = resolveProductImages(
                  item.image ? [item.image] : [],
                  item.slug,
                )[0]
                return (
                  <div
                    key={`${item.productId}-${item.variantName}`}
                    className="flex items-center gap-3 p-3"
                  >
                    <img
                      src={resolvedImg}
                      alt={item.name}
                      className="size-12 shrink-0 rounded-[var(--svc-radius-sm)] border border-ivory-border object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-navy">{item.name}</p>
                      <p className="text-xs text-charcoal-muted">
                        {item.variantName} · Qty {item.quantity} × {formatInr(item.unitPriceInr)}
                      </p>
                    </div>
                    <span className="font-semibold text-navy tabular-nums">
                      {formatInr(item.lineTotalInr)}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Totals */}
          <dl className="space-y-1.5 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory/40 p-4 text-sm">
            <div className="flex justify-between text-charcoal-muted">
              <dt>Subtotal</dt>
              <dd className="tabular-nums">{formatInr(order.pricing.subtotalInr)}</dd>
            </div>
            {order.pricing.discountInr > 0 && (
              <div className="flex justify-between text-teal">
                <dt>
                  Discount
                  {order.pricing.appliedCouponCode ? ` (${order.pricing.appliedCouponCode})` : ''}
                </dt>
                <dd className="tabular-nums">-{formatInr(order.pricing.discountInr)}</dd>
              </div>
            )}
            <div className="flex justify-between text-charcoal-muted">
              <dt>Shipping Charges</dt>
              <dd className="tabular-nums">
                {order.pricing.shippingInr === 0 ? 'Free' : formatInr(order.pricing.shippingInr)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-ivory-border pt-2 font-semibold text-navy">
              <dt>Order Total</dt>
              <dd className="text-base tabular-nums">{formatInr(order.pricing.finalTotalInr)}</dd>
            </div>
          </dl>

          {/* Status History */}
          {order.timeline.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="font-display text-lg font-semibold text-navy">Order History Log</h3>
              <ol className="space-y-2.5 border-l-2 border-ivory-border pl-4 text-xs">
                {order.timeline.map((step, idx) => (
                  <li key={`${step.status}-${idx}`} className="space-y-0.5">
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
            </div>
          )}
        </div>
      </motion.aside>

      <AdminConfirmDialog
        open={confirmOpen}
        title={`Change Status to "${selectedStatus}"?`}
        description={
          selectedStatus === 'Cancelled'
            ? `Order ${order.orderId} will be marked Cancelled and product stock quantities will be restored on the backend.`
            : `Order ${order.orderId} will move from "${order.status}" to "${selectedStatus}".`
        }
        confirmLabel={`Confirm ${selectedStatus}`}
        tone={selectedStatus === 'Cancelled' ? 'danger' : 'primary'}
        isLoading={isUpdating}
        onConfirm={() => void handleConfirmStatusUpdate()}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  )
}

/**
 * Slide-over inspection drawer for complete order details and confirmed status updates.
 */
export function OrderDetailDrawer({
  order,
  onClose,
  onUpdateStatus,
}: OrderDetailDrawerProps) {
  return (
    <AnimatePresence>
      {order && (
        <OrderDrawerInner
          key={order.orderId}
          order={order}
          onClose={onClose}
          onUpdateStatus={onUpdateStatus}
        />
      )}
    </AnimatePresence>
  )
}

import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Tag, Truck, X } from 'lucide-react'
import type { CartTotals, DetailedCartLine } from '../../utils/cartPricing'
import { DEMO_COUPONS, SHIPPING_CONFIG } from '../../utils/cartPricing'
import { formatInr } from '../../utils/productPricing'
import { Badge, Button, Card, Input } from '../common'

export interface OrderSummaryCardProps {
  lines: DetailedCartLine[]
  totals: CartTotals
  appliedCouponCode: string
  onApplyCoupon?: (code: string) => void
  onRemoveCoupon?: () => void
  showLineItems?: boolean
  showCouponForm?: boolean
  actions?: ReactNode
}

/**
 * Shared order summary card displaying subtotal, configurable shipping, demo coupon UI, and total.
 */
export function OrderSummaryCard({
  lines,
  totals,
  appliedCouponCode,
  onApplyCoupon,
  onRemoveCoupon,
  showLineItems = false,
  showCouponForm = true,
  actions,
}: OrderSummaryCardProps) {
  const [couponInput, setCouponInput] = useState('')
  const [localError, setLocalError] = useState<string | undefined>(undefined)

  const handleCouponSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = couponInput.trim().toUpperCase()
    if (!trimmed) {
      setLocalError('Enter a demo coupon code (e.g. VISION10).')
      return
    }
    setLocalError(undefined)
    onApplyCoupon?.(trimmed)
    setCouponInput('')
  }

  const shippingProgress = Math.min(
    100,
    Math.round(
      ((totals.subtotalInr - totals.discountInr) /
        SHIPPING_CONFIG.freeShippingThresholdInr) *
        100,
    ),
  )

  return (
    <Card variant="elevated" padding="lg" className="space-y-5">
      <div className="flex items-center justify-between border-b border-ivory-border pb-3">
        <h2 className="font-display text-2xl font-semibold text-navy">Order Summary</h2>
        <Badge variant="gold" size="sm">
          Demo Pricing
        </Badge>
      </div>

      {/* Optional Compact Line-Item Preview for Checkout */}
      {showLineItems && lines.length > 0 && (
        <ul className="divide-y divide-ivory-border border-b border-ivory-border pb-3">
          {lines.map((line) => (
            <li
              key={`${line.product.id}-${line.variant.name}`}
              className="flex items-center gap-3 py-2.5"
            >
              <img
                src={line.product.images[0]}
                alt={line.product.alt}
                className="size-12 shrink-0 rounded-[var(--svc-radius-sm)] border border-ivory-border object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-navy">
                  {line.product.name}
                </p>
                <p className="text-xs text-charcoal-muted">
                  {line.variant.name} · Qty {line.quantity}
                </p>
              </div>
              <span className="shrink-0 text-sm font-semibold text-navy">
                {formatInr(line.lineSubtotalInr)}
              </span>
            </li>
          ))}
        </ul>
      )}

      {/* Configurable Free Shipping Progress Indicator */}
      {totals.subtotalInr > 0 && (
        <div className="space-y-2 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory p-3.5">
          <div className="flex items-center gap-2 text-xs font-medium text-navy">
            <Truck className="size-4 shrink-0 text-teal" aria-hidden="true" />
            <span>
              {totals.freeShippingRemainingInr === 0
                ? 'Qualifies for complimentary standard delivery (demo rule).'
                : `Add ${formatInr(totals.freeShippingRemainingInr)} more for free shipping (orders ≥ ${formatInr(SHIPPING_CONFIG.freeShippingThresholdInr)}).`}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-ivory-border">
            <div
              className="h-full rounded-full bg-teal transition-[width] duration-300"
              style={{ width: `${Math.max(8, shippingProgress)}%` }}
            />
          </div>
        </div>
      )}

      {/* Coupon / Discount UI */}
      {showCouponForm && onApplyCoupon && (
        <div className="space-y-2.5 border-b border-ivory-border pb-4">
          {totals.appliedCoupon ? (
            <div className="flex items-center justify-between gap-2 rounded-[var(--svc-radius-sm)] border border-teal/35 bg-[var(--svc-teal-soft)] px-3 py-2 text-xs">
              <div className="min-w-0">
                <p className="font-semibold text-navy">
                  Code Applied: {totals.appliedCoupon.code}
                </p>
                <p className="text-charcoal-muted">{totals.appliedCoupon.description}</p>
              </div>
              {onRemoveCoupon && (
                <button
                  type="button"
                  onClick={onRemoveCoupon}
                  aria-label="Remove coupon"
                  className="cursor-pointer rounded p-1 text-navy hover:text-danger"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          ) : (
            <form onSubmit={handleCouponSubmit} noValidate className="space-y-2">
              <div className="flex items-start gap-2">
                <div className="flex-1">
                  <Input
                    aria-label="Discount or coupon code"
                    placeholder="Coupon code (e.g. VISION10)"
                    value={couponInput}
                    onChange={(e) => {
                      setCouponInput(e.target.value)
                      if (localError) setLocalError(undefined)
                    }}
                    error={
                      localError ??
                      (appliedCouponCode ? totals.couponError ?? undefined : undefined)
                    }
                    leftIcon={<Tag className="size-4" />}
                  />
                </div>
                <Button type="submit" variant="outline" size="md" className="shrink-0">
                  Apply
                </Button>
              </div>
              <p className="text-[11px] text-charcoal-muted">
                Demo UI codes: <span className="font-semibold text-navy">VISION10</span> or{' '}
                <span className="font-semibold text-navy">WELCOME300</span> (orders ≥{' '}
                {formatInr(DEMO_COUPONS.WELCOME300.minSubtotalInr)}).
              </p>
            </form>
          )}
        </div>
      )}

      {/* Totals Breakdown */}
      <dl className="space-y-2.5 text-sm">
        <div className="flex items-center justify-between text-charcoal-muted">
          <dt>Subtotal</dt>
          <dd className="font-medium text-navy">{formatInr(totals.subtotalInr)}</dd>
        </div>

        {totals.discountInr > 0 && (
          <div className="flex items-center justify-between text-teal">
            <dt>Discount ({totals.appliedCoupon?.code})</dt>
            <dd className="font-semibold">−{formatInr(totals.discountInr)}</dd>
          </div>
        )}

        <div className="flex items-center justify-between text-charcoal-muted">
          <dt>Shipping Charges</dt>
          <dd className="font-medium text-navy">
            {totals.shippingInr === 0 ? (
              <span className="font-semibold text-teal">Free</span>
            ) : (
              formatInr(totals.shippingInr)
            )}
          </dd>
        </div>

        <div className="flex items-center justify-between border-t border-ivory-border pt-3 text-base font-semibold text-navy">
          <dt>Final Order Total</dt>
          <dd className="text-xl">{formatInr(totals.finalTotalInr)}</dd>
        </div>
      </dl>

      {actions && <div className="space-y-2.5 pt-1">{actions}</div>}
    </Card>
  )
}

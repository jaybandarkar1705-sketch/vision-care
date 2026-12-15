import { useEffect } from 'react'
import {
  ArrowRight,
  CheckCircle2,
  Info,
  MapPin,
  PackageCheck,
  User,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge, Card } from '../../components/common'
import { AppShell, Container, Footer, Navbar, Section } from '../../components/layout'
import { useCart } from '../../context'
import { handleProductImageError, resolveProductImage } from '../../utils/productAssets'
import { formatInr } from '../../utils/productPricing'

const PAYMENT_LABELS: Record<'upi' | 'card' | 'cod', string> = {
  upi: 'UPI (Demo Preview)',
  card: 'Credit / Debit Card (Gateway Pending)',
  cod: 'Cash on Delivery (Demo Preview)',
}

/**
 * Demo Order Confirmation view clearly separating simulated checkout review from live backend ordering.
 */
export function OrderConfirmationPage() {
  const { latestDemoOrder } = useCart()
  const isLiveOrder = Boolean(latestDemoOrder && !latestDemoOrder.isDemoOrder)

  useEffect(() => {
    document.title = isLiveOrder
      ? 'Order Recorded | Sakharkar Vision Care'
      : 'Demo Order Summary | Sakharkar Vision Care'
  }, [isLiveOrder])

  return (
    <AppShell header={<Navbar />} footer={<Footer />}>
      <Section surface="navy" spacing="sm" className="border-b border-gold/25">
        <Container>
          <Badge variant="gold" dot>
            {isLiveOrder
              ? 'Customer Order · Persisted in MongoDB'
              : 'Demo Checkout Preview · Stage 6'}
          </Badge>
          <h1 className="mt-2 font-display text-3xl font-semibold text-ivory sm:text-4xl">
            {isLiveOrder ? 'Order Confirmation' : 'Order Confirmation Preview'}
          </h1>
        </Container>
      </Section>

      <Section surface="ivory" spacing="lg">
        <Container size="narrow">
          {!latestDemoOrder ? (
            <Card variant="elevated" padding="lg" className="space-y-5 py-14 text-center">
              <div className="mx-auto flex size-14 items-center justify-center rounded-full border border-ivory-border bg-ivory text-teal">
                <PackageCheck className="size-6" aria-hidden="true" />
              </div>
              <h2 className="font-display text-3xl font-semibold text-navy">
                No Active Demo Order Found
              </h2>
              <p className="mx-auto max-w-md text-sm text-charcoal-muted">
                Add eyewear frames to your cart and complete the demo checkout form to
                preview an order summary.
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <Link
                  to="/eyeglasses"
                  className="inline-flex min-h-11 items-center rounded-[var(--svc-radius-md)] bg-teal px-5 text-sm font-semibold text-ivory hover:bg-teal-hover"
                >
                  Continue Shopping
                </Link>
                <Link
                  to="/cart"
                  className="inline-flex min-h-11 items-center rounded-[var(--svc-radius-md)] border border-navy/25 px-5 text-sm font-semibold text-navy hover:bg-navy/5"
                >
                  View Cart
                </Link>
              </div>
            </Card>
          ) : (
            <div className="space-y-6">
              {/* Honest Order / Payment Status Banner */}
              <div
                role="status"
                className="flex items-start gap-3 rounded-[var(--svc-radius-lg)] border border-gold/50 bg-[var(--svc-gold-soft)] p-4 text-xs leading-relaxed text-navy sm:text-sm"
              >
                <Info className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden="true" />
                <div>
                  <p className="font-semibold">
                    {isLiveOrder
                      ? 'Order Saved — Payment Gateway Not Yet Verified'
                      : 'Demo Checkout Summary Only — No Real Payment Processed'}
                  </p>
                  <p className="mt-0.5 text-charcoal-muted">
                    {latestDemoOrder.paymentStatusNote}
                  </p>
                </div>
              </div>

              {/* Confirmation Hero Card */}
              <Card variant="elevated" padding="lg" className="space-y-6">
                <div className="flex flex-col items-center gap-4 border-b border-ivory-border pb-6 text-center">
                  <div className="flex size-16 items-center justify-center rounded-full border border-gold/45 bg-[var(--svc-teal-soft)] text-teal shadow-xs">
                    <CheckCircle2 className="size-8" aria-hidden="true" />
                  </div>
                  <div className="space-y-1.5">
                    <Badge variant="teal" size="sm">
                      {isLiveOrder
                        ? `Order ID: ${latestDemoOrder.orderId}`
                        : `Placeholder Order ID: ${latestDemoOrder.orderId}`}
                    </Badge>
                    <h2 className="font-display text-3xl font-semibold text-navy sm:text-4xl">
                      Thank You, {latestDemoOrder.customer.fullName}
                    </h2>
                    <p className="text-sm text-charcoal-muted">
                      {isLiveOrder
                        ? 'Your order has been persisted to Sakharkar Vision Care with inventory reserved.'
                        : 'Your demo order summary has been prepared for Sakharkar Vision Care preview.'}
                    </p>
                  </div>
                </div>

                {/* Customer & Delivery Details */}
                <div className="grid grid-cols-1 gap-6 border-b border-ivory-border pb-6 md:grid-cols-2">
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2 font-semibold text-navy">
                      <User className="size-4 text-teal" aria-hidden="true" />
                      <span>Customer Details</span>
                    </div>
                    <p className="text-navy">{latestDemoOrder.customer.fullName}</p>
                    <p className="text-charcoal-muted">{latestDemoOrder.customer.email}</p>
                    <p className="text-charcoal-muted">{latestDemoOrder.customer.phone}</p>
                    <p className="pt-1 text-xs font-medium text-teal">
                      Payment: {PAYMENT_LABELS[latestDemoOrder.paymentMethod]}
                      {latestDemoOrder.upiHandle ? ` (${latestDemoOrder.upiHandle})` : ''}
                    </p>
                  </div>

                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2 font-semibold text-navy">
                      <MapPin className="size-4 text-teal" aria-hidden="true" />
                      <span>Delivery Address</span>
                    </div>
                    <p className="text-navy">{latestDemoOrder.shippingAddress.houseFlat}</p>
                    <p className="text-charcoal-muted">
                      {latestDemoOrder.shippingAddress.streetArea}
                    </p>
                    <p className="text-charcoal-muted">
                      {latestDemoOrder.shippingAddress.city},{' '}
                      {latestDemoOrder.shippingAddress.state} —{' '}
                      {latestDemoOrder.shippingAddress.pincode}
                    </p>
                    {latestDemoOrder.shippingAddress.landmark && (
                      <p className="text-xs text-charcoal-muted">
                        Landmark: {latestDemoOrder.shippingAddress.landmark}
                      </p>
                    )}
                  </div>
                </div>

                {/* Purchased Items */}
                <div className="space-y-3 border-b border-ivory-border pb-6">
                  <h3 className="font-display text-xl font-semibold text-navy">
                    Items in Summary
                  </h3>
                  <ul className="divide-y divide-ivory-border">
                    {latestDemoOrder.items.map((item) => (
                      <li
                        key={`${item.productId}-${item.variantName}`}
                        className="flex items-center gap-4 py-3"
                      >
                        <img
                          src={resolveProductImage(item.image, item.slug)}
                          alt={item.name}
                          onError={(e) => handleProductImageError(e, item.slug)}
                          className="size-16 shrink-0 rounded-[var(--svc-radius-sm)] border border-ivory-border object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-navy">{item.name}</p>
                          <p className="text-xs text-charcoal-muted">
                            Finish: {item.variantName} · Qty: {item.quantity} · Unit:{' '}
                            {formatInr(item.unitPriceInr)}
                          </p>
                        </div>
                        <span className="font-semibold text-navy">
                          {formatInr(item.lineTotalInr)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Pricing Breakdown */}
                <dl className="space-y-2 text-sm">
                  <div className="flex items-center justify-between text-charcoal-muted">
                    <dt>Subtotal</dt>
                    <dd className="font-medium text-navy">
                      {formatInr(latestDemoOrder.pricing.subtotalInr)}
                    </dd>
                  </div>
                  {latestDemoOrder.pricing.discountInr > 0 && (
                    <div className="flex items-center justify-between text-teal">
                      <dt>
                        Discount ({latestDemoOrder.pricing.appliedCouponCode})
                      </dt>
                      <dd className="font-semibold">
                        −{formatInr(latestDemoOrder.pricing.discountInr)}
                      </dd>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-charcoal-muted">
                    <dt>Shipping</dt>
                    <dd className="font-medium text-navy">
                      {latestDemoOrder.pricing.shippingInr === 0
                        ? 'Free'
                        : formatInr(latestDemoOrder.pricing.shippingInr)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between border-t border-ivory-border pt-3 text-base font-semibold text-navy">
                    <dt>Final Amount (Demo)</dt>
                    <dd className="text-xl">
                      {formatInr(latestDemoOrder.pricing.finalTotalInr)}
                    </dd>
                  </div>
                </dl>

                  <div className="flex flex-wrap justify-center gap-3 pt-2">
                  {isLiveOrder && (
                    <Link
                      to={`/account/orders/${encodeURIComponent(latestDemoOrder.orderId)}`}
                      className="inline-flex min-h-11 items-center gap-2 rounded-[var(--svc-radius-md)] bg-navy px-6 text-sm font-semibold text-ivory transition-colors hover:bg-teal"
                    >
                      <span>View Order Details</span>
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </Link>
                  )}
                  <Link
                    to="/eyeglasses"
                    className="inline-flex min-h-11 items-center gap-2 rounded-[var(--svc-radius-md)] bg-teal px-6 text-sm font-semibold text-ivory transition-colors hover:bg-teal-hover"
                  >
                    <span>Continue Shopping</span>
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/"
                    className="inline-flex min-h-11 items-center rounded-[var(--svc-radius-md)] border border-navy/25 px-5 text-sm font-semibold text-navy transition-colors hover:bg-navy/5"
                  >
                    Return Home
                  </Link>
                </div>
              </Card>
            </div>
          )}
        </Container>
      </Section>
    </AppShell>
  )
}

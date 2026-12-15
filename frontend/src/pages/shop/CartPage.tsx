import { useEffect, useMemo } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { Badge, Button, Card } from '../../components/common'
import { AppShell, Container, Footer, Navbar, Section } from '../../components/layout'
import { OrderSummaryCard } from '../../components/shop'
import { useAccount, useCart } from '../../context'
import { FRAME_TYPE_LABELS } from '../../data/productsData'
import { useCatalogProducts } from '../../hooks/useCatalog'
import {
  calculateCartTotals,
  resolveDetailedCartItems,
} from '../../utils/cartPricing'
import {
  getProductCategoryLabel,
  handleProductImageError,
  resolveProductImage,
} from '../../utils/productAssets'
import { formatInr } from '../../utils/productPricing'

/**
 * Dedicated Shopping Cart page with persistent quantities, live subtotal/shipping/coupon totals,
 * empty-cart view, and checkout navigation.
 */
export function CartPage() {
  const navigate = useNavigate()
  const { isBackendAuthenticated } = useAccount()
  const { products: catalogProducts } = useCatalogProducts()
  const {
    items,
    totalCount,
    appliedCouponCode,
    cartSyncError,
    updateQuantity,
    removeFromCart,
    clearCart,
    applyCoupon,
    removeCoupon,
  } = useCart()

  useEffect(() => {
    document.title = 'Shopping Cart | Sakharkar Vision Care'
  }, [])

  const detailedLines = useMemo(
    () => resolveDetailedCartItems(items, catalogProducts),
    [items, catalogProducts],
  )

  const totals = useMemo(
    () =>
      calculateCartTotals(
        detailedLines.map((line) => ({
          product: line.product,
          quantity: line.quantity,
        })),
        appliedCouponCode,
      ),
    [detailedLines, appliedCouponCode],
  )

  return (
    <AppShell header={<Navbar />} footer={<Footer />}>
      {/* Breadcrumb Bar */}
      <Section surface="subtle" spacing="none" className="border-b border-ivory-border py-3.5">
        <Container>
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-xs text-charcoal-muted sm:text-sm"
          >
            <Link to="/" className="hover:text-navy">
              Home
            </Link>
            <ChevronRight className="size-3.5" aria-hidden="true" />
            <span className="font-medium text-navy">Shopping Cart</span>
          </nav>
        </Container>
      </Section>

      {/* Header Banner */}
      <Section surface="navy" spacing="sm" className="border-b border-gold/25">
        <Container>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="space-y-2">
              <Badge variant="gold" dot>
                Sakharkar Vision Care · Cart Preview
              </Badge>
              <h1 className="font-display text-3xl font-semibold text-ivory sm:text-4xl">
                Your Shopping Cart
              </h1>
            </div>
            <p className="text-sm text-ivory/80">
              {totalCount} {totalCount === 1 ? 'item' : 'items'} selected
              {isBackendAuthenticated ? ' (synced with account)' : ' (local cart)'}
            </p>
          </div>
          {cartSyncError && (
            <p className="mt-2 text-xs font-medium text-[#F3B6B6]">{cartSyncError}</p>
          )}
        </Container>
      </Section>

      <Section surface="ivory" spacing="md">
        <Container>
          {detailedLines.length === 0 ? (
            /* Empty Cart State */
            <Card
              variant="elevated"
              padding="lg"
              className="mx-auto max-w-xl space-y-6 py-14 text-center"
            >
              <div className="mx-auto flex size-16 items-center justify-center rounded-full border border-gold/40 bg-ivory text-teal">
                <ShoppingBag className="size-7" aria-hidden="true" />
              </div>
              <div className="space-y-2">
                <h2 className="font-display text-3xl font-semibold text-navy">
                  Your Cart is Empty
                </h2>
                <p className="mx-auto max-w-md text-sm leading-relaxed text-charcoal-muted">
                  Explore our curated Eyeglasses and Sunglasses collections to add frames to
                  your cart.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <Link
                  to="/eyeglasses"
                  className="inline-flex min-h-11 items-center gap-2 rounded-[var(--svc-radius-md)] bg-teal px-6 text-sm font-semibold text-ivory transition-colors hover:bg-teal-hover"
                >
                  <span>Explore Eyeglasses</span>
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/sunglasses"
                  className="inline-flex min-h-11 items-center rounded-[var(--svc-radius-md)] border border-navy/25 px-5 text-sm font-semibold text-navy transition-colors hover:bg-navy/5"
                >
                  Explore Sunglasses
                </Link>
              </div>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
              {/* Line Items List */}
              <div className="space-y-4 lg:col-span-7 xl:col-span-8">
                <div className="flex items-center justify-between border-b border-ivory-border pb-3">
                  <Link
                    to="/products"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal hover:underline sm:text-sm"
                  >
                    <ArrowLeft className="size-3.5" aria-hidden="true" />
                    <span>Continue Shopping</span>
                  </Link>
                  <button
                    type="button"
                    onClick={clearCart}
                    className="cursor-pointer text-xs font-medium text-charcoal-muted transition-colors hover:text-danger"
                  >
                    Clear Cart
                  </button>
                </div>

                {detailedLines.map((line) => {
                  const { product, variant, quantity, unitPriceInr, lineSubtotalInr } = line
                  const maxQty = Math.max(1, product.stockCount || 10)

                  return (
                    <Card
                      key={`${product.id}-${variant.name}`}
                      variant="elevated"
                      padding="md"
                      className="flex flex-col gap-5 sm:flex-row sm:items-center"
                    >
                      {/* Thumbnail */}
                      <Link
                        to={`/products/${product.slug}`}
                        className="aspect-[4/3] w-full shrink-0 overflow-hidden rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory sm:w-40"
                      >
                        <img
                          src={resolveProductImage(product.images[0], product.slug)}
                          alt={product.alt}
                          onError={(e) => handleProductImageError(e, product.slug)}
                          className="size-full object-cover transition-transform duration-300 hover:scale-105"
                        />
                      </Link>

                      {/* Info & Quantity */}
                      <div className="min-w-0 flex-1 space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge variant="outline" size="sm">
                                {getProductCategoryLabel(product.category)}
                              </Badge>
                              <Badge variant="ivory" size="sm">
                                {FRAME_TYPE_LABELS[product.frameType]}
                              </Badge>
                            </div>
                            <Link
                              to={`/products/${product.slug}`}
                              className="block font-display text-2xl font-semibold text-navy transition-colors hover:text-teal"
                            >
                              {product.name}
                            </Link>
                          </div>

                          <button
                            type="button"
                            onClick={() => removeFromCart(product.id, variant.name)}
                            aria-label={`Remove ${product.name} (${variant.name})`}
                            title="Remove item"
                            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-charcoal-muted transition-colors hover:bg-[var(--svc-danger-soft)] hover:text-danger"
                          >
                            <Trash2 className="size-4" aria-hidden="true" />
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-4 text-xs text-charcoal-muted sm:text-sm">
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              style={{ backgroundColor: variant.hex }}
                              className="size-3.5 rounded-full ring-1 ring-navy/25"
                              aria-hidden="true"
                            />
                            <span>
                              Finish: <strong className="font-medium text-navy">{variant.name}</strong>
                            </span>
                          </span>

                          <span>
                            Unit:{' '}
                            <strong className="font-semibold text-navy">
                              {formatInr(unitPriceInr)}
                            </strong>
                            {product.discountPriceInr && (
                              <span className="ml-1.5 text-xs line-through">
                                {formatInr(product.priceInr)}
                              </span>
                            )}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ivory-border pt-3">
                          {/* Quantity Selector */}
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-navy">Qty</span>
                            <div className="inline-flex items-center rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory">
                              <button
                                type="button"
                                disabled={quantity <= 1}
                                onClick={() =>
                                  updateQuantity(
                                    product.id,
                                    variant.name,
                                    quantity - 1,
                                    maxQty,
                                  )
                                }
                                aria-label={`Decrease quantity for ${product.name}`}
                                className="inline-flex size-9 cursor-pointer items-center justify-center text-navy transition-colors hover:bg-ivory-muted disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                <Minus className="size-3.5" />
                              </button>
                              <span
                                aria-live="polite"
                                className="min-w-9 text-center text-sm font-semibold text-navy tabular-nums"
                              >
                                {quantity}
                              </span>
                              <button
                                type="button"
                                disabled={quantity >= maxQty}
                                onClick={() =>
                                  updateQuantity(
                                    product.id,
                                    variant.name,
                                    quantity + 1,
                                    maxQty,
                                  )
                                }
                                aria-label={`Increase quantity for ${product.name}`}
                                className="inline-flex size-9 cursor-pointer items-center justify-center text-navy transition-colors hover:bg-ivory-muted disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                <Plus className="size-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Item Subtotal */}
                          <div className="text-right">
                            <p className="text-[11px] text-charcoal-muted uppercase">
                              Item Subtotal
                            </p>
                            <p className="text-lg font-semibold text-navy">
                              {formatInr(lineSubtotalInr)}
                            </p>
                          </div>
                        </div>
                      </div>
                    </Card>
                  )
                })}
              </div>

              {/* Order Summary Sidebar */}
              <div className="lg:sticky lg:top-24 lg:col-span-5 xl:col-span-4">
                <OrderSummaryCard
                  lines={detailedLines}
                  totals={totals}
                  appliedCouponCode={appliedCouponCode}
                  onApplyCoupon={applyCoupon}
                  onRemoveCoupon={removeCoupon}
                  actions={
                    <>
                      <Button
                        variant="primary"
                        size="lg"
                        fullWidth
                        rightIcon={<ArrowRight className="size-4" />}
                        onClick={() => navigate('/checkout')}
                      >
                        Proceed to Checkout
                      </Button>
                      <Button
                        variant="outline"
                        size="md"
                        fullWidth
                        onClick={() => navigate('/eyeglasses')}
                      >
                        Continue Shopping
                      </Button>
                    </>
                  }
                />
              </div>
            </div>
          )}
        </Container>
      </Section>
    </AppShell>
  )
}

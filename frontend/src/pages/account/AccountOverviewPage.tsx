import { useEffect } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import {
  ArrowRight,
  Heart,
  Info,
  MapPin,
  Package,
  ShoppingBag,
  User,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { OrderStatusBadge } from '../../components/account'
import { Badge, Card } from '../../components/common'
import { useAccount, useCart, useWishlist } from '../../context'
import { useCatalogProducts } from '../../hooks/useCatalog'
import { svcEase } from '../../styles/motion'
import { formatInr, getEffectivePrice } from '../../utils/productPricing'

function formatOrderDate(iso: string): string {
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return iso
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

/**
 * Customer Account Dashboard displaying welcome banner, KPI summaries,
 * profile overview, recent demo/sample orders, wishlist preview, and quick links.
 */
export function AccountOverviewPage() {
  const prefersReducedMotion = Boolean(useReducedMotion())
  const { profile, orders, addresses, isBackendAuthenticated } = useAccount()
  const { wishlistIds, wishlistProducts, wishlistCount } = useWishlist()
  const { products: catalogProducts } = useCatalogProducts()
  const { totalCount: cartCount } = useCart()

  useEffect(() => {
    document.title = 'Customer Account | Sakharkar Vision Care'
  }, [])

  const defaultAddress = addresses.find((addr) => addr.isDefault) ?? addresses[0]
  const recentOrders = orders.slice(0, 3)

  const wishlistPreviewProducts = (
    wishlistProducts ??
    wishlistIds
      .map((id) => catalogProducts.find((product) => product.id === id))
      .filter((product): product is NonNullable<typeof product> => Boolean(product))
  ).slice(0, 3)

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
            <div className="space-y-1 text-xs leading-relaxed text-charcoal sm:text-sm">
              <p className="font-semibold text-navy">Demo Account Overview</p>
              <p className="text-charcoal-muted">
                You are viewing a local browser preview of the Sakharkar Vision Care customer
                portal. Sample orders and demo profile details are clearly labeled and kept
                separate from authenticated backend accounts.
              </p>
            </div>
          </div>
        </Card>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card variant="elevated" padding="md" className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-charcoal-muted uppercase">
              Total Orders
            </span>
            <span className="flex size-9 items-center justify-center rounded-full bg-navy/8 text-navy">
              <Package className="size-4" aria-hidden="true" />
            </span>
          </div>
          <div>
            <p className="font-display text-3xl font-semibold text-navy tabular-nums">
              {orders.length}
            </p>
            <p className="mt-0.5 text-xs text-charcoal-muted">
              {isBackendAuthenticated
                ? 'Persisted customer order history'
                : 'Includes sample demo history'}
            </p>
          </div>
          <Link
            to="/account/orders"
            className="inline-flex items-center gap-1 text-xs font-semibold text-teal hover:underline"
          >
            <span>View All Orders</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </Card>

        <Card variant="elevated" padding="md" className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-charcoal-muted uppercase">
              Wishlist Items
            </span>
            <span className="flex size-9 items-center justify-center rounded-full bg-teal/10 text-teal">
              <Heart className="size-4" aria-hidden="true" />
            </span>
          </div>
          <div>
            <p className="font-display text-3xl font-semibold text-navy tabular-nums">
              {wishlistCount}
            </p>
            <p className="mt-0.5 text-xs text-charcoal-muted">Saved frames across store</p>
          </div>
          <Link
            to="/account/wishlist"
            className="inline-flex items-center gap-1 text-xs font-semibold text-teal hover:underline"
          >
            <span>Open Wishlist</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </Card>

        <Card variant="elevated" padding="md" className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-charcoal-muted uppercase">
              Saved Addresses
            </span>
            <span className="flex size-9 items-center justify-center rounded-full bg-gold/15 text-navy">
              <MapPin className="size-4" aria-hidden="true" />
            </span>
          </div>
          <div>
            <p className="font-display text-3xl font-semibold text-navy tabular-nums">
              {addresses.length}
            </p>
            <p className="mt-0.5 truncate text-xs text-charcoal-muted">
              {defaultAddress
                ? `Default: ${defaultAddress.city}, ${defaultAddress.pincode}`
                : 'No saved addresses yet'}
            </p>
          </div>
          <Link
            to="/account/addresses"
            className="inline-flex items-center gap-1 text-xs font-semibold text-teal hover:underline"
          >
            <span>Manage Addresses</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </Card>
      </div>

      {/* Profile Overview & Wishlist Summary */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Profile Overview */}
        <Card variant="elevated" padding="md" className="flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-ivory-border pb-3">
              <div className="flex items-center gap-2">
                <User className="size-4 text-teal" aria-hidden="true" />
                <h2 className="font-display text-xl font-semibold text-navy">Profile Overview</h2>
              </div>
              <Badge variant={isBackendAuthenticated ? 'teal' : 'gold'}>
                {isBackendAuthenticated ? 'Account Active' : 'Demo Profile'}
              </Badge>
            </div>

            <dl className="space-y-2.5 text-sm">
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-charcoal-muted">Full Name</dt>
                <dd className="font-medium text-navy">{profile.fullName}</dd>
              </div>
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-charcoal-muted">Email</dt>
                <dd className="font-medium text-navy">{profile.email}</dd>
              </div>
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-charcoal-muted">Phone</dt>
                <dd className="font-medium text-navy">{profile.phone}</dd>
              </div>
            </dl>
          </div>

          <div className="flex items-center justify-between border-t border-ivory-border pt-3">
            <span className="text-xs text-charcoal-muted">
              Shopping cart: {cartCount} {cartCount === 1 ? 'item' : 'items'}
            </span>
            <Link
              to="/account/profile"
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal hover:underline sm:text-sm"
            >
              <span>Edit Profile</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </Card>

        {/* Wishlist Summary */}
        <Card variant="elevated" padding="md" className="flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-ivory-border pb-3">
              <div className="flex items-center gap-2">
                <Heart className="size-4 text-teal" aria-hidden="true" />
                <h2 className="font-display text-xl font-semibold text-navy">Saved Wishlist</h2>
              </div>
              <Badge variant="teal">{wishlistCount} saved</Badge>
            </div>

            {wishlistPreviewProducts.length === 0 ? (
              <p className="py-4 text-sm text-charcoal-muted">
                No eyewear saved in your wishlist yet. Browse our Eyeglasses or Sunglasses catalog to
                save favourites.
              </p>
            ) : (
              <ul className="space-y-3">
                {wishlistPreviewProducts.map((product) => (
                  <li key={product.id} className="flex items-center justify-between gap-3">
                    <Link
                      to={`/products/${product.slug}`}
                      className="flex min-w-0 items-center gap-3 group"
                    >
                      <img
                        src={product.images[0]}
                        alt={product.alt}
                        className="size-11 shrink-0 rounded-[var(--svc-radius-sm)] border border-ivory-border object-cover"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-navy group-hover:text-teal">
                          {product.name}
                        </p>
                        <p className="text-xs text-charcoal-muted">
                          {formatInr(getEffectivePrice(product))}
                        </p>
                      </div>
                    </Link>
                    <Link
                      to={`/products/${product.slug}`}
                      className="shrink-0 text-xs font-semibold text-teal hover:underline"
                    >
                      View
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-ivory-border pt-3">
            <Link
              to="/products"
              className="inline-flex items-center gap-1 text-xs font-semibold text-navy hover:text-teal"
            >
              <ShoppingBag className="size-3.5" aria-hidden="true" />
              <span>Browse Collection</span>
            </Link>
            <Link
              to="/account/wishlist"
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal hover:underline sm:text-sm"
            >
              <span>Manage Wishlist</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </Card>
      </div>

      {/* Recent Orders */}
      <Card variant="elevated" padding="md" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ivory-border pb-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-navy">Recent Orders</h2>
            <p className="text-xs text-charcoal-muted">
              {isBackendAuthenticated
                ? 'Orders linked to your authenticated customer account.'
                : 'Clearly labelled demo preview and sample orders — not verified live purchases.'}
            </p>
          </div>
          <Link
            to="/account/orders"
            className="inline-flex items-center gap-1 text-xs font-semibold text-teal hover:underline sm:text-sm"
          >
            <span>See All Orders</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="divide-y divide-ivory-border">
          {recentOrders.length === 0 ? (
            <p className="py-4 text-sm text-charcoal-muted">
              No orders recorded yet on your account.
            </p>
          ) : recentOrders.map((order) => {
            const totalUnits = order.items.reduce((sum, item) => sum + item.quantity, 0)
            return (
              <div
                key={order.orderId}
                className="flex flex-col justify-between gap-3 py-3.5 first:pt-1 last:pb-1 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-navy">{order.orderId}</span>
                    <OrderStatusBadge status={order.status} />
                    {order.isDemoOrder && (
                      <Badge variant="outline">
                        {order.isSampleData ? 'Sample Data' : 'Demo Checkout'}
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-charcoal-muted">
                    Placed {formatOrderDate(order.createdAt)} · {totalUnits}{' '}
                    {totalUnits === 1 ? 'frame' : 'frames'} ·{' '}
                    {order.items.map((item) => item.name).join(', ')}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <span className="font-semibold text-navy tabular-nums">
                    {formatInr(order.pricing.finalTotalInr)}
                  </span>
                  <Link
                    to={`/account/orders/${encodeURIComponent(order.orderId)}`}
                    className="inline-flex items-center gap-1 rounded-[var(--svc-radius-sm)] border border-ivory-border px-3 py-1.5 text-xs font-semibold text-navy transition-colors hover:border-teal hover:text-teal"
                  >
                    <span>Order Details</span>
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            )
          })}
        </div>
      </Card>
    </motion.div>
  )
}

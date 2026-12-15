import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, CheckCircle2, Heart, ShoppingBag, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useCart, useWishlist } from '../../context'
import { FRAME_TYPE_LABELS, formatInr, getEffectivePrice } from '../../data/productsData'
import {
  getProductCategoryLabel,
  handleProductImageError,
  resolveProductImage,
} from '../../utils/productAssets'
import { useCatalogProducts } from '../../hooks/useCatalog'
import type { Product } from '../../types/product'
import { cn } from '../../utils/cn'
import { Badge, Button, Card } from '../common'

export interface WishlistGridSectionProps {
  compactHeader?: boolean
}

/**
 * Reusable Wishlist showcase integrated with Stage 5 WishlistContext and CartContext.
 * Used both inside Customer Account (/account/wishlist) and standalone (/wishlist).
 */
export function WishlistGridSection({ compactHeader = false }: WishlistGridSectionProps) {
  const {
    wishlistIds,
    wishlistProducts: serverProducts,
    removeFromWishlist,
    clearWishlist,
  } = useWishlist()
  const { products: catalogProducts } = useCatalogProducts()
  const { addToCart } = useCart()

  const [movedMessage, setMovedMessage] = useState<string | null>(null)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
      }
    }
  }, [])

  const wishlistProducts = useMemo(() => {
    if (serverProducts) return serverProducts
    const productMap = new Map(catalogProducts.map((product) => [product.id, product]))
    return wishlistIds
      .map((id) => productMap.get(id))
      .filter((product): product is Product => Boolean(product))
  }, [serverProducts, catalogProducts, wishlistIds])

  const handleMoveToCart = (product: Product) => {
    if (!product.inStock) return
    const defaultVariant = product.variants[0] ?? { name: 'Standard', hex: '#101B2D' }
    addToCart(product.id, defaultVariant, 1, Math.max(1, product.stockCount || 1))
    removeFromWishlist(product.id)

    setMovedMessage(`Moved "${product.name}" (${defaultVariant.name}) to your shopping cart.`)
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
    }
    timerRef.current = window.setTimeout(() => setMovedMessage(null), 4000)
  }

  return (
    <div className="space-y-6">
      {/* Section Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ivory-border pb-4">
        <div>
          <h2
            className={cn(
              'font-display font-semibold text-navy',
              compactHeader ? 'text-2xl' : 'text-2xl sm:text-3xl',
            )}
          >
            Saved Eyewear ({wishlistProducts.length})
          </h2>
          <p className="mt-1 text-sm text-charcoal-muted">
            Frames saved locally across your browser session. Ready for MongoDB sync in Stage 8.
          </p>
        </div>

        {wishlistProducts.length > 0 && (
          <button
            type="button"
            onClick={clearWishlist}
            className="cursor-pointer text-xs font-semibold text-charcoal-muted underline-offset-4 transition-colors hover:text-danger hover:underline sm:text-sm"
          >
            Clear Wishlist
          </button>
        )}
      </div>

      {/* Feedback Banner when moved to cart */}
      {movedMessage && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--svc-radius-md)] border border-teal/35 bg-teal/10 px-4 py-3 text-sm text-navy"
        >
          <span className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="size-4 shrink-0 text-teal" aria-hidden="true" />
            <span>{movedMessage}</span>
          </span>
          <Link to="/cart" className="text-xs font-semibold text-teal hover:underline sm:text-sm">
            Go to Cart →
          </Link>
        </div>
      )}

      {wishlistProducts.length === 0 ? (
        <Card
          variant="elevated"
          padding="lg"
          className="mx-auto max-w-xl space-y-5 py-12 text-center"
        >
          <div className="mx-auto flex size-14 items-center justify-center rounded-full border border-gold/40 bg-ivory text-teal">
            <Heart className="size-6" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h3 className="font-display text-2xl font-semibold text-navy">
              Your Wishlist is Empty
            </h3>
            <p className="mx-auto max-w-md text-sm leading-relaxed text-charcoal-muted">
              Tap the heart icon on any Eyeglasses or Sunglasses frame to save favourites here for
              later comparison.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              to="/eyeglasses"
              className="inline-flex min-h-11 items-center gap-2 rounded-[var(--svc-radius-md)] bg-teal px-5 text-sm font-semibold text-ivory transition-colors hover:bg-teal-hover"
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
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {wishlistProducts.map((product) => {
            const effectivePrice = getEffectivePrice(product)
            return (
              <Card
                key={product.id}
                variant="elevated"
                padding="none"
                className="flex h-full flex-col overflow-hidden"
              >
                {/* Product Thumbnail */}
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-ivory">
                  <Link
                    to={`/products/${product.slug}`}
                    className="block size-full focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-teal"
                    aria-label={`View ${product.name}`}
                  >
                    <img
                      src={resolveProductImage(product.images[0], product.slug)}
                      alt={product.alt}
                      loading="lazy"
                      onError={(e) => handleProductImageError(e, product.slug)}
                      className="size-full object-cover transition-transform duration-500 hover:scale-105"
                    />
                  </Link>
                  <button
                    type="button"
                    onClick={() => removeFromWishlist(product.id)}
                    aria-label={`Remove ${product.name} from wishlist`}
                    className="absolute top-3 right-3 flex size-9 cursor-pointer items-center justify-center rounded-full border border-ivory-border bg-ivory-pure/95 text-charcoal transition-colors hover:border-danger/40 hover:text-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                  <div className="absolute top-3 left-3">
                    <Badge variant={product.inStock ? 'teal' : 'danger'}>
                      {product.inStock ? 'In Stock' : 'Out of Stock'}
                    </Badge>
                  </div>
                </div>

                {/* Product Summary */}
                <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold tracking-wider text-charcoal-muted uppercase">
                      {getProductCategoryLabel(product.category)} ·{' '}
                      {FRAME_TYPE_LABELS[product.frameType]}
                    </p>
                    <Link
                      to={`/products/${product.slug}`}
                      className="block font-display text-lg font-semibold text-navy transition-colors hover:text-teal"
                    >
                      {product.name}
                    </Link>
                    <div className="flex items-baseline gap-2 pt-0.5">
                      <span className="text-base font-bold text-navy">
                        {formatInr(effectivePrice)}
                      </span>
                      {product.discountPriceInr && (
                        <span className="text-xs text-charcoal-muted line-through">
                          {formatInr(product.priceInr)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-ivory-border pt-3">
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={!product.inStock}
                      onClick={() => handleMoveToCart(product)}
                      leftIcon={<ShoppingBag className="size-3.5" aria-hidden="true" />}
                      className="flex-1"
                    >
                      {product.inStock ? 'Move to Cart' : 'Unavailable'}
                    </Button>
                    <Link
                      to={`/products/${product.slug}`}
                      className="inline-flex min-h-9 items-center justify-center rounded-[var(--svc-radius-md)] border border-ivory-border px-3 text-xs font-semibold text-navy transition-colors hover:border-navy"
                    >
                      Details
                    </Link>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}

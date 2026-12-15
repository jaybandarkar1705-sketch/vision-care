import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Check, Eye, Heart, ShoppingBag } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useCart, useWishlist } from '../../context'
import { FRAME_TYPE_LABELS, formatInr, getEffectivePrice } from '../../data/productsData'
import { useResilientImage } from '../../hooks/useResilientImage'
import { svcEase } from '../../styles/motion'
import type { Product } from '../../types/product'
import { cn } from '../../utils/cn'
import {
  getFallbackProductImage,
  getProductCategoryLabel,
  resolveProductImage,
} from '../../utils/productAssets'
import { Badge, Button, Card } from '../common'

export interface ProductCardProps {
  product: Product
  onQuickView?: (product: Product) => void
}

/**
 * Reusable luxury eyewear card displaying the primary product image,
 * live wishlist state, Quick View trigger, and shared Cart context connection.
 */
export function ProductCard({ product, onQuickView }: ProductCardProps) {
  const prefersReducedMotion = Boolean(useReducedMotion())
  const { isWishlisted, toggleWishlist } = useWishlist()
  const { addToCart } = useCart()

  const [justAdded, setJustAdded] = useState(false)
  const addedTimerRef = useRef<number | null>(null)

  const wishlisted = isWishlisted(product.id)
  const primaryImage = resolveProductImage(product.images[0], product.slug)
  const fallbackImage = getFallbackProductImage(product.slug, 0)
  const {
    imgRef,
    currentSrc,
    isLoaded: primaryLoaded,
    isFailed: imageFailed,
    handleLoad,
    handleError,
  } = useResilientImage({
    src: primaryImage,
    fallbackSrc: fallbackImage,
  })
  const effectivePrice = getEffectivePrice(product)
  const defaultVariant = product.variants[0] ?? { name: 'Standard', hex: '#101B2D' }

  useEffect(() => {
    return () => {
      if (addedTimerRef.current !== null) {
        window.clearTimeout(addedTimerRef.current)
      }
    }
  }, [])

  const handleAddToCart = () => {
    if (!product.inStock) return
    addToCart(product.id, defaultVariant, 1, Math.max(1, product.stockCount || 1))
    setJustAdded(true)
    if (addedTimerRef.current !== null) {
      window.clearTimeout(addedTimerRef.current)
    }
    addedTimerRef.current = window.setTimeout(() => setJustAdded(false), 1400)
  }

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.36, ease: svcEase }}
      className="h-full"
    >
      <Card
        variant="elevated"
        interactive
        padding="none"
        className="group flex h-full flex-col overflow-hidden"
      >
        {/* Image Frame (Consistent 4:3 Ratio) */}
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-ivory">
          <Link
            to={`/products/${product.slug}`}
            className="block size-full focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-teal"
            aria-label={`View ${product.name}`}
          >
            {!imageFailed && currentSrc ? (
              <img
                ref={imgRef}
                src={currentSrc}
                alt={product.alt || product.name}
                loading="lazy"
                onLoad={handleLoad}
                onError={handleError}
                className={cn(
                  'size-full object-cover transition-[transform,opacity] duration-500 ease-[var(--svc-ease-out)]',
                  primaryLoaded ? 'opacity-100' : 'opacity-0',
                  !prefersReducedMotion && 'group-hover:scale-105',
                )}
              />
            ) : (
              <div className="flex size-full flex-col items-center justify-center gap-2 text-xs text-charcoal-muted">
                <Eye className="size-6 text-teal" aria-hidden="true" />
                <span>{product.name}</span>
              </div>
            )}

            {!primaryLoaded && !imageFailed && (
              <div className="absolute inset-0 animate-pulse bg-ivory-muted" aria-hidden="true" />
            )}
          </Link>

          {/* Top Left Status Badges */}
          <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap gap-1.5">
            <Badge variant="ivory" size="sm">
              {getProductCategoryLabel(product.category)}
            </Badge>
            {!product.inStock ? (
              <Badge variant="danger" size="sm">
                Out of Stock
              </Badge>
            ) : (
              product.discountPriceInr && (
                <Badge variant="gold" size="sm">
                  Offer
                </Badge>
              )
            )}
          </div>

          {/* Top Right Wishlist & Quick View Controls */}
          <div className="absolute top-3 right-3 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => toggleWishlist(product.id)}
              aria-label={
                wishlisted
                  ? `Remove ${product.name} from wishlist`
                  : `Add ${product.name} to wishlist`
              }
              aria-pressed={wishlisted}
              title={wishlisted ? 'Saved to Wishlist' : 'Save to Wishlist'}
              className={cn(
                'inline-flex size-9 cursor-pointer items-center justify-center rounded-full border backdrop-blur-sm transition-[background-color,border-color,color,transform] duration-200 active:scale-95',
                wishlisted
                  ? 'border-teal bg-teal text-ivory shadow-xs'
                  : 'border-ivory-border bg-ivory-pure/92 text-navy hover:border-teal hover:text-teal',
              )}
            >
              <Heart
                className={cn('size-4', wishlisted && 'fill-current')}
                aria-hidden="true"
              />
            </button>

            {onQuickView && (
              <button
                type="button"
                onClick={() => onQuickView(product)}
                aria-label={`Quick view ${product.name}`}
                title="Quick View"
                className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-ivory-border bg-ivory-pure/92 text-navy backdrop-blur-sm transition-[background-color,border-color,color,transform,opacity] duration-200 hover:border-gold hover:bg-navy hover:text-ivory active:scale-95 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
              >
                <Eye className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Product Details & Actions */}
        <div className="flex flex-1 flex-col justify-between gap-4 p-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs text-charcoal-muted">
              <span className="font-medium tracking-[0.06em] uppercase">
                {FRAME_TYPE_LABELS[product.frameType]}
                {product.isDemo === true ? ' · Demo' : ''}
              </span>
              <div className="flex items-center gap-1.5" aria-label="Available colour variants">
                {product.variants.map((variant) => (
                  <span
                    key={variant.name}
                    title={variant.name}
                    style={{ backgroundColor: variant.hex }}
                    className="size-3 rounded-full ring-1 ring-navy/25"
                  />
                ))}
              </div>
            </div>

            <Link
              to={`/products/${product.slug}`}
              className="block rounded focus-visible:outline-2 focus-visible:outline-teal"
            >
              <h3 className="font-display text-xl font-semibold text-navy transition-colors group-hover:text-teal">
                {product.name}
              </h3>
            </Link>

            <p className="line-clamp-2 text-xs leading-relaxed text-charcoal-muted">
              {product.shortDescription}
            </p>
          </div>

          <div className="space-y-3 border-t border-ivory-border pt-3.5">
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-2">
                <span className="text-base font-semibold text-navy">
                  {formatInr(effectivePrice)}
                </span>
                {product.discountPriceInr && (
                  <span className="text-xs text-charcoal-muted line-through">
                    {formatInr(product.priceInr)}
                  </span>
                )}
              </div>

              <Link
                to={`/products/${product.slug}`}
                className="text-xs font-semibold text-teal hover:underline"
              >
                Details
              </Link>
            </div>

            <Button
              variant={justAdded ? 'secondary' : 'primary'}
              size="sm"
              fullWidth
              disabled={!product.inStock}
              leftIcon={
                justAdded ? (
                  <Check className="size-4" />
                ) : (
                  <ShoppingBag className="size-4" />
                )
              }
              onClick={handleAddToCart}
            >
              {!product.inStock
                ? 'Out of Stock'
                : justAdded
                  ? 'Added to Cart'
                  : 'Add to Cart'}
            </Button>
          </div>
        </div>
      </Card>
    </motion.div>
  )
}

import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Check, Heart, ShoppingBag, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useCart, useWishlist } from '../../context'
import { FRAME_TYPE_LABELS, formatInr, getEffectivePrice } from '../../data/productsData'
import { svcTransitionFast } from '../../styles/motion'
import type { Product } from '../../types/product'
import { cn } from '../../utils/cn'
import {
  getProductCategoryLabel,
  handleProductImageError,
  resolveProductImage,
} from '../../utils/productAssets'
import { Badge, Button } from '../common'

export interface QuickViewModalProps {
  product: Product | null
  onClose: () => void
}

function QuickViewContent({
  product,
  onClose,
}: {
  product: Product
  onClose: () => void
}) {
  const prefersReducedMotion = Boolean(useReducedMotion())
  const { isWishlisted, toggleWishlist } = useWishlist()
  const { addToCart } = useCart()

  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0)
  const [addedFeedback, setAddedFeedback] = useState(false)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const wishlisted = isWishlisted(product.id)
  const primaryImage = resolveProductImage(product.images[0], product.slug)
  const activeVariant =
    product.variants[selectedVariantIdx] ??
    product.variants[0] ?? { name: 'Standard', hex: '#101B2D' }

  const handleAdd = () => {
    if (!product.inStock) return
    addToCart(product.id, activeVariant, 1, Math.max(1, product.stockCount || 1))
    setAddedFeedback(true)
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={svcTransitionFast}
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-view-title"
      onClick={onClose}
      className="fixed inset-0 z-[var(--svc-z-modal)] flex items-center justify-center bg-navy/75 p-4 backdrop-blur-xs"
    >
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
        transition={svcTransitionFast}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-2xl overflow-hidden rounded-[var(--svc-radius-xl)] border border-gold/35 bg-ivory-pure shadow-[var(--svc-shadow-lg)]"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close quick view"
          className="absolute top-3.5 right-3.5 z-10 inline-flex size-9 cursor-pointer items-center justify-center rounded-full bg-navy/85 text-ivory transition-colors hover:bg-teal"
        >
          <X className="size-4" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2">
          <div className="bg-ivory-muted">
            <img
              src={primaryImage}
              alt={product.alt}
              onError={(e) => handleProductImageError(e, product.slug)}
              className="aspect-[4/3] size-full object-cover md:aspect-auto md:h-full"
            />
          </div>

          <div className="flex flex-col justify-between gap-5 p-6 sm:p-7">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="gold" size="sm">
                  {getProductCategoryLabel(product.category)}
                </Badge>
                <Badge variant="outline" size="sm">
                  {FRAME_TYPE_LABELS[product.frameType]}
                </Badge>
                <Badge variant={product.inStock ? 'teal' : 'danger'} size="sm" dot>
                  {product.inStock
                    ? product.isDemo === true
                      ? 'In Stock (Demo)'
                      : 'In Stock'
                    : 'Out of Stock'}
                </Badge>
              </div>

              <h3
                id="quick-view-title"
                className="font-display text-2xl font-semibold text-navy sm:text-3xl"
              >
                {product.name}
              </h3>

              <div className="flex items-baseline gap-2.5">
                <span className="text-xl font-semibold text-navy">
                  {formatInr(getEffectivePrice(product))}
                </span>
                {product.discountPriceInr && (
                  <span className="text-sm text-charcoal-muted line-through">
                    {formatInr(product.priceInr)}
                  </span>
                )}
              </div>

              <p className="text-sm leading-relaxed text-charcoal-muted">
                {product.shortDescription}
              </p>

              {/* Variant Colour Selector */}
              <div className="space-y-2 pt-1">
                <p className="text-xs font-semibold text-navy">
                  Finish:{' '}
                  <span className="font-normal text-charcoal-muted">
                    {activeVariant.name}
                  </span>
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {product.variants.map((variant, idx) => (
                    <button
                      key={variant.name}
                      type="button"
                      onClick={() => {
                        setSelectedVariantIdx(idx)
                        setAddedFeedback(false)
                      }}
                      aria-label={`Select ${variant.name} finish`}
                      aria-pressed={idx === selectedVariantIdx}
                      style={{ backgroundColor: variant.hex }}
                      className={cn(
                        'size-7 cursor-pointer rounded-full border transition-transform hover:scale-105',
                        idx === selectedVariantIdx
                          ? 'border-ivory ring-2 ring-teal'
                          : 'border-navy/25',
                      )}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-2.5 border-t border-ivory-border pt-4">
              <div className="flex items-center gap-2.5">
                <Button
                  variant={addedFeedback ? 'secondary' : 'primary'}
                  size="md"
                  fullWidth
                  disabled={!product.inStock}
                  leftIcon={
                    addedFeedback ? (
                      <Check className="size-4" />
                    ) : (
                      <ShoppingBag className="size-4" />
                    )
                  }
                  onClick={handleAdd}
                >
                  {!product.inStock
                    ? 'Out of Stock'
                    : addedFeedback
                      ? 'Added to Cart'
                      : 'Add to Cart'}
                </Button>

                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id)}
                  aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                  aria-pressed={wishlisted}
                  title={wishlisted ? 'Saved to Wishlist' : 'Add to Wishlist'}
                  className={cn(
                    'inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-[var(--svc-radius-md)] border transition-colors',
                    wishlisted
                      ? 'border-teal bg-teal text-ivory'
                      : 'border-ivory-border bg-ivory text-navy hover:border-teal hover:text-teal',
                  )}
                >
                  <Heart className={cn('size-4', wishlisted && 'fill-current')} />
                </button>
              </div>

              <Link
                to={`/products/${product.slug}`}
                onClick={onClose}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-[var(--svc-radius-md)] border border-navy/20 py-2.5 text-xs font-semibold text-navy transition-colors hover:border-navy hover:bg-navy/5"
              >
                <span>View Full Product Details</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}

/**
 * Interactive Quick View modal accessible from any ProductCard without leaving the grid.
 */
export function QuickViewModal({ product, onClose }: QuickViewModalProps) {
  return (
    <AnimatePresence>
      {product && (
        <QuickViewContent key={product.id} product={product} onClose={onClose} />
      )}
    </AnimatePresence>
  )
}

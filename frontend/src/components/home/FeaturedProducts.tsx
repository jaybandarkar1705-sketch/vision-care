import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Check, Eye, Heart, ShoppingBag, Star } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useCart, useWishlist } from '../../context'
import { useCatalogProducts } from '../../hooks/useCatalog'
import { useResilientImage } from '../../hooks/useResilientImage'
import { fadeUpVariants, staggerContainerVariants } from '../../styles/motion'
import type { Product } from '../../types/product'
import { cn } from '../../utils/cn'
import {
  FEATURED_RATING_BY_SLUG,
  selectFeaturedShowcaseProducts,
} from '../../utils/featuredShowcase'
import {
  getFallbackProductImage,
  getProductCategoryLabel,
  resolveProductImage,
} from '../../utils/productAssets'
import { formatInr, getEffectivePrice } from '../../utils/productPricing'
import { Badge, Button, Card } from '../common'
import { Container, Section } from '../layout'

interface ProductCardProps {
  product: Product
  onActionNotice: (message: string) => void
}

function ProductShowcaseCard({ product, onActionNotice }: ProductCardProps) {
  const { addToCart } = useCart()
  const { isWishlisted, toggleWishlist } = useWishlist()

  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0)
  const [justAdded, setJustAdded] = useState(false)
  const addedTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (addedTimerRef.current !== null) {
        window.clearTimeout(addedTimerRef.current)
      }
    }
  }, [])

  const wishlisted = isWishlisted(product.id)
  const primaryImage = resolveProductImage(product.images[0], product.slug)
  const fallbackImage = getFallbackProductImage(product.slug, 0)
  const {
    imgRef,
    currentSrc,
    isLoaded: loaded,
    isFailed: failed,
    handleLoad,
    handleError,
  } = useResilientImage({
    src: primaryImage,
    fallbackSrc: fallbackImage,
  })
  const effectivePrice = getEffectivePrice(product)
  const activeVariant =
    product.variants[selectedVariantIdx] ??
    product.variants[0] ?? { name: 'Standard', hex: '#101B2D' }
  const maxAvailable = Math.max(1, product.stockCount || 1)
  const categoryBadgeLabel =
    product.category === 'eyeglasses' && product.collectionTag === 'premium-frames'
      ? 'Premium Frames'
      : getProductCategoryLabel(product.category)
  const baseRating = FEATURED_RATING_BY_SLUG[product.slug] ?? '4.8'
  const ratingLabel = product.isDemo ? `Demo ${baseRating}` : baseRating
  const hasDiscount = Boolean(product.discountPriceInr && product.discountPriceInr < product.priceInr)

  const handleAddToCart = () => {
    if (!product.inStock || product.stockCount <= 0) return

    addToCart(product.id, activeVariant, 1, maxAvailable, {
      unitPriceInr: effectivePrice,
      name: product.name,
      slug: product.slug,
      image: primaryImage,
      stockCount: maxAvailable,
      category: product.category,
    })

    setJustAdded(true)
    if (addedTimerRef.current !== null) {
      window.clearTimeout(addedTimerRef.current)
    }
    addedTimerRef.current = window.setTimeout(() => setJustAdded(false), 1400)

    onActionNotice(
      `Added "${product.name}" (${activeVariant.name}) — ${formatInr(effectivePrice)} to your cart.`,
    )
  }

  const handleToggleWishlist = () => {
    toggleWishlist(product.id)
    onActionNotice(
      wishlisted
        ? `Removed "${product.name}" from your wishlist.`
        : `Saved "${product.name}" to your wishlist.`,
    )
  }

  return (
    <Card
      variant="elevated"
      interactive
      padding="none"
      className="group flex h-full flex-col overflow-hidden"
    >
      {/* Product Image Area */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-ivory">
        <Link
          to={`/products/${product.slug}`}
          className="block size-full focus-visible:outline-2 focus-visible:outline-teal"
        >
          {!failed && currentSrc ? (
            <img
              ref={imgRef}
              src={currentSrc}
              alt={product.alt || product.name}
              loading="lazy"
              onLoad={handleLoad}
              onError={handleError}
              className={cn(
                'size-full object-cover transition-[transform,opacity] duration-500 ease-[var(--svc-ease-out)] group-hover:scale-105',
                loaded ? 'opacity-100' : 'opacity-0',
              )}
            />
          ) : (
            <div className="flex size-full flex-col items-center justify-center gap-2 text-xs text-charcoal-muted">
              <Eye className="size-6 text-teal" aria-hidden="true" />
              <span>{product.name}</span>
            </div>
          )}
        </Link>
        {!loaded && !failed && (
          <div
            className="pointer-events-none absolute inset-0 animate-pulse bg-ivory-muted"
            aria-hidden="true"
          />
        )}

        {/* Top Badges & Wishlist Toggle */}
        <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="ivory" size="sm">
              {categoryBadgeLabel}
            </Badge>
            {hasDiscount && (
              <Badge variant="gold" size="sm">
                Offer
              </Badge>
            )}
          </div>

          <button
            type="button"
            onClick={handleToggleWishlist}
            aria-label={
              wishlisted
                ? `Remove ${product.name} from wishlist`
                : `Add ${product.name} to wishlist`
            }
            aria-pressed={wishlisted}
            title={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
            className={cn(
              'pointer-events-auto inline-flex size-9 cursor-pointer items-center justify-center rounded-full border bg-ivory-pure/90 backdrop-blur-xs transition-colors',
              wishlisted
                ? 'border-teal/50 text-teal'
                : 'border-ivory-border text-charcoal-muted hover:border-teal hover:text-teal',
            )}
          >
            <Heart className={cn('size-4', wishlisted && 'fill-teal text-teal')} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Product Details */}
      <div className="flex flex-1 flex-col justify-between gap-4 p-5">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs text-charcoal-muted">
            <span className="inline-flex items-center gap-1 font-medium text-navy">
              <Star className="size-3.5 fill-gold text-gold" aria-hidden="true" />
              {ratingLabel}
            </span>
            <div className="flex items-center gap-1.5" role="group" aria-label="Colour finishes">
              {product.variants.map((variant, idx) => {
                const isSelected = idx === selectedVariantIdx
                return (
                  <button
                    key={variant.name}
                    type="button"
                    onClick={() => setSelectedVariantIdx(idx)}
                    title={variant.name}
                    aria-label={`Select ${variant.name} finish`}
                    aria-pressed={isSelected}
                    style={{ backgroundColor: variant.hex }}
                    className={cn(
                      'size-3.5 cursor-pointer rounded-full transition-shadow focus-visible:outline-2 focus-visible:outline-teal',
                      isSelected
                        ? 'ring-2 ring-teal ring-offset-1 ring-offset-ivory-pure'
                        : 'ring-1 ring-navy/25 hover:ring-navy/50',
                    )}
                  />
                )
              })}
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

          <div className="flex items-baseline gap-2.5">
            <span className="text-base font-semibold text-navy">
              {formatInr(effectivePrice)}
            </span>
            {hasDiscount && (
              <span className="text-xs text-charcoal-muted line-through">
                {formatInr(product.priceInr)}
              </span>
            )}
          </div>
        </div>

        <div className="space-y-2 border-t border-ivory-border pt-3.5">
          <Button
            variant={justAdded ? 'secondary' : 'primary'}
            size="sm"
            fullWidth
            disabled={!product.inStock || product.stockCount <= 0}
            leftIcon={
              justAdded ? (
                <Check className="size-4" />
              ) : (
                <ShoppingBag className="size-4" />
              )
            }
            onClick={handleAddToCart}
          >
            {!product.inStock || product.stockCount <= 0
              ? 'Out of Stock'
              : justAdded
                ? 'Added to Cart'
                : 'Add to Cart'}
          </Button>
        </div>
      </div>
    </Card>
  )
}

/**
 * Featured Products homepage showcase connected directly to live catalog data,
 * shared CartContext, and WishlistContext.
 */
export function FeaturedProducts() {
  const { products: catalogProducts, isLoading, error, isDemoCatalog, reload } = useCatalogProducts()
  const { cartSyncError } = useCart()
  const [notice, setNotice] = useState<string | null>(null)

  const featuredProducts = useMemo(
    () =>
      selectFeaturedShowcaseProducts(catalogProducts, undefined, 4, {
        allowDemoFallback: isDemoCatalog,
      }),
    [catalogProducts, isDemoCatalog],
  )
  const showingDemo = isDemoCatalog && featuredProducts.every((product) => product.isDemo)
  const activeNotice = cartSyncError ?? notice

  return (
    <Section id="featured-products" surface="ivory" spacing="lg">
      <Container>
        <div className="flex flex-col items-start justify-between gap-4 border-b border-ivory-border pb-6 md:flex-row md:items-end">
          <div className="space-y-2.5">
            <Badge variant="gold" dot>
              {showingDemo ? 'Demo Showcase Inventory' : 'Signature Eyewear Showcase'}
            </Badge>
            <h2 className="font-display text-3xl font-semibold text-navy md:text-4xl">
              Featured Products
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-charcoal-muted">
            Signature optical and sunwear silhouettes crafted for balanced comfort and visual
            clarity. Select a finish to add directly to your cart or wishlist.
          </p>
        </div>

        {activeNotice && (
          <div
            role="status"
            aria-live="polite"
            className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-[var(--svc-radius-md)] border border-teal/35 bg-[var(--svc-teal-soft)] px-4 py-3 text-xs font-medium text-navy sm:text-sm"
          >
            <span>{activeNotice}</span>
            <div className="flex shrink-0 items-center gap-4">
              <Link to="/cart" className="text-xs font-semibold text-navy underline hover:text-teal">
                View Cart
              </Link>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="cursor-pointer text-xs font-semibold text-teal hover:underline"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {error ? (
          <Card
            variant="outlined"
            padding="lg"
            className="mt-10 space-y-4 border-danger/35 bg-ivory-pure text-center"
          >
            <h3 className="font-display text-2xl font-semibold text-navy">
              Unable to Load Featured Eyewear
            </h3>
            <p className="mx-auto max-w-md text-sm text-charcoal-muted">{error}</p>
            <div>
              <Button variant="primary" size="sm" onClick={reload}>
                Retry Request
              </Button>
            </div>
          </Card>
        ) : isLoading ? (
          <div
            aria-busy="true"
            aria-label="Loading featured products"
            className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4"
          >
            {[1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                aria-hidden="true"
                className="h-96 animate-pulse rounded-[var(--svc-radius-lg)] border border-ivory-border bg-ivory-pure"
              />
            ))}
          </div>
        ) : featuredProducts.length === 0 ? (
          <Card variant="outlined" padding="lg" className="mt-10 space-y-4 py-12 text-center">
            <h3 className="font-display text-2xl font-semibold text-navy">
              No featured eyewear published yet
            </h3>
            <p className="mx-auto max-w-md text-sm text-charcoal-muted">
              No frames are currently listed in the live catalog.
            </p>
            <div className="flex justify-center gap-3">
              <Button variant="outline" size="sm" onClick={reload}>
                Refresh Catalog
              </Button>
              <Link
                to="/products"
                className="inline-flex min-h-9 items-center rounded-[var(--svc-radius-md)] bg-teal px-4 text-xs font-semibold text-ivory hover:bg-teal-hover"
              >
                Browse Catalog
              </Link>
            </div>
          </Card>
        ) : (
          <motion.div
            variants={staggerContainerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.12 }}
            className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4"
          >
            {featuredProducts.map((product) => (
              <motion.div key={product.id} variants={fadeUpVariants}>
                <ProductShowcaseCard product={product} onActionNotice={setNotice} />
              </motion.div>
            ))}
          </motion.div>
        )}
      </Container>
    </Section>
  )
}

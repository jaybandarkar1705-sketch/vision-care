import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Heart,
  Info,
  Minus,
  Plus,
  ShoppingBag,
  Zap,
} from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Badge, Button, Card } from '../../components/common'
import { AppShell, Container, Footer, Navbar, Section } from '../../components/layout'
import {
  ProductCard,
  ProductGallery,
  QuickViewModal,
} from '../../components/product'
import { useCart, useWishlist } from '../../context'
import { useProductDetail } from '../../hooks/useCatalog'
import {
  COLLECTION_TAG_LABELS,
  FRAME_TYPE_LABELS,
  formatInr,
  getEffectivePrice,
} from '../../data/productsData'
import type { Product } from '../../types/product'
import { cn } from '../../utils/cn'
import {
  getProductCategoryLabel,
  normalizeProductCategory,
  PRODUCT_CATEGORY_PATHS,
} from '../../utils/productAssets'

function ProductDetailsView({
  product,
  relatedProducts,
}: {
  product: Product
  relatedProducts: Product[]
}) {
  const navigate = useNavigate()
  const { addToCart } = useCart()
  const { isWishlisted, toggleWishlist } = useWishlist()

  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0)
  const [quantity, setQuantity] = useState(1)
  const [actionNotice, setActionNotice] = useState<string | null>(null)
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null)

  useEffect(() => {
    document.title = `${product.name} | Sakharkar Vision Care`
  }, [product.name])

  const wishlisted = isWishlisted(product.id)
  const activeVariant =
    product.variants[selectedVariantIdx] ??
    product.variants[0] ?? { name: 'Standard', hex: '#101B2D' }
  const effectivePrice = getEffectivePrice(product)
  const maxQuantity = Math.max(1, product.stockCount || 1)
  const normalizedCategory = normalizeProductCategory(product.category)
  const categoryPath = PRODUCT_CATEGORY_PATHS[normalizedCategory]
  const categoryLabel = getProductCategoryLabel(normalizedCategory)

  const savingsPercent = product.discountPriceInr
    ? Math.round(((product.priceInr - product.discountPriceInr) / product.priceInr) * 100)
    : 0

  const handleAddToCart = () => {
    if (!product.inStock) return
    addToCart(product.id, activeVariant, quantity, maxQuantity)
    setActionNotice(
      `Added ${quantity} × "${product.name}" (${activeVariant.name}) to your shopping cart.`,
    )
  }

  const handleBuyNow = () => {
    if (!product.inStock) return
    addToCart(product.id, activeVariant, quantity, maxQuantity)
    navigate('/checkout')
  }

  return (
    <AppShell header={<Navbar />} footer={<Footer />}>
      {/* Breadcrumb Bar */}
      <Section surface="subtle" spacing="none" className="border-b border-ivory-border py-3.5">
        <Container>
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-1.5 text-xs text-charcoal-muted sm:text-sm"
          >
            <Link to="/" className="hover:text-navy">
              Home
            </Link>
            <ChevronRight className="size-3.5" aria-hidden="true" />
            <Link to={categoryPath} className="hover:text-navy">
              {categoryLabel}
            </Link>
            <ChevronRight className="size-3.5" aria-hidden="true" />
            <span className="font-medium text-navy">{product.name}</span>
          </nav>
        </Container>
      </Section>

      {/* Main Product Details Section */}
      <Section surface="ivory" spacing="md">
        <Container className="space-y-10">
          <div>
            <Link
              to={categoryPath}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal hover:underline sm:text-sm"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              <span>Back to {categoryLabel}</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Image Stage */}
            <div className="lg:col-span-7">
              <ProductGallery
                images={product.images}
                productName={product.name}
                alt={product.alt}
                slug={product.slug}
              />
            </div>

            {/* Product Configuration & Specs */}
            <div className="space-y-6 lg:col-span-5">
              <div className="space-y-3 border-b border-ivory-border pb-5">
                <div className="flex flex-wrap items-center gap-2">
                  {product.isDemo !== false ? (
                    <Badge variant="gold" size="sm">
                      Demo Product
                    </Badge>
                  ) : (
                    <Badge variant="teal" size="sm">
                      Storefront Catalog
                    </Badge>
                  )}
                  <Badge variant="outline" size="sm">
                    {COLLECTION_TAG_LABELS[product.collectionTag]}
                  </Badge>
                  <Badge variant="outline" size="sm">
                    {FRAME_TYPE_LABELS[product.frameType]}
                  </Badge>
                </div>

                <h1 className="font-display text-3xl font-semibold tracking-tight text-navy sm:text-4xl">
                  {product.name}
                </h1>

                <div className="flex flex-wrap items-baseline gap-3 pt-1">
                  <span className="text-2xl font-semibold text-navy">
                    {formatInr(effectivePrice)}
                  </span>
                  {product.discountPriceInr && (
                    <>
                      <span className="text-base text-charcoal-muted line-through">
                        {formatInr(product.priceInr)}
                      </span>
                      <Badge variant="teal" size="sm">
                        Save {savingsPercent}%
                      </Badge>
                    </>
                  )}
                </div>

                <div>
                  <Badge variant={product.inStock ? 'teal' : 'danger'} size="sm" dot>
                    {product.inStock
                      ? `In Stock · ${product.stockCount} available${product.isDemo !== false ? ' (demo)' : ''}`
                      : `Currently Out of Stock${product.isDemo !== false ? ' (demo)' : ''}`}
                  </Badge>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-charcoal-muted sm:text-base">
                {product.description}
              </p>

              {/* Available Colours / Variants */}
              <div className="space-y-2.5">
                <p className="text-sm font-semibold text-navy">
                  Available Finishes:{' '}
                  <span className="font-normal text-charcoal-muted">
                    {activeVariant.name}
                  </span>
                </p>
                <div className="flex flex-wrap gap-2.5">
                  {product.variants.map((variant, idx) => {
                    const selected = idx === selectedVariantIdx
                    return (
                      <button
                        key={variant.name}
                        type="button"
                        onClick={() => {
                          setSelectedVariantIdx(idx)
                          setActionNotice(null)
                        }}
                        aria-pressed={selected}
                        className={cn(
                          'inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors',
                          selected
                            ? 'border-teal bg-[var(--svc-teal-soft)] text-navy'
                            : 'border-ivory-border bg-ivory-pure text-charcoal hover:border-gold',
                        )}
                      >
                        <span
                          style={{ backgroundColor: variant.hex }}
                          className="size-3.5 rounded-full ring-1 ring-navy/25"
                          aria-hidden="true"
                        />
                        <span>{variant.name}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Quantity & Purchase Actions */}
              <div className="space-y-4 border-t border-ivory-border pt-5">
                <div className="flex items-center gap-4">
                  <span className="text-sm font-semibold text-navy">Quantity</span>
                  <div className="inline-flex items-center rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory-pure">
                    <button
                      type="button"
                      disabled={!product.inStock || quantity <= 1}
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="inline-flex size-10 cursor-pointer items-center justify-center text-navy transition-colors hover:bg-ivory-muted disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Minus className="size-3.5" />
                    </button>
                    <span
                      aria-live="polite"
                      className="min-w-10 text-center text-sm font-semibold text-navy tabular-nums"
                    >
                      {product.inStock ? quantity : 0}
                    </span>
                    <button
                      type="button"
                      disabled={!product.inStock || quantity >= maxQuantity}
                      onClick={() => setQuantity((q) => Math.min(maxQuantity, q + 1))}
                      aria-label="Increase quantity"
                      className="inline-flex size-10 cursor-pointer items-center justify-center text-navy transition-colors hover:bg-ivory-muted disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Plus className="size-3.5" />
                    </button>
                  </div>
                </div>

                {actionNotice && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="flex flex-wrap items-center justify-between gap-2.5 rounded-[var(--svc-radius-md)] border border-teal/35 bg-[var(--svc-teal-soft)] p-3.5 text-xs leading-relaxed font-medium text-navy sm:text-sm"
                  >
                    <div className="flex items-start gap-2.5">
                      <Check className="mt-0.5 size-4 shrink-0 text-teal" aria-hidden="true" />
                      <span>{actionNotice}</span>
                    </div>
                    <Link
                      to="/cart"
                      className="shrink-0 font-semibold text-teal hover:underline"
                    >
                      View Cart
                    </Link>
                  </div>
                )}

                <div className="flex flex-col gap-3 sm:flex-row">
                  <Button
                    variant="primary"
                    size="lg"
                    disabled={!product.inStock}
                    leftIcon={<ShoppingBag className="size-4" />}
                    onClick={handleAddToCart}
                    className="flex-1"
                  >
                    {product.inStock ? 'Add to Cart' : 'Out of Stock'}
                  </Button>

                  <Button
                    variant="secondary"
                    size="lg"
                    disabled={!product.inStock}
                    leftIcon={<Zap className="size-4" />}
                    onClick={handleBuyNow}
                    className="flex-1"
                  >
                    Buy Now
                  </Button>

                  <button
                    type="button"
                    onClick={() => toggleWishlist(product.id)}
                    aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                    aria-pressed={wishlisted}
                    title={wishlisted ? 'Saved to Wishlist' : 'Add to Wishlist'}
                    className={cn(
                      'inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-[var(--svc-radius-md)] border px-4 text-sm font-semibold transition-colors sm:w-12 sm:px-0',
                      wishlisted
                        ? 'border-teal bg-teal text-ivory'
                        : 'border-ivory-border bg-ivory-pure text-navy hover:border-teal hover:text-teal',
                    )}
                  >
                    <Heart className={cn('size-4', wishlisted && 'fill-current')} />
                    <span className="sm:hidden">
                      {wishlisted ? 'Wishlisted' : 'Save to Wishlist'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Specifications & Materials (Only confirmed data; zero invented optical specs) */}
              <Card variant="outlined" padding="md" className="space-y-3 bg-ivory-pure">
                <h2 className="font-display text-xl font-semibold text-navy">
                  Frame Specifications
                </h2>
                {(product.frameMaterial ||
                  (product.specifications && product.specifications.length > 0)) ? (
                  <dl className="divide-y divide-ivory-border text-sm">
                    {product.frameMaterial && (
                      <div className="flex items-center justify-between gap-4 py-2">
                        <dt className="text-charcoal-muted">Frame Material</dt>
                        <dd className="font-medium text-navy">{product.frameMaterial}</dd>
                      </div>
                    )}
                    {product.specifications?.map((spec) => (
                      <div
                        key={spec.label}
                        className="flex items-center justify-between gap-4 py-2"
                      >
                        <dt className="text-charcoal-muted">{spec.label}</dt>
                        <dd className="font-medium text-navy">{spec.value}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <div className="flex items-start gap-2.5 text-xs leading-relaxed text-charcoal-muted sm:text-sm">
                    <Info className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden="true" />
                    <span>
                      Detailed frame material, bridge/temple measurements, and optical
                      specifications will be published once confirmed by Sakharkar Vision
                      Care.
                    </span>
                  </div>
                )}
              </Card>
            </div>
          </div>
        </Container>
      </Section>

      {/* Related Eyewear Section */}
      {relatedProducts.length > 0 && (
        <Section surface="subtle" spacing="lg" className="border-t border-ivory-border">
          <Container className="space-y-8">
            <div className="flex flex-col items-start justify-between gap-3 border-b border-ivory-border pb-4 sm:flex-row sm:items-end">
              <div className="space-y-1.5">
                <Badge variant="gold" size="sm">
                  Curated Pairings
                </Badge>
                <h2 className="font-display text-3xl font-semibold text-navy">
                  Related {categoryLabel}
                </h2>
              </div>
              <Link
                to={categoryPath}
                className="text-sm font-semibold text-teal hover:underline"
              >
                View All {categoryLabel}
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {relatedProducts.map((item) => (
                <ProductCard
                  key={item.id}
                  product={item}
                  onQuickView={setQuickViewProduct}
                />
              ))}
            </div>
          </Container>
        </Section>
      )}

      <QuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
      />
    </AppShell>
  )
}

/**
 * Dynamic Product Details page wrapper handling loading, API errors, and unknown slugs cleanly.
 */
export function ProductDetailsPage() {
  const { slug } = useParams<{ slug: string }>()
  const { product, relatedProducts, isLoading, error, reload } = useProductDetail(slug)

  useEffect(() => {
    if (!product && !isLoading) {
      document.title = 'Product Not Found | Sakharkar Vision Care'
    }
  }, [product, isLoading])

  if (isLoading) {
    return (
      <AppShell header={<Navbar />} footer={<Footer />}>
        <Section surface="ivory" spacing="lg">
          <Container>
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
              <div className="h-96 animate-pulse rounded-[var(--svc-radius-lg)] bg-ivory-pure lg:col-span-7" />
              <div className="h-96 animate-pulse rounded-[var(--svc-radius-lg)] bg-ivory-pure lg:col-span-5" />
            </div>
          </Container>
        </Section>
      </AppShell>
    )
  }

  if (error) {
    return (
      <AppShell header={<Navbar />} footer={<Footer />}>
        <Section surface="ivory" spacing="lg">
          <Container size="narrow">
            <Card variant="elevated" padding="lg" className="space-y-4 py-14 text-center">
              <h1 className="font-display text-3xl font-semibold text-navy">
                Unable to Load Product
              </h1>
              <p className="text-sm text-charcoal-muted">{error}</p>
              <div className="pt-2">
                <Button variant="primary" size="md" onClick={reload}>
                  Retry Request
                </Button>
              </div>
            </Card>
          </Container>
        </Section>
      </AppShell>
    )
  }

  if (!product) {
    return (
      <AppShell header={<Navbar />} footer={<Footer />}>
        <Section surface="ivory" spacing="lg">
          <Container size="narrow">
            <Card variant="elevated" padding="lg" className="space-y-5 py-14 text-center">
              <Badge variant="gold" className="mx-auto w-fit">
                Product Not Found
              </Badge>
              <h1 className="font-display text-3xl font-semibold text-navy sm:text-4xl">
                Eyewear Frame Not Found
              </h1>
              <p className="mx-auto max-w-md text-sm leading-relaxed text-charcoal-muted">
                The requested eyewear item could not be located in the current catalog.
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <Link
                  to="/eyeglasses"
                  className="inline-flex min-h-11 items-center rounded-[var(--svc-radius-md)] bg-teal px-5 text-sm font-semibold text-ivory transition-colors hover:bg-teal-hover"
                >
                  Browse Eyeglasses
                </Link>
                <Link
                  to="/sunglasses"
                  className="inline-flex min-h-11 items-center rounded-[var(--svc-radius-md)] border border-navy/25 px-5 text-sm font-semibold text-navy transition-colors hover:bg-navy/5"
                >
                  Browse Sunglasses
                </Link>
                <Link
                  to="/premium-glasses"
                  className="inline-flex min-h-11 items-center rounded-[var(--svc-radius-md)] border border-navy/25 px-5 text-sm font-semibold text-navy transition-colors hover:bg-navy/5"
                >
                  Browse Premium Glasses
                </Link>
              </div>
            </Card>
          </Container>
        </Section>
      </AppShell>
    )
  }

  return (
    <ProductDetailsView
      key={product.id}
      product={product}
      relatedProducts={relatedProducts}
    />
  )
}

import { useEffect, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { AlertCircle, Plus, Star, Trash2, Upload, X } from 'lucide-react'
import { ApiClientError } from '../../services'
import { svcEase } from '../../styles/motion'
import type { ProductUpsertPayload } from '../../types/admin'
import type {
  FrameType,
  Product,
  ProductCategory,
  ProductCollectionTag,
  ProductSpecification,
  ProductVariant,
} from '../../types/product'
import {
  type ProductFormErrors,
  hasProductFormErrors,
  validateProductForm,
} from '../../utils/adminAnalytics'
import { handleProductImageError, resolveProductImages } from '../../utils/productAssets'
import { Badge, Button, Input } from '../common'

export interface ProductFormModalProps {
  open: boolean
  product: Product | null
  onClose: () => void
  onSubmit: (payload: ProductUpsertPayload, existingId?: string) => Promise<void>
}

function readAndCompressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error(`"${file.name}" is not a supported image file.`))
      return
    }
    if (file.size > 6 * 1024 * 1024) {
      reject(new Error(`"${file.name}" exceeds the 6 MB upload limit.`))
      return
    }

    const reader = new FileReader()
    reader.onerror = () => reject(new Error(`Could not read "${file.name}".`))
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : ''
      if (!dataUrl) {
        reject(new Error(`Failed to decode "${file.name}".`))
        return
      }
      const img = new Image()
      img.onerror = () => resolve(dataUrl)
      img.onload = () => {
        const maxDim = 900
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1))
        const targetW = Math.max(1, Math.round(img.width * scale))
        const targetH = Math.max(1, Math.round(img.height * scale))
        const canvas = document.createElement('canvas')
        canvas.width = targetW
        canvas.height = targetH
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(dataUrl)
          return
        }
        ctx.drawImage(img, 0, 0, targetW, targetH)
        resolve(canvas.toDataURL('image/jpeg', 0.82))
      }
      img.src = dataUrl
    }
    reader.readAsDataURL(file)
  })
}

function ProductFormInner({
  product,
  onClose,
  onSubmit,
}: {
  product: Product | null
  onClose: () => void
  onSubmit: (payload: ProductUpsertPayload, existingId?: string) => Promise<void>
}) {
  const prefersReducedMotion = Boolean(useReducedMotion())
  const isEditing = Boolean(product)

  const [name, setName] = useState(product?.name ?? '')
  const [slug, setSlug] = useState(product?.slug ?? '')
  const [category, setCategory] = useState<ProductCategory>(product?.category ?? 'eyeglasses')
  const [collectionTag, setCollectionTag] = useState<ProductCollectionTag>(
    product?.collectionTag ?? 'classic',
  )
  const [frameType, setFrameType] = useState<FrameType>(product?.frameType ?? 'full-rim')
  const [priceInr, setPriceInr] = useState(product ? String(product.priceInr) : '')
  const [discountPriceInr, setDiscountPriceInr] = useState(
    product?.discountPriceInr ? String(product.discountPriceInr) : '',
  )
  const [stockCount, setStockCount] = useState(product ? String(product.stockCount) : '10')
  const [inStock, setInStock] = useState(product ? product.inStock : true)
  const [status, setStatus] = useState<'active' | 'archived'>(
    product?.status === 'archived' ? 'archived' : 'active',
  )
  const [featured, setFeatured] = useState(Boolean(product?.featured))
  const [isNewArrival, setIsNewArrival] = useState(product ? product.isNewArrival : true)
  const [frameMaterial, setFrameMaterial] = useState(product?.frameMaterial ?? '')
  const [shortDescription, setShortDescription] = useState(product?.shortDescription ?? '')
  const [description, setDescription] = useState(product?.description ?? '')
  const [images, setImages] = useState<string[]>(() =>
    product
      ? (product.rawImages?.length ? product.rawImages : resolveProductImages(product.images, product.slug))
      : [],
  )
  const [imageUrlInput, setImageUrlInput] = useState('')
  const [variants, setVariants] = useState<ProductVariant[]>(
    product?.variants?.length ? product.variants : [{ name: 'Deep Navy', hex: '#101B2D' }],
  )
  const [specifications, setSpecifications] = useState<ProductSpecification[]>(
    product?.specifications ?? [],
  )

  const [errors, setErrors] = useState<ProductFormErrors>({})
  const [bannerError, setBannerError] = useState<string | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSaving) {
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isSaving, onClose])

  const handleAddImageUrl = () => {
    const trimmed = imageUrlInput.trim()
    if (!trimmed) return
    setImages((prev) => [...prev, trimmed])
    setImageUrlInput('')
    if (errors.images) setErrors((prev) => ({ ...prev, images: undefined }))
  }

  const handleFileUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files
    if (!files || files.length === 0) return

    setIsUploading(true)
    setBannerError(null)
    try {
      const encoded = await Promise.all(Array.from(files).map(readAndCompressImage))
      setImages((prev) => [...prev, ...encoded])
      if (errors.images) setErrors((prev) => ({ ...prev, images: undefined }))
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Failed to process selected image.')
    } finally {
      setIsUploading(false)
      event.target.value = ''
    }
  }

  const promoteImage = (idx: number) => {
    if (idx === 0) return
    setImages((prev) => {
      const copy = [...prev]
      const [picked] = copy.splice(idx, 1)
      return [picked, ...copy]
    })
  }

  const removeImage = (idx: number) => {
    setImages((prev) => prev.filter((_, i) => i !== idx))
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBannerError(null)

    const parsedStock = stockCount.trim() === '' ? -1 : Number(stockCount)
    const parsedPrice = priceInr.trim() === '' ? -1 : Number(priceInr)
    const parsedDiscount =
      discountPriceInr.trim() === '' ? null : Number(discountPriceInr)

    const payload: ProductUpsertPayload = {
      name: name.trim(),
      ...(slug.trim() ? { slug: slug.trim().toLowerCase() } : {}),
      category,
      collectionTag,
      frameType,
      priceInr: parsedPrice,
      discountPriceInr: parsedDiscount,
      stockCount: parsedStock,
      ...(product?.version !== undefined ? { expectedVersion: product.version } : {}),
      inStock: inStock && parsedStock > 0,
      status,
      featured,
      isNewArrival,
      frameMaterial: frameMaterial.trim() || null,
      shortDescription: shortDescription.trim() || description.trim().slice(0, 140),
      description: description.trim(),
      images: images.map((img) => img.trim()).filter(Boolean),
      alt: `${name.trim()} eyewear frame`,
      variants: variants.map((v) => ({ name: v.name.trim(), hex: v.hex.trim() })),
      specifications: specifications
        .filter((s) => s.label.trim() && s.value.trim())
        .map((s) => ({ label: s.label.trim(), value: s.value.trim() })),
    }

    const validationErrors = validateProductForm(payload)
    setErrors(validationErrors)
    if (hasProductFormErrors(validationErrors)) {
      setBannerError('Please correct the highlighted product fields before saving.')
      return
    }

    setIsSaving(true)
    try {
      await onSubmit(payload, product?.id)
      onClose()
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrors((prev) => ({ ...prev, ...(err.fieldErrors as ProductFormErrors) }))
        setBannerError(err.message)
      } else {
        setBannerError('Unable to save product changes right now.')
      }
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-product-modal-title"
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-3 sm:p-6"
    >
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => !isSaving && onClose()}
        className="fixed inset-0 bg-navy/65 backdrop-blur-xs"
        aria-hidden="true"
      />

      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.98 }}
        transition={{ duration: 0.22, ease: svcEase }}
        className="relative z-10 my-4 w-full max-w-3xl rounded-[var(--svc-radius-lg)] border border-ivory-border bg-ivory-pure shadow-[var(--svc-shadow-lg)]"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-ivory-border bg-navy px-6 py-4 text-ivory rounded-t-[var(--svc-radius-lg)]">
          <div>
            <Badge variant="gold" size="sm">
              {isEditing ? 'Edit Catalog Item' : 'New Catalog Item'}
            </Badge>
            <h2 id="admin-product-modal-title" className="mt-1 font-display text-2xl font-semibold">
              {isEditing ? `Edit "${product?.name}"` : 'Add Eyewear Product'}
            </h2>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            aria-label="Close product form"
            className="cursor-pointer rounded-full p-1.5 text-ivory/75 hover:bg-ivory/10 hover:text-ivory"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-6 p-6">
          {bannerError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[var(--svc-radius-md)] border border-danger/35 bg-[var(--svc-danger-soft)] p-3.5 text-sm text-danger"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{bannerError}</span>
            </div>
          )}

          {/* Core Identity */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Product Name"
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }))
              }}
              error={errors.name}
              placeholder="Aurelia Matte Navy Optical"
              required
            />
            <Input
              label="URL Slug (Optional)"
              value={slug}
              onChange={(e) => {
                setSlug(e.target.value)
                if (errors.slug) setErrors((prev) => ({ ...prev, slug: undefined }))
              }}
              error={errors.slug}
              placeholder="auto-generated-from-name"
              hint="Lowercase letters, numbers, and hyphens only"
            />
          </div>

          {/* Classification */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <label className="flex flex-col gap-1.5 text-sm font-medium text-navy">
              <span>Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory)}
                className="min-h-11 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory-pure px-3 text-sm text-charcoal outline-none focus:border-teal"
              >
                <option value="eyeglasses">Eyeglasses</option>
                <option value="sunglasses">Sunglasses</option>
                <option value="premium-glasses">Premium Glasses</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-sm font-medium text-navy">
              <span>Collection</span>
              <select
                value={collectionTag}
                onChange={(e) => setCollectionTag(e.target.value as ProductCollectionTag)}
                className="min-h-11 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory-pure px-3 text-sm text-charcoal outline-none focus:border-teal"
              >
                <option value="classic">Classic</option>
                <option value="minimal">Minimal</option>
                <option value="premium-frames">Premium Frames</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-sm font-medium text-navy">
              <span>Frame Style</span>
              <select
                value={frameType}
                onChange={(e) => setFrameType(e.target.value as FrameType)}
                className="min-h-11 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory-pure px-3 text-sm text-charcoal outline-none focus:border-teal"
              >
                <option value="full-rim">Full-Rim</option>
                <option value="semi-rimless">Semi-Rimless</option>
                <option value="round">Round</option>
                <option value="square">Square</option>
                <option value="aviator">Aviator</option>
              </select>
            </label>
          </div>

          {/* Pricing & Stock */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              label="Price (₹ INR)"
              type="number"
              min={1}
              step={1}
              value={priceInr}
              onChange={(e) => {
                setPriceInr(e.target.value)
                if (errors.priceInr) setErrors((prev) => ({ ...prev, priceInr: undefined }))
              }}
              error={errors.priceInr}
              required
            />
            <Input
              label="Discount Price (Optional)"
              type="number"
              min={1}
              step={1}
              value={discountPriceInr}
              onChange={(e) => {
                setDiscountPriceInr(e.target.value)
                if (errors.discountPriceInr) {
                  setErrors((prev) => ({ ...prev, discountPriceInr: undefined }))
                }
              }}
              error={errors.discountPriceInr}
              placeholder="Leave blank if no offer"
            />
            <Input
              label="Stock Quantity"
              type="number"
              min={0}
              step={1}
              value={stockCount}
              onChange={(e) => {
                const val = e.target.value
                setStockCount(val)
                if (Number(val) === 0) setInStock(false)
                else if (Number(val) > 0) setInStock(true)
                if (errors.stockCount) setErrors((prev) => ({ ...prev, stockCount: undefined }))
              }}
              error={errors.stockCount}
              required
            />
          </div>

          {/* Toggles */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory/60 px-4 py-3 text-sm text-navy">
            <div className="flex flex-wrap gap-6">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={inStock}
                  onChange={(e) => setInStock(e.target.checked)}
                  className="size-4 accent-teal"
                />
                <span>Available (In Stock)</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                  className="size-4 accent-teal"
                />
                <span>Featured Product</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={isNewArrival}
                  onChange={(e) => setIsNewArrival(e.target.checked)}
                  className="size-4 accent-teal"
                />
                <span>New Arrival</span>
              </label>
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-navy">
              <span>Status:</span>
              <select
                aria-label="Product catalog status"
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value === 'archived' ? 'archived' : 'active')
                }
                className="min-h-9 rounded-[var(--svc-radius-sm)] border border-ivory-border bg-ivory-pure px-2.5 text-xs font-medium text-navy outline-none focus:border-teal"
              >
                <option value="active">Active (Visible)</option>
                <option value="archived">Archived (Hidden)</option>
              </select>
            </label>
          </div>

          {/* Material & Copy */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Frame Material (Optional)"
              value={frameMaterial}
              onChange={(e) => setFrameMaterial(e.target.value)}
              placeholder="Acetate & brushed metal"
            />
            <Input
              label="Short Summary (Optional)"
              value={shortDescription}
              onChange={(e) => setShortDescription(e.target.value)}
              placeholder="Concise one-line card summary"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-navy">
              Description <span className="text-gold">*</span>
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value)
                if (errors.description) setErrors((prev) => ({ ...prev, description: undefined }))
              }}
              placeholder="Detailed frame silhouette and styling overview (at least 10 characters)..."
              className={`w-full rounded-[var(--svc-radius-md)] border bg-ivory-pure p-3 text-sm text-charcoal outline-none transition-colors ${
                errors.description
                  ? 'border-danger focus:border-danger'
                  : 'border-ivory-border focus:border-teal'
              }`}
            />
            {errors.description && (
              <p className="text-xs font-medium text-danger">{errors.description}</p>
            )}
          </div>

          {/* Images: Upload & URL */}
          <div className="space-y-3 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-semibold text-navy">Product Images *</h3>
                <p className="text-xs text-charcoal-muted">
                  Paste image URLs or upload local photos (compressed cleanly for MongoDB preview;
                  cloud CDN upload pending later).
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--svc-radius-md)] border border-navy/25 bg-ivory-pure px-3.5 py-2 text-xs font-semibold text-navy transition-colors hover:border-teal hover:text-teal">
                <Upload className="size-3.5" aria-hidden="true" />
                <span>{isUploading ? 'Processing...' : 'Upload Image File'}</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={isUploading}
                  onChange={(e) => void handleFileUpload(e)}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-2">
              <div className="min-w-44 flex-1">
                <Input
                  placeholder="https://example.com/eyewear.jpg"
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                />
              </div>
              <Button type="button" variant="outline" size="md" onClick={handleAddImageUrl}>
                Add URL
              </Button>
            </div>

            {errors.images && (
              <p className="text-xs font-medium text-danger">{errors.images}</p>
            )}

            {images.length > 0 && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {images.map((src, idx) => (
                  <div
                    key={`${idx}-${src.slice(0, 32)}-${src.length}`}
                    className="group relative overflow-hidden rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory-pure"
                  >
                    <img
                      src={resolveProductImages([src], product?.slug ?? (slug || 'eyewear'))[0] ?? src}
                      alt={`Product preview ${idx + 1}`}
                      onError={(e) =>
                        handleProductImageError(e, product?.slug ?? (slug || 'eyewear'))
                      }
                      className="aspect-[4/3] w-full object-cover"
                    />
                    <div className="flex items-center justify-between gap-1 border-t border-ivory-border px-2 py-1.5 text-[11px]">
                      {idx === 0 ? (
                        <span className="font-semibold text-teal">Primary</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => promoteImage(idx)}
                          className="inline-flex cursor-pointer items-center gap-0.5 font-medium text-navy hover:text-teal"
                        >
                          <Star className="size-3" aria-hidden="true" />
                          <span>Set #1</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => removeImage(idx)}
                        aria-label={`Remove image ${idx + 1}`}
                        className="cursor-pointer text-charcoal-muted hover:text-danger"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Frame Colour Variants */}
          <div className="space-y-3 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory/40 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold text-navy">Frame Colour Finishes *</h3>
              <button
                type="button"
                onClick={() =>
                  setVariants((prev) => [...prev, { name: 'Muted Gold', hex: '#C6A46A' }])
                }
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-teal hover:underline"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                <span>Add Finish</span>
              </button>
            </div>

            {errors.variants && (
              <p className="text-xs font-medium text-danger">{errors.variants}</p>
            )}

            <div className="space-y-2">
              {variants.map((variant, idx) => (
                <div key={idx} className="flex flex-wrap items-center gap-2">
                  <input
                    type="color"
                    value={/^#[0-9a-fA-F]{6}$/.test(variant.hex) ? variant.hex : '#101B2D'}
                    onChange={(e) => {
                      const hex = e.target.value.toUpperCase()
                      setVariants((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, hex } : item)),
                      )
                    }}
                    aria-label={`Pick colour for finish ${idx + 1}`}
                    className="h-10 w-12 cursor-pointer rounded border border-ivory-border bg-ivory-pure p-1"
                  />
                  <input
                    type="text"
                    value={variant.name}
                    placeholder="Finish Name (e.g. Deep Navy)"
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item)),
                      )
                    }
                    className="min-h-10 min-w-36 flex-1 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory-pure px-3 text-sm text-charcoal outline-none focus:border-teal"
                  />
                  <input
                    type="text"
                    value={variant.hex}
                    placeholder="#101B2D"
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, hex: e.target.value } : item)),
                      )
                    }
                    className="min-h-10 w-28 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory-pure px-3 text-xs font-mono text-charcoal outline-none focus:border-teal"
                  />
                  {variants.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setVariants((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={`Remove finish ${idx + 1}`}
                      className="cursor-pointer p-2 text-charcoal-muted hover:text-danger"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Optional Specifications */}
          <div className="space-y-3 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory/40 p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-semibold text-navy">Technical Specifications (Optional)</h3>
                <p className="text-xs text-charcoal-muted">
                  Only populate verified optical measurements confirmed by the store.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSpecifications((prev) => [...prev, { label: '', value: '' }])}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-teal hover:underline"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                <span>Add Row</span>
              </button>
            </div>

            {specifications.length > 0 && (
              <div className="space-y-2">
                {specifications.map((spec, idx) => (
                  <div key={idx} className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={spec.label}
                      placeholder="Label (e.g. Bridge Width)"
                      onChange={(e) =>
                        setSpecifications((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, label: e.target.value } : item,
                          ),
                        )
                      }
                      className="min-h-10 min-w-32 flex-1 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory-pure px-3 text-sm text-charcoal outline-none focus:border-teal"
                    />
                    <input
                      type="text"
                      value={spec.value}
                      placeholder="Value (e.g. 20 mm)"
                      onChange={(e) =>
                        setSpecifications((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, value: e.target.value } : item,
                          ),
                        )
                      }
                      className="min-h-10 min-w-32 flex-1 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory-pure px-3 text-sm text-charcoal outline-none focus:border-teal"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setSpecifications((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label={`Remove specification ${idx + 1}`}
                      className="cursor-pointer p-2 text-charcoal-muted hover:text-danger"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Form Footer */}
          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-ivory-border pt-4">
            <Button type="button" variant="outline" size="md" disabled={isSaving} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="md" isLoading={isSaving}>
              {isSaving ? 'Saving...' : isEditing ? 'Save Product Changes' : 'Create Product'}
            </Button>
          </div>
        </form>
      </motion.div>
    </div>
  )
}

/**
 * Add / Edit Product modal managing form validation, image previews, variants, and specs.
 */
export function ProductFormModal({
  open,
  product,
  onClose,
  onSubmit,
}: ProductFormModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <ProductFormInner
          key={product ? product.id : 'new-product'}
          product={product}
          onClose={onClose}
          onSubmit={onSubmit}
        />
      )}
    </AnimatePresence>
  )
}

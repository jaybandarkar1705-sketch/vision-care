import { useState } from 'react'
import { Eye } from 'lucide-react'
import { resolveProductImage } from '../../utils/productAssets'

export interface ProductGalleryProps {
  images: string[]
  productName: string
  alt: string
  slug?: string
}

/**
 * Product detail image viewer displaying the frame's primary photograph consistently
 * with product cards and quick view without secondary image switching.
 */
export function ProductGallery({ images, productName, alt, slug = '' }: ProductGalleryProps) {
  const [imageFailed, setImageFailed] = useState(false)
  const primaryImage = resolveProductImage(images[0], slug)

  return (
    <div className="space-y-4">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[var(--svc-radius-xl)] border border-ivory-border bg-ivory-pure shadow-[var(--svc-shadow-sm)]">
        {!imageFailed && primaryImage ? (
          <img
            src={primaryImage}
            alt={alt || productName}
            onError={() => setImageFailed(true)}
            className="size-full object-cover"
          />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-2 text-sm text-charcoal-muted">
            <Eye className="size-8 text-teal" aria-hidden="true" />
            <span>{productName}</span>
          </div>
        )}
      </div>
    </div>
  )
}

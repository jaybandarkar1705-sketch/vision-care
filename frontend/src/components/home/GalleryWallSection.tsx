import { GALLERY_WALL_ITEMS } from '../../data/homepageData'
import { Badge } from '../common'
import { Container, Section } from '../layout'
import { PictureRailGallery } from './PictureRailGallery'
import type { GalleryFrameItem } from './PictureRailGallery'

/**
 * Dedicated homepage exhibition section showcasing the single-rail horizontal
 * scrolling PictureRailGallery with 14 unique real eyewear frames.
 */
export function GalleryWallSection() {
  const handleExploreClick = (item: GalleryFrameItem) => {
    const target = item.category === 'Sunglasses' ? '#featured-products' : '#categories'
    const el = document.querySelector(target)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  return (
    <Section
      id="gallery-wall"
      surface="ivory"
      spacing="lg"
      className="border-b border-ivory-border/80"
    >
      <Container size="wide" className="mb-10">
        <div className="flex flex-col items-start justify-between gap-4 border-b border-ivory-border pb-6 md:flex-row md:items-end">
          <div className="space-y-2.5">
            <Badge variant="gold" dot>
              Atelier Exhibition · {GALLERY_WALL_ITEMS.length} Curated Works
            </Badge>
            <h2 className="font-display text-3xl font-semibold text-navy md:text-4xl">
              The Sakharkar Gallery Wall
            </h2>
          </div>
          <p className="max-w-lg text-sm leading-relaxed text-charcoal-muted md:text-right">
            A continuous exhibition of optical frames, sunlit sunwear, and studio lifestyle
            studies suspended along a single gallery rail.
          </p>
        </div>
      </Container>

      <PictureRailGallery
        items={GALLERY_WALL_ITEMS}
        onExploreClick={handleExploreClick}
      />
    </Section>
  )
}

import { motion } from 'framer-motion'
import { ArrowRight, Glasses } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { FEATURED_CATEGORIES } from '../../data/homepageData'
import { useResilientImage } from '../../hooks/useResilientImage'
import { fadeUpVariants, staggerContainerVariants } from '../../styles/motion'
import { cn } from '../../utils/cn'
import { Badge, Button, Card } from '../common'
import { Container, Section } from '../layout'

interface CategoryCardImageProps {
  src: string
  alt: string
  label: string
}

function CategoryCardImage({ src, alt, label }: CategoryCardImageProps) {
  const {
    imgRef,
    currentSrc,
    isLoaded: loaded,
    isFailed: failed,
    handleLoad,
    handleError,
  } = useResilientImage({ src })

  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden bg-ivory-muted">
      {!failed && currentSrc ? (
        <img
          ref={imgRef}
          src={currentSrc}
          alt={alt}
          loading="eager"
          onLoad={handleLoad}
          onError={handleError}
          className={cn(
            'size-full object-cover transition-[transform,opacity] duration-500 ease-[var(--svc-ease-out)] group-hover:scale-105',
            loaded ? 'opacity-100' : 'opacity-0',
          )}
        />
      ) : (
        <div className="flex size-full flex-col items-center justify-center gap-2 text-xs text-charcoal-muted">
          <Glasses className="size-6 text-teal" aria-hidden="true" />
          <span>{label}</span>
        </div>
      )}
      {!loaded && !failed && (
        <div className="absolute inset-0 animate-pulse bg-ivory-muted" aria-hidden="true" />
      )}
    </div>
  )
}

/**
 * Three signature category cards: Eyeglasses, Sunglasses, and Premium Glasses.
 */
export function FeaturedCategories() {
  const navigate = useNavigate()

  const navigateToCategory = (href: string) => {
    if (href.startsWith('#')) {
      const target = document.querySelector(href)
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
      return
    }
    navigate(href)
  }

  return (
    <Section id="categories" surface="elevated" spacing="lg">
      <Container>
        <div className="flex flex-col items-start justify-between gap-4 border-b border-ivory-border pb-6 md:flex-row md:items-end">
          <div className="space-y-2.5">
            <Badge variant="teal" dot>
              Signature Collections
            </Badge>
            <h2 className="font-display text-3xl font-semibold text-navy md:text-4xl">
              Featured Categories
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-charcoal-muted">
            Explore optical essentials, sunlit sunwear, and crafted signature frames
            tailored for visual poise.
          </p>
        </div>

        <motion.div
          variants={staggerContainerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.15 }}
          className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3"
        >
          {FEATURED_CATEGORIES.map((category) => (
            <motion.div key={category.id} variants={fadeUpVariants}>
              <Card
                variant="outlined"
                interactive
                padding="none"
                className="group flex h-full flex-col overflow-hidden bg-ivory-pure"
              >
                <CategoryCardImage
                  src={category.imageSrc}
                  alt={category.imageAlt}
                  label={category.name}
                />

                <div className="flex flex-1 flex-col justify-between gap-5 p-6">
                  <div className="space-y-2">
                    <h3 className="font-display text-2xl font-semibold text-navy">
                      {category.name}
                    </h3>
                    <p className="text-sm leading-relaxed text-charcoal-muted">
                      {category.description}
                    </p>
                  </div>

                  <div>
                    <Button
                      variant="outline"
                      size="sm"
                      rightIcon={<ArrowRight className="size-3.5" />}
                      onClick={() => navigateToCategory(category.targetHref)}
                    >
                      Explore {category.name}
                    </Button>
                  </div>
                </div>
              </Card>
            </motion.div>
          ))}
        </motion.div>
      </Container>
    </Section>
  )
}

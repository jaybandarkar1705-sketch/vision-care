import { useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowRight, Compass } from 'lucide-react'
import { ABOUT_SECTION_IMAGE } from '../../data/homepageData'
import { fadeUpVariants } from '../../styles/motion'
import { cn } from '../../utils/cn'
import { Badge, Button } from '../common'
import { Container, Section } from '../layout'

/**
 * Brand introduction section for Sakharkar Vision Care using replaceable placeholder copy.
 */
export function AboutSection() {
  const [imageLoaded, setImageLoaded] = useState(false)
  const [imageFailed, setImageFailed] = useState(false)
  const [storyExpanded, setStoryExpanded] = useState(false)

  return (
    <Section id="about" surface="elevated" spacing="lg">
      <Container>
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
          {/* Editorial Interior Photography */}
          <motion.div
            variants={fadeUpVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.25 }}
            className="lg:col-span-6"
          >
            <div className="relative overflow-hidden rounded-[var(--svc-radius-xl)] border border-ivory-border bg-ivory-muted shadow-[var(--svc-shadow-md)]">
              <div className="aspect-[4/3] w-full overflow-hidden">
                {!imageFailed ? (
                  <img
                    src={ABOUT_SECTION_IMAGE.src}
                    alt={ABOUT_SECTION_IMAGE.alt}
                    loading="lazy"
                    onLoad={() => setImageLoaded(true)}
                    onError={() => setImageFailed(true)}
                    className={cn(
                      'size-full object-cover transition-opacity duration-500',
                      imageLoaded ? 'opacity-100' : 'opacity-0',
                    )}
                  />
                ) : (
                  <div className="flex size-full flex-col items-center justify-center gap-2 text-sm text-charcoal-muted">
                    <Compass className="size-7 text-teal" aria-hidden="true" />
                    <span>Sakharkar Vision Care Atelier</span>
                  </div>
                )}
              </div>
              <div className="border-t border-gold/25 bg-navy px-5 py-3 text-xs tracking-[0.08em] text-ivory/85 uppercase">
                Sakharkar Vision Care · Gallery Experience
              </div>
            </div>
          </motion.div>

          {/* Brand Story Copy (Client-Editable Placeholder) */}
          <motion.div
            variants={fadeUpVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.25 }}
            className="space-y-6 lg:col-span-6"
          >
            <div className="space-y-3">
              <Badge variant="gold" dot>
                Our Philosophy
              </Badge>
              <h2 className="font-display text-3xl font-semibold text-navy md:text-4xl">
                About Sakharkar Vision Care
              </h2>
            </div>

            <div className="space-y-4 text-sm leading-relaxed text-charcoal-muted md:text-base">
              <p>
                Sakharkar Vision Care brings together thoughtfully curated eyewear and calm,
                personal guidance in an inviting gallery setting. Every frame selection is
                arranged to help you discover shapes that feel natural, balanced, and
                authentically yours.
              </p>
              <p>
                This brand overview uses introductory placeholder copy ready to be updated
                with Sakharkar Vision Care&apos;s confirmed heritage, studio milestones, and
                optical story.
              </p>

              {storyExpanded && (
                <p className="rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory p-4 text-sm text-navy">
                  <strong className="font-semibold">Client Story Placeholder:</strong>{' '}
                  Dedicated About Us details, founding history, and store gallery photos
                  provided by Sakharkar Vision Care will appear here once finalized.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                variant="secondary"
                size="md"
                rightIcon={<ArrowRight className="size-4" />}
                onClick={() => setStoryExpanded((prev) => !prev)}
              >
                {storyExpanded ? 'Show Less' : 'Discover More'}
              </Button>
              <Button
                variant="ghost"
                size="md"
                onClick={() => {
                  const target = document.querySelector('#contact')
                  if (target) {
                    target.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }
                }}
              >
                Visit &amp; Contact
              </Button>
            </div>
          </motion.div>
        </div>
      </Container>
    </Section>
  )
}

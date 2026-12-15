import { motion } from 'framer-motion'
import { Quote } from 'lucide-react'
import { DEMO_TESTIMONIALS } from '../../data/homepageData'
import { fadeUpVariants, staggerContainerVariants } from '../../styles/motion'
import { Badge, Card } from '../common'
import { Container, Section } from '../layout'

/**
 * Clearly marked demo testimonials section pending genuine client reviews.
 */
export function Testimonials() {
  return (
    <Section id="testimonials" surface="subtle" spacing="lg">
      <Container>
        <div className="flex flex-col items-start justify-between gap-4 border-b border-ivory-border pb-6 md:flex-row md:items-end">
          <div className="space-y-2.5">
            <Badge variant="outline" size="sm">
              Demo Preview Content
            </Badge>
            <h2 className="font-display text-3xl font-semibold text-navy md:text-4xl">
              Client Impressions
            </h2>
          </div>
          <p className="max-w-md text-xs leading-relaxed text-charcoal-muted sm:text-sm">
            Sample placeholder testimonials shown for layout preview until verified customer
            reviews are provided by Sakharkar Vision Care.
          </p>
        </div>

        <motion.div
          variants={staggerContainerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
          className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3"
        >
          {DEMO_TESTIMONIALS.map((item) => (
            <motion.div key={item.id} variants={fadeUpVariants}>
              <Card
                variant="elevated"
                interactive
                padding="lg"
                className="flex h-full flex-col justify-between gap-6"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <Quote className="size-6 text-gold" aria-hidden="true" />
                    <Badge variant="gold" size="sm">
                      Demo Review
                    </Badge>
                  </div>
                  <p className="font-display text-xl leading-snug text-navy italic">
                    &ldquo;{item.quote}&rdquo;
                  </p>
                </div>

                <div className="border-t border-ivory-border pt-4">
                  <p className="text-sm font-semibold text-navy">{item.author}</p>
                  <p className="text-xs text-charcoal-muted">{item.context}</p>
                </div>
              </Card>
            </motion.div>
          ))}
        </motion.div>
      </Container>
    </Section>
  )
}

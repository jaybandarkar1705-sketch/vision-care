import { motion } from 'framer-motion'
import { Eye, HeartHandshake, ShieldCheck, Sparkles } from 'lucide-react'
import { fadeUpVariants, staggerContainerVariants } from '../../styles/motion'
import { Badge, Card } from '../common'
import { Container, Section } from '../layout'

interface Pillar {
  title: string
  description: string
  icon: typeof Eye
}

const PILLARS: Pillar[] = [
  {
    title: 'Quality Eyewear',
    description:
      'Carefully selected frame materials and clean finishing built for reliable everyday wear.',
    icon: ShieldCheck,
  },
  {
    title: 'Stylish Collections',
    description:
      'Curated optical and sunglass silhouettes spanning timeless classics to refined modern shapes.',
    icon: Sparkles,
  },
  {
    title: 'Comfortable Designs',
    description:
      'Balanced bridge geometry and lightweight proportions crafted for effortless all-day fit.',
    icon: Eye,
  },
  {
    title: 'Customer Support',
    description:
      'Attentive guidance to help you discover frames suited to your style and daily routine.',
    icon: HeartHandshake,
  },
]

/**
 * Why Choose Sakharkar Vision Care — highlights core brand pillars without unverified claims.
 */
export function WhyChooseUs() {
  return (
    <Section id="why-choose-us" surface="navy" spacing="lg">
      <Container>
        <div className="mx-auto max-w-2xl space-y-3 text-center">
          <Badge variant="gold" dot>
            The Sakharkar Standard
          </Badge>
          <h2 className="font-display text-3xl font-semibold text-ivory md:text-4xl">
            Why Choose Sakharkar Vision Care
          </h2>
          <p className="text-sm leading-relaxed text-ivory/75 md:text-base">
            Every frame in our gallery is chosen with equal regard for poise, comfort, and
            lasting wearability.
          </p>
        </div>

        <motion.div
          variants={staggerContainerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
          className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4"
        >
          {PILLARS.map((pillar) => {
            const Icon = pillar.icon
            return (
              <motion.div key={pillar.title} variants={fadeUpVariants}>
                <Card
                  variant="glass-dark"
                  interactive
                  padding="lg"
                  className="flex h-full flex-col gap-4 border-gold/20"
                >
                  <div className="flex size-11 items-center justify-center rounded-[var(--svc-radius-md)] border border-gold/35 bg-navy/70 text-gold">
                    <Icon className="size-5" aria-hidden="true" />
                  </div>
                  <h3 className="font-display text-2xl font-semibold text-ivory">
                    {pillar.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-ivory/75">
                    {pillar.description}
                  </p>
                </Card>
              </motion.div>
            )
          })}
        </motion.div>
      </Container>
    </Section>
  )
}

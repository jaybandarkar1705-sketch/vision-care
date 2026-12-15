import { ArrowRight, Compass } from 'lucide-react'
import { HERO_ORBIT_SLIDES } from '../../data/homepageData'
import { Badge, Button } from '../common'
import { OrbitSlider } from '../ui/orbit-slider'

/**
 * Homepage Hero integrating OrbitSlider as the full-bleed Sakharkar Vision Care showcase.
 */
export function HeroSection() {
  const scrollToSection = (selector: string) => {
    const el = document.querySelector(selector)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  return (
    <div id="hero" className="relative w-full">
      <OrbitSlider
        slides={HERO_ORBIT_SLIDES}
        interval={3}
        duration={1.2}
        brandHeader={
          <div className="space-y-2.5">
            <Badge variant="gold" dot className="bg-navy/75 text-gold backdrop-blur-xs">
              Sakharkar Vision Care
            </Badge>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-ivory drop-shadow-[0_2px_10px_rgba(16,27,45,0.65)] sm:text-3xl lg:text-4xl">
              See the World in Style.
            </h1>
            <p className="max-w-md text-xs leading-relaxed text-ivory/85 drop-shadow-[0_1px_6px_rgba(16,27,45,0.75)] sm:text-sm">
              Discover eyewear that defines your personality.
            </p>
          </div>
        }
        actions={
          <>
            <Button
              variant="primary"
              size="md"
              rightIcon={<ArrowRight className="size-4" />}
              onClick={() => scrollToSection('#categories')}
            >
              Explore Collection
            </Button>
            <Button
              variant="outline"
              tone="dark"
              size="md"
              leftIcon={<Compass className="size-4" />}
              onClick={() => scrollToSection('#about')}
              className="bg-navy/50 backdrop-blur-xs"
            >
              Discover Our Story
            </Button>
          </>
        }
      />
    </div>
  )
}

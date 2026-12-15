import { useEffect } from 'react'
import {
  AboutSection,
  FeaturedCategories,
  FeaturedProducts,
  GalleryWallSection,
  HeroSection,
  NewsletterSection,
  Testimonials,
  WhyChooseUs,
} from '../components/home'
import { AppShell, Footer, Navbar } from '../components/layout'

/**
 * Sakharkar Vision Care Homepage.
 */
export function Home() {
  useEffect(() => {
    document.title = 'Sakharkar Vision Care | Luxury Eyewear & Gallery'
  }, [])

  return (
    <AppShell header={<Navbar />} footer={<Footer />}>
      <HeroSection />
      <GalleryWallSection />
      <FeaturedCategories />
      <FeaturedProducts />
      <WhyChooseUs />
      <AboutSection />
      <Testimonials />
      <NewsletterSection />
    </AppShell>
  )
}

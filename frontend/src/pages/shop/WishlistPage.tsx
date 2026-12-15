import { useEffect } from 'react'
import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { WishlistGridSection } from '../../components/account'
import { Badge } from '../../components/common'
import { AppShell, Container, Footer, Navbar, Section } from '../../components/layout'

/**
 * Public Wishlist page accessible directly from the store Navbar,
 * synchronized with Account Wishlist, WishlistContext, and CartContext.
 */
export function WishlistPage() {
  useEffect(() => {
    document.title = 'Wishlist | Sakharkar Vision Care'
  }, [])

  return (
    <AppShell header={<Navbar />} footer={<Footer />}>
      <Section surface="subtle" spacing="none" className="border-b border-ivory-border py-3.5">
        <Container>
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-xs text-charcoal-muted sm:text-sm"
          >
            <Link to="/" className="hover:text-navy">
              Home
            </Link>
            <ChevronRight className="size-3.5" aria-hidden="true" />
            <span className="font-medium text-navy">Wishlist</span>
          </nav>
        </Container>
      </Section>

      <Section surface="navy" spacing="sm" className="border-b border-gold/25">
        <Container>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="space-y-2">
              <Badge variant="gold" dot>
                Sakharkar Vision Care · Saved Frames
              </Badge>
              <h1 className="font-display text-3xl font-semibold text-ivory sm:text-4xl">
                Your Saved Wishlist
              </h1>
            </div>
            <Link
              to="/account/wishlist"
              className="text-xs font-semibold text-gold underline-offset-4 hover:underline sm:text-sm"
            >
              Open inside Customer Account →
            </Link>
          </div>
        </Container>
      </Section>

      <Section surface="ivory" spacing="md">
        <Container>
          <WishlistGridSection />
        </Container>
      </Section>
    </AppShell>
  )
}

import { Mail, MapPin, Phone } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Container } from './Container'

const CURRENT_YEAR = new Date().getFullYear()

const QUICK_LINKS = [
  { label: 'Home', href: '#hero' },
  { label: 'Why Choose Us', href: '#why-choose-us' },
  { label: 'About Us', href: '#about' },
  { label: 'Testimonials (Demo)', href: '#testimonials' },
  { label: 'Contact & Updates', href: '#contact' },
]

const CATEGORY_LINKS = [
  { label: 'Eyeglasses', to: '/eyeglasses' },
  { label: 'Sunglasses', to: '/sunglasses' },
  { label: 'Premium Glasses', to: '/premium-glasses' },
  { label: 'All Eyewear', to: '/products' },
]

function SocialGlyph({ kind }: { kind: 'instagram' | 'facebook' | 'linkedin' }) {
  if (kind === 'instagram') {
    return (
      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="0.9" fill="currentColor" stroke="none" />
      </svg>
    )
  }
  if (kind === 'facebook') {
    return (
      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M15 3h-2.5A4.5 4.5 0 0 0 8 7.5V10H5.5v4H8v7h4v-7h3l1-4h-4V7.5A1.5 1.5 0 0 1 13.5 6H15V3Z" strokeLinejoin="round" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <path d="M8 10.5V16M8 7.5v.1M12 16v-5.5m0 2c0-1.4 1.1-2.5 2.5-2.5S17 11.1 17 12.5V16" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/**
 * Brand footer for Sakharkar Vision Care with clearly labeled placeholder contact details.
 */
export function Footer() {
  return (
    <footer className="border-t border-gold/25 bg-navy text-ivory">
      <Container className="py-14 md:py-16">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand Column */}
          <div className="space-y-4">
            <div className="flex flex-col leading-none">
              <span className="font-display text-2xl font-semibold tracking-[0.04em] text-ivory">
                SAKHARKAR
              </span>
              <span className="mt-1 text-[11px] font-semibold tracking-[0.22em] text-gold uppercase">
                Vision Care
              </span>
            </div>
            <p className="text-sm leading-relaxed text-ivory/75">
              Curated eyewear combining considered craft, enduring comfort, and timeless
              silhouettes for everyday clarity.
            </p>
            <div className="flex items-center gap-3 pt-1">
              {(
                [
                  { kind: 'instagram', label: 'Instagram (placeholder)' },
                  { kind: 'facebook', label: 'Facebook (placeholder)' },
                  { kind: 'linkedin', label: 'LinkedIn (placeholder)' },
                ] as const
              ).map((social) => (
                <a
                  key={social.kind}
                  href="#contact"
                  aria-label={social.label}
                  title={social.label}
                  className="inline-flex size-9 items-center justify-center rounded-full border border-ivory/20 text-ivory/80 transition-colors hover:border-gold hover:text-gold"
                >
                  <SocialGlyph kind={social.kind} />
                </a>
              ))}
            </div>
          </div>

          {/* Quick Links */}
          <div className="space-y-4">
            <h3 className="font-display text-lg font-semibold tracking-[0.02em] text-ivory">
              Quick Links
            </h3>
            <ul className="space-y-2.5 text-sm">
              {QUICK_LINKS.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="text-ivory/75 transition-colors hover:text-gold"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Categories */}
          <div className="space-y-4">
            <h3 className="font-display text-lg font-semibold tracking-[0.02em] text-ivory">
              Collections
            </h3>
            <ul className="space-y-2.5 text-sm">
              {CATEGORY_LINKS.map((link) => (
                <li key={link.label}>
                  <Link
                    to={link.to}
                    className="text-ivory/75 transition-colors hover:text-gold"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact Placeholders */}
          <div className="space-y-4">
            <h3 className="font-display text-lg font-semibold tracking-[0.02em] text-ivory">
              Boutique &amp; Contact
            </h3>
            <ul className="space-y-3 text-sm text-ivory/75">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden="true" />
                <span>[Store Address Placeholder — Awaiting Client Confirmation]</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="size-4 shrink-0 text-gold" aria-hidden="true" />
                <span>+91 [Phone Placeholder]</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="size-4 shrink-0 text-gold" aria-hidden="true" />
                <span>care@sakharkarvisioncare.example</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-ivory/15 pt-6 text-xs text-ivory/60 sm:flex-row sm:items-center">
          <p>&copy; {CURRENT_YEAR} Sakharkar Vision Care. All rights reserved.</p>
          <p>Demo showcase content &amp; contact placeholders pending final client confirmation.</p>
        </div>
      </Container>
    </footer>
  )
}

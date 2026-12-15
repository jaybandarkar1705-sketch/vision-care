import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Heart, Menu, Search, ShoppingBag, User, X } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAccount, useCart, useWishlist } from '../../context'
import { svcTransitionFast } from '../../styles/motion'
import { cn } from '../../utils/cn'
import { Container } from './Container'

export interface NavItem {
  id: string
  label: string
  to: string
  hash?: string
}

const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home', to: '/', hash: '#hero' },
  { id: 'eyeglasses', label: 'Eyeglasses', to: '/eyeglasses' },
  { id: 'sunglasses', label: 'Sunglasses', to: '/sunglasses' },
  { id: 'premium-glasses', label: 'Premium Glasses', to: '/premium-glasses' },
  { id: 'about', label: 'About Us', to: '/', hash: '#about' },
  { id: 'contact', label: 'Contact', to: '/', hash: '#contact' },
]

/**
 * Sticky, responsive Sakharkar Vision Care navigation header connected to
 * React Router routes, quick product search, Customer Account, and live Wishlist/Cart badges.
 */
export function Navbar() {
  const navigate = useNavigate()
  const location = useLocation()
  const { isDemoAuthenticated } = useAccount()
  const { wishlistCount } = useWishlist()
  const { totalCount } = useCart()

  const [activeHashId, setActiveHashId] = useState<string>('home')
  const [mobileOpen, setMobileOpen] = useState<boolean>(false)
  const [searchOpen, setSearchOpen] = useState<boolean>(false)
  const [searchText, setSearchText] = useState<string>('')
  const [scrolled, setScrolled] = useState<boolean>(false)

  const resolvedActiveId =
    location.pathname === '/eyeglasses'
      ? 'eyeglasses'
      : location.pathname === '/sunglasses'
        ? 'sunglasses'
        : location.pathname === '/premium-glasses'
          ? 'premium-glasses'
          : location.pathname.startsWith('/products')
            ? ''
            : activeHashId

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 18)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpen(false)
        setSearchOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const handleNavClick = (item: NavItem) => {
    setMobileOpen(false)

    if (item.hash) {
      setActiveHashId(item.id)
      if (location.pathname === '/') {
        const target = document.querySelector(item.hash)
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }
      } else {
        navigate(`/${item.hash}`)
      }
      return
    }

    navigate(item.to)
  }

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = searchText.trim()
    setSearchOpen(false)
    setMobileOpen(false)
    if (trimmed) {
      navigate(`/products?q=${encodeURIComponent(trimmed)}`)
    } else {
      navigate('/products')
    }
  }

  const utilityActions = [
    {
      key: 'search',
      label: 'Search eyewear',
      icon: Search,
      count: 0,
      onClick: () => {
        setSearchOpen((prev) => !prev)
      },
      active: searchOpen,
    },
    {
      key: 'account',
      label: isDemoAuthenticated ? 'Customer account (Demo)' : 'Sign in / Customer account',
      icon: User,
      count: 0,
      onClick: () => {
        setMobileOpen(false)
        setSearchOpen(false)
        navigate(isDemoAuthenticated ? '/account' : '/login')
      },
      active: location.pathname === '/login' || location.pathname.startsWith('/account'),
    },
    {
      key: 'wishlist',
      label: `Wishlist (${wishlistCount})`,
      icon: Heart,
      count: wishlistCount,
      onClick: () => {
        setMobileOpen(false)
        setSearchOpen(false)
        navigate('/wishlist')
      },
      active:
        location.pathname === '/wishlist' || location.pathname === '/account/wishlist',
    },
    {
      key: 'cart',
      label: `Shopping cart (${totalCount})`,
      icon: ShoppingBag,
      count: totalCount,
      onClick: () => {
        setMobileOpen(false)
        setSearchOpen(false)
        navigate('/cart')
      },
      active:
        location.pathname === '/cart' ||
        location.pathname === '/checkout' ||
        location.pathname === '/order-confirmation',
    },
  ]

  return (
    <header
      className={cn(
        'sticky top-0 z-[var(--svc-z-sticky)] w-full border-b transition-[background-color,box-shadow,border-color] duration-[var(--svc-duration-base)] ease-[var(--svc-ease-out)]',
        scrolled
          ? 'border-gold/30 bg-navy/95 shadow-[var(--svc-shadow-md)] backdrop-blur-md'
          : 'border-gold/20 bg-navy',
      )}
    >
      <Container>
        <div className="flex h-18 items-center justify-between gap-4">
          {/* Brand Logo */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault()
              handleNavClick(NAV_ITEMS[0])
            }}
            className="group flex items-center gap-3 rounded-[var(--svc-radius-sm)] py-1 focus-visible:outline-2 focus-visible:outline-gold"
            aria-label="Sakharkar Vision Care Home"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-[var(--svc-radius-sm)] border border-gold/45 bg-navy-elevated transition-colors duration-[var(--svc-duration-fast)] group-hover:border-gold">
              <svg
                viewBox="0 0 40 24"
                className="h-5 w-7 text-ivory"
                fill="none"
                aria-hidden="true"
              >
                <circle cx="11" cy="12" r="7" stroke="currentColor" strokeWidth="1.75" />
                <circle cx="29" cy="12" r="7" stroke="currentColor" strokeWidth="1.75" />
                <path
                  d="M18 11.5C19 10.2 21 10.2 22 11.5"
                  stroke="#C6A46A"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <path d="M2 10.5H4" stroke="#C6A46A" strokeWidth="1.6" strokeLinecap="round" />
                <path d="M36 10.5H38" stroke="#C6A46A" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-display text-lg font-semibold tracking-[0.04em] text-ivory sm:text-xl">
                SAKHARKAR
              </span>
              <span className="mt-0.5 text-[10px] font-semibold tracking-[0.22em] text-gold uppercase">
                Vision Care
              </span>
            </span>
          </a>

          {/* Desktop Navigation */}
          <nav aria-label="Main navigation" className="hidden items-center gap-5 xl:gap-7 lg:flex">
            {NAV_ITEMS.map((item) => {
              const isActive = resolvedActiveId === item.id
              return (
                <a
                  key={item.id}
                  href={item.hash ? `/${item.hash}` : item.to}
                  onClick={(e) => {
                    e.preventDefault()
                    handleNavClick(item)
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'relative py-2 text-sm font-medium tracking-[0.03em] transition-colors duration-[var(--svc-duration-fast)]',
                    isActive ? 'text-ivory' : 'text-ivory/75 hover:text-ivory',
                  )}
                >
                  {item.label}
                  <span
                    className={cn(
                      'absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-gold transition-transform duration-[var(--svc-duration-fast)] origin-left',
                      isActive ? 'scale-x-100' : 'scale-x-0',
                    )}
                    aria-hidden="true"
                  />
                </a>
              )
            })}
          </nav>

          {/* Utility Icons & Mobile Trigger */}
          <div className="flex items-center gap-1 sm:gap-2">
            {utilityActions.map((action) => {
              const Icon = action.icon
              return (
                <button
                  key={action.key}
                  type="button"
                  onClick={action.onClick}
                  aria-label={action.label}
                  aria-pressed={action.active}
                  title={action.label}
                  className={cn(
                    'relative inline-flex size-10 cursor-pointer items-center justify-center rounded-[var(--svc-radius-pill)] transition-colors duration-[var(--svc-duration-fast)]',
                    action.active
                      ? 'bg-teal text-ivory'
                      : 'text-ivory/85 hover:bg-ivory/10 hover:text-gold',
                  )}
                >
                  <Icon className="size-[18px]" aria-hidden="true" />
                  {action.count > 0 && (
                    <span className="absolute top-1 right-1 inline-flex min-w-4 items-center justify-center rounded-full bg-gold px-1 text-[10px] leading-4 font-bold text-navy">
                      {action.count}
                    </span>
                  )}
                </button>
              )
            })}

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav-drawer"
              className="ml-1 inline-flex size-10 cursor-pointer items-center justify-center rounded-[var(--svc-radius-sm)] border border-ivory/20 text-ivory transition-colors hover:border-gold hover:text-gold lg:hidden"
            >
              {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </div>
      </Container>

      {/* Functional Quick Search Bar */}
      <AnimatePresence>
        {searchOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={svcTransitionFast}
            className="overflow-hidden border-t border-gold/25 bg-navy-elevated"
          >
            <Container className="py-3">
              <form onSubmit={handleSearchSubmit} className="flex items-center gap-2.5">
                <Search className="size-4 shrink-0 text-gold" aria-hidden="true" />
                <input
                  type="search"
                  autoFocus
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Search eyeglasses, sunglasses, or premium frames..."
                  aria-label="Search products"
                  className="min-w-0 flex-1 bg-transparent py-1.5 text-sm text-ivory placeholder:text-ivory/50 outline-none"
                />
                <button
                  type="submit"
                  className="cursor-pointer rounded-[var(--svc-radius-sm)] bg-teal px-4 py-1.5 text-xs font-semibold text-ivory transition-colors hover:bg-teal-hover"
                >
                  Search
                </button>
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  aria-label="Close search bar"
                  className="cursor-pointer rounded p-1 text-ivory/70 hover:text-ivory"
                >
                  <X className="size-4" />
                </button>
              </form>
            </Container>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Drawer Navigation */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.nav
            id="mobile-nav-drawer"
            aria-label="Mobile navigation"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={svcTransitionFast}
            className="overflow-hidden border-t border-gold/20 bg-navy-elevated lg:hidden"
          >
            <Container className="flex flex-col gap-1 py-4">
              {NAV_ITEMS.map((item) => {
                const isActive = resolvedActiveId === item.id
                return (
                  <a
                    key={item.id}
                    href={item.hash ? `/${item.hash}` : item.to}
                    onClick={(e) => {
                      e.preventDefault()
                      handleNavClick(item)
                    }}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'flex items-center justify-between rounded-[var(--svc-radius-sm)] px-3.5 py-2.5 text-sm font-medium transition-colors',
                      isActive
                        ? 'border-l-2 border-gold bg-teal/20 text-ivory'
                        : 'text-ivory/80 hover:bg-ivory/5 hover:text-ivory',
                    )}
                  >
                    <span>{item.label}</span>
                    {isActive && <span className="size-1.5 rounded-full bg-gold" />}
                  </a>
                )
              })}
            </Container>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  )
}

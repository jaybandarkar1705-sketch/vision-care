import {
  AlertCircle,
  ChevronRight,
  Heart,
  Info,
  LayoutDashboard,
  LogOut,
  MapPin,
  Package,
  User,
} from 'lucide-react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAccount, useWishlist } from '../../context'
import { cn } from '../../utils/cn'
import { Badge, Card } from '../common'
import { AppShell, Container, Footer, Navbar, Section } from '../layout'

interface AccountNavItem {
  to: string
  label: string
  icon: typeof LayoutDashboard
  end?: boolean
  badge?: number
}

function resolveSectionLabel(pathname: string): string {
  if (pathname === '/account' || pathname === '/account/') return 'Overview'
  if (pathname.startsWith('/account/profile')) return 'My Profile'
  if (pathname.startsWith('/account/orders/')) return 'Order Details'
  if (pathname.startsWith('/account/orders')) return 'My Orders'
  if (pathname.startsWith('/account/addresses')) return 'My Addresses'
  if (pathname.startsWith('/account/wishlist')) return 'My Wishlist'
  return 'Account'
}

function getInitials(fullName: string): string {
  const cleaned = fullName.replace(/\(demo\)/i, '').trim()
  const parts = cleaned.split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'SV'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

/**
 * Responsive Customer Account shell providing desktop sidebar navigation,
 * mobile tab bar, breadcrumb, demo-session banner, and guarded child routes.
 */
export function AccountLayout() {
  const {
    profile,
    orders,
    addresses,
    isBackendAuthenticated,
    isDataLoading,
    apiError,
    refreshAccountData,
    logout,
  } = useAccount()
  const { wishlistCount } = useWishlist()
  const location = useLocation()
  const navigate = useNavigate()

  const sectionLabel = resolveSectionLabel(location.pathname)
  const isOrderDetail = location.pathname.startsWith('/account/orders/')

  const navItems: AccountNavItem[] = [
    { to: '/account', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/account/profile', label: 'My Profile', icon: User },
    { to: '/account/orders', label: 'My Orders', icon: Package, badge: orders.length },
    { to: '/account/addresses', label: 'My Addresses', icon: MapPin, badge: addresses.length },
    { to: '/account/wishlist', label: 'My Wishlist', icon: Heart, badge: wishlistCount },
  ]

  const handleLogout = async () => {
    const wasDemo = !isBackendAuthenticated
    await logout()
    navigate('/login', {
      replace: true,
      state: { demoLoggedOut: wasDemo },
    })
  }

  return (
    <AppShell header={<Navbar />} footer={<Footer />}>
      {/* Breadcrumb Bar */}
      <Section surface="subtle" spacing="none" className="border-b border-ivory-border py-3.5">
        <Container>
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-1.5 text-xs text-charcoal-muted sm:text-sm"
          >
            <Link to="/" className="hover:text-navy">
              Home
            </Link>
            <ChevronRight className="size-3.5" aria-hidden="true" />
            <Link to="/account" className="hover:text-navy">
              Customer Account
            </Link>
            {isOrderDetail && (
              <>
                <ChevronRight className="size-3.5" aria-hidden="true" />
                <Link to="/account/orders" className="hover:text-navy">
                  My Orders
                </Link>
              </>
            )}
            <ChevronRight className="size-3.5" aria-hidden="true" />
            <span className="font-medium text-navy">{sectionLabel}</span>
          </nav>
        </Container>
      </Section>

      {/* Deep Navy Header Banner */}
      <Section surface="navy" spacing="sm" className="border-b border-gold/25">
        <Container>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="space-y-2">
              <Badge variant="gold" dot>
                {isBackendAuthenticated
                  ? 'Sakharkar Vision Care · Customer Account'
                  : 'Sakharkar Vision Care · Customer Portal (Demo Mode)'}
              </Badge>
              <h1 className="font-display text-3xl font-semibold text-ivory sm:text-4xl">
                Welcome, {profile.fullName}
              </h1>
            </div>
            <p className="max-w-md text-xs leading-relaxed text-ivory/80 sm:text-right sm:text-sm">
              {isBackendAuthenticated
                ? `Signed in via secure session (${profile.email}).`
                : 'Demo preview session stored locally in your browser. Real customer accounts connect when signed in against the Flask API.'}
            </p>
          </div>
        </Container>
      </Section>

      {/* Main Workspace */}
      <Section surface="ivory" spacing="md">
        <Container>
          {/* Mobile / Tablet Compact Account Navigation */}
          <div className="mb-6 space-y-3 lg:hidden">
            <nav
              aria-label="Account sections mobile navigation"
              className="flex items-center gap-2 overflow-x-auto pb-1"
            >
              {navItems.map((item) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      cn(
                        'inline-flex shrink-0 items-center gap-2 rounded-[var(--svc-radius-md)] border px-3.5 py-2 text-xs font-semibold transition-colors',
                        isActive
                          ? 'border-navy bg-navy text-ivory'
                          : 'border-ivory-border bg-ivory-pure text-charcoal hover:border-teal/50 hover:text-navy',
                      )
                    }
                  >
                    <Icon className="size-3.5" aria-hidden="true" />
                    <span>{item.label}</span>
                    {typeof item.badge === 'number' && (
                      <span className="rounded-full bg-gold/20 px-1.5 py-0.5 text-[10px] font-bold text-gold">
                        {item.badge}
                      </span>
                    )}
                  </NavLink>
                )
              })}
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-[var(--svc-radius-md)] border border-danger/30 bg-ivory-pure px-3.5 py-2 text-xs font-semibold text-danger transition-colors hover:bg-danger/5"
              >
                <LogOut className="size-3.5" aria-hidden="true" />
                <span>{isBackendAuthenticated ? 'Logout' : 'Exit Demo'}</span>
              </button>
            </nav>
          </div>

          <div className="grid grid-cols-1 gap-7 lg:grid-cols-12 lg:items-start">
            {/* Desktop Sidebar */}
            <aside className="hidden lg:sticky lg:top-24 lg:col-span-3 lg:block">
              <Card variant="elevated" padding="md" className="space-y-5">
                {/* Customer Summary Header */}
                <div className="flex items-center gap-3 border-b border-ivory-border pb-4">
                  <div
                    aria-hidden="true"
                    className="flex size-11 shrink-0 items-center justify-center rounded-full border border-gold/50 bg-navy font-display text-sm font-semibold text-ivory"
                  >
                    {getInitials(profile.fullName)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-navy">{profile.fullName}</p>
                    <p className="truncate text-xs text-charcoal-muted">{profile.email}</p>
                  </div>
                </div>

                {/* Vertical Nav Links */}
                <nav aria-label="Account sections navigation" className="space-y-1">
                  {navItems.map((item) => {
                    const Icon = item.icon
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.end}
                        className={({ isActive }) =>
                          cn(
                            'flex items-center justify-between rounded-[var(--svc-radius-md)] px-3.5 py-2.5 text-sm font-medium transition-colors',
                            isActive
                              ? 'bg-navy text-ivory shadow-[var(--svc-shadow-sm)]'
                              : 'text-charcoal hover:bg-ivory hover:text-navy',
                          )
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <span className="flex items-center gap-2.5">
                              <Icon
                                className={cn('size-4', isActive ? 'text-gold' : 'text-teal')}
                                aria-hidden="true"
                              />
                              <span>{item.label}</span>
                            </span>
                            {typeof item.badge === 'number' && (
                              <span
                                className={cn(
                                  'rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums',
                                  isActive
                                    ? 'bg-ivory/15 text-ivory'
                                    : 'bg-ivory-muted text-charcoal-muted',
                                )}
                              >
                                {item.badge}
                              </span>
                            )}
                          </>
                        )}
                      </NavLink>
                    )
                  })}
                </nav>

                {/* Honest Demo Notice & Exit */}
                <div className="space-y-3 border-t border-ivory-border pt-4">
                  <div className="flex items-start gap-2 rounded-[var(--svc-radius-md)] border border-gold/30 bg-ivory p-2.5 text-[11px] leading-relaxed text-charcoal-muted">
                    <Info className="mt-0.5 size-3.5 shrink-0 text-gold" aria-hidden="true" />
                    <span>
                      {isBackendAuthenticated
                        ? 'Authenticated customer account persisted cleanly via Flask & MongoDB.'
                        : 'Demo UI mode only — passwords and live backend auth are not stored here.'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-[var(--svc-radius-md)] border border-danger/30 bg-ivory-pure px-3.5 py-2.5 text-sm font-semibold text-danger transition-colors hover:bg-danger/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger"
                  >
                    <LogOut className="size-4" aria-hidden="true" />
                    <span>{isBackendAuthenticated ? 'Sign Out' : 'Logout (Exit Demo)'}</span>
                  </button>
                </div>
              </Card>
            </aside>

            {/* Active Account Sub-page */}
            <div className="space-y-5 lg:col-span-9">
              {apiError && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--svc-radius-md)] border border-danger/40 bg-[var(--svc-danger-soft)] p-4 text-sm text-danger"
                >
                  <span className="flex items-center gap-2">
                    <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                    <span>{apiError}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void refreshAccountData()}
                    className="cursor-pointer font-semibold underline underline-offset-4"
                  >
                    Retry
                  </button>
                </div>
              )}

              {isDataLoading && (
                <div className="rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory-pure px-4 py-3 text-xs font-medium text-charcoal-muted">
                  Syncing account records from MongoDB...
                </div>
              )}

              <Outlet />
            </div>
          </div>
        </Container>
      </Section>
    </AppShell>
  )
}

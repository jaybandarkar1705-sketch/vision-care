import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  Boxes,
  ExternalLink,
  Glasses,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAccount } from '../../context'
import { svcEase } from '../../styles/motion'
import { cn } from '../../utils/cn'
import { Badge } from '../common'

interface AdminNavLinkItem {
  to: string
  label: string
  icon: typeof LayoutDashboard
  end?: boolean
}

const ADMIN_NAV_ITEMS: AdminNavLinkItem[] = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/products', label: 'Products', icon: Glasses },
  { to: '/admin/orders', label: 'Orders', icon: Package },
  { to: '/admin/customers', label: 'Customers', icon: Users },
  { to: '/admin/inventory', label: 'Inventory', icon: Boxes },
  { to: '/admin/settings', label: 'Store Settings', icon: Settings },
]

function resolveAdminTitle(pathname: string): string {
  if (pathname === '/admin' || pathname === '/admin/') return 'Dashboard Overview'
  if (pathname.startsWith('/admin/products')) return 'Product Management'
  if (pathname.startsWith('/admin/orders')) return 'Order Management'
  if (pathname.startsWith('/admin/customers')) return 'Customer Directory'
  if (pathname.startsWith('/admin/inventory')) return 'Inventory Control'
  if (pathname.startsWith('/admin/settings')) return 'Store Settings'
  return 'Admin Console'
}

/**
 * Responsive SaaS-style Admin shell featuring Deep Navy sidebar, mobile drawer,
 * live RBAC identity badge, and clean Ivory main workspace.
 */
export function AdminLayout() {
  const prefersReducedMotion = Boolean(useReducedMotion())
  const { profile, logout } = useAccount()
  const location = useLocation()
  const navigate = useNavigate()
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false)

  const pageTitle = resolveAdminTitle(location.pathname)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileDrawerOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const handleLogout = async () => {
    await logout()
    navigate('/admin/login', { replace: true })
  }

  const renderSidebarContent = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col justify-between bg-navy text-ivory">
      <div className="space-y-6 p-5">
        {/* Brand Monogram */}
        <Link
          to="/admin"
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-[var(--svc-radius-sm)] focus-visible:outline-2 focus-visible:outline-gold"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-[var(--svc-radius-sm)] border border-gold/45 bg-navy-elevated">
            <svg viewBox="0 0 40 24" className="h-5 w-7 text-ivory" fill="none" aria-hidden="true">
              <circle cx="11" cy="12" r="7" stroke="currentColor" strokeWidth="1.75" />
              <circle cx="29" cy="12" r="7" stroke="currentColor" strokeWidth="1.75" />
              <path
                d="M18 11.5C19 10.2 21 10.2 22 11.5"
                stroke="#C6A46A"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <span className="flex flex-col leading-none">
            <span className="font-display text-base font-semibold tracking-[0.04em] text-ivory">
              SAKHARKAR
            </span>
            <span className="mt-1 text-[10px] font-semibold tracking-[0.2em] text-gold uppercase">
              Vision Care · Admin
            </span>
          </span>
        </Link>

        {/* Navigation Links */}
        <nav aria-label="Admin workspace navigation" className="space-y-1">
          {ADMIN_NAV_ITEMS.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-[var(--svc-radius-md)] px-3.5 py-2.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-teal text-ivory shadow-[var(--svc-shadow-xs)]'
                      : 'text-ivory/80 hover:bg-navy-elevated hover:text-ivory',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={cn('size-4 shrink-0', isActive ? 'text-ivory' : 'text-gold')}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </>
                )}
              </NavLink>
            )
          })}
        </nav>
      </div>

      {/* Sidebar Footer */}
      <div className="space-y-3 border-t border-ivory/15 p-5">
        <div className="rounded-[var(--svc-radius-md)] border border-gold/25 bg-navy-elevated/80 p-3 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-gold">
            <ShieldCheck className="size-3.5 shrink-0" aria-hidden="true" />
            <span>Authenticated Admin</span>
          </div>
          <p className="mt-1 truncate text-ivory/90">{profile.fullName}</p>
          <p className="truncate text-[11px] text-ivory/65">{profile.email}</p>
        </div>

        <Link
          to="/"
          onClick={onNavigate}
          className="flex w-full items-center justify-center gap-2 rounded-[var(--svc-radius-md)] border border-ivory/20 px-3 py-2 text-xs font-semibold text-ivory/85 transition-colors hover:border-gold hover:text-gold"
        >
          <span>View Storefront</span>
          <ExternalLink className="size-3.5" aria-hidden="true" />
        </Link>

        <button
          type="button"
          onClick={() => void handleLogout()}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-[var(--svc-radius-md)] border border-danger/45 bg-danger/15 px-3 py-2 text-xs font-semibold text-[#FAD4D4] transition-colors hover:bg-danger/25"
        >
          <LogOut className="size-3.5" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-dvh bg-ivory text-charcoal">
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-gold/20 lg:sticky lg:top-0 lg:block lg:h-dvh">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      <AnimatePresence>
        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileDrawerOpen(false)}
              className="fixed inset-0 bg-navy/65 backdrop-blur-xs"
              aria-hidden="true"
            />
            <motion.aside
              initial={prefersReducedMotion ? false : { x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.25, ease: svcEase }}
              className="relative z-10 h-full w-72 max-w-[85vw] border-r border-gold/30 shadow-xl"
              aria-label="Mobile admin navigation"
            >
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="absolute top-4 right-4 rounded-full p-1.5 text-ivory/80 hover:bg-ivory/10 hover:text-ivory"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
              {renderSidebarContent(() => setMobileDrawerOpen(false))}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-30 border-b border-ivory-border bg-ivory-pure/95 backdrop-blur-md">
          <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Open admin menu"
                className="inline-flex size-10 cursor-pointer items-center justify-center rounded-[var(--svc-radius-sm)] border border-ivory-border bg-ivory text-navy hover:border-teal lg:hidden"
              >
                <Menu className="size-5" aria-hidden="true" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate font-display text-xl font-semibold text-navy sm:text-2xl">
                  {pageTitle}
                </h1>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-3">
              <Badge variant="gold" size="sm" dot className="hidden sm:inline-flex">
                Sakharkar Vision Care · Admin
              </Badge>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory-pure px-3 py-1.5 text-xs font-semibold text-navy transition-colors hover:border-danger/40 hover:text-danger"
              >
                <LogOut className="size-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          </div>
        </header>

        {/* Active Admin Page Content */}
        <main className="flex-1 overflow-x-hidden px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}

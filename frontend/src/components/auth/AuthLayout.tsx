import { useEffect } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft } from 'lucide-react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { svcEase, svcTransitionFast } from '../../styles/motion'
import { cn } from '../../utils/cn'
import { AuthLiquidBackground } from './AuthLiquidBackground'

interface AuthRouteMeta {
  title: string
  subtitle: string
  pageTitle: string
  activeTab?: 'login' | 'signup'
}

const ROUTE_META: Record<string, AuthRouteMeta> = {
  '/login': {
    title: 'Welcome Back',
    subtitle: 'Sign in to your Sakharkar Vision Care account.',
    pageTitle: 'Sign In | Sakharkar Vision Care',
    activeTab: 'login',
  },
  '/signup': {
    title: 'Create Your Account',
    subtitle: 'Join Sakharkar Vision Care.',
    pageTitle: 'Create Account | Sakharkar Vision Care',
    activeTab: 'signup',
  },
  '/forgot-password': {
    title: 'Forgot Password',
    subtitle:
      'Enter your registered Sakharkar Vision Care email address to check recovery eligibility.',
    pageTitle: 'Forgot Password | Sakharkar Vision Care',
  },
  '/reset-password': {
    title: 'Reset Password',
    subtitle: 'Set a strong new password using your single-use reset token.',
    pageTitle: 'Reset Password | Sakharkar Vision Care',
  },
}

/**
 * Multi-layered translucent crystal-glass authentication stage over flowing liquid waves.
 */
export function AuthLayout() {
  const prefersReducedMotion = Boolean(useReducedMotion())
  const location = useLocation()
  const meta = ROUTE_META[location.pathname] ?? ROUTE_META['/login']

  useEffect(() => {
    document.title = meta.pageTitle
  }, [meta.pageTitle])

  return (
    <div className="relative flex min-h-dvh flex-col justify-between overflow-x-clip bg-navy text-ivory">
      <AuthLiquidBackground />

      {/* Top Glass Header Strip */}
      <header className="relative z-10 w-full">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5 sm:px-8">
          <Link
            to="/"
            className="group inline-flex items-center gap-3 rounded-[var(--svc-radius-sm)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold"
            aria-label="Sakharkar Vision Care Home"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-[var(--svc-radius-sm)] border border-ivory/35 bg-ivory/[0.1] shadow-[inset_0_1px_0_rgba(247,245,240,0.4)] backdrop-blur-xl transition-colors group-hover:border-gold">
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
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-full border border-ivory/30 bg-ivory/[0.1] px-4 py-2 text-xs font-medium text-ivory shadow-[inset_0_1px_0_rgba(247,245,240,0.3)] backdrop-blur-xl transition-colors hover:border-gold hover:bg-ivory/[0.18] hover:text-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold sm:text-sm"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span>Back to Gallery</span>
          </Link>
        </div>
      </header>

      {/* Centered Multi-Layered Crystal-Glass Card */}
      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-6 sm:px-6 sm:py-10">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 24, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.55, ease: svcEase }}
          className="relative w-full max-w-[30.5rem]"
        >
          {/* Outer Polished Bevel Frame (Catches ambient Ivory, Gold & Teal light) */}
          <div className="rounded-[28px] bg-[linear-gradient(135deg,rgba(247,245,240,0.72)_0%,rgba(198,164,106,0.48)_26%,rgba(247,245,240,0.12)_52%,rgba(45,140,135,0.52)_80%,rgba(247,245,240,0.5)_100%)] p-[1.5px] shadow-[0_32px_84px_-12px_rgba(4,9,18,0.75),0_0_48px_-12px_rgba(45,140,135,0.35)]">
            {/* Translucent Crystal Glass Body — keeps flowing waves visible through the card */}
            <div className="relative overflow-hidden rounded-[26.5px] bg-[linear-gradient(148deg,rgba(247,245,240,0.16)_0%,rgba(16,27,45,0.22)_48%,rgba(45,140,135,0.14)_100%)] p-6 shadow-[inset_0_1px_1px_rgba(247,245,240,0.55),inset_1px_0_1px_rgba(247,245,240,0.25),inset_0_-1px_2px_rgba(16,27,45,0.4)] backdrop-blur-2xl backdrop-saturate-150 sm:p-8">
              {/* Top-Left Diagonal Crystal Specular Refraction Facet */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[linear-gradient(120deg,rgba(247,245,240,0.24)_0%,rgba(247,245,240,0.06)_24%,transparent_46%,transparent_72%,rgba(198,164,106,0.08)_100%)]"
              />

              {/* Subtle Moving Specular Glass Shimmer */}
              {!prefersReducedMotion && (
                <motion.div
                  aria-hidden="true"
                  animate={{ x: ['-120%', '220%'] }}
                  transition={{
                    duration: 8.5,
                    repeat: Infinity,
                    repeatDelay: 3.5,
                    ease: 'easeInOut',
                  }}
                  className="pointer-events-none absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-ivory/14 to-transparent"
                />
              )}

              {/* Subtle Inner Hairline Inset Glass Border */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-2 rounded-[20px] border border-ivory/12"
              />

              <div className="relative z-10 space-y-6">
                {/* Frosted Segmented Mode Switcher */}
                {meta.activeTab && (
                  <div
                    role="tablist"
                    aria-label="Authentication mode"
                    className="grid grid-cols-2 gap-1.5 rounded-[var(--svc-radius-md)] border border-ivory/22 bg-ivory/[0.07] p-1 shadow-[inset_0_1px_0_rgba(247,245,240,0.2)] backdrop-blur-md"
                  >
                    {(
                      [
                        { key: 'login', label: 'Sign In', to: '/login' },
                        { key: 'signup', label: 'Create Account', to: '/signup' },
                      ] as const
                    ).map((tab) => {
                      const isActive = meta.activeTab === tab.key
                      return (
                        <Link
                          key={tab.key}
                          to={tab.to}
                          role="tab"
                          aria-selected={isActive}
                          className={cn(
                            'relative flex min-h-9 items-center justify-center rounded-[var(--svc-radius-sm)] text-xs font-semibold tracking-[0.03em] transition-colors sm:text-sm',
                            isActive ? 'text-ivory' : 'text-ivory/75 hover:text-ivory',
                          )}
                        >
                          {isActive && (
                            <motion.span
                              layoutId={prefersReducedMotion ? undefined : 'svc-auth-tab-pill'}
                              transition={{ duration: 0.32, ease: svcEase }}
                              className="absolute inset-0 rounded-[var(--svc-radius-sm)] border border-ivory/35 bg-teal/80 shadow-[0_4px_14px_rgba(45,140,135,0.45),inset_0_1px_0_rgba(247,245,240,0.35)]"
                            />
                          )}
                          <span className="relative z-10">{tab.label}</span>
                        </Link>
                      )
                    })}
                  </div>
                )}

                {/* Route Heading & Form Body */}
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={location.pathname}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                    transition={svcTransitionFast}
                    className="space-y-6"
                  >
                    <div className="space-y-1.5 text-center sm:text-left">
                      <h1 className="font-display text-3xl font-semibold tracking-tight text-ivory drop-shadow-[0_2px_10px_rgba(16,27,45,0.45)] sm:text-[2.25rem]">
                        {meta.title}
                      </h1>
                      <p className="text-sm leading-relaxed text-ivory/85">
                        {meta.subtitle}
                      </p>
                    </div>

                    <Outlet />
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>
        </motion.div>
      </main>

      <footer className="relative z-10 py-4 text-center text-xs text-ivory/65">
        Sakharkar Vision Care · Customer Authentication Preview (Backend connects in Stage 8)
      </footer>
    </div>
  )
}

import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { AlertCircle, ArrowLeft, ArrowRight, Lock, Mail, ShieldCheck } from 'lucide-react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { PasswordToggleButton } from '../../components/auth'
import { Badge, Button, Card, Input } from '../../components/common'
import { useAccount } from '../../context'
import {
  ApiClientError,
  isBackendConfigured,
  loginCustomer,
  logoutCustomer,
  verifyPersistedSession,
} from '../../services'
import { svcEase } from '../../styles/motion'
import { validateEmail, validateLoginPassword } from '../../utils/authValidation'

interface AdminLoginState {
  from?: string
}

/**
 * Dedicated Administrator Login page enforcing backend `role === 'admin'` verification.
 * Public registration and demo preview access are intentionally omitted.
 */
export function AdminLoginPage() {
  const prefersReducedMotion = Boolean(useReducedMotion())
  const location = useLocation()
  const navigate = useNavigate()
  const { isBackendAuthenticated, isSessionLoading, profile, establishBackendSession } =
    useAccount()

  const routeState = (location.state as AdminLoginState | null) ?? null
  const redirectTarget =
    routeState?.from && routeState.from.startsWith('/admin') && routeState.from !== '/admin/login'
      ? routeState.from
      : '/admin'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})
  const [authError, setAuthError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    document.title = 'Admin Sign In | Sakharkar Vision Care'
  }, [])

  if (!isSessionLoading && isBackendAuthenticated && profile.role === 'admin') {
    return <Navigate to={redirectTarget} replace />
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setAuthError(null)

    const nextErrors = {
      email: validateEmail(email),
      password: validateLoginPassword(password),
    }
    setErrors(nextErrors)

    if (nextErrors.email || nextErrors.password) {
      setAuthError('Enter a valid administrator email and password.')
      return
    }

    if (!isBackendConfigured()) {
      setAuthError(
        'Backend API URL (VITE_API_BASE_URL) is not configured. Admin login requires an active Flask server and MongoDB Atlas session.',
      )
      return
    }

    setIsSubmitting(true)
    try {
      const res = await loginCustomer({
        email: email.trim(),
        password,
      })

      if (res.user.role !== 'admin') {
        try {
          await logoutCustomer()
        } catch {
          // Ignore logout transport issue; session is not established for admin.
        }
        setAuthError(
          'Access denied: this portal is restricted to verified administrator accounts. Customers must sign in through the Customer Sign In page.',
        )
        return
      }

      const verifiedAdmin = await verifyPersistedSession()
      establishBackendSession(verifiedAdmin)
      navigate(redirectTarget, { replace: true })
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrors((prev) => ({ ...prev, ...err.fieldErrors }))
        setAuthError(err.message)
      } else {
        setAuthError('Unable to reach the authentication server.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-dvh flex-col justify-between bg-navy text-ivory">
      {/* Header */}
      <header className="border-b border-gold/20 px-5 py-4 sm:px-8">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-[var(--svc-radius-sm)] border border-gold/45 bg-navy-elevated">
              <svg viewBox="0 0 40 24" className="h-4 w-6 text-ivory" fill="none" aria-hidden="true">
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
            <div className="leading-none">
              <p className="font-display text-base font-semibold tracking-wide text-ivory">
                SAKHARKAR VISION CARE
              </p>
              <p className="mt-0.5 text-[10px] font-semibold tracking-[0.2em] text-gold uppercase">
                Administrator Console
              </p>
            </div>
          </Link>

          <Link
            to="/"
            className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-ivory/80 transition-colors hover:text-gold sm:text-sm"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Back to Storefront</span>
            <span className="sm:hidden">Storefront</span>
          </Link>
        </div>
      </header>

      {/* Main Card */}
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: svcEase }}
          className="w-full max-w-md"
        >
          <Card variant="elevated" padding="lg" className="space-y-6 border-gold/30 shadow-2xl">
            <div className="space-y-2 text-center">
              <Badge variant="navy" dot className="mx-auto">
                Role-Protected Access
              </Badge>
              <h1 className="font-display text-3xl font-semibold text-navy">
                Admin Sign In
              </h1>
              <p className="text-sm text-charcoal-muted">
                Authorized Sakharkar Vision Care administrators only. Create initial admins using
                `backend/scripts/create_admin.py`.
              </p>
            </div>

            {authError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-[var(--svc-radius-md)] border border-danger/35 bg-[var(--svc-danger-soft)] p-3.5 text-xs leading-relaxed text-danger sm:text-sm"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{authError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <Input
                label="Administrator Email"
                type="email"
                name="email"
                autoComplete="email"
                tone="light"
                placeholder="admin@sakharkarvisioncare.example"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }))
                }}
                error={errors.email}
                leftIcon={<Mail className="size-4" aria-hidden="true" />}
                required
              />

              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                name="password"
                autoComplete="current-password"
                tone="light"
                placeholder="Enter administrator password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }))
                }}
                error={errors.password}
                leftIcon={<Lock className="size-4" aria-hidden="true" />}
                rightElement={
                  <PasswordToggleButton
                    visible={showPassword}
                    onToggle={() => setShowPassword((prev) => !prev)}
                  />
                }
                required
              />

              <Button
                type="submit"
                variant="secondary"
                size="lg"
                fullWidth
                isLoading={isSubmitting}
                rightIcon={<ArrowRight className="size-4" aria-hidden="true" />}
              >
                {isSubmitting ? 'Verifying Role...' : 'Sign In to Admin Portal'}
              </Button>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ivory-border pt-4 text-xs text-charcoal-muted">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="size-3.5 text-teal" aria-hidden="true" />
                <span>httpOnly RBAC Cookie Auth</span>
              </span>
              <Link to="/login" className="font-semibold text-teal hover:underline">
                Customer Login →
              </Link>
            </div>
          </Card>
        </motion.div>
      </main>

      <footer className="border-t border-gold/15 py-4 text-center text-xs text-ivory/65">
        Sakharkar Vision Care · Administration Security Perimeter
      </footer>
    </div>
  )
}

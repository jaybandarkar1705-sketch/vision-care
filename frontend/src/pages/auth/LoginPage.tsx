import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Lock, Mail, UserCheck } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  AuthNoticeBanner,
  PasswordToggleButton,
} from '../../components/auth'
import type { AuthNotice } from '../../components/auth'
import { Button, Input } from '../../components/common'
import { useAccount } from '../../context'
import {
  ApiClientError,
  isBackendConfigured,
  loginCustomer,
  verifyPersistedSession,
} from '../../services'
import { svcEase } from '../../styles/motion'
import { validateEmail, validateLoginPassword } from '../../utils/authValidation'

const REMEMBER_EMAIL_KEY = 'svc_remember_email'

interface LoginErrors {
  email?: string
  password?: string
}

interface LoginLocationState {
  from?: string
  demoLoggedOut?: boolean
}

/**
 * Translucent crystal-glass Customer Login form rendered inside AuthLayout.
 */
export function LoginPage() {
  const prefersReducedMotion = Boolean(useReducedMotion())
  const location = useLocation()
  const navigate = useNavigate()
  const { isDemoAuthenticated, establishBackendSession, enterDemoMode } = useAccount()
  const routeState = (location.state as LoginLocationState | null) ?? null
  const redirectTarget =
    routeState?.from &&
    (routeState.from.startsWith('/account') || routeState.from.startsWith('/checkout'))
      ? routeState.from
      : '/account'

  const [email, setEmail] = useState(() => {
    try {
      return window.localStorage.getItem(REMEMBER_EMAIL_KEY) ?? ''
    } catch {
      return ''
    }
  })
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(() => {
    try {
      return Boolean(window.localStorage.getItem(REMEMBER_EMAIL_KEY))
    } catch {
      return false
    }
  })
  const [errors, setErrors] = useState<LoginErrors>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [notice, setNotice] = useState<AuthNotice | null>(() => {
    if (routeState?.from === '/checkout' && isBackendConfigured()) {
      return {
        tone: 'info',
        title: 'Sign In Required for Checkout',
        message: 'Sign in with your Sakharkar Vision Care customer account to place your order.',
      }
    }
    if (routeState?.from) {
      return {
        tone: 'info',
        title: 'Protected Customer Account',
        message: isBackendConfigured()
          ? 'Please sign in with your Sakharkar Vision Care account to continue.'
          : 'Sign in requires Stage 8 backend authentication. Use Demo Mode below to preview Customer Account pages without creating a server session.',
      }
    }
    if (routeState?.demoLoggedOut) {
      return {
        tone: 'validated',
        title: 'Exited Demo Account Preview',
        message:
          'Your browser demo session has closed. Live Flask account sign-out will connect in Stage 8.',
      }
    }
    return null
  })
  const submitTimerRef = useRef<number | null>(null)

  const handleOpenDemoAccount = () => {
    if (!isDemoAuthenticated) {
      enterDemoMode()
    }
    navigate(redirectTarget, { replace: true })
  }

  useEffect(() => {
    return () => {
      if (submitTimerRef.current !== null) {
        window.clearTimeout(submitTimerRef.current)
      }
    }
  }, [])

  const validateAll = (): LoginErrors => ({
    email: validateEmail(email),
    password: validateLoginPassword(password),
  })

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isSubmitting) return
    setNotice(null)

    const nextErrors = validateAll()
    setErrors(nextErrors)

    if (nextErrors.email || nextErrors.password) {
      setNotice({
        tone: 'error',
        title: 'Check Required Fields',
        message: 'Please correct the highlighted fields before signing in.',
      })
      return
    }

    // Store only the non-sensitive email preference if opted in; never store passwords.
    try {
      if (rememberMe) {
        window.localStorage.setItem(REMEMBER_EMAIL_KEY, email.trim())
      } else {
        window.localStorage.removeItem(REMEMBER_EMAIL_KEY)
      }
    } catch {
      // Ignore storage access restrictions gracefully.
    }

    if (isBackendConfigured()) {
      setIsSubmitting(true)
      try {
        await loginCustomer({
          email: email.trim(),
          password,
        })
        const verifiedUser = await verifyPersistedSession()
        establishBackendSession(verifiedUser)
        navigate(redirectTarget, { replace: true })
      } catch (err) {
        if (err instanceof ApiClientError) {
          setErrors((prev) => ({ ...prev, ...err.fieldErrors }))
          setNotice({
            tone: 'error',
            title: err.status === 401 ? 'Sign In Failed' : 'Authentication Error',
            message: err.message,
          })
        } else {
          setNotice({
            tone: 'error',
            title: 'Connection Error',
            message: 'Unable to sign in because the backend request failed.',
          })
        }
      } finally {
        setIsSubmitting(false)
      }
      return
    }

    setIsSubmitting(true)
    submitTimerRef.current = window.setTimeout(() => {
      setIsSubmitting(false)
      setNotice({
        tone: 'info',
        title: 'Backend API URL Not Configured',
        message:
          'Set VITE_API_BASE_URL in frontend/.env and start the Flask server to sign in cleanly, or choose Demo Mode preview below.',
      })
    }, 350)
  }

  return (
    <div className="space-y-5">
      <AuthNoticeBanner notice={notice} onDismiss={() => setNotice(null)} />

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, delay: 0.04, ease: svcEase }}
        >
          <Input
            label="Email Address"
            type="email"
            name="email"
            autoComplete="email"
            tone="crystal"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }))
            }}
            onBlur={() => setErrors((prev) => ({ ...prev, email: validateEmail(email) }))}
            error={errors.email}
            leftIcon={<Mail className="size-4" />}
            required
          />
        </motion.div>

        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, delay: 0.09, ease: svcEase }}
        >
          <Input
            label="Password"
            type={showPassword ? 'text' : 'password'}
            name="password"
            autoComplete="current-password"
            tone="crystal"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
              if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }))
            }}
            onBlur={() =>
              setErrors((prev) => ({ ...prev, password: validateLoginPassword(password) }))
            }
            error={errors.password}
            leftIcon={<Lock className="size-4" />}
            rightElement={
              <PasswordToggleButton
                visible={showPassword}
                onToggle={() => setShowPassword((prev) => !prev)}
              />
            }
            required
          />
        </motion.div>

        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, delay: 0.14, ease: svcEase }}
          className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs sm:text-sm"
        >
          <label className="inline-flex cursor-pointer items-center gap-2 text-ivory/85 select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="size-4 cursor-pointer rounded border-ivory/40 bg-ivory/10 accent-teal focus-visible:outline-2 focus-visible:outline-gold"
            />
            <span>Remember my email</span>
          </label>

          <Link
            to="/forgot-password"
            className="font-medium text-gold transition-colors hover:text-ivory focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          >
            Forgot password?
          </Link>
        </motion.div>

        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, delay: 0.18, ease: svcEase }}
          whileHover={prefersReducedMotion || isSubmitting ? undefined : { y: -1.5 }}
          whileTap={prefersReducedMotion || isSubmitting ? undefined : { scale: 0.988 }}
        >
          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            isLoading={isSubmitting}
            rightIcon={<ArrowRight className="size-4" />}
            className="border border-ivory/25 shadow-[0_12px_30px_-6px_rgba(45,140,135,0.6),inset_0_1px_0_rgba(247,245,240,0.3)] hover:shadow-[0_16px_36px_-6px_rgba(45,140,135,0.82),inset_0_1px_0_rgba(247,245,240,0.4)]"
          >
            {isSubmitting ? 'Validating...' : 'Sign In'}
          </Button>
        </motion.div>
      </form>

      <div className="space-y-2 rounded-[var(--svc-radius-md)] border border-gold/30 bg-ivory/8 p-3.5 text-center backdrop-blur-sm">
        <Button
          type="button"
          variant="outline"
          size="md"
          fullWidth
          leftIcon={<UserCheck className="size-4 text-gold" aria-hidden="true" />}
          onClick={handleOpenDemoAccount}
          className="border-gold/45 bg-navy/35 text-ivory hover:border-gold hover:bg-navy/55"
        >
          {isDemoAuthenticated
            ? 'Continue to Customer Account (Demo)'
            : 'Preview Customer Account (Demo Mode)'}
        </Button>
        <p className="text-[11px] leading-relaxed text-ivory/70">
          Explicit UI preview only — does not verify credentials or issue a backend session.
        </p>
      </div>

      <p className="text-center text-xs text-ivory/80 sm:text-sm">
        New to Sakharkar Vision Care?{' '}
        <Link
          to="/signup"
          className="font-semibold text-gold transition-colors hover:text-ivory focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
        >
          Create Account
        </Link>
      </p>
    </div>
  )
}

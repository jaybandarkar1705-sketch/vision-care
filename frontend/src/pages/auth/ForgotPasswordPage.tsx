import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowLeft, ArrowRight, Mail } from 'lucide-react'
import { Link } from 'react-router-dom'
import { AuthNoticeBanner } from '../../components/auth'
import type { AuthNotice } from '../../components/auth'
import { Button, Input } from '../../components/common'
import { ApiClientError, isBackendConfigured, requestPasswordReset } from '../../services'
import { validateEmail } from '../../utils/authValidation'

/**
 * Glassmorphic Forgot Password form rendered inside AuthLayout.
 */
export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | undefined>(undefined)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [notice, setNotice] = useState<AuthNotice | null>(null)
  const submitTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (submitTimerRef.current !== null) {
        window.clearTimeout(submitTimerRef.current)
      }
    }
  }, [])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setNotice(null)

    const nextError = validateEmail(email)
    setError(nextError)

    if (nextError) {
      setNotice({
        tone: 'error',
        title: 'Invalid Email Address',
        message: 'Enter a valid email address before requesting a reset link.',
      })
      return
    }

    const validatedAddress = email.trim()

    if (isBackendConfigured()) {
      setIsSubmitting(true)
      try {
        const res = await requestPasswordReset(validatedAddress)
        setNotice({
          tone: 'validated',
          title: 'Reset Request Recorded',
          message: res.message,
        })
      } catch (err) {
        setNotice({
          tone: 'error',
          title: 'Request Failed',
          message:
            err instanceof ApiClientError
              ? err.message
              : 'Unable to submit reset request right now.',
        })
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
        message: `Validated "${validatedAddress}". Configure VITE_API_BASE_URL and connect transactional email on the Flask backend to send reset links.`,
      })
    }, 350)
  }

  return (
    <div className="space-y-5">
      <AuthNoticeBanner notice={notice} onDismiss={() => setNotice(null)} />

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <Input
          label="Email Address"
          type="email"
          name="email"
          autoComplete="email"
          tone="dark"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value)
            if (error) setError(undefined)
          }}
          onBlur={() => setError(validateEmail(email))}
          error={error}
          leftIcon={<Mail className="size-4" />}
          hint="Password recovery delivery will connect to the Stage 8 backend."
          required
        />

        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          isLoading={isSubmitting}
          rightIcon={<ArrowRight className="size-4" />}
        >
          {isSubmitting ? 'Validating...' : 'Send Reset Link'}
        </Button>
      </form>

      <div className="border-t border-ivory/15 pt-4 text-center">
        <Link
          to="/login"
          className="inline-flex items-center gap-2 text-xs font-semibold text-gold transition-colors hover:text-ivory focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold sm:text-sm"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          <span>Back to Login</span>
        </Link>
      </div>
    </div>
  )
}

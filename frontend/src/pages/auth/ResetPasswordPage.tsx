import { useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowLeft, ArrowRight, KeyRound, Lock } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  AuthNoticeBanner,
  PasswordStrengthMeter,
  PasswordToggleButton,
} from '../../components/auth'
import type { AuthNotice } from '../../components/auth'
import { Button, Input } from '../../components/common'
import { ApiClientError, isBackendConfigured, resetPassword } from '../../services'
import {
  validateConfirmPassword,
  validateSignupPassword,
} from '../../utils/authValidation'

interface ResetErrors {
  token?: string
  password?: string
  confirmPassword?: string
}

/**
 * Glassmorphic Reset Password form matching Stage 4 styling and connected to `/api/auth/reset-password`.
 */
export function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const [token, setToken] = useState(() => searchParams.get('token') ?? '')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [errors, setErrors] = useState<ResetErrors>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [notice, setNotice] = useState<AuthNotice | null>(null)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setNotice(null)

    const nextErrors: ResetErrors = {
      token: token.trim() ? undefined : 'Reset token is required.',
      password: validateSignupPassword(password),
      confirmPassword: validateConfirmPassword(password, confirmPassword),
    }
    setErrors(nextErrors)

    if (nextErrors.token || nextErrors.password || nextErrors.confirmPassword) {
      setNotice({
        tone: 'error',
        title: 'Incomplete Reset Form',
        message: 'Provide a valid token and matching strong password.',
      })
      return
    }

    if (!isBackendConfigured()) {
      setNotice({
        tone: 'info',
        title: 'Backend API URL Not Configured',
        message:
          'Configure VITE_API_BASE_URL and connect the Flask backend to complete password resets.',
      })
      return
    }

    setIsSubmitting(true)
    try {
      const res = await resetPassword({
        token: token.trim(),
        password,
        confirmPassword,
      })
      setNotice({
        tone: 'validated',
        title: 'Password Updated',
        message: res.message,
      })
      setPassword('')
      setConfirmPassword('')
    } catch (err) {
      setNotice({
        tone: 'error',
        title: 'Reset Failed',
        message:
          err instanceof ApiClientError
            ? err.message
            : 'Unable to reset password right now.',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="space-y-5">
      <AuthNoticeBanner notice={notice} onDismiss={() => setNotice(null)} />

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Input
          label="Reset Token"
          type="text"
          name="token"
          tone="crystal"
          placeholder="Paste your reset token"
          value={token}
          onChange={(e) => {
            setToken(e.target.value)
            if (errors.token) setErrors((prev) => ({ ...prev, token: undefined }))
          }}
          error={errors.token}
          leftIcon={<KeyRound className="size-4" />}
          required
        />

        <div className="space-y-2.5">
          <Input
            label="New Password"
            type={showPassword ? 'text' : 'password'}
            name="password"
            autoComplete="new-password"
            tone="crystal"
            placeholder="Create a strong new password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
              if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }))
            }}
            onBlur={() =>
              setErrors((prev) => ({ ...prev, password: validateSignupPassword(password) }))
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
          <PasswordStrengthMeter password={password} />
        </div>

        <Input
          label="Confirm New Password"
          type={showConfirm ? 'text' : 'password'}
          name="confirmPassword"
          autoComplete="new-password"
          tone="crystal"
          placeholder="Re-enter your new password"
          value={confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value)
            if (errors.confirmPassword) {
              setErrors((prev) => ({ ...prev, confirmPassword: undefined }))
            }
          }}
          onBlur={() =>
            setErrors((prev) => ({
              ...prev,
              confirmPassword: validateConfirmPassword(password, confirmPassword),
            }))
          }
          error={errors.confirmPassword}
          leftIcon={<Lock className="size-4" />}
          rightElement={
            <PasswordToggleButton
              visible={showConfirm}
              onToggle={() => setShowConfirm((prev) => !prev)}
              label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
            />
          }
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
          {isSubmitting ? 'Updating Password...' : 'Reset Password'}
        </Button>
      </form>

      <div className="border-t border-ivory/15 pt-4 text-center">
        <Link
          to="/login"
          className="inline-flex items-center gap-2 text-xs font-semibold text-gold transition-colors hover:text-ivory sm:text-sm"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          <span>Back to Login</span>
        </Link>
      </div>
    </div>
  )
}

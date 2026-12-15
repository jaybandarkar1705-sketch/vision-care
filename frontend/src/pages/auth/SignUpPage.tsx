import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowRight, Lock, Mail, Phone, User } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AuthNoticeBanner,
  PasswordStrengthMeter,
  PasswordToggleButton,
} from '../../components/auth'
import type { AuthNotice } from '../../components/auth'
import { Button, Input } from '../../components/common'
import { useAccount } from '../../context'
import {
  ApiClientError,
  isBackendConfigured,
  registerCustomer,
  verifyPersistedSession,
} from '../../services'
import {
  validateConfirmPassword,
  validateEmail,
  validateFullName,
  validatePhoneNumber,
  validateSignupPassword,
} from '../../utils/authValidation'

interface SignUpErrors {
  fullName?: string
  email?: string
  phone?: string
  password?: string
  confirmPassword?: string
  terms?: string
}

/**
 * Glassmorphic Customer Registration form rendered inside AuthLayout.
 */
export function SignUpPage() {
  const navigate = useNavigate()
  const { establishBackendSession } = useAccount()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [errors, setErrors] = useState<SignUpErrors>({})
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

  const validateAll = (): SignUpErrors => ({
    fullName: validateFullName(fullName),
    email: validateEmail(email),
    phone: validatePhoneNumber(phone),
    password: validateSignupPassword(password),
    confirmPassword: validateConfirmPassword(password, confirmPassword),
    terms: acceptedTerms ? undefined : 'You must agree to the Terms and Conditions.',
  })

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isSubmitting) return
    setNotice(null)

    const nextErrors = validateAll()
    setErrors(nextErrors)

    if (Object.values(nextErrors).some(Boolean)) {
      setNotice({
        tone: 'error',
        title: 'Registration Incomplete',
        message: 'Please review the highlighted fields and password requirements.',
      })
      return
    }

    if (isBackendConfigured()) {
      setIsSubmitting(true)
      try {
        await registerCustomer({
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password,
          confirmPassword,
        })
        const verifiedUser = await verifyPersistedSession()
        establishBackendSession(verifiedUser)
        navigate('/account', { replace: true })
      } catch (err) {
        if (err instanceof ApiClientError) {
          setErrors((prev) => ({ ...prev, ...err.fieldErrors }))
          setNotice({
            tone: 'error',
            title: err.status === 409 ? 'Email Already Registered' : 'Registration Failed',
            message: err.message,
          })
        } else {
          setNotice({
            tone: 'error',
            title: 'Connection Error',
            message: 'Unable to create your account because the backend request failed.',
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
          'Client validation passed cleanly. Configure VITE_API_BASE_URL and run the Flask backend to persist new customer accounts.',
      })
    }, 350)
  }

  return (
    <div className="space-y-5">
      <AuthNoticeBanner notice={notice} onDismiss={() => setNotice(null)} />

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Input
          label="Full Name"
          type="text"
          name="fullName"
          autoComplete="name"
          tone="dark"
          placeholder="Aarav Sakharkar"
          value={fullName}
          onChange={(e) => {
            setFullName(e.target.value)
            if (errors.fullName) setErrors((prev) => ({ ...prev, fullName: undefined }))
          }}
          onBlur={() =>
            setErrors((prev) => ({ ...prev, fullName: validateFullName(fullName) }))
          }
          error={errors.fullName}
          leftIcon={<User className="size-4" />}
          required
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
              if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }))
            }}
            onBlur={() => setErrors((prev) => ({ ...prev, email: validateEmail(email) }))}
            error={errors.email}
            leftIcon={<Mail className="size-4" />}
            required
          />

          <Input
            label="Phone Number"
            type="tel"
            name="phone"
            autoComplete="tel"
            tone="dark"
            placeholder="+91 98765 43210"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value)
              if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }))
            }}
            onBlur={() =>
              setErrors((prev) => ({ ...prev, phone: validatePhoneNumber(phone) }))
            }
            error={errors.phone}
            leftIcon={<Phone className="size-4" />}
            required
          />
        </div>

        <div className="space-y-2.5">
          <Input
            label="Password"
            type={showPassword ? 'text' : 'password'}
            name="password"
            autoComplete="new-password"
            tone="dark"
            placeholder="Create a strong password"
            value={password}
            onChange={(e) => {
              const nextVal = e.target.value
              setPassword(nextVal)
              if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }))
              if (confirmPassword) {
                setErrors((prev) => ({
                  ...prev,
                  confirmPassword: validateConfirmPassword(nextVal, confirmPassword),
                }))
              }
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
          label="Confirm Password"
          type={showConfirmPassword ? 'text' : 'password'}
          name="confirmPassword"
          autoComplete="new-password"
          tone="dark"
          placeholder="Re-enter your password"
          value={confirmPassword}
          onChange={(e) => {
            const nextConfirm = e.target.value
            setConfirmPassword(nextConfirm)
            if (errors.confirmPassword) {
              setErrors((prev) => ({
                ...prev,
                confirmPassword: validateConfirmPassword(password, nextConfirm),
              }))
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
              visible={showConfirmPassword}
              onToggle={() => setShowConfirmPassword((prev) => !prev)}
              label={
                showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
              }
            />
          }
          required
        />

        <div className="space-y-1.5 pt-0.5">
          <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-ivory/80 select-none">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => {
                setAcceptedTerms(e.target.checked)
                if (e.target.checked && errors.terms) {
                  setErrors((prev) => ({ ...prev, terms: undefined }))
                }
              }}
              className="mt-0.5 size-4 shrink-0 cursor-pointer rounded border-ivory/35 bg-navy accent-teal focus-visible:outline-2 focus-visible:outline-gold"
            />
            <span>
              I accept the{' '}
              <span className="font-medium text-gold">Terms and Conditions</span> and{' '}
              <span className="font-medium text-gold">Privacy Policy</span> of Sakharkar
              Vision Care.
            </span>
          </label>
          {errors.terms && (
            <p role="alert" className="text-xs font-medium text-[#F3B6B6]">
              {errors.terms}
            </p>
          )}
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          isLoading={isSubmitting}
          rightIcon={<ArrowRight className="size-4" />}
        >
          {isSubmitting ? 'Validating...' : 'Create Account'}
        </Button>
      </form>

      <p className="text-center text-xs text-ivory/75 sm:text-sm">
        Already have an account?{' '}
        <Link
          to="/login"
          className="font-semibold text-gold transition-colors hover:text-ivory focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
        >
          Sign In
        </Link>
      </p>
    </div>
  )
}

import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { AlertCircle, CheckCircle2, Info, Mail, Pencil, Phone, User } from 'lucide-react'
import { Badge, Button, Card, Input } from '../../components/common'
import { useAccount } from '../../context'
import { ApiClientError } from '../../services'
import { svcEase } from '../../styles/motion'
import {
  validateEmail,
  validateFullName,
  validatePhoneNumber,
} from '../../utils/authValidation'

interface ProfileErrors {
  fullName?: string
  email?: string
  phone?: string
}

/**
 * Customer Profile view and editor with client-side validation and explicit Demo Profile labeling.
 */
export function AccountProfilePage() {
  const prefersReducedMotion = Boolean(useReducedMotion())
  const { profile, isBackendAuthenticated, updateProfile } = useAccount()

  const [isEditing, setIsEditing] = useState(false)
  const [fullName, setFullName] = useState(profile.fullName)
  const [email, setEmail] = useState(profile.email)
  const [phone, setPhone] = useState(profile.phone)
  const [errors, setErrors] = useState<ProfileErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [savedNotice, setSavedNotice] = useState<string | null>(null)

  useEffect(() => {
    document.title = 'My Profile | Sakharkar Vision Care'
  }, [])

  const startEditing = () => {
    setFullName(profile.fullName)
    setEmail(profile.email)
    setPhone(profile.phone)
    setErrors({})
    setSubmitError(null)
    setSavedNotice(null)
    setIsEditing(true)
  }

  const handleCancel = () => {
    setFullName(profile.fullName)
    setEmail(profile.email)
    setPhone(profile.phone)
    setErrors({})
    setSubmitError(null)
    setIsEditing(false)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitError(null)

    const nextErrors: ProfileErrors = {
      fullName: validateFullName(fullName),
      email: validateEmail(email),
      phone: validatePhoneNumber(phone),
    }

    if (nextErrors.fullName || nextErrors.email || nextErrors.phone) {
      setErrors(nextErrors)
      return
    }

    setIsSaving(true)
    try {
      await updateProfile({ fullName, email, phone })
      setErrors({})
      setIsEditing(false)
      setSavedNotice(
        isBackendAuthenticated
          ? 'Customer profile updated in MongoDB.'
          : 'Demo profile details saved in local browser storage.',
      )
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrors((prev) => ({ ...prev, ...err.fieldErrors }))
        setSubmitError(err.message)
      } else {
        setSubmitError('Unable to update your profile right now.')
      }
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: svcEase }}
      className="space-y-6"
    >
      {!isBackendAuthenticated && (
        <Card variant="outlined" padding="md" className="border-gold/45 bg-ivory-pure">
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 size-5 shrink-0 text-gold" aria-hidden="true" />
            <div className="space-y-1 text-xs leading-relaxed sm:text-sm">
              <p className="font-semibold text-navy">Demo Profile vs. Verified Customer Account</p>
              <p className="text-charcoal-muted">
                Changes made here update a local browser demo profile (`svc_demo_profile`) so you
                can test validation and UI workflows. No passwords or server credentials are stored
                here.
              </p>
            </div>
          </div>
        </Card>
      )}

      {submitError && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-[var(--svc-radius-md)] border border-danger/35 bg-[var(--svc-danger-soft)] px-4 py-3 text-sm font-medium text-danger"
        >
          <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
          <span>{submitError}</span>
        </div>
      )}

      {savedNotice && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2.5 rounded-[var(--svc-radius-md)] border border-teal/35 bg-teal/10 px-4 py-3 text-sm font-medium text-navy"
        >
          <CheckCircle2 className="size-4 shrink-0 text-teal" aria-hidden="true" />
          <span>{savedNotice}</span>
        </div>
      )}

      <Card variant="elevated" padding="lg" className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ivory-border pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-2xl font-semibold text-navy">Personal Details</h2>
              <Badge variant={isBackendAuthenticated ? 'teal' : 'gold'}>
                {isBackendAuthenticated ? 'Account Active' : 'Demo Data'}
              </Badge>
            </div>
            <p className="text-sm text-charcoal-muted">
              Manage your contact details used across demo checkout prefill.
            </p>
          </div>

          {!isEditing && (
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Pencil className="size-4" aria-hidden="true" />}
              onClick={startEditing}
            >
              Edit Profile
            </Button>
          )}
        </div>

        {!isEditing ? (
          <dl className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory/60 p-4">
              <dt className="flex items-center gap-2 text-xs font-semibold tracking-wider text-charcoal-muted uppercase">
                <User className="size-3.5 text-teal" aria-hidden="true" />
                <span>Full Name</span>
              </dt>
              <dd className="mt-1.5 text-base font-medium text-navy">{profile.fullName}</dd>
            </div>

            <div className="rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory/60 p-4">
              <dt className="flex items-center gap-2 text-xs font-semibold tracking-wider text-charcoal-muted uppercase">
                <Phone className="size-3.5 text-teal" aria-hidden="true" />
                <span>Phone Number</span>
              </dt>
              <dd className="mt-1.5 text-base font-medium text-navy">{profile.phone}</dd>
            </div>

            <div className="rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory/60 p-4 sm:col-span-2">
              <dt className="flex items-center gap-2 text-xs font-semibold tracking-wider text-charcoal-muted uppercase">
                <Mail className="size-3.5 text-teal" aria-hidden="true" />
                <span>Email Address</span>
              </dt>
              <dd className="mt-1.5 text-base font-medium text-navy">{profile.email}</dd>
            </div>
          </dl>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Full Name"
                tone="light"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value)
                  if (errors.fullName) setErrors((prev) => ({ ...prev, fullName: undefined }))
                }}
                leftIcon={<User className="size-4" aria-hidden="true" />}
                error={errors.fullName}
                required
              />

              <Input
                label="Phone Number"
                tone="light"
                type="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value)
                  if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }))
                }}
                leftIcon={<Phone className="size-4" aria-hidden="true" />}
                hint="10-digit Indian mobile number (with optional +91)"
                error={errors.phone}
                required
              />
            </div>

            <Input
              label="Email Address"
              tone="light"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }))
              }}
              leftIcon={<Mail className="size-4" aria-hidden="true" />}
              error={errors.email}
              required
            />

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-ivory-border pt-4">
              <Button type="button" variant="outline" size="md" onClick={handleCancel}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="md" isLoading={isSaving}>
                {isSaving ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </form>
        )}
      </Card>
    </motion.div>
  )
}

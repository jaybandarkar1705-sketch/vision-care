export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4
  label: 'Weak' | 'Fair' | 'Good' | 'Strong'
  checks: {
    minLength: boolean
    hasUpper: boolean
    hasLower: boolean
    hasNumber: boolean
    hasSpecial: boolean
  }
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function validateEmail(value: string): string | undefined {
  const trimmed = value.trim()
  if (!trimmed) return 'Email address is required.'
  if (!EMAIL_PATTERN.test(trimmed)) return 'Please enter a valid email address.'
  return undefined
}

export function validateFullName(value: string): string | undefined {
  const trimmed = value.trim()
  if (!trimmed) return 'Full name is required.'
  if (trimmed.length < 2) return 'Full name must be at least 2 characters.'
  if (!/^[a-zA-Z\s.'-]+$/.test(trimmed)) {
    return 'Full name can only contain letters, spaces, periods, hyphens, or apostrophes.'
  }
  return undefined
}

export function validatePhoneNumber(value: string): string | undefined {
  const trimmed = value.trim()
  if (!trimmed) return 'Phone number is required.'
  if (!/^[+\d\s()-]+$/.test(trimmed)) {
    return 'Phone number contains invalid characters.'
  }
  const digits = trimmed.replace(/\D/g, '')
  if (digits.length < 10 || digits.length > 15) {
    return 'Please enter a valid phone number (10–15 digits).'
  }
  return undefined
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const checks = {
    minLength: password.length >= 8,
    hasUpper: /[A-Z]/.test(password),
    hasLower: /[a-z]/.test(password),
    hasNumber: /\d/.test(password),
    hasSpecial: /[^A-Za-z0-9]/.test(password),
  }

  const passedCount = Object.values(checks).filter(Boolean).length

  if (!password || passedCount <= 1) {
    return { score: password ? 1 : 0, label: 'Weak', checks }
  }
  if (passedCount <= 3 || !checks.minLength) {
    return { score: 2, label: 'Fair', checks }
  }
  if (passedCount === 4) {
    return { score: 3, label: 'Good', checks }
  }
  return { score: 4, label: 'Strong', checks }
}

export function validateLoginPassword(password: string): string | undefined {
  if (!password) return 'Password is required.'
  if (password.length < 6) return 'Password must be at least 6 characters.'
  return undefined
}

export function validateSignupPassword(password: string): string | undefined {
  if (!password) return 'Password is required.'
  const { checks } = evaluatePasswordStrength(password)
  if (!checks.minLength) return 'Password must be at least 8 characters.'
  if (!checks.hasUpper || !checks.hasLower) {
    return 'Include both uppercase and lowercase letters.'
  }
  if (!checks.hasNumber) return 'Include at least one number.'
  if (!checks.hasSpecial) return 'Include at least one special character (e.g. !@#$).'
  return undefined
}

export function validateConfirmPassword(
  password: string,
  confirmPassword: string,
): string | undefined {
  if (!confirmPassword) return 'Please confirm your password.'
  if (password !== confirmPassword) return 'Passwords do not match.'
  return undefined
}

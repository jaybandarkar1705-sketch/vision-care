import { Check, Circle } from 'lucide-react'
import { cn } from '../../utils/cn'
import { evaluatePasswordStrength } from '../../utils/authValidation'

export interface PasswordStrengthMeterProps {
  password: string
}

const SCORE_COLORS: Record<number, string> = {
  0: 'bg-ivory/15',
  1: 'bg-danger',
  2: 'bg-gold',
  3: 'bg-gold',
  4: 'bg-teal',
}

const LABEL_COLORS: Record<number, string> = {
  0: 'text-ivory/60',
  1: 'text-[#F3B6B6]',
  2: 'text-gold',
  3: 'text-gold',
  4: 'text-[#6CD4CE]',
}

/**
 * Visual password strength indicator using strictly Sakharkar Vision Care brand tones.
 */
export function PasswordStrengthMeter({ password }: PasswordStrengthMeterProps) {
  if (!password) return null

  const { score, label, checks } = evaluatePasswordStrength(password)

  const requirements = [
    { ok: checks.minLength, label: '8+ characters' },
    { ok: checks.hasUpper && checks.hasLower, label: 'Upper & lowercase' },
    { ok: checks.hasNumber, label: 'Number' },
    { ok: checks.hasSpecial, label: 'Symbol' },
  ]

  return (
    <div className="space-y-2 rounded-[var(--svc-radius-sm)] border border-ivory/12 bg-navy/55 p-3">
      <div className="flex items-center justify-between text-xs">
        <span className="text-ivory/75">Password strength</span>
        <span className={cn('font-semibold', LABEL_COLORS[score])}>{label}</span>
      </div>

      <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((step) => (
          <div
            key={step}
            className={cn(
              'h-1.5 rounded-full transition-colors duration-300',
              score >= step ? SCORE_COLORS[score] : 'bg-ivory/15',
            )}
          />
        ))}
      </div>

      <ul className="grid grid-cols-2 gap-1.5 pt-0.5 text-[11px]">
        {requirements.map((req) => (
          <li
            key={req.label}
            className={cn(
              'flex items-center gap-1.5 transition-colors',
              req.ok ? 'text-[#6CD4CE]' : 'text-ivory/60',
            )}
          >
            {req.ok ? (
              <Check className="size-3 shrink-0" aria-hidden="true" />
            ) : (
              <Circle className="size-2.5 shrink-0 opacity-60" aria-hidden="true" />
            )}
            <span>{req.label}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

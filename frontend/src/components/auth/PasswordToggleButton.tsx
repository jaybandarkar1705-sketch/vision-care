import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Eye, EyeOff } from 'lucide-react'
import { svcTransitionFast } from '../../styles/motion'

export interface PasswordToggleButtonProps {
  visible: boolean
  onToggle: () => void
  label?: string
}

/**
 * Animated password visibility toggle button for auth inputs.
 */
export function PasswordToggleButton({
  visible,
  onToggle,
  label,
}: PasswordToggleButtonProps) {
  const prefersReducedMotion = Boolean(useReducedMotion())
  const ariaLabel = label ?? (visible ? 'Hide password' : 'Show password')

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={ariaLabel}
      aria-pressed={visible}
      className="inline-flex size-7 cursor-pointer items-center justify-center rounded-[var(--svc-radius-xs)] text-ivory/70 transition-colors hover:bg-ivory/10 hover:text-gold focus-visible:outline-2 focus-visible:outline-gold"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={visible ? 'eye-off' : 'eye'}
          initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.8, rotate: -10 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.8, rotate: 10 }}
          transition={svcTransitionFast}
          className="inline-flex items-center justify-center"
        >
          {visible ? (
            <EyeOff className="size-4" aria-hidden="true" />
          ) : (
            <Eye className="size-4" aria-hidden="true" />
          )}
        </motion.span>
      </AnimatePresence>
    </button>
  )
}

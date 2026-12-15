import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { svcTransitionFast } from '../../styles/motion'
import { cn } from '../../utils/cn'

export type AuthNoticeTone = 'validated' | 'info' | 'error'

export interface AuthNotice {
  tone: AuthNoticeTone
  title: string
  message: string
}

export interface AuthNoticeBannerProps {
  notice: AuthNotice | null
  onDismiss?: () => void
}

const TONE_STYLES: Record<AuthNoticeTone, string> = {
  validated: 'border-teal/55 bg-teal/15 text-ivory',
  info: 'border-gold/50 bg-gold/12 text-ivory',
  error: 'border-danger/60 bg-danger/20 text-[#FAD4D4]',
}

/**
 * Accessible animated feedback banner for validation, OAuth, and backend-pending states.
 */
export function AuthNoticeBanner({ notice, onDismiss }: AuthNoticeBannerProps) {
  const prefersReducedMotion = Boolean(useReducedMotion())

  return (
    <AnimatePresence>
      {notice && (
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
          transition={svcTransitionFast}
          role={notice.tone === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={cn(
            'flex items-start gap-3 rounded-[var(--svc-radius-md)] border p-3.5 text-xs leading-relaxed backdrop-blur-sm sm:text-sm',
            TONE_STYLES[notice.tone],
          )}
        >
          <span className="mt-0.5 shrink-0" aria-hidden="true">
            {notice.tone === 'validated' && <CheckCircle2 className="size-4 text-[#6CD4CE]" />}
            {notice.tone === 'info' && <Info className="size-4 text-gold" />}
            {notice.tone === 'error' && <AlertCircle className="size-4 text-[#F3B6B6]" />}
          </span>

          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="font-semibold text-ivory">{notice.title}</p>
            <p className="text-ivory/80">{notice.message}</p>
          </div>

          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss notice"
              className="shrink-0 cursor-pointer rounded p-1 text-ivory/70 hover:text-ivory"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

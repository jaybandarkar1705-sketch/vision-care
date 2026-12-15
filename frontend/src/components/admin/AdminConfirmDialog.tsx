import { useEffect } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { AlertTriangle, X } from 'lucide-react'
import { svcEase } from '../../styles/motion'
import { Button } from '../common'

export interface AdminConfirmDialogProps {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'danger' | 'primary'
  isLoading?: boolean
  onConfirm: () => void
  onCancel: () => void
}

/**
 * Accessible confirmation dialog for destructive or high-impact admin operations.
 */
export function AdminConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'primary',
  isLoading = false,
  onConfirm,
  onCancel,
}: AdminConfirmDialogProps) {
  const prefersReducedMotion = Boolean(useReducedMotion())

  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isLoading) {
        onCancel()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, isLoading, onCancel])

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !isLoading && onCancel()}
            className="fixed inset-0 bg-navy/60 backdrop-blur-xs"
            aria-hidden="true"
          />

          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2, ease: svcEase }}
            className="relative z-10 w-full max-w-md rounded-[var(--svc-radius-lg)] border border-ivory-border bg-ivory-pure p-6 shadow-[var(--svc-shadow-lg)]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span
                  className={`flex size-10 shrink-0 items-center justify-center rounded-full ${
                    tone === 'danger'
                      ? 'bg-[var(--svc-danger-soft)] text-danger'
                      : 'bg-[var(--svc-gold-soft)] text-[#8A6B36]'
                  }`}
                >
                  <AlertTriangle className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 id="admin-confirm-title" className="font-display text-xl font-semibold text-navy">
                    {title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-charcoal-muted">
                    {description}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isLoading}
                onClick={onCancel}
                aria-label="Close confirmation"
                className="cursor-pointer rounded p-1 text-charcoal-muted hover:text-navy"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-2.5 border-t border-ivory-border pt-4">
              <Button variant="outline" size="sm" disabled={isLoading} onClick={onCancel}>
                {cancelLabel}
              </Button>
              <Button
                variant={tone === 'danger' ? 'secondary' : 'primary'}
                size="sm"
                isLoading={isLoading}
                onClick={onConfirm}
                className={tone === 'danger' ? 'bg-danger text-ivory hover:opacity-90' : undefined}
              >
                {confirmLabel}
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}

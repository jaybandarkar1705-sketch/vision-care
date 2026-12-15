import type { ReactNode } from 'react'
import { MotionConfig } from 'framer-motion'
import { cn } from '../../utils/cn'

export interface AppShellProps {
  header?: ReactNode
  footer?: ReactNode
  className?: string
  children: ReactNode
}

/**
 * Root responsive page shell enforcing global reduced-motion support and full-height flex layout.
 */
export function AppShell({ header, footer, className, children }: AppShellProps) {
  return (
    <MotionConfig reducedMotion="user">
      <div className={cn('flex min-h-dvh flex-col bg-ivory text-charcoal', className)}>
        {header}
        <main className="flex-1">{children}</main>
        {footer}
      </div>
    </MotionConfig>
  )
}

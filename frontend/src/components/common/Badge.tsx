import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '../../utils/cn'

export type BadgeVariant =
  | 'teal'
  | 'navy'
  | 'gold'
  | 'ivory'
  | 'charcoal'
  | 'outline'
  | 'danger'
export type BadgeSize = 'sm' | 'md'

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant
  size?: BadgeSize
  dot?: boolean
  icon?: ReactNode
  children: ReactNode
}

const variantClasses: Record<BadgeVariant, string> = {
  teal: 'bg-[var(--svc-teal-soft)] text-teal-hover border border-teal/25',
  navy: 'bg-navy text-ivory border border-navy',
  gold: 'bg-[var(--svc-gold-soft)] text-[#8A6B36] border border-gold/40',
  ivory: 'bg-ivory-pure text-navy border border-ivory-border',
  charcoal: 'bg-charcoal text-ivory border border-charcoal',
  outline: 'bg-transparent text-navy border border-navy/25',
  danger: 'bg-[var(--svc-danger-soft)] text-danger border border-danger/25',
}

const dotColorClasses: Record<BadgeVariant, string> = {
  teal: 'bg-teal',
  navy: 'bg-gold',
  gold: 'bg-gold',
  ivory: 'bg-teal',
  charcoal: 'bg-ivory',
  outline: 'bg-navy',
  danger: 'bg-danger',
}

const sizeClasses: Record<BadgeSize, string> = {
  sm: 'px-2.5 py-0.5 text-[11px] gap-1.5',
  md: 'px-3 py-1 text-xs gap-1.5',
}

/**
 * Compact status, category, or luxury highlight pill adhering strictly to brand tokens.
 */
export function Badge({
  variant = 'teal',
  size = 'md',
  dot = false,
  icon,
  className,
  children,
  ...rest
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-[var(--svc-radius-pill)] font-sans font-semibold tracking-[0.04em] uppercase whitespace-nowrap',
        sizeClasses[size],
        variantClasses[variant],
        className,
      )}
      {...rest}
    >
      {dot && (
        <span
          className={cn('size-1.5 rounded-full shrink-0', dotColorClasses[variant])}
          aria-hidden="true"
        />
      )}
      {icon && <span className="inline-flex shrink-0 items-center">{icon}</span>}
      <span>{children}</span>
    </span>
  )
}

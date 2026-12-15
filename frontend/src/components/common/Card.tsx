import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '../../utils/cn'

export type CardVariant = 'elevated' | 'outlined' | 'muted' | 'navy' | 'glass' | 'glass-dark'
export type CardPadding = 'none' | 'sm' | 'md' | 'lg'

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant
  padding?: CardPadding
  interactive?: boolean
  children: ReactNode
}

const variantClasses: Record<CardVariant, string> = {
  elevated:
    'bg-ivory-pure text-charcoal border border-ivory-border shadow-[var(--svc-shadow-sm)]',
  outlined:
    'bg-ivory text-charcoal border border-ivory-border',
  muted:
    'bg-ivory-muted text-charcoal border border-ivory-border/70',
  navy:
    'bg-navy text-ivory border border-gold/25 shadow-[var(--svc-shadow-md)]',
  glass:
    'bg-[var(--svc-glass-light-bg)] text-charcoal border border-[var(--svc-glass-light-border)] backdrop-blur-[var(--svc-glass-blur)] shadow-[var(--svc-shadow-md)]',
  'glass-dark':
    'bg-[var(--svc-glass-dark-bg)] text-ivory border border-[var(--svc-glass-dark-border)] backdrop-blur-[var(--svc-glass-blur)] shadow-[var(--svc-shadow-lg)]',
}

const paddingClasses: Record<CardPadding, string> = {
  none: 'p-0',
  sm: 'p-4',
  md: 'p-6',
  lg: 'p-8',
}

/**
 * Composable surface card supporting solid brand tones and frosted glassmorphism.
 */
export function Card({
  variant = 'elevated',
  padding = 'md',
  interactive = false,
  className,
  children,
  ...rest
}: CardProps) {
  return (
    <div
      className={cn(
        'rounded-[var(--svc-radius-lg)] transition-[transform,box-shadow,border-color] duration-[var(--svc-duration-base)] ease-[var(--svc-ease-out)]',
        variantClasses[variant],
        paddingClasses[padding],
        interactive && 'hover:-translate-y-0.5 hover:shadow-[var(--svc-shadow-md)] hover:border-gold/55',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  )
}

export interface CardSectionProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
}

/**
 * Header slot for structured Card layouts.
 */
export function CardHeader({ className, children, ...rest }: CardSectionProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)} {...rest}>
      {children}
    </div>
  )
}

/**
 * Main content body slot for structured Card layouts.
 */
export function CardBody({ className, children, ...rest }: CardSectionProps) {
  return (
    <div className={cn('flex-1', className)} {...rest}>
      {children}
    </div>
  )
}

/**
 * Footer action slot for structured Card layouts.
 */
export function CardFooter({ className, children, ...rest }: CardSectionProps) {
  return (
    <div className={cn('flex items-center justify-between gap-3 pt-4', className)} {...rest}>
      {children}
    </div>
  )
}

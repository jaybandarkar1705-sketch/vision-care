import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Loader2 } from 'lucide-react'
import { cn } from '../../utils/cn'

export type ButtonVariant = 'primary' | 'secondary' | 'accent' | 'outline' | 'ghost'
export type ButtonSize = 'sm' | 'md' | 'lg'
export type ButtonTone = 'light' | 'dark'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  tone?: ButtonTone
  isLoading?: boolean
  leftIcon?: ReactNode
  rightIcon?: ReactNode
  fullWidth?: boolean
}

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'min-h-9 px-3.5 py-1.5 text-xs gap-1.5',
  md: 'min-h-11 px-5 py-2.5 text-sm gap-2',
  lg: 'min-h-12 px-7 py-3 text-base gap-2.5',
}

function getVariantClasses(variant: ButtonVariant, tone: ButtonTone): string {
  if (variant === 'primary') {
    return 'bg-teal text-ivory hover:bg-teal-hover active:bg-[#1D5E5B] shadow-[var(--svc-shadow-xs)] hover:shadow-[var(--svc-shadow-sm)] border border-transparent'
  }
  if (variant === 'secondary') {
    return tone === 'dark'
      ? 'bg-ivory text-navy hover:bg-ivory-muted active:bg-ivory-border border border-transparent shadow-[var(--svc-shadow-xs)]'
      : 'bg-navy text-ivory hover:bg-navy-elevated active:bg-[#0A121F] border border-transparent shadow-[var(--svc-shadow-xs)]'
  }
  if (variant === 'accent') {
    return 'bg-gold text-navy hover:bg-gold-hover active:bg-[#A17F45] border border-transparent shadow-[var(--svc-shadow-gold)]'
  }
  if (variant === 'outline') {
    return tone === 'dark'
      ? 'bg-transparent text-ivory border border-ivory/40 hover:border-gold hover:text-gold hover:bg-ivory/5'
      : 'bg-transparent text-navy border border-navy/25 hover:border-navy hover:bg-navy/5'
  }
  return tone === 'dark'
    ? 'bg-transparent text-ivory/90 hover:text-ivory hover:bg-ivory/10 border border-transparent'
    : 'bg-transparent text-charcoal hover:text-navy hover:bg-charcoal/6 border border-transparent'
}

/**
 * Reusable Sakharkar Vision Care button adhering strictly to brand palette and motion tokens.
 */
export function Button({
  variant = 'primary',
  size = 'md',
  tone = 'light',
  isLoading = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  disabled,
  type = 'button',
  className,
  children,
  ...rest
}: ButtonProps) {
  const isDisabled = Boolean(disabled || isLoading)

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={isLoading || undefined}
      className={cn(
        'inline-flex items-center justify-center rounded-[var(--svc-radius-md)] font-sans font-semibold tracking-[0.01em] select-none cursor-pointer',
        'transition-[background-color,color,border-color,box-shadow,transform] duration-[var(--svc-duration-fast)] ease-[var(--svc-ease-out)]',
        'active:scale-[0.985] disabled:pointer-events-none disabled:opacity-55',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal',
        sizeClasses[size],
        getVariantClasses(variant, tone),
        fullWidth && 'w-full',
        className,
      )}
      {...rest}
    >
      {isLoading ? (
        <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" />
      ) : (
        leftIcon && <span className="inline-flex shrink-0 items-center">{leftIcon}</span>
      )}
      <span>{children}</span>
      {!isLoading && rightIcon && (
        <span className="inline-flex shrink-0 items-center">{rightIcon}</span>
      )}
    </button>
  )
}

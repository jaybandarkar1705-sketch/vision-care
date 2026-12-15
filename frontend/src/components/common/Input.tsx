import { useId } from 'react'
import type { InputHTMLAttributes, ReactNode, Ref } from 'react'
import { AlertCircle } from 'lucide-react'
import { cn } from '../../utils/cn'

export type InputSize = 'md' | 'lg'
export type InputTone = 'light' | 'glass' | 'dark' | 'crystal'

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  ref?: Ref<HTMLInputElement>
  label?: string
  hint?: string
  error?: string
  leftIcon?: ReactNode
  rightElement?: ReactNode
  inputSize?: InputSize
  tone?: InputTone
  containerClassName?: string
}

const sizeClasses: Record<InputSize, string> = {
  md: 'min-h-11 text-sm',
  lg: 'min-h-12 text-base',
}

const toneWrapperClasses: Record<InputTone, string> = {
  light:
    'bg-ivory-pure text-charcoal border-ivory-border placeholder:text-charcoal-muted/70 focus-within:border-teal focus-within:ring-2 focus-within:ring-teal/20',
  glass:
    'bg-ivory-pure/70 text-navy border-gold/35 backdrop-blur-md focus-within:border-teal focus-within:ring-2 focus-within:ring-teal/25',
  dark:
    'bg-navy-elevated/85 text-ivory border-ivory/20 focus-within:border-gold focus-within:ring-2 focus-within:ring-gold/25',
  crystal:
    'bg-ivory/[0.09] text-ivory border-ivory/28 backdrop-blur-md shadow-[inset_0_1px_0_rgba(247,245,240,0.22)] hover:border-ivory/45 hover:bg-ivory/[0.12] focus-within:bg-ivory/[0.15] focus-within:border-gold focus-within:ring-2 focus-within:ring-gold/30 focus-within:shadow-[0_0_24px_rgba(45,140,135,0.28),inset_0_1px_0_rgba(247,245,240,0.35)]',
}

/**
 * Accessible form input with label, hint, validation error, and icon/action slots.
 */
export function Input({
  ref,
  id,
  label,
  hint,
  error,
  leftIcon,
  rightElement,
  inputSize = 'md',
  tone = 'light',
  containerClassName,
  className,
  required,
  disabled,
  ...rest
}: InputProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const hintId = `${inputId}-hint`
  const errorId = `${inputId}-error`

  const describedBy = [error ? errorId : null, hint ? hintId : null]
    .filter(Boolean)
    .join(' ') || undefined

  const isDarkTone = tone === 'dark' || tone === 'crystal'

  return (
    <div className={cn('flex w-full flex-col gap-1.5', containerClassName)}>
      {label && (
        <label
          htmlFor={inputId}
          className={cn(
            'text-sm font-medium tracking-[0.01em]',
            isDarkTone ? 'text-ivory' : 'text-navy',
          )}
        >
          {label}
          {required && (
            <span className="ml-1 text-gold" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}

      <div
        className={cn(
          'flex w-full items-center gap-2.5 rounded-[var(--svc-radius-md)] border px-3.5',
          'transition-[border-color,box-shadow,background-color] duration-[var(--svc-duration-fast)] ease-[var(--svc-ease-out)]',
          sizeClasses[inputSize],
          toneWrapperClasses[tone],
          error && 'border-danger focus-within:border-danger focus-within:ring-danger/20',
          disabled && 'cursor-not-allowed opacity-60',
        )}
      >
        {leftIcon && (
          <span
            className={cn(
              'inline-flex shrink-0 items-center',
              isDarkTone ? 'text-gold/85' : 'text-charcoal-muted',
            )}
            aria-hidden="true"
          >
            {leftIcon}
          </span>
        )}

        <input
          ref={ref}
          id={inputId}
          required={required}
          disabled={disabled}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={describedBy}
          className={cn(
            'w-full min-w-0 bg-transparent py-2 font-sans outline-none',
            isDarkTone ? 'placeholder:text-ivory/50' : 'placeholder:text-charcoal-muted/65',
            'disabled:cursor-not-allowed',
            className,
          )}
          {...rest}
        />

        {rightElement && (
          <span className="inline-flex shrink-0 items-center">{rightElement}</span>
        )}
      </div>

      {error ? (
        <p
          id={errorId}
          role="alert"
          className={cn(
            'flex items-center gap-1.5 text-xs font-medium',
            isDarkTone ? 'text-[#F3B6B6]' : 'text-danger',
          )}
        >
          <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : (
        hint && (
          <p
            id={hintId}
            className={cn(
              'text-xs',
              isDarkTone ? 'text-ivory/70' : 'text-charcoal-muted',
            )}
          >
            {hint}
          </p>
        )
      )}
    </div>
  )
}

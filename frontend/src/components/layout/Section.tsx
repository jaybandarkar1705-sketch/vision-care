import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '../../utils/cn'

export type SectionSurface = 'ivory' | 'elevated' | 'subtle' | 'navy' | 'charcoal'
export type SectionSpacing = 'none' | 'sm' | 'md' | 'lg'

export interface SectionProps extends HTMLAttributes<HTMLElement> {
  surface?: SectionSurface
  spacing?: SectionSpacing
  children: ReactNode
}

const surfaceClasses: Record<SectionSurface, string> = {
  ivory: 'bg-ivory text-charcoal',
  elevated: 'bg-ivory-pure text-charcoal',
  subtle: 'bg-ivory-muted text-charcoal',
  navy: 'bg-navy text-ivory',
  charcoal: 'bg-charcoal text-ivory',
}

const spacingClasses: Record<SectionSpacing, string> = {
  none: 'py-0',
  sm: 'py-8 md:py-12',
  md: 'py-12 md:py-16 lg:py-20',
  lg: 'py-16 md:py-24 lg:py-28',
}

/**
 * Semantic page section providing consistent brand background surfaces and vertical rhythm.
 */
export function Section({
  surface = 'ivory',
  spacing = 'md',
  className,
  children,
  ...rest
}: SectionProps) {
  return (
    <section
      className={cn('w-full', surfaceClasses[surface], spacingClasses[spacing], className)}
      {...rest}
    >
      {children}
    </section>
  )
}

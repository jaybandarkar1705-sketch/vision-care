import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '../../utils/cn'

export type ContainerSize = 'narrow' | 'default' | 'wide' | 'full'

export interface ContainerProps extends HTMLAttributes<HTMLDivElement> {
  size?: ContainerSize
  children: ReactNode
}

const maxWidthClasses: Record<ContainerSize, string> = {
  narrow: 'max-w-[var(--svc-container-narrow)]',
  default: 'max-w-[var(--svc-container-max)]',
  wide: 'max-w-[var(--svc-container-wide)]',
  full: 'max-w-full',
}

/**
 * Responsive centered width constraint with consistent horizontal gutters.
 */
export function Container({
  size = 'default',
  className,
  children,
  ...rest
}: ContainerProps) {
  return (
    <div
      className={cn(
        'mx-auto w-full px-[var(--svc-gutter)]',
        maxWidthClasses[size],
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  )
}

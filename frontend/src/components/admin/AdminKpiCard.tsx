import type { LucideIcon } from 'lucide-react'
import { cn } from '../../utils/cn'
import { Card } from '../common'

export interface AdminKpiCardProps {
  label: string
  value: string | number
  subtitle?: string
  icon: LucideIcon
  tone?: 'navy' | 'teal' | 'gold' | 'danger'
}

const ICON_TONE_CLASSES: Record<NonNullable<AdminKpiCardProps['tone']>, string> = {
  navy: 'bg-navy/8 text-navy',
  teal: 'bg-teal/12 text-teal',
  gold: 'bg-gold/18 text-[#8A6B36]',
  danger: 'bg-[var(--svc-danger-soft)] text-danger',
}

/**
 * Compact elevated KPI summary card strictly following brand palette tokens.
 */
export function AdminKpiCard({
  label,
  value,
  subtitle,
  icon: Icon,
  tone = 'navy',
}: AdminKpiCardProps) {
  return (
    <Card variant="elevated" padding="md" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold tracking-[0.06em] text-charcoal-muted uppercase">
          {label}
        </span>
        <span
          className={cn(
            'flex size-9 shrink-0 items-center justify-center rounded-full',
            ICON_TONE_CLASSES[tone],
          )}
        >
          <Icon className="size-4" aria-hidden="true" />
        </span>
      </div>
      <div>
        <p className="font-display text-2xl font-semibold text-navy tabular-nums sm:text-3xl">
          {value}
        </p>
        {subtitle && <p className="mt-1 text-xs text-charcoal-muted">{subtitle}</p>}
      </div>
    </Card>
  )
}

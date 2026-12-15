import { useState } from 'react'
import { BarChart3 } from 'lucide-react'
import type { DailySalesPoint } from '../../utils/adminAnalytics'
import { formatInr } from '../../utils/productPricing'
import { Card } from '../common'

export interface AdminSalesChartProps {
  series: DailySalesPoint[]
}

/**
 * Clean responsive SVG sales chart over real non-cancelled order totals.
 * Shows an honest empty state when zero orders have been recorded yet.
 */
export function AdminSalesChart({ series }: AdminSalesChartProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(
    series.length > 0 ? series.length - 1 : null,
  )

  if (series.length === 0) {
    return (
      <Card variant="elevated" padding="md" className="flex h-full flex-col justify-between gap-4">
        <div className="flex items-center justify-between border-b border-ivory-border pb-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-navy">Sales Overview</h2>
            <p className="text-xs text-charcoal-muted">
              Non-cancelled order volume from MongoDB
            </p>
          </div>
          <BarChart3 className="size-5 text-gold" aria-hidden="true" />
        </div>
        <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
          <p className="text-sm font-medium text-navy">No sales data recorded yet</p>
          <p className="mt-1 max-w-xs text-xs text-charcoal-muted">
            Completed or active orders placed by customers will appear chronologically here.
          </p>
        </div>
      </Card>
    )
  }

  const maxRevenue = Math.max(...series.map((d) => d.revenueInr), 1)
  const highlighted =
    activeIndex !== null && series[activeIndex] ? series[activeIndex] : series[series.length - 1]

  return (
    <Card variant="elevated" padding="md" className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ivory-border pb-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-navy">Sales Overview</h2>
          <p className="text-xs text-charcoal-muted">
            Daily non-cancelled order totals across persisted orders
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs font-medium text-charcoal-muted">{highlighted.label}</p>
          <p className="font-display text-lg font-semibold text-teal tabular-nums">
            {formatInr(highlighted.revenueInr)}{' '}
            <span className="text-xs font-normal text-charcoal-muted">
              ({highlighted.orderCount} {highlighted.orderCount === 1 ? 'order' : 'orders'})
            </span>
          </p>
        </div>
      </div>

      {/* Responsive Bar Chart */}
      <div className="pt-2">
        <div className="flex h-48 items-end gap-2 sm:gap-3">
          {series.map((point, idx) => {
            const pct = Math.max(8, Math.round((point.revenueInr / maxRevenue) * 100))
            const isSelected = highlighted.dateKey === point.dateKey
            return (
              <button
                key={point.dateKey}
                type="button"
                onMouseEnter={() => setActiveIndex(idx)}
                onFocus={() => setActiveIndex(idx)}
                onClick={() => setActiveIndex(idx)}
                aria-label={`${point.label}: ${formatInr(point.revenueInr)}, ${point.orderCount} orders`}
                className="group flex h-full flex-1 cursor-pointer flex-col items-center justify-end gap-1.5 focus-visible:outline-2 focus-visible:outline-teal"
              >
                <div className="relative flex w-full flex-1 items-end justify-center">
                  <div
                    style={{ height: `${pct}%` }}
                    className={`w-full max-w-10 rounded-t-[var(--svc-radius-sm)] transition-colors duration-200 ${
                      isSelected ? 'bg-navy ring-2 ring-gold/60' : 'bg-teal/80 group-hover:bg-teal'
                    }`}
                  />
                </div>
                <span className="truncate text-[10px] font-medium text-charcoal-muted sm:text-[11px]">
                  {point.label}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </Card>
  )
}

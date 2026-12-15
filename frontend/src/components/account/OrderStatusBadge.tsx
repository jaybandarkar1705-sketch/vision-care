import { Badge } from '../common'
import type { OrderStatus } from '../../types/account'

type BadgeVariant = 'teal' | 'navy' | 'gold' | 'ivory' | 'charcoal' | 'outline' | 'danger'

const STATUS_STYLE_MAP: Record<OrderStatus, { variant: BadgeVariant; dot?: boolean }> = {
  Pending: { variant: 'gold', dot: true },
  Confirmed: { variant: 'navy', dot: true },
  Processing: { variant: 'charcoal', dot: true },
  Shipped: { variant: 'teal', dot: true },
  Delivered: { variant: 'teal' },
  Cancelled: { variant: 'danger' },
}

export interface OrderStatusBadgeProps {
  status: OrderStatus
  className?: string
}

/**
 * Displays a consistent Sakharkar Vision Care order status badge mapped to brand tokens.
 */
export function OrderStatusBadge({ status, className }: OrderStatusBadgeProps) {
  const config = STATUS_STYLE_MAP[status]

  return (
    <Badge variant={config.variant} dot={config.dot} className={className}>
      {status}
    </Badge>
  )
}

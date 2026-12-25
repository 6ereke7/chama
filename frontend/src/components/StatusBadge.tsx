import styles from './StatusBadge.module.css'
import type { OrderStatus } from '../types/domain'
export type { OrderStatus } from '../types/domain'

interface StatusBadgeProps {
  status: OrderStatus
}

const labels: Record<OrderStatus, string> = {
  pending_payment: 'Pending payment',
  paid: 'Paid',
  processing: 'Processing',
  shipped: 'Shipped',
  delivered: 'Delivered',
  expired: 'Expired',
  needs_review: 'Needs review',
}

const variants: Record<OrderStatus, string> = {
  pending_payment: styles.pending,
  paid: styles.success,
  processing: styles.pending,
  shipped: styles.pending,
  delivered: styles.success,
  expired: styles.error,
  needs_review: styles.error,
}

export function StatusBadge({ status }: StatusBadgeProps) {
  return <span className={`${styles.badge} ${variants[status]}`}>{labels[status]}</span>
}

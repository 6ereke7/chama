import { useEffect, useState } from 'react'
import { Navigate } from 'react-router'
import { Button } from '../../components/Button'
import { AdminNavigation } from '../../components/admin/AdminNavigation'
import { StatusBadge } from '../../components/StatusBadge'
import { useAuth } from '../../hooks/useAuth'
import { useOrders } from '../../hooks/useOrders'
import type { Order, OrderStatus } from '../../types/domain'
import { formatPrice } from '../../lib/currency'
import styles from './AdminPage.module.css'

function nextStatuses(status: OrderStatus): OrderStatus[] {
  switch (status) {
    case 'pending_payment':
      return ['expired']
    case 'needs_review':
      return ['paid', 'expired']
    case 'paid':
      return ['processing']
    case 'processing':
      return ['shipped']
    case 'shipped':
      return ['delivered']
    default:
      return []
  }
}

function statusLabel(status: OrderStatus): string {
  return status.replaceAll('_', ' ')
}

export function AdminOrdersPage() {
  const { user } = useAuth()
  const { orders, orderLines, payments, isLoading, loadOrders, setAdminStatus } = useOrders()
  const [statusDrafts, setStatusDrafts] = useState<Record<string, OrderStatus>>({})
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState('')

  useEffect(() => {
    void loadOrders()
  }, [loadOrders])

  if (!user || user.role !== 'admin') return <Navigate to="/sign-in" replace />

  const sortedOrders = [...orders].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))

  async function saveStatus(order: Order) {
    const nextStatus = statusDrafts[order.id]
    if (!nextStatus || nextStatus === order.status) return
    setSaving(order.id)
    setError('')
    setMessage('')
    const result = await setAdminStatus(order.id, nextStatus)
    setError(result ?? '')
    setMessage(result ? '' : `Order ${order.id} moved to ${statusLabel(nextStatus)}.`)
    setSaving('')
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Admin · Order management</p>
          <h1>Manage orders</h1>
          <p className={styles.intro}>Review customer orders and advance them through the documented flow.</p>
        </div>
        <AdminNavigation />
      </header>
      <p className={styles.notice}>Only valid next steps are offered. Expiring a pending or reviewed order releases its reservation; marking a reviewed order paid deducts the reserved stock.</p>
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      {message ? <p className={styles.message} role="status">{message}</p> : null}
      <section className={styles.section} aria-label="All orders">
        <div className={styles.sectionHeading}>
          <h2>All orders</h2>
          <p>{orders.length} orders</p>
        </div>
        {isLoading && orders.length === 0 ? <div className={styles.empty}>Loading orders…</div> : null}
        {!isLoading && sortedOrders.length === 0 ? <div className={styles.empty}>No orders have been placed.</div> : null}
        {sortedOrders.map((order) => {
          const lines = orderLines.filter((item) => item.orderId === order.id)
          const payment = payments.find((item) => item.orderId === order.id)
          const options = nextStatuses(order.status)
          const selectedStatus = statusDrafts[order.id] ?? order.status
          return (
            <article className={styles.orderCard} key={order.id}>
              <header className={styles.orderHeader}>
                <div>
                  <h3>{order.id}</h3>
                  <p>Customer {order.userId} · {new Intl.DateTimeFormat('en-ET', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(order.createdAt))}</p>
                </div>
                <StatusBadge status={order.status} />
              </header>
              <div className={styles.orderItems}>
                {lines.map((line) => (
                  <p key={line.id}>
                    {line.productName} · {line.colour}, EU {line.size}
                    {' '}× {line.quantity} · {formatPrice(line.unitPriceSantim * line.quantity)}
                  </p>
                ))}
              </div>
              <div className={styles.orderInfo}>
                <p><span>Deliver to</span> {order.address.line1}, {order.address.city}, {order.address.region}</p>
                <p><span>Phone</span> {order.phone}</p>
                <p><span>Total</span> <strong>{formatPrice(order.totalSantim)}</strong></p>
                <p><span>Payment</span> {payment?.status ?? 'not recorded'}</p>
              </div>
              {order.expiresAt && order.status === 'pending_payment'
                ? <p className={styles.stockHint}>Payment hold ends {new Intl.DateTimeFormat('en-ET', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(order.expiresAt))}.</p>
                : null}
              {order.status === 'needs_review'
                ? <p className={styles.stockHint}>Chapa confirmed this payment after the stock hold ended. Verify before choosing a status.</p>
                : null}
              <div className={styles.orderControls}>
                {options.length > 0 ? (
                  <>
                    <label>
                      <span className={styles.srOnly}>Next status for {order.id}</span>
                      <select
                        onChange={(event) => setStatusDrafts((current) => ({ ...current, [order.id]: event.target.value as OrderStatus }))}
                        value={selectedStatus}
                      >
                        <option value={order.status}>Keep {statusLabel(order.status)}</option>
                        {options.map((option) => <option key={option} value={option}>{statusLabel(option)}</option>)}
                      </select>
                    </label>
                    <Button
                      disabled={selectedStatus === order.status || saving === order.id}
                      isLoading={saving === order.id}
                      onClick={() => void saveStatus(order)}
                      type="button"
                    >
                      Update status
                    </Button>
                  </>
                ) : <span className={styles.stockHint}>No further status changes available.</span>}
              </div>
            </article>
          )
        })}
      </section>
    </div>
  )
}

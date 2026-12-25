import { useState } from 'react'
import { Link, Navigate } from 'react-router'
import { Button } from '../components/Button'
import { StatusBadge } from '../components/StatusBadge'
import { useAuth } from '../contexts/useAuth'
import { useCatalog } from '../contexts/useCatalog'
import { useOrders } from '../contexts/useOrders'
import type { Order, OrderStatus } from '../types/domain'
import { formatPrice } from '../lib/currency'
import styles from './AdminPage.module.css'

function nextStatuses(status: OrderStatus): OrderStatus[] {
  switch (status) {
    case 'pending_payment':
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
  const { orders, orderItems, payments, setAdminStatus } = useOrders()
  const { products, variants } = useCatalog()
  const [statusDrafts, setStatusDrafts] = useState<Record<string, OrderStatus>>({})
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  if (!user || user.role !== 'admin') return <Navigate to="/sign-in" replace />
  const admin = user

  const sortedOrders = [...orders].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))

  function saveStatus(order: Order) {
    const nextStatus = statusDrafts[order.id]
    if (!nextStatus || nextStatus === order.status) return
    const result = setAdminStatus(admin, order.id, nextStatus)
    setError(result ?? '')
    setMessage(result ? '' : `Order ${order.id} moved to ${statusLabel(nextStatus)}.`)
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Admin · Order management</p>
          <h1>Manage orders</h1>
          <p className={styles.intro}>Review all demo orders and advance them through the documented flow.</p>
        </div>
        <nav className={styles.nav} aria-label="Admin navigation">
          <Link to="/admin">Dashboard</Link>
          <Link to="/admin/products">Products and stock</Link>
        </nav>
      </header>
      <p className={styles.notice}>Only valid next steps are offered. Marking an order paid verifies its demo payment; expiring a pending order releases its reservation.</p>
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      {message ? <p className={styles.message} role="status">{message}</p> : null}
      <section className={styles.section} aria-label="All orders">
        <div className={styles.sectionHeading}>
          <h2>All orders</h2>
          <p>{orders.length} orders</p>
        </div>
        {sortedOrders.length === 0 ? <div className={styles.empty}>No orders have been placed.</div> : null}
        {sortedOrders.map((order) => {
          const lines = orderItems.filter((item) => item.orderId === order.id)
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
                {lines.map((line) => {
                  const variant = variants.find((item) => item.id === line.variantId)
                  const product = variant && products.find((item) => item.id === variant.productId)
                  return (
                    <p key={line.id}>
                      {product?.name ?? 'Unavailable product'} · {variant ? `${variant.colour}, EU ${variant.size}` : 'Unavailable variant'}
                      {' '}× {line.quantity} · {formatPrice(line.unitPriceSantim * line.quantity)}
                    </p>
                  )
                })}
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
                    <Button disabled={selectedStatus === order.status} onClick={() => saveStatus(order)} type="button">Update status</Button>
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

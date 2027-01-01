import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { getAdminServerOrders, updateAdminServerOrderStatus, type ServerOrder } from '../../api/orders'
import { AdminNavigation } from '../../components/admin/AdminNavigation'
import { Button } from '../../components/Button'
import { PageState } from '../../components/PageState'
import { StatusBadge } from '../../components/StatusBadge'
import { formatPrice } from '../../lib/currency'
import { requestError } from '../../lib/requestError'
import type { OrderStatus } from '../../types/domain'
import styles from './AdminPage.module.css'

// Mirrors the server's allowed transitions (services/orders.ts)
const nextStatuses: Partial<Record<OrderStatus, OrderStatus[]>> = {
  pending_payment: ['expired'],
  needs_review: ['paid', 'expired'],
  paid: ['processing'],
  processing: ['shipped'],
  shipped: ['delivered'],
}
const statuses: OrderStatus[] = ['pending_payment', 'needs_review', 'paid', 'processing', 'shipped', 'delivered', 'expired']
const label = (status: OrderStatus) => status.replaceAll('_', ' ')
const dateTime = new Intl.DateTimeFormat('en-ET', { dateStyle: 'medium', timeStyle: 'short' })

export function AdminOrdersPage() {
  const [orders, setOrders] = useState<ServerOrder[] | null>(null)
  const [params, setParams] = useSearchParams()
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const filter = params.get('status') ?? ''

  useEffect(() => {
    let cancelled = false
    getAdminServerOrders()
      .then((result) => { if (!cancelled) setOrders(result) })
      .catch((failure: unknown) => { if (!cancelled) setError(requestError(failure)) })
    return () => { cancelled = true }
  }, [])

  async function move(order: ServerOrder['order'], status: OrderStatus) {
    if (status === 'expired' && !window.confirm(`Expire order #${order.id}? This releases its stock and cannot be undone.`)) return
    setBusyId(order.id)
    setError('')
    setMessage('')
    try {
      const updated = await updateAdminServerOrderStatus(order.id, status)
      setOrders((current) => current?.map((item) => item.order.id === updated.order.id ? updated : item) ?? null)
      setMessage(`Order #${order.id} moved to ${label(status)}.`)
    } catch (failure) {
      setError(requestError(failure))
    } finally {
      setBusyId('')
    }
  }

  const visible = orders?.filter((entry) => !filter || entry.order.status === filter) ?? []

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Admin</p>
          <h1>Orders</h1>
        </div>
        <AdminNavigation />
      </header>
      <div className={styles.filters}>
        <label>
          <span>Status</span>
          <select onChange={(event) => setParams(event.target.value ? { status: event.target.value } : {})} value={filter}>
            <option value="">All statuses</option>
            {statuses.map((status) => <option key={status} value={status}>{label(status)}</option>)}
          </select>
        </label>
      </div>
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      {message ? <p className={styles.message} role="status">{message}</p> : null}
      {!orders && !error ? <PageState kind="loading" title="Loading orders" message="One moment." /> : null}
      {orders && visible.length === 0 ? <div className={styles.empty}>No orders to show.</div> : null}
      <section className={styles.section} aria-label="Orders">
        {visible.map(({ order, orderLines, payment }) => (
          <article className={styles.orderCard} key={order.id}>
            <header className={styles.orderHeader}>
              <div>
                <h3>Order #{order.id}</h3>
                <p>Customer {order.userId} · {dateTime.format(new Date(order.createdAt))}</p>
              </div>
              <StatusBadge status={order.status} />
            </header>
            <div className={styles.orderItems}>
              {orderLines.map((item) => (
                <p key={item.id}>{item.productName} · {item.colour}, EU {item.size} × {item.quantity} · {formatPrice(item.unitPriceSantim * item.quantity)}</p>
              ))}
            </div>
            <div className={styles.orderInfo}>
              <p><span>Deliver to</span> {[order.address.line1, order.address.city, order.address.region].filter(Boolean).join(', ')}</p>
              <p><span>Phone</span> {order.phone}</p>
              <p><span>Total</span> <strong>{formatPrice(order.totalSantim)}</strong></p>
              <p><span>Payment</span> {payment?.status ?? 'not recorded'}</p>
            </div>
            {order.expiresAt && order.status === 'pending_payment'
              ? <p className={styles.stockHint}>Payment hold ends {dateTime.format(new Date(order.expiresAt))}.</p>
              : null}
            {order.status === 'needs_review'
              ? <p className={styles.stockHint}>Chapa confirmed this payment after the stock hold ended. Verify before choosing a status.</p>
              : null}
            <div className={styles.orderControls}>
              {(nextStatuses[order.status] ?? []).map((status) => (
                <Button disabled={busyId === order.id} key={status} onClick={() => void move(order, status)} type="button" variant={status === 'expired' ? 'secondary' : 'primary'}>
                  Mark {label(status)}
                </Button>
              ))}
              {!nextStatuses[order.status] ? <span className={styles.stockHint}>No further status changes.</span> : null}
            </div>
          </article>
        ))}
      </section>
    </div>
  )
}

import { Link } from 'react-router'
import { PageState } from '../components/PageState'
import { StatusBadge } from '../components/StatusBadge'
import { useAuth } from '../contexts/useAuth'
import { useOrders } from '../contexts/useOrders'
import { useCatalog } from '../contexts/useCatalog'
import { formatPrice } from '../lib/currency'
import styles from './OrdersPage.module.css'

export function OrdersPage() {
  const { user } = useAuth()
  const { getOrdersFor, orderItems } = useOrders()
  const { products, variants } = useCatalog()
  if (!user) return null

  const customerOrders = getOrdersFor(user)
  if (customerOrders.length === 0) {
    return (
      <div className={styles.empty}>
        <PageState title="No orders yet" message="Your orders will appear here after checkout." />
        <Link to="/">Browse shoes</Link>
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <header>
        <p className={styles.eyebrow}>Your Chama account</p>
        <h1>Your orders</h1>
        <p className={styles.intro}>A little history of the pairs you picked.</p>
      </header>
      <div className={styles.orders}>
        {customerOrders.map((order) => {
          const lines = orderItems.filter((item) => item.orderId === order.id).map((item) => {
            const variant = variants.find((candidate) => candidate.id === item.variantId)
            const product = variant && products.find((candidate) => candidate.id === variant.productId)
            return variant && product ? { item, variant, product } : null
          }).filter((line) => line !== null)

          return (
            <article className={styles.order} key={order.id}>
              <header className={styles.orderHeader}>
                <div>
                  <p className={styles.orderId}>Order {order.id}</p>
                  <p className={styles.orderDate}>{new Intl.DateTimeFormat('en-ET', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  }).format(new Date(order.createdAt))}</p>
                </div>
                <StatusBadge status={order.status} />
              </header>
              <div className={styles.items}>
                {lines.map(({ item, variant, product }) => (
                  <p key={item.id}>{product.name} · {variant.colour} · EU {variant.size} × {item.quantity}</p>
                ))}
              </div>
              <div className={styles.orderFooter}>
                <strong>{formatPrice(order.totalSantim)}</strong>
                {order.status === 'pending_payment' && order.expiresAt ? (
                  <Link to={`/orders/${order.id}/payment`}>Continue payment</Link>
                ) : null}
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { LuCircleAlert, LuCircleCheck, LuClock3 } from 'react-icons/lu'
import { Button } from '../components/Button'
import { StatusBadge } from '../components/StatusBadge'
import { useAuth } from '../contexts/useAuth'
import { useOrders } from '../contexts/useOrders'
import { useCatalog } from '../contexts/useCatalog'
import { formatPrice } from '../lib/currency'
import styles from './PaymentSimulationPage.module.css'

export function PaymentSimulationPage() {
  const { orderId = '' } = useParams()
  const { user } = useAuth()
  const { getOrder, orderItems, markPaid, markPaymentFailed } = useOrders()
  const { products, variants } = useCatalog()
  const navigate = useNavigate()
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const signedInUser = user
  const order = signedInUser ? getOrder(orderId, signedInUser) : undefined

  useEffect(() => {
    if (!order?.expiresAt) return
    const expiresAt = order.expiresAt
    const updateRemaining = () => {
      setSecondsLeft(Math.max(0, Math.ceil((Date.parse(expiresAt) - Date.now()) / 1000)))
    }
    updateRemaining()
    const timer = window.setInterval(updateRemaining, 1000)
    return () => window.clearInterval(timer)
  }, [order?.expiresAt])

  if (!signedInUser) return <Navigate to="/sign-in" replace state={{ from: { pathname: `/orders/${orderId}/payment` } }} />
  if (!order) return <Navigate to="/orders" replace />

  const lines = orderItems.filter((item) => item.orderId === order.id).map((item) => {
    const variant = variants.find((candidate) => candidate.id === item.variantId)
    const product = variant && products.find((candidate) => candidate.id === variant.productId)
    return variant && product ? { item, variant, product } : null
  }).filter((line) => line !== null)
  const pending = order.status === 'pending_payment' && secondsLeft > 0

  const completePayment = () => {
    setBusy(true)
    const message = markPaid(order.id, signedInUser)
    setBusy(false)
    if (message) {
      setError(message)
      return
    }
    navigate('/orders', { replace: true })
  }

  const failPayment = () => {
    setBusy(true)
    const message = markPaymentFailed(order.id, signedInUser)
    setBusy(false)
    if (message) {
      setError(message)
      return
    }
    setError('Simulated payment failed. Your stock hold remains active until the 15-minute timer ends; you can retry now.')
  }

  return (
    <div className={styles.page}>
      <header className={styles.heading}>
        <p className={styles.eyebrow}>Frontend-only payment simulation</p>
        <h1>Complete your order</h1>
        <p>Nothing will be charged. Choose a simulated result to continue.</p>
      </header>

      <section className={styles.card} aria-labelledby="payment-order-title">
        <div className={styles.orderHeading}>
          <div>
            <p className={styles.orderLabel}>Order reference</p>
            <h2 id="payment-order-title">{order.id}</h2>
          </div>
          <StatusBadge status={order.status} />
        </div>
        <div className={styles.lines}>
          {lines.map(({ item, variant, product }) => (
            <div className={styles.line} key={item.id}>
              <span>{product.name} · {variant.colour} · EU {variant.size} × {item.quantity}</span>
              <span>{formatPrice(item.unitPriceSantim * item.quantity)}</span>
            </div>
          ))}
        </div>
        <div className={styles.total}>
          <span>Order total</span><strong>{formatPrice(order.totalSantim)}</strong>
        </div>

        {pending ? (
          <p className={styles.timer} aria-live="polite">
            <LuClock3 aria-hidden="true" />
            <span>Your sizes are reserved for {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}.</span>
          </p>
        ) : order.status === 'paid' ? (
          <p className={styles.result}><LuCircleCheck aria-hidden="true" /> Payment confirmed in this demo.</p>
        ) : order.status === 'expired' ? (
          <p className={styles.errorText}><LuCircleAlert aria-hidden="true" /> This payment attempt expired and the reservation was released.</p>
        ) : null}

        {error ? <p className={styles.errorText} role="alert">{error}</p> : null}
        {pending ? (
          <div className={styles.actions}>
            <Button onClick={completePayment} isLoading={busy} loadingLabel="Simulating payment">
              Simulate successful payment
            </Button>
            <Button onClick={failPayment} type="button" variant="secondary" disabled={busy}>
              Simulate failed payment
            </Button>
          </div>
        ) : (
          <Link className={styles.ordersLink} to="/orders">View your orders</Link>
        )}
      </section>
    </div>
  )
}

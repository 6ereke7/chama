import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { LuCircleAlert, LuCircleCheck, LuClock3 } from 'react-icons/lu'
import { startOrderPayment } from '../api/checkout'
import { Button } from '../components/Button'
import { StatusBadge } from '../components/StatusBadge'
import { useAuth } from '../hooks/useAuth'
import { useOrders } from '../hooks/useOrders'
import { apiErrorMessage } from '../lib/apiErrors'
import { formatPrice } from '../lib/currency'
import styles from './PaymentReturnPage.module.css'

export function PaymentReturnPage() {
  const { orderId = '' } = useParams()
  const { user } = useAuth()
  const { getOrder, getOrderLines, getPaymentFor, verifyPayment } = useOrders()
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [checking, setChecking] = useState(false)
  const [starting, setStarting] = useState(false)
  const [verifyError, setVerifyError] = useState('')
  const checkedRef = useRef<string | null>(null)

  useEffect(() => {
    if (!user) return
    const key = `${user.id}:${orderId}`
    if (checkedRef.current === key) return
    checkedRef.current = key
    let active = true
    setChecking(true)
    setVerifyError('')
    void verifyPayment(orderId)
      .then((order) => {
        if (active && order.userId !== user.id) {
          setVerifyError('This order could not be found.')
        }
      })
      .catch((failure) => {
        if (active) {
          setVerifyError(apiErrorMessage(failure, 'Could not verify your payment yet. Please try again.'))
        }
      })
      .finally(() => {
        if (active) setChecking(false)
      })
    return () => {
      active = false
    }
  }, [orderId, user, verifyPayment])

  const order = user ? getOrder(orderId) : undefined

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

  async function recheckPayment() {
    setChecking(true)
    setVerifyError('')
    try {
      await verifyPayment(orderId)
    } catch (failure) {
      setVerifyError(apiErrorMessage(failure, 'Could not verify your payment yet. Please try again.'))
    } finally {
      setChecking(false)
    }
  }

  async function openChapaCheckout() {
    setStarting(true)
    setVerifyError('')
    try {
      const { checkoutUrl } = await startOrderPayment(orderId)
      window.location.assign(checkoutUrl)
    } catch (failure) {
      setVerifyError(apiErrorMessage(failure, 'Could not open Chapa checkout. Please try again.'))
    } finally {
      setStarting(false)
    }
  }

  if (!user) return <Navigate to="/sign-in" replace state={{ from: { pathname: `/orders/${orderId}/payment` } }} />
  if (!order) return <Navigate to="/orders" replace />

  const lines = getOrderLines(order.id)
  const payment = getPaymentFor(order.id)
  const pending = order.status === 'pending_payment' && secondsLeft > 0

  return (
    <div className={styles.page}>
      <header className={styles.heading}>
        <p className={styles.eyebrow}>Chapa payment</p>
        <h1>Complete your order</h1>
        <p>Payment is confirmed only after the server verifies it with Chapa.</p>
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
          {lines.map((line) => (
            <div className={styles.line} key={line.id}>
              <span>{line.productName} · {line.colour} · EU {line.size} × {line.quantity}</span>
              <span>{formatPrice(line.unitPriceSantim * line.quantity)}</span>
            </div>
          ))}
        </div>
        <div className={styles.total}>
          <span>Order total</span><strong>{formatPrice(order.totalSantim)}</strong>
        </div>

        {checking ? (
          <p className={styles.timer} role="status">Checking your payment with Chapa…</p>
        ) : order.status === 'paid' ? (
          <p className={styles.result}><LuCircleCheck aria-hidden="true" /> Payment confirmed. Your order is paid.</p>
        ) : order.status === 'needs_review' ? (
          <p className={styles.review}><LuCircleAlert aria-hidden="true" /> Payment was confirmed after your reservation ended. Our team will review this order.</p>
        ) : order.status === 'expired' ? (
          <p className={styles.errorText}><LuCircleAlert aria-hidden="true" /> This reservation expired and the stock was released.</p>
        ) : pending ? (
          <p className={styles.timer} aria-live="polite">
            <LuClock3 aria-hidden="true" />
            <span>Your sizes are reserved for {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}.</span>
          </p>
        ) : null}

        {verifyError ? <p className={styles.errorText} role="alert">{verifyError}</p> : null}

        {order.status === 'pending_payment' ? (
          <div className={styles.actions}>
            <Button onClick={() => void openChapaCheckout()} isLoading={starting} type="button">
              {payment?.checkoutUrl ? 'Return to Chapa checkout' : 'Continue to Chapa checkout'}
            </Button>
            <Button onClick={() => void recheckPayment()} isLoading={checking} type="button" variant="secondary">
              Check payment status
            </Button>
          </div>
        ) : (
          <Link className={styles.ordersLink} to="/orders">View your orders</Link>
        )}
      </section>
    </div>
  )
}

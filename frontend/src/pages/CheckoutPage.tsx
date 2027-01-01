import { useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router'
import { createCheckoutOrder, startOrderPayment, type ServerOrder } from '../api/checkout'
import { Steps } from '../components/cart/Steps'
import { Button } from '../components/Button'
import { TextField } from '../components/TextField'
import { useAuth } from '../hooks/useAuth'
import { useCart } from '../hooks/useCart'
import { useCatalog } from '../hooks/useCatalog'
import { apiErrorMessage } from '../lib/apiErrors'
import { formatPrice } from '../lib/currency'
import { DELIVERY_FEE_SANTIM } from '../../data/constants'
import styles from './CheckoutPage.module.css'

export function CheckoutPage() {
  const { user } = useAuth()
  const { clearFor, getItemsFor, isSyncing, syncError, mergeGuestCart } = useCart()
  const { products, variants } = useCatalog()
  const [line1, setLine1] = useState('')
  const [city, setCity] = useState('')
  const [region, setRegion] = useState('')
  const [phone, setPhone] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [paying, setPaying] = useState(false)
  const [paymentError, setPaymentError] = useState('')
  const [createdOrder, setCreatedOrder] = useState<ServerOrder | null>(null)

  if (!user) return <Navigate to="/sign-in" replace state={{ from: { pathname: '/checkout' } }} />
  const signedInUser = user
  const items = getItemsFor(signedInUser)
  const lines = items.flatMap((item) => {
    const variant = variants.find((candidate) => candidate.id === item.variantId && candidate.active)
    const product = variant && products.find((candidate) => candidate.id === variant.productId && candidate.active)
    return variant && product ? [{ item, variant, product }] : []
  })
  const subtotal = lines.reduce((sum, line) => sum + line.product.priceSantim * line.item.quantity, 0)

  async function startPayment(orderId: string) {
    setPaying(true)
    setPaymentError('')
    try {
      const { checkoutUrl } = await startOrderPayment(orderId)
      window.location.assign(checkoutUrl)
    } catch (failure) {
      setPaymentError(apiErrorMessage(failure, 'Could not start the payment. Please try again.'))
    } finally {
      setPaying(false)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const created = await createCheckoutOrder({ line1, city, region, phone })
      clearFor(signedInUser)
      setCreatedOrder(created)
      await startPayment(created.order.id)
    } catch (failure) {
      setError(apiErrorMessage(failure, 'Could not create the order. Please try again.'))
    } finally {
      setBusy(false)
    }
  }

  if (createdOrder) {
    const order = createdOrder.order
    return (
      <section className={styles.confirmation} aria-labelledby="order-created-title">
        <Steps current={3} />
        <p className={styles.eyebrow}>Reservation created</p>
        <h1 id="order-created-title">Your order is reserved</h1>
        <p>Order reference <strong>{order.id}</strong></p>
        <div className={styles.summary}>
          {createdOrder.orderLines.map((item) => (
            <div className={styles.itemRow} key={item.id}>
              <span>{item.productName} · {item.colour} · EU {item.size} × {item.quantity}</span>
              <span>{formatPrice(item.unitPriceSantim * item.quantity)}</span>
            </div>
          ))}
          <div className={styles.summaryRow}>
            <span>Subtotal</span><span>{formatPrice(order.subtotalSantim)}</span>
          </div>
          <div className={styles.summaryRow}>
            <span>Delivery</span><span>{formatPrice(order.deliveryFeeSantim)}</span>
          </div>
          <div className={styles.totalRow}>
            <span>Total</span><span>{formatPrice(order.totalSantim)}</span>
          </div>
        </div>
        <p className={styles.note}>
          The server calculated your total and reserved stock until{' '}
          {order.expiresAt ? new Date(order.expiresAt).toLocaleString() : 'the reservation expires'}.
        </p>
        {paymentError ? <p className={styles.error} role="alert">{paymentError}</p> : null}
        {paying ? (
          <p className={styles.note} role="status">Opening Chapa checkout…</p>
        ) : (
          <Button onClick={() => void startPayment(order.id)} type="button">
            Continue to Chapa payment
          </Button>
        )}
        <Link to="/orders">View your orders</Link>
      </section>
    )
  }

  if (isSyncing) {
    return <div className={styles.empty} role="status">Loading your saved bag…</div>
  }

  if (syncError) {
    return (
      <div className={styles.empty}>
        <h1>Could not sync your bag</h1>
        <p role="alert">{syncError}</p>
        <Button
          isLoading={isSyncing}
          onClick={() => void mergeGuestCart(signedInUser)}
          type="button"
          variant="secondary"
        >
          Retry bag sync
        </Button>
        <Link to="/cart">Return to your bag</Link>
      </div>
    )
  }

  if (lines.length === 0 || lines.length !== items.length) {
    return (
      <div className={styles.empty}>
        <h1>{items.length === 0 ? 'Your bag is empty' : 'Update your bag'}</h1>
        <p>{items.length === 0
          ? 'Add a pair before checking out.'
          : 'A product in your bag is no longer available. Update or remove it before checking out.'}</p>
        <Link to="/cart">{items.length === 0 ? 'Browse your bag' : 'Return to your bag'}</Link>
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <Steps current={2} />
      <header className={styles.heading}>
        <p className={styles.eyebrow}>Almost yours</p>
        <h1>Delivery details</h1>
        <p>Complete the details below. The server will recheck availability and reserve stock for 15 minutes.</p>
      </header>

      <div className={styles.layout}>
        <form className={styles.form} onSubmit={handleSubmit}>
          <TextField
            autoComplete="street-address"
            label="Street address"
            name="address"
            onChange={(event) => setLine1(event.target.value)}
            required
            value={line1}
          />
          <div className={styles.cityFields}>
            <TextField
              autoComplete="address-level2"
              label="City"
              name="city"
              onChange={(event) => setCity(event.target.value)}
              required
              value={city}
            />
            <TextField
              autoComplete="address-level1"
              label="Region"
              name="region"
              onChange={(event) => setRegion(event.target.value)}
              required
              value={region}
            />
          </div>
          <TextField
            autoComplete="tel"
            label="Phone number"
            name="phone"
            onChange={(event) => setPhone(event.target.value)}
            required
            type="tel"
            value={phone}
          />
          {error ? <p className={styles.error} role="alert">{error}</p> : null}
          <Button type="submit" isLoading={busy} loadingLabel="Creating your order">
            Reserve and pay with Chapa
          </Button>
          <p className={styles.note}>You will be taken to Chapa to complete your payment. No card details are stored here.</p>
        </form>

        <aside className={styles.summary} aria-labelledby="summary-title">
          <h2 id="summary-title">Order summary</h2>
          {lines.map(({ item, variant, product }) => (
            <div className={styles.itemRow} key={item.id}>
              <span>{product.name} · {variant.colour} · EU {variant.size} × {item.quantity}</span>
              <span>{formatPrice(product.priceSantim * item.quantity)}</span>
            </div>
          ))}
          <div className={styles.summaryRow}><span>Subtotal</span><span>{formatPrice(subtotal)}</span></div>
          <div className={styles.summaryRow}><span>Delivery</span><span>{formatPrice(DELIVERY_FEE_SANTIM)}</span></div>
          <div className={styles.totalRow}><span>Estimated total</span><span>{formatPrice(subtotal + DELIVERY_FEE_SANTIM)}</span></div>
          <p className={styles.note}>Final prices and total are validated by the server.</p>
        </aside>
      </div>
    </div>
  )
}

import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { Button } from '../components/Button'
import { TextField } from '../components/TextField'
import { useAuth } from '../contexts/useAuth'
import { useCart } from '../contexts/useCart'
import { useOrders } from '../contexts/useOrders'
import { useCatalog } from '../contexts/useCatalog'
import { getAvailableStock } from '../../data/variants'
import { DELIVERY_FEE_SANTIM } from '../../data/constants'
import { formatPrice } from '../lib/currency'
import styles from './CheckoutPage.module.css'

export function CheckoutPage() {
  const { user } = useAuth()
  const { getItemsFor } = useCart()
  const { createOrder } = useOrders()
  const { products, variants } = useCatalog()
  const navigate = useNavigate()
  const [line1, setLine1] = useState('')
  const [city, setCity] = useState('')
  const [region, setRegion] = useState('')
  const [phone, setPhone] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (!user) return <Navigate to="/sign-in" replace state={{ from: { pathname: '/checkout' } }} />
  const signedInUser = user
  const items = getItemsFor(signedInUser)
  const lines = items.flatMap((item) => {
    const variant = variants.find((candidate) => candidate.id === item.variantId && candidate.active)
    const product = variant && products.find((candidate) => candidate.id === variant.productId && candidate.active)
    return variant && product ? [{ item, variant, product }] : []
  })
  const subtotal = lines.reduce((sum, line) => sum + line.product.priceSantim * line.item.quantity, 0)

  if (lines.length === 0 || lines.length !== items.length || lines.some(({ item, variant }) => (
    getAvailableStock(variant) < item.quantity
  ))) {
    return (
      <div className={styles.empty}>
        <h1>{items.length === 0 ? 'Your bag is empty' : 'Update your bag'}</h1>
        <p>{items.length === 0 ? 'Add a pair before checking out.' : 'One or more items are no longer available in the selected quantity. Update or remove them before checking out.'}</p>
        <Link to="/cart">{items.length === 0 ? 'Browse your bag' : 'Return to your bag'}</Link>
      </div>
    )
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const result = createOrder(signedInUser, items, { line1, city, region }, phone)
    setBusy(false)
    if (result.error || !result.orderId) {
      setError(result.error ?? 'Could not create the order. Please try again.')
      return
    }
    navigate(`/orders/${result.orderId}/payment`)
  }

  return (
    <div className={styles.page}>
      <header className={styles.heading}>
        <p className={styles.eyebrow}>Almost yours</p>
        <h1>Delivery details</h1>
        <p>Complete the details below to reserve your selected sizes for 15 minutes.</p>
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
            Reserve and continue
          </Button>
          <p className={styles.note}>This frontend demo will not contact a payment provider or charge you.</p>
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
          <div className={styles.totalRow}><span>Total</span><span>{formatPrice(subtotal + DELIVERY_FEE_SANTIM)}</span></div>
        </aside>
      </div>
    </div>
  )
}

import { useState } from 'react'
import { Link } from 'react-router'
import { CartItemRow } from '../../components/cart/CartItemRow'
import { PageState } from '../../components/PageState'
import { useAuth } from '../../hooks/useAuth'
import { useCart } from '../../hooks/useCart'
import { useCatalog } from '../../hooks/useCatalog'
import { DELIVERY_FEE_SANTIM } from '../../../data/constants'
import { getAvailableStock } from '../../../data/variants'
import { formatPrice } from '../../lib/currency'
import styles from './CartPage.module.css'

export function CartPage() {
  const { user } = useAuth()
  const { getItemsFor, removeItem, setQuantity } = useCart()
  const { productImages, products, variants } = useCatalog()
  const items = getItemsFor(user)
  const [error, setError] = useState('')

  const cartLines = items.flatMap((item) => {
    const variant = variants.find((candidate) => candidate.id === item.variantId)
    const product = variant && products.find((candidate) => candidate.id === variant.productId)
    if (!variant || !product) return []
    const image = productImages.find((candidate) => (
      candidate.productId === product.id && candidate.colour === variant.colour
    )) ?? productImages.find((candidate) => candidate.productId === product.id)
    return [{ item, variant, product, image }]
  })
  const subtotal = cartLines.reduce((total, line) => total + line.product.priceSantim * line.item.quantity, 0)
  const total = subtotal + (cartLines.length > 0 ? DELIVERY_FEE_SANTIM : 0)

  if (cartLines.length === 0) {
    return (
      <div className={styles.empty}>
        <PageState
          title="Your bag is waiting"
          message="There is nothing in your bag yet. Find a pair that feels like you."
        />
        <Link className={styles.shopLink} to="/">Browse shoes</Link>
      </div>
    )
  }

  function handleQuantity(itemId: string, quantity: number) {
    const message = setQuantity(itemId, quantity, user)
    setError(message ?? '')
  }

  return (
    <div className={styles.page}>
      <header className={styles.heading}>
        <div>
          <p className={styles.eyebrow}>Your picks</p>
          <h1>Your bag</h1>
        </div>
        <Link className={styles.continue} to="/">Continue shopping</Link>
      </header>

      <div className={styles.layout}>
        <section className={styles.items} aria-label="Items in your bag">
          {cartLines.map(({ item, variant, product, image }) => {
            const available = variant.active && product.active ? getAvailableStock(variant) : 0
            return (
              <CartItemRow
                available={available}
                image={image}
                item={item}
                key={item.id}
                onQuantityChange={handleQuantity}
                onRemove={(itemId) => {
                  removeItem(itemId, user)
                  setError('')
                }}
                product={product}
                variant={variant}
              />
            )
          })}
          {error ? <p className={styles.error} role="alert">{error}</p> : null}
        </section>

        <aside className={styles.summary} aria-labelledby="summary-title">
          <h2 id="summary-title">Order summary</h2>
          <div className={styles.summaryRow}><span>Subtotal</span><span>{formatPrice(subtotal)}</span></div>
          <div className={styles.summaryRow}><span>Delivery</span><span>{formatPrice(DELIVERY_FEE_SANTIM)}</span></div>
          <div className={styles.totalRow}><span>Total</span><span>{formatPrice(total)}</span></div>
          {cartLines.some(({ item, product, variant }) => (
            !product.active || !variant.active || getAvailableStock(variant) < item.quantity
          )) ? <p className={styles.unavailable}>Update or remove unavailable items before checkout.</p> : <Link
            className={styles.checkoutLink}
            to={user ? '/checkout' : '/sign-in'}
            state={user ? undefined : { from: { pathname: '/checkout' } }}
          >
            Continue to checkout
          </Link>}
          {!user ? <p className={styles.signInPrompt}>Have an account? <Link to="/sign-in">Sign in</Link> to keep your cart synced.</p> : null}
        </aside>
      </div>
    </div>
  )
}

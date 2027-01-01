import { useState } from 'react'
import { Link } from 'react-router'
import { CartItemRow } from '../../components/cart/CartItemRow'
import { Jebena } from '../../components/brand/Tibeb'
import { Steps } from '../../components/cart/Steps'
import { useAuth } from '../../hooks/useAuth'
import { useCart } from '../../hooks/useCart'
import { useCatalog } from '../../hooks/useCatalog'
import { DELIVERY_FEE_SANTIM } from '../../../data/constants'
import { getAvailableStock } from '../../../data/variants'
import { formatPrice } from '../../lib/currency'
import { Button } from '../../components/Button'
import styles from './CartPage.module.css'

export function CartPage() {
  const { user } = useAuth()
  const { getItemsFor, isSyncing, mergeGuestCart, removeItem, setQuantity, syncError } = useCart()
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

  if (cartLines.length === 0 && isSyncing) {
    return <div className={styles.empty} role="status">Loading your saved bag…</div>
  }

  if (cartLines.length === 0) {
    return (
      <div className={styles.empty}>
        {syncError ? (
          <div className={styles.error} role="alert">
            <p>{syncError}</p>
            {user ? (
              <Button
                disabled={isSyncing}
                isLoading={isSyncing}
                onClick={() => void mergeGuestCart(user)}
                type="button"
                variant="secondary"
              >
                Retry bag sync
              </Button>
            ) : null}
          </div>
        ) : null}
        <Jebena />
        <h1>Your bag is waiting</h1>
        <p>Have a buna, then find a pair that feels like you.</p>
        <Link className={styles.shopLink} to="/">Browse shoes</Link>
      </div>
    )
  }

  async function handleQuantity(itemId: string, quantity: number) {
    const message = await setQuantity(itemId, quantity, user)
    setError(message ?? '')
  }

  return (
    <div className={styles.page}>
      <Steps current={1} />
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
                onQuantityChange={(itemId, quantity) => void handleQuantity(itemId, quantity)}
                onRemove={(itemId) => {
                  void removeItem(itemId, user).then((message) => setError(message ?? ''))
                }}
                product={product}
                variant={variant}
              />
            )
          })}
          {syncError ? (
            <div className={styles.error} role="alert">
              <p>{syncError}</p>
              {user ? (
                <Button
                  disabled={isSyncing}
                  isLoading={isSyncing}
                  onClick={() => void mergeGuestCart(user)}
                  type="button"
                  variant="secondary"
                >
                  Retry bag sync
                </Button>
              ) : null}
            </div>
          ) : null}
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
          {!user ? <p className={styles.signInPrompt}>Have an account? <Link to="/sign-in">Sign in</Link> to keep your bag synced.</p> : null}
        </aside>
      </div>
    </div>
  )
}

import { useState } from 'react'
import { Link } from 'react-router'
import { LuTrash2 } from 'react-icons/lu'
import { Button } from '../components/Button'
import { PageState } from '../components/PageState'
import { useAuth } from '../contexts/useAuth'
import { useCart } from '../contexts/useCart'
import { useCatalog } from '../contexts/useCatalog'
import { DELIVERY_FEE_SANTIM } from '../../data/constants'
import { getAvailableStock } from '../../data/variants'
import { formatPrice } from '../lib/currency'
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
            const unavailable = !variant.active || !product.active || available < item.quantity
            return (
              <article className={styles.line} key={item.id}>
                <Link className={styles.imageLink} to={`/products/${product.slug}`}>
                  {image ? <img src={image.url} alt={image.alt} width="160" height="160" /> : null}
                </Link>
                <div className={styles.itemDetails}>
                  <h2><Link to={`/products/${product.slug}`}>{product.name}</Link></h2>
                  <p>{variant.colour} · EU {variant.size}</p>
                  {unavailable                   ? <p className={styles.unavailable}>Adjust the quantity or remove this unavailable item before checkout.</p> : null}
                  <p className={styles.itemPrice}>{formatPrice(product.priceSantim)}</p>
                  <div className={styles.controls}>
                    <label>
                      <span className={styles.srOnly}>Quantity for {product.name}, EU {variant.size}</span>
                      <select
                        disabled={!variant.active || !product.active || available < 1}
                        value={item.quantity}
                        onChange={(event) => handleQuantity(item.id, Number(event.target.value))}
                      >
                        {Array.from({ length: available }, (_, index) => index + 1).map((quantity) => (
                          <option key={quantity} value={quantity}>{quantity}</option>
                        ))}
                      </select>
                    </label>
                    <Button
                      aria-label={`Remove ${product.name}, EU ${variant.size}`}
                      icon={<LuTrash2 aria-hidden="true" />}
                      onClick={() => {
                        removeItem(item.id, user)
                        setError('')
                      }}
                      type="button"
                      variant="text"
                    >
                      Remove
                    </Button>
                  </div>
                </div>
                <p className={styles.lineTotal}>{formatPrice(product.priceSantim * item.quantity)}</p>
              </article>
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

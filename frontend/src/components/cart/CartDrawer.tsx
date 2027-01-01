import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { LuX } from 'react-icons/lu'
import { useAuth } from '../../hooks/useAuth'
import { useCart } from '../../hooks/useCart'
import { useCatalog } from '../../hooks/useCatalog'
import { formatPrice } from '../../lib/currency'
import { Jebena } from '../brand/Tibeb'
import { ProductImage } from '../products/ProductImage'
import { DrawerContext } from './drawerStore'
import styles from './CartDrawer.module.css'

export function CartDrawerProvider({ children }: { children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [message, setMessage] = useState('')
  const { pathname } = useLocation()
  const { user } = useAuth()
  const { getItemsFor, removeItem } = useCart()
  const { products, variants, productImages } = useCatalog()
  const open = useCallback(() => { setMessage(''); dialog.current?.showModal() }, [])
  const close = () => dialog.current?.close()

  useEffect(() => { dialog.current?.close() }, [pathname])

  const lines = getItemsFor(user).flatMap((item) => {
    const variant = variants.find((candidate) => candidate.id === item.variantId)
    const product = variant && products.find((candidate) => candidate.id === variant.productId)
    if (!variant || !product) return []
    const image = productImages.find((candidate) => candidate.productId === product.id && candidate.colour === variant.colour)
    return [{ item, variant, product, image }]
  })
  const subtotal = lines.reduce((sum, line) => sum + line.product.priceSantim * line.item.quantity, 0)

  return (
    <DrawerContext.Provider value={open}>
      {children}
      <dialog aria-labelledby="drawer-title" className={styles.drawer} ref={dialog} onClick={(event) => { if (event.target === dialog.current) close() }}>
        <div className={styles.panel}>
          <header className={styles.header}>
            <h2 id="drawer-title">Your bag</h2>
            <button aria-label="Close bag" onClick={close} type="button"><LuX size={24} aria-hidden="true" /></button>
          </header>
          {lines.length === 0 ? (
            <div className={styles.empty}><Jebena /><p>Your bag is empty. Have a buna and have a look around.</p></div>
          ) : (
            <ul className={styles.lines}>
              {lines.map(({ item, variant, product, image }) => (
                <li key={item.id}>
                  <ProductImage className={styles.thumb} src={image?.url} alt="" />
                  <div>
                    <strong>{product.name}</strong>
                    <span>{variant.colour} · EU {variant.size} × {item.quantity}</span>
                    <span>{formatPrice(product.priceSantim * item.quantity)}</span>
                  </div>
                  <button aria-label={`Remove ${product.name}, EU ${variant.size}`} type="button"
                    onClick={() => void removeItem(item.id, user).then((error) => setMessage(error ?? ''))}>
                    <LuX aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {message ? <p className={styles.error} role="alert">{message}</p> : null}
          <footer className={styles.footer}>
            {lines.length > 0 ? <p><span>Subtotal</span><strong>{formatPrice(subtotal)}</strong></p> : null}
            <Link className={styles.primary} onClick={close} to={lines.length > 0 ? '/cart' : '/'}>{lines.length > 0 ? 'View bag and check out' : 'Browse shoes'}</Link>
          </footer>
        </div>
      </dialog>
    </DrawerContext.Provider>
  )
}

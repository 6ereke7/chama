import { Link } from 'react-router'
import { LuTrash2 } from 'react-icons/lu'
import { Button } from '../Button'
import { ProductImage } from '../products/ProductImage'
import { formatPrice } from '../../lib/currency'
import type { CartItem, Product, ProductImage as ImageRecord, Variant } from '../../types/domain'
import styles from './CartItemRow.module.css'

interface CartItemRowProps {
  item: CartItem
  product: Product
  variant: Variant
  image: ImageRecord | undefined
  available: number
  onQuantityChange: (itemId: string, quantity: number) => void
  onRemove: (itemId: string) => void
}

export function CartItemRow({
  item,
  product,
  variant,
  image,
  available,
  onQuantityChange,
  onRemove,
}: CartItemRowProps) {
  const unavailable = !variant.active || !product.active || available < item.quantity

  return (
    <article className={styles.line}>
      <Link className={styles.imageLink} to={`/products/${product.slug}`}>
        <ProductImage src={image?.url} alt={image?.alt ?? product.name} width="160" height="160" />
      </Link>
      <div className={styles.itemDetails}>
        <h2><Link to={`/products/${product.slug}`}>{product.name}</Link></h2>
        <p>{variant.colour} · EU {variant.size}</p>
        {unavailable ? (
          <p className={styles.unavailable}>Adjust the quantity or remove this unavailable item before checkout.</p>
        ) : null}
        <p className={styles.itemPrice}>{formatPrice(product.priceSantim)}</p>
        <div className={styles.controls}>
          <label>
            <span className={styles.srOnly}>Quantity for {product.name}, EU {variant.size}</span>
            <select
              disabled={!variant.active || !product.active || available < 1}
              value={item.quantity}
              onChange={(event) => onQuantityChange(item.id, Number(event.target.value))}
            >
              {Array.from({ length: Math.min(available, 99) }, (_, index) => index + 1).map((quantity) => (
                <option key={quantity} value={quantity}>{quantity}</option>
              ))}
            </select>
          </label>
          <Button
            aria-label={`Remove ${product.name}, EU ${variant.size}`}
            icon={<LuTrash2 aria-hidden="true" />}
            onClick={() => onRemove(item.id)}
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
}

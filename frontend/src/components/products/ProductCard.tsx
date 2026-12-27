import { Link } from 'react-router'
import type { Product, ProductImage } from '../../types/domain'
import { formatPrice } from '../../lib/currency'
import styles from './ProductCard.module.css'

interface ProductCardProps {
  product: Product
  image?: ProductImage
  colours: string[]
}

export function ProductCard({ product, image, colours }: ProductCardProps) {
  return (
    <article className={styles.card}>
      <Link className={styles.link} to={`/products/${product.slug}`}>
        <div className={styles.imageWrap}>
          {image ? (
            <img
              className={styles.image}
              src={image.url}
              alt={image.alt}
              loading="lazy"
              width="640"
              height="640"
            />
          ) : <span className={styles.imagePlaceholder}>Image unavailable</span>}
        </div>
        <div className={styles.details}>
          <div className={styles.titleRow}>
            <h2 className={styles.name}>{product.name}</h2>
            <span className={styles.price}>{formatPrice(product.priceSantim)}</span>
          </div>
          <p className={styles.colours}>
            {colours.length} {colours.length === 1 ? 'colour' : 'colours'}
          </p>
        </div>
      </Link>
    </article>
  )
}

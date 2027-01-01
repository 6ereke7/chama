import { Link } from 'react-router'
import type { CatalogProduct } from '../../api/products'
import { swatchColour } from '../../lib/colours'
import { formatPrice } from '../../lib/currency'
import { ProductImage } from './ProductImage'
import styles from './ProductCard.module.css'

export function ProductCard({ product, colours }: { product: CatalogProduct; colours: string[] }) {
  const images = product.images.slice().sort((a, b) => a.position - b.position)
  const first = images[0]
  const second = images.find((image) => image.colour !== first?.colour)
  const left = product.variants.reduce((sum, variant) => sum + variant.stock - variant.reserved, 0)

  return (
    <article className={styles.card}>
      <Link className={styles.link} to={`/products/${product.slug}`}>
        <div className={`${styles.imageWrap} ${second ? styles.swaps : ''}`}>
          <ProductImage className={styles.image} src={first?.url} alt={first?.alt ?? product.name} loading="lazy" width="640" height="640" />
          {second ? <img className={`${styles.image} ${styles.second}`} src={second.url} alt="" loading="lazy" onError={(event) => event.currentTarget.remove()} /> : null}
          {left > 0 && left <= 3 ? <span className={styles.badge}>{left === 1 ? 'Last pair' : `Only ${left} left`}</span> : null}
        </div>
        <div className={styles.details}>
          <div className={styles.titleRow}>
            <h2 className={styles.name}>{product.name}</h2>
            <span className={styles.price}>{formatPrice(product.priceSantim)}</span>
          </div>
          <p className={styles.colours} role="img" aria-label={`Colours: ${colours.join(', ')}`}>
            {colours.map((colour) => <span className={styles.dot} key={colour} style={{ background: swatchColour(colour) }} title={colour} />)}
          </p>
        </div>
      </Link>
    </article>
  )
}

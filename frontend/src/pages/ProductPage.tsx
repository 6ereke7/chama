import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { LuChevronLeft } from 'react-icons/lu'
import { Button } from '../components/Button'
import { PageState } from '../components/PageState'
import { useAuth } from '../contexts/useAuth'
import { useCart } from '../contexts/useCart'
import { getAvailableStock } from '../../data/variants'
import { useCatalog } from '../contexts/useCatalog'
import { formatPrice } from '../lib/currency'
import styles from './ProductPage.module.css'

export function ProductPage() {
  const { slug } = useParams()
  const { user } = useAuth()
  const { addItem, getItemsFor } = useCart()
  const { products, productImages, variants } = useCatalog()
  const product = products.find((item) => item.slug === slug && item.active)
  const [selectedColour, setSelectedColour] = useState<string | null>(null)
  const [selectedSize, setSelectedSize] = useState<number | null>(null)
  const [cartMessage, setCartMessage] = useState('')

  if (!product) {
    return (
      <PageState
        title="Pair not found"
        message="This shoe may have moved or is no longer available."
      />
    )
  }

  const productVariants = variants.filter((variant) => variant.productId === product.id && variant.active)
  const productColours = [...new Set(productVariants.map((variant) => variant.colour))]
  const colour = selectedColour && productColours.includes(selectedColour)
    ? selectedColour
    : productColours[0]
  const colourVariants = productVariants.filter((variant) => variant.colour === colour)
  const sizes = [...new Set(productVariants.map((variant) => variant.size))].sort((a, b) => a - b)
  const colourImages = productImages
    .filter((image) => image.productId === product.id && image.colour === colour)
    .sort((a, b) => a.position - b.position)
  const images = colourImages.length > 0
    ? colourImages
    : productImages.filter((image) => image.productId === product.id).sort((a, b) => a.position - b.position).slice(0, 1)
  const selectedVariant = colourVariants.find((variant) => variant.size === selectedSize)
  const available = selectedVariant ? getAvailableStock(selectedVariant) : 0
  const quantityInBag = selectedVariant
    ? getItemsFor(user).find((item) => item.variantId === selectedVariant.id)?.quantity ?? 0
    : 0
  const canAddToBag = Boolean(selectedVariant && quantityInBag < available)

  function chooseColour(nextColour: string) {
    setSelectedColour(nextColour)
    setSelectedSize(null)
    setCartMessage('')
  }

  function addSelectedVariant() {
    if (!selectedVariant) return
    const message = addItem(selectedVariant.id, user)
    setCartMessage(message ?? 'Added to your bag.')
  }

  return (
    <div className={styles.page}>
      <Link className={styles.back} to="/">
        <LuChevronLeft size={20} aria-hidden="true" />
        <span>Back to shoes</span>
      </Link>

      <div className={styles.product}>
        <div className={styles.gallery}>
          {images.map((image, index) => (
            <figure className={styles.imageFrame} key={image.id}>
              <img
                src={image.url}
                alt={image.alt}
                width="640"
                height="640"
                loading={index === 0 ? 'eager' : 'lazy'}
              />
            </figure>
          ))}
        </div>

        <section className={styles.details} aria-labelledby="product-title">
          <p className={styles.eyebrow}>Chama everyday collection</p>
          <h1 className={styles.title} id="product-title">{product.name}</h1>
          <p className={styles.price}>{formatPrice(product.priceSantim)}</p>
          <p className={styles.description}>{product.description}</p>

          {productVariants.length === 0 ? <p className={styles.availability}>No sizes are currently available.</p> : null}
          <fieldset className={styles.picker}>
            <legend>Colour <span>{colour}</span></legend>
            <div className={styles.colours}>
              {productColours.map((item) => (
                <button
                  aria-label={item}
                  aria-pressed={item === colour}
                  className={`${styles.colourButton} ${item === colour ? styles.colourSelected : ''}`}
                  key={item}
                  onClick={() => chooseColour(item)}
                  type="button"
                >
                  <span className={`${styles.swatch} ${styles[`swatch${item.replace(/\s/g, '')}`]}`} />
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className={styles.picker}>
            <legend>EU size</legend>
            <div className={styles.sizes}>
              {sizes.map((size) => {
                const variant = productVariants.find((item) => item.colour === colour && item.size === size)
                const soldOut = !variant || getAvailableStock(variant) === 0
                return (
                  <button
                    aria-pressed={selectedSize === size}
                    className={`${styles.sizeButton} ${selectedSize === size ? styles.sizeSelected : ''} ${soldOut ? styles.soldOut : ''}`}
                    disabled={soldOut}
                    key={size}
                    onClick={() => setSelectedSize(size)}
                    type="button"
                  >
                    {size}
                    {soldOut ? <span className={styles.srOnly}> sold out</span> : null}
                  </button>
                )
              })}
            </div>
          </fieldset>

          <p className={styles.availability} aria-live="polite">
            {selectedVariant
              ? available > 0 ? 'Available' : 'Sold out'
              : 'Choose a size to check availability'}
          </p>
          <Button
            className={styles.addButton}
            disabled={!canAddToBag}
            onClick={addSelectedVariant}
            type="button"
          >
            {quantityInBag > 0 && !canAddToBag ? 'Maximum in bag' : 'Add to bag'}
          </Button>
          <p className={styles.availability} aria-live="polite">{cartMessage}</p>
          <p className={styles.cartNote}>Your bag is saved on this device. Checkout uses a payment simulation and will not charge you.</p>
        </section>
      </div>
    </div>
  )
}

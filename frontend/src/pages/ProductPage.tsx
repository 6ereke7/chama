import axios from 'axios'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { LuChevronLeft } from 'react-icons/lu'
import { getProduct, type CatalogProduct } from '../api/products'
import { Button } from '../components/Button'
import { PageState } from '../components/PageState'
import { useAuth } from '../hooks/useAuth'
import { useCart } from '../hooks/useCart'
import { useCatalog } from '../hooks/useCatalog'
import { formatPrice } from '../lib/currency'
import styles from './ProductPage.module.css'

type ProductLoadState =
  | { key: string; status: 'success'; product: CatalogProduct }
  | { key: string; status: 'error'; message: string }

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const body: unknown = error.response?.data
    if (typeof body === 'object' && body !== null && 'error' in body) {
      const apiError = body.error
      if (typeof apiError === 'object' && apiError !== null
        && 'message' in apiError && typeof apiError.message === 'string') {
        return apiError.message
      }
    }
    if (!error.response) return 'Cannot reach the catalogue service. Check that the backend is running.'
    return `The product request failed (${error.response.status}).`
  }
  return error instanceof Error ? error.message : 'Could not load this product.'
}

function availableStock(product: CatalogProduct, variantId: string): number {
  const variant = product.variants.find((item) => item.id === variantId)
  return variant ? variant.stock - variant.reserved : 0
}

export function ProductPage() {
  const { slug } = useParams()
  const { user } = useAuth()
  const { addItem, getItemsFor } = useCart()
  const { syncProduct } = useCatalog()
  const [loadState, setLoadState] = useState<ProductLoadState | null>(null)
  const [retry, setRetry] = useState(0)
  const [selectedColour, setSelectedColour] = useState<string | null>(null)
  const [selectedSize, setSelectedSize] = useState<number | null>(null)
  const [cartMessage, setCartMessage] = useState('')
  const [isAdding, setIsAdding] = useState(false)
  const requestKey = `${slug ?? ''}:${retry}`

  useEffect(() => {
    let current = true
    if (!slug) return

    getProduct(slug)
      .then((product) => {
        if (!current) return
        syncProduct(product)
        setLoadState({ key: requestKey, status: 'success', product })
      })
      .catch((error: unknown) => {
        if (current) setLoadState({ key: requestKey, status: 'error', message: getErrorMessage(error) })
      })

    return () => {
      current = false
    }
  }, [slug, requestKey, syncProduct])

  const product = loadState?.key === requestKey && loadState.status === 'success'
    ? loadState.product
    : null
  const isLoading = loadState?.key !== requestKey

  if (!product) {
    if (isLoading) {
      return <PageState kind="loading" title="Loading pair" message="Fetching product details." />
    }

    const message = loadState?.key === requestKey && loadState.status === 'error'
      ? loadState.message
      : 'This shoe may have moved or is no longer available.'
    return (
      <div className={styles.loadError}>
        <PageState
          kind="error"
          title={message === 'Product not found.' ? 'Pair not found' : 'Could not load this pair'}
          message={message}
        />
        <Button type="button" onClick={() => setRetry((attempt) => attempt + 1)}>Try again</Button>
      </div>
    )
  }

  const productColours = [...new Set([
    ...product.variants.map((variant) => variant.colour),
    ...product.images.map((image) => image.colour),
  ].filter(Boolean))]
  const colour = selectedColour && productColours.includes(selectedColour)
    ? selectedColour
    : productColours[0]
  const colourVariants = product.variants.filter((variant) => variant.colour === colour)
  const sizes = [...new Set(product.variants.map((variant) => variant.size))].sort((a, b) => a - b)
  const colourImages = product.images
    .filter((image) => image.colour === colour)
    .slice()
    .sort((a, b) => a.position - b.position)
  const images = colourImages.length > 0
    ? colourImages
    : product.images.slice().sort((a, b) => a.position - b.position)
  const selectedVariant = colourVariants.find((variant) => variant.size === selectedSize)
  const available = selectedVariant ? availableStock(product, selectedVariant.id) : 0
  const quantityInBag = selectedVariant
    ? getItemsFor(user).find((item) => item.variantId === selectedVariant.id)?.quantity ?? 0
    : 0
  const canAddToBag = Boolean(selectedVariant && quantityInBag < Math.min(available, 99))

  function chooseColour(nextColour: string) {
    setSelectedColour(nextColour)
    setSelectedSize(null)
    setCartMessage('')
  }

  async function addSelectedVariant() {
    if (!selectedVariant) return
    setIsAdding(true)
    const message = await addItem(selectedVariant.id, user)
    setIsAdding(false)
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
          {images.length > 0 ? images.map((image, index) => (
            <figure className={styles.imageFrame} key={image.id}>
              <img
                src={image.url}
                alt={image.alt}
                width="640"
                height="640"
                loading={index === 0 ? 'eager' : 'lazy'}
              />
            </figure>
          )) : (
            <div className={styles.imagePlaceholder}>Product images unavailable</div>
          )}
        </div>

        <section className={styles.details} aria-labelledby="product-title">
          <p className={styles.eyebrow}>Chama everyday collection</p>
          <h1 className={styles.title} id="product-title">{product.name}</h1>
          <p className={styles.price}>{formatPrice(product.priceSantim)}</p>
          <p className={styles.description}>{product.description}</p>

          {product.variants.length === 0 ? <p className={styles.availability}>No sizes are currently available.</p> : null}
          {productColours.length > 0 ? (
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
          ) : null}

          {sizes.length > 0 ? (
            <fieldset className={styles.picker}>
              <legend>EU size</legend>
              <div className={styles.sizes}>
                {sizes.map((size) => {
                  const variant = colourVariants.find((item) => item.size === size)
                  const soldOut = !variant || availableStock(product, variant.id) === 0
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
          ) : null}

          {product.variants.length > 0 ? (
            <>
              <p className={styles.availability} aria-live="polite">
                {selectedVariant
                  ? available > 0 ? 'Available' : 'Sold out'
                  : 'Choose a size to check availability'}
              </p>
              <Button
                className={styles.addButton}
                disabled={!canAddToBag || isAdding}
                isLoading={isAdding}
                onClick={() => void addSelectedVariant()}
                type="button"
              >
                {quantityInBag > 0 && !canAddToBag ? 'Maximum in bag' : 'Add to bag'}
              </Button>
              <p className={styles.availability} aria-live="polite">{cartMessage}</p>
            </>
          ) : null}
          <p className={styles.cartNote}>
            {user
              ? 'Your bag is synced to your account. Checkout reserves stock; online payment is not available yet.'
              : 'Your bag is saved on this device until you sign in. Checkout reserves stock; online payment is not available yet.'}
          </p>
        </section>
      </div>
    </div>
  )
}

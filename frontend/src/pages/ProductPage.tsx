import axios from 'axios'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { LuChevronLeft } from 'react-icons/lu'
import { getProduct, getProducts, type CatalogProduct } from '../api/products'
import { useOpenBag } from '../components/cart/drawerStore'
import { Motif } from '../components/brand/Tibeb'
import { ProductCard } from '../components/products/ProductCard'
import { ProductImage } from '../components/products/ProductImage'
import { swatchColour } from '../lib/colours'
import { stories } from '../lib/stories'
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
  const openBag = useOpenBag()
  const [shownImage, setShownImage] = useState('')
  const [related, setRelated] = useState<CatalogProduct[]>([])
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

  const category = loadState?.status === 'success' ? loadState.product.category : null

  useEffect(() => {
    if (!category) return
    let current = true
    // suggestions are optional, so a failure just leaves the section out
    getProducts().then((all) => {
      if (current) setRelated([...all.filter((item) => item.category === category), ...all.filter((item) => item.category !== category)])
    }).catch(() => {})
    return () => { current = false }
  }, [category])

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
    // open on the colour of the main image
    : [...product.images].sort((x, y) => x.position - y.position)[0]?.colour || productColours[0]
  const colourVariants = product.variants.filter((variant) => variant.colour === colour)
  const sizes = [...new Set(product.variants.map((variant) => variant.size))].sort((a, b) => a - b)
  const images = product.images.slice().sort((a, b) => a.position - b.position)
  const mainImage = images.find((image) => image.id === shownImage && image.colour === colour)
    ?? images.find((image) => image.colour === colour)
    ?? images[0]
  const selectedVariant = colourVariants.find((variant) => variant.size === selectedSize)
  const available = selectedVariant ? availableStock(product, selectedVariant.id) : 0
  const quantityInBag = selectedVariant
    ? getItemsFor(user).find((item) => item.variantId === selectedVariant.id)?.quantity ?? 0
    : 0
  const canAddToBag = Boolean(selectedVariant && quantityInBag < Math.min(available, 99))

  function chooseColour(nextColour: string) {
    setSelectedColour(nextColour)
    setSelectedSize(null)
    setShownImage('')
    setCartMessage('')
  }

  async function addSelectedVariant() {
    if (!selectedVariant) return
    setIsAdding(true)
    const message = await addItem(selectedVariant.id, user)
    setIsAdding(false)
    setCartMessage(message ?? 'Added to your bag.')
    if (!message) openBag()
  }

  return (
    <div className={styles.page}>
      <Link className={styles.back} to="/">
        <LuChevronLeft size={20} aria-hidden="true" />
        <span>Back to shoes</span>
      </Link>

      <div className={styles.product}>
        <div className={styles.gallery}>
          <figure className={styles.imageFrame}>
            <ProductImage src={mainImage?.url} alt={mainImage?.alt ?? product.name} width="640" height="640" />
          </figure>
          {images.length > 1 ? (
            <div className={styles.thumbs}>
              {images.map((image) => (
                <button aria-label={`Show ${image.alt || image.colour}`} aria-pressed={image.id === mainImage?.id} key={image.id} type="button"
                  onClick={() => { if (image.colour && image.colour !== colour) chooseColour(image.colour); setShownImage(image.id) }}>
                  <ProductImage src={image.url} alt="" loading="lazy" />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <section className={styles.details} aria-labelledby="product-title">
          <p className={styles.eyebrow}>Chama everyday collection</p>
          <h1 className={styles.title} id="product-title">{product.name}</h1>
          <p className={styles.price}>{formatPrice(product.priceSantim)}</p>
          <p className={styles.description}>{product.description}</p>

          {stories[product.slug] ? (
            <div className={styles.story}>
              <Motif />
              <p>{stories[product.slug]}</p>
            </div>
          ) : null}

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
                    <span className={styles.swatch} style={{ background: swatchColour(item) }} />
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

          <details className={styles.guide}>
            <summary>Size guide</summary>
            <p>Measure your foot from heel to longest toe. These lengths are approximate.</p>
            <table>
              <thead><tr><th scope="col">EU size</th><th scope="col">Foot length</th></tr></thead>
              <tbody>
                {[23, 23.5, 24, 25, 25.5, 26, 27, 27.5, 28, 29].map((cm, index) => (
                  <tr key={cm}><td>{36 + index}</td><td>{cm} cm</td></tr>
                ))}
              </tbody>
            </table>
          </details>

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
            {user ? 'Your bag is saved to your account.' : 'Your bag is saved on this device until you sign in.'}
            {' '}Pay securely with Chapa. Stock is held for 15 minutes at checkout.
          </p>
        </section>
      </div>

      {related.length > 1 ? (
        <section aria-labelledby="related-title">
          <Motif />
          <h2 id="related-title">You may also like</h2>
          <div className={styles.related}>
            {related.filter((item) => item.id !== product.id).slice(0, 4).map((item) => (
              <ProductCard colours={[...new Set(item.variants.map((variant) => variant.colour))]} key={item.id} product={item} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  )
}

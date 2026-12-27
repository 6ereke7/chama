import axios from 'axios'
import { useEffect, useState } from 'react'
import { LuSlidersHorizontal } from 'react-icons/lu'
import { Button } from '../components/Button'
import { PageState } from '../components/PageState'
import { ProductCard } from '../components/products/ProductCard'
import { getProducts, type CatalogProduct } from '../api/products'
import styles from './CatalogPage.module.css'

function getProductColours(product: CatalogProduct): string[] {
  return [...new Set([
    ...product.variants.map((variant) => variant.colour),
    ...product.images.map((image) => image.colour),
  ].filter(Boolean))]
}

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
    return `The catalogue request failed (${error.response.status}).`
  }
  return error instanceof Error ? error.message : 'Could not load the catalogue.'
}

export function CatalogPage() {
  const [products, setProducts] = useState<CatalogProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [retry, setRetry] = useState(0)
  const [size, setSize] = useState('')
  const [colour, setColour] = useState('')
  const [minimum, setMinimum] = useState('')
  const [maximum, setMaximum] = useState('')

  useEffect(() => {
    let current = true

    getProducts()
      .then((result) => {
        if (current) setProducts(result)
      })
      .catch((error: unknown) => {
        if (current) setLoadError(getErrorMessage(error))
      })
      .finally(() => {
        if (current) setLoading(false)
      })

    return () => {
      current = false
    }
  }, [retry])

  const availableVariants = products.flatMap((product) => product.variants)
  const sizes = [...new Set(availableVariants.map((variant) => variant.size))].sort((a, b) => a - b)
  const colours = [...new Set(products.flatMap(getProductColours))].sort()

  const filteredProducts = products.filter((product) => {
    if (size && !product.variants.some((variant) => variant.size === Number(size))) return false
    if (colour && !getProductColours(product).some((item) => item.toLowerCase() === colour.toLowerCase())) {
      return false
    }
    if (minimum && product.priceSantim < Number(minimum) * 100) return false
    if (maximum && product.priceSantim > Number(maximum) * 100) return false
    return true
  })
  const hasFilters = Boolean(size || colour || minimum || maximum)

  function clearFilters() {
    setSize('')
    setColour('')
    setMinimum('')
    setMaximum('')
  }

  return (
    <div className={styles.page}>
      <header className={styles.heading}>
        <div>
          <p className={styles.eyebrow}>Made to move with you</p>
          <h1 className={styles.title}>Shoes for every day</h1>
          <p className={styles.intro}>Thoughtfully made pairs, rooted in comfort and ready to go.</p>
        </div>
        <p className={styles.count} aria-live="polite">
          {loading ? 'Loading pairs…' : `${filteredProducts.length} ${filteredProducts.length === 1 ? 'pair' : 'pairs'}`}
        </p>
      </header>

      <section className={styles.filters} aria-label="Filter products">
        <h2 className={styles.filterHeading}>
          <LuSlidersHorizontal aria-hidden="true" />
          <span>Filter by</span>
        </h2>
        <label className={styles.filterField}>
          <span>Size</span>
          <select value={size} onChange={(event) => setSize(event.target.value)}>
            <option value="">All sizes</option>
            {sizes.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label className={styles.filterField}>
          <span>Colour</span>
          <select value={colour} onChange={(event) => setColour(event.target.value)}>
            <option value="">All colours</option>
            {colours.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <fieldset className={styles.priceFilter}>
          <legend>Price (ETB)</legend>
          <label>
            <span className={styles.srOnly}>Minimum price in ETB</span>
            <input
              type="number"
              min="0"
              inputMode="numeric"
              placeholder="Min"
              value={minimum}
              onChange={(event) => setMinimum(event.target.value)}
            />
          </label>
          <span aria-hidden="true">–</span>
          <label>
            <span className={styles.srOnly}>Maximum price in ETB</span>
            <input
              type="number"
              min="0"
              inputMode="numeric"
              placeholder="Max"
              value={maximum}
              onChange={(event) => setMaximum(event.target.value)}
            />
          </label>
        </fieldset>
        {hasFilters ? (
          <Button variant="text" type="button" className={styles.clearButton} onClick={clearFilters}>
            Clear filters
          </Button>
        ) : null}
      </section>

      {loading ? (
        <PageState
          kind="loading"
          title="Loading shoes"
          message="Fetching the latest products."
        />
      ) : loadError ? (
        <div className={styles.loadError}>
          <PageState kind="error" title="Could not load shoes" message={loadError} />
          <Button
            type="button"
            onClick={() => {
              setLoading(true)
              setLoadError('')
              setRetry((attempt) => attempt + 1)
            }}
          >
            Try again
          </Button>
        </div>
      ) : filteredProducts.length > 0 ? (
        <section className={styles.grid} aria-label="Products">
          {filteredProducts.map((product) => {
            const image = product.images
              .slice()
              .sort((a, b) => a.position - b.position)[0]
            return (
              <ProductCard
                key={product.id}
                product={product}
                image={image}
                colours={getProductColours(product)}
              />
            )
          })}
        </section>
      ) : (
        <PageState
          title={products.length === 0 ? 'No shoes available yet' : 'No pairs match those filters'}
          message={products.length === 0
            ? 'Please check back soon.'
            : 'Try a different size, colour or price range.'}
        />
      )}
    </div>
  )
}

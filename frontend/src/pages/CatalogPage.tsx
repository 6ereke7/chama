import { useState } from 'react'
import { LuSlidersHorizontal } from 'react-icons/lu'
import { Button } from '../components/Button'
import { PageState } from '../components/PageState'
import { ProductCard } from '../components/products/ProductCard'
import { getAvailableStock } from '../../data/variants'
import { useCatalog } from '../hooks/useCatalog'
import { filterProducts } from '../lib/productFilters'
import type { Variant } from '../types/domain'
import styles from './CatalogPage.module.css'

function getProductColours(productId: string, variants: Variant[]): string[] {
  return [...new Set(variants
    .filter((variant) => variant.productId === productId && variant.active && getAvailableStock(variant) > 0)
    .map((variant) => variant.colour))]
}

export function CatalogPage() {
  const { products, productImages, variants } = useCatalog()
  const activeProducts = products.filter((product) => product.active)
  const activeProductIds = new Set(activeProducts.map((product) => product.id))
  const availableVariants = variants.filter((variant) => (
    variant.active
    && activeProductIds.has(variant.productId)
    && getAvailableStock(variant) > 0
  ))
  const sizes = [...new Set(availableVariants.map((variant) => variant.size))].sort((a, b) => a - b)
  const colours = [...new Set(availableVariants.map((variant) => variant.colour))].sort()
  const [size, setSize] = useState('')
  const [colour, setColour] = useState('')
  const [minimum, setMinimum] = useState('')
  const [maximum, setMaximum] = useState('')

  const filteredProducts = filterProducts(activeProducts, availableVariants, {
    ...(size ? { size: Number(size) } : {}),
    ...(colour ? { colour } : {}),
    ...(minimum ? { minimumPriceSantim: Number(minimum) * 100 } : {}),
    ...(maximum ? { maximumPriceSantim: Number(maximum) * 100 } : {}),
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
        <p className={styles.count}>{filteredProducts.length} {filteredProducts.length === 1 ? 'pair' : 'pairs'}</p>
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

      {filteredProducts.length > 0 ? (
        <section className={styles.grid} aria-label="Products">
          {filteredProducts.map((product) => {
            const image = productImages
              .filter((item) => item.productId === product.id)
              .sort((a, b) => a.position - b.position)[0]
            if (!image) return null
            return (
              <ProductCard
                key={product.id}
                product={product}
                image={image}
                colours={getProductColours(product.id, variants)}
              />
            )
          })}
        </section>
      ) : (
        <PageState
          title="No pairs match those filters"
          message="Try a different size, colour or price range."
        />
      )}
    </div>
  )
}

import { useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router'
import { Button } from '../components/Button'
import { TextField } from '../components/TextField'
import { useAuth } from '../contexts/useAuth'
import { useCatalog } from '../contexts/useCatalog'
import type { Product } from '../types/domain'
import { formatPrice } from '../lib/currency'
import styles from './AdminPage.module.css'

const localImages = [
  '/images/products/abay-runner-black-front.svg',
  '/images/products/abay-runner-black-top.svg',
  '/images/products/abay-runner-sand-front.svg',
  '/images/products/enkoy-court-white-front.svg',
  '/images/products/enkoy-court-olive-front.svg',
  '/images/products/shewa-walk-brown-front.svg',
  '/images/products/tana-classic-navy-front.svg',
]

interface ProductDraft {
  id: string
  name: string
  slug: string
  description: string
  price: string
  image: string
}

function slugify(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

function draftFor(product: Product, image: string): ProductDraft {
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    price: (product.priceSantim / 100).toFixed(2),
    image,
  }
}

export function AdminProductsPage() {
  const { user } = useAuth()
  const { products, productImages, variants, saveProduct, createVariant, updateVariant, setVariantActive, setProductActive } = useCatalog()
  const [newProduct, setNewProduct] = useState<ProductDraft>({
    id: '',
    name: '',
    slug: '',
    description: '',
    price: '',
    image: localImages[0],
  })
  const [newVariant, setNewVariant] = useState({ productId: products[0]?.id ?? '', size: '', colour: '', stock: '0' })
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [stockDrafts, setStockDrafts] = useState<Record<string, string>>({})

  if (!user || user.role !== 'admin') return <Navigate to="/sign-in" replace />
  const admin = user

  function saveDraft(draft: ProductDraft, active = true) {
    const priceEtb = Number(draft.price)
    const product: Product = {
      id: draft.id || `product-${slugify(draft.name)}-${crypto.randomUUID().slice(0, 8)}`,
      name: draft.name.trim(),
      slug: slugify(draft.slug),
      description: draft.description.trim(),
      priceSantim: Math.round(priceEtb * 100),
      active,
    }
    const result = saveProduct(admin, product, draft.image, `${product.name} product illustration`)
    if (result) {
      setError(result)
      setMessage('')
      return false
    }
    setError('')
    setMessage(`${product.name} saved.`)
    return true
  }

  function handleCreateProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const draft = {
      ...newProduct,
      id: `product-${slugify(newProduct.name)}-${crypto.randomUUID().slice(0, 8)}`,
    }
    if (saveDraft(draft)) {
      setNewVariant((current) => ({ ...current, productId: draft.id }))
      setNewProduct({ id: '', name: '', slug: '', description: '', price: '', image: localImages[0] })
    }
  }

  function handleCreateVariant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = createVariant(admin, {
      productId: newVariant.productId,
      size: Number(newVariant.size),
      colour: newVariant.colour,
      stock: Number(newVariant.stock),
      active: true,
    })
    setError(result ?? '')
    setMessage(result ? '' : 'Variant added.')
    if (!result) setNewVariant({ ...newVariant, size: '', colour: '', stock: '0' })
  }

  function saveStock(variantId: string) {
    const variant = variants.find((item) => item.id === variantId)
    if (!variant) return
    const stock = Number(stockDrafts[variantId] ?? variant.stock)
    const result = updateVariant(admin, { ...variant, stock })
    setError(result ?? '')
    setMessage(result ? '' : 'Stock updated.')
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Admin · Products and stock</p>
          <h1>Manage products</h1>
          <p className={styles.intro}>Changes are saved to this browser’s demo catalogue.</p>
        </div>
        <nav className={styles.nav} aria-label="Admin navigation">
          <Link to="/admin">Dashboard</Link>
          <Link to="/admin/orders">Orders</Link>
        </nav>
      </header>
      <p className={styles.notice}>Images use the bundled local demo illustrations. New catalog data is browser-local and will not publish to a store or server.</p>
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      {message ? <p className={styles.message} role="status">{message}</p> : null}

      <section className={styles.section} aria-labelledby="create-product-title">
        <form className={styles.form} onSubmit={handleCreateProduct}>
          <h2 id="create-product-title">Add a product</h2>
          <div className={styles.fields}>
            <TextField
              label="Name"
              name="new-product-name"
              onChange={(event) => setNewProduct((draft) => ({
                ...draft,
                name: event.target.value,
                slug: slugify(event.target.value),
              }))}
              required
              value={newProduct.name}
            />
            <TextField label="URL slug" name="new-product-slug" onChange={(event) => setNewProduct((draft) => ({ ...draft, slug: event.target.value }))} required value={newProduct.slug} />
            <TextField label="Price (ETB)" name="new-product-price" min="0.01" onChange={(event) => setNewProduct((draft) => ({ ...draft, price: event.target.value }))} required step="0.01" type="number" value={newProduct.price} />
            <label>
              <span>Local product image</span>
              <select onChange={(event) => setNewProduct((draft) => ({ ...draft, image: event.target.value }))} value={newProduct.image}>
                {localImages.map((image) => <option key={image} value={image}>{image.split('/').at(-1)}</option>)}
              </select>
            </label>
            <label className={styles.wide}>
              <span>Description</span>
              <textarea onChange={(event) => setNewProduct((draft) => ({ ...draft, description: event.target.value }))} required value={newProduct.description} />
            </label>
          </div>
          <div className={styles.actions}><Button type="submit">Add product</Button></div>
        </form>
      </section>

      <section className={styles.section} aria-labelledby="add-variant-title">
        <form className={styles.form} onSubmit={handleCreateVariant}>
          <h2 id="add-variant-title">Add a size variant</h2>
          <div className={styles.fields}>
            <label>
              <span>Product</span>
              <select
                onChange={(event) => setNewVariant((current) => ({ ...current, productId: event.target.value }))}
                required
                value={newVariant.productId}
              >
                {products.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
            <TextField label="EU size" name="new-variant-size" min="1" onChange={(event) => setNewVariant((current) => ({ ...current, size: event.target.value }))} required type="number" value={newVariant.size} />
            <TextField label="Colour" name="new-variant-colour" onChange={(event) => setNewVariant((current) => ({ ...current, colour: event.target.value }))} required value={newVariant.colour} />
            <TextField label="Stock" name="new-variant-stock" min="0" onChange={(event) => setNewVariant((current) => ({ ...current, stock: event.target.value }))} required type="number" value={newVariant.stock} />
          </div>
          <Button disabled={products.length === 0} type="submit">Add variant</Button>
        </form>
      </section>

      <section className={styles.section} aria-labelledby="products-title">
        <div className={styles.sectionHeading}>
          <h2 id="products-title">Products and variants</h2>
          <p>{products.length} products</p>
        </div>
        {products.length === 0 ? <div className={styles.empty}>No products yet. Add the first product above.</div> : null}
        <div className={styles.cards}>
          {products.map((product) => {
            const image = productImages.find((item) => item.productId === product.id && item.position === 0)
            const productVariants = variants.filter((variant) => variant.productId === product.id)
            const initialDraft = draftFor(product, image?.url ?? localImages[0])
            return (
              <article className={`${styles.productCard} ${product.active ? '' : styles.hidden}`} key={product.id}>
                <img className={styles.productImage} src={image?.url ?? localImages[0]} alt={image?.alt ?? product.name} />
                <div className={styles.productBody}>
                  <div className={styles.productTop}>
                    <div>
                      <h3>{product.name}</h3>
                      <p className={styles.productMeta}>/{product.slug} · {formatPrice(product.priceSantim)}</p>
                    </div>
                    <Button
                      onClick={() => {
                        const result = setProductActive(admin, product.id, !product.active)
                        setError(result ?? '')
                        setMessage(result ? '' : `${product.active ? 'Hidden' : 'Published'} ${product.name}.`)
                      }}
                      type="button"
                      variant="secondary"
                    >
                      {product.active ? 'Hide product' : 'Publish'}
                    </Button>
                  </div>
                  <p className={styles.productDescription}>{product.description}</p>
                  <details className={styles.detailsForm}>
                    <summary>Edit product</summary>
                    <ProductEditor
                      initialDraft={initialDraft}
                      onSave={(draft) => saveDraft(draft, product.active)}
                    />
                  </details>
                  <div className={styles.variantList}>
                    <div className={styles.sectionHeading}>
                      <h3>Sizes and stock</h3>
                      <p>{productVariants.filter((variant) => variant.active).length} active variants</p>
                    </div>
                    {productVariants.length === 0 ? <p className={styles.stockHint}>No size variants. Add one below.</p> : null}
                    {productVariants.map((variant) => (
                      <div className={`${styles.variantRow} ${variant.active ? '' : styles.hidden}`} key={variant.id}>
                        <span className={styles.variantLabel}>{variant.colour} · EU {variant.size}</span>
                        <span className={styles.stockMeta}>{variant.reserved} reserved</span>
                        <div className={styles.stockForm}>
                          <label>
                            <span className={styles.srOnly}>Stock for {variant.colour} EU {variant.size}</span>
                            <input
                              aria-label={`Stock for ${variant.colour} EU ${variant.size}`}
                              min={variant.reserved}
                              onChange={(event) => setStockDrafts((current) => ({ ...current, [variant.id]: event.target.value }))}
                              type="number"
                              value={stockDrafts[variant.id] ?? String(variant.stock)}
                            />
                          </label>
                          <Button className={styles.smallButton} onClick={() => saveStock(variant.id)} type="button" variant="secondary">Save</Button>
                        </div>
                        <button
                          className={styles.toggleButton}
                          onClick={() => {
                            const result = setVariantActive(admin, variant.id, !variant.active)
                            setError(result ?? '')
                            setMessage(result ? '' : `${variant.active ? 'Hidden' : 'Shown'} ${variant.colour} EU ${variant.size}.`)
                          }}
                          type="button"
                        >
                          {variant.active ? 'Hide size' : 'Show size'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      </section>
    </div>
  )
}

function ProductEditor({
  initialDraft,
  onSave,
}: {
  initialDraft: ProductDraft
  onSave: (draft: ProductDraft) => boolean
}) {
  const [draft, setDraft] = useState(initialDraft)
  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault()
        if (onSave(draft)) event.currentTarget.closest('details')?.removeAttribute('open')
      }}
    >
      <div className={styles.fields}>
        <TextField label="Name" name={`name-${initialDraft.id}`} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} required value={draft.name} />
        <TextField label="URL slug" name={`slug-${initialDraft.id}`} onChange={(event) => setDraft((current) => ({ ...current, slug: event.target.value }))} required value={draft.slug} />
        <TextField label="Price (ETB)" name={`price-${initialDraft.id}`} min="0.01" onChange={(event) => setDraft((current) => ({ ...current, price: event.target.value }))} required step="0.01" type="number" value={draft.price} />
        <label>
          <span>Local product image</span>
          <select onChange={(event) => setDraft((current) => ({ ...current, image: event.target.value }))} value={draft.image}>
            {localImages.map((image) => <option key={image} value={image}>{image.split('/').at(-1)}</option>)}
          </select>
        </label>
        <label className={styles.wide}>
          <span>Description</span>
          <textarea onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))} required value={draft.description} />
        </label>
      </div>
      <Button type="submit">Save changes</Button>
    </form>
  )
}

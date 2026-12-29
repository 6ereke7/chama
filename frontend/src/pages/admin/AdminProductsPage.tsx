import axios from 'axios'
import { useEffect, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router'
import {
  createAdminProduct,
  createAdminVariant,
  getAdminProducts,
  updateAdminProduct,
  updateAdminVariant,
  type CreateProductInput,
  type ProductImageInput,
} from '../../api/adminCatalog'
import type { CatalogProduct } from '../../api/products'
import { Button } from '../../components/Button'
import { AdminNavigation } from '../../components/admin/AdminNavigation'
import { TextField } from '../../components/TextField'
import { useAuth } from '../../hooks/useAuth'
import { formatPrice } from '../../lib/currency'
import type { Product } from '../../types/domain'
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

function requestError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const body: unknown = error.response?.data
    if (typeof body === 'object' && body !== null && 'error' in body) {
      const apiError: unknown = body.error
      if (typeof apiError === 'object' && apiError !== null
        && 'message' in apiError && typeof apiError.message === 'string') {
        return apiError.message
      }
    }
  }
  return error instanceof Error ? error.message : 'The catalogue request failed. Please try again.'
}

function productImagesForSave(
  product: CatalogProduct | undefined,
  imageUrl: string,
  productName: string,
): ProductImageInput[] {
  const alt = `${productName} product illustration`
  if (!product || product.images.length === 0) {
    return [{ url: imageUrl, alt, position: 0 }]
  }

  let replacedPrimary = false
  const images = product.images.map((image) => {
    if (image.position === 0 && !replacedPrimary) {
      replacedPrimary = true
      return {
        url: imageUrl,
        alt,
        colour: image.colour || null,
        position: image.position,
      }
    }
    return {
      url: image.url,
      alt: image.alt,
      colour: image.colour || null,
      position: image.position,
    }
  })
  if (!replacedPrimary) images.unshift({ url: imageUrl, alt, colour: null, position: 0 })
  return images
}

export function AdminProductsPage() {
  const { user } = useAuth()
  const [products, setProducts] = useState<CatalogProduct[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [newProduct, setNewProduct] = useState<ProductDraft>({
    id: '',
    name: '',
    slug: '',
    description: '',
    price: '',
    image: localImages[0],
  })
  const [newVariant, setNewVariant] = useState({ productId: '', size: '', colour: '', stock: '0' })
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [stockDrafts, setStockDrafts] = useState<Record<string, string>>({})

  useEffect(() => {
    let cancelled = false
    getAdminProducts()
      .then((result) => {
        if (!cancelled) {
          setProducts(result)
          setLoadError('')
        }
      })
      .catch((loadFailure: unknown) => {
        if (!cancelled) setLoadError(requestError(loadFailure))
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (!user || user.role !== 'admin') return <Navigate to="/sign-in" replace />

  async function refreshProducts() {
    const latest = await getAdminProducts()
    setProducts(latest)
  }

  async function performMutation<T>(action: () => Promise<T>, successMessage: string): Promise<T | undefined> {
    setError('')
    setMessage('')
    setIsSaving(true)
    try {
      const result = await action()
      setMessage(successMessage)
      try {
        await refreshProducts()
        setLoadError('')
      } catch (refreshFailure) {
        setError(`Saved successfully, but the product list could not be refreshed: ${requestError(refreshFailure)}`)
      }
      return result
    } catch (failure) {
      setError(requestError(failure))
      return undefined
    } finally {
      setIsSaving(false)
    }
  }

  async function saveDraft(
    draft: ProductDraft,
    active = true,
    existing?: CatalogProduct,
  ): Promise<boolean> {
    const priceEtb = Number(draft.price)
    const priceSantim = Math.round(priceEtb * 100)
    if (!Number.isFinite(priceEtb) || !Number.isSafeInteger(priceSantim)
      || priceSantim < 1 || priceSantim > 2_147_483_647) {
      setError('Enter a valid price greater than zero.')
      setMessage('')
      return false
    }

    const productName = draft.name.trim()
    const payload = {
      name: productName,
      slug: slugify(draft.slug),
      description: draft.description.trim(),
      priceSantim,
      active,
      images: productImagesForSave(existing, draft.image, productName),
    }
    const savedProduct = await performMutation(
      () => existing
        ? updateAdminProduct(existing.id, payload)
        : createAdminProduct(payload satisfies CreateProductInput),
      `${productName} saved.`,
    )
    return savedProduct !== undefined
  }

  async function handleCreateProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const created = await performMutation(
      () => createAdminProduct({
        name: newProduct.name.trim(),
        slug: slugify(newProduct.slug),
        description: newProduct.description.trim(),
        priceSantim: Math.round(Number(newProduct.price) * 100),
        active: true,
        images: productImagesForSave(undefined, newProduct.image, newProduct.name.trim()),
      }),
      `${newProduct.name.trim()} saved.`,
    )
    if (created) {
      setNewVariant((current) => ({ ...current, productId: created.id }))
      setNewProduct({ id: '', name: '', slug: '', description: '', price: '', image: localImages[0] })
    }
  }

  async function handleCreateVariant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const created = await performMutation(
      () => createAdminVariant({
        productId: newVariant.productId,
        size: Number(newVariant.size),
        colour: newVariant.colour.trim(),
        stock: Number(newVariant.stock),
        active: true,
      }),
      'Variant added.',
    )
    if (created) setNewVariant((current) => ({ ...current, size: '', colour: '', stock: '0' }))
  }

  async function saveStock(variantId: string, currentStock: number) {
    const stock = Number(stockDrafts[variantId] ?? currentStock)
    const updated = await performMutation(
      () => updateAdminVariant(variantId, { stock }),
      'Stock updated.',
    )
    if (updated) {
      setStockDrafts((current) => ({ ...current, [variantId]: String(updated.stock) }))
    }
  }

  const selectedProductId = products.some((product) => product.id === newVariant.productId)
    ? newVariant.productId
    : products[0]?.id ?? ''

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Admin · Products and stock</p>
          <h1>Manage products</h1>
          <p className={styles.intro}>Product, variant, and stock changes are saved to the store.</p>
        </div>
        <AdminNavigation />
      </header>
      <p className={styles.notice}>Product records and bundled illustration URLs are saved on the server. Image uploads are not available yet.</p>
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      {message ? <p className={styles.message} role="status">{message}</p> : null}
      {loadError ? (
        <div className={styles.error} role="alert">
          <p>{loadError}</p>
          <Button
            onClick={async () => {
              setIsLoading(true)
              setLoadError('')
              try {
                await refreshProducts()
              } catch (failure) {
                setLoadError(requestError(failure))
              } finally {
                setIsLoading(false)
              }
            }}
            type="button"
            variant="secondary"
          >
            Retry loading products
          </Button>
        </div>
      ) : null}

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
              <span>Bundled demo image</span>
              <select onChange={(event) => setNewProduct((draft) => ({ ...draft, image: event.target.value }))} value={newProduct.image}>
                {localImages.map((image) => <option key={image} value={image}>{image.split('/').at(-1)}</option>)}
              </select>
            </label>
            <label className={styles.wide}>
              <span>Description</span>
              <textarea onChange={(event) => setNewProduct((draft) => ({ ...draft, description: event.target.value }))} required value={newProduct.description} />
            </label>
          </div>
          <div className={styles.actions}>
            <Button disabled={isSaving} isLoading={isSaving} type="submit">Add product</Button>
          </div>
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
                value={selectedProductId}
              >
                {products.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
            <TextField label="EU size" name="new-variant-size" min="1" onChange={(event) => setNewVariant((current) => ({ ...current, size: event.target.value }))} required type="number" value={newVariant.size} />
            <TextField label="Colour" name="new-variant-colour" onChange={(event) => setNewVariant((current) => ({ ...current, colour: event.target.value }))} required value={newVariant.colour} />
            <TextField label="Stock" name="new-variant-stock" min="0" onChange={(event) => setNewVariant((current) => ({ ...current, stock: event.target.value }))} required type="number" value={newVariant.stock} />
          </div>
          <Button disabled={products.length === 0 || isSaving} isLoading={isSaving} type="submit">Add variant</Button>
        </form>
      </section>

      <section className={styles.section} aria-labelledby="products-title">
        <div className={styles.sectionHeading}>
          <h2 id="products-title">Products and variants</h2>
          <p>{products.length} products</p>
        </div>
        {isLoading ? <div className={styles.empty} role="status">Loading products…</div> : null}
        {!isLoading && !loadError && products.length === 0
          ? <div className={styles.empty}>No products yet. Add the first product above.</div>
          : null}
        <div className={styles.cards}>
          {products.map((product) => {
            const image = product.images.find((item) => item.position === 0)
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
                      disabled={isSaving}
                      onClick={() => {
                        void performMutation(
                          () => updateAdminProduct(product.id, { active: !product.active }),
                          `${product.active ? 'Hidden' : 'Published'} ${product.name}.`,
                        )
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
                      key={`${product.id}:${product.slug}:${product.priceSantim}:${product.description}:${image?.url ?? ''}`}
                      initialDraft={initialDraft}
                      isSaving={isSaving}
                      onSave={(draft) => saveDraft(draft, product.active, product)}
                    />
                  </details>
                  <div className={styles.variantList}>
                    <div className={styles.sectionHeading}>
                      <h3>Sizes and stock</h3>
                      <p>{product.variants.filter((variant) => variant.active).length} active variants</p>
                    </div>
                    {product.variants.length === 0 ? <p className={styles.stockHint}>No size variants. Add one below.</p> : null}
                    {product.variants.map((variant) => (
                      <div className={`${styles.variantRow} ${variant.active ? '' : styles.hidden}`} key={variant.id}>
                        <span className={styles.variantLabel}>{variant.colour} · EU {variant.size}</span>
                        <span className={styles.stockMeta}>{variant.reserved} reserved</span>
                        <div className={styles.stockForm}>
                          <label>
                            <span className={styles.srOnly}>Stock for {variant.colour} EU {variant.size}</span>
                            <input
                              aria-label={`Stock for ${variant.colour} EU ${variant.size}`}
                              disabled={isSaving}
                              min={variant.reserved}
                              onChange={(event) => setStockDrafts((current) => ({ ...current, [variant.id]: event.target.value }))}
                              type="number"
                              value={stockDrafts[variant.id] ?? String(variant.stock)}
                            />
                          </label>
                          <Button className={styles.smallButton} disabled={isSaving} onClick={() => void saveStock(variant.id, variant.stock)} type="button" variant="secondary">Save</Button>
                        </div>
                        <button
                          className={styles.toggleButton}
                          disabled={isSaving}
                          onClick={() => {
                            void performMutation(
                              () => updateAdminVariant(variant.id, { active: !variant.active }),
                              `${variant.active ? 'Hidden' : 'Shown'} ${variant.colour} EU ${variant.size}.`,
                            )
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
  isSaving,
  onSave,
}: {
  initialDraft: ProductDraft
  isSaving: boolean
  onSave: (draft: ProductDraft) => Promise<boolean>
}) {
  const [draft, setDraft] = useState(initialDraft)
  return (
    <form
      className={styles.form}
      onSubmit={async (event) => {
        event.preventDefault()
        const form = event.currentTarget
        if (await onSave(draft)) form.closest('details')?.removeAttribute('open')
      }}
    >
      <div className={styles.fields}>
        <TextField label="Name" name={`name-${initialDraft.id}`} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} required value={draft.name} />
        <TextField label="URL slug" name={`slug-${initialDraft.id}`} onChange={(event) => setDraft((current) => ({ ...current, slug: event.target.value }))} required value={draft.slug} />
        <TextField label="Price (ETB)" name={`price-${initialDraft.id}`} min="0.01" onChange={(event) => setDraft((current) => ({ ...current, price: event.target.value }))} required step="0.01" type="number" value={draft.price} />
        <label>
          <span>Bundled demo image</span>
          <select onChange={(event) => setDraft((current) => ({ ...current, image: event.target.value }))} value={draft.image}>
            {!localImages.includes(draft.image) ? <option value={draft.image}>Keep current image · {draft.image}</option> : null}
            {localImages.map((image) => <option key={image} value={image}>{image.split('/').at(-1)}</option>)}
          </select>
        </label>
        <label className={styles.wide}>
          <span>Description</span>
          <textarea onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))} required value={draft.description} />
        </label>
      </div>
      <Button disabled={isSaving} isLoading={isSaving} type="submit">Save changes</Button>
    </form>
  )
}

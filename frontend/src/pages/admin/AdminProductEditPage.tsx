import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import {
  createAdminProduct, createAdminVariant, getAdminProducts, updateAdminProduct, updateAdminVariant,
} from '../../api/adminCatalog'
import { uploadProductImage } from '../../api/admin'
import type { CatalogProduct, Category } from '../../api/products'
import { AdminNavigation } from '../../components/admin/AdminNavigation'
import { Button } from '../../components/Button'
import { PageState } from '../../components/PageState'
import { TextField } from '../../components/TextField'
import { requestError } from '../../lib/requestError'
import styles from './AdminPage.module.css'
import list from './Products.module.css'

type ImageDraft = { url: string; alt: string; colour: string }

const slugify = (value: string) => value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

export function AdminProductEditPage() {
  const { productId } = useParams()
  const [product, setProduct] = useState<CatalogProduct | null>(null)
  const [error, setError] = useState('')
  const isNew = productId === undefined

  useEffect(() => {
    if (isNew) return
    let cancelled = false
    getAdminProducts()
      .then((all) => {
        if (cancelled) return
        const found = all.find((item) => item.id === productId)
        if (found) setProduct(found)
        else setError('This product does not exist.')
      })
      .catch((failure: unknown) => { if (!cancelled) setError(requestError(failure)) })
    return () => { cancelled = true }
  }, [isNew, productId])

  const current = product?.id === productId ? product : null

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}><Link to="/admin/products">← All products</Link></p>
          <h1>{isNew ? 'Add a product' : current?.name ?? 'Product'}</h1>
        </div>
        <AdminNavigation />
      </header>
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      {isNew ? <Details product={null} onSaved={setProduct} /> : null}
      {!isNew && !current && !error ? <PageState kind="loading" title="Loading product" message="One moment." /> : null}
      {current ? (
        <>
          <Details key={current.id} product={current} onSaved={setProduct} />
          <Stock key={`stock-${current.id}`} product={current} onSaved={setProduct} />
        </>
      ) : null}
    </div>
  )
}

function Details({ product, onSaved }: { product: CatalogProduct | null; onSaved: (product: CatalogProduct) => void }) {
  const navigate = useNavigate()
  const [name, setName] = useState(product?.name ?? '')
  const [slug, setSlug] = useState(product?.slug ?? '')
  const [price, setPrice] = useState(product ? String(product.priceSantim / 100) : '')
  const [description, setDescription] = useState(product?.description ?? '')
  const [category, setCategory] = useState<Category>(product?.category ?? 'sneakers')
  const [images, setImages] = useState<ImageDraft[]>(
    () => product?.images.map(({ url, alt, colour }) => ({ url, alt, colour: colour ?? '' })) ?? [],
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function upload(file: File | undefined) {
    if (!file) return
    setError('')
    setMessage('')
    if (file.size > 2 * 1024 * 1024) return setError('Choose an image up to 2 MB.')
    setBusy(true)
    try {
      const url = await uploadProductImage(file)
      setImages((current) => [...current, { url, alt: name.trim() || 'Product photo', colour: '' }])
      setMessage('Image uploaded. Save the product to keep it.')
    } catch (failure) {
      setError(requestError(failure))
    } finally {
      setBusy(false)
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    setError('')
    setMessage('')
    const priceSantim = Math.round(Number(price) * 100)
    if (!Number.isSafeInteger(priceSantim) || priceSantim < 1) return setError('Enter a price greater than zero.')
    const input = {
      name: name.trim(),
      slug: slugify(slug),
      description: description.trim(),
      priceSantim,
      category,
      images: images.map((image, position) => ({ url: image.url, alt: image.alt.trim(), colour: image.colour.trim() || null, position })),
    }
    setBusy(true)
    try {
      // New products start hidden, so shoppers never see one without sizes
      const saved = product ? await updateAdminProduct(product.id, input) : await createAdminProduct({ ...input, active: false })
      onSaved(saved)
      if (product) setMessage('Saved.')
      else navigate(`/admin/products/${saved.id}`)
    } catch (failure) {
      setError(requestError(failure))
    } finally {
      setBusy(false)
    }
  }

  async function toggle() {
    if (!product) return
    setBusy(true)
    setError('')
    try {
      onSaved(await updateAdminProduct(product.id, { active: !product.active }))
      setMessage(product.active ? 'Product hidden from the shop.' : 'Product published.')
    } catch (failure) {
      setError(requestError(failure))
    } finally {
      setBusy(false)
    }
  }

  const update = (index: number, change: Partial<ImageDraft>) =>
    setImages((current) => current.map((image, i) => i === index ? { ...image, ...change } : image))

  return (
    <form className={styles.form} onSubmit={save}>
      <h2>Details</h2>
      {product && !product.active ? <p className={styles.notice}>This product is hidden. Add sizes below, then publish it.</p> : null}
      <div className={styles.fields}>
        <TextField label="Name" name="name" required value={name} onChange={(event) => { setName(event.target.value); if (!product) setSlug(slugify(event.target.value)) }} />
        <TextField label="URL slug" name="slug" required value={slug} onChange={(event) => setSlug(event.target.value)} />
        <TextField label="Price (ETB)" name="price" required min="0.01" step="0.01" type="number" value={price} onChange={(event) => setPrice(event.target.value)} />
        <label><span>Collection</span>
          <select value={category} onChange={(event) => setCategory(event.target.value as Category)}>
            <option value="sneakers">Sneakers</option><option value="boots">Boots</option><option value="sandals">Sandals and loafers</option>
          </select>
        </label>
        <label className={styles.wide}><span>Description</span><textarea required value={description} onChange={(event) => setDescription(event.target.value)} /></label>
      </div>

      <h2>Images</h2>
      <p className={styles.stockHint}>The first image is the main one. JPEG, PNG or WebP, up to 2 MB.</p>
      <ul className={list.gallery}>
        {images.map((image, index) => (
          <li key={image.url}>
            <img alt={image.alt} src={image.url} />
            <label><span>Colour</span><input value={image.colour} onChange={(event) => update(index, { colour: event.target.value })} /></label>
            <label><span>Alt text</span><input value={image.alt} onChange={(event) => update(index, { alt: event.target.value })} /></label>
            <div className={list.actions}>
              {index === 0 ? <span>Main image</span> : <button type="button" onClick={() => setImages((current) => [image, ...current.filter((item) => item !== image)])}>Make main</button>}
              <button type="button" onClick={() => setImages((current) => current.filter((item) => item !== image))}>Remove</button>
            </div>
          </li>
        ))}
      </ul>
      <label className={list.upload}>
        <span>Upload an image</span>
        <input accept="image/jpeg,image/png,image/webp" disabled={busy} type="file" onChange={(event) => { void upload(event.target.files?.[0]); event.target.value = '' }} />
      </label>

      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      {message ? <p className={styles.message} role="status">{message}</p> : null}
      <div className={styles.actions}>
        <Button isLoading={busy} type="submit">{product ? 'Save details' : 'Create product'}</Button>
        {product ? <Button disabled={busy} onClick={() => void toggle()} type="button" variant="secondary">{product.active ? 'Hide product' : 'Publish'}</Button> : null}
      </div>
    </form>
  )
}

function Stock({ product, onSaved }: { product: CatalogProduct; onSaved: (product: CatalogProduct) => void }) {
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [range, setRange] = useState({ colour: '', from: '36', to: '45', stock: '2' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const colours = [...new Set(product.variants.map((variant) => variant.colour))]
  const changed = product.variants.filter((variant) => drafts[variant.id] !== undefined && drafts[variant.id] !== String(variant.stock))

  async function run(action: () => Promise<string>) {
    setBusy(true)
    setError('')
    setMessage('')
    let done = ''
    try {
      done = await action()
    } catch (failure) {
      setError(requestError(failure))
    }
    try {
      // reload even after a failure: some changes may have been saved
      const latest = (await getAdminProducts()).find((item) => item.id === product.id)
      if (latest) onSaved(latest)
      setMessage(done)
    } catch (failure) {
      setError(requestError(failure))
    }
    setBusy(false)
  }

  const saveStock = () => run(async () => {
    for (const variant of changed) {
      const stock = Number(drafts[variant.id])
      if (drafts[variant.id] === '' || !Number.isInteger(stock) || stock < variant.reserved) {
        throw new Error(`${variant.colour} EU ${variant.size}: stock must be a whole number, at least ${variant.reserved}.`)
      }
      await updateAdminVariant(variant.id, { stock })
    }
    setDrafts({})
    return `Updated ${changed.length} size(s).`
  })

  function addRange(event: FormEvent) {
    event.preventDefault()
    const colour = range.colour.trim()
    const from = Number(range.from)
    const to = Number(range.to)
    if (!colour || from < 1 || to < from || to - from > 20) return setError('Enter a colour and a size range of up to 21 sizes.')
    void run(async () => {
      let added = 0
      for (let size = from; size <= to; size += 1) {
        if (product.variants.some((v) => v.size === size && v.colour.toLowerCase() === colour.toLowerCase())) continue
        await createAdminVariant({ productId: product.id, size, colour, stock: Number(range.stock), active: true })
        added += 1
      }
      return added ? `Added ${added} size(s).` : 'Those sizes already exist.'
    })
  }

  return (
    <section className={styles.form}>
      <h2>Sizes and stock</h2>
      {colours.length === 0 ? <p className={styles.stockHint}>No sizes yet.</p> : null}
      {colours.map((colour) => (
        <fieldset className={list.colour} key={colour}>
          <legend>{colour}</legend>
          <div className={list.sizes}>
            {product.variants.filter((variant) => variant.colour === colour).sort((a, b) => a.size - b.size).map((variant) => (
              <div className={`${list.size} ${variant.active ? '' : list.off}`} key={variant.id}>
                <label>
                  <span>EU {variant.size}</span>
                  <input aria-label={`Stock for ${colour} EU ${variant.size}`} disabled={busy} min={variant.reserved} type="number"
                    value={drafts[variant.id] ?? String(variant.stock)}
                    onChange={(event) => setDrafts((current) => ({ ...current, [variant.id]: event.target.value }))} />
                </label>
                {variant.reserved > 0 ? <small>{variant.reserved} reserved</small> : null}
                <button disabled={busy} type="button" aria-label={`${variant.active ? 'Hide' : 'Show'} ${colour} EU ${variant.size}`}
                  onClick={() => void run(async () => { await updateAdminVariant(variant.id, { active: !variant.active }); return 'Size updated.' })}>
                  {variant.active ? 'Hide' : 'Show'}
                </button>
              </div>
            ))}
          </div>
        </fieldset>
      ))}
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      {message ? <p className={styles.message} role="status">{message}</p> : null}
      <div className={styles.actions}>
        <Button disabled={changed.length === 0} isLoading={busy} onClick={() => void saveStock()} type="button">Save stock ({changed.length})</Button>
      </div>

      <form className={styles.section} onSubmit={addRange}>
        <h3>Add a colour or more sizes</h3>
        <div className={styles.filters}>
          <label><span>Colour</span><input required list="colours" value={range.colour} onChange={(event) => setRange({ ...range, colour: event.target.value })} /></label>
          <datalist id="colours">{colours.map((colour) => <option key={colour} value={colour} />)}</datalist>
          <label><span>From size</span><input required min="1" type="number" value={range.from} onChange={(event) => setRange({ ...range, from: event.target.value })} /></label>
          <label><span>To size</span><input required min="1" type="number" value={range.to} onChange={(event) => setRange({ ...range, to: event.target.value })} /></label>
          <label><span>Pairs of each</span><input required min="0" type="number" value={range.stock} onChange={(event) => setRange({ ...range, stock: event.target.value })} /></label>
          <Button disabled={busy} type="submit" variant="secondary">Add sizes</Button>
        </div>
      </form>
    </section>
  )
}

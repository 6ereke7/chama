import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { LuPlus } from 'react-icons/lu'
import { getAdminProducts, updateAdminProduct } from '../../api/adminCatalog'
import type { CatalogProduct } from '../../api/products'
import { AdminNavigation } from '../../components/admin/AdminNavigation'
import { PageState } from '../../components/PageState'
import { formatPrice } from '../../lib/currency'
import { requestError } from '../../lib/requestError'
import styles from './AdminPage.module.css'
import list from './Products.module.css'

function stockOf(product: CatalogProduct) {
  const active = product.variants.filter((variant) => variant.active)
  return {
    pairs: active.reduce((sum, variant) => sum + variant.stock - variant.reserved, 0),
    soldOut: active.filter((variant) => variant.stock - variant.reserved === 0).length,
    low: active.filter((variant) => { const left = variant.stock - variant.reserved; return left === 1 }).length,
  }
}

export function AdminProductsPage() {
  const [products, setProducts] = useState<CatalogProduct[] | null>(null)
  const [search, setSearch] = useState('')
  const [visibility, setVisibility] = useState('all')
  const [stock, setStock] = useState('all')
  const [sort, setSort] = useState('name')
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    getAdminProducts()
      .then((result) => { if (!cancelled) setProducts(result) })
      .catch((failure: unknown) => { if (!cancelled) setError(requestError(failure)) })
    return () => { cancelled = true }
  }, [])

  async function toggle(product: CatalogProduct) {
    setBusyId(product.id)
    setError('')
    try {
      const updated = await updateAdminProduct(product.id, { active: !product.active })
      setProducts((current) => current?.map((item) => item.id === updated.id ? updated : item) ?? null)
    } catch (failure) {
      setError(requestError(failure))
    } finally {
      setBusyId('')
    }
  }

  const term = search.trim().toLowerCase()
  const visible = (products ?? [])
    .filter((product) => !term || `${product.name} ${product.slug}`.toLowerCase().includes(term))
    .filter((product) => visibility === 'all' || product.active === (visibility === 'published'))
    .filter((product) => stock === 'all' || (stock === 'low' ? stockOf(product).low > 0 : stockOf(product).soldOut > 0))
    .sort((a, b) => sort === 'price' ? a.priceSantim - b.priceSantim
      : sort === 'stock' ? stockOf(a).pairs - stockOf(b).pairs
        : a.name.localeCompare(b.name))

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Admin</p>
          <h1>Products</h1>
        </div>
        <AdminNavigation />
      </header>
      <div className={styles.filters}>
        <label><span>Search</span><input onChange={(event) => setSearch(event.target.value)} placeholder="Name or slug" type="search" value={search} /></label>
        <label><span>Visibility</span>
          <select onChange={(event) => setVisibility(event.target.value)} value={visibility}>
            <option value="all">All</option><option value="published">Published</option><option value="hidden">Hidden</option>
          </select>
        </label>
        <label><span>Stock</span>
          <select onChange={(event) => setStock(event.target.value)} value={stock}>
            <option value="all">Any</option><option value="low">Has low sizes</option><option value="out">Has sold-out sizes</option>
          </select>
        </label>
        <label><span>Sort by</span>
          <select onChange={(event) => setSort(event.target.value)} value={sort}>
            <option value="name">Name</option><option value="price">Price, low first</option><option value="stock">Stock, low first</option>
          </select>
        </label>
        <Link className={list.add} to="/admin/products/new"><LuPlus aria-hidden="true" /> Add product</Link>
      </div>
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      {!products && !error ? <PageState kind="loading" title="Loading products" message="One moment." /> : null}
      {products ? <p className={styles.stockHint}>{visible.length} of {products.length} products</p> : null}
      <ul className={list.list}>
        {visible.map((product) => {
          const { pairs, low, soldOut } = stockOf(product)
          const image = product.images[0]
          return (
            <li className={list.row} key={product.id}>
              {image ? <img alt="" className={list.thumb} loading="lazy" src={image.url} /> : <span className={list.thumb} />}
              <div className={list.name}>
                <Link to={`/admin/products/${product.id}`}>{product.name}</Link>
                <span>{formatPrice(product.priceSantim)}{product.active ? '' : ' · Hidden'}</span>
              </div>
              <div className={list.stock}>
                <strong>{pairs} pairs</strong>
                <span>{[soldOut ? `${soldOut} sold out` : '', low ? `${low} low` : ''].filter(Boolean).join(', ') || 'All sizes stocked'}</span>
              </div>
              <div className={list.actions}>
                <Link to={`/admin/products/${product.id}`} aria-label={`Edit ${product.name}`}>Edit</Link>
                <button disabled={busyId === product.id} onClick={() => void toggle(product)} type="button">{product.active ? 'Hide' : 'Publish'}</button>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

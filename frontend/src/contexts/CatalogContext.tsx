import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { products as initialProducts, productImages as initialImages } from '../../data/products'
import { variants as initialVariants } from '../../data/variants'
import type { CatalogProduct } from '../api/products'
import type { Product, ProductImage, User, Variant } from '../types/domain'
import { CatalogContext } from './CatalogStore'

const STORAGE_KEY = 'chama-catalog-v1'

interface CatalogState {
  products: Product[]
  productImages: ProductImage[]
  variants: Variant[]
}

const initialState: CatalogState = {
  products: initialProducts,
  productImages: initialImages,
  variants: initialVariants,
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isProduct(value: unknown): value is Product {
  return isRecord(value)
    && typeof value.id === 'string'
    && typeof value.name === 'string'
    && typeof value.slug === 'string'
    && typeof value.description === 'string'
    && Number.isInteger(value.priceSantim)
    && typeof value.active === 'boolean'
}

function isProductImage(value: unknown): value is ProductImage {
  return isRecord(value)
    && typeof value.id === 'string'
    && typeof value.productId === 'string'
    && typeof value.url === 'string'
    && typeof value.alt === 'string'
    && typeof value.colour === 'string'
    && Number.isInteger(value.position)
}

function isVariant(value: unknown): value is Variant {
  return isRecord(value)
    && typeof value.id === 'string'
    && typeof value.productId === 'string'
    && Number.isInteger(value.size)
    && typeof value.colour === 'string'
    && Number.isInteger(value.stock)
    && Number.isInteger(value.reserved)
    && (value.active === undefined || typeof value.active === 'boolean')
}

function readCatalog(): CatalogState {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === null) return initialState
    const parsed: unknown = JSON.parse(saved)
    if (!isRecord(parsed)) throw new TypeError('Saved catalogue has an invalid shape')
    const catalog = parsed
    if (!Array.isArray(catalog.products) || !Array.isArray(catalog.productImages) || !Array.isArray(catalog.variants)) {
      throw new TypeError('Saved catalogue is missing product, image or variant lists')
    }
    if (!catalog.products.every(isProduct) || !catalog.productImages.every(isProductImage) || !catalog.variants.every(isVariant)) {
      throw new TypeError('Saved catalogue contains invalid records')
    }
    return {
      products: catalog.products,
      productImages: catalog.productImages,
      variants: catalog.variants.map((variant) => ({ ...variant, active: variant.active ?? true })),
    }
  } catch (error) {
    console.error('Could not load saved catalogue. Starting with the demo catalogue.', error)
    return initialState
  }
}

function canManage(user: User): boolean {
  return user.role === 'admin'
}

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [catalog, setCatalog] = useState<CatalogState>(readCatalog)

  const syncProduct = useCallback((product: CatalogProduct) => {
    setCatalog((current) => ({
      products: [...current.products.filter((item) => item.id !== product.id), product],
      productImages: [
        ...current.productImages.filter((image) => image.productId !== product.id),
        ...product.images,
      ],
      variants: [
        ...current.variants.filter((variant) => variant.productId !== product.id),
        ...product.variants,
      ],
    }))
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(catalog))
    } catch (error) {
      console.error('Could not save catalogue changes in this browser.', error)
    }
  }, [catalog])

  const saveProduct = useCallback((
    user: User,
    product: Product,
    imageUrl: string,
    imageAlt: string,
  ): string | null => {
    if (!canManage(user)) return 'Only an admin can manage products.'
    if (!product.name.trim() || !product.slug.trim() || !product.description.trim()) {
      return 'Enter a product name, URL slug, and description.'
    }
    if (!Number.isInteger(product.priceSantim) || product.priceSantim < 1) {
      return 'Enter a valid price greater than zero.'
    }
    const duplicateSlug = catalog.products.some(
      (item) => item.slug === product.slug && item.id !== product.id,
    )
    if (duplicateSlug) return 'That product URL slug is already in use.'

    setCatalog((current) => {
      const exists = current.products.some((item) => item.id === product.id)
      const nextProducts = exists
        ? current.products.map((item) => item.id === product.id ? product : item)
        : [product, ...current.products]
      const imageId = `image-${product.id}-primary`
      const nextImage: ProductImage = {
        id: imageId,
        productId: product.id,
        url: imageUrl,
        alt: imageAlt.trim() || `${product.name}, product image`,
        colour: current.variants.find((variant) => variant.productId === product.id && variant.active)?.colour ?? 'Default',
        position: 0,
      }
      const existingImageIndex = current.productImages.findIndex(
        (image) => image.productId === product.id && image.position === 0,
      )
      const nextImages = existingImageIndex >= 0
        ? current.productImages.map((image, index) => index === existingImageIndex ? { ...image, ...nextImage, id: image.id } : image)
        : [nextImage, ...current.productImages]
      return { ...current, products: nextProducts, productImages: nextImages }
    })
    return null
  }, [catalog.products])

  const createVariant = useCallback((
    user: User,
    variant: Omit<Variant, 'id' | 'reserved'>,
  ): string | null => {
    if (!canManage(user)) return 'Only an admin can manage stock.'
    if (!catalog.products.some((product) => product.id === variant.productId)) return 'Choose an existing product.'
    if (!Number.isInteger(variant.size) || variant.size < 1 || !variant.colour.trim()) {
      return 'Enter a valid shoe size and colour.'
    }
    if (!Number.isInteger(variant.stock) || variant.stock < 0) return 'Stock must be zero or more.'
    if (catalog.variants.some((item) => (
      item.productId === variant.productId
      && item.size === variant.size
      && item.colour.toLowerCase() === variant.colour.trim().toLowerCase()
    ))) return 'That size and colour variant already exists.'

    setCatalog((current) => ({
      ...current,
      variants: [{
        ...variant,
        id: `variant-${crypto.randomUUID()}`,
        colour: variant.colour.trim(),
        reserved: 0,
        active: true,
      }, ...current.variants],
    }))
    return null
  }, [catalog.products, catalog.variants])

  const updateVariant = useCallback((user: User, variant: Variant): string | null => {
    if (!canManage(user)) return 'Only an admin can manage stock.'
    if (!Number.isInteger(variant.stock) || variant.stock < variant.reserved) {
      return `Stock cannot be below the ${variant.reserved} unit(s) currently reserved.`
    }
    setCatalog((current) => ({
      ...current,
      variants: current.variants.map((item) => item.id === variant.id ? variant : item),
    }))
    return null
  }, [])

  const setVariantActive = useCallback((user: User, variantId: string, active: boolean): string | null => {
    if (!canManage(user)) return 'Only an admin can manage stock.'
    if (!catalog.variants.some((variant) => variant.id === variantId)) return 'This size variant could not be found.'
    setCatalog((current) => ({
      ...current,
      variants: current.variants.map((item) => item.id === variantId ? { ...item, active } : item),
    }))
    return null
  }, [catalog.variants])

  const setProductActive = useCallback((user: User, productId: string, active: boolean): string | null => {
    if (!canManage(user)) return 'Only an admin can manage products.'
    if (!catalog.products.some((product) => product.id === productId)) return 'This product could not be found.'
    setCatalog((current) => ({
      ...current,
      products: current.products.map((product) => product.id === productId ? { ...product, active } : product),
    }))
    return null
  }, [catalog.products])

  const value = useMemo(() => ({
    ...catalog,
    syncProduct,
    saveProduct,
    createVariant,
    updateVariant,
    setVariantActive,
    setProductActive,
  }), [catalog, syncProduct, saveProduct, createVariant, updateVariant, setVariantActive, setProductActive])

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>
}

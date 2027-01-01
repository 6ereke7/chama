import { apiClient } from './client'
import type { Product, ProductImage, Variant } from '../types/domain'

export type Category = 'sneakers' | 'boots' | 'sandals'

export interface CatalogProduct extends Product {
  category: Category
  images: ProductImage[]
  variants: Variant[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value)
}

export function parseCatalogProduct(value: unknown): CatalogProduct {
  if (!isRecord(value)
    || typeof value.id !== 'string'
    || typeof value.name !== 'string'
    || typeof value.slug !== 'string'
    || (typeof value.description !== 'string' && value.description !== null)
    || !isInteger(value.priceSantim)
    || typeof value.active !== 'boolean'
    || !Array.isArray(value.images)
    || !Array.isArray(value.variants)) {
    throw new Error('The catalogue service returned an invalid product.')
  }

  const images = value.images.map((image): ProductImage => {
    if (!isRecord(image)
      || typeof image.id !== 'string'
      || typeof image.productId !== 'string'
      || typeof image.url !== 'string'
      || typeof image.alt !== 'string'
      || (typeof image.colour !== 'string' && image.colour !== null)
      || !isInteger(image.position)) {
      throw new Error(`The catalogue service returned an invalid image for "${value.name}".`)
    }
    return {
      id: image.id,
      productId: image.productId,
      url: image.url,
      alt: image.alt,
      colour: image.colour ?? '',
      position: image.position,
    }
  })

  const variants = value.variants.map((variant): Variant => {
    if (!isRecord(variant)
      || typeof variant.id !== 'string'
      || typeof variant.productId !== 'string'
      || !isInteger(variant.size)
      || typeof variant.colour !== 'string'
      || !isInteger(variant.stock)
      || !isInteger(variant.reserved)
      || typeof variant.active !== 'boolean') {
      throw new Error(`The catalogue service returned an invalid variant for "${value.name}".`)
    }
    return {
      id: variant.id,
      productId: variant.productId,
      size: variant.size,
      colour: variant.colour,
      stock: variant.stock,
      reserved: variant.reserved,
      active: variant.active,
    }
  })

  return {
    id: value.id,
    name: value.name,
    slug: value.slug,
    description: value.description ?? '',
    priceSantim: value.priceSantim,
    category: value.category === 'boots' || value.category === 'sandals' ? value.category : 'sneakers',
    active: value.active,
    images,
    variants,
  }
}

export async function getProducts(): Promise<CatalogProduct[]> {
  const response = await apiClient.get<unknown>('/products')
  if (!isRecord(response.data) || !Array.isArray(response.data.products)) {
    throw new Error('The catalogue service returned an invalid product list.')
  }
  return response.data.products.map(parseCatalogProduct)
}

export async function getProduct(slug: string): Promise<CatalogProduct> {
  const response = await apiClient.get<unknown>(`/products/${encodeURIComponent(slug)}`)
  if (!isRecord(response.data) || !('product' in response.data)) {
    throw new Error('The catalogue service returned an invalid product response.')
  }
  return parseCatalogProduct(response.data.product)
}

import { apiClient } from './client'
import { parseCatalogProduct, type CatalogProduct, type Category } from './products'
import type { Product, Variant } from '../types/domain'

export interface ProductImageInput {
  url: string
  alt: string
  colour?: string | null
  position: number
}

export type CreateProductInput = Omit<Product, 'id'> & {
  category: Category
  images: ProductImageInput[]
}

export type UpdateProductInput = Partial<Omit<Product, 'id'>> & {
  category?: Category
  images?: ProductImageInput[]
}

export interface CreateVariantInput {
  productId: string
  size: number
  colour: string
  stock: number
  active: boolean
}

export type UpdateVariantInput = Partial<Omit<CreateVariantInput, 'productId'>> & {
  productId?: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value)
}

function toNumericId(id: string): number {
  const numericId = Number(id)
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(numericId)) {
    throw new Error('The catalogue service returned an invalid record ID.')
  }
  return numericId
}

function parseVariant(value: unknown): Variant {
  if (!isRecord(value)
    || typeof value.id !== 'string'
    || typeof value.productId !== 'string'
    || !isInteger(value.size)
    || typeof value.colour !== 'string'
    || !isInteger(value.stock)
    || !isInteger(value.reserved)
    || typeof value.active !== 'boolean') {
    throw new Error('The catalogue service returned an invalid variant.')
  }
  return {
    id: value.id,
    productId: value.productId,
    size: value.size,
    colour: value.colour,
    stock: value.stock,
    reserved: value.reserved,
    active: value.active,
  }
}

function parseProductResponse(data: unknown): CatalogProduct {
  if (!isRecord(data) || !('product' in data)) {
    throw new Error('The catalogue service returned an invalid product response.')
  }
  return parseCatalogProduct(data.product)
}

function parseVariantResponse(data: unknown): Variant {
  if (!isRecord(data) || !('variant' in data)) {
    throw new Error('The catalogue service returned an invalid variant response.')
  }
  return parseVariant(data.variant)
}

export async function getAdminProducts(): Promise<CatalogProduct[]> {
  const response = await apiClient.get<unknown>('/products/admin')
  if (!isRecord(response.data) || !Array.isArray(response.data.products)) {
    throw new Error('The catalogue service returned an invalid product list.')
  }
  return response.data.products.map(parseCatalogProduct)
}

export async function createAdminProduct(input: CreateProductInput): Promise<CatalogProduct> {
  const response = await apiClient.post<unknown>('/products', input)
  return parseProductResponse(response.data)
}

export async function updateAdminProduct(id: string, input: UpdateProductInput): Promise<CatalogProduct> {
  const response = await apiClient.patch<unknown>(`/products/${toNumericId(id)}`, input)
  return parseProductResponse(response.data)
}

export async function createAdminVariant(input: CreateVariantInput): Promise<Variant> {
  const response = await apiClient.post<unknown>('/variants', {
    ...input,
    productId: toNumericId(input.productId),
  })
  return parseVariantResponse(response.data)
}

export async function updateAdminVariant(id: string, input: UpdateVariantInput): Promise<Variant> {
  const response = await apiClient.patch<unknown>(`/variants/${toNumericId(id)}`, {
    ...input,
    ...(input.productId === undefined ? {} : { productId: toNumericId(input.productId) }),
  })
  return parseVariantResponse(response.data)
}

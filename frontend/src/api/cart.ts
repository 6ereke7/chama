import { apiClient } from './client'
import { parseCatalogProduct, type CatalogProduct } from './products'
import type { CartItem } from '../types/domain'

export interface CartSnapshot {
  items: CartItem[]
  products: CatalogProduct[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
}

function toNumericId(id: string): number {
  const numericId = Number(id)
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(numericId)) {
    throw new Error('The cart service returned an invalid record ID.')
  }
  return numericId
}

function parseCartSnapshot(value: unknown): CartSnapshot {
  if (!isRecord(value) || !Array.isArray(value.items) || !Array.isArray(value.products)) {
    throw new Error('The cart service returned an invalid cart.')
  }
  const items = value.items.map((item): CartItem => {
    if (!isRecord(item)
      || typeof item.id !== 'string'
      || typeof item.userId !== 'string'
      || typeof item.variantId !== 'string'
      || !isPositiveInteger(item.quantity)) {
      throw new Error('The cart service returned an invalid cart item.')
    }
    return {
      id: item.id,
      userId: item.userId,
      variantId: item.variantId,
      quantity: item.quantity,
    }
  })
  return {
    items,
    products: value.products.map(parseCatalogProduct),
  }
}

export function getServerCart(): Promise<CartSnapshot> {
  return apiClient.get<unknown>('/cart').then((response) => parseCartSnapshot(response.data))
}

export function addServerCartItem(variantId: string): Promise<CartSnapshot> {
  return apiClient.post<unknown>('/cart', {
    variantId: toNumericId(variantId),
    quantity: 1,
  }).then((response) => parseCartSnapshot(response.data))
}

export function mergeServerCart(items: { variantId: string; quantity: number }[]): Promise<CartSnapshot> {
  return apiClient.post<unknown>('/cart/merge', {
    items: items.map((item) => ({
      variantId: toNumericId(item.variantId),
      quantity: item.quantity,
    })),
  }).then((response) => parseCartSnapshot(response.data))
}

export function updateServerCartItem(itemId: string, quantity: number): Promise<CartSnapshot> {
  return apiClient.patch<unknown>(`/cart/${toNumericId(itemId)}`, { quantity })
    .then((response) => parseCartSnapshot(response.data))
}

export function removeServerCartItem(itemId: string): Promise<CartSnapshot> {
  return apiClient.delete<unknown>(`/cart/${toNumericId(itemId)}`)
    .then((response) => parseCartSnapshot(response.data))
}

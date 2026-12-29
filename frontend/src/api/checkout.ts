import { apiClient } from './client'

export interface CheckoutOrder {
  id: string
  status: 'pending_payment'
  subtotalSantim: number
  deliveryFeeSantim: number
  totalSantim: number
  address: string
  phone: string
  expiresAt: string | null
  createdAt: string
  items: {
    variantId: string
    quantity: number
    unitPriceSantim: number
    productName: string
    productSlug: string
    colour: string
    size: number
  }[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value)
}

function parseCheckoutOrder(value: unknown): CheckoutOrder {
  if (!isRecord(value)
    || typeof value.id !== 'string'
    || value.status !== 'pending_payment'
    || !isInteger(value.subtotalSantim)
    || !isInteger(value.deliveryFeeSantim)
    || !isInteger(value.totalSantim)
    || typeof value.address !== 'string'
    || typeof value.phone !== 'string'
    || (typeof value.expiresAt !== 'string' && value.expiresAt !== null)
    || typeof value.createdAt !== 'string'
    || !Array.isArray(value.items)) {
    throw new Error('The checkout service returned an invalid order.')
  }

  const items = value.items.map((item): CheckoutOrder['items'][number] => {
    if (!isRecord(item)
      || typeof item.variantId !== 'string'
      || !isInteger(item.quantity)
      || !isInteger(item.unitPriceSantim)
      || typeof item.productName !== 'string'
      || typeof item.productSlug !== 'string'
      || typeof item.colour !== 'string'
      || !isInteger(item.size)) {
      throw new Error('The checkout service returned an invalid order item.')
    }
    return {
      variantId: item.variantId,
      quantity: item.quantity,
      unitPriceSantim: item.unitPriceSantim,
      productName: item.productName,
      productSlug: item.productSlug,
      colour: item.colour,
      size: item.size,
    }
  })

  return {
    id: value.id,
    status: value.status,
    subtotalSantim: value.subtotalSantim,
    deliveryFeeSantim: value.deliveryFeeSantim,
    totalSantim: value.totalSantim,
    address: value.address,
    phone: value.phone,
    expiresAt: value.expiresAt,
    createdAt: value.createdAt,
    items,
  }
}

export async function createCheckoutOrder(input: {
  line1: string
  city: string
  region: string
  phone: string
}): Promise<CheckoutOrder> {
  const response = await apiClient.post<unknown>('/orders', input)
  if (!isRecord(response.data) || !('order' in response.data)) {
    throw new Error('The checkout service returned an invalid response.')
  }
  return parseCheckoutOrder(response.data.order)
}

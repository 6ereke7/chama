import { apiClient } from './client'
import { parseOrderResponse, type ServerOrder } from './orders'

export type { ServerOrder }

export interface PaymentStartResult {
  checkoutUrl: string
  paymentId: string
  txRef: string
  expiresAt: string | null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function toNumericId(id: string): number {
  const numericId = Number(id)
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(numericId)) {
    throw new Error('The checkout service returned an invalid order ID.')
  }
  return numericId
}

export async function createCheckoutOrder(input: {
  line1: string
  city: string
  region: string
  phone: string
}): Promise<ServerOrder> {
  const response = await apiClient.post<unknown>('/orders', input)
  if (!isRecord(response.data) || !('order' in response.data)) {
    throw new Error('The checkout service returned an invalid response.')
  }
  return parseOrderResponse(response.data.order)
}

export async function startOrderPayment(orderId: string): Promise<PaymentStartResult> {
  const response = await apiClient.post<unknown>(`/orders/${toNumericId(orderId)}/payment`)
  const data: unknown = response.data
  if (!isRecord(data)
    || typeof data.checkoutUrl !== 'string'
    || !data.checkoutUrl.trim()
    || typeof data.paymentId !== 'string'
    || typeof data.txRef !== 'string'
    || (typeof data.expiresAt !== 'string' && data.expiresAt !== null)) {
    throw new Error('The checkout service returned an invalid payment link.')
  }
  return {
    checkoutUrl: data.checkoutUrl,
    paymentId: data.paymentId,
    txRef: data.txRef,
    expiresAt: data.expiresAt,
  }
}

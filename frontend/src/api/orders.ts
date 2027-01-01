import { apiClient } from './client'
import type { Order, OrderItem, OrderStatus, Payment, PaymentStatus } from '../types/domain'

export interface OrderLine {
  id: string
  orderId: string
  variantId: string
  quantity: number
  unitPriceSantim: number
  productName: string
  productSlug: string
  colour: string
  size: number
}

export interface ServerOrder {
  order: Order
  orderItems: OrderItem[]
  orderLines: OrderLine[]
  payment: Payment | null
}

const ORDER_STATUSES: OrderStatus[] = [
  'pending_payment', 'paid', 'processing', 'shipped', 'delivered', 'expired', 'needs_review',
]
const PAYMENT_STATUSES: PaymentStatus[] = ['pending', 'verified', 'failed']

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value)
}

function toNumericId(id: string): number {
  const numericId = Number(id)
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(numericId)) {
    throw new Error('The order service returned an invalid order ID.')
  }
  return numericId
}

export function parseOrderResponse(value: unknown): ServerOrder {
  if (!isRecord(value)
    || typeof value.id !== 'string'
    || typeof value.userId !== 'string'
    || typeof value.status !== 'string'
    || !ORDER_STATUSES.includes(value.status as OrderStatus)
    || !isInteger(value.subtotalSantim)
    || !isInteger(value.deliveryFeeSantim)
    || !isInteger(value.totalSantim)
    || !isRecord(value.address)
    || typeof value.address.line1 !== 'string'
    || typeof value.address.city !== 'string'
    || typeof value.address.region !== 'string'
    || typeof value.phone !== 'string'
    || (typeof value.expiresAt !== 'string' && value.expiresAt !== null)
    || typeof value.createdAt !== 'string'
    || !Array.isArray(value.items)) {
    throw new Error('The order service returned an invalid order.')
  }

  const orderId = value.id
  const orderLines: OrderLine[] = value.items.map((item, index): OrderLine => {
    if (!isRecord(item)
      || typeof item.variantId !== 'string'
      || !isInteger(item.quantity)
      || !isInteger(item.unitPriceSantim)
      || typeof item.productName !== 'string'
      || typeof item.productSlug !== 'string'
      || typeof item.colour !== 'string'
      || !isInteger(item.size)) {
      throw new Error('The order service returned an invalid order item.')
    }
    return {
      id: `${orderId}-item-${index + 1}`,
      orderId,
      variantId: item.variantId,
      quantity: item.quantity,
      unitPriceSantim: item.unitPriceSantim,
      productName: item.productName,
      productSlug: item.productSlug,
      colour: item.colour,
      size: item.size,
    }
  })

  const order: Order = {
    id: orderId,
    userId: value.userId,
    status: value.status as OrderStatus,
    subtotalSantim: value.subtotalSantim,
    deliveryFeeSantim: value.deliveryFeeSantim,
    totalSantim: value.totalSantim,
    address: {
      line1: value.address.line1,
      city: value.address.city,
      region: value.address.region,
    },
    phone: value.phone,
    expiresAt: value.expiresAt,
    createdAt: value.createdAt,
  }

  const orderItems: OrderItem[] = orderLines.map((line) => ({
    id: line.id,
    orderId: line.orderId,
    variantId: line.variantId,
    quantity: line.quantity,
    unitPriceSantim: line.unitPriceSantim,
  }))

  let payment: Payment | null = null
  if (isRecord(value.payment)) {
    const rawPayment = value.payment
    if (typeof rawPayment.id !== 'string'
      || typeof rawPayment.txRef !== 'string'
      || typeof rawPayment.status !== 'string'
      || !PAYMENT_STATUSES.includes(rawPayment.status as PaymentStatus)
      || !isInteger(rawPayment.amountSantim)
      || (typeof rawPayment.checkoutUrl !== 'string' && rawPayment.checkoutUrl !== null)
      || (typeof rawPayment.verifiedAt !== 'string' && rawPayment.verifiedAt !== null)) {
      throw new Error('The order service returned an invalid payment.')
    }
    payment = {
      id: rawPayment.id,
      orderId,
      txRef: rawPayment.txRef,
      amountSantim: rawPayment.amountSantim,
      status: rawPayment.status as PaymentStatus,
      checkoutUrl: rawPayment.checkoutUrl,
      verifiedAt: rawPayment.verifiedAt,
    }
  }

  return { order, orderItems, orderLines, payment }
}

function parseOrderList(data: unknown): ServerOrder[] {
  if (!isRecord(data) || !Array.isArray(data.orders)) {
    throw new Error('The order service returned an invalid order list.')
  }
  return data.orders.map(parseOrderResponse)
}

function parseSingleOrder(data: unknown): ServerOrder {
  if (!isRecord(data) || !('order' in data)) {
    throw new Error('The order service returned an invalid response.')
  }
  return parseOrderResponse(data.order)
}

export function getServerOrders(): Promise<ServerOrder[]> {
  return apiClient.get<unknown>('/orders').then((response) => parseOrderList(response.data))
}

export function getServerOrder(orderId: string): Promise<ServerOrder> {
  return apiClient.get<unknown>(`/orders/${toNumericId(orderId)}`)
    .then((response) => parseSingleOrder(response.data))
}

export function verifyServerPayment(orderId: string): Promise<ServerOrder> {
  return apiClient.post<unknown>('/payments/verify', { orderId: toNumericId(orderId) })
    .then((response) => parseSingleOrder(response.data))
}

export function getAdminServerOrders(): Promise<ServerOrder[]> {
  return apiClient.get<unknown>('/admin/orders').then((response) => parseOrderList(response.data))
}

export function updateAdminServerOrderStatus(
  orderId: string,
  status: OrderStatus,
): Promise<ServerOrder> {
  return apiClient.patch<unknown>(`/admin/orders/${toNumericId(orderId)}/status`, { status })
    .then((response) => parseSingleOrder(response.data))
}

// F-08 (customer order history) and F-10 (admin orders).
// All prices, totals and status transitions are enforced on the server (N-03).

import { desc, eq, inArray, type SQL } from 'drizzle-orm'
import { db } from '../db/client.ts'
import { orderItems, orders, payments, products, variants } from '../db/schema.ts'
import { deductAvailableStock, deductStock, releaseStock } from './stock.ts'

type QueryExecutor = Pick<typeof db, 'select'>

export type Address = {
  line1: string
  city: string
  region: string
}

export type OrderLine = {
  orderId: number
  variantId: number
  quantity: number
  unitPrice: number
  productName: string
  productSlug: string
  colour: string
  size: string
}

export type SerializedOrder = {
  id: string
  userId: string
  status: string
  subtotalSantim: number
  deliveryFeeSantim: number
  totalSantim: number
  address: Address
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
  payment: {
    id: string
    txRef: string
    amountSantim: number
    status: string
    checkoutUrl: string | null
    verifiedAt: string | null
  } | null
}

type ServiceError = {
  error: { code: string; message: string }
  status: 404 | 409
}

const ALLOWED_ADMIN_TRANSITIONS: Record<string, string[]> = {
  pending_payment: ['expired'],
  needs_review: ['paid', 'expired'],
  paid: ['processing'],
  processing: ['shipped'],
  shipped: ['delivered'],
}

export function parseOrderAddress(value: string): Address {
  try {
    const parsed: unknown = JSON.parse(value)
    if (
      typeof parsed === 'object'
      && parsed !== null
      && typeof (parsed as Record<string, unknown>).line1 === 'string'
      && typeof (parsed as Record<string, unknown>).city === 'string'
      && typeof (parsed as Record<string, unknown>).region === 'string'
    ) {
      const address = parsed as Address
      return { line1: address.line1, city: address.city, region: address.region }
    }
  } catch {
    // Older orders stored a comma-joined address string.
  }
  const parts = value.split(', ').map((part) => part.trim())
  return {
    line1: parts[0] ?? value,
    city: parts[1] ?? '',
    region: parts[2] ?? '',
  }
}

export function serializeOrder(
  order: typeof orders.$inferSelect,
  lines: OrderLine[],
  payment: typeof payments.$inferSelect | null = null,
): SerializedOrder {
  return {
    id: String(order.id),
    userId: order.userId,
    status: order.status,
    subtotalSantim: order.subtotal,
    deliveryFeeSantim: order.deliveryFee,
    totalSantim: order.total,
    address: parseOrderAddress(order.address),
    phone: order.phone,
    expiresAt: order.expiresAt?.toISOString() ?? null,
    createdAt: order.createdAt.toISOString(),
    items: lines.map((line) => ({
      variantId: String(line.variantId),
      quantity: line.quantity,
      unitPriceSantim: line.unitPrice,
      productName: line.productName,
      productSlug: line.productSlug,
      colour: line.colour,
      size: Number(line.size),
    })),
    payment: payment ? {
      id: String(payment.id),
      txRef: payment.txRef,
      amountSantim: payment.amount,
      status: payment.status,
      checkoutUrl: payment.checkoutUrl,
      verifiedAt: payment.verifiedAt?.toISOString() ?? null,
    } : null,
  }
}

export async function loadOrderLines(
  executor: QueryExecutor,
  orderIds: number[],
): Promise<OrderLine[]> {
  if (orderIds.length === 0) return []
  return executor.select({
    orderId: orderItems.orderId,
    variantId: orderItems.variantId,
    quantity: orderItems.quantity,
    unitPrice: orderItems.unitPrice,
    productName: products.name,
    productSlug: products.slug,
    colour: variants.colour,
    size: variants.size,
  }).from(orderItems)
    .innerJoin(variants, eq(variants.id, orderItems.variantId))
    .innerJoin(products, eq(products.id, variants.productId))
    .where(inArray(orderItems.orderId, orderIds))
    .orderBy(orderItems.id)
}

export async function loadSerializedOrders(
  executor: QueryExecutor = db,
  where?: SQL,
): Promise<SerializedOrder[]> {
  const orderRows = where
    ? await executor.select().from(orders).where(where).orderBy(desc(orders.createdAt), desc(orders.id))
    : await executor.select().from(orders).orderBy(desc(orders.createdAt), desc(orders.id))
  if (orderRows.length === 0) return []

  const orderIds = orderRows.map((order) => order.id)
  const [lines, paymentRows] = await Promise.all([
    loadOrderLines(executor, orderIds),
    executor.select().from(payments)
      .where(inArray(payments.orderId, orderIds))
      .orderBy(desc(payments.id)),
  ])

  return orderRows.map((order) => serializeOrder(
    order,
    lines.filter((line) => line.orderId === order.id),
    paymentRows.find((payment) => payment.orderId === order.id) ?? null,
  ))
}

export async function getOrderHistory(userId: string) {
  return loadSerializedOrders(db, eq(orders.userId, userId))
}

export async function getOrderForUser(userId: string, orderId: number) {
  const [order] = await db.select().from(orders)
    .where(eq(orders.id, orderId))
    .limit(1)
  if (!order || order.userId !== userId) return null
  const [serialized] = await loadSerializedOrders(db, eq(orders.id, orderId))
  return serialized ?? null
}

export async function getAdminOrders() {
  return loadSerializedOrders()
}

export async function updateAdminOrderStatus(orderId: number, nextStatus: string) {
  return db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders)
      .where(eq(orders.id, orderId))
      .limit(1)
      .for('update')
    if (!order) {
      return { error: { code: 'NOT_FOUND', message: 'Order not found.' }, status: 404 } satisfies ServiceError
    }

    if (!ALLOWED_ADMIN_TRANSITIONS[order.status]?.includes(nextStatus)) {
      return {
        error: {
          code: 'INVALID_STATUS_TRANSITION',
          message: `Cannot move an order from ${order.status} to ${nextStatus}.`,
        },
        status: 409,
      } satisfies ServiceError
    }

    const lines = await tx.select({
      variantId: orderItems.variantId,
      quantity: orderItems.quantity,
    }).from(orderItems).where(eq(orderItems.orderId, orderId))

    if (nextStatus === 'expired') {
      for (const line of lines) {
        const released = await releaseStock(tx, line.variantId, line.quantity)
        if (!released) {
          throw new Error(`Could not release the reservation for variant ${line.variantId}.`)
        }
      }
      await tx.update(orders).set({ status: 'expired' }).where(eq(orders.id, orderId))
      await tx.update(payments).set({ status: 'failed' }).where(eq(payments.orderId, orderId))
    } else if (nextStatus === 'paid') {
      // Only needs_review orders can move to paid here; their reservation was
      // already released, so deduct directly from remaining physical stock.
      for (const line of lines) {
        const deducted = await deductAvailableStock(tx, line.variantId, line.quantity)
        if (!deducted) {
          return {
            error: {
              code: 'INSUFFICIENT_STOCK',
              message: 'There is not enough stock to fulfil this order. Mark it expired instead.',
            },
            status: 409,
          } satisfies ServiceError
        }
      }
      await tx.update(orders).set({ status: 'paid', expiresAt: null })
        .where(eq(orders.id, orderId))
      await tx.update(payments).set({ status: 'verified', verifiedAt: new Date() })
        .where(eq(payments.orderId, orderId))
    } else {
      await tx.update(orders).set({ status: nextStatus }).where(eq(orders.id, orderId))
    }

    const [serialized] = await loadSerializedOrders(tx, eq(orders.id, orderId))
    return { order: serialized }
  })
}

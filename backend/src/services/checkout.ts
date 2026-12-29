import { and, eq, inArray, lte, sql } from 'drizzle-orm'
import { db } from '../db/client.ts'
import { cartItems, orderItems, orders, products, variants } from '../db/schema.ts'
import { releaseStock, reserveStock } from './stock.ts'

const DELIVERY_FEE_SANTIM = 5_000
const RESERVATION_MINUTES = 15
const EXPIRY_BATCH_SIZE = 100

type CheckoutInput = {
  line1: string
  city: string
  region: string
  phone: string
}

type CheckoutError = {
  error: { code: string; message: string }
  status: 400 | 409
}

type CheckoutItem = {
  variantId: number
  quantity: number
  unitPriceSantim: number
  productName: string
  productSlug: string
  colour: string
  size: number
}

class CheckoutFailure extends Error {
  constructor(readonly result: CheckoutError) {
    super(result.error.message)
  }
}

export async function createCheckoutOrder(userId: string, input: CheckoutInput) {
  if (!input.line1.trim() || !input.city.trim() || !input.region.trim()) {
    return validationFailure('Enter your street address, city and region.')
  }
  if (!/^\+?[0-9\s()-]{7,20}$/.test(input.phone.trim())) {
    return validationFailure('Enter a valid phone number.')
  }

  await expireOverdueOrders()

  try {
    const order = await db.transaction(async (tx) => {
      const rows = await tx.select({
        quantity: cartItems.quantity,
        variantId: variants.id,
        size: variants.size,
        colour: variants.colour,
        variantActive: variants.active,
        productName: products.name,
        productSlug: products.slug,
        productPrice: products.price,
        productActive: products.active,
      }).from(cartItems)
        .innerJoin(variants, eq(variants.id, cartItems.variantId))
        .innerJoin(products, eq(products.id, variants.productId))
        .where(eq(cartItems.userId, userId))
        .orderBy(cartItems.id)
        .for('update')

      if (rows.length === 0) {
        throw new CheckoutFailure({
          error: { code: 'EMPTY_CART', message: 'Your bag is empty.' },
          status: 400,
        })
      }
      if (rows.some((row) => !row.variantActive || !row.productActive)) {
        throw new CheckoutFailure({
          error: {
            code: 'UNAVAILABLE',
            message: 'A product in your bag is no longer available. Update your bag and try again.',
          },
          status: 409,
        })
      }

      const quantities = new Map<number, number>()
      for (const row of rows) {
        quantities.set(row.variantId, (quantities.get(row.variantId) ?? 0) + row.quantity)
      }

      for (const [variantId, quantity] of quantities) {
        const reserved = await reserveStock(tx, variantId, quantity)
        if (!reserved) {
          const row = rows.find((item) => item.variantId === variantId)
          throw new CheckoutFailure({
            error: {
              code: 'INSUFFICIENT_STOCK',
              message: `${row?.colour ?? 'A selected size'}, EU ${Number(row?.size)} has insufficient available stock. Update your bag and try again.`,
            },
            status: 409,
          })
        }
      }

      const subtotalSantim = rows.reduce(
        (sum, row) => sum + row.productPrice * row.quantity,
        0,
      )
      const totalSantim = subtotalSantim + DELIVERY_FEE_SANTIM
      if (!Number.isSafeInteger(totalSantim) || totalSantim > 2_147_483_647) {
        throw new CheckoutFailure({
          error: { code: 'INVALID_TOTAL', message: 'The order total is outside the supported range.' },
          status: 400,
        })
      }
      const expiresAt = new Date(Date.now() + RESERVATION_MINUTES * 60_000)
      const [createdOrder] = await tx.insert(orders).values({
        userId,
        status: 'pending_payment',
        subtotal: subtotalSantim,
        deliveryFee: DELIVERY_FEE_SANTIM,
        total: totalSantim,
        address: [input.line1.trim(), input.city.trim(), input.region.trim()].join(', '),
        phone: input.phone.trim(),
        expiresAt,
      }).returning()
      if (!createdOrder) throw new Error('Order insert did not return a row.')

      await tx.insert(orderItems).values(rows.map((row) => ({
        orderId: createdOrder.id,
        variantId: row.variantId,
        quantity: row.quantity,
        unitPrice: row.productPrice,
      })))
      await tx.delete(cartItems).where(eq(cartItems.userId, userId))

      const items: CheckoutItem[] = rows.map((row) => ({
        variantId: row.variantId,
        quantity: row.quantity,
        unitPriceSantim: row.productPrice,
        productName: row.productName,
        productSlug: row.productSlug,
        colour: row.colour,
        size: Number(row.size),
      }))
      return serializeOrder(createdOrder, items)
    })
    return { order }
  } catch (error) {
    if (error instanceof CheckoutFailure) return error.result
    throw error
  }
}

export async function expireOverdueOrders(now = new Date()): Promise<number> {
  let totalExpired = 0

  for (;;) {
    const expiredCount = await db.transaction(async (tx) => {
      const expired = await tx.select({ id: orders.id }).from(orders)
        .where(and(
          eq(orders.status, 'pending_payment'),
          lte(orders.expiresAt, now),
        ))
        .orderBy(orders.expiresAt, orders.id)
        .limit(EXPIRY_BATCH_SIZE)
        .for('update')

      if (expired.length === 0) return 0

      const orderIds = expired.map((order) => order.id)
      const lines = await tx.select({
        orderId: orderItems.orderId,
        variantId: orderItems.variantId,
        quantity: orderItems.quantity,
      }).from(orderItems).where(inArray(orderItems.orderId, orderIds))

      const reservedByVariant = new Map<number, number>()
      for (const line of lines) {
        reservedByVariant.set(
          line.variantId,
          (reservedByVariant.get(line.variantId) ?? 0) + line.quantity,
        )
      }

      const marked = await tx.update(orders)
        .set({ status: 'expired' })
        .where(and(
          inArray(orders.id, orderIds),
          eq(orders.status, 'pending_payment'),
          lte(orders.expiresAt, now),
        ))
        .returning({ id: orders.id })

      if (marked.length !== orderIds.length) {
        throw new Error('Order expiry could not be completed atomically. No partial expiry was committed.')
      }

      for (const [variantId, quantity] of reservedByVariant) {
        const released = await releaseStock(tx, variantId, quantity)
        if (!released) {
          throw new Error(`Could not release the reservation for variant ${variantId} during order expiry.`)
        }
      }

      return marked.length
    })

    totalExpired += expiredCount
    if (expiredCount < EXPIRY_BATCH_SIZE) return totalExpired
  }
}

function serializeOrder(
  order: typeof orders.$inferSelect,
  items: CheckoutItem[],
) {
  return {
    id: String(order.id),
    status: order.status,
    subtotalSantim: order.subtotal,
    deliveryFeeSantim: order.deliveryFee,
    totalSantim: order.total,
    address: order.address,
    phone: order.phone,
    expiresAt: order.expiresAt?.toISOString() ?? null,
    createdAt: order.createdAt.toISOString(),
    items: items.map((item) => ({
      variantId: String(item.variantId),
      quantity: item.quantity,
      unitPriceSantim: item.unitPriceSantim,
      productName: item.productName,
      productSlug: item.productSlug,
      colour: item.colour,
      size: item.size,
    })),
  }
}

function validationFailure(message: string): CheckoutError {
  return { error: { code: 'VALIDATION_ERROR', message }, status: 400 }
}

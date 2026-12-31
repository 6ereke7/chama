import { and, desc, eq, inArray, lte, notInArray } from 'drizzle-orm'
import { db } from '../db/client.ts'
import { cartItems, orderItems, orders, payments, products, variants } from '../db/schema.ts'
import { cancelPayment, verifyPayment, type ChapaVerification } from './chapa.ts'
import { serializeOrder, type OrderLine } from './orders.ts'
import { settleVerifiedPayment } from './settlement.ts'
import { releaseStock, reserveStock } from './stock.ts'

const DELIVERY_FEE_SANTIM = 5_000
const RESERVATION_MINUTES = 15
const EXPIRY_BATCH_SIZE = 100
const MAX_CHAPA_CHECKS_PER_SWEEP = 10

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
      const address = JSON.stringify({
        line1: input.line1.trim(),
        city: input.city.trim(),
        region: input.region.trim(),
      })
      const [createdOrder] = await tx.insert(orders).values({
        userId,
        status: 'pending_payment',
        subtotal: subtotalSantim,
        deliveryFee: DELIVERY_FEE_SANTIM,
        total: totalSantim,
        address,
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

      const lines: OrderLine[] = rows.map((row) => ({
        orderId: createdOrder.id,
        variantId: row.variantId,
        quantity: row.quantity,
        unitPrice: row.productPrice,
        productName: row.productName,
        productSlug: row.productSlug,
        colour: row.colour,
        size: row.size,
      }))
      return serializeOrder(createdOrder, lines)
    })
    return { order }
  } catch (error) {
    if (error instanceof CheckoutFailure) return error.result
    throw error
  }
}

let activeSweep: Promise<number> | null = null

export function expireOverdueOrders(now = new Date()): Promise<number> {
  if (activeSweep) return activeSweep
  const sweep = runExpirySweep(now).finally(() => {
    activeSweep = null
  })
  activeSweep = sweep
  return sweep
}

async function runExpirySweep(now: Date): Promise<number> {
  let totalExpired = 0
  let chapaChecks = 0
  const excludedIds: number[] = []

  for (;;) {
    const overdue = await db.select({ id: orders.id }).from(orders)
      .where(and(
        eq(orders.status, 'pending_payment'),
        lte(orders.expiresAt, now),
        excludedIds.length > 0 ? notInArray(orders.id, excludedIds) : undefined,
      ))
      .orderBy(orders.expiresAt, orders.id)
      .limit(EXPIRY_BATCH_SIZE)

    if (overdue.length === 0) return totalExpired

    let batchExpired = 0

    for (const candidate of overdue) {
      const [payment] = await db.select().from(payments)
        .where(eq(payments.orderId, candidate.id))
        .orderBy(desc(payments.id))
        .limit(1)
      const reference = payment?.chapaReference ?? payment?.txRef

      if (reference && chapaChecks < MAX_CHAPA_CHECKS_PER_SWEEP) {
        chapaChecks += 1
        let verification: ChapaVerification
        try {
          verification = await verifyPayment(reference)
        } catch {
          // Transient Chapa failure: keep the reservation until the next sweep.
          console.warn('Could not verify an overdue order with Chapa.', { orderId: candidate.id })
          excludedIds.push(candidate.id)
          continue
        }

        const settled = verification.status === 'SUCCESS'
          ? await settleVerifiedPayment(verification)
          : { status: verification.status }
        if (settled.status === 'paid' || settled.status === 'needs_review'
          || settled.status === 'already_paid' || settled.status === 'already_reviewed') {
          continue
        }

        // Payment failed, was cancelled or did not match: cancel the Chapa link (DOC/04).
        try {
          await cancelPayment(payment?.txRef ?? reference)
        } catch {
          console.warn('Could not cancel an expired Chapa checkout link.', { orderId: candidate.id })
        }
      } else if (reference) {
        // Chapa verification budget for this sweep is used; retry this order next sweep.
        excludedIds.push(candidate.id)
        continue
      }

      batchExpired += await expireOrderBatch([candidate.id], now)
    }

    totalExpired += batchExpired
    if (overdue.length < EXPIRY_BATCH_SIZE) return totalExpired
    if (excludedIds.length > 0) return totalExpired
  }
}

async function expireOrderBatch(orderIds: number[], now: Date): Promise<number> {
  return db.transaction(async (tx) => {
    const expired = await tx.select({ id: orders.id }).from(orders)
      .where(and(
        inArray(orders.id, orderIds),
        eq(orders.status, 'pending_payment'),
        lte(orders.expiresAt, now),
      ))
      .orderBy(orders.expiresAt, orders.id)
      .for('update')

    if (expired.length === 0) return 0

    const ids = expired.map((order) => order.id)
    const lines = await tx.select({
      orderId: orderItems.orderId,
      variantId: orderItems.variantId,
      quantity: orderItems.quantity,
    }).from(orderItems).where(inArray(orderItems.orderId, ids))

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
        inArray(orders.id, ids),
        eq(orders.status, 'pending_payment'),
        lte(orders.expiresAt, now),
      ))
      .returning({ id: orders.id })

    if (marked.length !== ids.length) {
      throw new Error('Order expiry could not be completed atomically. No partial expiry was committed.')
    }

    for (const [variantId, quantity] of reservedByVariant) {
      const released = await releaseStock(tx, variantId, quantity)
      if (!released) {
        throw new Error(`Could not release the reservation for variant ${variantId} during order expiry.`)
      }
    }

    await tx.update(payments)
      .set({ status: 'failed' })
      .where(and(inArray(payments.orderId, ids), eq(payments.status, 'pending')))

    return marked.length
  })
}

function validationFailure(message: string): CheckoutError {
  return { error: { code: 'VALIDATION_ERROR', message }, status: 400 }
}

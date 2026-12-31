// F-07 / N-05: Idempotent payment settlement and webhook delivery deduplication.
// Only Chapa-verified payments can move an order to `paid` or `needs_review`.

import { createHash } from 'node:crypto'
import { and, eq, or } from 'drizzle-orm'
import { db } from '../db/client.ts'
import { orderItems, orders, payments, webhookDeliveries } from '../db/schema.ts'
import type { ChapaVerification } from './chapa.ts'
import { loadSerializedOrders, type SerializedOrder } from './orders.ts'
import { deductStock, releaseStock } from './stock.ts'

export type SettlementResult = {
  status: 'ignored' | 'mismatch' | 'paid' | 'already_paid' | 'needs_review' | 'already_reviewed'
  order?: SerializedOrder
}

export async function settleVerifiedPayment(verification: ChapaVerification): Promise<SettlementResult> {
  return db.transaction(async (tx) => {
    // merchant_reference is the server-generated txRef sent to Chapa; it is
    // unique and authoritative for matching a verification to a payment.
    const [payment] = await tx.select().from(payments)
      .where(eq(payments.txRef, verification.merchantReference))
      .limit(1)
      .for('update')
    if (!payment) return { status: 'ignored' }

    const [order] = await tx.select().from(orders)
      .where(eq(orders.id, payment.orderId))
      .limit(1)
      .for('update')
    if (!order) return { status: 'ignored' }

    const matchesPayment = verification.merchantReference === payment.txRef
      && verification.currency.toUpperCase() === payment.currency
      && verification.amount === payment.amount
      && verification.amount === order.total
    if (!matchesPayment) {
      console.warn('Rejected Chapa verification with mismatched amount, currency or reference.', {
        orderId: order.id,
        expectedAmount: payment.amount,
        verifiedNetAmount: verification.amount,
        verifiedGrossAmount: verification.grossAmount,
        serviceFee: verification.serviceFee,
        expectedCurrency: payment.currency,
        verifiedCurrency: verification.currency,
      })
      return { status: 'mismatch' }
    }

    const updatedPayment = async () => {
      await tx.update(payments).set({
        status: 'verified',
        verifiedAt: new Date(),
        chapaReference: payment.chapaReference ?? verification.chapaReference ?? null,
      }).where(eq(payments.id, payment.id))
    }

    const serialized = async () => {
      const [value] = await loadSerializedOrders(tx, eq(orders.id, order.id))
      return value
    }

    if (['paid', 'processing', 'shipped', 'delivered'].includes(order.status)) {
      if (payment.status !== 'verified') await updatedPayment()
      return { status: 'already_paid', order: await serialized() }
    }
    if (order.status === 'needs_review') {
      return { status: 'already_reviewed', order: await serialized() }
    }
    const lines = await tx.select({
      variantId: orderItems.variantId,
      quantity: orderItems.quantity,
    }).from(orderItems).where(eq(orderItems.orderId, order.id))

    const holdExpired = Boolean(order.expiresAt && order.expiresAt <= new Date())
    if (order.status === 'expired' || (order.status === 'pending_payment' && holdExpired)) {
      // DOC/08-open-questions.md #1: late payment after the hold expired —
      // route to admin review and release stock that may already be sold.
      if (order.status === 'pending_payment') {
        for (const line of lines) {
          const released = await releaseStock(tx, line.variantId, line.quantity)
          if (!released) {
            throw new Error(`Could not release the reservation for variant ${line.variantId} on order ${order.id}.`)
          }
        }
      }
      await updatedPayment()
      await tx.update(orders).set({ status: 'needs_review' })
        .where(eq(orders.id, order.id))
      return { status: 'needs_review', order: await serialized() }
    }
    if (order.status !== 'pending_payment') return { status: 'ignored' }

    for (const line of lines) {
      const deducted = await deductStock(tx, line.variantId, line.quantity)
      if (!deducted) {
        throw new Error(`Could not deduct paid stock for variant ${line.variantId} on order ${order.id}.`)
      }
    }

    await tx.update(orders).set({ status: 'paid', expiresAt: null })
      .where(eq(orders.id, order.id))
    await updatedPayment()
    return { status: 'paid', order: await serialized() }
  })
}

export async function markWebhookPaymentFailed(reference: string | undefined): Promise<void> {
  if (!reference) return
  await db.update(payments)
    .set({ status: 'failed' })
    .where(and(
      or(eq(payments.txRef, reference), eq(payments.chapaReference, reference)),
      eq(payments.status, 'pending'),
    ))
}

function hashWebhookBody(rawBody: string): string {
  return createHash('sha256').update(rawBody, 'utf8').digest('hex')
}

export async function hasWebhookDelivery(rawBody: string): Promise<boolean> {
  const [existing] = await db.select({ id: webhookDeliveries.id })
    .from(webhookDeliveries)
    .where(eq(webhookDeliveries.bodyHash, hashWebhookBody(rawBody)))
    .limit(1)
  return Boolean(existing)
}

export async function recordWebhookDelivery(rawBody: string): Promise<boolean> {
  const bodyHash = hashWebhookBody(rawBody)
  const inserted = await db.insert(webhookDeliveries)
    .values({ bodyHash })
    .onConflictDoNothing()
    .returning({ id: webhookDeliveries.id })
  return inserted.length > 0
}

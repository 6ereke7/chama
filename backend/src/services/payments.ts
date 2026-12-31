// F-07: Start a Chapa hosted checkout for a reserved order and verify it on return.
// All amounts come from the database order — never from the client.

import { desc, eq } from 'drizzle-orm'
import { db } from '../db/client.ts'
import { orders, payments } from '../db/schema.ts'
import { env } from '../config/env.ts'
import {
  ChapaError,
  initiateHostedPayment,
  isChapaConfigured,
  verifyPayment,
} from './chapa.ts'
import { expireOverdueOrders } from './checkout.ts'
import { getOrderForUser, loadSerializedOrders } from './orders.ts'
import { settleVerifiedPayment } from './settlement.ts'

type PaymentError = {
  error: { code: string; message: string }
  status: 404 | 409 | 502 | 503
}

export async function initiateOrderPayment(
  userId: string,
  orderId: number,
  customer: { name: string; email: string },
) {
  if (!isChapaConfigured()) {
    return {
      error: {
        code: 'PAYMENT_UNAVAILABLE',
        message: 'Online payment is temporarily unavailable. Please try again shortly.',
      },
      status: 503,
    } satisfies PaymentError
  }

  await expireOverdueOrders()

  const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1)
  if (!order || order.userId !== userId) {
    return { error: { code: 'NOT_FOUND', message: 'Order not found.' }, status: 404 } satisfies PaymentError
  }
  if (order.status === 'paid' || ['processing', 'shipped', 'delivered'].includes(order.status)) {
    return { error: { code: 'ALREADY_PAID', message: 'This order is already paid.' }, status: 409 } satisfies PaymentError
  }
  if (order.status === 'needs_review') {
    return {
      error: {
        code: 'PAYMENT_UNDER_REVIEW',
        message: 'This payment is being reviewed by our team.',
      },
      status: 409,
    } satisfies PaymentError
  }
  if (order.status !== 'pending_payment' || !order.expiresAt || order.expiresAt <= new Date()) {
    return {
      error: {
        code: 'ORDER_EXPIRED',
        message: 'This reservation expired. Start a new checkout from your bag.',
      },
      status: 409,
    } satisfies PaymentError
  }

  const existingPayments = await db.select().from(payments)
    .where(eq(payments.orderId, order.id))
    .orderBy(desc(payments.id))

  let payment = existingPayments.find((candidate) => candidate.status !== 'failed')
  if (payment?.status === 'verified') {
    return { error: { code: 'ALREADY_PAID', message: 'This order is already paid.' }, status: 409 } satisfies PaymentError
  }
  if (!payment) {
    const attempt = existingPayments.length + 1
    const [created] = await db.insert(payments).values({
      orderId: order.id,
      txRef: makeTxRef(order.id, attempt),
      idempotencyKey: crypto.randomUUID(),
      amount: order.total,
      currency: 'ETB',
      status: 'pending',
    }).returning()
    if (!created) throw new Error('Payment insert did not return a row.')
    payment = created
  } else if (!payment.idempotencyKey) {
    const [updated] = await db.update(payments)
      .set({ idempotencyKey: crypto.randomUUID() })
      .where(eq(payments.id, payment.id))
      .returning()
    if (updated) payment = updated
  }

  let checkoutUrl = payment.checkoutUrl
  if (!checkoutUrl) {
    const [firstName, ...rest] = customer.name.trim().split(/\s+/)
    const lastName = rest.join(' ') || firstName || 'Customer'
    // Chapa requires an HTTPS return URL; use APP_URL's host with https enforced.
    const returnUrl = new URL(`/orders/${order.id}/payment`, env.APP_URL)
    returnUrl.protocol = 'https:'

    try {
      const result = await initiateHostedPayment({
        amount: payment.amount,
        currency: payment.currency,
        merchantReference: payment.txRef,
        idempotencyKey: payment.idempotencyKey ?? crypto.randomUUID(),
        customer: {
          firstName: firstName || 'Customer',
          lastName,
          email: customer.email,
          phoneNumber: order.phone.replace(/[^\d]/g, ''),
        },
        returnUrl: returnUrl.toString(),
      })

      checkoutUrl = result.checkoutUrl
      const [updated] = await db.update(payments).set({
        checkoutUrl: result.checkoutUrl,
        chapaReference: result.chapaReference,
        chapaExpiresAt: result.chapaExpiresAt,
      }).where(eq(payments.id, payment.id)).returning()
      if (updated) payment = updated
    } catch (error) {
      if (error instanceof ChapaError) {
        return {
          error: { code: error.code, message: error.message },
          status: 502,
        } satisfies PaymentError
      }
      throw error
    }
  }

  return {
    checkoutUrl,
    paymentId: String(payment.id),
    txRef: payment.txRef,
    expiresAt: payment.chapaExpiresAt?.toISOString() ?? order.expiresAt.toISOString(),
  }
}

export async function verifyOrderPayment(userId: string, orderId: number) {
  await expireOverdueOrders()

  const order = await getOrderForUser(userId, orderId)
  if (!order) {
    return { error: { code: 'NOT_FOUND', message: 'Order not found.' }, status: 404 } satisfies PaymentError
  }

  const [payment] = await db.select().from(payments)
    .where(eq(payments.orderId, orderId))
    .orderBy(desc(payments.id))
    .limit(1)
  const reference = payment?.chapaReference ?? payment?.txRef
  if (!reference) return { order }

  let verification
  try {
    verification = await verifyPayment(reference)
  } catch (error) {
    if (error instanceof ChapaError) {
      return {
        error: { code: error.code, message: error.message },
        status: 502,
      } satisfies PaymentError
    }
    throw error
  }

  if (verification.status !== 'SUCCESS') return { order }

  const settlement = await settleVerifiedPayment(verification)
  if (settlement.status === 'mismatch') {
    return {
      error: {
        code: 'PAYMENT_MISMATCH',
        message: 'The payment details did not match this order. Contact support.',
      },
      status: 409,
    } satisfies PaymentError
  }

  const [current] = settlement.order
    ? [settlement.order]
    : await loadSerializedOrders(db, eq(orders.id, orderId))
  return { order: current }
}

function makeTxRef(orderId: number, attempt: number): string {
  const suffix = attempt === 1 ? String(orderId) : `${orderId.toString(36)}${attempt.toString(36)}`
  return `chama-${suffix}`.slice(0, 20)
}

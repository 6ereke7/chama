// N-05 / DOC/06: Authenticated Chapa v2 webhooks. Webhook events only trigger
// server-side verification; the order is fulfilled by shared settlement logic.

import { Hono } from 'hono'
import { chapaWebhookInput } from './commerceSchemas.ts'
import { ChapaError, verifyPayment } from '../services/chapa.ts'
import {
  hasWebhookDelivery,
  markWebhookPaymentFailed,
  recordWebhookDelivery,
  settleVerifiedPayment,
} from '../services/settlement.ts'
import { isWebhookAuthConfigured, verifyChapaWebhook } from '../services/webhookAuth.ts'

const FAILURE_EVENTS = new Set([
  'payment.failed',
  'payment.cancelled',
  'payment.incomplete',
  'payment.blocked',
])

export const webhooks = new Hono()

webhooks.post('/chapa', async (c) => {
  if (!isWebhookAuthConfigured()) {
    return c.json({
      error: { code: 'WEBHOOK_UNAVAILABLE', message: 'Webhook authentication is not configured.' },
    }, 503)
  }

  const rawBody = await c.req.text()
  if (!verifyChapaWebhook(rawBody, c.req.raw.headers)) {
    return c.json({
      error: { code: 'INVALID_SIGNATURE', message: 'Invalid webhook signature.' },
    }, 401)
  }

  let payload: unknown
  try {
    payload = JSON.parse(rawBody)
  } catch {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid JSON body.' } }, 400)
  }

  const parsed = chapaWebhookInput.safeParse(payload)
  if (!parsed.success) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid webhook payload.' } }, 400)
  }

  const event = parsed.data
  if (event.mode && event.mode !== 'test') {
    return c.json({ received: true, ignored: 'mode' })
  }
  if (await hasWebhookDelivery(rawBody)) {
    return c.json({ received: true, duplicate: true })
  }
  if (event.webhook_type !== 'payment') {
    await recordWebhookDelivery(rawBody)
    return c.json({ received: true, ignored: 'resource' })
  }

  if (event.event === 'payment.success' && event.status === 'success') {
    const reference = event.chapa_reference || event.merchant_reference
    if (!reference) {
      return c.json({ error: { code: 'VALIDATION_ERROR', message: 'Missing payment reference.' } }, 400)
    }

    try {
      const verification = await verifyPayment(reference)
      if (verification.status === 'SUCCESS') {
        const settlement = await settleVerifiedPayment(verification)
        if (settlement.status === 'mismatch') {
          console.warn('Ignored a Chapa success notification with mismatched details.', {
            orderId: event.merchant_reference,
          })
        }
      } else {
        await markWebhookPaymentFailed(event.merchant_reference ?? event.chapa_reference)
      }
    } catch (error) {
      if (error instanceof ChapaError) {
        return c.json({
          error: { code: error.code, message: error.message },
        }, 502)
      }
      throw error
    }
  } else if (FAILURE_EVENTS.has(event.event)) {
    await markWebhookPaymentFailed(event.merchant_reference ?? event.chapa_reference)
  }

  await recordWebhookDelivery(rawBody)
  return c.json({ received: true })
})

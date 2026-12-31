// N-05: Authenticate Chapa v2 webhooks before parsing the payload (DOC/06).
// Signature mode uses HMAC-SHA256 over the exact raw request body; Basic Auth
// mode uses a constant-time comparison of the configured credentials.

import { createHmac, timingSafeEqual } from 'node:crypto'
import { env } from '../config/env.ts'

export function isWebhookAuthConfigured(): boolean {
  if (env.CHAPA_WEBHOOK_AUTH_TYPE === 'basic') {
    return env.CHAPA_WEBHOOK_USERNAME.length > 0 && env.CHAPA_WEBHOOK_PASSWORD.length > 0
  }
  return env.CHAPA_WEBHOOK_SECRET.length > 0
}

export function verifyChapaWebhook(rawBody: string, headers: Headers): boolean {
  if (!isWebhookAuthConfigured()) return false

  if (env.CHAPA_WEBHOOK_AUTH_TYPE === 'basic') {
    const expected = `Basic ${Buffer.from(
      `${env.CHAPA_WEBHOOK_USERNAME}:${env.CHAPA_WEBHOOK_PASSWORD}`,
    ).toString('base64')}`
    return constantTimeEqual(headers.get('authorization') ?? '', expected)
  }

  const received = headers.get('x-chapa-signature') ?? ''
  if (!/^[a-f0-9]{64}$/i.test(received)) return false
  const expected = createHmac('sha256', env.CHAPA_WEBHOOK_SECRET)
    .update(rawBody, 'utf8')
    .digest('hex')
  return constantTimeEqual(received, expected)
}

function constantTimeEqual(actual: string, expected: string): boolean {
  const actualBuffer = Buffer.from(actual, 'utf8')
  const expectedBuffer = Buffer.from(expected, 'utf8')
  return actualBuffer.length === expectedBuffer.length
    && timingSafeEqual(actualBuffer, expectedBuffer)
}

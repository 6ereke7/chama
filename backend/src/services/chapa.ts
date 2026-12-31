// F-07: Chapa API v2 (DOC/06-constraints.md). Secrets stay on the server (N-04).
// Payment is fulfilled only after server-side verification of status, amount,
// currency and reference — never from a frontend success signal.

import { env } from '../config/env.ts'

const REQUEST_TIMEOUT_MS = 8_000

export type ChapaVerification = {
  chapaReference: string | null
  merchantReference: string
  /** Net amount credited to the merchant (gross amount minus Chapa's service fee), in santim. */
  amount: number
  grossAmount?: number
  serviceFee?: number
  currency: string
  status: string
}

export type HostedPaymentResult = {
  checkoutUrl: string
  chapaReference: string | null
  chapaExpiresAt: Date | null
}

export class ChapaError extends Error {
  constructor(message: string, readonly code = 'CHAPA_ERROR') {
    super(message)
  }
}

export function isChapaConfigured() {
  return env.CHAPA_SECRET_KEY.trim().length > 0
}

function baseUrl() {
  return env.CHAPA_API_BASE_URL.replace(/\/+$/, '')
}

async function requestChapa(path: string, init: RequestInit = {}): Promise<Record<string, unknown>> {
  if (!isChapaConfigured()) {
    throw new ChapaError('Chapa is not configured.', 'PAYMENT_UNAVAILABLE')
  }

  let response: Response
  try {
    response = await fetch(`${baseUrl()}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${env.CHAPA_SECRET_KEY}`,
        'Content-Type': 'application/json',
        ...init.headers,
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
  } catch {
    throw new ChapaError('Could not reach Chapa. Try again shortly.', 'PAYMENT_UNAVAILABLE')
  }

  let body: unknown
  try {
    body = await response.json()
  } catch {
    throw new ChapaError('Chapa returned an unreadable response.', 'PAYMENT_UNAVAILABLE')
  }

  if (!response.ok || !isRecord(body) || body.status !== 'success' || !isRecord(body.data)) {
    const code = isRecord(body) && isRecord(body.error) && typeof body.error.code === 'string'
      ? body.error.code
      : 'PAYMENT_UNAVAILABLE'
    const message = isRecord(body) && typeof body.message === 'string' && body.message.trim()
      ? body.message
      : 'Chapa could not process this payment request.'
    throw new ChapaError(message, code)
  }

  return body.data
}

export async function initiateHostedPayment(input: {
  amount: number
  currency: string
  merchantReference: string
  idempotencyKey: string
  customer: { firstName: string; lastName: string; email: string; phoneNumber: string }
  returnUrl: string
}): Promise<HostedPaymentResult> {
  const data = await requestChapa('/payments/hosted', {
    method: 'POST',
    headers: { 'Idempotency-Key': input.idempotencyKey },
    body: JSON.stringify({
      amount: input.amount,
      currency: input.currency,
      merchant_reference: input.merchantReference,
      customer: {
        first_name: input.customer.firstName,
        last_name: input.customer.lastName,
        email: input.customer.email,
        phone_number: input.customer.phoneNumber,
      },
      return_url: input.returnUrl,
      meta: { merchant_reference: input.merchantReference },
    }),
  })

  if (typeof data.checkout_url !== 'string' || !data.checkout_url.trim()) {
    throw new ChapaError('Chapa did not return a checkout link.', 'PAYMENT_UNAVAILABLE')
  }

  let chapaReference: string | null = null
  try {
    const segment = new URL(data.checkout_url).pathname.split('/').filter(Boolean).at(-1)
    chapaReference = segment && segment.trim() ? segment : null
  } catch {
    chapaReference = null
  }

  const chapaExpiresAt = typeof data.expires_at === 'string'
    ? parseDate(data.expires_at)
    : null

  return { checkoutUrl: data.checkout_url, chapaReference, chapaExpiresAt }
}

export async function verifyPayment(reference: string): Promise<ChapaVerification> {
  const data = await requestChapa(`/payments/${encodeURIComponent(reference)}/verify`)

  if (
    typeof data.status !== 'string'
    || typeof data.amount !== 'number'
    || !Number.isSafeInteger(data.amount)
    || data.amount < 0
    || (data.service_fee !== undefined
      && (typeof data.service_fee !== 'number'
        || !Number.isSafeInteger(data.service_fee)
        || data.service_fee < 0
        || data.service_fee > data.amount))
    || typeof data.currency !== 'string'
    || typeof data.merchant_reference !== 'string'
    || (typeof data.chapa_reference !== 'string' && data.chapa_reference !== null)
  ) {
    throw new ChapaError('Chapa returned an incomplete verification response.', 'PAYMENT_UNAVAILABLE')
  }

  // Chapa v2 reports the gross charged amount on SUCCESS; the merchant amount
  // to compare against order.total is amount - service_fee (DOC/06-constraints.md).
  const serviceFee = typeof data.service_fee === 'number' ? data.service_fee : 0
  return {
    status: data.status,
    amount: data.amount - serviceFee,
    grossAmount: data.amount,
    serviceFee,
    currency: data.currency,
    merchantReference: data.merchant_reference,
    chapaReference: typeof data.chapa_reference === 'string' ? data.chapa_reference : null,
  }
}

export async function cancelPayment(reference: string): Promise<void> {
  try {
    await requestChapa(`/payments/${encodeURIComponent(reference)}/cancel`, { method: 'PUT' })
  } catch (error) {
    // An already expired or cancelled checkout link needs no cancellation.
    if (error instanceof ChapaError && (error.code === 'INVALID_STATE' || error.code === 'NOT_FOUND')) {
      return
    }
    throw error
  }
}

function parseDate(value: string): Date | null {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

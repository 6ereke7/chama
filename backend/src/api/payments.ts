// F-07: Chapa test payment — order is paid only after server-side verification.
// Payment notifications authenticated and safe to repeat (N-05).

import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { requireAuth, type AuthEnvironment } from '../auth/guards.ts'
import { paymentVerifyInput } from './commerceSchemas.ts'
import { validationError } from './validation.ts'
import { expireOverdueOrders } from '../services/checkout.ts'
import { verifyOrderPayment } from '../services/payments.ts'

export const payments = new Hono<AuthEnvironment>()
  .use('/verify', requireAuth)

payments.post('/verify', zValidator('json', paymentVerifyInput, validationError), async (c) => {
  await expireOverdueOrders()
  const result = await verifyOrderPayment(c.get('user').id, c.req.valid('json').orderId)
  if ('error' in result) return c.json(result.error, result.status)
  return c.json(result)
})

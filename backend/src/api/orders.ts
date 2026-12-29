// Checkout (F-05), stock reservation (F-06), order history (F-08).
// Server validates all input and calculates all prices and totals (N-03).

import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { requireAuth, type AuthEnvironment } from '../auth/guards.ts'
import { checkoutInput } from './commerceSchemas.ts'
import { validationError } from './validation.ts'
import { createCheckoutOrder, expireOverdueOrders } from '../services/checkout.ts'

export const orders = new Hono<AuthEnvironment>()
  .use('*', requireAuth)

orders.get('/', async (c) => {
  await expireOverdueOrders()
  return c.json({ message: 'Order history (F-08)', userId: c.get('user').id })
})

orders.post('/', zValidator('json', checkoutInput, validationError), async (c) => {
  const result = await createCheckoutOrder(c.get('user').id, c.req.valid('json'))
  if ('error' in result) return c.json(result.error, result.status)
  return c.json(result, 201)
})

// Checkout (F-05), stock reservation (F-06), order history (F-08).
// Server validates all input and calculates all prices and totals (N-03).

import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { requireAuth, type AuthEnvironment } from '../auth/guards.ts'
import { numericIdParam } from './catalogSchemas.ts'
import { checkoutInput } from './commerceSchemas.ts'
import { validationError } from './validation.ts'
import { createCheckoutOrder, expireOverdueOrders } from '../services/checkout.ts'
import { getOrderForUser, getOrderHistory } from '../services/orders.ts'
import { initiateOrderPayment } from '../services/payments.ts'

export const orders = new Hono<AuthEnvironment>()
  .use('*', requireAuth)

orders.get('/', async (c) => {
  await expireOverdueOrders()
  return c.json({ orders: await getOrderHistory(c.get('user').id) })
})

orders.get('/:id', zValidator('param', numericIdParam, validationError), async (c) => {
  await expireOverdueOrders()
  const order = await getOrderForUser(c.get('user').id, c.req.valid('param').id)
  if (!order) return c.json({ error: { code: 'NOT_FOUND', message: 'Order not found.' } }, 404)
  return c.json({ order })
})

orders.post('/', zValidator('json', checkoutInput, validationError), async (c) => {
  const result = await createCheckoutOrder(c.get('user').id, c.req.valid('json'))
  if ('error' in result) return c.json(result.error, result.status)
  return c.json(result, 201)
})

orders.post('/:id/payment',
  zValidator('param', numericIdParam, validationError),
  async (c) => {
    const user = c.get('user')
    const result = await initiateOrderPayment(user.id, c.req.valid('param').id, {
      name: user.name,
      email: user.email,
    })
    if ('error' in result) return c.json(result.error, result.status)
    return c.json(result)
  })

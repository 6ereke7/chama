// Checkout (F-05), stock reservation (F-06), order history (F-08).
// Server validates all input and calculates all prices and totals (N-03).

import { Hono } from 'hono'
import { requireAuth, type AuthEnvironment } from '../auth/guards.ts'

export const orders = new Hono<AuthEnvironment>()
  .use('*', requireAuth)

orders.get('/', (c) => c.json({ message: 'Order history (F-08)', userId: c.get('user').id }))
orders.post('/', async (c) => c.json({ message: 'Checkout (F-05) + stock reservation (F-06)', userId: c.get('user').id }))
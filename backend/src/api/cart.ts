// Cart items — F-03 (add, change quantity, remove; survives reload and sign-in)
// Guest cart is kept in the browser until sign-in, then merged into the account (DOC/02-users.md).

import { Hono } from 'hono'
import { requireAuth, type AuthEnvironment } from '../auth/guards.ts'

export const cart = new Hono<AuthEnvironment>()
  .use('*', requireAuth)

cart.get('/', (c) => c.json({ message: 'List cart (F-03)', userId: c.get('user').id }))
cart.post('/', async (c) => c.json({ message: 'Add to cart (F-03)', userId: c.get('user').id }))
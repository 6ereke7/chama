// Admin: order list/status and stock oversight (F-09, F-10).
// Demo reset (F-11) is admin only. The server enforces the admin role (N-03).

import { Hono } from 'hono'
import { requireRole, type AuthEnvironment } from '../auth/guards.ts'
import { expireOverdueOrders } from '../services/checkout.ts'

export const admin = new Hono<AuthEnvironment>()
  .use('*', requireRole('admin'))

admin.get('/orders', async (c) => {
  await expireOverdueOrders()
  return c.json({ message: 'List all orders (F-10)', admin: c.get('user').id })
})

admin.patch('/orders/:id/status', async (c) => {
  await expireOverdueOrders()
  return c.json({
    message: 'Update order status (F-10)',
    orderId: c.req.param('id'),
  })
})
admin.get('/session', (c) => c.json({ user: c.get('user') }))

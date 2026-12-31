// Admin: order list/status and stock oversight (F-09, F-10).
// Demo reset (F-11) is admin only. The server enforces the admin role (N-03).

import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { requireRole, type AuthEnvironment } from '../auth/guards.ts'
import { numericIdParam } from './catalogSchemas.ts'
import { adminOrderStatusInput } from './commerceSchemas.ts'
import { validationError } from './validation.ts'
import { expireOverdueOrders } from '../services/checkout.ts'
import { getAdminOrders, updateAdminOrderStatus } from '../services/orders.ts'

export const admin = new Hono<AuthEnvironment>()
  .use('*', requireRole('admin'))

admin.get('/orders', async (c) => {
  await expireOverdueOrders()
  return c.json({ orders: await getAdminOrders() })
})

admin.patch('/orders/:id/status',
  zValidator('param', numericIdParam, validationError),
  zValidator('json', adminOrderStatusInput, validationError),
  async (c) => {
    await expireOverdueOrders()
    const result = await updateAdminOrderStatus(
      c.req.valid('param').id,
      c.req.valid('json').status,
    )
    if ('error' in result) return c.json(result.error, result.status)
    return c.json(result)
  })
admin.get('/session', (c) => c.json({ user: c.get('user') }))

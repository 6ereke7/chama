// Admin: order list/status and stock oversight (F-09, F-10).
// Demo reset (F-11) is admin only. The server enforces the admin role (N-03).

import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { z } from 'zod'
import { zValidator } from '@hono/zod-validator'
import { requireRole, type AuthEnvironment } from '../auth/guards.ts'
import { numericIdParam } from './catalogSchemas.ts'
import { adminOrderStatusInput } from './commerceSchemas.ts'
import { validationError } from './validation.ts'
import { expireOverdueOrders } from '../services/checkout.ts'
import { getReport } from '../services/reports.ts'
import { MAX_UPLOAD_BYTES, saveProductImage } from '../services/uploads.ts'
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

const reportQuery = z.object({ days: z.coerce.number().int().min(1).max(365).default(30) })

admin.get('/reports', zValidator('query', reportQuery, validationError), async (c) => {
  await expireOverdueOrders()
  return c.json({ report: await getReport(c.req.valid('query').days) })
})

const uploadError = { error: { code: 'INVALID_IMAGE', message: 'Choose a JPEG, PNG or WebP image up to 2 MB.' } }

admin.post('/uploads',
  bodyLimit({ maxSize: MAX_UPLOAD_BYTES + 64 * 1024, onError: (c) => c.json(uploadError, 413) }),
  async (c) => {
    const body = await c.req.parseBody()
    const file = body.image
    const url = file instanceof File ? await saveProductImage(file) : null
    if (!url) return c.json(uploadError, 400)
    return c.json({ url }, 201)
  })

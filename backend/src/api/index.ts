// Route registry: every route is mounted under /api (DOC/06-constraints.md).

import { Hono } from 'hono'
import { serveStatic } from '@hono/bun'
import { authRoutes } from './auth.ts'
import { products } from './products.ts'
import { variants } from './variants.ts'
import { cart } from './cart.ts'
import { orders } from './orders.ts'
import { payments } from './payments.ts'
import { webhooks } from './webhooks.ts'
import { admin } from './admin.ts'
import { isDatabaseReady } from '../services/database.ts'

export const api = new Hono()
  .get('/health', (c) => c.json({ status: 'ok' }))
  .get('/health/ready', async (c) => {
    if (await isDatabaseReady()) return c.json({ status: 'ready', database: 'connected' })
    return c.json({
      error: { code: 'DATABASE_UNAVAILABLE', message: 'The database is unavailable.' },
    }, 503)
  })
  .use('/uploads/products/*', serveStatic({
    root: './uploads/products',
    rewriteRequestPath: (path) => path.replace(/^\/(?:api\/)?uploads\/products/, ''),
  }))
  .route('/auth', authRoutes)
  .route('/products', products)
  .route('/variants', variants)
  .route('/cart', cart)
  .route('/orders', orders)
  .route('/payments', payments)
  .route('/webhooks', webhooks)
  .route('/admin', admin)
  .all('*', (c) => c.json({
    error: { code: 'NOT_FOUND', message: 'The requested API resource was not found.' },
  }, 404))
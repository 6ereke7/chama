// Route registry: every route is mounted under /api (DOC/06-constraints.md).

import { Hono } from 'hono'
import { authRoutes } from './auth.ts'
import { products } from './products.ts'
import { variants } from './variants.ts'
import { cart } from './cart.ts'
import { orders } from './orders.ts'
import { payments } from './payments.ts'
import { admin } from './admin.ts'
import { sql } from '../db/client.ts'

export const api = new Hono()
  .get('/health', (c) => c.json({ status: 'ok' }))
  .get('/health/ready', async (c) => {
    try {
      await sql`select 1`
      return c.json({ status: 'ready', database: 'connected' })
    } catch (error) {
      console.error('Database readiness check failed.', error)
      return c.json({
        error: { code: 'DATABASE_UNAVAILABLE', message: 'The database is unavailable.' },
      }, 503)
    }
  })
  .route('/auth', authRoutes)
  .route('/products', products)
  .route('/variants', variants)
  .route('/cart', cart)
  .route('/orders', orders)
  .route('/payments', payments)
  .route('/admin', admin)
  .all('*', (c) => c.json({
    error: { code: 'NOT_FOUND', message: 'The requested API resource was not found.' },
  }, 404))
// Route registry: every route is mounted under /api (DOC/06-constraints.md).

import { Hono } from 'hono'
import { authRoutes } from './auth.ts'
import { products } from './products.ts'
import { variants } from './variants.ts'
import { cart } from './cart.ts'
import { orders } from './orders.ts'
import { payments } from './payments.ts'

export const api = new Hono()
  .route('/auth', authRoutes)
  .route('/products', products)
  .route('/variants', variants)
  .route('/cart', cart)
  .route('/orders', orders)
  .route('/payments', payments)
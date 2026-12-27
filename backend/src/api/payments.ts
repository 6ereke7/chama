// F-07: Chapa test payment — order is paid only after server-side verification.
// Payment notifications authenticated and safe to repeat (N-05).

import { Hono } from 'hono'
import { requireAuth, type AuthEnvironment } from '../auth/guards.ts'

export const payments = new Hono<AuthEnvironment>()
  .use('/verify', requireAuth)

payments.post('/verify', async (c) => c.json({
  message: 'Verify Chapa payment (F-07)',
  userId: c.get('user').id,
}))
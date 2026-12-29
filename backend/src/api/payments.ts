// F-07: Chapa test payment — order is paid only after server-side verification.
// Payment notifications authenticated and safe to repeat (N-05).

import { Hono } from 'hono'
import { requireAuth, type AuthEnvironment } from '../auth/guards.ts'
import { expireOverdueOrders } from '../services/checkout.ts'

export const payments = new Hono<AuthEnvironment>()
  .use('/verify', requireAuth)

payments.post('/verify', async (c) => {
  await expireOverdueOrders()
  // TODO (F-07 / DOC/08-open-questions.md #1): verify with Chapa server-side,
  // then atomically mark the order paid only when it is still pending_payment and
  // not expired (same DB transaction as stock deduction). Duplicate notifications
  // must be no-ops (N-05). If payment is confirmed after expiry, do not invent the
  // policy — resolve open question #1 (needs_review vs refund path) before finalizing.
  return c.json({
    message: 'Verify Chapa payment (F-07)',
    userId: c.get('user').id,
  })
})

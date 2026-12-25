// F-07: Chapa test payment — order is paid only after server-side verification.
// Payment notifications authenticated and safe to repeat (N-05).

import { Hono } from 'hono'

export const payments = new Hono()

payments.post('/verify', async (c) => c.json({ message: 'Verify Chapa payment (F-07)' }))
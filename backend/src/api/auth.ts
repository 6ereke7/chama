// Better Auth routes (sign-in, sign-up, sign-out, sessions).
// Public sign-up never creates an admin (seed the role in the DB) — DOC/02-users.md.

import { Hono } from 'hono'
import { auth } from '../auth/auth.ts'

// Better Auth exposes a fetch-style handler, not a Hono app.
export const authRoutes = new Hono()
  .get('/session', async (c) => {
    const current = await auth.api.getSession({ headers: c.req.raw.headers })
    if (!current) return c.json({ user: null, session: null })

    return c.json({
      user: {
        id: current.user.id,
        name: current.user.name,
        email: current.user.email,
        role: current.user.role,
      },
      session: { expiresAt: current.session.expiresAt },
    })
  })
  .all('*', (c) => auth.handler(c.req.raw))

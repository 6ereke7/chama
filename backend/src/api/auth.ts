// Better Auth routes (sign-in, sign-up, sign-out, sessions).
// Public sign-up never creates an admin (seed the role in the DB) — DOC/02-users.md.

import { Hono } from 'hono'
import { auth } from '../auth/auth.ts'

// Better Auth exposes a fetch-style handler, not a Hono app.
export const authRoutes = new Hono().all('*', (c) => auth.handler(c.req.raw))

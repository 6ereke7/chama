import { Hono } from 'hono'
import { requireRole, type AuthEnvironment } from '../auth/guards.ts'

export const admin = new Hono<AuthEnvironment>()
  .get('/session', requireRole('admin'), (c) => {
    const { id, name, email, role } = c.get('user')
    return c.json({ user: { id, name, email, role } })
  })

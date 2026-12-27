import type { MiddlewareHandler } from 'hono'
import { auth, type Session, type User } from './auth.ts'

export interface AuthVariables {
  user: User
  session: Session['session']
}

export interface AuthEnvironment {
  Variables: AuthVariables
}

type SessionResult =
  | { status: 'missing' }
  | { status: 'invalid-role' }
  | { status: 'authenticated'; user: User }

async function loadSession(c: Parameters<MiddlewareHandler<AuthEnvironment>>[0]): Promise<SessionResult> {
  const current = await auth.api.getSession({ headers: c.req.raw.headers })
  if (!current) return { status: 'missing' }

  if (current.user.role !== 'customer' && current.user.role !== 'admin') {
    return { status: 'invalid-role' }
  }

  c.set('user', current.user)
  c.set('session', current.session)
  return { status: 'authenticated', user: current.user }
}

export const requireAuth: MiddlewareHandler<AuthEnvironment> = async (c, next) => {
  const result = await loadSession(c)
  if (result.status === 'missing') {
    return c.json({
      error: { code: 'UNAUTHENTICATED', message: 'Sign in to continue.' },
    }, 401)
  }
  if (result.status === 'invalid-role') {
    return c.json({
      error: { code: 'FORBIDDEN', message: 'This account has no valid role.' },
    }, 403)
  }
  await next()
}

export function requireRole(role: 'customer' | 'admin'): MiddlewareHandler<AuthEnvironment> {
  return async (c, next) => {
    const result = await loadSession(c)
    if (result.status === 'missing') {
      return c.json({
        error: { code: 'UNAUTHENTICATED', message: 'Sign in to continue.' },
      }, 401)
    }
    if (result.status === 'invalid-role' || result.user.role !== role) {
      return c.json({
        error: { code: 'FORBIDDEN', message: 'You do not have permission to access this resource.' },
      }, 403)
    }
    await next()
  }
}

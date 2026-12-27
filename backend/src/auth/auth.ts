// Better Auth instance (database sessions with cookies — DOC/06-constraints.md).
// Checkout requires sign-in; public sign-up never creates an admin (seed the admin).

import { betterAuth } from 'better-auth'
import { drizzleAdapter } from '@better-auth/drizzle-adapter'
import { db } from '../db/client.ts'
import { env } from '../config/env.ts'
import * as authSchema from '../db/auth-schema.ts'

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: 'pg', schema: authSchema }),
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins: [new URL(env.APP_URL).origin],
  emailAndPassword: { enabled: true },
  user: {
    additionalFields: {
      role: { type: 'string', defaultValue: 'customer', input: false },
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => ({
          data: { ...user, role: 'customer' },
        }),
      },
      update: {
        before: async (user) => (
          Object.hasOwn(user, 'role') ? false : undefined
        ),
      },
    },
  },
})

export type Session = typeof auth.$Infer.Session
export type User = Session['user']
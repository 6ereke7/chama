// Drizzle client wired to Supabase PostgreSQL via DATABASE_URL.
// Use the connection pooler (port 6543, ?sslmode=require) so the free Supabase
// tier doesn't run out of connections — DOC/06-constraints.md.

import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import { env } from '../config/env.ts'
import * as authSchema from './auth-schema.ts'
import * as schema from './schema.ts'

export const sql = postgres(env.DATABASE_URL, {
  max: 5,
  idle_timeout: 20,
  connect_timeout: 10,
})
export const db = drizzle(sql, { schema: { ...schema, ...authSchema } })
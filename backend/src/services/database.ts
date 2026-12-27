import { sql } from '../db/client.ts'

export async function isDatabaseReady(): Promise<boolean> {
  try {
    await sql`select 1`
    return true
  } catch (error) {
    console.error('Database readiness check failed.', error)
    return false
  }
}

export async function closeDatabaseConnection(): Promise<void> {
  await sql.end({ timeout: 5 })
}

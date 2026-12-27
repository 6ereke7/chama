import { sql } from 'drizzle-orm'
import { db, sql as client } from '../db/client.ts'
import { user } from '../db/auth-schema.ts'

const email = process.argv[2]?.trim().toLowerCase()

if (!email) {
  console.error('Usage: bun run src/auth/promote-admin.ts <existing-user-email>')
  process.exitCode = 1
} else {
  try {
    const [updated] = await db
      .update(user)
      .set({ role: 'admin', updatedAt: new Date() })
      .where(sql`lower(${user.email}) = ${email}`)
      .returning({ id: user.id, email: user.email })

    if (!updated) {
      throw new Error(`No existing account found for ${email}. Create the account before promoting it.`)
    }

    console.log(`Granted admin role to ${updated.email} (${updated.id}).`)
  } catch (error) {
    console.error('Could not promote the account to admin.', error)
    process.exitCode = 1
  } finally {
    await client.end({ timeout: 5 })
  }
}

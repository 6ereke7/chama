// Main entry point: creates the Hono app and exports the server config.
// Run with: bun run index.ts  (Bun 1.4+)

import { createApp } from './src/app.ts'
import { env } from './src/config/env.ts'
import { closeDatabaseConnection } from './src/services/database.ts'
import { expireOverdueOrders } from './src/services/checkout.ts'

const app = createApp()
const EXPIRY_INTERVAL_MS = 30_000

let expiryInFlight = false

async function runExpiryPass(reason: 'startup' | 'interval' | 'shutdown') {
  if (expiryInFlight) return 0
  expiryInFlight = true
  try {
    const expired = await expireOverdueOrders()
    if (expired > 0) {
      console.info(`Expired ${expired} overdue pending_payment order(s) (${reason}).`)
    }
    return expired
  } catch (error: unknown) {
    console.error('Could not expire overdue orders and release their stock reservations.', error)
    return 0
  } finally {
    expiryInFlight = false
  }
}

void runExpiryPass('startup')

const expiryTimer = setInterval(() => {
  void runExpiryPass('interval')
}, EXPIRY_INTERVAL_MS)

let shuttingDown = false
async function shutdown(signal: string) {
  if (shuttingDown) return
  shuttingDown = true
  console.info(`Shutting down (${signal})...`)
  clearInterval(expiryTimer)
  await runExpiryPass('shutdown')
  await closeDatabaseConnection()
  process.exit(0)
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    void shutdown(signal)
  })
}

// Export default so Bun can serve it
export default {
  port: env.PORT,
  fetch: app.fetch,
}

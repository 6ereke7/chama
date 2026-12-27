// Main entry point: creates the Hono app and exports the server config.
// Run with: bun run index.ts  (Bun 1.4+)

import { createApp } from './src/app.ts'
import { env } from './src/config/env.ts'

const app = createApp()

// Export default so Bun can serve it
export default {
  port: env.PORT,
  fetch: app.fetch,
}
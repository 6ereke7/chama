// Creates the Hono app: all API routes under /api, plus static serving of the
// built React app (one service: Hono serves the built React app and the API).
// In development, Vite serves the frontend and proxies /api to this app.

import { Hono } from 'hono'
import { serveStatic } from '@hono/bun'
import { api } from './api'

export function createApp() {
  const app = new Hono()

  // All API routes, including auth, live under /api (DOC/06-constraints.md).
  app.route('/api', api)

  // Serve the built React app from ../frontend/dist (set by `vite build`).
  app.use('/*', serveStatic({ root: '../frontend/dist' }))
  app.get('/*', serveStatic({ path: '../frontend/dist/index.html' }))

  return app
}
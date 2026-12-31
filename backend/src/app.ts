// Creates the Hono app: all API routes under /api, plus static serving of the
// built React app (one service: Hono serves the built React app and the API).
// In development, Vite serves the frontend and proxies /api to this app.

import { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { serveStatic } from '@hono/bun'
import { cors } from 'hono/cors'
import { api } from './api'
import { env } from './config/env.ts'

export function createApp() {
  const app = new Hono()

  app.use('/api/*', cors({
    origin: new URL(env.APP_URL).origin,
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization', 'X-Chapa-Signature'],
    credentials: true,
    maxAge: 600,
  }))

  app.onError((error, c) => {
    if (error instanceof HTTPException) return error.getResponse()
    console.error('Unhandled request error.', error)
    return c.json({ error: { code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected error occurred.' } }, 500)
  })

  app.notFound((c) => c.json({ error: { code: 'NOT_FOUND', message: 'The requested resource was not found.' } }, 404))

  // All API routes, including auth, live under /api (DOC/06-constraints.md).
  app.route('/api', api)

  // Serve the built React app from ../frontend/dist (set by `vite build`).
  app.use('/*', serveStatic({ root: '../frontend/dist' }))
  app.get('/*', serveStatic({ path: '../frontend/dist/index.html' }))

  return app
}
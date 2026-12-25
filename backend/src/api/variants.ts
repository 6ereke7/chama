// Product variants (size, colour, stock) — managed by admin (F-09).

import { Hono } from 'hono'

export const variants = new Hono()

variants.get('/', (c) => c.json({ message: 'List variants (F-09)' }))
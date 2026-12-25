// F-01: Product list with size, colour, price filters
// F-02: Product page — shows images, price, sizes, colours; sold-out variants cannot be added

import { Hono } from 'hono'

export const products = new Hono()

products.get('/', (c) => c.json({ message: 'List products (F-01)' }))
products.get('/:slug', (c) => c.json({ message: 'Product page (F-02)', slug: c.req.param('slug') }))
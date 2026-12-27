import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { requireRole } from '../auth/guards.ts'
import {
  createProduct,
  getPublicProduct,
  listAdminProducts,
  listPublicProducts,
  updateProduct,
} from '../services/catalog.ts'
import {
  createProductInput,
  numericIdParam,
  productListQuery,
  updateProductInput,
} from './catalogSchemas.ts'
import { validationError } from './validation.ts'

export const products = new Hono()

products.get('/', zValidator('query', productListQuery, validationError), async (c) => {
  const productRows = await listPublicProducts(c.req.valid('query'))
  return c.json({ products: productRows })
})

products.get('/admin', requireRole('admin'), async (c) => {
  const productRows = await listAdminProducts()
  return c.json({ products: productRows })
})

products.get('/:slug', async (c) => {
  const result = await getPublicProduct(c.req.param('slug'))
  if ('error' in result) return c.json(result.error, result.status)
  return c.json({ product: result.product })
})

products.post('/', requireRole('admin'), zValidator('json', createProductInput, validationError), async (c) => {
  const result = await createProduct(c.req.valid('json'))
  if ('error' in result) return c.json(result.error, result.status)
  return c.json({ product: result.product }, result.status)
})

products.patch('/:id', requireRole('admin'), zValidator('param', numericIdParam, validationError),
  zValidator('json', updateProductInput, validationError), async (c) => {
    const { id } = c.req.valid('param')
    const result = await updateProduct(id, c.req.valid('json'))
    if ('error' in result) return c.json(result.error, result.status)
    return c.json({ product: result.product })
  })

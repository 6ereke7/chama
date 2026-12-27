import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { requireRole } from '../auth/guards.ts'
import type { AuthEnvironment } from '../auth/guards.ts'
import {
  createVariant,
  listVariants,
  updateVariant,
} from '../services/catalogVariants.ts'
import {
  createVariantInput,
  numericIdParam,
  variantListQuery,
  updateVariantInput,
} from './catalogSchemas.ts'
import { validationError } from './validation.ts'

export const variants = new Hono<AuthEnvironment>()

variants.use('*', requireRole('admin'))

variants.get('/', zValidator('query', variantListQuery, validationError), async (c) => {
  const variantRows = await listVariants(c.req.valid('query'))
  return c.json({ variants: variantRows })
})

variants.post('/', zValidator('json', createVariantInput, validationError), async (c) => {
  const result = await createVariant(c.req.valid('json'))
  if ('error' in result) return c.json(result.error, result.status)
  return c.json({ variant: result.variant }, result.status)
})

variants.patch('/:id', zValidator('param', numericIdParam, validationError),
  zValidator('json', updateVariantInput, validationError), async (c) => {
    const { id } = c.req.valid('param')
    const result = await updateVariant(id, c.req.valid('json'))
    if ('error' in result) return c.json(result.error, result.status)
    return c.json({ variant: result.variant })
  })

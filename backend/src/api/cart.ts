// Cart items — F-03 (add, change quantity, remove; survives reload and sign-in)
// Guest cart is kept in the browser until sign-in, then merged into the account (DOC/02-users.md).

import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { requireAuth, type AuthEnvironment } from '../auth/guards.ts'
import { numericIdParam } from './catalogSchemas.ts'
import { addCartItemInput, mergeCartInput, updateCartItemInput } from './commerceSchemas.ts'
import { validationError } from './validation.ts'
import { addCartItem, getCart, mergeCart, removeCartItem, updateCartItem } from '../services/cart.ts'

export const cart = new Hono<AuthEnvironment>()
  .use('*', requireAuth)

cart.get('/', async (c) => c.json(await getCart(c.get('user').id)))

cart.post('/merge', zValidator('json', mergeCartInput, validationError), async (c) => {
  const result = await mergeCart(c.get('user').id, c.req.valid('json').items)
  return c.json(result.cart)
})

cart.post('/', zValidator('json', addCartItemInput, validationError), async (c) => {
  const result = await addCartItem(c.get('user').id, c.req.valid('json'))
  if ('error' in result) return c.json(result.error, result.status)
  return c.json(result.cart)
})

cart.patch('/:id', zValidator('param', numericIdParam, validationError),
  zValidator('json', updateCartItemInput, validationError), async (c) => {
    const result = await updateCartItem(
      c.get('user').id,
      c.req.valid('param').id,
      c.req.valid('json').quantity,
    )
    if ('error' in result) return c.json(result.error, result.status)
    return c.json(result.cart)
  })

cart.delete('/:id', zValidator('param', numericIdParam, validationError), async (c) => {
  const result = await removeCartItem(c.get('user').id, c.req.valid('param').id)
  return c.json(result.cart)
})
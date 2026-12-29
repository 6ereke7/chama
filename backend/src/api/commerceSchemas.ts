import { z } from 'zod'

const cartItemInput = z.object({
  variantId: z.number().int().positive().max(2_147_483_647),
  quantity: z.number().int().positive().max(99),
})

export const addCartItemInput = cartItemInput

export const mergeCartInput = z.object({
  items: z.array(cartItemInput).max(100).refine(
    (items) => new Set(items.map((item) => item.variantId)).size === items.length,
    'Each size variant may appear only once.',
  ),
})

export const updateCartItemInput = z.object({
  quantity: z.number().int().positive().max(99),
})

export const checkoutInput = z.object({
  line1: z.string().trim().min(1).max(500),
  city: z.string().trim().min(1).max(100),
  region: z.string().trim().min(1).max(100),
  phone: z.string().trim().min(7).max(20).regex(/^\+?[0-9\s()-]{7,20}$/),
})

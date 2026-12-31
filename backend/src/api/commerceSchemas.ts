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

export const paymentVerifyInput = z.object({
  orderId: z.coerce.number().int().positive().max(2_147_483_647),
})

export const adminOrderStatusInput = z.object({
  status: z.enum([
    'pending_payment',
    'paid',
    'processing',
    'shipped',
    'delivered',
    'expired',
    'needs_review',
  ]),
})

export const chapaWebhookInput = z.object({
  webhook_type: z.string(),
  event: z.string(),
  status: z.string(),
  mode: z.string().optional(),
  amount: z.union([z.string(), z.number()]).optional(),
  currency: z.string().optional(),
  merchant_reference: z.string().optional(),
  chapa_reference: z.string().optional(),
})

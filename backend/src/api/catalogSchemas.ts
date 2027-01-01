import { z } from 'zod'

export const productImageInput = z.object({
  url: z.string().trim().min(1).max(2_000),
  alt: z.string().trim().max(500).default(''),
  colour: z.string().trim().max(64).nullable().optional(),
  position: z.number().int().min(0).max(2_147_483_647).default(0),
})

const category = z.enum(['sneakers', 'boots', 'sandals'])

export const createProductInput = z.object({
  name: z.string().trim().min(1).max(255),
  slug: z.string().trim().min(1).max(255).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  description: z.string().trim().max(10_000).nullable().optional(),
  priceSantim: z.number().int().positive().max(2_147_483_647),
  active: z.boolean().default(true),
  category: category.default('sneakers'),
  images: z.array(productImageInput).max(20).default([]),
})

export const updateProductInput = createProductInput
  .omit({ images: true })
  .partial()
  // no default here: omitting `active` must not republish a hidden product
  .extend({ active: z.boolean().optional(), category: category.optional(), images: z.array(productImageInput).max(20).optional() })
  .refine((value) => Object.keys(value).length > 0, 'Provide at least one product field to update.')

const variantFields = {
  productId: z.number().int().positive().max(2_147_483_647),
  size: z.number().int().positive(),
  colour: z.string().trim().min(1).max(64),
  stock: z.number().int().min(0).max(2_147_483_647),
  active: z.boolean().default(true),
}

export const createVariantInput = z.object(variantFields)

export const updateVariantInput = z.object({
  productId: variantFields.productId.optional(),
  size: variantFields.size.optional(),
  colour: variantFields.colour.optional(),
  stock: variantFields.stock.optional(),
  active: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, 'Provide at least one variant field to update.')

export const numericIdParam = z.object({
  id: z.coerce.number().int().positive().max(2_147_483_647),
})

export const productListQuery = z.object({
  size: z.coerce.number().int().positive().optional(),
  colour: z.string().trim().min(1).max(64).optional(),
  minPriceSantim: z.coerce.number().int().min(0).max(2_147_483_647).optional(),
  maxPriceSantim: z.coerce.number().int().min(0).max(2_147_483_647).optional(),
}).refine(
  ({ minPriceSantim, maxPriceSantim }) => (
    minPriceSantim === undefined || maxPriceSantim === undefined || minPriceSantim <= maxPriceSantim
  ),
  { message: 'minPriceSantim must not exceed maxPriceSantim.' },
)

export const variantListQuery = z.object({
  productId: z.coerce.number().int().positive().max(2_147_483_647).optional(),
})

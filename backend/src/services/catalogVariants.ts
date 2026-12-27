import { and, asc, eq, lte } from 'drizzle-orm'
import { db } from '../db/client.ts'
import { products, variants } from '../db/schema.ts'

type VariantFilters = { productId?: number }
type CreateVariantInput = {
  productId: number
  size: number
  colour: string
  stock: number
  active: boolean
}
type UpdateVariantInput = Partial<CreateVariantInput>

type ServiceError = {
  error: { code: string; message: string }
  status: 404 | 409
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error
    && error.code === '23505'
}

function serializeVariant(variant: typeof variants.$inferSelect) {
  return {
    id: String(variant.id),
    productId: String(variant.productId),
    size: Number(variant.size),
    colour: variant.colour,
    stock: variant.stock,
    reserved: variant.reserved,
    availableStock: variant.stock - variant.reserved,
    active: variant.active,
  }
}

export async function listVariants(filters: VariantFilters) {
  const rows = await db.select().from(variants)
    .where(filters.productId === undefined ? undefined : eq(variants.productId, filters.productId))
    .orderBy(asc(variants.productId), asc(variants.size), asc(variants.colour))
  return rows.map(serializeVariant)
}

export async function createVariant(input: CreateVariantInput) {
  const [parentProduct] = await db.select({ id: products.id }).from(products)
    .where(eq(products.id, input.productId)).limit(1)
  if (!parentProduct) {
    return {
      error: { code: 'NOT_FOUND', message: 'Product not found.' },
      status: 404,
    } satisfies ServiceError
  }

  try {
    const [created] = await db.insert(variants).values({
      productId: input.productId,
      size: String(input.size),
      colour: input.colour,
      stock: input.stock,
      active: input.active,
    }).returning()
    if (!created) throw new Error('Variant insert did not return a row.')
    return { variant: serializeVariant(created), status: 201 as const }
  } catch (error) {
    if (isUniqueViolation(error)) return duplicateVariantError()
    throw error
  }
}

export async function updateVariant(id: number, input: UpdateVariantInput) {
  if (input.productId !== undefined) {
    const [parentProduct] = await db.select({ id: products.id }).from(products)
      .where(eq(products.id, input.productId)).limit(1)
    if (!parentProduct) {
      return {
        error: { code: 'NOT_FOUND', message: 'Product not found.' },
        status: 404,
      } satisfies ServiceError
    }
  }

  const changes: Partial<typeof variants.$inferInsert> = {}
  if (input.productId !== undefined) changes.productId = input.productId
  if (input.size !== undefined) changes.size = String(input.size)
  if (input.colour !== undefined) changes.colour = input.colour
  if (input.stock !== undefined) changes.stock = input.stock
  if (input.active !== undefined) changes.active = input.active

  try {
    const [updated] = input.stock === undefined
      ? await db.update(variants).set(changes).where(eq(variants.id, id)).returning()
      : await db.update(variants).set(changes).where(and(
        eq(variants.id, id),
        lte(variants.reserved, input.stock),
      )).returning()
    if (updated) return { variant: serializeVariant(updated) }

    const [existing] = await db.select().from(variants).where(eq(variants.id, id)).limit(1)
    if (!existing) {
      return {
        error: { code: 'NOT_FOUND', message: 'Variant not found.' },
        status: 404,
      } satisfies ServiceError
    }
    if (input.stock !== undefined && existing.reserved > input.stock) {
      return {
        error: {
          code: 'STOCK_RESERVED',
          message: `Stock cannot be lower than the ${existing.reserved} unit(s) currently reserved.`,
        },
        status: 409,
      } satisfies ServiceError
    }
    return {
      error: { code: 'CONFLICT', message: 'Variant could not be updated.' },
      status: 409,
    } satisfies ServiceError
  } catch (error) {
    if (isUniqueViolation(error)) return duplicateVariantError()
    throw error
  }
}

function duplicateVariantError(): ServiceError {
  return {
    error: {
      code: 'CONFLICT',
      message: 'A variant with this product, size, and colour already exists.',
    },
    status: 409,
  }
}

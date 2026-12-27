import { and, asc, eq, exists, gte, inArray, lte, sql } from 'drizzle-orm'
import { db } from '../db/client.ts'
import { productImages, products, variants } from '../db/schema.ts'

type ProductImageInput = {
  url: string
  alt: string
  colour?: string | null
  position: number
}

type ProductFilters = {
  size?: number
  colour?: string
  minPriceSantim?: number
  maxPriceSantim?: number
}

type CreateProductInput = {
  name: string
  slug: string
  description?: string | null
  priceSantim: number
  active: boolean
  images: ProductImageInput[]
}

type UpdateProductInput = Partial<Omit<CreateProductInput, 'images'>> & {
  images?: ProductImageInput[]
}

type ProductRecord = typeof products.$inferSelect
type ImageRecord = typeof productImages.$inferSelect
type VariantRecord = typeof variants.$inferSelect

type ServiceError = {
  error: { code: string; message: string }
  status: 404 | 409
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error
    && error.code === '23505'
}

function serializeProduct(
  product: ProductRecord,
  images: ImageRecord[],
  productVariants: VariantRecord[],
) {
  return {
    id: String(product.id),
    name: product.name,
    slug: product.slug,
    description: product.description,
    priceSantim: product.price,
    active: product.active,
    images: images.map((image) => ({
      id: String(image.id),
      productId: String(image.productId),
      url: image.url,
      alt: image.alt,
      colour: image.colour,
      position: image.position,
    })),
    variants: productVariants.map((variant) => ({
      id: String(variant.id),
      productId: String(variant.productId),
      size: Number(variant.size),
      colour: variant.colour,
      stock: variant.stock,
      reserved: variant.reserved,
      availableStock: variant.stock - variant.reserved,
      active: variant.active,
    })),
  }
}

async function loadProducts(productRows: ProductRecord[], includeHidden: boolean) {
  const productIds = productRows.map((product) => product.id)
  if (productIds.length === 0) return []

  const variantVisibility = includeHidden
    ? undefined
    : and(eq(variants.active, true), sql`${variants.stock} > ${variants.reserved}`)
  const [images, productVariants] = await Promise.all([
    db.select().from(productImages).where(inArray(productImages.productId, productIds))
      .orderBy(asc(productImages.position), asc(productImages.id)),
    db.select().from(variants).where(and(
      inArray(variants.productId, productIds),
      variantVisibility,
    )).orderBy(asc(variants.size), asc(variants.colour)),
  ])

  return productRows.map((product) => serializeProduct(
    product,
    images.filter((image) => image.productId === product.id),
    productVariants.filter((variant) => variant.productId === product.id),
  ))
}

export async function listPublicProducts(filters: ProductFilters) {
  const predicates = [eq(products.active, true)]
  if (filters.minPriceSantim !== undefined) predicates.push(gte(products.price, filters.minPriceSantim))
  if (filters.maxPriceSantim !== undefined) predicates.push(lte(products.price, filters.maxPriceSantim))

  if (filters.size !== undefined || filters.colour !== undefined) {
    const variantPredicates = [
      eq(variants.productId, products.id),
      eq(variants.active, true),
      sql`${variants.stock} > ${variants.reserved}`,
    ]
    if (filters.size !== undefined) variantPredicates.push(eq(variants.size, String(filters.size)))
    if (filters.colour !== undefined) {
      variantPredicates.push(sql`lower(${variants.colour}) = lower(${filters.colour})`)
    }
    predicates.push(exists(db.select({ id: variants.id }).from(variants).where(and(...variantPredicates))))
  }

  const productRows = await db.select().from(products)
    .where(and(...predicates))
    .orderBy(asc(products.name))
  return loadProducts(productRows, false)
}

export async function listAdminProducts() {
  const productRows = await db.select().from(products).orderBy(asc(products.name))
  return loadProducts(productRows, true)
}

export async function getPublicProduct(slug: string) {
  const [product] = await db.select().from(products).where(and(
    eq(products.slug, slug),
    eq(products.active, true),
  )).limit(1)
  if (!product) {
    return {
      error: { code: 'NOT_FOUND', message: 'Product not found.' },
      status: 404,
    } satisfies ServiceError
  }

  const [images, productVariants] = await Promise.all([
    db.select().from(productImages).where(eq(productImages.productId, product.id))
      .orderBy(asc(productImages.position), asc(productImages.id)),
    db.select().from(variants).where(and(
      eq(variants.productId, product.id),
      eq(variants.active, true),
      sql`${variants.stock} > ${variants.reserved}`,
    )).orderBy(asc(variants.size), asc(variants.colour)),
  ])
  return { product: serializeProduct(product, images, productVariants) }
}

export async function createProduct(input: CreateProductInput) {
  try {
    const { product, images } = await db.transaction(async (tx) => {
      const [created] = await tx.insert(products).values({
        name: input.name,
        slug: input.slug,
        description: input.description ?? null,
        price: input.priceSantim,
        active: input.active,
      }).returning()
      if (!created) throw new Error('Product insert did not return a row.')

      let createdImages: ImageRecord[] = []
      if (input.images.length > 0) createdImages = await insertImages(tx, created.id, input.images)
      return { product: created, images: createdImages }
    })
    return { product: serializeProduct(product, images, []), status: 201 as const }
  } catch (error) {
    if (isUniqueViolation(error)) {
      return {
        error: { code: 'CONFLICT', message: 'A product with this slug already exists.' },
        status: 409,
      } satisfies ServiceError
    }
    throw error
  }
}

export async function updateProduct(id: number, input: UpdateProductInput) {
  try {
    const updated = await db.transaction(async (tx) => {
      const productChanges: Partial<typeof products.$inferInsert> = {}
      if (input.name !== undefined) productChanges.name = input.name
      if (input.slug !== undefined) productChanges.slug = input.slug
      if (input.description !== undefined) productChanges.description = input.description
      if (input.priceSantim !== undefined) productChanges.price = input.priceSantim
      if (input.active !== undefined) productChanges.active = input.active

      const [product] = Object.keys(productChanges).length > 0
        ? await tx.update(products).set(productChanges).where(eq(products.id, id)).returning()
        : await tx.select().from(products).where(eq(products.id, id)).limit(1)
      if (!product) return undefined

      if (input.images !== undefined) {
        await tx.delete(productImages).where(eq(productImages.productId, id))
        if (input.images.length > 0) await insertImages(tx, id, input.images)
      }
      return product
    })
    if (!updated) {
      return {
        error: { code: 'NOT_FOUND', message: 'Product not found.' },
        status: 404,
      } satisfies ServiceError
    }

    const [images, productVariants] = await Promise.all([
      db.select().from(productImages).where(eq(productImages.productId, id))
        .orderBy(asc(productImages.position), asc(productImages.id)),
      db.select().from(variants).where(and(
        eq(variants.productId, id),
        eq(variants.active, true),
        sql`${variants.stock} > ${variants.reserved}`,
      )).orderBy(asc(variants.size), asc(variants.colour)),
    ])
    return { product: serializeProduct(updated, images, productVariants) }
  } catch (error) {
    if (isUniqueViolation(error)) {
      return {
        error: { code: 'CONFLICT', message: 'A product with this slug already exists.' },
        status: 409,
      } satisfies ServiceError
    }
    throw error
  }
}

async function insertImages(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  productId: number,
  images: ProductImageInput[],
) {
  return tx.insert(productImages).values(images.map((image) => ({
    productId,
    url: image.url,
    alt: image.alt,
    colour: image.colour ?? null,
    position: image.position,
  }))).returning()
}

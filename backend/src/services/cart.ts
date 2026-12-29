import { and, eq, inArray } from 'drizzle-orm'
import { db } from '../db/client.ts'
import { cartItems, productImages, products, variants } from '../db/schema.ts'

type CartError = {
  error: { code: string; message: string }
  status: 404 | 409
}

type CartInput = { variantId: number; quantity: number }

function serializeProduct(
  product: typeof products.$inferSelect,
  images: (typeof productImages.$inferSelect)[],
  productVariants: (typeof variants.$inferSelect)[],
) {
  return {
    id: String(product.id),
    name: product.name,
    slug: product.slug,
    description: product.description ?? '',
    priceSantim: product.price,
    active: product.active,
    images: images.map((image) => ({
      id: String(image.id),
      productId: String(image.productId),
      url: image.url,
      alt: image.alt,
      colour: image.colour ?? '',
      position: image.position,
    })),
    variants: productVariants.map((variant) => ({
      id: String(variant.id),
      productId: String(variant.productId),
      size: Number(variant.size),
      colour: variant.colour,
      stock: variant.stock,
      reserved: variant.reserved,
      active: variant.active,
    })),
  }
}

export async function getCart(userId: string) {
  const rows = await db.select().from(cartItems)
    .where(eq(cartItems.userId, userId))
    .orderBy(cartItems.id)
  const productIds = [...new Set(rows.map((row) => row.variantId))]
  const cartVariants = productIds.length === 0
    ? []
    : await db.select().from(variants).where(inArray(variants.id, productIds))
  const relatedProductIds = [...new Set(cartVariants.map((variant) => variant.productId))]
  const [productRows, imageRows, allVariants] = relatedProductIds.length === 0
    ? [[], [], []] as const
    : await Promise.all([
      db.select().from(products).where(inArray(products.id, relatedProductIds)),
      db.select().from(productImages).where(inArray(productImages.productId, relatedProductIds)),
      db.select().from(variants).where(inArray(variants.productId, relatedProductIds)),
    ])

  const serializedProducts = productRows.map((product) => serializeProduct(
    product,
    imageRows.filter((image) => image.productId === product.id),
    allVariants.filter((variant) => variant.productId === product.id),
  ))
  return {
    items: rows.map((item) => ({
      id: String(item.id),
      userId: item.userId,
      variantId: String(item.variantId),
      quantity: item.quantity,
    })),
    products: serializedProducts,
  }
}

export async function addCartItem(userId: string, input: CartInput) {
  const error = await db.transaction(async (tx) => {
    const [available] = await tx.select({
      id: variants.id,
      stock: variants.stock,
      reserved: variants.reserved,
    }).from(variants)
      .innerJoin(products, eq(products.id, variants.productId))
      .where(and(
        eq(variants.id, input.variantId),
        eq(variants.active, true),
        eq(products.active, true),
      )).limit(1).for('update')
    if (!available) return unavailableVariantError()

    const [existing] = await tx.select().from(cartItems).where(and(
      eq(cartItems.userId, userId),
      eq(cartItems.variantId, input.variantId),
    )).limit(1)
    const nextQuantity = (existing?.quantity ?? 0) + input.quantity
    if (nextQuantity > 99) {
      return {
        error: { code: 'QUANTITY_LIMIT', message: 'A cart item cannot exceed 99 pairs.' },
        status: 409,
      } satisfies CartError
    }
    if (nextQuantity > available.stock - available.reserved) {
      return {
        error: {
          code: 'INSUFFICIENT_STOCK',
          message: `Only ${available.stock - available.reserved} available for this size.`,
        },
        status: 409,
      } satisfies CartError
    }

    if (existing) {
      await tx.update(cartItems).set({ quantity: nextQuantity }).where(eq(cartItems.id, existing.id))
    } else {
      await tx.insert(cartItems).values({
        userId,
        variantId: input.variantId,
        quantity: input.quantity,
      })
    }
    return null
  })
  if (error) return error
  return { cart: await getCart(userId) }
}

export async function updateCartItem(userId: string, itemId: number, quantity: number) {
  const [item] = await db.select().from(cartItems).where(and(
    eq(cartItems.id, itemId),
    eq(cartItems.userId, userId),
  )).limit(1)
  if (!item) return cartItemNotFoundError()

  const [available] = await db.select({
    stock: variants.stock,
    reserved: variants.reserved,
    variantActive: variants.active,
    productActive: products.active,
  }).from(variants)
    .innerJoin(products, eq(products.id, variants.productId))
    .where(eq(variants.id, item.variantId))
    .limit(1)
  if (!available || !available.variantActive || !available.productActive) return unavailableVariantError()
  if (quantity > available.stock - available.reserved) {
    return {
      error: {
        code: 'INSUFFICIENT_STOCK',
        message: `Only ${available.stock - available.reserved} available for this size.`,
      },
      status: 409,
    } satisfies CartError
  }

  await db.update(cartItems).set({ quantity }).where(and(
    eq(cartItems.id, itemId),
    eq(cartItems.userId, userId),
  ))
  return { cart: await getCart(userId) }
}

export async function removeCartItem(userId: string, itemId: number) {
  await db.delete(cartItems).where(and(
    eq(cartItems.id, itemId),
    eq(cartItems.userId, userId),
  ))
  return { cart: await getCart(userId) }
}

export async function mergeCart(userId: string, guestItems: CartInput[]) {
  await db.transaction(async (tx) => {
    for (const guestItem of guestItems) {
      const [available] = await tx.select({
        stock: variants.stock,
        reserved: variants.reserved,
        variantActive: variants.active,
        productActive: products.active,
      }).from(variants)
        .innerJoin(products, eq(products.id, variants.productId))
        .where(eq(variants.id, guestItem.variantId))
        .limit(1)
      if (!available || !available.variantActive || !available.productActive) continue

      const [existing] = await tx.select().from(cartItems).where(and(
        eq(cartItems.userId, userId),
        eq(cartItems.variantId, guestItem.variantId),
      )).limit(1)
      const quantity = Math.min(
        guestItem.quantity + (existing?.quantity ?? 0),
        available.stock - available.reserved,
        99,
      )
      if (quantity < 1) {
        if (existing) await tx.delete(cartItems).where(eq(cartItems.id, existing.id))
      } else if (existing) {
        await tx.update(cartItems).set({ quantity }).where(eq(cartItems.id, existing.id))
      } else {
        await tx.insert(cartItems).values({
          userId,
          variantId: guestItem.variantId,
          quantity,
        })
      }
    }
  })
  return { cart: await getCart(userId) }
}

function unavailableVariantError(): CartError {
  return {
    error: { code: 'UNAVAILABLE', message: 'This product size is no longer available.' },
    status: 409,
  }
}

function cartItemNotFoundError(): CartError {
  return {
    error: { code: 'NOT_FOUND', message: 'Cart item not found.' },
    status: 404,
  }
}

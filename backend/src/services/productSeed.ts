import { and, eq } from 'drizzle-orm'
import { db } from '../db/client.ts'
import { productImages, products, variants } from '../db/schema.ts'

export type ProductSeed = {
  name: string
  slug: string
  description: string
  priceSantim: number
  category: string
  images: {
    url: string
    alt: string
    colour: string
    position: number
  }[]
  variants: {
    size: number
    colour: string
    stock: number
  }[]
}

export async function seedProducts(productSeeds: ProductSeed[]) {
  await db.transaction(async (tx) => {
    for (const productSeed of productSeeds) {
      const [product] = await tx.insert(products).values({
        name: productSeed.name,
        slug: productSeed.slug,
        description: productSeed.description,
        price: productSeed.priceSantim,
        category: productSeed.category,
        active: true,
      }).onConflictDoUpdate({
        target: products.slug,
        set: {
          name: productSeed.name,
          description: productSeed.description,
          price: productSeed.priceSantim,
          category: productSeed.category,
          active: true,
        },
      }).returning({ id: products.id })

      if (!product) throw new Error(`Failed to seed product "${productSeed.name}".`)

      for (const image of productSeed.images) {
        const [existingImage] = await tx.select({ id: productImages.id })
          .from(productImages)
          .where(and(
            eq(productImages.productId, product.id),
            eq(productImages.url, image.url),
          ))
          .limit(1)

        if (existingImage) {
          await tx.update(productImages).set({
            alt: image.alt,
            colour: image.colour,
            position: image.position,
          }).where(eq(productImages.id, existingImage.id))
        } else {
          await tx.insert(productImages).values({
            productId: product.id,
            url: image.url,
            alt: image.alt,
            colour: image.colour,
            position: image.position,
          })
        }
      }

      if (productSeed.variants.length > 0) {
        await tx.insert(variants).values(productSeed.variants.map((variant) => ({
          productId: product.id,
          size: String(variant.size),
          colour: variant.colour,
          stock: variant.stock,
          active: true,
        }))).onConflictDoNothing({
          target: [variants.productId, variants.size, variants.colour],
        })
      }
    }
  })
}

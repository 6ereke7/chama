// F-06: Stock reservation — held 15 minutes; two buyers cannot get the last pair.
// Server reserves stock with a conditional update inside a transaction,
// never read-then-write. Available stock = stock - reserved.

import { and, eq, sql } from 'drizzle-orm'
import { db } from '../db/client.ts'
import { variants } from '../db/schema.ts'

export async function reserveStock(variantId: number, quantity: number) {
  // Conditional UPDATE: only reserve if enough available stock remains.
  const result = await db
    .update(variants)
    .set({ reserved: sql`${variants.reserved} + ${quantity}` })
    .where(
      and(
        eq(variants.id, variantId),
        sql`${variants.stock} - ${variants.reserved} >= ${quantity}`,
      ),
    )
    .returning({ id: variants.id })

  return result.length > 0
}

export async function releaseStock(variantId: number, reservedAmount: number) {
  await db
    .update(variants)
    .set({ reserved: sql`${variants.reserved} - ${reservedAmount}` })
    .where(eq(variants.id, variantId))
}
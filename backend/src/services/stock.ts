// F-06: Stock reservation — held 15 minutes; two buyers cannot get the last pair.
// Server reserves stock with a conditional update inside a transaction,
// never read-then-write. Available stock = stock - reserved.

import { and, eq, sql } from 'drizzle-orm'
import { db } from '../db/client.ts'
import { variants } from '../db/schema.ts'

export type StockExecutor = Pick<typeof db, 'update'>

export async function reserveStock(
  executor: StockExecutor,
  variantId: number,
  quantity: number,
) {
  // Conditional UPDATE: only reserve if enough available stock remains.
  const result = await executor
    .update(variants)
    .set({ reserved: sql`${variants.reserved} + ${quantity}` })
    .where(
      and(
        eq(variants.id, variantId),
        eq(variants.active, true),
        sql`${variants.stock} - ${variants.reserved} >= ${quantity}`,
      ),
    )
    .returning({ id: variants.id })

  return result.length > 0
}

export async function deductStock(
  executor: StockExecutor,
  variantId: number,
  quantity: number,
) {
  // Conditional UPDATE: only deduct once the reservation is actually paid.
  const result = await executor
    .update(variants)
    .set({
      stock: sql`${variants.stock} - ${quantity}`,
      reserved: sql`${variants.reserved} - ${quantity}`,
    })
    .where(and(
      eq(variants.id, variantId),
      sql`${variants.reserved} >= ${quantity}`,
      sql`${variants.stock} >= ${quantity}`,
    ))
    .returning({ id: variants.id })

  return result.length > 0
}

export async function deductAvailableStock(
  executor: StockExecutor,
  variantId: number,
  quantity: number,
) {
  // For admin-approved late payments: the reservation was already released,
  // so deduct from physical stock only if enough pairs remain.
  const result = await executor
    .update(variants)
    .set({ stock: sql`${variants.stock} - ${quantity}` })
    .where(and(
      eq(variants.id, variantId),
      sql`${variants.stock} >= ${quantity}`,
    ))
    .returning({ id: variants.id })

  return result.length > 0
}

export async function releaseStock(
  executor: StockExecutor,
  variantId: number,
  quantity: number,
) {
  const result = await executor
    .update(variants)
    .set({ reserved: sql`${variants.reserved} - ${quantity}` })
    .where(and(
      eq(variants.id, variantId),
      sql`${variants.reserved} >= ${quantity}`,
    ))
    .returning({ id: variants.id })

  return result.length > 0
}

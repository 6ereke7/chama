// Admin revenue report. Only paid orders (and later stages) count as revenue.

import { eq, inArray, sql } from 'drizzle-orm'
import { db } from '../db/client.ts'
import { orders, payments, products, variants } from '../db/schema.ts'
import { loadOrderLines } from './orders.ts'

const REVENUE_STATUSES = ['paid', 'processing', 'shipped', 'delivered']
const LOW_STOCK_AT = 1
const DAY_MS = 86_400_000
const ADDIS_OFFSET_MS = 3 * 3_600_000 // UTC+3, no daylight saving

/** Calendar date (YYYY-MM-DD) in Addis Ababa. */
export function addisDate(date: Date): string {
  return new Date(date.getTime() + ADDIS_OFFSET_MS).toISOString().slice(0, 10)
}

export type Sale = { orderId: number; total: number; deliveryFee: number; paidAt: Date }

export function summariseSales(sales: Sale[], days: number, now = new Date()) {
  const dates = Array.from({ length: days * 2 }, (_, i) => addisDate(new Date(now.getTime() - (days * 2 - 1 - i) * DAY_MS)))
  const byDate = new Map(dates.map((date) => [date, { date, revenueSantim: 0, orders: 0 }]))
  const currentDates = new Set(dates.slice(days))
  const currentIds: number[] = []
  let deliveryFeesSantim = 0

  for (const sale of sales) {
    const date = addisDate(sale.paidAt)
    const day = byDate.get(date)
    if (!day) continue
    day.revenueSantim += sale.total
    day.orders += 1
    if (currentDates.has(date)) {
      currentIds.push(sale.orderId)
      deliveryFeesSantim += sale.deliveryFee
    }
  }

  const series = [...byDate.values()]
  const total = (part: typeof series) => ({
    revenueSantim: part.reduce((sum, day) => sum + day.revenueSantim, 0),
    orders: part.reduce((sum, day) => sum + day.orders, 0),
  })
  return {
    daily: series.slice(days),
    current: { ...total(series.slice(days)), deliveryFeesSantim },
    previous: total(series.slice(0, days)),
    currentIds,
  }
}

export async function getReport(days: number) {
  const [paidRows, statusRows, lowStock] = await Promise.all([
    db.select({
      orderId: orders.id,
      total: orders.total,
      deliveryFee: orders.deliveryFee,
      createdAt: orders.createdAt,
      verifiedAt: payments.verifiedAt,
    }).from(orders)
      .leftJoin(payments, eq(payments.orderId, orders.id))
      .where(inArray(orders.status, REVENUE_STATUSES)),
    db.select({ status: orders.status, count: sql<number>`count(*)::int` })
      .from(orders).groupBy(orders.status),
    db.select({
      productId: products.id,
      name: products.name,
      colour: variants.colour,
      size: variants.size,
      available: sql<number>`${variants.stock} - ${variants.reserved}`,
    }).from(variants)
      .innerJoin(products, eq(products.id, variants.productId))
      .where(sql`${products.active} and ${variants.active} and ${variants.stock} - ${variants.reserved} <= ${LOW_STOCK_AT}`)
      .orderBy(sql`${variants.stock} - ${variants.reserved}`, products.name),
  ])

  // One sale per order, even if it has several payment attempts
  const sales = new Map<number, Sale>()
  for (const row of paidRows) {
    const existing = sales.get(row.orderId)
    if (existing && !row.verifiedAt) continue
    sales.set(row.orderId, { orderId: row.orderId, total: row.total, deliveryFee: row.deliveryFee, paidAt: row.verifiedAt ?? row.createdAt })
  }

  const { currentIds, ...summary } = summariseSales([...sales.values()], days)

  const byProduct = new Map<string, { name: string; pairs: number; revenueSantim: number }>()
  for (const line of await loadOrderLines(db, currentIds)) {
    const entry = byProduct.get(line.productSlug) ?? { name: line.productName, pairs: 0, revenueSantim: 0 }
    entry.pairs += line.quantity
    entry.revenueSantim += line.quantity * line.unitPrice
    byProduct.set(line.productSlug, entry)
  }

  return {
    days,
    ...summary,
    topProducts: [...byProduct.values()].sort((a, b) => b.revenueSantim - a.revenueSantim).slice(0, 5),
    statusCounts: Object.fromEntries(statusRows.map((row) => [row.status, row.count])),
    lowStock: lowStock.map((row) => ({ ...row, productId: String(row.productId), size: Number(row.size) })),
  }
}

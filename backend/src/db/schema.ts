// Data model for the Chama store (F-01 to F-10, N-01 to N-07).
// Better Auth's user, session, account and verification tables live in
// ./auth-schema.ts and are passed to the adapter along with this schema.

import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  unique,
  varchar,
} from 'drizzle-orm/pg-core'

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  slug: varchar('slug', { length: 255 }).notNull().unique(),
  description: text('description'),
  price: integer('price').notNull(), // santim (1 ETB = 100 santim)
  category: varchar('category', { length: 32 }).notNull().default('sneakers'), // sneakers | boots | sandals
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at').notNull().defaultNow(),
}, (table) => [
  check('products_price_positive', sql`${table.price} > 0`),
])

export const productImages = pgTable('product_images', {
  id: serial('id').primaryKey(),
  productId: integer('product_id').notNull().references(() => products.id),
  url: text('url').notNull(),
  alt: text('alt').notNull().default(''),
  colour: varchar('colour', { length: 64 }),
  position: integer('position').notNull().default(0),
}, (table) => [
  check('product_images_position_nonnegative', sql`${table.position} >= 0`),
])

export const variants = pgTable('variants', {
  id: serial('id').primaryKey(),
  productId: integer('product_id').notNull().references(() => products.id),
  size: varchar('size', { length: 32 }).notNull(),
  colour: varchar('colour', { length: 64 }).notNull(),
  stock: integer('stock').notNull().default(0),
  reserved: integer('reserved').notNull().default(0),
  active: boolean('active').notNull().default(true),
}, (table) => [
  unique('variants_product_size_colour_unique').on(table.productId, table.size, table.colour),
  check('variants_stock_nonnegative', sql`${table.stock} >= 0`),
  check('variants_reserved_within_stock', sql`${table.reserved} >= 0 AND ${table.reserved} <= ${table.stock}`),
])

export const cartItems = pgTable('cart_items', {
  id: serial('id').primaryKey(),
  userId: varchar('user_id', { length: 255 }).notNull(),
  variantId: integer('variant_id').notNull().references(() => variants.id),
  quantity: integer('quantity').notNull().default(1),
}, (table) => [
  unique('cart_items_user_variant_unique').on(table.userId, table.variantId),
  check('cart_items_quantity_positive', sql`${table.quantity} > 0`),
])

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  userId: varchar('user_id', { length: 255 }).notNull(),
  status: varchar('status', { length: 32 }).notNull(), // pending_payment | paid | processing | shipped | delivered | expired
  subtotal: integer('subtotal').notNull(), // santim
  deliveryFee: integer('delivery_fee').notNull(), // santim
  total: integer('total').notNull(), // santim
  address: text('address').notNull(),
  phone: text('phone').notNull(),
  expiresAt: timestamp('expires_at'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
}, (table) => [
  check('orders_amounts_consistent', sql`
    ${table.subtotal} >= 0
    AND ${table.deliveryFee} >= 0
    AND ${table.total} = ${table.subtotal} + ${table.deliveryFee}
  `),
  check('orders_status_valid', sql`${table.status} IN ('pending_payment', 'paid', 'processing', 'shipped', 'delivered', 'expired', 'needs_review')`),
])

export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id').notNull().references(() => orders.id),
  variantId: integer('variant_id').notNull().references(() => variants.id),
  quantity: integer('quantity').notNull(),
  unitPrice: integer('unit_price').notNull(), // santim, price at purchase time
}, (table) => [
  check('order_items_quantity_positive', sql`${table.quantity} > 0`),
  check('order_items_unit_price_nonnegative', sql`${table.unitPrice} >= 0`),
])

export const payments = pgTable('payments', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id').notNull().references(() => orders.id),
  txRef: varchar('tx_ref', { length: 255 }).notNull().unique(),
  chapaReference: varchar('chapa_reference', { length: 255 }),
  idempotencyKey: varchar('idempotency_key', { length: 255 }).unique(),
  checkoutUrl: text('checkout_url'),
  currency: varchar('currency', { length: 8 }).notNull().default('ETB'),
  chapaExpiresAt: timestamp('chapa_expires_at'),
  amount: integer('amount').notNull(), // santim
  status: varchar('status', { length: 32 }).notNull(),
  verifiedAt: timestamp('verified_at'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
}, (table) => [
  check('payments_amount_nonnegative', sql`${table.amount} >= 0`),
  check('payments_status_valid', sql`${table.status} IN ('pending', 'verified', 'failed')`),
])

export const webhookDeliveries = pgTable('webhook_deliveries', {
  id: serial('id').primaryKey(),
  bodyHash: varchar('body_hash', { length: 64 }).notNull().unique(),
  receivedAt: timestamp('received_at').notNull().defaultNow(),
})
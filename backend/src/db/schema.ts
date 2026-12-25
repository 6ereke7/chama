// Data model for the Chama store (F-01 to F-10, N-01 to N-07).
// Better Auth's user, session, account and verification tables live in
// ./auth-schema.ts and are passed to the adapter along with this schema.

import { pgTable, serial, varchar, text, integer, boolean, timestamp } from 'drizzle-orm/pg-core'

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  slug: varchar('slug', { length: 255 }).notNull().unique(),
  description: text('description'),
  price: integer('price').notNull(), // santim (1 ETB = 100 santim)
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const productImages = pgTable('product_images', {
  id: serial('id').primaryKey(),
  productId: integer('product_id').notNull().references(() => products.id),
  url: text('url').notNull(),
  colour: varchar('colour', { length: 64 }),
  position: integer('position').notNull().default(0),
})

export const variants = pgTable('variants', {
  id: serial('id').primaryKey(),
  productId: integer('product_id').notNull().references(() => products.id),
  size: varchar('size', { length: 32 }).notNull(),
  colour: varchar('colour', { length: 64 }).notNull(),
  stock: integer('stock').notNull().default(0),
  reserved: integer('reserved').notNull().default(0),
})

export const cartItems = pgTable('cart_items', {
  id: serial('id').primaryKey(),
  userId: varchar('user_id', { length: 255 }).notNull(),
  variantId: integer('variant_id').notNull().references(() => variants.id),
  quantity: integer('quantity').notNull().default(1),
})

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
})

export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id').notNull().references(() => orders.id),
  variantId: integer('variant_id').notNull().references(() => variants.id),
  quantity: integer('quantity').notNull(),
  unitPrice: integer('unit_price').notNull(), // santim, price at purchase time
})

export const payments = pgTable('payments', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id').notNull().references(() => orders.id),
  txRef: varchar('tx_ref', { length: 255 }).notNull().unique(),
  amount: integer('amount').notNull(), // santim
  status: varchar('status', { length: 32 }).notNull(),
  verifiedAt: timestamp('verified_at'),
})
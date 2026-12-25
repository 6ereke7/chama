export type UserRole = 'customer' | 'admin'

export type OrderStatus =
  | 'pending_payment'
  | 'paid'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'expired'
  | 'needs_review'

export type PaymentStatus = 'pending' | 'verified' | 'failed'

export interface Product {
  id: string
  name: string
  slug: string
  description: string
  priceSantim: number
  active: boolean
}

export interface ProductImage {
  id: string
  productId: Product['id']
  url: string
  alt: string
  colour: string
  position: number
}

export interface Variant {
  id: string
  productId: Product['id']
  size: number
  colour: string
  stock: number
  reserved: number
  active: boolean
}

export interface User {
  id: string
  name: string
  email: string
  role: UserRole
}

export interface DemoSession {
  id: string
  userId: User['id']
}

export interface CartItem {
  id: string
  userId: User['id'] | null
  variantId: Variant['id']
  quantity: number
}

export interface Address {
  line1: string
  city: string
  region: string
  postalCode?: string
}

export interface OrderItem {
  id: string
  orderId: string
  variantId: Variant['id']
  quantity: number
  unitPriceSantim: number
}

export interface Order {
  id: string
  userId: User['id']
  status: OrderStatus
  subtotalSantim: number
  deliveryFeeSantim: number
  totalSantim: number
  address: Address
  phone: string
  expiresAt: string | null
  createdAt: string
}

export interface Payment {
  id: string
  orderId: Order['id']
  txRef: string
  amountSantim: number
  status: PaymentStatus
  verifiedAt: string | null
}

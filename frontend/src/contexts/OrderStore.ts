import { createContext } from 'react'
import type { Address, CartItem, Order, OrderItem, Payment, User } from '../types/domain'

export interface OrderContextValue {
  orders: Order[]
  orderItems: OrderItem[]
  payments: Payment[]
  createOrder: (user: User, cartItems: CartItem[], address: Address, phone: string) => { orderId?: string; error?: string }
  getOrdersFor: (user: User) => Order[]
  getOrder: (orderId: string, user: User) => Order | undefined
  markPaid: (orderId: string, user: User) => string | null
  markPaymentFailed: (orderId: string, user: User) => string | null
  setAdminStatus: (user: User, orderId: string, status: Order['status']) => string | null
}

export const OrderContext = createContext<OrderContextValue | null>(null)

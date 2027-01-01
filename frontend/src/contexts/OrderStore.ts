import { createContext } from 'react'
import type { OrderLine } from '../api/orders'
import type { Order, OrderItem, OrderStatus, Payment, User } from '../types/domain'

export interface OrderContextValue {
  orders: Order[]
  orderItems: OrderItem[]
  orderLines: OrderLine[]
  payments: Payment[]
  isLoading: boolean
  loadOrders: () => Promise<void>
  getOrdersFor: (user: User) => Order[]
  getOrder: (orderId: string) => Order | undefined
  getOrderLines: (orderId: string) => OrderLine[]
  getPaymentFor: (orderId: string) => Payment | null
  verifyPayment: (orderId: string) => Promise<Order>
  setAdminStatus: (orderId: string, status: OrderStatus) => Promise<string | null>
}

export const OrderContext = createContext<OrderContextValue | null>(null)

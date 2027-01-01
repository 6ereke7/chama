import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  getServerOrders,
  updateAdminServerOrderStatus,
  verifyServerPayment,
  type OrderLine,
  type ServerOrder,
} from '../api/orders'
import { apiErrorMessage } from '../lib/apiErrors'
import type { Order, OrderItem, Payment, User } from '../types/domain'
import { useAuth } from '../hooks/useAuth'
import { useCart } from '../hooks/useCart'
import { OrderContext } from './OrderStore'

interface OrderState {
  orders: Order[]
  orderItems: OrderItem[]
  orderLines: OrderLine[]
  payments: Payment[]
}

const emptyState: OrderState = {
  orders: [],
  orderItems: [],
  orderLines: [],
  payments: [],
}

function fromServerOrders(entries: ServerOrder[]): OrderState {
  return {
    orders: entries.map((entry) => entry.order),
    orderItems: entries.flatMap((entry) => entry.orderItems),
    orderLines: entries.flatMap((entry) => entry.orderLines),
    payments: entries.flatMap((entry) => (entry.payment ? [entry.payment] : [])),
  }
}

function applyServerOrder(state: OrderState, entry: ServerOrder): OrderState {
  const remaining = state.orders.filter((order) => order.id !== entry.order.id)
  return fromServerOrders([entry, ...remaining.map((order) => ({
    order,
    orderItems: state.orderItems.filter((item) => item.orderId === order.id),
    orderLines: state.orderLines.filter((line) => line.orderId === order.id),
    payment: state.payments.find((payment) => payment.orderId === order.id) ?? null,
  }))])
}

export function OrderProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const { clearUser } = useCart()
  const [state, setState] = useState<OrderState>(emptyState)
  const [isLoading, setIsLoading] = useState(false)

  const loadOrders = useCallback(async () => {
    if (!user) return
    setIsLoading(true)
    try {
      setState(fromServerOrders(await getServerOrders()))
    } catch (error) {
      console.error(apiErrorMessage(error, 'Could not load your orders.'))
    } finally {
      setIsLoading(false)
    }
  }, [user])

  useEffect(() => {
    if (user) void loadOrders()
  }, [loadOrders, user])

  const getOrdersFor = useCallback((currentUser: User) => (
    state.orders
      .filter((order) => order.userId === currentUser.id)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
  ), [state.orders])

  const getOrder = useCallback((orderId: string) => (
    state.orders.find((order) => order.id === orderId)
  ), [state.orders])

  const getOrderLines = useCallback((orderId: string) => (
    state.orderLines.filter((line) => line.orderId === orderId)
  ), [state.orderLines])

  const getPaymentFor = useCallback((orderId: string) => (
    state.payments.find((payment) => payment.orderId === orderId) ?? null
  ), [state.payments])

  const verifyPayment = useCallback(async (orderId: string): Promise<Order> => {
    const entry = await verifyServerPayment(orderId)
    setState((current) => applyServerOrder(current, entry))
    if (entry.order.status === 'paid' || entry.order.status === 'expired'
      || entry.order.status === 'needs_review') {
      clearUser(entry.order.userId)
    }
    return entry.order
  }, [clearUser])

  const setAdminStatus = useCallback(async (
    orderId: string,
    status: Order['status'],
  ): Promise<string | null> => {
    try {
      const entry = await updateAdminServerOrderStatus(orderId, status)
      setState((current) => applyServerOrder(current, entry))
      return null
    } catch (error) {
      return apiErrorMessage(error, 'Could not update the order status.')
    }
  }, [])

  const value = useMemo(() => ({
    ...(user ? state : emptyState),
    isLoading,
    loadOrders,
    getOrdersFor,
    getOrder,
    getOrderLines,
    getPaymentFor,
    verifyPayment,
    setAdminStatus,
  }), [
    user,
    state,
    isLoading,
    loadOrders,
    getOrdersFor,
    getOrder,
    getOrderLines,
    getPaymentFor,
    verifyPayment,
    setAdminStatus,
  ])

  return <OrderContext.Provider value={value}>{children}</OrderContext.Provider>
}

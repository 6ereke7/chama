import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { DELIVERY_FEE_SANTIM, STOCK_RESERVATION_MINUTES } from '../../data/constants'
import { orderItems as initialOrderItems, orders as initialOrders } from '../../data/orders'
import { payments as initialPayments } from '../../data/payments'
import { getAvailableStock } from '../../data/variants'
import type { Address, CartItem, Order, OrderItem, Payment, User } from '../types/domain'
import { useCart } from '../hooks/useCart'
import { OrderContext } from './OrderStore'
import { useCatalog } from '../hooks/useCatalog'

const STORAGE_KEY = 'chama-orders-v1'

interface OrderState {
  orders: Order[]
  orderItems: OrderItem[]
  payments: Payment[]
}

const initialState: OrderState = {
  orders: initialOrders,
  orderItems: initialOrderItems,
  payments: initialPayments,
}

function isOrderState(value: unknown): value is OrderState {
  if (typeof value !== 'object' || value === null) return false
  const state = value as Record<string, unknown>
  return Array.isArray(state.orders)
    && Array.isArray(state.orderItems)
    && Array.isArray(state.payments)
}

function readState(): OrderState {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === null) return initialState
    const parsed: unknown = JSON.parse(saved)
    if (!isOrderState(parsed)) throw new TypeError('Saved orders have an invalid shape')
    return parsed
  } catch (error) {
    console.error('Could not load saved orders. Starting with the demo orders.', error)
    return initialState
  }
}

function expireOverdueOrders(state: OrderState, now: number): OrderState {
  let changed = false
  const orders = state.orders.map((order) => {
    if (order.status !== 'pending_payment' || !order.expiresAt || Date.parse(order.expiresAt) > now) {
      return order
    }
    changed = true
    return { ...order, status: 'expired' as const }
  })
  if (!changed) return state

  const expiredIds = new Set(orders
    .filter((order) => order.status === 'expired')
    .map((order) => order.id))
  const payments = state.payments.map((payment) => (
    expiredIds.has(payment.orderId) && payment.status === 'pending'
      ? { ...payment, status: 'failed' as const }
      : payment
  ))
  return { ...state, orders, payments }
}

export function OrderProvider({ children }: { children: ReactNode }) {
  const { clearFor, clearUser } = useCart()
  const { products, variants } = useCatalog()
  const [state, setState] = useState<OrderState>(() => expireOverdueOrders(readState(), Date.now()))

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch (error) {
      console.error('Could not save orders in this browser.', error)
    }
  }, [state])

  useEffect(() => {
    const timer = window.setInterval(() => {
      setState((current) => expireOverdueOrders(current, Date.now()))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  const createOrder = useCallback((
    user: User,
    cartItems: CartItem[],
    address: Address,
    phone: string,
  ): { orderId?: string; error?: string } => {
    if (cartItems.length === 0) return { error: 'Your bag is empty.' }
    if (!address.line1.trim() || !address.city.trim() || !address.region.trim()) {
      return { error: 'Enter your street address, city and region.' }
    }
    if (!/^\+?[0-9\s()-]{7,20}$/.test(phone.trim())) return { error: 'Enter a valid phone number.' }

    const freshState = expireOverdueOrders(state, Date.now())
    const requested = new Map<string, number>()
    for (const item of cartItems) {
      requested.set(item.variantId, (requested.get(item.variantId) ?? 0) + item.quantity)
    }

    for (const [variantId, quantity] of requested) {
      const variant = variants.find((candidate) => candidate.id === variantId && candidate.active)
      if (!variant) return { error: 'One of the selected sizes is no longer available. Update your bag and try again.' }
      const consumed = freshState.orderItems
        .filter((item) => item.variantId === variantId)
        .reduce((total, item) => {
          const order = freshState.orders.find((candidate) => candidate.id === item.orderId)
          return order && (['paid', 'processing', 'shipped', 'delivered'].includes(order.status)
            || (order.status === 'pending_payment' && order.expiresAt && Date.parse(order.expiresAt) > Date.now()))
            ? total + item.quantity
            : total
        }, 0)
      const remaining = getAvailableStock(variant) - consumed
      if (quantity > remaining) {
        return { error: `${variant.colour}, EU ${variant.size} has only ${Math.max(remaining, 0)} available. Update your bag and try again.` }
      }
    }

    const id = `order-${crypto.randomUUID()}`
    const now = Date.now()
    const expiresAt = new Date(now + STOCK_RESERVATION_MINUTES * 60_000).toISOString()
    const createdItems: OrderItem[] = cartItems.flatMap((item) => {
      const variant = variants.find((candidate) => candidate.id === item.variantId)
      const product = variant && products.find((candidate) => candidate.id === variant.productId)
      if (!variant?.active || !product?.active) return []
      return [{
        id: `order-item-${crypto.randomUUID()}`,
        orderId: id,
        variantId: variant.id,
        quantity: item.quantity,
        unitPriceSantim: product.priceSantim,
      }]
    })
    if (createdItems.length !== cartItems.length) {
      return { error: 'A product in your bag is no longer available.' }
    }

    const subtotalSantim = createdItems.reduce(
      (subtotal, item) => subtotal + item.unitPriceSantim * item.quantity,
      0,
    )
    const order: Order = {
      id,
      userId: user.id,
      status: 'pending_payment',
      subtotalSantim,
      deliveryFeeSantim: DELIVERY_FEE_SANTIM,
      totalSantim: subtotalSantim + DELIVERY_FEE_SANTIM,
      address: { ...address, line1: address.line1.trim(), city: address.city.trim(), region: address.region.trim() },
      phone: phone.trim(),
      expiresAt,
      createdAt: new Date(now).toISOString(),
    }
    const payment: Payment = {
      id: `payment-${crypto.randomUUID()}`,
      orderId: id,
      txRef: `CHAMA-DEMO-${crypto.randomUUID()}`,
      amountSantim: order.totalSantim,
      status: 'pending',
      verifiedAt: null,
    }
    setState({
      ...freshState,
      orders: [order, ...freshState.orders],
      orderItems: [...createdItems, ...freshState.orderItems],
      payments: [payment, ...freshState.payments],
    })
    return { orderId: id }
  }, [products, state, variants])

  const getOrdersFor = useCallback((user: User) => (
    state.orders
      .filter((order) => order.userId === user.id)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
  ), [state.orders])

  const getOrder = useCallback((orderId: string, user: User) => (
    state.orders.find((order) => order.id === orderId && order.userId === user.id)
  ), [state.orders])

  const markPaid = useCallback((orderId: string, user: User): string | null => {
    const currentOrder = state.orders.find((item) => item.id === orderId && item.userId === user.id)
    if (!currentOrder) return 'This order could not be found.'
    if (currentOrder.status !== 'pending_payment') {
      return currentOrder.status === 'expired'
        ? 'This reservation expired. Start a new checkout from your bag.'
        : 'This order is no longer awaiting payment.'
    }
    if (currentOrder.expiresAt && Date.parse(currentOrder.expiresAt) <= Date.now()) {
      setState((current) => expireOverdueOrders(current, Date.now()))
      return 'This reservation expired. Start a new checkout from your bag.'
    }
    const verifiedAt = new Date().toISOString()
    setState((current) => ({
      ...current,
      orders: current.orders.map((item) => item.id === orderId
        ? { ...item, status: 'paid' as const }
        : item),
      payments: current.payments.map((payment) => payment.orderId === orderId
        ? { ...payment, status: 'verified' as const, verifiedAt }
        : payment),
    }))
    clearFor(user)
    return null
  }, [clearFor, state.orders])

  const markPaymentFailed = useCallback((orderId: string, user: User): string | null => {
    const currentOrder = state.orders.find((item) => item.id === orderId && item.userId === user.id)
    if (!currentOrder) return 'This order could not be found.'
    if (currentOrder.status !== 'pending_payment') return 'This order is no longer awaiting payment.'
    setState((current) => ({
      ...current,
      payments: current.payments.map((payment) => payment.orderId === orderId
        ? { ...payment, status: 'failed' as const }
        : payment),
    }))
    return null
  }, [state.orders])

  const setAdminStatus = useCallback((user: User, orderId: string, status: Order['status']): string | null => {
    if (user.role !== 'admin') return 'Only an admin can change order status.'
    const order = state.orders.find((item) => item.id === orderId)
    if (!order) return 'This order could not be found.'
    const allowedNext: Partial<Record<Order['status'], Order['status'][]>> = {
      pending_payment: ['paid', 'expired'],
      paid: ['processing'],
      processing: ['shipped'],
      shipped: ['delivered'],
      needs_review: ['paid', 'expired'],
    }
    if (!allowedNext[order.status]?.includes(status)) {
      return `Cannot move an order from ${order.status} to ${status}.`
    }
    if ((order.status === 'pending_payment' || order.status === 'needs_review') && status === 'paid'
      && order.expiresAt && Date.parse(order.expiresAt) <= Date.now()) {
      if (order.status === 'pending_payment') {
        setState((current) => expireOverdueOrders(current, Date.now()))
      }
      return 'This reservation expired and cannot be marked paid.'
    }
    const now = new Date().toISOString()
    setState((current) => ({
      ...current,
      orders: current.orders.map((item) => item.id === orderId ? { ...item, status } : item),
      payments: current.payments.map((payment) => payment.orderId === orderId
        ? status === 'paid'
          ? { ...payment, status: 'verified' as const, verifiedAt: now }
          : status === 'expired'
            ? { ...payment, status: 'failed' as const }
            : payment
        : payment),
    }))
    if (status === 'paid') clearUser(order.userId)
    return null
  }, [clearUser, state.orders])

  const value = useMemo(() => ({
    ...state,
    createOrder,
    getOrdersFor,
    getOrder,
    markPaid,
    markPaymentFailed,
    setAdminStatus,
  }), [state, createOrder, getOrdersFor, getOrder, markPaid, markPaymentFailed, setAdminStatus])

  return <OrderContext.Provider value={value}>{children}</OrderContext.Provider>
}

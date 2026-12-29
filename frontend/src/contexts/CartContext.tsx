import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  addServerCartItem,
  getServerCart,
  mergeServerCart,
  removeServerCartItem,
  updateServerCartItem,
  type CartSnapshot,
} from '../api/cart'
import { apiErrorMessage } from '../lib/apiErrors'
import type { CartItem, User } from '../types/domain'
import { CartContext } from './CartStore'
import { useCatalog } from '../hooks/useCatalog'

const STORAGE_KEY = 'chama-cart-v1'

function readGuestCart(): CartItem[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === null) return []
    const parsed: unknown = JSON.parse(saved)
    if (!Array.isArray(parsed)) throw new TypeError('Saved cart must be an array')
    return parsed.filter((item): item is CartItem => (
      typeof item === 'object'
      && item !== null
      && typeof item.id === 'string'
      && item.userId === null
      && typeof item.variantId === 'string'
      && /^[1-9]\d*$/.test(item.variantId)
      && typeof item.quantity === 'number'
      && Number.isInteger(item.quantity)
      && item.quantity > 0
      && item.quantity <= 99
    ))
  } catch (error) {
    console.error('Could not load the saved guest cart. Starting with an empty cart.', error)
    return []
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { products, variants, syncProduct } = useCatalog()
  const [items, setItems] = useState<CartItem[]>(readGuestCart)
  const [syncError, setSyncError] = useState('')
  const [isSyncing, setIsSyncing] = useState(false)
  const mergeRequests = useRef(new Map<string, Promise<string | null>>())
  const itemsRef = useRef(items)

  useLayoutEffect(() => {
    itemsRef.current = items
  }, [items])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items.filter((item) => item.userId === null)))
    } catch (error) {
      console.error('Could not save the guest cart in this browser.', error)
    }
  }, [items])

  const applySnapshot = useCallback((user: User, snapshot: CartSnapshot, removeGuest = false) => {
    snapshot.products.forEach(syncProduct)
    setItems((current) => [
      ...current.filter((item) => item.userId !== user.id && !(removeGuest && item.userId === null)),
      ...snapshot.items,
    ])
    setSyncError('')
  }, [syncProduct])

  const getItemsFor = useCallback((user: User | null) => (
    items.filter((item) => item.userId === (user?.id ?? null))
  ), [items])

  const addItem = useCallback(async (variantId: string, user: User | null): Promise<string | null> => {
    if (user) {
      try {
        applySnapshot(user, await addServerCartItem(variantId))
        return null
      } catch (error) {
        return apiErrorMessage(error, 'Could not add this size to your bag.')
      }
    }

    const variant = variants.find((item) => item.id === variantId && item.active)
    const product = variant && products.find((item) => item.id === variant.productId && item.active)
    const available = variant && product ? variant.stock - variant.reserved : 0
    if (available < 1) return 'This size is no longer available.'

    const currentQuantity = items.find(
      (item) => item.variantId === variantId && item.userId === null,
    )?.quantity ?? 0
    const quantityLimit = Math.min(available, 99)
    if (currentQuantity >= quantityLimit) return `Only ${quantityLimit} available for this size.`

    setItems((current) => {
      const existing = current.find((item) => item.variantId === variantId && item.userId === null)
      if (existing) {
        return current.map((item) => item.id === existing.id
          ? { ...item, quantity: Math.min(item.quantity + 1, quantityLimit) }
          : item)
      }
      return [...current, {
        id: `cart-${crypto.randomUUID()}`,
        userId: null,
        variantId,
        quantity: 1,
      }]
    })
    return null
  }, [applySnapshot, items, products, variants])

  const setQuantity = useCallback(async (
    itemId: string,
    quantity: number,
    user: User | null,
  ): Promise<string | null> => {
    const item = items.find((candidate) => (
      candidate.id === itemId && candidate.userId === (user?.id ?? null)
    ))
    if (!item) return 'This cart item could not be found.'
    if (!Number.isInteger(quantity) || quantity < 1) return 'Quantity must be at least one.'

    if (user) {
      try {
        applySnapshot(user, await updateServerCartItem(itemId, quantity))
        return null
      } catch (error) {
        return apiErrorMessage(error, 'Could not update this cart item.')
      }
    }

    const variant = variants.find((candidate) => candidate.id === item.variantId && candidate.active)
    const product = variant && products.find((candidate) => candidate.id === variant.productId && candidate.active)
    const available = variant && product ? variant.stock - variant.reserved : 0
    if (quantity > available) return `Only ${available} available for this size.`
    setItems((current) => current.map((candidate) => (
      candidate.id === itemId ? { ...candidate, quantity } : candidate
    )))
    return null
  }, [applySnapshot, items, products, variants])

  const removeItem = useCallback(async (itemId: string, user: User | null): Promise<string | null> => {
    if (user) {
      try {
        applySnapshot(user, await removeServerCartItem(itemId))
        return null
      } catch (error) {
        return apiErrorMessage(error, 'Could not remove this cart item.')
      }
    }
    setItems((current) => current.filter((item) => item.id !== itemId || item.userId !== null))
    return null
  }, [applySnapshot])

  const clearFor = useCallback((user: User) => {
    setItems((current) => current.filter((item) => item.userId !== user.id))
  }, [])

  const clearUser = useCallback((userId: string) => {
    setItems((current) => current.filter((item) => item.userId !== userId))
  }, [])

  const mergeGuestCart = useCallback((user: User): Promise<string | null> => {
    const pending = mergeRequests.current.get(user.id)
    if (pending) return pending

    const guestItems = itemsRef.current
      .filter((item) => item.userId === null)
      .map(({ variantId, quantity }) => ({ variantId, quantity }))
    const request = (async () => {
      setIsSyncing(true)
      try {
        const snapshot = guestItems.length > 0
          ? await mergeServerCart(guestItems)
          : await getServerCart()
        applySnapshot(user, snapshot, true)
        return null
      } catch (error) {
        const message = apiErrorMessage(error, 'Could not sync your bag with your account.')
        setSyncError(message)
        return message
      } finally {
        setIsSyncing(false)
        mergeRequests.current.delete(user.id)
      }
    })()
    mergeRequests.current.set(user.id, request)
    return request
  }, [applySnapshot])

  const value = useMemo(() => ({
    items,
    syncError,
    isSyncing,
    getItemsFor,
    addItem,
    setQuantity,
    removeItem,
    clearFor,
    clearUser,
    mergeGuestCart,
  }), [
    items,
    syncError,
    isSyncing,
    getItemsFor,
    addItem,
    setQuantity,
    removeItem,
    clearFor,
    clearUser,
    mergeGuestCart,
  ])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

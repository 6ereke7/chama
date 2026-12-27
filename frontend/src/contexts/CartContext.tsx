import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { cartItems as initialCartItems } from '../../data/cart'
import { mergeGuestCartItems } from '../../data/cartOperations'
import { getAvailableStock } from '../../data/variants'
import type { CartItem, Product, User, Variant } from '../types/domain'
import { CartContext } from './CartStore'
import { useCatalog } from '../hooks/useCatalog'

const STORAGE_KEY = 'chama-cart-v1'

function readCart(): CartItem[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === null) return initialCartItems
    const parsed: unknown = JSON.parse(saved)
    if (!Array.isArray(parsed)) throw new TypeError('Saved cart must be an array')
    return parsed.filter((item): item is CartItem => (
      typeof item === 'object'
      && item !== null
      && typeof item.id === 'string'
      && (typeof item.userId === 'string' || item.userId === null)
      && typeof item.variantId === 'string'
      && typeof item.quantity === 'number'
      && Number.isInteger(item.quantity)
      && item.quantity > 0
    ))
  } catch (error) {
    console.error('Could not load the saved cart. Starting with the demo cart.', error)
    return initialCartItems
  }
}

function availableFor(variantId: string, variants: Variant[], products: Product[]): number {
  const variant = variants.find((item) => item.id === variantId && item.active)
  const product = variant && products.find((item) => item.id === variant.productId && item.active)
  return variant && product ? getAvailableStock(variant) : 0
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { products, variants } = useCatalog()
  const [items, setItems] = useState<CartItem[]>(readCart)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
    } catch (error) {
      console.error('Could not save the cart in this browser.', error)
    }
  }, [items])

  const getItemsFor = useCallback((user: User | null) => (
    items.filter((item) => item.userId === (user?.id ?? null))
  ), [items])

  const addItem = useCallback((variantId: string, user: User | null): string | null => {
    const available = availableFor(variantId, variants, products)
    if (available === 0) return 'This size is no longer available.'
    if (available < 1) return 'This size is sold out.'

    const userId = user?.id ?? null
    const currentQuantity = items.find(
      (item) => item.variantId === variantId && item.userId === userId,
    )?.quantity ?? 0
    if (currentQuantity >= available) return `Only ${available} available for this size.`

    setItems((current) => {
      const existing = current.find(
        (item) => item.variantId === variantId && item.userId === userId,
      )
      if (existing) {
        return current.map((item) => item.id === existing.id
          ? { ...item, quantity: Math.min(item.quantity + 1, available) }
          : item)
      }
      return [...current, {
        id: `cart-${crypto.randomUUID()}`,
        userId,
        variantId,
        quantity: 1,
      }]
    })
    return null
  }, [items, products, variants])

  const setQuantity = useCallback((
    itemId: string,
    quantity: number,
    user: User | null,
  ): string | null => {
    const item = items.find((candidate) => (
      candidate.id === itemId && candidate.userId === (user?.id ?? null)
    ))
    if (!item) return 'This cart item could not be found.'
    if (!Number.isInteger(quantity) || quantity < 1) return 'Quantity must be at least one.'
    const available = availableFor(item.variantId, variants, products)
    if (quantity > available) return `Only ${available} available for this size.`
    setItems((current) => current.map((candidate) => (
      candidate.id === itemId ? { ...candidate, quantity } : candidate
    )))
    return null
  }, [items, products, variants])

  const removeItem = useCallback((itemId: string, user: User | null) => {
    setItems((current) => current.filter((item) => (
      item.id !== itemId || item.userId !== (user?.id ?? null)
    )))
  }, [])

  const clearFor = useCallback((user: User) => {
    setItems((current) => current.filter((item) => item.userId !== user.id))
  }, [])

  const clearUser = useCallback((userId: string) => {
    setItems((current) => current.filter((item) => item.userId !== userId))
  }, [])

  const mergeGuestCart = useCallback((user: User) => {
    setItems((current) => mergeGuestCartItems(
      current,
      user,
      (variantId) => availableFor(variantId, variants, products),
      () => `cart-${crypto.randomUUID()}`,
    ))
  }, [products, variants])

  const value = useMemo(() => ({
    items,
    getItemsFor,
    addItem,
    setQuantity,
    removeItem,
    clearFor,
    clearUser,
    mergeGuestCart,
  }), [items, getItemsFor, addItem, setQuantity, removeItem, clearFor, clearUser, mergeGuestCart])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

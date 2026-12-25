import { createContext } from 'react'
import type { CartItem, User } from '../types/domain'

export interface CartContextValue {
  items: CartItem[]
  getItemsFor: (user: User | null) => CartItem[]
  addItem: (variantId: string, user: User | null) => string | null
  setQuantity: (itemId: string, quantity: number, user: User | null) => string | null
  removeItem: (itemId: string, user: User | null) => void
  clearFor: (user: User) => void
  clearUser: (userId: string) => void
  mergeGuestCart: (user: User) => void
}

export const CartContext = createContext<CartContextValue | null>(null)

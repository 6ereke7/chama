import { createContext } from 'react'
import type { CartItem, User } from '../types/domain'

export interface CartContextValue {
  items: CartItem[]
  syncError: string
  isSyncing: boolean
  getItemsFor: (user: User | null) => CartItem[]
  addItem: (variantId: string, user: User | null) => Promise<string | null>
  setQuantity: (itemId: string, quantity: number, user: User | null) => Promise<string | null>
  removeItem: (itemId: string, user: User | null) => Promise<string | null>
  clearFor: (user: User) => void
  clearUser: (userId: string) => void
  mergeGuestCart: (user: User) => Promise<string | null>
}

export const CartContext = createContext<CartContextValue | null>(null)

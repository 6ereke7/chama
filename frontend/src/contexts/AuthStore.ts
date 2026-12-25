import { createContext } from 'react'
import type { User } from '../types/domain'

export interface AuthContextValue {
  user: User | null
  users: User[]
  signIn: (email: string, password: string) => string | null
  signUp: (name: string, email: string, password: string) => string | null
  signOut: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

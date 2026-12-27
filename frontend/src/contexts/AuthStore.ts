import { createContext } from 'react'
import type { User } from '../types/domain'

export type AuthResult = { user: User } | { error: string }

export interface AuthContextValue {
  user: User | null
  isLoading: boolean
  initializationError: string | null
  signIn: (email: string, password: string) => Promise<AuthResult>
  signUp: (name: string, email: string, password: string) => Promise<AuthResult>
  signOut: () => Promise<string | null>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

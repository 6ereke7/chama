import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { getCurrentSession, signInWithEmail, signOutFromBackend, signUpWithEmail } from '../api/auth'
import { authErrorMessage } from '../lib/authErrors'
import type { User } from '../types/domain'
import { useCart } from '../hooks/useCart'
import { AuthContext, type AuthResult } from './AuthStore'

export function AuthProvider({ children }: { children: ReactNode }) {
  const { mergeGuestCart } = useCart()
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [initializationError, setInitializationError] = useState<string | null>(null)

  const acceptSession = useCallback((nextUser: User | null) => {
    setUser(nextUser)
    if (nextUser) void mergeGuestCart(nextUser)
  }, [mergeGuestCart])

  const refreshSession = useCallback(async (): Promise<AuthResult> => {
    try {
      const currentUser = await getCurrentSession()
      if (!currentUser) {
        return { error: 'The account request succeeded, but no active session was created. Please try signing in.' }
      }
      acceptSession(currentUser)
      setInitializationError(null)
      return { user: currentUser }
    } catch (error) {
      const message = authErrorMessage(error)
      setInitializationError(message)
      return { error: message }
    }
  }, [acceptSession])

  useEffect(() => {
    let active = true
    void getCurrentSession()
      .then((currentUser) => {
        if (!active) return
        acceptSession(currentUser)
        setInitializationError(null)
      })
      .catch((error: unknown) => {
        if (active) setInitializationError(authErrorMessage(error))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [acceptSession])

  const signIn = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    try {
      await signInWithEmail(email, password)
      return await refreshSession()
    } catch (error) {
      return { error: authErrorMessage(error) }
    }
  }, [refreshSession])

  const signUp = useCallback(async (name: string, email: string, password: string): Promise<AuthResult> => {
    try {
      await signUpWithEmail(name, email, password)
      return await refreshSession()
    } catch (error) {
      return { error: authErrorMessage(error) }
    }
  }, [refreshSession])

  const signOut = useCallback(async (): Promise<string | null> => {
    try {
      await signOutFromBackend()
      acceptSession(null)
      setInitializationError(null)
      return null
    } catch (error) {
      return authErrorMessage(error)
    }
  }, [acceptSession])

  const value = useMemo(() => ({
    user,
    isLoading,
    initializationError,
    signIn,
    signUp,
    signOut,
  }), [user, isLoading, initializationError, signIn, signUp, signOut])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { users as demoUsers } from '../../data/users'
import type { User } from '../types/domain'
import { useCart } from './useCart'
import { AuthContext } from './AuthStore'

const USERS_KEY = 'chama-demo-users-v1'
const SESSION_KEY = 'chama-demo-session-v1'

function readLocalUsers(): User[] {
  try {
    const saved = localStorage.getItem(USERS_KEY)
    if (saved === null) return []
    const parsed: unknown = JSON.parse(saved)
    if (!Array.isArray(parsed)) throw new TypeError('Saved users must be an array')
    return parsed.filter((user): user is User => (
      typeof user === 'object'
      && user !== null
      && typeof user.id === 'string'
      && typeof user.name === 'string'
      && typeof user.email === 'string'
      && user.role === 'customer'
    ))
  } catch (error) {
    console.error('Could not load locally registered demo users.', error)
    return []
  }
}

function readSessionId(): string | null {
  try {
    return localStorage.getItem(SESSION_KEY)
  } catch (error) {
    console.error('Could not restore the demo session.', error)
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { mergeGuestCart } = useCart()
  const [registeredUsers, setRegisteredUsers] = useState<User[]>(readLocalUsers)
  const [userId, setUserId] = useState<string | null>(readSessionId)
  const users = useMemo(() => [...demoUsers, ...registeredUsers], [registeredUsers])
  const user = users.find((candidate) => candidate.id === userId) ?? null

  useEffect(() => {
    try {
      localStorage.setItem(USERS_KEY, JSON.stringify(registeredUsers))
    } catch (error) {
      console.error('Could not save demo accounts in this browser.', error)
    }
  }, [registeredUsers])

  useEffect(() => {
    if (userId && !user) {
      try {
        localStorage.removeItem(SESSION_KEY)
      } catch (error) {
        console.error('Could not clear the invalid demo session.', error)
      }
    }
  }, [user, userId])

  const startSession = useCallback((nextUser: User): string | null => {
    try {
      localStorage.setItem(SESSION_KEY, nextUser.id)
    } catch (error) {
      console.error('Could not save the demo session.', error)
      return 'This browser could not save your session. Check your storage settings and try again.'
    }
    mergeGuestCart(nextUser)
    setUserId(nextUser.id)
    return null
  }, [mergeGuestCart])

  const signIn = useCallback((email: string, password: string): string | null => {
    if (!email.trim() || !password) return 'Enter your email and password.'
    const match = users.find((candidate) => candidate.email.toLowerCase() === email.trim().toLowerCase())
    if (!match) return 'No demo account was found for that email. Create an account to continue.'
    return startSession(match)
  }, [startSession, users])

  const signUp = useCallback((name: string, email: string, password: string): string | null => {
    const normalizedEmail = email.trim().toLowerCase()
    if (name.trim().length < 2) return 'Enter your name.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) return 'Enter a valid email address.'
    if (password.length < 8) return 'Use a password with at least 8 characters.'
    if (users.some((candidate) => candidate.email.toLowerCase() === normalizedEmail)) {
      return 'An account with this email already exists. Sign in instead.'
    }

    const newUser: User = {
      id: `user-${crypto.randomUUID()}`,
      name: name.trim(),
      email: normalizedEmail,
      role: 'customer',
    }
    setRegisteredUsers((current) => [...current, newUser])
    return startSession(newUser)
  }, [startSession, users])

  const signOut = useCallback(() => {
    try {
      localStorage.removeItem(SESSION_KEY)
    } catch (error) {
      console.error('Could not clear the demo session.', error)
    }
    setUserId(null)
  }, [])

  const value = useMemo(() => ({ user, users, signIn, signUp, signOut }), [user, users, signIn, signUp, signOut])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

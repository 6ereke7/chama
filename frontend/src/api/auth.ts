import { apiClient } from './client'
import type { User } from '../types/domain'

interface SessionResponse {
  user: User | null
  session: { expiresAt: string } | null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function parseUser(value: unknown): User | null {
  if (!isRecord(value)
    || typeof value.id !== 'string'
    || typeof value.name !== 'string'
    || typeof value.email !== 'string'
    || (value.role !== 'customer' && value.role !== 'admin')) {
    return null
  }

  return {
    id: value.id,
    name: value.name,
    email: value.email,
    role: value.role,
  }
}

export async function getCurrentSession(): Promise<User | null> {
  const response = await apiClient.get<SessionResponse>('/auth/session')
  const body: unknown = response.data
  if (!isRecord(body) || !('user' in body) || !('session' in body)) {
    throw new Error('The authentication service returned an invalid session response.')
  }
  if (body.user === null && body.session === null) return null

  const user = parseUser(body.user)
  if (!user || !isRecord(body.session) || typeof body.session.expiresAt !== 'string') {
    throw new Error('The authentication service returned an invalid session response.')
  }
  return user
}

export async function signInWithEmail(email: string, password: string): Promise<void> {
  await apiClient.post('/auth/sign-in/email', { email: email.trim(), password })
}

export async function signUpWithEmail(name: string, email: string, password: string): Promise<void> {
  await apiClient.post('/auth/sign-up/email', {
    name: name.trim(),
    email: email.trim().toLowerCase(),
    password,
  })
}

export async function signOutFromBackend(): Promise<void> {
  await apiClient.post('/auth/sign-out')
}

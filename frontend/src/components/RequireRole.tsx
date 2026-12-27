import { Navigate, useLocation } from 'react-router'
import type { ReactNode } from 'react'
import type { UserRole } from '../types/domain'
import { useAuth } from '../hooks/useAuth'
import { PageState } from './PageState'

interface RequireRoleProps {
  allowedRoles: UserRole[]
  children: ReactNode
}

export function RequireRole({ allowedRoles, children }: RequireRoleProps) {
  const { user, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) return <PageState kind="loading" title="Checking your session" message="Connecting securely to your account." />
  if (!user) return <Navigate to="/sign-in" replace state={{ from: location }} />
  if (!allowedRoles.includes(user.role)) return <Navigate to="/account" replace />
  return children
}

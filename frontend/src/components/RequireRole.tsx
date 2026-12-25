import { Navigate, useLocation } from 'react-router'
import type { ReactNode } from 'react'
import type { UserRole } from '../types/domain'
import { useAuth } from '../contexts/useAuth'

interface RequireRoleProps {
  allowedRoles: UserRole[]
  children: ReactNode
}

export function RequireRole({ allowedRoles, children }: RequireRoleProps) {
  const { user } = useAuth()
  const location = useLocation()

  if (!user) return <Navigate to="/sign-in" replace state={{ from: location }} />
  if (!allowedRoles.includes(user.role)) return <Navigate to="/account" replace />
  return children
}

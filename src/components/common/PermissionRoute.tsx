// src/components/common/PermissionRoute.tsx
import { Outlet, Navigate } from 'react-router-dom'
import { usePermissions } from '@/hooks/usePermissions'

interface PermissionRouteProps {
  permission: string
}

export function PermissionRoute({ permission }: PermissionRouteProps) {
  const { hasPermission } = usePermissions()
  if (!hasPermission(permission)) {
    return <Navigate to="/dashboard/access-denied" replace />
  }
  return <Outlet />
}

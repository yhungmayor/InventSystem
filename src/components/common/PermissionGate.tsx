import type { ReactNode } from 'react'
import { usePermissions } from '@/hooks/usePermissions'

interface PermissionGateProps {
  /** The permission code to check, e.g., 'products.delete' */
  permission: string
  /** Content to render if permission is granted */
  children: ReactNode
  /** Optional content to render if permission is denied */
  fallback?: ReactNode
}

/**
 * Conditionally render children based on the current user's permissions.
 *
 * Usage:
 *   <PermissionGate permission="products.delete">
 *     <Button onClick={deleteProduct}>Delete</Button>
 *   </PermissionGate>
 */
export function PermissionGate({ permission, children, fallback = null }: PermissionGateProps) {
  const { hasPermission } = usePermissions()

  if (!hasPermission(permission)) {
    return <>{fallback}</>
  }

  return <>{children}</>
}

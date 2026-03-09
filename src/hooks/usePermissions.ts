import { useCallback } from 'react'
import { useAuthStore } from '@/stores/authStore'

/**
 * Check whether the current user has a specific permission.
 * Permissions are loaded into authStore.userPermissions after login.
 *
 * Usage:
 *   const { hasPermission } = usePermissions()
 *   if (hasPermission('products.delete')) { ... }
 */
export function usePermissions() {
  const userPermissions = useAuthStore((s) => s.userPermissions)

  const hasPermission = useCallback(
    (permissionCode: string): boolean => {
      return userPermissions.includes(permissionCode)
    },
    [userPermissions]
  )

  return { hasPermission, permissions: userPermissions }
}

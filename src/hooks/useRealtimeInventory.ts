import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/authStore'
import { queryKeys } from '@/lib/queryKeys'

export function useRealtimeInventory() {
  const queryClient = useQueryClient()
  const tenantId = useAuthStore((s) => s.profile?.tenant_id)

  useEffect(() => {
    if (!tenantId) return

    const channel = supabase
      .channel(`inventory_levels:${tenantId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'inventory_levels',
          filter: `tenant_id=eq.${tenantId}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all(tenantId) })
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [tenantId, queryClient])
}

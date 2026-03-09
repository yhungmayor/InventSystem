import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/authStore'
import { queryKeys } from '@/lib/queryKeys'

export function useRealtimeDashboard() {
  const queryClient = useQueryClient()
  const tenantId = useAuthStore((s) => s.profile?.tenant_id)

  useEffect(() => {
    if (!tenantId) return

    const channel = supabase
      .channel(`sales_realtime:${tenantId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'sales',
          filter: `tenant_id=eq.${tenantId}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all(tenantId) })
          queryClient.invalidateQueries({ queryKey: queryKeys.sales.all(tenantId) })
          queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all(tenantId) })
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [tenantId, queryClient])
}

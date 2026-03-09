import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '@/lib/queryKeys'
import { dashboardService } from '@/services/dashboardService'
import { useAuthStore } from '@/stores/authStore'
import { useDashboardStore } from '@/stores/dashboardStore'

export function useDashboardData(warehouseId: string | null = null) {
  const tenantId = useAuthStore((s) => s.profile?.tenant_id)
  const revenuePeriod = useDashboardStore((s) => s.revenuePeriod)

  return useQuery({
    queryKey: queryKeys.dashboard.kpis(tenantId ?? '', warehouseId, revenuePeriod),
    queryFn: () => dashboardService.getDashboardKpis(tenantId!, warehouseId, revenuePeriod),
    enabled: !!tenantId,
    staleTime: 60 * 1000, // 1 min for dashboard (more real-time feel)
  })
}

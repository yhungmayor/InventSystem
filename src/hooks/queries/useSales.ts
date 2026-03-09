import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/lib/queryKeys'
import { salesService } from '@/services/salesService'
import { useAuthStore } from '@/stores/authStore'
import type { SalesFilters } from '@/lib/validations'

// ---------------------------------------------------------------------------
// Sales history list
// ---------------------------------------------------------------------------
export function useSalesList(filters: SalesFilters) {
  const tenantId = useAuthStore((s) => s.profile?.tenant_id)

  return useQuery({
    queryKey: queryKeys.sales.list(tenantId ?? '', filters),
    queryFn: () => salesService.getHistory(filters),
    enabled: !!tenantId,
  })
}

// ---------------------------------------------------------------------------
// Single sale detail
// ---------------------------------------------------------------------------
export function useSale(id: string | undefined) {
  const tenantId = useAuthStore((s) => s.profile?.tenant_id)

  return useQuery({
    queryKey: queryKeys.sales.detail(tenantId ?? '', id ?? ''),
    queryFn: () => salesService.getById(id!),
    enabled: !!tenantId && !!id,
  })
}

// ---------------------------------------------------------------------------
// Sales summary stats (header cards)
// ---------------------------------------------------------------------------
export function useSalesSummary(dateFrom: string, dateTo: string) {
  const tenantId = useAuthStore((s) => s.profile?.tenant_id)

  return useQuery({
    queryKey: [...queryKeys.sales.all(tenantId ?? ''), 'summary', dateFrom, dateTo] as const,
    queryFn: () => salesService.getSummary(dateFrom, dateTo),
    enabled: !!tenantId,
  })
}

// ---------------------------------------------------------------------------
// Void sale mutation — invalidates list + detail on success
// ---------------------------------------------------------------------------
export function useVoidSale(saleId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (reason: string) => salesService.voidSale(saleId, reason),
    onSuccess: () => {
      const tenantId = useAuthStore.getState().profile?.tenant_id ?? ''
      queryClient.invalidateQueries({ queryKey: queryKeys.sales.all(tenantId) })
    },
  })
}

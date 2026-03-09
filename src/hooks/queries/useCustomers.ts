import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/lib/queryKeys'
import { customerService, type CustomerFilters, type CustomerSummary } from '@/services/customerService'
import { useAuthStore } from '@/stores/authStore'

// ---------------------------------------------------------------------------
// Paginated customer list — includes merged batch sales stats
// ---------------------------------------------------------------------------
export function useCustomerList(filters: CustomerFilters) {
  const tenantId = useAuthStore((s) => s.profile?.tenant_id)

  return useQuery({
    queryKey: queryKeys.customers.list(tenantId ?? '', filters),
    queryFn: async (): Promise<{ data: CustomerSummary[]; total: number }> => {
      const listResult = await customerService.getList(filters)

      // Batch-fetch sales stats for the current page — one query, no N+1
      const customerIds = listResult.data.map((c) => c.id)
      const salesStats = await customerService.getBatchSalesStats(customerIds)

      const merged: CustomerSummary[] = listResult.data.map((c) => ({
        ...c,
        totalOrders: salesStats[c.id]?.count ?? 0,
        totalSpent: salesStats[c.id]?.total ?? 0,
        lastPurchaseDate: salesStats[c.id]?.lastDate ?? null,
      }))

      return { data: merged, total: listResult.total }
    },
    enabled: !!tenantId,
  })
}

// ---------------------------------------------------------------------------
// Summary stats for the header cards (total active, new this month)
// ---------------------------------------------------------------------------
export function useCustomerListStats() {
  const tenantId = useAuthStore((s) => s.profile?.tenant_id)

  return useQuery({
    queryKey: [...queryKeys.customers.all(tenantId ?? ''), 'stats'] as const,
    queryFn: () => customerService.getListStats(),
    enabled: !!tenantId,
    staleTime: 2 * 60 * 1000, // 2 min — stats don't need to be real-time
  })
}

// ---------------------------------------------------------------------------
// Single customer detail
// ---------------------------------------------------------------------------
export function useCustomer(id: string | undefined) {
  const tenantId = useAuthStore((s) => s.profile?.tenant_id)

  return useQuery({
    queryKey: queryKeys.customers.detail(tenantId ?? '', id ?? ''),
    queryFn: () => customerService.getById(id!),
    enabled: !!tenantId && !!id,
  })
}

// ---------------------------------------------------------------------------
// Customer purchase history (for detail drawer)
// ---------------------------------------------------------------------------
export function useCustomerPurchaseHistory(customerId: string | undefined, enabled: boolean) {
  const tenantId = useAuthStore((s) => s.profile?.tenant_id)

  return useQuery({
    queryKey: [...queryKeys.customers.detail(tenantId ?? '', customerId ?? ''), 'history'] as const,
    queryFn: () => customerService.getPurchaseHistory(customerId!),
    enabled: !!tenantId && !!customerId && enabled,
  })
}

// ---------------------------------------------------------------------------
// Customer credit notes (for detail drawer)
// ---------------------------------------------------------------------------
export function useCustomerCreditNotes(customerId: string | undefined, enabled: boolean) {
  const tenantId = useAuthStore((s) => s.profile?.tenant_id)

  return useQuery({
    queryKey: [...queryKeys.customers.detail(tenantId ?? '', customerId ?? ''), 'credit-notes'] as const,
    queryFn: () => customerService.getCustomerCreditNotes(customerId!),
    enabled: !!tenantId && !!customerId && enabled,
  })
}

// ---------------------------------------------------------------------------
// Create customer mutation
// ---------------------------------------------------------------------------
export function useCreateCustomer() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: Parameters<typeof customerService.create>[0]) =>
      customerService.create(data),
    onSuccess: () => {
      const tenantId = useAuthStore.getState().profile?.tenant_id ?? ''
      queryClient.invalidateQueries({ queryKey: queryKeys.customers.all(tenantId) })
    },
  })
}

// ---------------------------------------------------------------------------
// Update customer mutation (full profile)
// ---------------------------------------------------------------------------
export function useUpdateCustomer() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Parameters<typeof customerService.update>[1] }) =>
      customerService.update(id, data),
    onSuccess: (_, { id }) => {
      const tenantId = useAuthStore.getState().profile?.tenant_id ?? ''
      queryClient.invalidateQueries({ queryKey: queryKeys.customers.all(tenantId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.customers.detail(tenantId, id) })
    },
  })
}

// ---------------------------------------------------------------------------
// Toggle customer active — with optimistic update on the list cache
// ---------------------------------------------------------------------------
export function useToggleCustomerActive() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      customerService.setActive(id, isActive),
    onSuccess: () => {
      const tenantId = useAuthStore.getState().profile?.tenant_id ?? ''
      queryClient.invalidateQueries({ queryKey: queryKeys.customers.all(tenantId) })
    },
  })
}

// ---------------------------------------------------------------------------
// Update single field (inline cell edit) — invalidates list cache
// ---------------------------------------------------------------------------
export function useUpdateCustomerField() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      id,
      field,
      value,
    }: {
      id: string
      field: 'name' | 'email' | 'phone'
      value: string
    }) => customerService.updateField(id, field, value),
    onSuccess: () => {
      const tenantId = useAuthStore.getState().profile?.tenant_id ?? ''
      queryClient.invalidateQueries({ queryKey: queryKeys.customers.all(tenantId) })
    },
  })
}

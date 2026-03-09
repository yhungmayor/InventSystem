import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/lib/queryKeys'
import { supplierService, type SupplierFilters, type Supplier } from '@/services/supplierService'
import { useAuthStore } from '@/stores/authStore'
import type { SupplierFormData } from '@/lib/validations'

// ---------------------------------------------------------------------------
// Paginated supplier list — includes merged PO stats (done inside service)
// ---------------------------------------------------------------------------
export function useSupplierList(filters: SupplierFilters) {
  const tenantId = useAuthStore((s) => s.profile?.tenant_id)

  return useQuery({
    queryKey: queryKeys.suppliers.list(tenantId ?? '', filters),
    queryFn: () => supplierService.getList(filters),
    enabled: !!tenantId,
  })
}

// ---------------------------------------------------------------------------
// Summary stats for the header cards (total active, new this month)
// ---------------------------------------------------------------------------
export function useSupplierListStats() {
  const tenantId = useAuthStore((s) => s.profile?.tenant_id)

  return useQuery({
    queryKey: [...queryKeys.suppliers.all(tenantId ?? ''), 'stats'] as const,
    queryFn: () => supplierService.getListStats(),
    enabled: !!tenantId,
    staleTime: 2 * 60 * 1000, // 2 min
  })
}

// ---------------------------------------------------------------------------
// Single supplier by ID
// ---------------------------------------------------------------------------
export function useSupplier(id: string | undefined) {
  const tenantId = useAuthStore((s) => s.profile?.tenant_id)

  return useQuery({
    queryKey: [...queryKeys.suppliers.all(tenantId ?? ''), 'detail', id ?? ''] as const,
    queryFn: () => supplierService.getById(id!),
    enabled: !!tenantId && !!id,
  })
}

// ---------------------------------------------------------------------------
// Purchase orders for a supplier (detail drawer Tab 2)
// ---------------------------------------------------------------------------
export function useSupplierPurchaseOrders(supplierId: string | undefined, enabled: boolean) {
  const tenantId = useAuthStore((s) => s.profile?.tenant_id)

  return useQuery({
    queryKey: [...queryKeys.suppliers.all(tenantId ?? ''), 'detail', supplierId ?? '', 'pos'] as const,
    queryFn: () => supplierService.getPurchaseOrders(supplierId!),
    enabled: !!tenantId && !!supplierId && enabled,
  })
}

// ---------------------------------------------------------------------------
// Batches supplied (detail drawer Tab 3)
// ---------------------------------------------------------------------------
export function useSupplierBatches(supplierId: string | undefined, enabled: boolean) {
  const tenantId = useAuthStore((s) => s.profile?.tenant_id)

  return useQuery({
    queryKey: [...queryKeys.suppliers.all(tenantId ?? ''), 'detail', supplierId ?? '', 'batches'] as const,
    queryFn: () => supplierService.getBatchesSupplied(supplierId!),
    enabled: !!tenantId && !!supplierId && enabled,
  })
}

// ---------------------------------------------------------------------------
// Create supplier mutation
// ---------------------------------------------------------------------------
export function useCreateSupplier() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: SupplierFormData) => supplierService.create(data),
    onSuccess: () => {
      const tenantId = useAuthStore.getState().profile?.tenant_id ?? ''
      queryClient.invalidateQueries({ queryKey: queryKeys.suppliers.all(tenantId) })
    },
  })
}

// ---------------------------------------------------------------------------
// Update supplier mutation
// ---------------------------------------------------------------------------
export function useUpdateSupplier() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: SupplierFormData }) =>
      supplierService.update(id, data),
    onSuccess: () => {
      const tenantId = useAuthStore.getState().profile?.tenant_id ?? ''
      queryClient.invalidateQueries({ queryKey: queryKeys.suppliers.all(tenantId) })
    },
  })
}

// ---------------------------------------------------------------------------
// Toggle supplier active/inactive mutation
// ---------------------------------------------------------------------------
export function useToggleSupplierActive() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      supplierService.toggleActive(id, isActive),
    onSuccess: () => {
      const tenantId = useAuthStore.getState().profile?.tenant_id ?? ''
      queryClient.invalidateQueries({ queryKey: queryKeys.suppliers.all(tenantId) })
    },
  })
}

// ---------------------------------------------------------------------------
// Update single field (inline cell edit) — invalidates list cache
// ---------------------------------------------------------------------------
export function useUpdateSupplierField() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, field, value }: { id: string; field: string; value: string }) =>
      supplierService.updateField(id, field, value),
    onSuccess: (_, { id }) => {
      const tenantId = useAuthStore.getState().profile?.tenant_id ?? ''
      // Only invalidate the specific supplier's entries to avoid full refetch
      queryClient.invalidateQueries({ queryKey: queryKeys.suppliers.all(tenantId) })
      void id // used in queryKey above indirectly
    },
  })
}

// ---------------------------------------------------------------------------
// Derived helper: get a single supplier from the list cache (no extra query)
// ---------------------------------------------------------------------------
export function useSupplierFromCache(id: string | undefined): Supplier | undefined {
  const tenantId = useAuthStore((s) => s.profile?.tenant_id)
  const { data } = useSupplierList({
    search: '',
    status: '',
    page: 1,
    pageSize: 999,
  })
  if (!tenantId || !id) return undefined
  return data?.data.find((s) => s.id === id)
}

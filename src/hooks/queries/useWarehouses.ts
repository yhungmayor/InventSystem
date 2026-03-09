import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/lib/queryKeys'
import { warehouseService } from '@/services/warehouseService'
import { useAuthStore } from '@/stores/authStore'
import type { WarehouseFormData } from '@/lib/validations'

// ---------------------------------------------------------------------------
// All warehouses for this tenant (ordered: default first, then name)
// ---------------------------------------------------------------------------
export function useWarehouses() {
  const tenantId = useAuthStore((s) => s.profile?.tenant_id)

  return useQuery({
    queryKey: queryKeys.warehouses(tenantId ?? ''),
    queryFn: () => warehouseService.getAll(),
    enabled: !!tenantId,
    staleTime: 10 * 60 * 1000, // 10 min — warehouses rarely change
  })
}

// ---------------------------------------------------------------------------
// Accessible warehouses for the current user (RLS + role restrictions)
// ---------------------------------------------------------------------------
export function useAccessibleWarehouses() {
  const tenantId = useAuthStore((s) => s.profile?.tenant_id)

  return useQuery({
    queryKey: [...queryKeys.warehouses(tenantId ?? ''), 'accessible'] as const,
    queryFn: () => warehouseService.getAccessible(),
    enabled: !!tenantId,
    staleTime: 10 * 60 * 1000,
  })
}

// ---------------------------------------------------------------------------
// Create warehouse mutation
// ---------------------------------------------------------------------------
export function useCreateWarehouse() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: WarehouseFormData) => warehouseService.create(data),
    onSuccess: () => {
      const tenantId = useAuthStore.getState().profile?.tenant_id ?? ''
      queryClient.invalidateQueries({ queryKey: queryKeys.warehouses(tenantId) })
    },
  })
}

// ---------------------------------------------------------------------------
// Update warehouse mutation
// ---------------------------------------------------------------------------
export function useUpdateWarehouse() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: WarehouseFormData }) =>
      warehouseService.update(id, data),
    onSuccess: () => {
      const tenantId = useAuthStore.getState().profile?.tenant_id ?? ''
      queryClient.invalidateQueries({ queryKey: queryKeys.warehouses(tenantId) })
    },
  })
}

// ---------------------------------------------------------------------------
// Delete warehouse mutation
// ---------------------------------------------------------------------------
export function useDeleteWarehouse() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => warehouseService.delete(id),
    onSuccess: () => {
      const tenantId = useAuthStore.getState().profile?.tenant_id ?? ''
      queryClient.invalidateQueries({ queryKey: queryKeys.warehouses(tenantId) })
    },
  })
}

// ---------------------------------------------------------------------------
// Set warehouse active/inactive mutation
// ---------------------------------------------------------------------------
export function useSetWarehouseActive() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      warehouseService.setActive(id, isActive),
    onSuccess: () => {
      const tenantId = useAuthStore.getState().profile?.tenant_id ?? ''
      queryClient.invalidateQueries({ queryKey: queryKeys.warehouses(tenantId) })
    },
  })
}

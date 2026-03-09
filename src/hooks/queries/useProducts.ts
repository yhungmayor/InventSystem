import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/lib/queryKeys'
import { productService } from '@/services/productService'
import { useAuthStore } from '@/stores/authStore'
import type { ProductFormData } from '@/lib/validations'

// ---------------------------------------------------------------------------
// Filter shape that mirrors productStore.ProductFilters
// ---------------------------------------------------------------------------
export interface ProductListFilters {
  search?: string
  categoryId?: string | null
  isActive?: boolean | null
  sortBy?: string
  sortDesc?: boolean
  page?: number
  pageSize?: number
}

// ---------------------------------------------------------------------------
// List hook — pass filter state from the store
// ---------------------------------------------------------------------------
export function useProductList(filters: ProductListFilters) {
  const tenantId = useAuthStore((s) => s.profile?.tenant_id)

  return useQuery({
    queryKey: queryKeys.products.list(tenantId ?? '', filters),
    queryFn: () =>
      productService.getList({
        search: filters.search || undefined,
        categoryId: filters.categoryId ?? undefined,
        isActive: filters.isActive ?? undefined,
        sortBy: filters.sortBy,
        sortDesc: filters.sortDesc,
        page: filters.page,
        pageSize: filters.pageSize,
      }),
    enabled: !!tenantId,
  })
}

// ---------------------------------------------------------------------------
// Single product hook
// ---------------------------------------------------------------------------
export function useProduct(id: string | undefined) {
  const tenantId = useAuthStore((s) => s.profile?.tenant_id)

  return useQuery({
    queryKey: queryKeys.products.detail(tenantId ?? '', id ?? ''),
    queryFn: () => productService.getById(id!),
    enabled: !!tenantId && !!id,
  })
}

// ---------------------------------------------------------------------------
// Recent sales for a product (lazy — only fetched when needed)
// ---------------------------------------------------------------------------
export function useProductRecentSales(productId: string | undefined, enabled: boolean) {
  const tenantId = useAuthStore((s) => s.profile?.tenant_id)

  return useQuery({
    queryKey: [...queryKeys.products.detail(tenantId ?? '', productId ?? ''), 'sales'] as const,
    queryFn: () => productService.getRecentSales(productId!),
    enabled: !!tenantId && !!productId && enabled,
  })
}

// ---------------------------------------------------------------------------
// Create product mutation
// ---------------------------------------------------------------------------
export function useCreateProduct() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: ProductFormData) => productService.create(data),
    onSuccess: () => {
      const tenantId = useAuthStore.getState().profile?.tenant_id ?? ''
      queryClient.invalidateQueries({ queryKey: queryKeys.products.lists(tenantId) })
    },
  })
}

// ---------------------------------------------------------------------------
// Update product mutation
// ---------------------------------------------------------------------------
export function useUpdateProduct() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: ProductFormData }) =>
      productService.update(id, data),
    onSuccess: (_, { id }) => {
      const tenantId = useAuthStore.getState().profile?.tenant_id ?? ''
      queryClient.invalidateQueries({ queryKey: queryKeys.products.lists(tenantId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.products.detail(tenantId, id) })
    },
  })
}

// ---------------------------------------------------------------------------
// Delete product mutation
// ---------------------------------------------------------------------------
export function useDeleteProduct() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => productService.delete(id),
    onSuccess: () => {
      const tenantId = useAuthStore.getState().profile?.tenant_id ?? ''
      queryClient.invalidateQueries({ queryKey: queryKeys.products.lists(tenantId) })
    },
  })
}

// ---------------------------------------------------------------------------
// Bulk delete mutation
// ---------------------------------------------------------------------------
export function useBulkDeleteProducts() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (ids: string[]) => productService.bulkDelete(ids),
    onSuccess: () => {
      const tenantId = useAuthStore.getState().profile?.tenant_id ?? ''
      queryClient.invalidateQueries({ queryKey: queryKeys.products.lists(tenantId) })
    },
  })
}

// ---------------------------------------------------------------------------
// Toggle active — with optimistic update on the detail cache entry
// ---------------------------------------------------------------------------
export function useToggleProductActive() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      productService.toggleActive(id, isActive),
    onMutate: async ({ id, isActive }) => {
      const tenantId = useAuthStore.getState().profile?.tenant_id ?? ''
      const detailKey = queryKeys.products.detail(tenantId, id)

      // Cancel in-flight refetches so they don't overwrite optimistic update
      await queryClient.cancelQueries({ queryKey: detailKey })

      // Snapshot current value for rollback
      const previous = queryClient.getQueryData(detailKey)

      // Optimistic update
      queryClient.setQueryData(detailKey, (old: unknown) => {
        if (old && typeof old === 'object' && 'is_active' in old) {
          return { ...old, is_active: isActive }
        }
        return old
      })

      return { previous, tenantId, id }
    },
    onError: (_err, _vars, context) => {
      if (context) {
        const detailKey = queryKeys.products.detail(context.tenantId, context.id)
        queryClient.setQueryData(detailKey, context.previous)
      }
    },
    onSuccess: (_, { id }) => {
      const tenantId = useAuthStore.getState().profile?.tenant_id ?? ''
      queryClient.invalidateQueries({ queryKey: queryKeys.products.lists(tenantId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.products.detail(tenantId, id) })
    },
  })
}

// ---------------------------------------------------------------------------
// Bulk set active mutation
// ---------------------------------------------------------------------------
export function useBulkSetProductActive() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ ids, isActive }: { ids: string[]; isActive: boolean }) =>
      productService.bulkSetActive(ids, isActive),
    onSuccess: () => {
      const tenantId = useAuthStore.getState().profile?.tenant_id ?? ''
      queryClient.invalidateQueries({ queryKey: queryKeys.products.lists(tenantId) })
    },
  })
}

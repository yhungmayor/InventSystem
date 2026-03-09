import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/lib/queryKeys'
import { categoryService } from '@/services/categoryService'
import { useAuthStore } from '@/stores/authStore'
import type { CategoryFormData } from '@/lib/validations'

// ---------------------------------------------------------------------------
// All categories (flat list — caller builds tree via buildCategoryTree)
// ---------------------------------------------------------------------------
export function useCategories() {
  const tenantId = useAuthStore((s) => s.profile?.tenant_id)

  return useQuery({
    queryKey: queryKeys.categories(tenantId ?? ''),
    queryFn: () => categoryService.getAll(),
    enabled: !!tenantId,
    staleTime: 10 * 60 * 1000, // 10 min — categories rarely change
  })
}

// ---------------------------------------------------------------------------
// Create category mutation
// ---------------------------------------------------------------------------
export function useCreateCategory() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CategoryFormData) => categoryService.create(data),
    onSuccess: () => {
      const tenantId = useAuthStore.getState().profile?.tenant_id ?? ''
      queryClient.invalidateQueries({ queryKey: queryKeys.categories(tenantId) })
    },
  })
}

// ---------------------------------------------------------------------------
// Update category mutation
// ---------------------------------------------------------------------------
export function useUpdateCategory() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<CategoryFormData> }) =>
      categoryService.update(id, data),
    onSuccess: () => {
      const tenantId = useAuthStore.getState().profile?.tenant_id ?? ''
      queryClient.invalidateQueries({ queryKey: queryKeys.categories(tenantId) })
    },
  })
}

// ---------------------------------------------------------------------------
// Delete category mutation
// ---------------------------------------------------------------------------
export function useDeleteCategory() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => categoryService.delete(id),
    onSuccess: () => {
      const tenantId = useAuthStore.getState().profile?.tenant_id ?? ''
      queryClient.invalidateQueries({ queryKey: queryKeys.categories(tenantId) })
    },
  })
}

// ---------------------------------------------------------------------------
// Reorder categories mutation (drag-and-drop)
// ---------------------------------------------------------------------------
export function useReorderCategories() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (updates: { id: string; sort_order: number }[]) =>
      categoryService.reorder(updates),
    onSuccess: () => {
      const tenantId = useAuthStore.getState().profile?.tenant_id ?? ''
      queryClient.invalidateQueries({ queryKey: queryKeys.categories(tenantId) })
    },
  })
}

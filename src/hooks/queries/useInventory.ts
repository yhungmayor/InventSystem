import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/lib/queryKeys'
import { inventoryService } from '@/services/inventoryService'
import { useAuthStore } from '@/stores/authStore'
import type { AdjustStockFormData, TransferStockFormData, ReceiveBatchFormData } from '@/lib/validations'
import type { StockMovementType } from '@/types'

// ── Stock Levels ─────────────────────────────────────────────────────────────

interface StockLevelsFilters {
  warehouseId?: string | null
  search?: string
  stockStatus?: 'all' | 'low' | 'out'
  page?: number
  pageSize?: number
}

export function useStockLevels(filters: StockLevelsFilters = {}) {
  const tenantId = useAuthStore((s) => s.profile?.tenant_id)
  return useQuery({
    queryKey: queryKeys.inventory.levels(tenantId ?? '', filters),
    queryFn: () =>
      inventoryService.getStockLevels({
        tenantId: tenantId!,
        warehouseId: filters.warehouseId ?? undefined,
        search: filters.search,
        stockStatus: filters.stockStatus,
        page: filters.page,
        pageSize: filters.pageSize,
      }),
    enabled: !!tenantId,
  })
}

// ── Stock Summary ─────────────────────────────────────────────────────────────

export function useStockSummary(warehouseId?: string | null) {
  const tenantId = useAuthStore((s) => s.profile?.tenant_id)
  return useQuery({
    queryKey: [...queryKeys.inventory.all(tenantId ?? ''), 'summary', warehouseId ?? null],
    queryFn: () => inventoryService.getStockSummary(warehouseId ?? undefined),
    enabled: !!tenantId,
  })
}

// ── Batches ───────────────────────────────────────────────────────────────────

interface BatchFilters {
  warehouseId?: string | null
  supplierId?: string | null
  search?: string
  expiryStatus?: 'all' | 'expiring_soon' | 'expired' | 'no_expiry'
  page?: number
  pageSize?: number
}

export function useInventoryBatches(filters: BatchFilters = {}) {
  const tenantId = useAuthStore((s) => s.profile?.tenant_id)
  return useQuery({
    queryKey: queryKeys.inventory.batches(tenantId ?? '', filters),
    queryFn: () =>
      inventoryService.getBatches({
        warehouseId: filters.warehouseId ?? undefined,
        supplierId: filters.supplierId ?? undefined,
        search: filters.search,
        expiryStatus: filters.expiryStatus,
        page: filters.page,
        pageSize: filters.pageSize,
      }),
    enabled: !!tenantId,
  })
}

// ── Stock Movements ───────────────────────────────────────────────────────────

interface MovementFilters {
  warehouseId?: string | null
  type?: string | null
  dateFrom?: string | null
  dateTo?: string | null
  page?: number
  pageSize?: number
}

export function useStockMovements(filters: MovementFilters = {}) {
  const tenantId = useAuthStore((s) => s.profile?.tenant_id)
  return useQuery({
    queryKey: queryKeys.inventory.movements(tenantId ?? '', filters),
    queryFn: () =>
      inventoryService.getMovements({
        warehouseId: filters.warehouseId ?? undefined,
        type: (filters.type ?? undefined) as StockMovementType | undefined,
        dateFrom: filters.dateFrom ?? undefined,
        dateTo: filters.dateTo ?? undefined,
        page: filters.page,
        pageSize: filters.pageSize,
      }),
    enabled: !!tenantId,
  })
}

// ── Mutations ─────────────────────────────────────────────────────────────────

export function useAdjustStock() {
  const queryClient = useQueryClient()
  const tenantId = useAuthStore.getState().profile?.tenant_id
  return useMutation({
    mutationFn: ({ variantId, form }: { variantId: string; form: AdjustStockFormData }) =>
      inventoryService.adjustStock(variantId, form),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all(tenantId ?? '') })
    },
  })
}

export function useTransferStock() {
  const queryClient = useQueryClient()
  const tenantId = useAuthStore.getState().profile?.tenant_id
  return useMutation({
    mutationFn: ({ variantId, form }: { variantId: string; form: TransferStockFormData }) =>
      inventoryService.transferStock(variantId, form),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all(tenantId ?? '') })
    },
  })
}

export function useReceiveBatch() {
  const queryClient = useQueryClient()
  const tenantId = useAuthStore.getState().profile?.tenant_id
  return useMutation({
    mutationFn: (form: ReceiveBatchFormData) => inventoryService.receiveBatch(form),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all(tenantId ?? '') })
    },
  })
}

export function useUpdateReorderSettings() {
  const queryClient = useQueryClient()
  const tenantId = useAuthStore.getState().profile?.tenant_id
  return useMutation({
    mutationFn: ({
      levelId,
      reorderPoint,
      reorderQuantity,
    }: {
      levelId: string
      reorderPoint: number
      reorderQuantity: number
    }) => inventoryService.updateReorderSettings(levelId, reorderPoint, reorderQuantity),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: [...queryKeys.inventory.all(tenantId ?? ''), 'levels'],
      })
    },
  })
}

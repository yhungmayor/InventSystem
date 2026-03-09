import { create } from 'zustand'
import { warehouseService } from '@/services/warehouseService'
import type { Warehouse, StockMovementType } from '@/types'

interface StockLevelFilters {
  warehouseId: string | null
  search: string
  stockStatus: 'all' | 'low' | 'out'
  page: number
  pageSize: number
}

interface BatchFilters {
  warehouseId: string | null
  supplierId: string | null
  search: string
  expiryStatus: 'all' | 'expiring_soon' | 'expired' | 'no_expiry'
  page: number
  pageSize: number
}

interface MovementFilters {
  warehouseId: string | null
  type: StockMovementType | null
  dateFrom: string | null
  dateTo: string | null
  page: number
  pageSize: number
}

interface InventoryState {
  // Warehouses (shared across all inventory sub-pages)
  warehouses: Warehouse[]

  // Filter state — stock levels
  stockFilters: StockLevelFilters

  // Filter state — batches
  batchFilters: BatchFilters

  // Filter state — movements
  movementFilters: MovementFilters

  // Actions — warehouses
  fetchWarehouses: () => Promise<void>

  // Actions — stock level filters
  setWarehouseFilter: (warehouseId: string | null) => void
  setStockSearch: (search: string) => void
  setStockStatusFilter: (status: StockLevelFilters['stockStatus']) => void
  setStockPage: (page: number) => void

  // Actions — batch filters
  setBatchWarehouseFilter: (warehouseId: string | null) => void
  setBatchSearch: (search: string) => void
  setExpiryFilter: (status: BatchFilters['expiryStatus']) => void
  setBatchPage: (page: number) => void

  // Actions — movement filters
  setMovementWarehouseFilter: (warehouseId: string | null) => void
  setMovementTypeFilter: (type: StockMovementType | null) => void
  setMovementDateRange: (from: string | null, to: string | null) => void
  setMovementPage: (page: number) => void

  reset: () => void
}

const defaultStockFilters: StockLevelFilters = {
  warehouseId: null,
  search: '',
  stockStatus: 'all',
  page: 0,
  pageSize: 25,
}

const defaultBatchFilters: BatchFilters = {
  warehouseId: null,
  supplierId: null,
  search: '',
  expiryStatus: 'all',
  page: 0,
  pageSize: 25,
}

const defaultMovementFilters: MovementFilters = {
  warehouseId: null,
  type: null,
  dateFrom: null,
  dateTo: null,
  page: 0,
  pageSize: 50,
}

const initialState = {
  warehouses: [] as Warehouse[],
  stockFilters: { ...defaultStockFilters },
  batchFilters: { ...defaultBatchFilters },
  movementFilters: { ...defaultMovementFilters },
}

export const useInventoryStore = create<InventoryState>()((set) => ({
  ...initialState,

  // ── Warehouses ─────────────────────────────────────────────────────────────

  fetchWarehouses: async () => {
    try {
      const warehouses = await warehouseService.getAll()
      set({ warehouses })
    } catch {
      // Non-critical — warehouse list failure doesn't break the page
    }
  },

  // ── Stock Level Filters ────────────────────────────────────────────────────

  setWarehouseFilter: (warehouseId) => {
    set((s) => ({ stockFilters: { ...s.stockFilters, warehouseId, page: 0 } }))
  },
  setStockSearch: (search) => {
    set((s) => ({ stockFilters: { ...s.stockFilters, search, page: 0 } }))
  },
  setStockStatusFilter: (stockStatus) => {
    set((s) => ({ stockFilters: { ...s.stockFilters, stockStatus, page: 0 } }))
  },
  setStockPage: (page) => {
    set((s) => ({ stockFilters: { ...s.stockFilters, page } }))
  },

  // ── Batch Filters ──────────────────────────────────────────────────────────

  setBatchWarehouseFilter: (warehouseId) => {
    set((s) => ({ batchFilters: { ...s.batchFilters, warehouseId, page: 0 } }))
  },
  setBatchSearch: (search) => {
    set((s) => ({ batchFilters: { ...s.batchFilters, search, page: 0 } }))
  },
  setExpiryFilter: (expiryStatus) => {
    set((s) => ({ batchFilters: { ...s.batchFilters, expiryStatus, page: 0 } }))
  },
  setBatchPage: (page) => {
    set((s) => ({ batchFilters: { ...s.batchFilters, page } }))
  },

  // ── Movement Filters ───────────────────────────────────────────────────────

  setMovementWarehouseFilter: (warehouseId) => {
    set((s) => ({ movementFilters: { ...s.movementFilters, warehouseId, page: 0 } }))
  },
  setMovementTypeFilter: (type) => {
    set((s) => ({ movementFilters: { ...s.movementFilters, type, page: 0 } }))
  },
  setMovementDateRange: (dateFrom, dateTo) => {
    set((s) => ({ movementFilters: { ...s.movementFilters, dateFrom, dateTo, page: 0 } }))
  },
  setMovementPage: (page) => {
    set((s) => ({ movementFilters: { ...s.movementFilters, page } }))
  },

  reset: () => set({
    warehouses: [],
    stockFilters: { ...defaultStockFilters },
    batchFilters: { ...defaultBatchFilters },
    movementFilters: { ...defaultMovementFilters },
  }),
}))

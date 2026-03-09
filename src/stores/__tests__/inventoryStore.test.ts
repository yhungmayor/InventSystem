import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act } from '@testing-library/react'

vi.mock('@/services/inventoryService', () => ({
  inventoryService: {
    getStockLevels: vi.fn().mockResolvedValue({ data: [], total: 0 }),
    getStockSummary: vi.fn().mockResolvedValue({
      totalSkus: 0, totalUnits: 0, lowStock: 0, outOfStock: 0,
    }),
    getBatches: vi.fn().mockResolvedValue({ data: [], total: 0 }),
    getMovements: vi.fn().mockResolvedValue({ data: [], total: 0 }),
  },
}))

vi.mock('@/services/warehouseService', () => ({
  warehouseService: {
    getAll: vi.fn().mockResolvedValue([
      { id: 'wh-1', name: 'Main', is_default: true, is_active: true },
    ]),
  },
}))

import { useInventoryStore } from '../inventoryStore'

describe('useInventoryStore', () => {
  beforeEach(() => {
    useInventoryStore.getState().reset()
    vi.clearAllMocks()
  })

  it('starts with empty state', () => {
    const { stockLevels, warehouses, isLoading } = useInventoryStore.getState()
    expect(stockLevels).toEqual([])
    expect(warehouses).toEqual([])
    expect(isLoading).toBe(false)
  })

  it('fetchWarehouses populates warehouses', async () => {
    await act(async () => {
      await useInventoryStore.getState().fetchWarehouses()
    })
    expect(useInventoryStore.getState().warehouses).toHaveLength(1)
    expect(useInventoryStore.getState().warehouses[0].name).toBe('Main')
  })

  it('setWarehouseFilter updates filter and resets page', () => {
    useInventoryStore.getState().setWarehouseFilter('wh-1')
    const { stockFilters } = useInventoryStore.getState()
    expect(stockFilters.warehouseId).toBe('wh-1')
    expect(stockFilters.page).toBe(0)
  })

  it('reset clears all state', async () => {
    await act(async () => {
      await useInventoryStore.getState().fetchWarehouses()
    })
    useInventoryStore.getState().reset()
    expect(useInventoryStore.getState().warehouses).toEqual([])
  })
})

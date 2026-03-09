import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

vi.mock('@/stores/inventoryStore', () => ({
  useInventoryStore: vi.fn(() => ({
    stockLevels: [],
    stockTotal: 0,
    stockSummary: { totalSkus: 0, totalUnits: 0, lowStock: 0, outOfStock: 0 },
    stockFilters: { warehouseId: null, search: '', stockStatus: 'all', page: 0, pageSize: 25 },
    warehouses: [{ id: 'wh-1', name: 'Main', is_default: true }],
    isLoading: false,
    error: null,
    fetchStockLevels: vi.fn(),
    fetchWarehouses: vi.fn(),
    setWarehouseFilter: vi.fn(),
    setStockSearch: vi.fn(),
    setStockStatusFilter: vi.fn(),
    setStockPage: vi.fn(),
  })),
}))

vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermission: () => true }),
}))

import StockLevels from '../StockLevels'

describe('StockLevels', () => {
  it('renders page heading', () => {
    render(<MemoryRouter><StockLevels /></MemoryRouter>)
    expect(screen.getByText('Stock Levels')).toBeInTheDocument()
  })

  it('renders summary cards', () => {
    render(<MemoryRouter><StockLevels /></MemoryRouter>)
    expect(screen.getByText('Total SKUs')).toBeInTheDocument()
    expect(screen.getByText('Total Units')).toBeInTheDocument()
    expect(screen.getAllByText('Low Stock').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Out of Stock').length).toBeGreaterThan(0)
  })
})

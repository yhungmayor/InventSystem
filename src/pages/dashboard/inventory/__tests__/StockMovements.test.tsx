import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

vi.mock('@/stores/inventoryStore', () => ({
  useInventoryStore: vi.fn(() => ({
    movements: [],
    movementTotal: 0,
    movementFilters: { warehouseId: null, type: null, dateFrom: null, dateTo: null, page: 0, pageSize: 50 },
    warehouses: [],
    isMovementLoading: false,
    error: null,
    fetchMovements: vi.fn(),
    fetchWarehouses: vi.fn(),
    setMovementWarehouseFilter: vi.fn(),
    setMovementTypeFilter: vi.fn(),
    setMovementDateRange: vi.fn(),
    setMovementPage: vi.fn(),
  })),
}))

import StockMovements from '../StockMovements'

describe('StockMovements', () => {
  it('renders heading', () => {
    render(<MemoryRouter><StockMovements /></MemoryRouter>)
    expect(screen.getByText('Stock Movements')).toBeInTheDocument()
  })

  it('renders Export button', () => {
    render(<MemoryRouter><StockMovements /></MemoryRouter>)
    expect(screen.getByText(/export/i)).toBeInTheDocument()
  })
})

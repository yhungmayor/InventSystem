import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

vi.mock('@/stores/inventoryStore', () => ({
  useInventoryStore: vi.fn(() => ({
    batches: [],
    batchTotal: 0,
    batchFilters: { warehouseId: null, supplierId: null, search: '', expiryStatus: 'all', page: 0, pageSize: 25 },
    warehouses: [],
    isBatchLoading: false,
    error: null,
    fetchBatches: vi.fn(),
    fetchWarehouses: vi.fn(),
    setBatchWarehouseFilter: vi.fn(),
    setBatchSearch: vi.fn(),
    setExpiryFilter: vi.fn(),
    setBatchPage: vi.fn(),
  })),
}))

vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermission: () => true }),
}))

import BatchList from '../BatchList'

describe('BatchList', () => {
  it('renders heading', () => {
    render(<MemoryRouter><BatchList /></MemoryRouter>)
    expect(screen.getByText('Inventory Batches')).toBeInTheDocument()
  })

  it('renders Receive Stock button', () => {
    render(<MemoryRouter><BatchList /></MemoryRouter>)
    expect(screen.getByText(/receive stock/i)).toBeInTheDocument()
  })
})

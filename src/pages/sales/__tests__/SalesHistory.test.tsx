import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { SalesHistory } from '../SalesHistory'

// Mock TanStack Query hooks used by SalesHistory
vi.mock('../../../hooks/queries/useSales', () => ({
  useSalesList: vi.fn(() => ({
    data: {
      data: [
        {
          id: 's1',
          invoice_number: 'INV-202603-0001',
          total: 25.99,
          status: 'completed',
          created_at: '2026-03-08T10:00:00Z',
          customers: { name: 'Alice Smith' },
          profiles: { full_name: 'Jane Cashier' },
          sale_payments: [{ method: 'cash', amount: 25.99 }],
        },
      ],
      total: 1,
    },
    isLoading: false,
    error: null,
  })),
  useSalesSummary: vi.fn(() => ({
    data: {
      totalSales: 1,
      totalRevenue: 25.99,
      avgOrderValue: 25.99,
      totalRefunds: 0,
    },
  })),
}))

describe('SalesHistory', () => {
  it('renders page title', () => {
    render(<MemoryRouter><SalesHistory /></MemoryRouter>)
    expect(screen.getByText(/sales history/i)).toBeInTheDocument()
  })

  it('shows invoice number in table', () => {
    render(<MemoryRouter><SalesHistory /></MemoryRouter>)
    expect(screen.getByText('INV-202603-0001')).toBeInTheDocument()
  })

  it('shows customer name', () => {
    render(<MemoryRouter><SalesHistory /></MemoryRouter>)
    expect(screen.getByText('Alice Smith')).toBeInTheDocument()
  })

  it('shows total amount', () => {
    render(<MemoryRouter><SalesHistory /></MemoryRouter>)
    const amounts = screen.getAllByText('£25.99')
    expect(amounts.length).toBeGreaterThanOrEqual(1)
  })
})

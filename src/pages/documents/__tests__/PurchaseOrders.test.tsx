import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { PurchaseOrders } from '../PurchaseOrders'

vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermission: () => true }),
}))

vi.mock('@/services/documentService', () => ({
  documentService: {
    getPOList: vi.fn().mockResolvedValue({
      data: [
        {
          id: 'po-1',
          po_number: 'PO-202603-0001',
          status: 'draft',
          total: 500.00,
          expected_date: '2026-04-01',
          created_at: '2026-03-09T10:00:00Z',
          suppliers: { name: 'Acme Corp' },
          warehouses: { name: 'Main Store' },
          profiles: { full_name: 'Admin User' },
          purchase_order_items: [{ id: 'poi-1' }, { id: 'poi-2' }],
        },
      ],
      total: 1,
    }),
    getPOSummaryStats: vi.fn().mockResolvedValue({
      openPOs: 3,
      awaitingDelivery: 1,
      totalValueThisMonth: 1500.00,
    }),
    deletePO: vi.fn().mockResolvedValue(undefined),
    updatePOStatus: vi.fn().mockResolvedValue(undefined),
  },
}))

describe('PurchaseOrders', () => {
  it('renders page title', async () => {
    render(<MemoryRouter><PurchaseOrders /></MemoryRouter>)
    expect(screen.getByRole('heading', { name: /purchase orders/i })).toBeInTheDocument()
  })

  it('shows PO number in table after load', async () => {
    render(<MemoryRouter><PurchaseOrders /></MemoryRouter>)
    expect(await screen.findByText('PO-202603-0001')).toBeInTheDocument()
  })

  it('shows supplier name', async () => {
    render(<MemoryRouter><PurchaseOrders /></MemoryRouter>)
    expect(await screen.findByText('Acme Corp')).toBeInTheDocument()
  })

  it('shows PO total amount', async () => {
    render(<MemoryRouter><PurchaseOrders /></MemoryRouter>)
    expect(await screen.findByText('£500.00')).toBeInTheDocument()
  })

  it('shows status badge', async () => {
    render(<MemoryRouter><PurchaseOrders /></MemoryRouter>)
    expect(await screen.findByText(/draft/i)).toBeInTheDocument()
  })

  it('shows New PO button', () => {
    render(<MemoryRouter><PurchaseOrders /></MemoryRouter>)
    expect(screen.getByRole('link', { name: /new purchase order/i })).toBeInTheDocument()
  })
})

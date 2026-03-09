import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { ReceivePOPage } from '../ReceivePOPage'

const { mockPO } = vi.hoisted(() => {
  const mockPO = {
    id: 'po-1',
    po_number: 'PO-202603-0001',
    status: 'sent',
    subtotal: 500,
    tax_amount: 0,
    total: 500,
    expected_date: null,
    notes: null,
    created_at: '2026-03-09T10:00:00Z',
    updated_at: '2026-03-09T10:00:00Z',
    supplier_id: 's1',
    warehouse_id: 'w1',
    suppliers: { id: 's1', name: 'Acme Corp' },
    warehouses: { id: 'w1', name: 'Main Store' },
    profiles: { id: 'u1', full_name: 'Admin' },
    purchase_order_items: [
      {
        id: 'poi-1',
        purchase_order_id: 'po-1',
        variant_id: 'v1',
        quantity_ordered: 10,
        quantity_received: 0,
        unit_cost: 50.00,
        line_total: 500.00,
        product_variants: {
          id: 'v1',
          sku: 'WIDGET-001',
          products: { id: 'p1', name: 'Widget' },
        },
      },
    ],
  }
  return { mockPO }
})

vi.mock('@/services/documentService', () => ({
  documentService: {
    getPO: vi.fn().mockResolvedValue(mockPO),
    receivePOItems: vi.fn().mockResolvedValue(undefined),
  },
}))

describe('ReceivePOPage', () => {
  const renderPage = () =>
    render(
      <MemoryRouter initialEntries={['/dashboard/purchase-orders/po-1/receive']}>
        <Routes>
          <Route path="/dashboard/purchase-orders/:id/receive" element={<ReceivePOPage />} />
        </Routes>
      </MemoryRouter>
    )

  it('renders Receive Goods heading after load', async () => {
    renderPage()
    expect(await screen.findByText(/receive goods/i)).toBeInTheDocument()
  })

  it('shows the PO number', async () => {
    renderPage()
    expect(await screen.findByText('PO-202603-0001')).toBeInTheDocument()
  })

  it('shows the product name in the items table', async () => {
    renderPage()
    expect(await screen.findByText('Widget')).toBeInTheDocument()
  })

  it('shows quantity ordered', async () => {
    renderPage()
    expect(await screen.findByText('10')).toBeInTheDocument()
  })

  it('renders Confirm Receipt button', async () => {
    renderPage()
    expect(await screen.findByRole('button', { name: /confirm receipt/i })).toBeInTheDocument()
  })
})

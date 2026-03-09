import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { SaleDetail } from '../SaleDetail'

const mockSale = {
  id: 's1',
  invoice_number: 'INV-202603-0001',
  subtotal: 25.00,
  tax_amount: 0,
  discount_amount: 0,
  total: 25.00,
  status: 'completed',
  notes: null,
  created_at: '2026-03-08T10:00:00Z',
  warehouse_id: 'w1',
  customer_id: null,
  profile_id: 'u1',
  customers: null,
  profiles: { id: 'u1', full_name: 'Jane Cashier' },
  sale_payments: [{ id: 'pay1', method: 'cash', amount: 25.00, reference: null }],
  sale_items: [{
    id: 'si1',
    variant_id: 'v1',
    batch_id: null,
    quantity: 2,
    unit_price: 12.50,
    cost_price: null,
    discount: 0,
    line_total: 25.00,
    product_variants: { sku: 'MILK-2L', products: { name: 'Milk', image_url: null } },
  }],
}

vi.mock('../../../hooks/queries/useSales', () => ({
  useSale: vi.fn(() => ({
    data: mockSale,
    isLoading: false,
    error: null,
  })),
  useVoidSale: vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
  })),
}))

function renderDetail(id = 's1') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[`/dashboard/sales/${id}`]}>
        <Routes>
          <Route path="/dashboard/sales/:id" element={<SaleDetail />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  )
}

describe('SaleDetail', () => {
  it('shows invoice number after load', async () => {
    renderDetail()
    await waitFor(() => {
      expect(screen.getByText('INV-202603-0001')).toBeInTheDocument()
    })
  })

  it('shows sale items', async () => {
    renderDetail()
    await waitFor(() => {
      expect(screen.getByText('Milk')).toBeInTheDocument()
    })
  })

  it('shows cashier name', async () => {
    renderDetail()
    await waitFor(() => {
      expect(screen.getByText('Jane Cashier')).toBeInTheDocument()
    })
  })

  it('shows total amount', async () => {
    renderDetail()
    await waitFor(() => {
      const amounts = screen.getAllByText('£25.00')
      expect(amounts.length).toBeGreaterThanOrEqual(1)
    })
  })
})

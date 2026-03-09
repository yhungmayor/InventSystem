import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { PurchaseOrderForm } from '../PurchaseOrderForm'

vi.mock('@/services/documentService', () => ({
  documentService: {
    getSuppliers: vi.fn().mockResolvedValue([
      { id: 's1', name: 'Acme Corp', is_active: true },
    ]),
    getPO: vi.fn().mockResolvedValue(null),
    createPO: vi.fn().mockResolvedValue({ id: 'po-1', po_number: 'PO-202603-0001' }),
    updatePO: vi.fn().mockResolvedValue(undefined),
    createSupplier: vi.fn().mockResolvedValue({ id: 's2', name: 'New Supplier' }),
  },
}))

vi.mock('@/services/warehouseService', () => ({
  warehouseService: {
    getAll: vi.fn().mockResolvedValue([
      { id: 'w1', name: 'Main Store', is_active: true },
    ]),
  },
}))

vi.mock('@/services/productService', () => ({
  productService: {
    getList: vi.fn().mockResolvedValue({ data: [], total: 0 }),
  },
}))

describe('PurchaseOrderForm', () => {
  const renderForm = (path = '/dashboard/purchase-orders/new') =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/dashboard/purchase-orders/new" element={<PurchaseOrderForm />} />
          <Route path="/dashboard/purchase-orders/:id/edit" element={<PurchaseOrderForm />} />
        </Routes>
      </MemoryRouter>
    )

  it('renders New Purchase Order heading for /new route', () => {
    renderForm()
    expect(screen.getByText(/new purchase order/i)).toBeInTheDocument()
  })

  it('renders supplier dropdown', async () => {
    renderForm()
    expect(await screen.findByLabelText(/supplier/i)).toBeInTheDocument()
  })

  it('renders warehouse dropdown', async () => {
    renderForm()
    expect(await screen.findByLabelText(/warehouse/i)).toBeInTheDocument()
  })

  it('renders Add Item button', () => {
    renderForm()
    expect(screen.getByRole('button', { name: /add item/i })).toBeInTheDocument()
  })

  it('renders Save Draft button', () => {
    renderForm()
    expect(screen.getByRole('button', { name: /save draft/i })).toBeInTheDocument()
  })
})

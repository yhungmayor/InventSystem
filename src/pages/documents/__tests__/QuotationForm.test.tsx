import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QuotationForm } from '../QuotationForm'

vi.mock('@/services/documentService', () => ({
  documentService: {
    getCustomers: vi.fn().mockResolvedValue([{ id: 'c1', name: 'Bob Builder', is_active: true }]),
    getQuotation: vi.fn().mockResolvedValue(null),
    createQuotation: vi.fn().mockResolvedValue({ id: 'q-1', quote_number: 'QT-202603-0001' }),
    updateQuotation: vi.fn().mockResolvedValue(undefined),
    createCustomer: vi.fn().mockResolvedValue({ id: 'c2', name: 'New Customer' }),
  },
}))

vi.mock('@/services/productService', () => ({
  productService: {
    getList: vi.fn().mockResolvedValue({ data: [], total: 0 }),
  },
}))

describe('QuotationForm', () => {
  const renderForm = (path = '/dashboard/quotations/new') =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/dashboard/quotations/new" element={<QuotationForm />} />
          <Route path="/dashboard/quotations/:id/edit" element={<QuotationForm />} />
        </Routes>
      </MemoryRouter>
    )

  it('renders New Quotation heading for /new route', () => {
    renderForm()
    expect(screen.getByText(/new quotation/i)).toBeInTheDocument()
  })

  it('renders customer dropdown', async () => {
    renderForm()
    expect(await screen.findByLabelText(/customer/i)).toBeInTheDocument()
  })

  it('renders valid until date field', () => {
    renderForm()
    expect(screen.getByText(/valid until/i)).toBeInTheDocument()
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

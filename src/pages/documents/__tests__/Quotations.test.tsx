import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Quotations } from '../Quotations'

vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermission: () => true }),
}))

vi.mock('@/services/documentService', () => ({
  documentService: {
    getQuotationList: vi.fn().mockResolvedValue({
      data: [
        {
          id: 'q-1',
          quote_number: 'QT-202603-0001',
          status: 'accepted',
          total: 250.00,
          valid_until: '2026-04-01',
          created_at: '2026-03-09T10:00:00Z',
          customers: { name: 'Bob Builder' },
          profiles: { full_name: 'Admin User' },
          quotation_items: [{ id: 'qi-1' }, { id: 'qi-2' }],
          converted_sale_id: null,
        },
      ],
      total: 1,
    }),
    updateQuotationStatus: vi.fn().mockResolvedValue(undefined),
    deleteQuotation: vi.fn().mockResolvedValue(undefined),
    convertQuotationToSale: vi.fn().mockResolvedValue({ saleId: 's-1', invoiceNumber: 'INV-202603-0001' }),
  },
}))

vi.mock('@/services/warehouseService', () => ({
  warehouseService: {
    getAll: vi.fn().mockResolvedValue([{ id: 'w1', name: 'Main Store', is_active: true }]),
  },
}))

describe('Quotations', () => {
  it('renders page title', () => {
    render(<MemoryRouter><Quotations /></MemoryRouter>)
    expect(screen.getByRole('heading', { name: /quotations/i })).toBeInTheDocument()
  })

  it('shows quote number in table after load', async () => {
    render(<MemoryRouter><Quotations /></MemoryRouter>)
    expect(await screen.findByText('QT-202603-0001')).toBeInTheDocument()
  })

  it('shows customer name', async () => {
    render(<MemoryRouter><Quotations /></MemoryRouter>)
    expect(await screen.findByText('Bob Builder')).toBeInTheDocument()
  })

  it('shows total amount', async () => {
    render(<MemoryRouter><Quotations /></MemoryRouter>)
    expect(await screen.findByText('£250.00')).toBeInTheDocument()
  })

  it('shows accepted status badge', async () => {
    render(<MemoryRouter><Quotations /></MemoryRouter>)
    expect(await screen.findByText(/accepted/i)).toBeInTheDocument()
  })

  it('shows New Quotation link', () => {
    render(<MemoryRouter><Quotations /></MemoryRouter>)
    expect(screen.getByRole('link', { name: /new quotation/i })).toBeInTheDocument()
  })

  it('shows Convert button for accepted quotation', async () => {
    render(<MemoryRouter><Quotations /></MemoryRouter>)
    expect(await screen.findByRole('button', { name: /convert/i })).toBeInTheDocument()
  })
})

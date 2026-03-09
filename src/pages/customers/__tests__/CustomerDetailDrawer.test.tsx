import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { CustomerDetailDrawer } from '../CustomerDetailDrawer'

vi.mock('@/services/customerService', () => ({
  customerService: {
    update: vi.fn().mockResolvedValue(undefined),
    getPurchaseHistory: vi.fn().mockResolvedValue({
      sales: [
        { id: 's1', invoice_number: 'INV-202603-0001', total: 99.99, status: 'completed', created_at: '2026-03-08T10:00:00Z', item_count: 3 },
      ],
      totalSpent: 99.99,
      orderCount: 1,
    }),
    getCustomerCreditNotes: vi.fn().mockResolvedValue([
      { id: 'cn1', cn_number: 'CN-202603-0001', amount: 20, reason: 'Refund', status: 'issued', created_at: '2026-03-09T10:00:00Z' },
    ]),
  },
}))

const mockCustomer = {
  id: 'c-1',
  name: 'Alice Smith',
  email: 'alice@example.com',
  phone: '07700900000',
  address: '1 Main St, London',
  notes: 'VIP customer',
  is_active: true,
  created_at: '2026-03-01T00:00:00Z',
  updated_at: '2026-03-01T00:00:00Z',
  totalOrders: 5,
  totalSpent: 320.50,
  lastPurchaseDate: '2026-03-08T14:00:00Z',
}

describe('CustomerDetailDrawer', () => {
  const onClose = vi.fn()
  const onUpdated = vi.fn()

  it('does not render when customer is null', () => {
    render(<MemoryRouter><CustomerDetailDrawer customer={null} onClose={onClose} onUpdated={onUpdated} /></MemoryRouter>)
    expect(screen.queryByText('Alice Smith')).not.toBeInTheDocument()
  })

  it('renders customer name when open', () => {
    render(<MemoryRouter><CustomerDetailDrawer customer={mockCustomer} onClose={onClose} onUpdated={onUpdated} /></MemoryRouter>)
    expect(screen.getByText('Alice Smith')).toBeInTheDocument()
  })

  it('shows Profile tab by default', () => {
    render(<MemoryRouter><CustomerDetailDrawer customer={mockCustomer} onClose={onClose} onUpdated={onUpdated} /></MemoryRouter>)
    expect(screen.getByRole('tab', { name: /profile/i })).toBeInTheDocument()
  })

  it('shows Purchase History tab', async () => {
    render(<MemoryRouter><CustomerDetailDrawer customer={mockCustomer} onClose={onClose} onUpdated={onUpdated} /></MemoryRouter>)
    fireEvent.click(screen.getByRole('tab', { name: /purchase history/i }))
    expect(await screen.findByText('INV-202603-0001')).toBeInTheDocument()
  })

  it('shows credit notes tab and loads data', async () => {
    render(<MemoryRouter><CustomerDetailDrawer customer={mockCustomer} onClose={onClose} onUpdated={onUpdated} /></MemoryRouter>)
    fireEvent.click(screen.getByRole('tab', { name: /credit notes/i }))
    expect(await screen.findByText('CN-202603-0001')).toBeInTheDocument()
  })

  it('calls onClose when close button clicked', () => {
    render(<MemoryRouter><CustomerDetailDrawer customer={mockCustomer} onClose={onClose} onUpdated={onUpdated} /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /close/i }))
    expect(onClose).toHaveBeenCalled()
  })
})

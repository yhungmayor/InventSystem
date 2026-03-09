import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { CustomerFormModal } from '../CustomerFormModal'

vi.mock('@/services/customerService', () => ({
  customerService: {
    create: vi.fn().mockResolvedValue({ id: 'c-1', name: 'New Customer' }),
    update: vi.fn().mockResolvedValue(undefined),
  },
}))

const mockCustomer = {
  id: 'c-1',
  name: 'Alice Smith',
  email: 'alice@example.com',
  phone: '07700900000',
  address: '1 Main St',
  notes: 'VIP customer',
  is_active: true,
  created_at: '2026-03-01T00:00:00Z',
  updated_at: '2026-03-01T00:00:00Z',
}

describe('CustomerFormModal', () => {
  const onClose = vi.fn()
  const onSaved = vi.fn()

  beforeEach(() => vi.clearAllMocks())

  it('renders Add Customer title when no customer prop', () => {
    render(<CustomerFormModal isOpen={true} onClose={onClose} onSaved={onSaved} />)
    expect(screen.getByText(/add customer/i)).toBeInTheDocument()
  })

  it('renders Edit Customer title when customer prop is provided', () => {
    render(<CustomerFormModal isOpen={true} onClose={onClose} onSaved={onSaved} customer={mockCustomer} />)
    expect(screen.getByText(/edit customer/i)).toBeInTheDocument()
  })

  it('pre-fills name field when editing', () => {
    render(<CustomerFormModal isOpen={true} onClose={onClose} onSaved={onSaved} customer={mockCustomer} />)
    const nameInput = screen.getByDisplayValue('Alice Smith')
    expect(nameInput).toBeInTheDocument()
  })

  it('pre-fills email field when editing', () => {
    render(<CustomerFormModal isOpen={true} onClose={onClose} onSaved={onSaved} customer={mockCustomer} />)
    expect(screen.getByDisplayValue('alice@example.com')).toBeInTheDocument()
  })

  it('shows name validation error on empty submit', async () => {
    render(<CustomerFormModal isOpen={true} onClose={onClose} onSaved={onSaved} />)
    fireEvent.click(screen.getByRole('button', { name: /save/i }))
    expect(await screen.findByText(/at least 2 characters/i)).toBeInTheDocument()
  })

  it('does not render when isOpen is false', () => {
    render(<CustomerFormModal isOpen={false} onClose={onClose} onSaved={onSaved} />)
    expect(screen.queryByText(/customer/i)).not.toBeInTheDocument()
  })
})

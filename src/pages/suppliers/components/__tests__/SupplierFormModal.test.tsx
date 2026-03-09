import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { SupplierFormModal } from '../SupplierFormModal'

vi.mock('@/services/supplierService', () => ({
  supplierService: {
    create: vi.fn().mockResolvedValue({ id: 's-new' }),
    update: vi.fn().mockResolvedValue(undefined),
  },
}))

vi.mock('react-hot-toast', () => ({
  default: { success: vi.fn(), error: vi.fn() },
}))

const onClose  = vi.fn()
const onSaved  = vi.fn()

describe('SupplierFormModal', () => {
  beforeEach(() => vi.clearAllMocks())

  it('renders Create mode with empty fields', () => {
    render(
      <SupplierFormModal isOpen={true} onClose={onClose} onSaved={onSaved} />
    )
    expect(screen.getByRole('dialog')).toBeDefined()
    expect(screen.getByPlaceholderText(/e\.g\. Acme/i)).toBeDefined()
  })

  it('renders Edit mode with pre-filled fields', () => {
    render(
      <SupplierFormModal
        isOpen={true}
        onClose={onClose}
        onSaved={onSaved}
        supplier={{
          id: 's-1', name: 'Acme Corp', contact_person: 'Bob', email: 'bob@acme.com',
          phone: '123', address: '1 Main St', notes: 'Good supplier',
          is_active: true, created_at: '2026-01-01T00:00:00Z',
        }}
      />
    )
    expect((screen.getByPlaceholderText(/e\.g\. Acme/i) as HTMLInputElement).value).toBe('Acme Corp')
  })

  it('calls create on submit in create mode', async () => {
    const { supplierService } = await import('@/services/supplierService')
    render(
      <SupplierFormModal isOpen={true} onClose={onClose} onSaved={onSaved} />
    )
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. Acme/i), { target: { value: 'New Corp' } })
    fireEvent.click(screen.getByRole('button', { name: /create supplier/i }))
    await waitFor(() => {
      expect(supplierService.create).toHaveBeenCalledWith(expect.objectContaining({ name: 'New Corp' }))
      expect(onSaved).toHaveBeenCalled()
    })
  })

  it('calls update on submit in edit mode', async () => {
    const { supplierService } = await import('@/services/supplierService')
    render(
      <SupplierFormModal
        isOpen={true}
        onClose={onClose}
        onSaved={onSaved}
        supplier={{
          id: 's-1', name: 'Old Name', contact_person: null, email: null,
          phone: null, address: null, notes: null,
          is_active: true, created_at: '2026-01-01T00:00:00Z',
        }}
      />
    )
    const nameInput = screen.getByPlaceholderText(/e\.g\. Acme/i) as HTMLInputElement
    fireEvent.change(nameInput, { target: { value: 'Updated Name' } })
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }))
    await waitFor(() => {
      expect(supplierService.update).toHaveBeenCalledWith('s-1', expect.objectContaining({ name: 'Updated Name' }))
      expect(onSaved).toHaveBeenCalled()
    })
  })

  it('shows validation error when name is too short', async () => {
    render(
      <SupplierFormModal isOpen={true} onClose={onClose} onSaved={onSaved} />
    )
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. Acme/i), { target: { value: 'X' } })
    fireEvent.click(screen.getByRole('button', { name: /create supplier/i }))
    await waitFor(() => {
      expect(screen.getByText(/at least 2 characters/i)).toBeDefined()
    })
  })

  it('does not render when isOpen is false', () => {
    render(
      <SupplierFormModal isOpen={false} onClose={onClose} onSaved={onSaved} />
    )
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

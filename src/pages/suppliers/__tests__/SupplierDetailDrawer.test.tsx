import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { SupplierDetailDrawer } from '../SupplierDetailDrawer'

const mockSupplier = {
  id: 's-1', name: 'Acme Corp', contact_person: 'Bob Smith', email: 'bob@acme.com',
  phone: '123-456', address: '1 Main St', notes: 'Good supplier',
  is_active: true, created_at: '2026-01-01T00:00:00Z',
  totalPOs: 3, totalValue: 1500, lastOrderDate: '2026-02-01T00:00:00Z',
}

vi.mock('@/services/supplierService', () => ({
  supplierService: {
    update: vi.fn().mockResolvedValue(undefined),
    getPurchaseOrders: vi.fn().mockResolvedValue([
      { id: 'po-1', po_number: 'PO-202601-0001', created_at: '2026-01-10T00:00:00Z', status: 'received', total: 500, expected_date: null },
    ]),
    getBatchesSupplied: vi.fn().mockResolvedValue([
      { id: 'b-1', batch_number: 'LOT-001', variant_sku: 'SKU-001', product_name: 'Widget A', warehouse_name: 'Main Store', quantity_received: 100, quantity_remaining: 80, cost_per_unit: 5, received_at: '2026-01-10T00:00:00Z', expiry_date: null },
    ]),
  },
}))

vi.mock('react-hot-toast', () => ({
  default: { success: vi.fn(), error: vi.fn() },
}))

const onClose   = vi.fn()
const onUpdated = vi.fn()

describe('SupplierDetailDrawer', () => {
  beforeEach(() => vi.clearAllMocks())

  it('does not render when isOpen is false', () => {
    render(
      <SupplierDetailDrawer
        supplier={mockSupplier}
        isOpen={false}
        onClose={onClose}
        onUpdated={onUpdated}
      />
    )
    // Drawer should be off-screen (translate-x-full), content still in DOM but hidden
    const panel = screen.queryByText(/supplier profile/i)
    // either not present or not visible — either is acceptable
    expect(panel).toBeNull()
  })

  it('renders supplier name in header when open', async () => {
    render(
      <SupplierDetailDrawer
        supplier={mockSupplier}
        isOpen={true}
        onClose={onClose}
        onUpdated={onUpdated}
      />
    )
    await waitFor(() => {
      expect(screen.getByText('Acme Corp')).toBeDefined()
    })
  })

  it('renders Profile tab with supplier fields', async () => {
    render(
      <SupplierDetailDrawer
        supplier={mockSupplier}
        isOpen={true}
        onClose={onClose}
        onUpdated={onUpdated}
      />
    )
    await waitFor(() => {
      // Profile tab is active by default
      expect(screen.getByText(/supplier profile/i)).toBeDefined()
    })
  })

  it('calls supplierService.update on Profile save', async () => {
    const { supplierService } = await import('@/services/supplierService')
    render(
      <SupplierDetailDrawer
        supplier={mockSupplier}
        isOpen={true}
        onClose={onClose}
        onUpdated={onUpdated}
      />
    )
    await waitFor(() => screen.getByText(/supplier profile/i))

    const saveBtn = screen.getByRole('button', { name: /save profile/i })
    fireEvent.click(saveBtn)

    await waitFor(() => {
      expect(supplierService.update).toHaveBeenCalledWith('s-1', expect.objectContaining({ name: 'Acme Corp' }))
    })
  })

  it('loads POs when Purchase Orders tab is clicked', async () => {
    const { supplierService } = await import('@/services/supplierService')
    render(
      <SupplierDetailDrawer
        supplier={mockSupplier}
        isOpen={true}
        onClose={onClose}
        onUpdated={onUpdated}
      />
    )
    await waitFor(() => screen.getByText('Acme Corp'))

    fireEvent.click(screen.getByRole('button', { name: /purchase orders/i }))
    await waitFor(() => {
      expect(supplierService.getPurchaseOrders).toHaveBeenCalledWith('s-1')
      expect(screen.getByText('PO-202601-0001')).toBeDefined()
    })
  })

  it('loads batches when Batches Supplied tab is clicked', async () => {
    const { supplierService } = await import('@/services/supplierService')
    render(
      <SupplierDetailDrawer
        supplier={mockSupplier}
        isOpen={true}
        onClose={onClose}
        onUpdated={onUpdated}
      />
    )
    await waitFor(() => screen.getByText('Acme Corp'))

    fireEvent.click(screen.getByRole('button', { name: /batches supplied/i }))
    await waitFor(() => {
      expect(supplierService.getBatchesSupplied).toHaveBeenCalledWith('s-1')
      expect(screen.getByText('LOT-001')).toBeDefined()
      expect(screen.getByText('Widget A')).toBeDefined()
    })
  })

  it('calls onClose when the close button is clicked', async () => {
    render(
      <SupplierDetailDrawer
        supplier={mockSupplier}
        isOpen={true}
        onClose={onClose}
        onUpdated={onUpdated}
      />
    )
    await waitFor(() => screen.getByText('Acme Corp'))
    fireEvent.click(screen.getByRole('button', { name: /close/i }))
    expect(onClose).toHaveBeenCalled()
  })
})

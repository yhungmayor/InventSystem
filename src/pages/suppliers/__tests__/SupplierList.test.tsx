import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { SupplierList } from '../SupplierList'

vi.mock('@/services/supplierService', () => ({
  supplierService: {
    getList: vi.fn().mockResolvedValue({
      data: [
        {
          id: 's-1', name: 'Acme Corp', contact_person: 'Bob', email: 'bob@acme.com',
          phone: '123', address: '1 Main', notes: null,
          is_active: true, created_at: '2026-01-01T00:00:00Z',
          totalPOs: 5, totalValue: 2500, lastOrderDate: '2026-02-01T00:00:00Z',
        },
        {
          id: 's-2', name: 'Best Supply', contact_person: null, email: null,
          phone: null, address: null, notes: null,
          is_active: true, created_at: '2026-02-15T00:00:00Z',
          totalPOs: 2, totalValue: 800, lastOrderDate: '2026-02-10T00:00:00Z',
        },
      ],
      total: 2,
    }),
    getListStats: vi.fn().mockResolvedValue({ totalActive: 2, newThisMonth: 1 }),
    updateField:  vi.fn().mockResolvedValue(undefined),
    toggleActive: vi.fn().mockResolvedValue(undefined),
  },
}))

const mockAuthState = { profile: { tenant_id: 'tenant-1', currency: 'GBP' }, session: { user: { id: 'user-1' } }, tenant: { currency: 'GBP' } }
vi.mock('@/stores/authStore', () => ({
  useAuthStore: Object.assign(
    (selector: (s: any) => any) => selector(mockAuthState),
    { getState: () => mockAuthState }
  ),
}))

vi.mock('react-hot-toast', () => ({
  default: { success: vi.fn(), error: vi.fn() },
}))

function Wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return (
    <QueryClientProvider client={client}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  )
}

describe('SupplierList', () => {
  beforeEach(() => vi.clearAllMocks())

  it('renders the page heading', async () => {
    render(<SupplierList />, { wrapper: Wrapper })
    await waitFor(() => {
      expect(screen.getByText(/suppliers/i)).toBeDefined()
    })
  })

  it('shows summary cards with stats', async () => {
    render(<SupplierList />, { wrapper: Wrapper })
    await waitFor(() => {
      expect(screen.getByText('Total Active')).toBeDefined()    // card label
      expect(screen.getByText('New This Month')).toBeDefined()  // card label
      expect(screen.getByText('Top Supplier')).toBeDefined()    // card label
      expect(screen.getAllByText('Acme Corp').length).toBeGreaterThan(0)  // top supplier
    })
  })

  it('renders supplier names in the table', async () => {
    render(<SupplierList />, { wrapper: Wrapper })
    await waitFor(() => {
      // 'Acme Corp' appears in both top-supplier card and table — check at least one exists
      expect(screen.getAllByText('Acme Corp').length).toBeGreaterThan(0)
      expect(screen.getByText('Best Supply')).toBeDefined()
    })
  })

  it('opens the SupplierFormModal when Add Supplier is clicked', async () => {
    render(<SupplierList />, { wrapper: Wrapper })
    await waitFor(() => screen.getAllByText('Acme Corp'))
    fireEvent.click(screen.getByRole('button', { name: /add supplier/i }))
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeDefined()
    })
  })

  it('opens the drawer when a supplier name is clicked', async () => {
    render(<SupplierList />, { wrapper: Wrapper })
    // Wait for table to load, then click the table cell span (last occurrence)
    await waitFor(() => screen.getAllByText('Acme Corp'))
    const spans = screen.getAllByText('Acme Corp')
    // The <span> in the table is the clickable one (cursor-pointer class)
    const tableSpan = spans.find(el => el.tagName === 'SPAN') ?? spans[0]
    fireEvent.click(tableSpan)
    await waitFor(() => {
      expect(screen.getByText(/supplier profile/i)).toBeDefined()
    })
  })

  it('calls updateField when an editable cell (contact) is edited and blurred', async () => {
    const { supplierService } = await import('@/services/supplierService')
    render(<SupplierList />, { wrapper: Wrapper })
    await waitFor(() => screen.getAllByText('Acme Corp'))

    // Click the contact cell to enter edit mode
    fireEvent.click(screen.getByText('Bob'))
    const input = screen.getByDisplayValue('Bob')
    fireEvent.change(input, { target: { value: 'Bob Updated' } })
    fireEvent.blur(input)

    await waitFor(() => {
      expect(supplierService.updateField).toHaveBeenCalledWith('s-1', 'contact_person', 'Bob Updated')
    })
  })
})

import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { CustomerList } from '../CustomerList'

vi.mock('@/services/customerService', () => ({
  customerService: {
    getList: vi.fn().mockResolvedValue({
      data: [
        {
          id: 'c-1',
          name: 'Alice Smith',
          email: 'alice@example.com',
          phone: '07700900000',
          is_active: true,
          created_at: '2026-03-01T00:00:00Z',
        },
      ],
      total: 1,
    }),
    getListStats: vi.fn().mockResolvedValue({ totalActive: 12, newThisMonth: 3 }),
    getBatchSalesStats: vi.fn().mockResolvedValue({
      'c-1': { count: 5, total: 320.50, lastDate: '2026-03-08T14:00:00Z' },
    }),
    updateField: vi.fn().mockResolvedValue(undefined),
    setActive: vi.fn().mockResolvedValue(undefined),
  },
}))

const mockAuthState = { profile: { tenant_id: 'tenant-1', currency: 'GBP' }, session: { user: { id: 'user-1' } }, tenant: { currency: 'GBP' } }
vi.mock('@/stores/authStore', () => ({
  useAuthStore: Object.assign(
    (selector: (s: any) => any) => selector(mockAuthState),
    { getState: () => mockAuthState }
  ),
}))

function makeClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } })
}

function Wrapper({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={makeClient()}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  )
}

describe('CustomerList', () => {
  it('renders page title', () => {
    render(<CustomerList />, { wrapper: Wrapper })
    expect(screen.getByText(/customers/i)).toBeInTheDocument()
  })

  it('shows customer name after load', async () => {
    render(<CustomerList />, { wrapper: Wrapper })
    const matches = await screen.findAllByText('Alice Smith')
    expect(matches.length).toBeGreaterThan(0)
  })

  it('shows customer email', async () => {
    render(<CustomerList />, { wrapper: Wrapper })
    expect(await screen.findByText('alice@example.com')).toBeInTheDocument()
  })

  it('shows total orders from batch stats', async () => {
    render(<CustomerList />, { wrapper: Wrapper })
    expect(await screen.findByText('5')).toBeInTheDocument()
  })

  it('shows total spent from batch stats', async () => {
    render(<CustomerList />, { wrapper: Wrapper })
    expect(await screen.findByText('£320.50')).toBeInTheDocument()
  })

  it('shows summary card Total Active count', async () => {
    render(<CustomerList />, { wrapper: Wrapper })
    expect(await screen.findByText('12')).toBeInTheDocument()
  })

  it('shows Add Customer button', () => {
    render(<CustomerList />, { wrapper: Wrapper })
    expect(screen.getByRole('button', { name: /add customer/i })).toBeInTheDocument()
  })

  it('opens add modal when Add Customer is clicked', () => {
    render(<CustomerList />, { wrapper: Wrapper })
    fireEvent.click(screen.getByRole('button', { name: /add customer/i }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })
})

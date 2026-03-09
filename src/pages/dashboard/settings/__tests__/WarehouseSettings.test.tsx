import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/services/warehouseService', () => ({
  warehouseService: {
    getAll: vi.fn().mockResolvedValue([
      { id: '1', name: 'Main Warehouse', address: '123 High St', is_default: true, is_active: true },
    ]),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    hasStock: vi.fn().mockResolvedValue(false),
    setActive: vi.fn(),
  },
}))

vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermission: () => true }),
}))

const mockAuthState = { profile: { tenant_id: 'tenant-1', currency: 'GBP' }, session: { user: { id: 'user-1' } }, tenant: { currency: 'GBP' } }
vi.mock('@/stores/authStore', () => ({
  useAuthStore: Object.assign(
    (selector: (s: any) => any) => selector(mockAuthState),
    { getState: () => mockAuthState }
  ),
}))

import WarehouseSettings from '../WarehouseSettings'

function Wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return (
    <QueryClientProvider client={client}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  )
}

describe('WarehouseSettings', () => {
  it('renders heading', () => {
    render(<WarehouseSettings />, { wrapper: Wrapper })
    expect(screen.getByText('Warehouse Management')).toBeInTheDocument()
  })

  it('renders Add Warehouse button', () => {
    render(<WarehouseSettings />, { wrapper: Wrapper })
    expect(screen.getByText(/add warehouse/i)).toBeInTheDocument()
  })
})

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { CustomerSelectModal } from '../CustomerSelectModal'

vi.mock('../../../../services/customerService', () => ({
  customerService: {
    getList: vi.fn().mockResolvedValue({
      data: [
        { id: 'c1', name: 'Alice Smith', email: 'alice@example.com', phone: '123', is_active: true },
        { id: 'c2', name: 'Bob Jones', email: null, phone: '456', is_active: true },
      ],
      total: 2,
    }),
    getById: vi.fn().mockResolvedValue({
      id: 'c1', name: 'Alice Smith', email: 'alice@example.com', phone: '123',
    }),
  },
}))

vi.mock('../../../../hooks/useDebounce', () => ({
  useDebounce: (value: string) => value,
}))

vi.mock('../../../../stores/authStore', () => {
  const storeMock = vi.fn(() => ({}))
  ;(storeMock as any).getState = () => ({ session: { user: { id: 'u1' } }, profile: { tenant_id: 't1' } })
  return { useAuthStore: storeMock }
})

describe('CustomerSelectModal', () => {
  const onClose = vi.fn()
  const onSelect = vi.fn()
  const onClear = vi.fn()

  beforeEach(() => vi.clearAllMocks())

  it('renders search input when open', async () => {
    render(
      <CustomerSelectModal
        isOpen={true}
        onClose={onClose}
        onSelect={onSelect}
        onClear={onClear}
        selectedCustomerId={null}
      />
    )
    expect(screen.getByPlaceholderText(/search by name/i)).toBeInTheDocument()
  })

  it('displays customers from search results', async () => {
    render(
      <CustomerSelectModal
        isOpen={true}
        onClose={onClose}
        onSelect={onSelect}
        onClear={onClear}
        selectedCustomerId={null}
      />
    )
    expect(await screen.findByText('Alice Smith')).toBeInTheDocument()
    expect(await screen.findByText('Bob Jones')).toBeInTheDocument()
  })

  it('calls onSelect and onClose when a customer is clicked', async () => {
    render(
      <CustomerSelectModal
        isOpen={true}
        onClose={onClose}
        onSelect={onSelect}
        onClear={onClear}
        selectedCustomerId={null}
      />
    )
    const aliceBtn = await screen.findByText('Alice Smith')
    fireEvent.click(aliceBtn)
    expect(onSelect).toHaveBeenCalledWith('c1', 'Alice Smith')
    expect(onClose).toHaveBeenCalled()
  })

  it('shows selected customer banner and remove button', async () => {
    render(
      <CustomerSelectModal
        isOpen={true}
        onClose={onClose}
        onSelect={onSelect}
        onClear={onClear}
        selectedCustomerId="c1"
      />
    )
    // Wait for getById to resolve and show the banner
    await waitFor(() => {
      // Banner renders name in green-800 text; results list also shows it — use getAllBy
      const matches = screen.getAllByText('Alice Smith')
      expect(matches.length).toBeGreaterThanOrEqual(2) // banner + result list
    })
    const removeBtn = screen.getByRole('button', { name: /remove/i })
    fireEvent.click(removeBtn)
    expect(onClear).toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })

  it('does not render when closed', () => {
    render(
      <CustomerSelectModal
        isOpen={false}
        onClose={onClose}
        onSelect={onSelect}
        onClear={onClear}
        selectedCustomerId={null}
      />
    )
    expect(screen.queryByPlaceholderText(/search by name/i)).not.toBeInTheDocument()
  })
})

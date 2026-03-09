import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { PaymentPanel } from '../PaymentPanel'

const mockStore = {
  grandTotal: 10.80,
  totalPaid: 0,
  remaining: 10.80,
  change: 0,
  paymentRows: [],
  customerId: null,
  cartItems: [{ variantId: 'v1', productName: 'Milk', quantity: 1, price: 10.80, discount: 0 }],
  addPaymentRow: vi.fn(),
  removePaymentRow: vi.fn(),
  updatePaymentRow: vi.fn(),
}

vi.mock('../../../../stores/salesStore', () => ({
  useSalesStore: (selector: (s: typeof mockStore) => unknown) => selector(mockStore),
}))

vi.mock('../../../../components/common/PermissionGate', () => ({
  PermissionGate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}))

describe('PaymentPanel', () => {
  beforeEach(() => vi.clearAllMocks())

  it('renders grand total', () => {
    render(<PaymentPanel onCompleteSale={vi.fn()} isSubmitting={false} />)
    expect(screen.getByText('£10.80')).toBeInTheDocument()
  })

  it('shows 4 payment method buttons', () => {
    render(<PaymentPanel onCompleteSale={vi.fn()} isSubmitting={false} />)
    expect(screen.getByRole('button', { name: /cash/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /card/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /mobile/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /store credit/i })).toBeInTheDocument()
  })

  it('calls addPaymentRow when a method button is clicked', () => {
    render(<PaymentPanel onCompleteSale={vi.fn()} isSubmitting={false} />)
    fireEvent.click(screen.getByRole('button', { name: /cash/i }))
    expect(mockStore.addPaymentRow).toHaveBeenCalledWith(expect.objectContaining({
      method: 'cash',
      amount: 10.80,
    }))
  })

  it('disables Complete Sale when remaining > 0', () => {
    render(<PaymentPanel onCompleteSale={vi.fn()} isSubmitting={false} />)
    const completeBtn = screen.getByRole('button', { name: /complete sale/i })
    expect(completeBtn).toBeDisabled()
  })
})

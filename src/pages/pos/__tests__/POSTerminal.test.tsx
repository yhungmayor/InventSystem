import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { POSTerminal } from '../POSTerminal'

vi.mock('../components/ProductSearch', () => ({
  ProductSearch: () => <div data-testid="product-search" />,
}))
vi.mock('../components/CartPanel', () => ({
  CartPanel: ({ onDiscountClick, onAddCustomerClick }: { onDiscountClick: () => void; onAddCustomerClick: () => void }) => (
    <div data-testid="cart-panel">
      <button onClick={onDiscountClick}>Cart Discount</button>
      <button onClick={onAddCustomerClick}>Add Customer</button>
    </div>
  ),
}))
vi.mock('../components/PaymentPanel', () => ({
  PaymentPanel: ({ onCompleteSale }: { onCompleteSale: () => void }) => (
    <div data-testid="payment-panel">
      <button onClick={onCompleteSale}>Complete</button>
    </div>
  ),
}))
vi.mock('../components/ReceiptModal', () => ({
  ReceiptModal: () => <div data-testid="receipt-modal" />,
}))
vi.mock('../components/CustomerSelectModal', () => ({
  CustomerSelectModal: ({ isOpen }: { isOpen: boolean }) =>
    isOpen ? <div data-testid="customer-select-modal" /> : null,
}))

vi.mock('../../../stores/salesStore', () => ({
  useSalesStore: vi.fn((selector) => selector({
    cartItems: [],
    grandTotal: 0,
    subtotal: 0,
    cartDiscount: 0,
    taxAmount: 0,
    taxRate: 0,
    customerId: null,
    paymentRows: [],
    totalPaid: 0,
    remaining: 0,
    change: 0,
    clearCart: vi.fn(),
    applyCartDiscount: vi.fn(),
    addItem: vi.fn(),
    setCustomer: vi.fn(),
  })),
}))

vi.mock('../../../services/salesService', () => ({
  salesService: {
    completeSale: vi.fn().mockResolvedValue({ id: 's1', invoice_number: 'INV-202603-0001' }),
  },
}))

vi.mock('../../../stores/authStore', () => {
  const storeState = {
    profile: { full_name: 'Jane Cashier', tenant_id: 't1' },
    session: { user: { id: 'u1' } }, isLoading: false, isSubmitting: false, error: null,
    signupEmail: null, isAuthenticated: true, isEmailVerified: true,
    userPermissions: ['pos.create_sale', 'pos.apply_discount', 'products.view', 'inventory.view'],
    login: vi.fn(), signup: vi.fn(), logout: vi.fn(),
    refreshProfile: vi.fn(), clearError: vi.fn(), reset: vi.fn(), handleAuthEvent: vi.fn(),
  }
  const storeMock = vi.fn((selector?: (s: typeof storeState) => unknown) =>
    selector ? selector(storeState) : storeState
  )
  ;(storeMock as any).getState = () => ({ tenant: { currency: 'GBP' }, profile: { tenant_id: 't1' } })
  return { useAuthStore: storeMock }
})

vi.mock('../../../services/warehouseService', () => ({
  warehouseService: {
    getAll: vi.fn().mockResolvedValue([
      { id: 'wh1', name: 'Main Store', is_active: true, is_default: true },
    ]),
    getAccessible: vi.fn().mockResolvedValue([
      { id: 'wh1', name: 'Main Store', is_active: true, is_default: true },
    ]),
  },
}))

function renderPOS() {
  return render(
    <MemoryRouter>
      <POSTerminal />
    </MemoryRouter>
  )
}

describe('POSTerminal', () => {
  beforeEach(() => vi.clearAllMocks())

  it('renders all 3 panels', () => {
    renderPOS()
    expect(screen.getByTestId('product-search')).toBeInTheDocument()
    expect(screen.getByTestId('cart-panel')).toBeInTheDocument()
    expect(screen.getByTestId('payment-panel')).toBeInTheDocument()
  })

  it('has exit POS link', () => {
    renderPOS()
    expect(screen.getByRole('link', { name: /exit pos/i })).toBeInTheDocument()
  })

  it('shows discount modal when cart discount button clicked', () => {
    renderPOS()
    fireEvent.click(screen.getByText('Cart Discount'))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('opens customer select modal when Add Customer clicked', () => {
    renderPOS()
    fireEvent.click(screen.getByText('Add Customer'))
    expect(screen.getByTestId('customer-select-modal')).toBeInTheDocument()
  })
})

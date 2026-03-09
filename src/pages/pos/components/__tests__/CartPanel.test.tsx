import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { CartPanel } from '../CartPanel'

const mockStore = {
  cartItems: [
    {
      id: 'local-1',
      variantId: 'v1',
      productId: 'p1',
      productName: 'Milk',
      variantSku: 'MILK-2L',
      variantLabel: 'Default',
      price: 1.99,
      quantity: 2,
      discount: 0,
      maxStock: 20,
    },
  ],
  subtotal: 3.98,
  grandTotal: 3.98,
  taxAmount: 0,
  cartDiscount: 0,
  customerId: null,
  updateQty: vi.fn(),
  removeItem: vi.fn(),
  clearCart: vi.fn(),
  updateItemDiscount: vi.fn(),
  setCustomer: vi.fn(),
  applyCartDiscount: vi.fn(),
}

vi.mock('../../../../stores/salesStore', () => ({
  useSalesStore: (selector: (s: typeof mockStore) => unknown) => selector(mockStore),
}))

describe('CartPanel', () => {
  beforeEach(() => vi.clearAllMocks())

  it('renders cart items', () => {
    render(<CartPanel onDiscountClick={vi.fn()} onAddCustomerClick={vi.fn()} />)
    expect(screen.getByText('Milk')).toBeInTheDocument()
    expect(screen.getByText('£1.99')).toBeInTheDocument()
  })

  it('shows empty state when no items', () => {
    mockStore.cartItems = []
    render(<CartPanel onDiscountClick={vi.fn()} onAddCustomerClick={vi.fn()} />)
    expect(screen.getByText(/cart is empty/i)).toBeInTheDocument()
    mockStore.cartItems = [{
      id: 'local-1', variantId: 'v1', productId: 'p1', productName: 'Milk',
      variantSku: 'MILK-2L', variantLabel: 'Default', price: 1.99,
      quantity: 2, discount: 0, maxStock: 20,
    }]
  })

  it('calls updateQty with incremented value on + button', () => {
    render(<CartPanel onDiscountClick={vi.fn()} onAddCustomerClick={vi.fn()} />)
    const plusBtn = screen.getByRole('button', { name: '+' })
    fireEvent.click(plusBtn)
    expect(mockStore.updateQty).toHaveBeenCalledWith('v1', 3)
  })

  it('calls removeItem when qty reaches 0 via - button', () => {
    mockStore.cartItems = [{
      id: 'local-1', variantId: 'v1', productId: 'p1', productName: 'Milk',
      variantSku: 'MILK-2L', variantLabel: 'Default', price: 1.99,
      quantity: 1, discount: 0, maxStock: 20,
    }]
    render(<CartPanel onDiscountClick={vi.fn()} onAddCustomerClick={vi.fn()} />)
    const minusBtn = screen.getByRole('button', { name: '-' })
    fireEvent.click(minusBtn)
    expect(mockStore.updateQty).toHaveBeenCalledWith('v1', 0)
  })
})

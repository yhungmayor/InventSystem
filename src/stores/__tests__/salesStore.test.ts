import { describe, it, expect, beforeEach, vi } from 'vitest'

// Mock salesService before importing store
vi.mock('../../services/salesService', () => ({
  salesService: {
    completeSale: vi.fn().mockResolvedValue({ id: 'sale-1', invoice_number: 'INV-202603-0001' }),
  },
}))

import { useSalesStore } from '../salesStore'

const store = () => useSalesStore.getState()

describe('salesStore — cart', () => {
  beforeEach(() => {
    useSalesStore.getState().reset()
  })

  it('starts with empty cart', () => {
    expect(store().cartItems).toHaveLength(0)
    expect(store().paymentRows).toHaveLength(0)
  })

  it('addItem adds a new item to cart', () => {
    store().addItem({
      id: 'local-1',
      variantId: 'v1',
      productId: 'p1',
      productName: 'Milk',
      variantSku: 'MILK-2L',
      variantLabel: 'Default',
      price: 1.99,
      quantity: 1,
      discount: 0,
      maxStock: 20,
    })
    expect(store().cartItems).toHaveLength(1)
    expect(store().cartItems[0].productName).toBe('Milk')
  })

  it('addItem increments quantity when same variantId already in cart', () => {
    const item = {
      id: 'local-1',
      variantId: 'v1',
      productId: 'p1',
      productName: 'Milk',
      variantSku: 'MILK-2L',
      variantLabel: 'Default',
      price: 1.99,
      quantity: 1,
      discount: 0,
      maxStock: 20,
    }
    store().addItem(item)
    store().addItem({ ...item, id: 'local-2' })
    expect(store().cartItems).toHaveLength(1)
    expect(store().cartItems[0].quantity).toBe(2)
  })

  it('addItem caps at maxStock', () => {
    const item = {
      id: 'local-1',
      variantId: 'v1',
      productId: 'p1',
      productName: 'Milk',
      variantSku: 'MILK-2L',
      variantLabel: 'Default',
      price: 1.99,
      quantity: 5,
      discount: 0,
      maxStock: 3,
    }
    store().addItem(item)
    expect(store().cartItems[0].quantity).toBe(3)
  })

  it('removeItem removes by variantId', () => {
    store().addItem({
      id: 'local-1', variantId: 'v1', productId: 'p1', productName: 'Milk',
      variantSku: 'MILK-2L', variantLabel: 'Default', price: 1.99,
      quantity: 1, discount: 0, maxStock: 20,
    })
    store().removeItem('v1')
    expect(store().cartItems).toHaveLength(0)
  })

  it('updateQty sets quantity (capped at maxStock)', () => {
    store().addItem({
      id: 'local-1', variantId: 'v1', productId: 'p1', productName: 'Milk',
      variantSku: 'MILK-2L', variantLabel: 'Default', price: 1.99,
      quantity: 1, discount: 0, maxStock: 5,
    })
    store().updateQty('v1', 10) // exceeds maxStock=5
    expect(store().cartItems[0].quantity).toBe(5)
    store().updateQty('v1', 0)  // below 1 → removes
    expect(store().cartItems).toHaveLength(0)
  })

  it('clearCart empties cart and payments', () => {
    store().addItem({
      id: 'local-1', variantId: 'v1', productId: 'p1', productName: 'Milk',
      variantSku: 'MILK-2L', variantLabel: 'Default', price: 1.99,
      quantity: 2, discount: 0, maxStock: 20,
    })
    store().clearCart()
    expect(store().cartItems).toHaveLength(0)
    expect(store().paymentRows).toHaveLength(0)
  })
})

describe('salesStore — computed totals', () => {
  beforeEach(() => {
    useSalesStore.getState().reset()
  })

  it('computes subtotal as sum of (price - item_discount) * qty', () => {
    store().addItem({
      id: 'local-1', variantId: 'v1', productId: 'p1', productName: 'Milk',
      variantSku: 'MILK-2L', variantLabel: 'Default', price: 2.00,
      quantity: 3, discount: 0.50, maxStock: 20,
    })
    // Each unit: price=2.00, discount=0.50 → net 1.50 × 3 = 4.50
    expect(store().subtotal).toBeCloseTo(4.50, 2)
  })

  it('computes grandTotal = subtotal - cartDiscount + tax', () => {
    store().addItem({
      id: 'local-1', variantId: 'v1', productId: 'p1', productName: 'Milk',
      variantSku: 'MILK-2L', variantLabel: 'Default', price: 10.00,
      quantity: 1, discount: 0, maxStock: 20,
    })
    store().applyCartDiscount(1.00)
    store().setTaxRate(0.20)
    // subtotal=10, cartDiscount=1, after discount=9, tax=9*0.20=1.80, total=10.80
    expect(store().grandTotal).toBeCloseTo(10.80, 2)
  })

  it('totalPaid sums all payment rows', () => {
    store().addPaymentRow({ id: 'p1', method: 'cash', amount: 5.00, reference: '' })
    store().addPaymentRow({ id: 'p2', method: 'card', amount: 5.80, reference: '' })
    expect(store().totalPaid).toBeCloseTo(10.80, 2)
  })
})


import { describe, it, expect } from 'vitest'
import {
  cartItemSchema,
  paymentRowSchema,
  completeSaleSchema,
  returnSchema,
  salesFiltersSchema,
} from '../validations'

describe('cartItemSchema', () => {
  it('accepts a valid cart item', () => {
    const result = cartItemSchema.safeParse({
      id: 'aaa00000-0000-4000-8000-000000000001',
      variantId: 'bbb00000-0000-4000-8000-000000000001',
      productId: 'ccc00000-0000-4000-8000-000000000001',
      productName: 'Milk',
      variantSku: 'MILK-2L',
      variantLabel: '2 Litre',
      price: 1.99,
      quantity: 3,
      discount: 0,
      maxStock: 50,
    })
    expect(result.success).toBe(true)
  })

  it('rejects quantity below 1', () => {
    const result = cartItemSchema.safeParse({
      id: 'aaa00000-0000-4000-8000-000000000001',
      variantId: 'bbb00000-0000-4000-8000-000000000001',
      productId: 'ccc00000-0000-4000-8000-000000000001',
      productName: 'Milk',
      variantSku: 'MILK-2L',
      variantLabel: '2 Litre',
      price: 1.99,
      quantity: 0,
      discount: 0,
      maxStock: 50,
    })
    expect(result.success).toBe(false)
  })
})

describe('paymentRowSchema', () => {
  it('accepts valid payment methods', () => {
    for (const method of ['cash', 'card', 'mobile_wallet', 'store_credit']) {
      const result = paymentRowSchema.safeParse({
        id: 'local-1',
        method,
        amount: 10.00,
        reference: '',
      })
      expect(result.success).toBe(true)
    }
  })

  it('rejects unknown payment method', () => {
    const result = paymentRowSchema.safeParse({
      id: 'local-1',
      method: 'bitcoin',
      amount: 10.00,
    })
    expect(result.success).toBe(false)
  })

  it('rejects negative amount', () => {
    const result = paymentRowSchema.safeParse({
      id: 'local-1',
      method: 'cash',
      amount: -5,
    })
    expect(result.success).toBe(false)
  })
})

describe('completeSaleSchema', () => {
  const validItem = {
    id: 'local-1',
    variantId: 'bbb00000-0000-4000-8000-000000000001',
    productId: 'ccc00000-0000-4000-8000-000000000001',
    productName: 'Milk',
    variantSku: 'MILK-2L',
    variantLabel: '2 Litre',
    price: 1.99,
    quantity: 1,
    discount: 0,
    maxStock: 50,
  }

  it('requires at least one item', () => {
    const result = completeSaleSchema.safeParse({
      warehouseId: 'ddd00000-0000-4000-8000-000000000001',
      items: [],
      payments: [{ id: 'p1', method: 'cash', amount: 1.99, reference: '' }],
      discountAmount: 0,
      taxAmount: 0,
      subtotal: 1.99,
      total: 1.99,
    })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0].message).toBe('Cart is empty')
  })

  it('accepts a valid complete sale payload', () => {
    const result = completeSaleSchema.safeParse({
      warehouseId: 'ddd00000-0000-4000-8000-000000000001',
      items: [validItem],
      payments: [{ id: 'p1', method: 'cash', amount: 1.99, reference: '' }],
      discountAmount: 0,
      taxAmount: 0,
      subtotal: 1.99,
      total: 1.99,
    })
    expect(result.success).toBe(true)
  })
})

describe('returnSchema', () => {
  it('requires reason', () => {
    const result = returnSchema.safeParse({
      saleId: 'eee00000-0000-4000-8000-000000000001',
      items: [{
        saleItemId: 'fff00000-0000-4000-8000-000000000001',
        variantId: 'bbb00000-0000-4000-8000-000000000001',
        quantity: 1,
        refundAmount: 1.99,
      }],
      reason: '',
      refundMethod: 'cash',
      totalRefund: 1.99,
    })
    expect(result.success).toBe(false)
  })
})

describe('salesFiltersSchema', () => {
  it('applies defaults for page and pageSize', () => {
    const result = salesFiltersSchema.parse({})
    expect(result.page).toBe(1)
    expect(result.pageSize).toBe(25)
  })
})

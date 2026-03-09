import { describe, it, expect } from 'vitest'
import {
  warehouseSchema,
  adjustStockSchema,
  transferStockSchema,
  receiveBatchSchema,
} from '../validations'

const UUID1 = '550e8400-e29b-41d4-a716-446655440001'

describe('warehouseSchema', () => {
  it('accepts valid warehouse', () => {
    const r = warehouseSchema.safeParse({ name: 'Main Warehouse', address: null, is_default: false, is_active: true })
    expect(r.success).toBe(true)
  })
  it('rejects empty name', () => {
    const r = warehouseSchema.safeParse({ name: '' })
    expect(r.success).toBe(false)
  })
})

describe('adjustStockSchema', () => {
  it('accepts Add adjustment', () => {
    const r = adjustStockSchema.safeParse({
      type: 'Add',
      quantity: 10,
      reason: 'Stock count',
      warehouse_id: '550e8400-e29b-41d4-a716-446655440001',
    })
    expect(r.success).toBe(true)
  })
  it('rejects quantity of 0', () => {
    const r = adjustStockSchema.safeParse({ type: 'Add', quantity: 0, reason: 'x', warehouse_id: '550e8400-e29b-41d4-a716-446655440001' })
    expect(r.success).toBe(false)
  })
})

describe('transferStockSchema', () => {
  it('accepts valid transfer', () => {
    const r = transferStockSchema.safeParse({
      source_warehouse_id: '550e8400-e29b-41d4-a716-446655440001',
      dest_warehouse_id: '550e8400-e29b-41d4-a716-446655440002',
      batch_id: null,
      quantity: 5,
      notes: null,
    })
    expect(r.success).toBe(true)
  })
  it('rejects same source and destination', () => {
    const r = transferStockSchema.safeParse({
      source_warehouse_id: UUID1,
      dest_warehouse_id: UUID1,
      batch_id: null,
      quantity: 5,
      notes: null,
    })
    expect(r.success).toBe(false)
  })
})

describe('receiveBatchSchema', () => {
  it('accepts valid batch receive', () => {
    const r = receiveBatchSchema.safeParse({
      variant_id: '550e8400-e29b-41d4-a716-446655440001',
      warehouse_id: '550e8400-e29b-41d4-a716-446655440002',
      supplier_id: null,
      batch_number: 'BATCH-001',
      quantity_received: 50,
      cost_per_unit: 5.99,
      manufactured_date: null,
      expiry_date: null,
      purchase_order_id: null,
    })
    expect(r.success).toBe(true)
  })
  it('rejects quantity_received of 0', () => {
    const r = receiveBatchSchema.safeParse({
      variant_id: '550e8400-e29b-41d4-a716-446655440001',
      warehouse_id: '550e8400-e29b-41d4-a716-446655440002',
      batch_number: 'BATCH-001',
      quantity_received: 0,
    })
    expect(r.success).toBe(false)
  })
})

import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/supabase', () => {
  const chain: Record<string, any> = {}
  const methods = [
    'select', 'insert', 'update', 'eq', 'neq', 'ilike',
    'in', 'order', 'range', 'single', 'limit',
  ]
  methods.forEach(m => { chain[m] = vi.fn().mockReturnValue(chain) })
  return { supabase: { from: vi.fn().mockReturnValue(chain) }, _chain: chain }
})

vi.mock('@/stores/authStore', () => ({
  useAuthStore: {
    getState: vi.fn().mockReturnValue({
      session: { user: { id: 'user-1' } },
      profile: { tenant_id: 'tenant-1' },
    }),
  },
}))

import { supplierService } from '../supplierService'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { supabase, _chain } = await import('@/lib/supabase') as any

describe('supplierService', () => {
  beforeEach(() => vi.clearAllMocks())

  describe('getList', () => {
    it('returns paginated suppliers with empty stats when no POs', async () => {
      _chain.range.mockResolvedValueOnce({ data: [], error: null, count: 0 })
      const result = await supplierService.getList({ search: '', status: '', page: 1, pageSize: 25 })
      expect(result.data).toEqual([])
      expect(result.total).toBe(0)
      expect(supabase.from).toHaveBeenCalledWith('suppliers')
    })

    it('applies search filter', async () => {
      _chain.range.mockResolvedValueOnce({ data: [], error: null, count: 0 })
      await supplierService.getList({ search: 'acme', status: '', page: 1, pageSize: 25 })
      expect(_chain.ilike).toHaveBeenCalledWith('name', '%acme%')
    })

    it('applies active status filter', async () => {
      _chain.range.mockResolvedValueOnce({ data: [], error: null, count: 0 })
      await supplierService.getList({ search: '', status: 'active', page: 1, pageSize: 25 })
      expect(_chain.eq).toHaveBeenCalledWith('is_active', true)
    })

    it('applies inactive status filter', async () => {
      _chain.range.mockResolvedValueOnce({ data: [], error: null, count: 0 })
      await supplierService.getList({ search: '', status: 'inactive', page: 1, pageSize: 25 })
      expect(_chain.eq).toHaveBeenCalledWith('is_active', false)
    })

    it('throws when Supabase returns an error', async () => {
      _chain.range.mockResolvedValueOnce({ data: null, error: { message: 'DB error' }, count: 0 })
      await expect(
        supplierService.getList({ search: '', status: '', page: 1, pageSize: 25 })
      ).rejects.toThrow('DB error')
    })
  })

  describe('getBatchPOStats', () => {
    it('aggregates PO count, total value, and latest order date per supplier', async () => {
      // Chain: .from().select().eq().in().neq() — neq is the terminal call
      _chain.neq.mockResolvedValueOnce({
        data: [
          { supplier_id: 's-1', total: '100.00', created_at: '2026-01-10T00:00:00Z' },
          { supplier_id: 's-1', total: '200.00', created_at: '2026-02-01T00:00:00Z' },
          { supplier_id: 's-2', total: '50.00',  created_at: '2026-01-15T00:00:00Z' },
        ],
        error: null,
      })
      const stats = await supplierService.getBatchPOStats(['s-1', 's-2'])
      const s1 = stats.find(s => s.supplierId === 's-1')!
      expect(s1.totalPOs).toBe(2)
      expect(s1.totalValue).toBeCloseTo(300)
      expect(s1.lastOrderDate).toBe('2026-02-01T00:00:00Z')
      const s2 = stats.find(s => s.supplierId === 's-2')!
      expect(s2.totalPOs).toBe(1)
    })

    it('returns empty array when no POs exist', async () => {
      _chain.neq.mockResolvedValueOnce({ data: [], error: null })
      const stats = await supplierService.getBatchPOStats(['s-1'])
      expect(stats).toEqual([])
    })

    it('throws on DB error', async () => {
      _chain.neq.mockResolvedValueOnce({ data: null, error: { message: 'fail' } })
      await expect(supplierService.getBatchPOStats(['s-1'])).rejects.toThrow('fail')
    })
  })

  describe('create', () => {
    it('inserts supplier with tenant_id and returns id', async () => {
      _chain.single.mockResolvedValueOnce({ data: { id: 's-new' }, error: null })
      const result = await supplierService.create({ name: 'Acme Corp', contact_person: 'Bob' })
      expect(result.id).toBe('s-new')
      expect(supabase.from).toHaveBeenCalledWith('suppliers')
    })

    it('converts empty optional strings to null on insert', async () => {
      _chain.single.mockResolvedValueOnce({ data: { id: 's-new' }, error: null })
      await supplierService.create({ name: 'Corp', email: '', phone: '', contact_person: '' })
      expect(_chain.insert).toHaveBeenCalledWith(
        expect.objectContaining({ email: null, phone: null, contact_person: null })
      )
    })

    it('throws on DB error', async () => {
      _chain.single.mockResolvedValueOnce({ data: null, error: { message: 'unique violation' } })
      await expect(supplierService.create({ name: 'X' })).rejects.toThrow('unique violation')
    })
  })

  describe('update', () => {
    it('updates supplier fields', async () => {
      _chain.eq.mockResolvedValueOnce({ error: null })
      await supplierService.update('s-1', { name: 'Updated Corp' })
      expect(_chain.update).toHaveBeenCalledWith(expect.objectContaining({ name: 'Updated Corp' }))
    })

    it('converts empty strings to null on update', async () => {
      _chain.eq.mockResolvedValueOnce({ error: null })
      await supplierService.update('s-1', { name: 'Corp', email: '', contact_person: '' })
      expect(_chain.update).toHaveBeenCalledWith(
        expect.objectContaining({ email: null, contact_person: null })
      )
    })
  })

  describe('updateField', () => {
    it('updates a single field by name', async () => {
      _chain.eq.mockResolvedValueOnce({ error: null })
      await supplierService.updateField('s-1', 'phone', '+44 123')
      expect(_chain.update).toHaveBeenCalledWith({ phone: '+44 123' })
    })

    it('converts empty string to null', async () => {
      _chain.eq.mockResolvedValueOnce({ error: null })
      await supplierService.updateField('s-1', 'email', '')
      expect(_chain.update).toHaveBeenCalledWith({ email: null })
    })
  })

  describe('toggleActive', () => {
    it('sets is_active to false when deactivating', async () => {
      _chain.eq.mockResolvedValueOnce({ error: null })
      await supplierService.toggleActive('s-1', false)
      expect(_chain.update).toHaveBeenCalledWith({ is_active: false })
    })
  })

  describe('getListStats', () => {
    it('counts active suppliers and new-this-month suppliers', async () => {
      const now = new Date()
      const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-15`
      _chain.eq.mockResolvedValueOnce({
        data: [
          { id: 's-1', name: 'A', is_active: true,  created_at: `${thisMonth}T00:00:00Z` },
          { id: 's-2', name: 'B', is_active: true,  created_at: '2025-01-01T00:00:00Z' },
          { id: 's-3', name: 'C', is_active: false, created_at: '2025-06-01T00:00:00Z' },
        ],
        error: null,
      })
      const stats = await supplierService.getListStats()
      expect(stats.totalActive).toBe(2)
      expect(stats.newThisMonth).toBe(1)
    })
  })

  describe('getPurchaseOrders', () => {
    it('fetches POs for a supplier ordered by date desc', async () => {
      _chain.order.mockResolvedValueOnce({
        data: [{ id: 'po-1', po_number: 'PO-202601-0001', created_at: '2026-01-10T00:00:00Z', status: 'received', total: '500.00', expected_date: null }],
        error: null,
      })
      const result = await supplierService.getPurchaseOrders('s-1')
      expect(result).toHaveLength(1)
      expect(result[0].po_number).toBe('PO-202601-0001')
      expect(result[0].total).toBe(500)
    })
  })

  describe('getBatchesSupplied', () => {
    it('fetches batches for a supplier', async () => {
      _chain.order.mockResolvedValueOnce({
        data: [{
          id: 'b-1', batch_number: 'LOT-001', quantity_received: 100, quantity_remaining: 80,
          cost_per_unit: '5.00', received_at: '2026-01-10T00:00:00Z', expiry_date: null,
          product_variants: { sku: 'SKU-001', products: { name: 'Widget A' } },
          warehouses: { name: 'Main Store' },
        }],
        error: null,
      })
      const result = await supplierService.getBatchesSupplied('s-1')
      expect(result).toHaveLength(1)
      expect(result[0].batch_number).toBe('LOT-001')
      expect(result[0].product_name).toBe('Widget A')
      expect(result[0].warehouse_name).toBe('Main Store')
    })
  })
})

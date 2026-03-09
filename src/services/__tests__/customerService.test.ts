import { describe, it, expect, vi, beforeEach } from 'vitest'

// Use vi.hoisted so _chain is available inside the vi.mock factory
const { _chain } = vi.hoisted(() => {
  const chain: Record<string, any> = {}
  const methods = ['select', 'insert', 'update', 'delete', 'upsert',
                   'eq', 'neq', 'ilike', 'gte', 'lte', 'in', 'is',
                   'order', 'range', 'limit', 'single']
  methods.forEach(m => { chain[m] = vi.fn().mockReturnValue(chain) })
  return { _chain: chain }
})

vi.mock('@/lib/supabase', () => ({
  supabase: { from: vi.fn().mockReturnValue(_chain) },
}))

vi.mock('@/stores/authStore', () => ({
  useAuthStore: {
    getState: vi.fn().mockReturnValue({
      session: { user: { id: 'user-1' } },
      profile: { tenant_id: 'tenant-1' },
    }),
  },
}))

import { customerService } from '../customerService'
import { supabase } from '@/lib/supabase'

describe('customerService', () => {
  beforeEach(() => vi.clearAllMocks())

  describe('getList', () => {
    it('returns paginated customers', async () => {
      _chain.range.mockResolvedValueOnce({ data: [], error: null, count: 0 })
      const result = await customerService.getList({})
      expect(result.data).toEqual([])
      expect(result.total).toBe(0)
      expect(supabase.from).toHaveBeenCalledWith('customers')
    })

    it('applies search filter', async () => {
      _chain.range.mockResolvedValueOnce({ data: [], error: null, count: 0 })
      await customerService.getList({ search: 'alice' })
      expect(_chain.ilike).toHaveBeenCalledWith('name', '%alice%')
    })

    it('applies status filter for active only', async () => {
      _chain.range.mockResolvedValueOnce({ data: [], error: null, count: 0 })
      await customerService.getList({ isActive: true })
      expect(_chain.eq).toHaveBeenCalledWith('is_active', true)
    })

    it('throws when Supabase returns an error', async () => {
      _chain.range.mockResolvedValueOnce({ data: null, error: { message: 'DB error' }, count: 0 })
      await expect(customerService.getList({})).rejects.toThrow('DB error')
    })
  })

  describe('create', () => {
    it('inserts a customer and returns the record', async () => {
      const mockCustomer = { id: 'c-1', name: 'Alice', email: 'a@a.com', is_active: true }
      _chain.single.mockResolvedValueOnce({ data: mockCustomer, error: null })
      const result = await customerService.create({ name: 'Alice', email: 'a@a.com' })
      expect(result).toEqual(mockCustomer)
      expect(supabase.from).toHaveBeenCalledWith('customers')
    })

    it('throws meaningful error on unique email violation', async () => {
      _chain.single.mockResolvedValueOnce({
        data: null,
        error: { message: 'duplicate key value violates unique constraint' },
      })
      await expect(customerService.create({ name: 'Bob', email: 'dup@a.com' }))
        .rejects.toThrow('A customer with this email already exists')
    })
  })

  describe('update', () => {
    it('updates customer fields', async () => {
      _chain.eq.mockResolvedValueOnce({ error: null })
      await customerService.update('c-1', { name: 'Alice Updated' })
      expect(supabase.from).toHaveBeenCalledWith('customers')
    })
  })

  describe('updateField', () => {
    it('updates a single field inline', async () => {
      _chain.eq.mockResolvedValueOnce({ error: null })
      await customerService.updateField('c-1', 'name', 'New Name')
      expect(supabase.from).toHaveBeenCalledWith('customers')
    })
  })

  describe('getListStats', () => {
    it('returns total active and new this month counts', async () => {
      _chain.eq
        .mockResolvedValueOnce({ count: 42, error: null })
        .mockResolvedValueOnce({ count: 5, error: null })
      const stats = await customerService.getListStats()
      expect(stats.totalActive).toBe(42)
      expect(stats.newThisMonth).toBe(5)
    })
  })

  describe('getBatchSalesStats', () => {
    it('returns empty object for empty id list', async () => {
      const result = await customerService.getBatchSalesStats([])
      expect(result).toEqual({})
    })

    it('aggregates sales data by customer id', async () => {
      _chain.neq.mockResolvedValueOnce({
        data: [
          { customer_id: 'c1', total: 100, created_at: '2026-03-01T00:00:00Z' },
          { customer_id: 'c1', total: 50,  created_at: '2026-03-05T00:00:00Z' },
          { customer_id: 'c2', total: 75,  created_at: '2026-03-03T00:00:00Z' },
        ],
        error: null,
      })
      const result = await customerService.getBatchSalesStats(['c1', 'c2'])
      expect(result['c1'].count).toBe(2)
      expect(result['c1'].total).toBe(150)
      expect(result['c1'].lastDate).toBe('2026-03-05T00:00:00Z')
      expect(result['c2'].count).toBe(1)
    })
  })
})

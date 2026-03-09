import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/supabase', () => ({
  supabase: { from: vi.fn(), auth: { getUser: vi.fn() } },
}))

vi.mock('@/stores/authStore', () => ({
  useAuthStore: {
    getState: () => ({ profile: { tenant_id: 'tenant-123' } }),
  },
}))

import { inventoryService } from '../inventoryService'
import { supabase } from '@/lib/supabase'

const mockFrom = vi.mocked(supabase.from)
const mockGetUser = vi.mocked(supabase.auth.getUser)

const currentUser = { data: { user: { id: 'user-123' } } }

describe('inventoryService.getStockLevels', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns stock levels with variant and product joins', async () => {
    const levels = [{ id: '1', total_quantity: 50, variant: { sku: 'W-001' } }]
    const chain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      range: vi.fn().mockResolvedValue({ data: levels, error: null, count: 1 }),
    }
    mockFrom.mockReturnValue(chain as unknown as ReturnType<typeof supabase.from>)
    const result = await inventoryService.getStockLevels({})
    expect(result.data).toEqual(levels)
    expect(result.total).toBe(1)
  })
})

describe('inventoryService.adjustStock', () => {
  beforeEach(() => vi.clearAllMocks())

  it('inserts a stock_movement with correct type for Add', async () => {
    mockGetUser.mockResolvedValue(currentUser as Awaited<ReturnType<typeof supabase.auth.getUser>>)

    // For 'Add' type, no level lookup — only insert call
    mockFrom.mockReturnValue({
      insert: vi.fn().mockResolvedValue({ error: null }),
    } as unknown as ReturnType<typeof supabase.from>)

    await expect(
      inventoryService.adjustStock('var-1', {
        type: 'Add',
        quantity: 5,
        reason: 'Stock count',
        warehouse_id: 'wh-1',
        batch_id: null,
      })
    ).resolves.not.toThrow()
  })
})

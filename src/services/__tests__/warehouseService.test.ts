import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/supabase', () => ({
  supabase: { from: vi.fn() },
}))

import { warehouseService } from '../warehouseService'
import { supabase } from '@/lib/supabase'

const mockFrom = vi.mocked(supabase.from)

describe('warehouseService.getAll', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns warehouses ordered by is_default desc then name', async () => {
    const data = [
      { id: '1', name: 'Main', is_default: true },
      { id: '2', name: 'Secondary', is_default: false },
    ]
    const chain = {
      select: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
    }
    // Second .order() call resolves
    chain.order.mockReturnValueOnce(chain).mockResolvedValueOnce({ data, error: null })
    mockFrom.mockReturnValue(chain as unknown as ReturnType<typeof supabase.from>)

    const result = await warehouseService.getAll()
    expect(result).toEqual(data)
  })
})

describe('warehouseService.hasStock', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns true when inventory_levels exist for this warehouse', async () => {
    const chain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      gt: vi.fn().mockResolvedValue({ count: 3, error: null }),
    }
    mockFrom.mockReturnValue(chain as unknown as ReturnType<typeof supabase.from>)

    const result = await warehouseService.hasStock('wh-1')
    expect(result).toBe(true)
  })

  it('returns false when no stock exists', async () => {
    const chain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      gt: vi.fn().mockResolvedValue({ count: 0, error: null }),
    }
    mockFrom.mockReturnValue(chain as unknown as ReturnType<typeof supabase.from>)

    const result = await warehouseService.hasStock('wh-1')
    expect(result).toBe(false)
  })
})

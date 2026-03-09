import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock supabase before importing service
vi.mock('../../lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
    auth: { getUser: vi.fn() },
  },
}))

// Mock authStore to return a fake user
vi.mock('../../stores/authStore', () => ({
  useAuthStore: {
    getState: vi.fn(() => ({
      session: { user: { id: 'user-uuid-001' } },
      profile: { tenant_id: 'tenant-uuid-001' },
    })),
  },
}))

import { supabase } from '../../lib/supabase'
import { salesService } from '../salesService'

const mockFrom = supabase.from as ReturnType<typeof vi.fn>

function buildChain(overrides: Record<string, unknown> = {}) {
  const chain: Record<string, unknown> = {
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    neq: vi.fn().mockReturnThis(),
    gt: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(),
    lte: vi.fn().mockReturnThis(),
    ilike: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    range: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: null, error: null }),
    ...overrides,
  }
  return chain
}

describe('salesService.generateInvoiceNumber', () => {
  beforeEach(() => vi.clearAllMocks())

  it('generates INV-YYYYMM-0001 when no prior sales exist', async () => {
    const chain = buildChain()
    chain.select = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        gte: vi.fn().mockResolvedValue({ count: 0, error: null }),
      }),
    })
    mockFrom.mockReturnValue(chain)

    const now = new Date('2026-03-08')
    const result = await salesService.generateInvoiceNumber('INV', now)
    expect(result).toBe('INV-202603-0001')
  })

  it('increments when prior sales exist', async () => {
    const chain = buildChain()
    chain.select = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        gte: vi.fn().mockResolvedValue({ count: 5, error: null }),
      }),
    })
    mockFrom.mockReturnValue(chain)

    const now = new Date('2026-03-08')
    const result = await salesService.generateInvoiceNumber('INV', now)
    expect(result).toBe('INV-202603-0006')
  })
})

describe('salesService.assignBatches', () => {
  beforeEach(() => vi.clearAllMocks())

  it('assigns from earliest expiry batch first (FEFO)', async () => {
    const batches = [
      { id: 'batch-a', quantity_remaining: 5, expiry_date: '2026-04-01' },
      { id: 'batch-b', quantity_remaining: 10, expiry_date: '2026-06-01' },
    ]

    const chain = buildChain()
    const resolvedChain = { ...chain }
    resolvedChain.order = vi.fn().mockResolvedValue({ data: batches, error: null })
    chain.order = vi.fn().mockReturnValueOnce(resolvedChain)
    mockFrom.mockReturnValue(chain)

    const allocs = await salesService.assignBatches('variant-1', 'warehouse-1', 8)
    expect(allocs).toEqual([
      { batchId: 'batch-a', quantity: 5 },
      { batchId: 'batch-b', quantity: 3 },
    ])
  })

  it('returns null batchId allocation when no stock exists', async () => {
    const chain = buildChain()
    const resolvedChain2 = { ...chain }
    resolvedChain2.order = vi.fn().mockResolvedValue({ data: [], error: null })
    chain.order = vi.fn().mockReturnValueOnce(resolvedChain2)
    mockFrom.mockReturnValue(chain)

    const allocs = await salesService.assignBatches('variant-1', 'warehouse-1', 3)
    expect(allocs).toEqual([{ batchId: null, quantity: 3 }])
  })
})

describe('salesService.getHistory', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns paginated sales with count', async () => {
    const mockSales = [
      { id: 's1', invoice_number: 'INV-202603-0001', total: 25.00, status: 'completed' },
    ]
    const chain = buildChain()
    chain.range = vi.fn().mockResolvedValue({ data: mockSales, count: 1, error: null })
    mockFrom.mockReturnValue(chain)

    const result = await salesService.getHistory({
      search: '', dateFrom: '', dateTo: '', status: '', page: 1, pageSize: 25,
    })
    expect(result.data).toEqual(mockSales)
    expect(result.total).toBe(1)
  })
})

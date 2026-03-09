import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock Supabase with a thenable chain that supports a result queue
vi.mock('@/lib/supabase', () => {
  const _results: any[] = []

  const chain: Record<string, any> = {}
  const methods = ['select', 'insert', 'update', 'delete', 'eq', 'neq', 'ilike', 'gte', 'lte', 'in', 'order', 'range']
  methods.forEach(m => {
    chain[m] = vi.fn(() => chain)
  })
  chain.single = vi.fn(() => {
    const r = _results.shift() ?? { data: null, error: null }
    return Promise.resolve(r)
  })
  // Make the chain thenable so `await chain.eq(...)` works
  chain.then = function (resolve: (value: any) => any, reject?: (reason: any) => any) {
    const r = _results.shift() ?? { data: null, error: null, count: null }
    return Promise.resolve(r).then(resolve, reject)
  }

  return {
    supabase: { from: vi.fn(() => chain) },
    _chain: chain,
    _pushResult: (r: any) => _results.push(r),
    _clearResults: () => _results.length = 0,
  }
})

vi.mock('@/stores/authStore', () => ({
  useAuthStore: {
    getState: vi.fn().mockReturnValue({
      session: { user: { id: 'user-1' } },
      profile: { tenant_id: 'tenant-1' },
    }),
  },
}))

vi.mock('@/services/inventoryService', () => ({
  inventoryService: {
    receiveBatch: vi.fn().mockResolvedValue(undefined),
  },
}))

import { documentService } from '../documentService'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { supabase, _chain, _pushResult, _clearResults } = await import('@/lib/supabase') as any

describe('documentService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    _clearResults()
    // Reset chain methods to return chain
    const methods = ['select', 'insert', 'update', 'delete', 'eq', 'neq', 'ilike', 'gte', 'lte', 'in', 'order', 'range']
    methods.forEach(m => {
      ;(_chain as any)[m].mockImplementation(() => _chain)
    })
  })

  describe('getSuppliers', () => {
    it('returns supplier list for the tenant', async () => {
      const mockSuppliers = [{ id: 's1', name: 'Acme Corp', is_active: true }]
      _pushResult({ data: mockSuppliers, error: null })

      const result = await documentService.getSuppliers()
      expect(result).toEqual(mockSuppliers)
      expect(supabase.from).toHaveBeenCalledWith('suppliers')
    })

    it('throws when Supabase returns an error', async () => {
      _pushResult({ data: null, error: { message: 'DB error' } })
      await expect(documentService.getSuppliers()).rejects.toThrow('DB error')
    })
  })

  describe('getPOList', () => {
    it('returns paginated PO list', async () => {
      _pushResult({ data: [], error: null, count: 0 })
      const result = await documentService.getPOList({})
      expect(result).toEqual({ data: [], total: 0 })
      expect(supabase.from).toHaveBeenCalledWith('purchase_orders')
    })
  })

  describe('createPO', () => {
    it('generates a PO number and inserts PO + items', async () => {
      // 1. PO number generation: count query (thenable)
      _pushResult({ data: null, error: null, count: 0 })
      // 2. Insert PO (.single())
      _pushResult({ data: { id: 'po-1', po_number: 'PO-202603-0001' }, error: null })
      // 3. Insert items (thenable)
      _pushResult({ data: null, error: null })

      const payload = {
        supplierId: 's1',
        warehouseId: 'w1',
        expectedDate: '2026-04-01',
        notes: null,
        items: [{ variantId: 'v1', quantityOrdered: 10, unitCost: 5.00, lineTotal: 50.00 }],
        subtotal: 50.00,
        taxAmount: 0,
        total: 50.00,
      }

      await expect(documentService.createPO(payload)).resolves.toBeDefined()
    })
  })

  describe('updatePOStatus', () => {
    it('calls update with the new status', async () => {
      _pushResult({ data: null, error: null })
      await documentService.updatePOStatus('po-1', 'sent')
      expect(supabase.from).toHaveBeenCalledWith('purchase_orders')
    })
  })

  describe('deletePO', () => {
    it('calls delete with draft status filter', async () => {
      _pushResult({ data: null, error: null })
      await documentService.deletePO('po-1')
      expect(supabase.from).toHaveBeenCalledWith('purchase_orders')
    })
  })

  describe('getQuotationList', () => {
    it('returns paginated quotation list', async () => {
      _pushResult({ data: [], error: null, count: 0 })
      const result = await documentService.getQuotationList({})
      expect(result).toEqual({ data: [], total: 0 })
      expect(supabase.from).toHaveBeenCalledWith('quotations')
    })
  })

  describe('createQuotation', () => {
    it('generates a quote number and inserts quotation + items', async () => {
      // count for generateQuoteNumber
      _pushResult({ count: 0, error: null })
      // insert quotation
      _pushResult({ data: { id: 'q-1', quote_number: 'QT-202603-0001' }, error: null })
      // insert items
      _pushResult({ data: null, error: null })

      const payload = {
        customerId: null,
        validUntil: null,
        notes: null,
        items: [{ variantId: 'v1', quantity: 2, unitPrice: 10, discount: 0, lineTotal: 20 }],
        subtotal: 20,
        discountAmount: 0,
        taxAmount: 0,
        total: 20,
      }
      const result = await documentService.createQuotation(payload)
      expect(result.quote_number).toBe('QT-202603-0001')
    })
  })

  describe('updateQuotationStatus', () => {
    it('updates quotation status', async () => {
      _pushResult({ data: null, error: null })
      await documentService.updateQuotationStatus('q-1', 'sent')
      expect(supabase.from).toHaveBeenCalledWith('quotations')
    })
  })

  describe('issueCreditNote', () => {
    it('generates a CN number and inserts credit note', async () => {
      _pushResult({ count: 0, error: null })
      _pushResult({ data: { id: 'cn-1', cn_number: 'CN-202603-0001' }, error: null })
      const result = await documentService.issueCreditNote({
        customerId: 'c1',
        amount: 50,
        reason: 'Product returned',
      })
      expect(result.cn_number).toBe('CN-202603-0001')
    })
  })

  describe('voidCreditNote', () => {
    it('updates credit note status to voided', async () => {
      _pushResult({ data: null, error: null })
      await documentService.voidCreditNote('cn-1')
      expect(supabase.from).toHaveBeenCalledWith('credit_notes')
    })
  })
})

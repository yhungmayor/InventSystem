import { describe, it, expect, vi, beforeEach } from 'vitest'

// ── Supabase mock ─────────────────────────────────────────────────────────────
const { _chain } = vi.hoisted(() => {
  const chain: Record<string, any> = {}
  const methods = [
    'select', 'insert', 'update', 'delete', 'upsert',
    'eq', 'neq', 'ilike', 'gte', 'lte', 'in', 'not', 'is',
    'order', 'range', 'limit', 'single',
  ]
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

// ── Fetch mock ────────────────────────────────────────────────────────────────
const mockFetch = vi.fn()
vi.stubGlobal('fetch', mockFetch)

import { aiService } from '../aiService'
import { supabase } from '@/lib/supabase'

// ── Shared fixtures ───────────────────────────────────────────────────────────
const mockForecastResult = {
  horizon_days: 30,
  predictions: Array(30).fill(45.0),
  total_units: 1350,
  daily_average: 45.0,
  peak_day: 10,
  peak_value: 67.3,
  summary: 'Over 30 days: 1350 total units (avg 45/day).',
}

const mockRiskResult = {
  risk_label: 'High Risk',
  risk_level: 2 as const,
  emoji: '🔴',
  confidence_pct: 87.3,
  confidence_low: 4.2,
  confidence_medium: 8.5,
  confidence_high: 87.3,
  explanation: 'no sales in 94 days (stale stock)',
}

const mockRecommendationResult = {
  product_code: '85123A',
  collaborative_filtering: {
    description: 'Products with similar purchase patterns',
    total: 2,
    recommendations: [
      { product: '22423', similarity_score: 0.843, confidence_pct: 84.3 },
      { product: '85099B', similarity_score: 0.791, confidence_pct: 79.1 },
    ],
  },
  association_rules: {
    description: 'Products frequently bought in the same transaction',
    total: 1,
    recommendations: [
      { recommended_product: '22423', confidence_pct: 72.4, lift: 8.3, support: 0.032 },
    ],
  },
}

describe('aiService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockFetch.mockReset()
  })

  // ── getProductsWithAICode ─────────────────────────────────────────────────
  describe('getProductsWithAICode', () => {
    it('returns products that have ai_product_code set', async () => {
      _chain.order.mockResolvedValueOnce({
        data: [{ id: 'p1', name: 'Widget A', ai_product_code: '85123A' }],
        error: null,
      })
      const result = await aiService.getProductsWithAICode()
      expect(result).toHaveLength(1)
      expect(result[0].aiProductCode).toBe('85123A')
      expect(supabase.from).toHaveBeenCalledWith('products')
    })

    it('throws on DB error', async () => {
      _chain.order.mockResolvedValueOnce({ data: null, error: { message: 'DB error' } })
      await expect(aiService.getProductsWithAICode()).rejects.toThrow('DB error')
    })
  })

  // ── getDefaultVariantId ───────────────────────────────────────────────────
  describe('getDefaultVariantId', () => {
    it('returns the id of the first active variant for a product', async () => {
      _chain.single.mockResolvedValueOnce({ data: { id: 'v1' }, error: null })
      const variantId = await aiService.getDefaultVariantId('p1')
      expect(variantId).toBe('v1')
    })

    it('returns null when no variant found', async () => {
      _chain.single.mockResolvedValueOnce({ data: null, error: { message: 'No rows' } })
      const variantId = await aiService.getDefaultVariantId('p1')
      expect(variantId).toBeNull()
    })
  })

  // ── computeLagRollValues ──────────────────────────────────────────────────
  describe('computeLagRollValues', () => {
    it('returns lag and roll values from daily_product_snapshots', async () => {
      const snapshots = Array.from({ length: 30 }, (_, i) => {
        const d = new Date()
        d.setDate(d.getDate() - (i + 1))
        return {
          snapshot_date: d.toISOString().split('T')[0],
          quantity_sold: 50 - i,
        }
      })
      _chain.order.mockResolvedValueOnce({ data: snapshots, error: null })

      const result = await aiService.computeLagRollValues('v1', 'wh-1')

      expect(result.lag_1).toBe(49)
      expect(result.lag_7).toBe(43)
      expect(typeof result.roll_7).toBe('number')
      expect(typeof result.roll_30).toBe('number')
      expect([0, 1]).toContain(result.is_weekend)
      expect(result.month).toBeGreaterThanOrEqual(1)
      expect(result.month).toBeLessThanOrEqual(12)
      expect(supabase.from).toHaveBeenCalledWith('daily_product_snapshots')
    })

    it('returns zeros when no snapshot data exists', async () => {
      _chain.order.mockResolvedValueOnce({ data: [], error: null })
      const result = await aiService.computeLagRollValues('v1', 'wh-1')
      expect(result.lag_1).toBe(0)
      expect(result.roll_7).toBe(0)
    })
  })

  // ── runForecast ───────────────────────────────────────────────────────────
  describe('runForecast', () => {
    const input = {
      lag_1: 50, lag_7: 45, lag_14: 42, lag_30: 38,
      roll_7: 47, roll_30: 43,
      day_of_week: 1, month: 3, is_weekend: 0 as const,
      horizon: 30 as const,
    }

    it('POSTs to /api/forecast and returns the result', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: vi.fn().mockResolvedValue(mockForecastResult),
      })
      const result = await aiService.runForecast(input)
      expect(mockFetch).toHaveBeenCalledWith(
        'https://fatimaaa423-inventory-management-system.hf.space/api/forecast',
        expect.objectContaining({ method: 'POST' })
      )
      expect(result.horizon_days).toBe(30)
      expect(result.total_units).toBe(1350)
    })

    it('throws when API returns non-ok status', async () => {
      mockFetch.mockResolvedValueOnce({ ok: false, status: 500, statusText: 'Internal Server Error' })
      await expect(aiService.runForecast(input)).rejects.toThrow('Forecast API error')
    })
  })

  // ── saveForecastCache ─────────────────────────────────────────────────────
  describe('saveForecastCache', () => {
    it('inserts forecast result into ai_forecast_cache', async () => {
      _chain.insert.mockResolvedValueOnce({ data: null, error: null })
      const input = { lag_1: 50, lag_7: 45, lag_14: 42, lag_30: 38, roll_7: 47, roll_30: 43, day_of_week: 1, month: 3, is_weekend: 0 as const, horizon: 30 as const }
      await aiService.saveForecastCache('v1', input, mockForecastResult)
      expect(supabase.from).toHaveBeenCalledWith('ai_forecast_cache')
    })

    it('throws on DB error', async () => {
      _chain.insert.mockResolvedValueOnce({ data: null, error: { message: 'Insert failed' } })
      await expect(aiService.saveForecastCache('v1', {} as any, {} as any)).rejects.toThrow('Insert failed')
    })
  })

  // ── getForecastHistory ────────────────────────────────────────────────────
  describe('getForecastHistory', () => {
    it('returns past forecast entries for a variant', async () => {
      _chain.limit.mockResolvedValueOnce({
        data: [{ id: 'fc1', variant_id: 'v1', horizon_days: 30, total_units: 1350, daily_average: 45, peak_day: 10, peak_value: 67.3, summary: 'test', input_params: {}, predictions: [], created_at: '2026-03-09T10:00:00Z' }],
        error: null,
      })
      const result = await aiService.getForecastHistory('v1')
      expect(result).toHaveLength(1)
      expect(result[0].horizonDays).toBe(30)
    })
  })

  // ── runRiskByCode ─────────────────────────────────────────────────────────
  describe('runRiskByCode', () => {
    it('GETs /api/risk/product/{code} and returns risk result', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: vi.fn().mockResolvedValue(mockRiskResult),
      })
      const result = await aiService.runRiskByCode('85123A')
      expect(mockFetch).toHaveBeenCalledWith(
        'https://fatimaaa423-inventory-management-system.hf.space/api/risk/product/85123A'
      )
      expect(result.risk_label).toBe('High Risk')
      expect(result.risk_level).toBe(2)
    })

    it('throws when API returns non-ok status', async () => {
      mockFetch.mockResolvedValueOnce({ ok: false, status: 404, statusText: 'Not Found' })
      await expect(aiService.runRiskByCode('UNKNOWN')).rejects.toThrow('Risk API error')
    })
  })

  // ── runRiskManual ─────────────────────────────────────────────────────────
  describe('runRiskManual', () => {
    it('POSTs manual stats to /api/risk and returns risk result', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: vi.fn().mockResolvedValue(mockRiskResult),
      })
      const stats = { avg_qty: 10, std_qty: 5, total_qty: 500, revenue: 1500, txns: 50, days: 365, cv: 0.5, avg_txn_revenue: 30, days_since_last_sale: 14 }
      const result = await aiService.runRiskManual(stats)
      expect(mockFetch).toHaveBeenCalledWith(
        'https://fatimaaa423-inventory-management-system.hf.space/api/risk',
        expect.objectContaining({ method: 'POST' })
      )
      expect(result.risk_label).toBe('High Risk')
    })
  })

  // ── computeRiskStatsFromDB ────────────────────────────────────────────────
  describe('computeRiskStatsFromDB', () => {
    it('aggregates sale_items for a variant into risk stats', async () => {
      _chain.order.mockResolvedValueOnce({
        data: [
          { quantity: 10, line_total: 100, created_at: '2026-01-01T00:00:00Z' },
          { quantity: 20, line_total: 200, created_at: '2026-02-01T00:00:00Z' },
          { quantity: 15, line_total: 150, created_at: '2026-03-08T00:00:00Z' },
        ],
        error: null,
      })
      const stats = await aiService.computeRiskStatsFromDB('v1')
      expect(stats.txns).toBe(3)
      expect(stats.total_qty).toBe(45)
      expect(stats.revenue).toBeCloseTo(450)
      expect(stats.avg_qty).toBeCloseTo(15)
    })

    it('returns zero stats when no sales exist', async () => {
      _chain.order.mockResolvedValueOnce({ data: [], error: null })
      const stats = await aiService.computeRiskStatsFromDB('v1')
      expect(stats.txns).toBe(0)
      expect(stats.total_qty).toBe(0)
    })
  })

  // ── saveRiskCache ─────────────────────────────────────────────────────────
  describe('saveRiskCache', () => {
    it('inserts risk result into ai_risk_cache', async () => {
      _chain.insert.mockResolvedValueOnce({ data: null, error: null })
      await aiService.saveRiskCache('v1', '85123A', mockRiskResult)
      expect(supabase.from).toHaveBeenCalledWith('ai_risk_cache')
    })
  })

  // ── getRiskHistory ────────────────────────────────────────────────────────
  describe('getRiskHistory', () => {
    it('returns past risk entries for a variant', async () => {
      _chain.limit.mockResolvedValueOnce({
        data: [{ id: 'rc1', variant_id: 'v1', ai_product_code: '85123A', risk_label: 'High Risk', risk_level: 2, confidence_pct: 87.3, confidence_low: 4.2, confidence_medium: 8.5, confidence_high: 87.3, explanation: 'stale', created_at: '2026-03-09T10:00:00Z' }],
        error: null,
      })
      const result = await aiService.getRiskHistory('v1')
      expect(result).toHaveLength(1)
      expect(result[0].riskLabel).toBe('High Risk')
    })
  })

  // ── computeExpiryPredictions ──────────────────────────────────────────────
  describe('computeExpiryPredictions', () => {
    it('returns empty array when no batches with expiry dates', async () => {
      _chain.order.mockResolvedValueOnce({ data: [], error: null })
      const result = await aiService.computeExpiryPredictions()
      expect(result).toEqual([])
    })

    it('classifies batches into immediate/short_term/long_term urgency', async () => {
      const today = new Date()
      const in5Days = new Date(today); in5Days.setDate(today.getDate() + 5)
      const in20Days = new Date(today); in20Days.setDate(today.getDate() + 20)
      const in60Days = new Date(today); in60Days.setDate(today.getDate() + 60)

      _chain.order.mockResolvedValueOnce({
        data: [
          { id: 'b1', batch_number: 'B001', quantity_remaining: 50, expiry_date: in5Days.toISOString().split('T')[0], variant_id: 'v1', product_variants: { products: { name: 'Widget A' } } },
          { id: 'b2', batch_number: 'B002', quantity_remaining: 100, expiry_date: in20Days.toISOString().split('T')[0], variant_id: 'v2', product_variants: { products: { name: 'Widget B' } } },
          { id: 'b3', batch_number: 'B003', quantity_remaining: 200, expiry_date: in60Days.toISOString().split('T')[0], variant_id: 'v3', product_variants: { products: { name: 'Widget C' } } },
        ],
        error: null,
      })
      _chain.gte.mockResolvedValueOnce({ data: [], error: null })

      const result = await aiService.computeExpiryPredictions()
      expect(result).toHaveLength(3)
      expect(result.find(r => r.batchId === 'b1')?.urgencyLevel).toBe('immediate')
      expect(result.find(r => r.batchId === 'b2')?.urgencyLevel).toBe('short_term')
      expect(result.find(r => r.batchId === 'b3')?.urgencyLevel).toBe('long_term')
    })
  })

  // ── runRecommendations ────────────────────────────────────────────────────
  describe('runRecommendations', () => {
    it('GETs /api/recommend/both/{code}?top_n=N and returns results', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: vi.fn().mockResolvedValue(mockRecommendationResult),
      })
      const result = await aiService.runRecommendations('85123A', 10)
      expect(mockFetch).toHaveBeenCalledWith(
        'https://fatimaaa423-inventory-management-system.hf.space/api/recommend/both/85123A?top_n=10'
      )
      expect(result.collaborative_filtering.recommendations).toHaveLength(2)
      expect(result.association_rules.recommendations).toHaveLength(1)
    })

    it('throws when API returns non-ok status', async () => {
      mockFetch.mockResolvedValueOnce({ ok: false, status: 500, statusText: 'Error' })
      await expect(aiService.runRecommendations('BAD', 5)).rejects.toThrow('Recommendations API error')
    })
  })

  // ── saveRecommendationCache ───────────────────────────────────────────────
  describe('saveRecommendationCache', () => {
    it('inserts recommendation result into ai_recommendation_cache', async () => {
      _chain.insert.mockResolvedValueOnce({ data: null, error: null })
      await aiService.saveRecommendationCache('v1', '85123A', mockRecommendationResult)
      expect(supabase.from).toHaveBeenCalledWith('ai_recommendation_cache')
    })
  })

  // ── getRecommendationHistory ──────────────────────────────────────────────
  describe('getRecommendationHistory', () => {
    it('returns past recommendation entries for a variant', async () => {
      _chain.limit.mockResolvedValueOnce({
        data: [{
          id: 'rec1', variant_id: 'v1', ai_product_code: '85123A',
          cf_results: [], cf_total: 2,
          rules_results: [], rules_total: 1,
          created_at: '2026-03-09T10:00:00Z',
        }],
        error: null,
      })
      const result = await aiService.getRecommendationHistory('v1')
      expect(result).toHaveLength(1)
      expect(result[0].aiProductCode).toBe('85123A')
    })
  })
})

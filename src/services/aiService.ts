import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/authStore'

// ─── CONSTANTS ────────────────────────────────────────────────────────────────

const AI_API_BASE = 'https://fatimaaa423-inventory-management-system.hf.space'

// ─── TYPES ────────────────────────────────────────────────────────────────────

export interface AIProduct {
  id: string
  name: string
  aiProductCode: string
  defaultVariantId?: string
}

export interface LagRollValues {
  lag_1: number
  lag_7: number
  lag_14: number
  lag_30: number
  roll_7: number
  roll_30: number
  day_of_week: number
  month: number
  is_weekend: 0 | 1
}

export interface ForecastInput extends LagRollValues {
  horizon: 7 | 30 | 90
}

export interface ForecastResult {
  horizon_days: number
  predictions: number[]
  total_units: number
  daily_average: number
  peak_day: number
  peak_value: number
  summary: string
}

export interface ForecastCacheEntry {
  id: string
  variantId: string
  horizonDays: number
  inputParams: Record<string, unknown>
  predictions: number[]
  totalUnits: number
  dailyAverage: number
  peakDay: number
  peakValue: number
  summary: string
  createdAt: string
}

export interface RiskInput {
  avg_qty: number
  std_qty: number
  total_qty: number
  revenue: number
  txns: number
  days: number
  cv: number
  avg_txn_revenue: number
  days_since_last_sale: number
}

export interface RiskResult {
  risk_label: string
  risk_level: 0 | 1 | 2
  emoji?: string
  confidence_pct: number
  confidence_low: number
  confidence_medium: number
  confidence_high: number
  explanation: string
}

export interface RiskCacheEntry {
  id: string
  variantId: string
  aiProductCode: string | null
  riskLabel: string
  riskLevel: 0 | 1 | 2
  confidencePct: number
  confidenceLow: number
  confidenceMedium: number
  confidenceHigh: number
  explanation: string
  inputParams?: RiskInput
  createdAt: string
}

export interface RecommendationResult {
  product_code: string
  collaborative_filtering: {
    description: string
    total: number
    recommendations: Array<{ product: string; similarity_score: number; confidence_pct: number }>
  }
  association_rules: {
    description: string
    total: number
    recommendations: Array<{ recommended_product: string; confidence_pct: number; lift: number; support: number }>
  }
}

export interface RecommendationCacheEntry {
  id: string
  variantId: string
  aiProductCode: string
  cfResults: RecommendationResult['collaborative_filtering']['recommendations']
  cfTotal: number
  rulesResults: RecommendationResult['association_rules']['recommendations']
  rulesTotal: number
  createdAt: string
}

export interface ExpiryPrediction {
  batchId: string
  variantId: string
  batchNumber: string
  productName: string
  quantityRemaining: number
  expiryDate: string
  daysUntilExpiry: number
  salesVelocity: number
  predictedUnitsRemaining: number
  urgencyLevel: 'immediate' | 'short_term' | 'long_term'
  recommendation: string
}

// ─── AUTH HELPER ─────────────────────────────────────────────────────────────

function getAuth() {
  const { session, profile } = useAuthStore.getState()
  if (!session?.user || !profile) throw new Error('Not authenticated')
  return { userId: session.user.id, tenantId: profile.tenant_id }
}

// ─── aiService ────────────────────────────────────────────────────────────────

export const aiService = {

  // ── PRODUCT HELPERS ──────────────────────────────────────────────────────────

  async getProductsWithAICode(): Promise<AIProduct[]> {
    const { tenantId } = getAuth()
    const { data, error } = await supabase
      .from('products')
      .select('id, name, ai_product_code')
      .eq('tenant_id', tenantId)
      .not('ai_product_code', 'is', null)
      .eq('is_active', true)
      .order('name')
    if (error) throw new Error(error.message)
    return (data ?? []).map((p: any) => ({
      id: p.id,
      name: p.name,
      aiProductCode: p.ai_product_code as string,
    }))
  },

  // Recommendations require a catalog-trained product code. RPC filters products
  // server-side by membership in ai_known_product_codes (the 3,664 codes the
  // HuggingFace model was trained on) so the dropdown only contains products
  // for which the API will return real, accurate recommendations.
  async getProductsInAICatalog(): Promise<AIProduct[]> {
    const { tenantId } = getAuth()
    const { data, error } = await (supabase.rpc as any)('get_products_in_ai_catalog', {
      p_tenant_id: tenantId,
    })
    if (error) throw new Error(error.message)
    return (data ?? []).map((p: any) => ({
      id: p.id,
      name: p.name,
      aiProductCode: p.ai_product_code as string,
    }))
  },

  // Seeds a sample product (mapped to catalog code 85123A) with 30 days of
  // snapshots and 15 sales for the calling tenant. Idempotent — safe to call
  // multiple times. Powers an end-to-end demo of all three AI modules.
  async seedDemoData(): Promise<{
    success: boolean
    error?: string
    product_id?: string
    product_name?: string
    snapshots_seeded?: number
    sales_seeded?: number
  }> {
    const { data, error } = await (supabase.rpc as any)('seed_forecast_demo_data')
    if (error) throw new Error(error.message)
    return data as any
  },

  async getDefaultVariantId(productId: string): Promise<string | null> {
    const { tenantId } = getAuth()
    const { data } = await supabase
      .from('product_variants')
      .select('id')
      .eq('product_id', productId)
      .eq('tenant_id', tenantId)
      .eq('is_active', true)
      .limit(1)
      .single()
    return data?.id ?? null
  },

  // ── FORECAST ─────────────────────────────────────────────────────────────────

  async computeLagRollValues(variantId: string, warehouseId: string): Promise<LagRollValues> {
    const { tenantId } = getAuth()
    const today = new Date()
    const cutoff = new Date(today)
    cutoff.setDate(today.getDate() - 31)

    const { data, error } = await supabase
      .from('daily_product_snapshots')
      .select('snapshot_date, quantity_sold')
      .eq('tenant_id', tenantId)
      .eq('variant_id', variantId)
      .eq('warehouse_id', warehouseId)
      .gte('snapshot_date', cutoff.toISOString().split('T')[0])
      .order('snapshot_date', { ascending: false })

    if (error) throw new Error(error.message)

    const byDate: Record<string, number> = {}
    for (const row of data ?? []) {
      byDate[row.snapshot_date] = row.quantity_sold
    }

    const qtyDaysAgo = (n: number): number => {
      const d = new Date(today)
      d.setDate(d.getDate() - n)
      return byDate[d.toISOString().split('T')[0]] ?? 0
    }

    // lag_1 = most recent complete day (2 days ago), lag_N = (N+1) days ago
    const roll7Sum = Array.from({ length: 7 }, (_, i) => qtyDaysAgo(i + 2)).reduce((a, b) => a + b, 0)
    const roll30Sum = Array.from({ length: 30 }, (_, i) => qtyDaysAgo(i + 2)).reduce((a, b) => a + b, 0)
    const dow = today.getDay()

    return {
      lag_1:  qtyDaysAgo(2),
      lag_7:  qtyDaysAgo(8),
      lag_14: qtyDaysAgo(15),
      lag_30: qtyDaysAgo(31),
      roll_7:  Math.round((roll7Sum  / 7)  * 10) / 10,
      roll_30: Math.round((roll30Sum / 30) * 10) / 10,
      day_of_week: dow,
      month: today.getMonth() + 1,
      is_weekend: (dow === 0 || dow === 6) ? 1 : 0,
    }
  },

  async runForecast(input: ForecastInput): Promise<ForecastResult> {
    const response = await fetch(`${AI_API_BASE}/api/forecast`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })
    if (!response.ok) {
      throw new Error(`Forecast API error: ${response.status} ${response.statusText}`)
    }
    return response.json() as Promise<ForecastResult>
  },

  async saveForecastCache(
    variantId: string,
    input: ForecastInput,
    result: ForecastResult
  ): Promise<void> {
    const { tenantId, userId } = getAuth()
    const { error } = await supabase
      .from('ai_forecast_cache')
      .insert({
        tenant_id: tenantId,
        variant_id: variantId,
        horizon_days: input.horizon,
        input_params: input as any,
        predictions: result.predictions as any,
        total_units: result.total_units,
        daily_average: result.daily_average,
        peak_day: result.peak_day,
        peak_value: result.peak_value,
        summary: result.summary,
        requested_by: userId,
      } as any)
    if (error) throw new Error(error.message)
  },

  async getForecastHistory(variantId: string): Promise<ForecastCacheEntry[]> {
    const { tenantId } = getAuth()
    const { data, error } = await supabase
      .from('ai_forecast_cache')
      .select('id, variant_id, horizon_days, input_params, predictions, total_units, daily_average, peak_day, peak_value, summary, created_at')
      .eq('tenant_id', tenantId)
      .eq('variant_id', variantId)
      .order('created_at', { ascending: false })
      .limit(10)
    if (error) throw new Error(error.message)
    return (data ?? []).map((r: any) => ({
      id: r.id,
      variantId: r.variant_id,
      horizonDays: r.horizon_days,
      inputParams: r.input_params ?? {},
      predictions: r.predictions ?? [],
      totalUnits: r.total_units,
      dailyAverage: r.daily_average,
      peakDay: r.peak_day,
      peakValue: r.peak_value,
      summary: r.summary,
      createdAt: r.created_at,
    }))
  },

  // ── RISK ─────────────────────────────────────────────────────────────────────

  async runRiskByCode(aiProductCode: string): Promise<RiskResult> {
    const response = await fetch(
      `${AI_API_BASE}/api/risk/product/${encodeURIComponent(aiProductCode)}`
    )
    if (!response.ok) {
      throw new Error(`Risk API error: ${response.status} ${response.statusText}`)
    }
    return response.json() as Promise<RiskResult>
  },

  async runRiskManual(stats: RiskInput): Promise<RiskResult> {
    const response = await fetch(`${AI_API_BASE}/api/risk`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(stats),
    })
    if (!response.ok) {
      throw new Error(`Risk API error: ${response.status} ${response.statusText}`)
    }
    return response.json() as Promise<RiskResult>
  },

  async computeRiskStatsFromDB(variantId: string): Promise<RiskInput> {
    const { tenantId } = getAuth()

    const { data, error } = await supabase
      .from('sale_items')
      .select('quantity, line_total, sales!inner(created_at, tenant_id, status)')
      .eq('variant_id', variantId)
      .eq('sales.tenant_id', tenantId)
      .neq('sales.status', 'voided')

    if (error) throw new Error(error.message)

    const rows = (data ?? []).sort((a: any, b: any) => {
      const aDate = a.sales?.created_at ?? ''
      const bDate = b.sales?.created_at ?? ''
      return aDate < bDate ? -1 : aDate > bDate ? 1 : 0
    })
    if (rows.length === 0) {
      return { avg_qty: 0, std_qty: 0, total_qty: 0, revenue: 0, txns: 0, days: 0, cv: 0, avg_txn_revenue: 0, days_since_last_sale: 0 }
    }

    const quantities = rows.map((r: any) => Number(r.quantity))
    const revenues   = rows.map((r: any) => Number(r.line_total))
    const total_qty  = quantities.reduce((a, b) => a + b, 0)
    const revenue    = revenues.reduce((a, b) => a + b, 0)
    const avg_qty    = total_qty / rows.length
    const variance   = quantities.map(q => Math.pow(q - avg_qty, 2)).reduce((a, b) => a + b, 0) / rows.length
    const std_qty    = Math.sqrt(variance)

    const firstDate = new Date((rows[0] as any).sales?.created_at ?? (rows[0] as any).created_at)
    const lastDate  = new Date((rows[rows.length - 1] as any).sales?.created_at ?? (rows[rows.length - 1] as any).created_at)
    const today     = new Date()
    const days      = Math.max(1, Math.ceil((lastDate.getTime() - firstDate.getTime()) / (1000 * 60 * 60 * 24)))
    const days_since_last_sale = Math.ceil((today.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24))

    return {
      avg_qty:             Math.round(avg_qty * 100) / 100,
      std_qty:             Math.round(std_qty * 100) / 100,
      total_qty,
      revenue:             Math.round(revenue * 100) / 100,
      txns:                rows.length,
      days,
      cv:                  avg_qty > 0 ? Math.round((std_qty / avg_qty) * 100) / 100 : 0,
      avg_txn_revenue:     Math.round((revenue / rows.length) * 100) / 100,
      days_since_last_sale,
    }
  },

  async saveRiskCache(
    variantId: string,
    aiProductCode: string | null,
    result: RiskResult,
    inputParams?: RiskInput
  ): Promise<void> {
    const { tenantId, userId } = getAuth()
    const { error } = await supabase
      .from('ai_risk_cache')
      .insert({
        tenant_id: tenantId,
        variant_id: variantId,
        ai_product_code: aiProductCode,
        risk_label: result.risk_label,
        risk_level: result.risk_level,
        confidence_pct: result.confidence_pct,
        confidence_low: result.confidence_low,
        confidence_medium: result.confidence_medium,
        confidence_high: result.confidence_high,
        explanation: result.explanation,
        input_params: inputParams ?? null,
        requested_by: userId,
      } as any)
    if (error) throw new Error(error.message)
  },

  async getRiskHistory(variantId?: string): Promise<RiskCacheEntry[]> {
    const { tenantId } = getAuth()
    let query = supabase
      .from('ai_risk_cache')
      .select('id, variant_id, ai_product_code, risk_label, risk_level, confidence_pct, confidence_low, confidence_medium, confidence_high, explanation, input_params, created_at')
      .eq('tenant_id', tenantId)
    if (variantId) {
      query = query.eq('variant_id', variantId)
    }
    const { data, error } = await query
      .order('created_at', { ascending: false })
      .limit(10)
    if (error) throw new Error(error.message)
    return (data ?? []).map((r: any) => ({
      id: r.id,
      variantId: r.variant_id,
      aiProductCode: r.ai_product_code,
      riskLabel: r.risk_label,
      riskLevel: r.risk_level,
      confidencePct: r.confidence_pct,
      confidenceLow: r.confidence_low,
      confidenceMedium: r.confidence_medium,
      confidenceHigh: r.confidence_high,
      explanation: r.explanation,
      inputParams: r.input_params,
      createdAt: r.created_at,
    }))
  },

  async computeExpiryPredictions(): Promise<ExpiryPrediction[]> {
    const { tenantId } = getAuth()
    const today = new Date()

    const { data: batches, error: batchErr } = await supabase
      .from('inventory_batches')
      .select('id, batch_number, quantity_remaining, expiry_date, variant_id, product_variants!inner(products!inner(name))')
      .eq('tenant_id', tenantId)
      .not('expiry_date', 'is', null)
      .neq('quantity_remaining', 0)
      .order('expiry_date', { ascending: true })

    if (batchErr) throw new Error(batchErr.message)
    if (!batches || batches.length === 0) return []

    const variantIds = [...new Set(batches.map((b: any) => b.variant_id))]
    const cutoff = new Date(today)
    cutoff.setDate(today.getDate() - 30)

    const { data: movements, error: movErr } = await supabase
      .from('stock_movements')
      .select('variant_id, quantity')
      .eq('tenant_id', tenantId)
      .eq('type', 'sale_out')
      .in('variant_id', variantIds)
      .gte('created_at', cutoff.toISOString())

    if (movErr) throw new Error(movErr.message)

    const totalSold: Record<string, number> = {}
    for (const m of movements ?? []) {
      totalSold[m.variant_id] = (totalSold[m.variant_id] ?? 0) + m.quantity
    }
    const velocityByVariant: Record<string, number> = {}
    for (const vid of variantIds) {
      velocityByVariant[vid] = (totalSold[vid] ?? 0) / 30
    }

    const predictions: ExpiryPrediction[] = []
    for (const batch of batches as any[]) {
      const expiry = new Date(batch.expiry_date)
      const daysUntilExpiry = Math.ceil((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
      if (daysUntilExpiry < 0) continue

      const velocity = velocityByVariant[batch.variant_id] ?? 0
      const predictedSold = velocity * daysUntilExpiry
      const predictedUnitsRemaining = Math.max(0, batch.quantity_remaining - predictedSold)

      const urgencyLevel: ExpiryPrediction['urgencyLevel'] =
        daysUntilExpiry <= 7  ? 'immediate'   :
        daysUntilExpiry <= 30 ? 'short_term'  :
        'long_term'

      const recommendation =
        urgencyLevel === 'immediate'  ? 'Apply immediate discount or mark as waste' :
        urgencyLevel === 'short_term' ? 'Consider promotional pricing to clear stock' :
        'Monitor — restock carefully'

      predictions.push({
        batchId: batch.id,
        variantId: batch.variant_id,
        batchNumber: batch.batch_number,
        productName: batch.product_variants?.products?.name ?? 'Unknown',
        quantityRemaining: batch.quantity_remaining,
        expiryDate: batch.expiry_date,
        daysUntilExpiry,
        salesVelocity: Math.round(velocity * 100) / 100,
        predictedUnitsRemaining: Math.round(predictedUnitsRemaining * 10) / 10,
        urgencyLevel,
        recommendation,
      })
    }

    return predictions
  },

  // ── RECOMMENDATIONS ───────────────────────────────────────────────────────────

  async runRecommendations(aiProductCode: string, topN: number): Promise<RecommendationResult> {
    const response = await fetch(
      `${AI_API_BASE}/api/recommend/both/${encodeURIComponent(aiProductCode)}?top_n=${topN}`
    )
    if (!response.ok) {
      throw new Error(`Recommendations API error: ${response.status} ${response.statusText}`)
    }
    return response.json() as Promise<RecommendationResult>
  },

  async saveRecommendationCache(
    variantId: string,
    aiProductCode: string,
    result: RecommendationResult
  ): Promise<void> {
    const { tenantId, userId } = getAuth()
    const { error } = await supabase
      .from('ai_recommendation_cache')
      .insert({
        tenant_id: tenantId,
        variant_id: variantId,
        ai_product_code: aiProductCode,
        cf_results: result.collaborative_filtering.recommendations as any,
        cf_total: result.collaborative_filtering.total,
        rules_results: result.association_rules.recommendations as any,
        rules_total: result.association_rules.total,
        requested_by: userId,
      } as any)
    if (error) throw new Error(error.message)
  },

  async getRecommendationHistory(variantId?: string): Promise<RecommendationCacheEntry[]> {
    const { tenantId } = getAuth()
    let query = supabase
      .from('ai_recommendation_cache')
      .select('id, variant_id, ai_product_code, cf_results, cf_total, rules_results, rules_total, created_at')
      .eq('tenant_id', tenantId)
    if (variantId) {
      query = query.eq('variant_id', variantId)
    }
    const { data, error } = await query
      .order('created_at', { ascending: false })
      .limit(10)
    if (error) throw new Error(error.message)
    return (data ?? []).map((r: any) => ({
      id: r.id,
      variantId: r.variant_id,
      aiProductCode: r.ai_product_code,
      cfResults: r.cf_results ?? [],
      cfTotal: r.cf_total,
      rulesResults: r.rules_results ?? [],
      rulesTotal: r.rules_total,
      createdAt: r.created_at,
    }))
  },
}

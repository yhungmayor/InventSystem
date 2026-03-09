import { supabase } from '@/lib/supabase'
import type { KPIData, RevenueDataPoint, TopProductData, RecentActivity } from '@/stores/dashboardStore'

export interface DashboardKpisResult {
  kpis: {
    todaysRevenue: number
    todaysSalesCount: number
    totalProducts: number
    lowStockCount: number
    expiringSoonCount: number
    activeCustomers: number
    pendingPOs: number
    aiRiskAlerts: number
    monthlyRevenue: number
  }
  revenueTrend: Array<{ date: string; revenue: number }>
  topProducts: Array<{ name: string; unitsSold: number }>
}

export const dashboardService = {
  /**
   * Fetch all dashboard data via a single RPC call.
   * Uses the get_dashboard_kpis PostgreSQL function.
   */
  async getDashboardKpis(
    tenantId: string,
    warehouseId: string | null,
    period: string,
  ): Promise<DashboardKpisResult> {
    const { data, error } = await (supabase.rpc as any)('get_dashboard_kpis', {
      p_tenant_id: tenantId,
      p_warehouse_id: warehouseId ?? null,
      p_period: period,
    })
    if (error) throw new Error(error.message)
    return data as DashboardKpisResult
  },

  /**
   * Fetch KPI card data for the current tenant.
   * Uses counts and aggregations from various tables.
   */
  async fetchKPIs(tenantId: string, _warehouseId?: string): Promise<KPIData> {
    const today = new Date().toISOString().split('T')[0]

    // Run queries in parallel for performance
    const [
      salesResult,
      productsResult,
      lowStockResult,
      expiringResult,
      customersResult,
      pendingPOsResult,
      riskResult,
    ] = await Promise.all([
      // Today's sales
      supabase
        .from('sales')
        .select('total')
        .eq('tenant_id', tenantId)
        .gte('created_at', `${today}T00:00:00`)
        .eq('status', 'completed'),

      // Total active products
      supabase
        .from('products')
        .select('id', { count: 'exact', head: true })
        .eq('tenant_id', tenantId)
        .eq('is_active', true),

      // Low stock count (inventory_levels where total_quantity <= reorder_point)
      supabase
        .from('inventory_levels')
        .select('id', { count: 'exact', head: true })
        .eq('tenant_id', tenantId)
        .filter('total_quantity', 'lte', 'reorder_point'),

      // Expiring soon (batches expiring within 30 days)
      supabase
        .from('inventory_batches')
        .select('id', { count: 'exact', head: true })
        .eq('tenant_id', tenantId)
        .gt('quantity_remaining', 0)
        .lte('expiry_date', new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0])
        .gte('expiry_date', today),

      // Active customers
      supabase
        .from('customers')
        .select('id', { count: 'exact', head: true })
        .eq('tenant_id', tenantId)
        .eq('is_active', true),

      // Pending POs (draft or sent)
      supabase
        .from('purchase_orders')
        .select('id', { count: 'exact', head: true })
        .eq('tenant_id', tenantId)
        .in('status', ['draft', 'sent']),

      // AI risk alerts (high risk)
      supabase
        .from('ai_risk_cache')
        .select('id', { count: 'exact', head: true })
        .eq('tenant_id', tenantId)
        .eq('risk_level', 2),
    ])

    const todaysSales = salesResult.data || []
    const todaysRevenue = todaysSales.reduce((sum, s) => sum + Number(s.total), 0)

    return {
      todaysRevenue,
      todaysSalesCount: todaysSales.length,
      totalProducts: productsResult.count || 0,
      lowStockCount: lowStockResult.count || 0,
      expiringSoonCount: expiringResult.count || 0,
      activeCustomers: customersResult.count || 0,
      pendingPOs: pendingPOsResult.count || 0,
      aiRiskAlerts: riskResult.count || 0,
    }
  },

  /**
   * Fetch revenue trend data from daily_snapshots.
   */
  async fetchRevenueTrend(tenantId: string, days: number): Promise<RevenueDataPoint[]> {
    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().split('T')[0]

    const { data, error } = await supabase
      .from('daily_snapshots')
      .select('snapshot_date, total_revenue')
      .eq('tenant_id', tenantId)
      .gte('snapshot_date', startDate)
      .order('snapshot_date', { ascending: true })

    if (error || !data) return []

    return data.map((d) => ({
      date: d.snapshot_date,
      revenue: Number(d.total_revenue),
    }))
  },

  /**
   * Fetch top products by units sold (from daily_product_snapshots, last 30 days).
   */
  async fetchTopProducts(tenantId: string, limit = 5): Promise<TopProductData[]> {
    const startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]

    // Get aggregated product snapshots
    const { data, error } = await supabase
      .from('daily_product_snapshots')
      .select('variant_id, quantity_sold')
      .eq('tenant_id', tenantId)
      .gte('snapshot_date', startDate)

    if (error || !data || data.length === 0) return []

    // Aggregate by variant_id
    const variantTotals = new Map<string, number>()
    for (const row of data) {
      const current = variantTotals.get(row.variant_id) || 0
      variantTotals.set(row.variant_id, current + row.quantity_sold)
    }

    // Get top N variant IDs
    const topVariantIds = [...variantTotals.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([id]) => id)

    if (topVariantIds.length === 0) return []

    // Fetch product names for these variants
    const { data: variants } = await supabase
      .from('product_variants')
      .select('id, products(name)')
      .in('id', topVariantIds)

    const nameMap = new Map<string, string>()
    for (const v of variants || []) {
      nameMap.set(v.id, (v as any).products?.name || 'Unknown')
    }

    return topVariantIds.map((id) => ({
      name: nameMap.get(id) || 'Unknown',
      unitsSold: variantTotals.get(id) || 0,
    }))
  },

  /**
   * Fetch recent audit log entries.
   */
  async fetchRecentActivity(tenantId: string, limit = 10): Promise<RecentActivity[]> {
    const { data, error } = await supabase
      .from('audit_log')
      .select('id, action, entity_type, entity_id, created_at, profiles(full_name)')
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: false })
      .limit(limit)

    if (error || !data) return []

    return data.map((entry) => ({
      id: entry.id,
      action: entry.action,
      entityType: entry.entity_type,
      entityId: entry.entity_id,
      userName: (entry as any).profiles?.full_name || 'System',
      createdAt: entry.created_at,
    }))
  },
}

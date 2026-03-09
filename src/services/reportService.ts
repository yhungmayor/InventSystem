import { supabase } from '@/lib/supabase'
import type {
  ReportKPIs,
  ReportKPIComparison,
  ReportDateRange,
  CategoryRevenue,
  StockHealthBucket,
  WarehouseReportRow,
  AuditLogFilters,
  AuditLogPage,
  AuditLogEntry,
  DailySnapshot,
} from '@/types'

// ─── Helpers ────────────────────────────────────────────────

/** Return ISO date string (yyyy-mm-dd) N days before today. */
function daysAgo(n: number): string {
  return new Date(Date.now() - n * 86_400_000).toISOString().split('T')[0]
}

/** Today as ISO date. */
function today(): string {
  return new Date().toISOString().split('T')[0]
}

/** Compute percentage change — returns null when previous is zero. */
function pctChange(current: number, previous: number): number | null {
  if (previous === 0) return current > 0 ? 100 : null
  return Math.round(((current - previous) / previous) * 100)
}

// ─── KPI aggregation ────────────────────────────────────────

/**
 * Aggregate KPIs over a date range.
 *
 * Attempts daily_snapshots first (pre-computed).
 * Falls back to live queries against sales/returns/customers tables
 * when snapshots are empty (e.g. snapshot cron hasn't run yet).
 */
async function fetchKPIs(
  tenantId: string,
  range: ReportDateRange,
): Promise<ReportKPIs> {
  // 1. Try pre-computed snapshots
  const { data: snaps } = await supabase
    .from('daily_snapshots')
    .select('*')
    .eq('tenant_id', tenantId)
    .gte('snapshot_date', range.from)
    .lte('snapshot_date', range.to)

  if (snaps && snaps.length > 0) {
    return aggregateSnapshots(snaps as DailySnapshot[])
  }

  // 2. Fallback: live queries
  return fetchKPIsLive(tenantId, range)
}

/** Sum pre-computed daily_snapshots into a single KPI object. */
function aggregateSnapshots(snaps: DailySnapshot[]): ReportKPIs {
  const totals: ReportKPIs = {
    totalRevenue: 0,
    totalSales: 0,
    totalProfit: 0,
    totalUnitsSold: 0,
    totalReturns: 0,
    totalRefundAmount: 0,
    avgOrderValue: 0,
    newCustomers: 0,
  }

  for (const s of snaps) {
    totals.totalRevenue += Number(s.total_revenue)
    totals.totalSales += Number(s.total_sales_count)
    totals.totalProfit += Number(s.total_profit)
    totals.totalUnitsSold += Number(s.total_units_sold)
    totals.totalReturns += Number(s.total_returns_count)
    totals.totalRefundAmount += Number(s.total_refund_amount)
    totals.newCustomers += Number(s.new_customers_count)
  }

  totals.avgOrderValue = totals.totalSales > 0
    ? totals.totalRevenue / totals.totalSales
    : 0

  return totals
}

/** Live-query fallback when snapshots aren't available. */
async function fetchKPIsLive(
  tenantId: string,
  range: ReportDateRange,
): Promise<ReportKPIs> {
  const [salesRes, returnsRes, customersRes] = await Promise.all([
    supabase
      .from('sales')
      .select('total, tax_amount, discount_amount, status, items:sale_items(quantity, cost_price, unit_price)')
      .eq('tenant_id', tenantId)
      .gte('created_at', `${range.from}T00:00:00`)
      .lte('created_at', `${range.to}T23:59:59`)
      .eq('status', 'completed'),

    supabase
      .from('returns')
      .select('total_refund')
      .eq('tenant_id', tenantId)
      .gte('created_at', `${range.from}T00:00:00`)
      .lte('created_at', `${range.to}T23:59:59`),

    supabase
      .from('customers')
      .select('id', { count: 'exact', head: true })
      .eq('tenant_id', tenantId)
      .gte('created_at', `${range.from}T00:00:00`)
      .lte('created_at', `${range.to}T23:59:59`),
  ])

  const sales = salesRes.data || []
  const returns = returnsRes.data || []

  let totalRevenue = 0
  let totalUnitsSold = 0
  let totalCost = 0

  for (const s of sales) {
    totalRevenue += Number(s.total)
    const items = (s as any).items || []
    for (const item of items) {
      totalUnitsSold += Number(item.quantity)
      totalCost += Number(item.cost_price || 0) * Number(item.quantity)
    }
  }

  const totalRefundAmount = returns.reduce((sum, r) => sum + Number(r.total_refund), 0)

  return {
    totalRevenue,
    totalSales: sales.length,
    totalProfit: totalRevenue - totalCost,
    totalUnitsSold,
    totalReturns: returns.length,
    totalRefundAmount,
    avgOrderValue: sales.length > 0 ? totalRevenue / sales.length : 0,
    newCustomers: customersRes.count || 0,
  }
}

// ─── Period comparison ──────────────────────────────────────

/**
 * Fetch KPIs for the given range and the equivalent previous period,
 * then compute percentage changes.
 */
async function fetchKPIComparison(
  tenantId: string,
  range: ReportDateRange,
): Promise<ReportKPIComparison> {
  // Calculate previous period of equal length
  const fromDate = new Date(range.from)
  const toDate = new Date(range.to)
  const periodDays = Math.round((toDate.getTime() - fromDate.getTime()) / 86_400_000) + 1

  const prevTo = new Date(fromDate.getTime() - 86_400_000)
  const prevFrom = new Date(prevTo.getTime() - (periodDays - 1) * 86_400_000)

  const prevRange: ReportDateRange = {
    from: prevFrom.toISOString().split('T')[0],
    to: prevTo.toISOString().split('T')[0],
    label: 'Previous Period',
  }

  const [current, previous] = await Promise.all([
    fetchKPIs(tenantId, range),
    fetchKPIs(tenantId, prevRange),
  ])

  const keys = Object.keys(current) as (keyof ReportKPIs)[]
  const changes = {} as Record<keyof ReportKPIs, number | null>
  for (const k of keys) {
    changes[k] = pctChange(current[k], previous[k])
  }

  return { current, previous, changes }
}

// ─── Revenue over time ──────────────────────────────────────

export interface RevenueDataPoint {
  date: string
  revenue: number
  profit: number
}

/**
 * Revenue + profit by day for the given range.
 * Uses daily_snapshots when available, otherwise aggregates from sales.
 */
async function fetchRevenueOverTime(
  tenantId: string,
  range: ReportDateRange,
): Promise<RevenueDataPoint[]> {
  // Try snapshots first
  const { data: snaps } = await supabase
    .from('daily_snapshots')
    .select('snapshot_date, total_revenue, total_profit')
    .eq('tenant_id', tenantId)
    .gte('snapshot_date', range.from)
    .lte('snapshot_date', range.to)
    .order('snapshot_date', { ascending: true })

  if (snaps && snaps.length > 0) {
    return snaps.map((s) => ({
      date: s.snapshot_date,
      revenue: Number(s.total_revenue),
      profit: Number(s.total_profit),
    }))
  }

  // Fallback: group sales by date
  const { data: sales } = await supabase
    .from('sales')
    .select('total, created_at')
    .eq('tenant_id', tenantId)
    .eq('status', 'completed')
    .gte('created_at', `${range.from}T00:00:00`)
    .lte('created_at', `${range.to}T23:59:59`)
    .order('created_at', { ascending: true })

  if (!sales) return []

  const byDate = new Map<string, { revenue: number; profit: number }>()
  for (const s of sales) {
    const d = s.created_at.split('T')[0]
    const entry = byDate.get(d) || { revenue: 0, profit: 0 }
    entry.revenue += Number(s.total)
    // Can't compute cost per-item in fallback — profit ≈ revenue for now
    entry.profit += Number(s.total)
    byDate.set(d, entry)
  }

  return [...byDate.entries()].map(([date, v]) => ({
    date,
    revenue: v.revenue,
    profit: v.profit,
  }))
}

// ─── Sales by category ──────────────────────────────────────

async function fetchSalesByCategory(
  tenantId: string,
  range: ReportDateRange,
): Promise<CategoryRevenue[]> {
  // Get completed sale items with product→category join
  const { data } = await supabase
    .from('sale_items')
    .select(`
      quantity, line_total,
      variant:product_variants!inner(
        product:products!inner(
          category:categories(id, name)
        )
      ),
      sale:sales!inner(tenant_id, status, created_at)
    `)
    .eq('sale.tenant_id', tenantId)
    .eq('sale.status', 'completed')
    .gte('sale.created_at', `${range.from}T00:00:00`)
    .lte('sale.created_at', `${range.to}T23:59:59`)

  if (!data) return []

  const catMap = new Map<string, CategoryRevenue>()

  for (const item of data) {
    const cat = (item as any).variant?.product?.category
    const catId = cat?.id || 'uncategorised'
    const catName = cat?.name || 'Uncategorised'

    const existing = catMap.get(catId) || {
      categoryId: catId,
      categoryName: catName,
      revenue: 0,
      unitsSold: 0,
    }
    existing.revenue += Number(item.line_total)
    existing.unitsSold += Number(item.quantity)
    catMap.set(catId, existing)
  }

  return [...catMap.values()].sort((a, b) => b.revenue - a.revenue)
}

// ─── Top products ───────────────────────────────────────────

export interface TopProductRow {
  name: string
  sku: string
  unitsSold: number
  revenue: number
}

async function fetchTopProducts(
  tenantId: string,
  range: ReportDateRange,
  limit = 10,
): Promise<TopProductRow[]> {
  const { data } = await supabase
    .from('sale_items')
    .select(`
      quantity, line_total,
      variant:product_variants!inner(
        sku,
        product:products!inner(name)
      ),
      sale:sales!inner(tenant_id, status, created_at)
    `)
    .eq('sale.tenant_id', tenantId)
    .eq('sale.status', 'completed')
    .gte('sale.created_at', `${range.from}T00:00:00`)
    .lte('sale.created_at', `${range.to}T23:59:59`)

  if (!data) return []

  const productMap = new Map<string, TopProductRow>()

  for (const item of data) {
    const variant = (item as any).variant
    const name = variant?.product?.name || 'Unknown'
    const sku = variant?.sku || ''

    const existing = productMap.get(sku) || { name, sku, unitsSold: 0, revenue: 0 }
    existing.unitsSold += Number(item.quantity)
    existing.revenue += Number(item.line_total)
    productMap.set(sku, existing)
  }

  return [...productMap.values()]
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, limit)
}

// ─── Stock health ───────────────────────────────────────────

async function fetchStockHealth(tenantId: string): Promise<StockHealthBucket[]> {
  const { data } = await supabase
    .from('inventory_levels')
    .select('total_quantity, reorder_point, reorder_quantity')
    .eq('tenant_id', tenantId)

  if (!data) {
    return [
      { label: 'Healthy', count: 0, color: '#22c55e' },
      { label: 'Low Stock', count: 0, color: '#f59e0b' },
      { label: 'Out of Stock', count: 0, color: '#ef4444' },
      { label: 'Overstocked', count: 0, color: '#6366f1' },
    ]
  }

  let healthy = 0
  let low = 0
  let outOfStock = 0
  let overstocked = 0

  for (const row of data) {
    const qty = Number(row.total_quantity)
    const reorder = Number(row.reorder_point)
    const reorderQty = Number(row.reorder_quantity)

    if (qty <= 0) outOfStock++
    else if (qty <= reorder) low++
    else if (qty > reorder + reorderQty * 2) overstocked++
    else healthy++
  }

  return [
    { label: 'Healthy', count: healthy, color: '#22c55e' },
    { label: 'Low Stock', count: low, color: '#f59e0b' },
    { label: 'Out of Stock', count: outOfStock, color: '#ef4444' },
    { label: 'Overstocked', count: overstocked, color: '#6366f1' },
  ]
}

// ─── Warehouse comparison ───────────────────────────────────

async function fetchWarehouseComparison(
  tenantId: string,
  range: ReportDateRange,
): Promise<WarehouseReportRow[]> {
  // Get warehouses
  const { data: warehouses } = await supabase
    .from('warehouses')
    .select('id, name')
    .eq('tenant_id', tenantId)
    .eq('is_active', true)

  if (!warehouses || warehouses.length === 0) return []

  // Get sales grouped by warehouse
  const { data: sales } = await supabase
    .from('sales')
    .select('warehouse_id, total')
    .eq('tenant_id', tenantId)
    .eq('status', 'completed')
    .gte('created_at', `${range.from}T00:00:00`)
    .lte('created_at', `${range.to}T23:59:59`)

  // Get inventory levels per warehouse
  const { data: levels } = await supabase
    .from('inventory_levels')
    .select('warehouse_id, total_quantity, reorder_point')
    .eq('tenant_id', tenantId)

  const salesMap = new Map<string, { revenue: number; count: number }>()
  for (const s of sales || []) {
    const entry = salesMap.get(s.warehouse_id) || { revenue: 0, count: 0 }
    entry.revenue += Number(s.total)
    entry.count++
    salesMap.set(s.warehouse_id, entry)
  }

  const invMap = new Map<string, { products: number; lowStock: number }>()
  for (const lv of levels || []) {
    const entry = invMap.get(lv.warehouse_id) || { products: 0, lowStock: 0 }
    entry.products++
    if (Number(lv.total_quantity) <= Number(lv.reorder_point)) entry.lowStock++
    invMap.set(lv.warehouse_id, entry)
  }

  return warehouses.map((wh) => {
    const s = salesMap.get(wh.id) || { revenue: 0, count: 0 }
    const inv = invMap.get(wh.id) || { products: 0, lowStock: 0 }
    return {
      warehouseId: wh.id,
      warehouseName: wh.name,
      totalRevenue: s.revenue,
      totalSales: s.count,
      totalProducts: inv.products,
      lowStockCount: inv.lowStock,
    }
  })
}

// ─── Audit log ──────────────────────────────────────────────

async function fetchAuditLog(
  tenantId: string,
  filters: AuditLogFilters,
  page = 1,
  pageSize = 25,
): Promise<AuditLogPage> {
  let query = supabase
    .from('audit_log')
    .select('*, profiles(full_name, avatar_url)', { count: 'exact' })
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending: false })

  if (filters.dateFrom) {
    query = query.gte('created_at', `${filters.dateFrom}T00:00:00`)
  }
  if (filters.dateTo) {
    query = query.lte('created_at', `${filters.dateTo}T23:59:59`)
  }
  if (filters.userId) {
    query = query.eq('profile_id', filters.userId)
  }
  if (filters.action) {
    query = query.eq('action', filters.action)
  }
  if (filters.entityType) {
    query = query.eq('entity_type', filters.entityType)
  }
  if (filters.search) {
    query = query.or(`entity_id.ilike.%${filters.search}%,action.ilike.%${filters.search}%`)
  }

  // Pagination
  const from = (page - 1) * pageSize
  const to = from + pageSize - 1
  query = query.range(from, to)

  const { data, count, error } = await query

  if (error || !data) {
    return { entries: [], total: 0, page, pageSize }
  }

  const entries: AuditLogEntry[] = data.map((row) => ({
    id: row.id,
    tenant_id: row.tenant_id,
    profile_id: row.profile_id,
    action: row.action,
    entity_type: row.entity_type,
    entity_id: row.entity_id,
    old_values: row.old_values as Record<string, unknown> | null,
    new_values: row.new_values as Record<string, unknown> | null,
    ip_address: row.ip_address,
    created_at: row.created_at,
    user: (row as any).profiles
      ? {
          id: row.profile_id,
          tenant_id: row.tenant_id,
          full_name: (row as any).profiles.full_name,
          avatar_url: (row as any).profiles.avatar_url,
          phone: null,
          role_id: '',
          is_active: true,
          created_at: '',
          updated_at: '',
        }
      : undefined,
  }))

  return { entries, total: count || 0, page, pageSize }
}

/** Get distinct action values from audit_log for filter dropdown. */
async function fetchAuditActions(tenantId: string): Promise<string[]> {
  const { data } = await supabase
    .from('audit_log')
    .select('action')
    .eq('tenant_id', tenantId)
    .limit(500)

  if (!data) return []
  const unique = [...new Set(data.map((r) => r.action))]
  return unique.sort()
}

/** Get distinct entity_type values from audit_log for filter dropdown. */
async function fetchAuditEntityTypes(tenantId: string): Promise<string[]> {
  const { data } = await supabase
    .from('audit_log')
    .select('entity_type')
    .eq('tenant_id', tenantId)
    .limit(500)

  if (!data) return []
  const unique = [...new Set(data.map((r) => r.entity_type))]
  return unique.sort()
}

/** Get distinct users from audit_log for filter dropdown. */
async function fetchAuditUsers(
  tenantId: string,
): Promise<{ id: string; name: string }[]> {
  const { data } = await supabase
    .from('profiles')
    .select('id, full_name')
    .eq('tenant_id', tenantId)
    .eq('is_active', true)
    .order('full_name')

  if (!data) return []
  return data.map((p) => ({ id: p.id, name: p.full_name }))
}

// ─── Export helpers ─────────────────────────────────────────

async function exportAuditLogToExcel(
  tenantId: string,
  filters: AuditLogFilters,
): Promise<void> {
  // Fetch all matching entries (no pagination)
  let query = supabase
    .from('audit_log')
    .select('*, profiles(full_name)')
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending: false })

  if (filters.dateFrom) query = query.gte('created_at', `${filters.dateFrom}T00:00:00`)
  if (filters.dateTo) query = query.lte('created_at', `${filters.dateTo}T23:59:59`)
  if (filters.userId) query = query.eq('profile_id', filters.userId)
  if (filters.action) query = query.eq('action', filters.action)
  if (filters.entityType) query = query.eq('entity_type', filters.entityType)
  if (filters.search) {
    query = query.or(`entity_id.ilike.%${filters.search}%,action.ilike.%${filters.search}%`)
  }

  const { data } = await query.limit(5000)
  if (!data || data.length === 0) return

  const XLSX = await import('xlsx')

  const rows = data.map((row) => ({
    Timestamp: row.created_at,
    User: (row as any).profiles?.full_name || 'System',
    Action: row.action,
    'Entity Type': row.entity_type,
    'Entity ID': row.entity_id || '',
    'IP Address': row.ip_address || '',
    'Old Values': row.old_values ? JSON.stringify(row.old_values) : '',
    'New Values': row.new_values ? JSON.stringify(row.new_values) : '',
  }))

  const ws = XLSX.utils.json_to_sheet(rows)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Audit Log')
  XLSX.writeFile(wb, `audit-log-${today()}.xlsx`)
}

async function exportReportToExcel(
  data: {
    kpis: ReportKPIComparison
    revenueData: RevenueDataPoint[]
    categoryData: CategoryRevenue[]
    topProducts: TopProductRow[]
    stockHealth: StockHealthBucket[]
    warehouseData: WarehouseReportRow[]
  },
  rangeLabel: string,
): Promise<void> {
  const XLSX = await import('xlsx')
  const wb = XLSX.utils.book_new()

  // KPIs sheet
  const kpiRows = [
    { Metric: 'Total Revenue', Current: data.kpis.current.totalRevenue, Previous: data.kpis.previous.totalRevenue, 'Change %': data.kpis.changes.totalRevenue },
    { Metric: 'Total Sales', Current: data.kpis.current.totalSales, Previous: data.kpis.previous.totalSales, 'Change %': data.kpis.changes.totalSales },
    { Metric: 'Total Profit', Current: data.kpis.current.totalProfit, Previous: data.kpis.previous.totalProfit, 'Change %': data.kpis.changes.totalProfit },
    { Metric: 'Units Sold', Current: data.kpis.current.totalUnitsSold, Previous: data.kpis.previous.totalUnitsSold, 'Change %': data.kpis.changes.totalUnitsSold },
    { Metric: 'Returns', Current: data.kpis.current.totalReturns, Previous: data.kpis.previous.totalReturns, 'Change %': data.kpis.changes.totalReturns },
    { Metric: 'Refund Amount', Current: data.kpis.current.totalRefundAmount, Previous: data.kpis.previous.totalRefundAmount, 'Change %': data.kpis.changes.totalRefundAmount },
    { Metric: 'Avg Order Value', Current: data.kpis.current.avgOrderValue, Previous: data.kpis.previous.avgOrderValue, 'Change %': data.kpis.changes.avgOrderValue },
    { Metric: 'New Customers', Current: data.kpis.current.newCustomers, Previous: data.kpis.previous.newCustomers, 'Change %': data.kpis.changes.newCustomers },
  ]
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(kpiRows), 'KPIs')

  // Revenue sheet
  if (data.revenueData.length > 0) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data.revenueData.map(r => ({
      Date: r.date, Revenue: r.revenue, Profit: r.profit,
    }))), 'Revenue')
  }

  // Categories sheet
  if (data.categoryData.length > 0) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data.categoryData.map(c => ({
      Category: c.categoryName, Revenue: c.revenue, 'Units Sold': c.unitsSold,
    }))), 'Categories')
  }

  // Top products sheet
  if (data.topProducts.length > 0) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data.topProducts.map(p => ({
      Product: p.name, SKU: p.sku, 'Units Sold': p.unitsSold, Revenue: p.revenue,
    }))), 'Top Products')
  }

  // Stock health sheet
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data.stockHealth.map(b => ({
    Status: b.label, Count: b.count,
  }))), 'Stock Health')

  // Warehouse sheet
  if (data.warehouseData.length > 0) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data.warehouseData.map(w => ({
      Warehouse: w.warehouseName, Revenue: w.totalRevenue, Sales: w.totalSales,
      Products: w.totalProducts, 'Low Stock': w.lowStockCount,
    }))), 'Warehouses')
  }

  XLSX.writeFile(wb, `report-${rangeLabel.toLowerCase().replace(/\s+/g, '-')}-${today()}.xlsx`)
}

// ─── Public API ─────────────────────────────────────────────

export const reportService = {
  // Date helpers
  daysAgo,
  today,

  // KPIs
  fetchKPIs,
  fetchKPIComparison,

  // Charts
  fetchRevenueOverTime,
  fetchSalesByCategory,
  fetchTopProducts,
  fetchStockHealth,

  // Warehouse
  fetchWarehouseComparison,

  // Audit log
  fetchAuditLog,
  fetchAuditActions,
  fetchAuditEntityTypes,
  fetchAuditUsers,

  // Export
  exportAuditLogToExcel,
  exportReportToExcel,
}

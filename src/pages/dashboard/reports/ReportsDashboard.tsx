import { useEffect, useState, useCallback } from 'react'
import {
  DollarSign, ShoppingCart, TrendingUp, TrendingDown,
  Package, RotateCcw, Users, CreditCard,
  Download, RefreshCw, BarChart3, Warehouse,
} from 'lucide-react'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, PieChart, Pie, Cell, Legend,
} from 'recharts'
import { useAuth } from '@/hooks/useAuth'
import { PermissionGate } from '@/components/common/PermissionGate'
import { reportService, type RevenueDataPoint, type TopProductRow } from '@/services/reportService'
import type {
  ReportPeriod, ReportDateRange, ReportKPIComparison,
  CategoryRevenue, StockHealthBucket, WarehouseReportRow,
} from '@/types'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { EmptyState } from '@/components/common/EmptyState'
import { formatCurrency, formatDate } from '@/lib/utils'
import toast from 'react-hot-toast'

// ─── Period presets ─────────────────────────────────────────

const PRESETS: { key: ReportPeriod; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: '7d', label: '7 Days' },
  { key: '30d', label: '30 Days' },
  { key: '90d', label: '90 Days' },
  { key: 'custom', label: 'Custom' },
]

function presetToRange(key: ReportPeriod): ReportDateRange {
  const t = reportService.today()
  switch (key) {
    case 'today':
      return { from: t, to: t, label: 'Today' }
    case '7d':
      return { from: reportService.daysAgo(6), to: t, label: 'Last 7 Days' }
    case '30d':
      return { from: reportService.daysAgo(29), to: t, label: 'Last 30 Days' }
    case '90d':
      return { from: reportService.daysAgo(89), to: t, label: 'Last 90 Days' }
    default:
      return { from: reportService.daysAgo(29), to: t, label: 'Custom' }
  }
}

// ─── Chart colours ──────────────────────────────────────────

const PIE_COLORS = ['#FF5500', '#111111', '#6366f1', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4', '#a855f7']

const TOOLTIP_STYLE = {
  fontFamily: 'JetBrains Mono',
  fontSize: 11,
  border: '2px solid #111',
  boxShadow: '4px 4px 0px #111',
}

// ─── Component ──────────────────────────────────────────────

export default function ReportsDashboard() {
  const { profile } = useAuth()
  const tenantId = profile?.tenant_id

  // Period state
  const [period, setPeriod] = useState<ReportPeriod>('30d')
  const [range, setRange] = useState<ReportDateRange>(presetToRange('30d'))
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')

  // Data
  const [kpis, setKpis] = useState<ReportKPIComparison | null>(null)
  const [revenueData, setRevenueData] = useState<RevenueDataPoint[]>([])
  const [categoryData, setCategoryData] = useState<CategoryRevenue[]>([])
  const [topProducts, setTopProducts] = useState<TopProductRow[]>([])
  const [stockHealth, setStockHealth] = useState<StockHealthBucket[]>([])
  const [warehouseData, setWarehouseData] = useState<WarehouseReportRow[]>([])

  const [isLoading, setIsLoading] = useState(true)
  const [isExporting, setIsExporting] = useState(false)

  // ── Handle period change ──────────────────────────────────

  const handlePeriodChange = (key: ReportPeriod) => {
    setPeriod(key)
    if (key !== 'custom') {
      setRange(presetToRange(key))
    }
  }

  const handleCustomApply = () => {
    if (!customFrom || !customTo) return
    if (customFrom > customTo) {
      toast.error('Start date must be before end date')
      return
    }
    setRange({
      from: customFrom,
      to: customTo,
      label: `${formatDate(customFrom, 'dd MMM')} – ${formatDate(customTo, 'dd MMM yyyy')}`,
    })
  }

  // ── Fetch data ────────────────────────────────────────────

  const fetchAll = useCallback(async () => {
    if (!tenantId) return
    setIsLoading(true)

    try {
      const [kpiResult, revenue, categories, products, stock, warehouses] = await Promise.all([
        reportService.fetchKPIComparison(tenantId, range),
        reportService.fetchRevenueOverTime(tenantId, range),
        reportService.fetchSalesByCategory(tenantId, range),
        reportService.fetchTopProducts(tenantId, range),
        reportService.fetchStockHealth(tenantId),
        reportService.fetchWarehouseComparison(tenantId, range),
      ])

      setKpis(kpiResult)
      setRevenueData(revenue)
      setCategoryData(categories)
      setTopProducts(products)
      setStockHealth(stock)
      setWarehouseData(warehouses)
    } catch {
      toast.error('Failed to load report data')
    } finally {
      setIsLoading(false)
    }
  }, [tenantId, range])

  useEffect(() => { fetchAll() }, [fetchAll])

  // ── Export handler ────────────────────────────────────────

  const handleExport = async () => {
    if (!kpis) return
    setIsExporting(true)
    try {
      await reportService.exportReportToExcel(
        { kpis, revenueData, categoryData, topProducts, stockHealth, warehouseData },
        range.label,
      )
      toast.success('Report exported successfully')
    } catch {
      toast.error('Export failed')
    } finally {
      setIsExporting(false)
    }
  }

  // ── Loading state ─────────────────────────────────────────

  if (isLoading && !kpis) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  const current = kpis?.current
  const changes = kpis?.changes

  return (
    <div>
      {/* ── Header ────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="font-heading font-bold text-2xl uppercase tracking-tight">
            Reports
          </h1>
          <p className="font-mono text-xs text-structural-light uppercase mt-1">
            {range.label} &middot; {formatDate(range.from, 'dd MMM')} – {formatDate(range.to, 'dd MMM yyyy')}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchAll}
            disabled={isLoading}
            className="p-2 border-2 border-structural text-structural hover:bg-surface transition-colors disabled:opacity-50"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
          <PermissionGate permission="reports.export">
            <button
              onClick={handleExport}
              disabled={isExporting || !kpis}
              className="flex items-center gap-2 px-4 py-2 bg-structural text-white font-mono text-xs font-bold uppercase hover:bg-gray-800 transition-colors disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              {isExporting ? 'Exporting…' : 'Export'}
            </button>
          </PermissionGate>
        </div>
      </div>

      {/* ── Period Selector ───────────────────────────────── */}
      <div className="bg-white border-2 border-structural p-4 mb-6">
        <div className="flex flex-wrap items-center gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.key}
              onClick={() => handlePeriodChange(p.key)}
              className={`px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider transition-colors ${
                period === p.key
                  ? 'bg-structural text-white'
                  : 'bg-surface text-structural-light hover:text-structural hover:bg-gray-200'
              }`}
            >
              {p.label}
            </button>
          ))}

          {period === 'custom' && (
            <div className="flex items-center gap-2 ml-2">
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="border-2 border-structural px-2 py-1.5 font-mono text-xs bg-white focus:outline-none focus:ring-1 focus:ring-accent-orange"
              />
              <span className="font-mono text-xs text-structural-light">to</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="border-2 border-structural px-2 py-1.5 font-mono text-xs bg-white focus:outline-none focus:ring-1 focus:ring-accent-orange"
              />
              <button
                onClick={handleCustomApply}
                className="px-3 py-1.5 bg-accent-orange text-white font-mono text-xs font-bold uppercase border-2 border-structural shadow-[2px_2px_0px_#111] hover:-translate-y-0.5 transition-all"
              >
                Apply
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── KPI Cards ─────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KPICard
          icon={<DollarSign className="w-5 h-5" />}
          label="Total Revenue"
          value={formatCurrency(current?.totalRevenue ?? 0)}
          change={changes?.totalRevenue}
          color="text-green-600"
          bgColor="bg-green-50"
        />
        <KPICard
          icon={<ShoppingCart className="w-5 h-5" />}
          label="Total Sales"
          value={(current?.totalSales ?? 0).toLocaleString()}
          change={changes?.totalSales}
          color="text-blue-600"
          bgColor="bg-blue-50"
        />
        <KPICard
          icon={<TrendingUp className="w-5 h-5" />}
          label="Total Profit"
          value={formatCurrency(current?.totalProfit ?? 0)}
          change={changes?.totalProfit}
          color="text-emerald-600"
          bgColor="bg-emerald-50"
        />
        <KPICard
          icon={<Package className="w-5 h-5" />}
          label="Units Sold"
          value={(current?.totalUnitsSold ?? 0).toLocaleString()}
          change={changes?.totalUnitsSold}
          color="text-structural"
          bgColor="bg-surface"
        />
        <KPICard
          icon={<RotateCcw className="w-5 h-5" />}
          label="Returns"
          value={(current?.totalReturns ?? 0).toLocaleString()}
          change={changes?.totalReturns}
          color="text-red-600"
          bgColor="bg-red-50"
          invertChange
        />
        <KPICard
          icon={<CreditCard className="w-5 h-5" />}
          label="Refund Amount"
          value={formatCurrency(current?.totalRefundAmount ?? 0)}
          change={changes?.totalRefundAmount}
          color="text-orange-600"
          bgColor="bg-orange-50"
          invertChange
        />
        <KPICard
          icon={<DollarSign className="w-5 h-5" />}
          label="Avg Order Value"
          value={formatCurrency(current?.avgOrderValue ?? 0)}
          change={changes?.avgOrderValue}
          color="text-violet-600"
          bgColor="bg-violet-50"
        />
        <KPICard
          icon={<Users className="w-5 h-5" />}
          label="New Customers"
          value={(current?.newCustomers ?? 0).toLocaleString()}
          change={changes?.newCustomers}
          color="text-purple-600"
          bgColor="bg-purple-50"
        />
      </div>

      {/* ── Charts Row 1 — Revenue + Category ─────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        {/* Revenue over time */}
        <div className="lg:col-span-2 bg-white border-2 border-structural p-6">
          <h2 className="font-heading font-bold text-sm uppercase tracking-tight mb-4">
            Revenue & Profit Trend
          </h2>

          {revenueData.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={revenueData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }}
                  tickFormatter={(d) => formatDate(d, 'dd/MM')}
                />
                <YAxis
                  tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }}
                  tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(value, name) => [
                    formatCurrency(Number(value)),
                    name === 'revenue' ? 'Revenue' : 'Profit',
                  ]}
                  labelFormatter={(label) => formatDate(String(label), 'dd MMM yyyy')}
                />
                <Line
                  type="monotone"
                  dataKey="revenue"
                  stroke="#FF5500"
                  strokeWidth={2}
                  dot={{ fill: '#FF5500', r: 2 }}
                  activeDot={{ r: 5 }}
                />
                <Line
                  type="monotone"
                  dataKey="profit"
                  stroke="#111111"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  dot={false}
                />
                <Legend
                  formatter={(value) => (
                    <span className="font-mono text-[10px] uppercase tracking-wider">
                      {value === 'revenue' ? 'Revenue' : 'Profit'}
                    </span>
                  )}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState
              icon={<TrendingUp className="w-10 h-10" />}
              title="No Revenue Data"
              description="Revenue data will appear once sales are recorded."
              className="py-12"
            />
          )}
        </div>

        {/* Category breakdown */}
        <div className="bg-white border-2 border-structural p-6">
          <h2 className="font-heading font-bold text-sm uppercase tracking-tight mb-4">
            Revenue by Category
          </h2>

          {categoryData.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={categoryData}
                  dataKey="revenue"
                  nameKey="categoryName"
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  label={({ name, percent }) =>
                    `${name} ${((percent ?? 0) * 100).toFixed(0)}%`
                  }
                  labelLine={false}
                  style={{ fontSize: 10, fontFamily: 'JetBrains Mono' }}
                >
                  {categoryData.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(value) => [formatCurrency(Number(value)), 'Revenue']}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState
              icon={<BarChart3 className="w-10 h-10" />}
              title="No Category Data"
              description="Category breakdown will appear with sales."
              className="py-12"
            />
          )}
        </div>
      </div>

      {/* ── Charts Row 2 — Top Products + Stock Health ────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        {/* Top products */}
        <div className="bg-white border-2 border-structural p-6">
          <h2 className="font-heading font-bold text-sm uppercase tracking-tight mb-4">
            Top 10 Products by Revenue
          </h2>

          {topProducts.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={topProducts} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis
                  type="number"
                  tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }}
                  tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={120}
                  tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }}
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(value, name) => [
                    name === 'revenue' ? formatCurrency(Number(value)) : Number(value).toLocaleString(),
                    name === 'revenue' ? 'Revenue' : 'Units',
                  ]}
                />
                <Bar dataKey="revenue" fill="#FF5500" name="revenue" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState
              icon={<Package className="w-10 h-10" />}
              title="No Product Data"
              description="Top products will appear when sales are made."
              className="py-12"
            />
          )}
        </div>

        {/* Stock health */}
        <div className="bg-white border-2 border-structural p-6">
          <h2 className="font-heading font-bold text-sm uppercase tracking-tight mb-4">
            Stock Health Distribution
          </h2>

          {stockHealth.some((b) => b.count > 0) ? (
            <>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={stockHealth}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }}
                  />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    formatter={(value) => [Number(value), 'SKUs']}
                  />
                  <Bar dataKey="count">
                    {stockHealth.map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>

              {/* Legend below chart */}
              <div className="flex flex-wrap items-center gap-4 mt-4 px-2">
                {stockHealth.map((b) => (
                  <div key={b.label} className="flex items-center gap-2">
                    <div className="w-3 h-3" style={{ backgroundColor: b.color }} />
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-structural">
                      {b.label}: {b.count}
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <EmptyState
              icon={<Warehouse className="w-10 h-10" />}
              title="No Inventory Data"
              description="Stock health will show once inventory is set up."
              className="py-12"
            />
          )}
        </div>
      </div>

      {/* ── Warehouse Comparison Table ────────────────────── */}
      {warehouseData.length > 0 && (
        <div className="bg-white border-2 border-structural p-6 mb-6">
          <h2 className="font-heading font-bold text-sm uppercase tracking-tight mb-4">
            Warehouse Comparison
          </h2>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead className="bg-structural text-white">
                <tr>
                  {['Warehouse', 'Revenue', 'Sales', 'Products', 'Low Stock'].map((h) => (
                    <th
                      key={h}
                      className="px-4 py-3 text-left font-mono text-xs font-bold uppercase tracking-wider border-b border-white/20"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {warehouseData.map((wh, i) => (
                  <tr
                    key={wh.warehouseId}
                    className={`border-b border-gray-100 ${i % 2 === 0 ? 'bg-white' : 'bg-surface/40'} hover:bg-amber-50/50 transition-colors`}
                  >
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-structural">
                      {wh.warehouseName}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-structural">
                      {formatCurrency(wh.totalRevenue)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-structural">
                      {wh.totalSales.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-structural">
                      {wh.totalProducts.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      <span className={wh.lowStockCount > 0 ? 'text-red-600 font-bold' : 'text-structural'}>
                        {wh.lowStockCount}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── KPI Card ───────────────────────────────────────────────

interface KPICardProps {
  icon: React.ReactNode
  label: string
  value: string
  change?: number | null
  color: string
  bgColor: string
  /** When true, a positive change is shown as red (bad) — e.g. returns */
  invertChange?: boolean
}

function KPICard({ icon, label, value, change, color, bgColor, invertChange }: KPICardProps) {
  const isPositive = change !== null && change !== undefined && change >= 0
  const changeColor = invertChange
    ? isPositive ? 'text-red-600' : 'text-green-600'
    : isPositive ? 'text-green-600' : 'text-red-600'

  return (
    <div className="bg-white border-2 border-structural p-4 relative group hover:shadow-[4px_4px_0px_#111] transition-shadow">
      <div className={`w-10 h-10 ${bgColor} flex items-center justify-center mb-3 ${color}`}>
        {icon}
      </div>
      <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-structural-light mb-1">
        {label}
      </p>
      <p className="font-heading font-bold text-2xl tracking-tight text-structural">
        {value}
      </p>

      {change !== null && change !== undefined && (
        <div className={`flex items-center gap-1 mt-2 ${changeColor}`}>
          {isPositive ? (
            <TrendingUp className="w-3.5 h-3.5" />
          ) : (
            <TrendingDown className="w-3.5 h-3.5" />
          )}
          <span className="font-mono text-[10px] font-bold">
            {isPositive ? '+' : ''}{change}%
          </span>
          <span className="font-mono text-[10px] text-structural-light">vs prev</span>
        </div>
      )}
    </div>
  )
}

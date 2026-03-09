import {
  DollarSign, ShoppingCart, Package, AlertTriangle,
  Clock, Users, ClipboardList, Brain,
  Plus, Monitor, TrendingUp,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar,
} from 'recharts'
import { useAuth } from '@/hooks/useAuth'
import { useDashboardStore } from '@/stores/dashboardStore'
import { useUIStore } from '@/stores/uiStore'
import { EmptyState } from '@/components/common/EmptyState'
import { formatCurrency, formatDate } from '@/lib/utils'
import { useDashboardData } from '@/hooks/queries/useDashboard'

export default function DashboardHome() {
  const { profile } = useAuth()
  const activeWarehouseId = useUIStore((s) => s.activeWarehouseId)
  const { revenuePeriod, setRevenuePeriod } = useDashboardStore()

  // TanStack Query — single RPC call replaces the multi-query useEffect pattern
  const { data, isLoading, isFetching, error } = useDashboardData(activeWarehouseId ?? null)

  const kpis = data?.kpis
  const revenueTrend = data?.revenueTrend ?? []
  const topProducts = data?.topProducts ?? []

  const today = new Date()
  const greeting = today.getHours() < 12 ? 'Good morning' : today.getHours() < 18 ? 'Good afternoon' : 'Good evening'

  if (error && !isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="bg-white border-2 border-red-400 p-6 text-center max-w-md">
          <AlertTriangle className="w-10 h-10 text-red-500 mx-auto mb-3" />
          <p className="font-heading font-bold text-sm uppercase text-structural mb-1">
            Failed to Load Dashboard
          </p>
          <p className="font-mono text-xs text-structural-light">
            {error instanceof Error ? error.message : 'An unexpected error occurred.'}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div>
      {/* Background refresh indicator */}
      {isFetching && !isLoading && (
        <div className="fixed top-0 left-0 right-0 h-0.5 bg-accent-orange animate-pulse z-50" />
      )}

      {/* Welcome Banner */}
      <div className="bg-white border-2 border-structural p-6 mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-heading font-bold text-2xl uppercase tracking-tight">
              {greeting}, {profile?.full_name?.split(' ')[0] || 'Operator'}
            </h1>
            <p className="font-mono text-xs text-structural-light mt-1 uppercase">
              {formatDate(today, 'EEEE, dd MMMM yyyy')}
            </p>
          </div>
          <div className="hidden md:flex items-center gap-3">
            <Link
              to="/dashboard/products/new"
              className="flex items-center gap-2 px-4 py-2 bg-structural text-white font-mono text-xs font-bold uppercase hover:bg-gray-800 transition-colors"
            >
              <Plus className="w-3 h-3" /> Add Product
            </Link>
            <Link
              to="/dashboard/pos"
              className="flex items-center gap-2 px-4 py-2 bg-accent-orange text-white font-mono text-xs font-bold uppercase border-2 border-structural shadow-[2px_2px_0px_#111111] hover:-translate-y-0.5 transition-all"
            >
              <Monitor className="w-3 h-3" /> New Sale
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      {isLoading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6 animate-pulse">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-24 rounded-lg bg-structural/10" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <KPICard
            icon={<DollarSign className="w-5 h-5" />}
            label="Today's Revenue"
            value={formatCurrency(kpis?.todaysRevenue ?? 0)}
            color="text-green-600"
            bgColor="bg-green-50"
          />
          <KPICard
            icon={<ShoppingCart className="w-5 h-5" />}
            label="Sales Count"
            value={(kpis?.todaysSalesCount ?? 0).toString()}
            color="text-blue-600"
            bgColor="bg-blue-50"
          />
          <KPICard
            icon={<Package className="w-5 h-5" />}
            label="Total Products"
            value={(kpis?.totalProducts ?? 0).toString()}
            color="text-structural"
            bgColor="bg-surface"
          />
          <KPICard
            icon={<AlertTriangle className="w-5 h-5" />}
            label="Low Stock"
            value={(kpis?.lowStockCount ?? 0).toString()}
            color="text-amber-600"
            bgColor="bg-amber-50"
            alert={(kpis?.lowStockCount ?? 0) > 0}
          />
          <KPICard
            icon={<Clock className="w-5 h-5" />}
            label="Expiring Soon"
            value={(kpis?.expiringSoonCount ?? 0).toString()}
            color="text-orange-600"
            bgColor="bg-orange-50"
            alert={(kpis?.expiringSoonCount ?? 0) > 0}
          />
          <KPICard
            icon={<Users className="w-5 h-5" />}
            label="Active Customers"
            value={(kpis?.activeCustomers ?? 0).toString()}
            color="text-purple-600"
            bgColor="bg-purple-50"
          />
          <KPICard
            icon={<ClipboardList className="w-5 h-5" />}
            label="Pending POs"
            value={(kpis?.pendingPOs ?? 0).toString()}
            color="text-indigo-600"
            bgColor="bg-indigo-50"
          />
          <KPICard
            icon={<Brain className="w-5 h-5" />}
            label="AI Risk Alerts"
            value={(kpis?.aiRiskAlerts ?? 0).toString()}
            color="text-red-600"
            bgColor="bg-red-50"
            alert={(kpis?.aiRiskAlerts ?? 0) > 0}
          />
        </div>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        {/* Revenue Trend */}
        <div className="lg:col-span-2 bg-white border-2 border-structural p-6">
          {isLoading ? (
            <div className="h-64 rounded-lg bg-structural/10 animate-pulse" />
          ) : (
            <>
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-heading font-bold text-sm uppercase tracking-tight">Revenue Trend</h2>
                <div className="flex gap-1">
                  <button
                    onClick={() => setRevenuePeriod('7d')}
                    className={`px-3 py-1 font-mono text-[10px] font-bold uppercase transition-colors ${
                      revenuePeriod === '7d'
                        ? 'bg-structural text-white'
                        : 'bg-surface text-structural-light hover:text-structural'
                    }`}
                  >
                    7 Days
                  </button>
                  <button
                    onClick={() => setRevenuePeriod('30d')}
                    className={`px-3 py-1 font-mono text-[10px] font-bold uppercase transition-colors ${
                      revenuePeriod === '30d'
                        ? 'bg-structural text-white'
                        : 'bg-surface text-structural-light hover:text-structural'
                    }`}
                  >
                    30 Days
                  </button>
                </div>
              </div>

              {revenueTrend.length > 0 ? (
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={revenueTrend}>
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
                      contentStyle={{
                        fontFamily: 'JetBrains Mono',
                        fontSize: 11,
                        border: '2px solid #111',
                        boxShadow: '4px 4px 0px #111',
                      }}
                      formatter={(value) => [formatCurrency(Number(value)), 'Revenue']}
                      labelFormatter={(label) => formatDate(label, 'dd MMM yyyy')}
                    />
                    <Line
                      type="monotone"
                      dataKey="revenue"
                      stroke="#FF5500"
                      strokeWidth={2}
                      dot={{ fill: '#FF5500', r: 3 }}
                      activeDot={{ r: 5 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <EmptyState
                  icon={<TrendingUp className="w-10 h-10" />}
                  title="No Revenue Data"
                  description="Revenue data will appear here once you start making sales."
                  className="py-12"
                />
              )}
            </>
          )}
        </div>

        {/* Top Products */}
        <div className="bg-white border-2 border-structural p-6">
          {isLoading ? (
            <div className="h-64 rounded-lg bg-structural/10 animate-pulse" />
          ) : (
            <>
              <h2 className="font-heading font-bold text-sm uppercase tracking-tight mb-4">
                Top Products (30d)
              </h2>

              {topProducts.length > 0 ? (
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={topProducts} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={100}
                      tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }}
                    />
                    <Tooltip
                      contentStyle={{
                        fontFamily: 'JetBrains Mono',
                        fontSize: 11,
                        border: '2px solid #111',
                        boxShadow: '4px 4px 0px #111',
                      }}
                      formatter={(value) => [Number(value), 'Units Sold']}
                    />
                    <Bar dataKey="unitsSold" fill="#111111" />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <EmptyState
                  icon={<Package className="w-10 h-10" />}
                  title="No Sales Yet"
                  description="Top selling products will appear here."
                  className="py-12"
                />
              )}
            </>
          )}
        </div>
      </div>

      {/* Recent Activity — served by audit log (not included in RPC; placeholder shown) */}
      <div className="bg-white border-2 border-structural p-6">
        <h2 className="font-heading font-bold text-sm uppercase tracking-tight mb-4">
          Recent Activity
        </h2>
        <EmptyState
          icon={<Clock className="w-10 h-10" />}
          title="No Activity Yet"
          description="Your team's recent actions will appear here."
          className="py-8"
        />
      </div>
    </div>
  )
}

// ─── KPI Card Component ──────────────────────────────────────

interface KPICardProps {
  icon: React.ReactNode
  label: string
  value: string
  color: string
  bgColor: string
  alert?: boolean
}

function KPICard({ icon, label, value, color, bgColor, alert }: KPICardProps) {
  return (
    <div className="bg-white border-2 border-structural p-4 relative">
      {alert && (
        <div className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full animate-pulse" />
      )}
      <div className={`w-10 h-10 ${bgColor} flex items-center justify-center mb-3 ${color}`}>
        {icon}
      </div>
      <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-structural-light mb-1">
        {label}
      </p>
      <p className="font-heading font-bold text-2xl tracking-tight text-structural">
        {value}
      </p>
    </div>
  )
}

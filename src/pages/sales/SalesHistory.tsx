import { useState } from 'react'
import { Link } from 'react-router-dom'
import { createColumnHelper, type ColumnDef } from '@tanstack/react-table'
import { Receipt, TrendingUp, ShoppingCart, RefreshCw, Eye } from 'lucide-react'
import { DataTable } from '../../components/common/DataTable'
import { TableSkeleton } from '@/components/common/TableSkeleton'
import { useSalesList, useSalesSummary } from '../../hooks/queries/useSales'
import { formatCurrency, formatDate } from '../../lib/utils'
import type { SaleSummary } from '../../services/salesService'
import type { SalesFilters } from '../../lib/validations'

const colHelper = createColumnHelper<SaleSummary>()

const statusColors: Record<string, string> = {
  completed: 'bg-green-100 text-green-800',
  refunded: 'bg-blue-100 text-blue-800',
  partially_refunded: 'bg-yellow-100 text-yellow-800',
  voided: 'bg-red-100 text-red-800',
}

const columns = [
  colHelper.accessor('invoice_number', {
    header: 'Invoice',
    cell: info => (
      <Link
        to={`/dashboard/sales/${info.row.original.id}`}
        className="font-mono text-xs font-bold text-accent-orange hover:underline"
      >
        {info.getValue()}
      </Link>
    ),
  }),
  colHelper.accessor('created_at', {
    header: 'Date',
    cell: info => (
      <span className="font-mono text-xs">{formatDate(info.getValue())}</span>
    ),
  }),
  colHelper.accessor(row => row.customers?.name ?? '—', {
    id: 'customer',
    header: 'Customer',
    cell: info => <span className="font-mono text-xs">{info.getValue()}</span>,
  }),
  colHelper.accessor('total', {
    header: 'Total',
    cell: info => (
      <span className="font-mono text-xs font-bold">{formatCurrency(info.getValue())}</span>
    ),
  }),
  colHelper.accessor('status', {
    header: 'Status',
    cell: info => {
      const status = info.getValue()
      return (
        <span className={`inline-block px-2 py-0.5 font-mono text-xs font-bold uppercase ${statusColors[status] ?? 'bg-gray-100 text-gray-700'}`}>
          {status}
        </span>
      )
    },
  }),
  colHelper.display({
    id: 'actions',
    header: 'Actions',
    cell: info => (
      <Link
        to={`/dashboard/sales/${info.row.original.id}`}
        className="flex items-center gap-1 font-mono text-xs text-structural-light hover:text-structural transition-colors"
      >
        <Eye className="w-3.5 h-3.5" />
        View
      </Link>
    ),
  }),
]

const defaultFilters: SalesFilters = {
  search: '',
  dateFrom: '',
  dateTo: '',
  status: '',
  page: 1,
  pageSize: 25,
}

export function SalesHistory() {
  const [filters, setFilters] = useState<SalesFilters>(defaultFilters)

  const { data, isLoading, isFetching, error } = useSalesList(filters)
  const { data: summary } = useSalesSummary(filters.dateFrom, filters.dateTo)

  const sales = data?.data ?? []

  function updateFilter(updates: Partial<SalesFilters>) {
    setFilters(prev => ({ ...prev, ...updates, page: updates.page ?? 1 }))
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="font-heading font-bold text-3xl uppercase tracking-tight">
          Sales History
        </h1>
      </div>

      {/* Summary cards */}
      {summary && (
        <div className="grid grid-cols-4 gap-4">
          <div className="bg-white border-2 border-structural p-4">
            <div className="flex items-center gap-2 mb-2">
              <ShoppingCart className="w-4 h-4 text-accent-orange" />
              <span className="font-mono text-xs uppercase tracking-wider text-structural-light">
                Total Sales
              </span>
            </div>
            <p className="font-heading font-bold text-2xl">{summary.totalSales}</p>
          </div>
          <div className="bg-white border-2 border-structural p-4">
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp className="w-4 h-4 text-accent-orange" />
              <span className="font-mono text-xs uppercase tracking-wider text-structural-light">
                Revenue
              </span>
            </div>
            <p className="font-heading font-bold text-2xl">{formatCurrency(summary.totalRevenue)}</p>
          </div>
          <div className="bg-white border-2 border-structural p-4">
            <div className="flex items-center gap-2 mb-2">
              <Receipt className="w-4 h-4 text-accent-orange" />
              <span className="font-mono text-xs uppercase tracking-wider text-structural-light">
                Avg. Order
              </span>
            </div>
            <p className="font-heading font-bold text-2xl">{formatCurrency(summary.avgOrderValue)}</p>
          </div>
          <div className="bg-white border-2 border-structural p-4">
            <div className="flex items-center gap-2 mb-2">
              <RefreshCw className="w-4 h-4 text-accent-orange" />
              <span className="font-mono text-xs uppercase tracking-wider text-structural-light">
                Refunds
              </span>
            </div>
            <p className="font-heading font-bold text-2xl">{summary.totalRefunds}</p>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-3 items-center">
        <input
          type="text"
          placeholder="Search invoice, customer..."
          value={filters.search}
          onChange={e => updateFilter({ search: e.target.value })}
          className="border-2 border-structural px-3 py-2 font-mono text-sm focus:outline-none focus:border-accent-orange w-64"
        />
        <input
          type="date"
          value={filters.dateFrom}
          onChange={e => updateFilter({ dateFrom: e.target.value })}
          className="border-2 border-structural px-3 py-2 font-mono text-sm focus:outline-none focus:border-accent-orange"
        />
        <input
          type="date"
          value={filters.dateTo}
          onChange={e => updateFilter({ dateTo: e.target.value })}
          className="border-2 border-structural px-3 py-2 font-mono text-sm focus:outline-none focus:border-accent-orange"
        />
        <select
          value={filters.status}
          onChange={e => updateFilter({ status: e.target.value as '' | 'completed' | 'refunded' | 'partially_refunded' | 'voided' })}
          className="border-2 border-structural px-3 py-2 font-mono text-sm focus:outline-none focus:border-accent-orange bg-white"
        >
          <option value="">All Status</option>
          <option value="completed">Completed</option>
          <option value="refunded">Refunded</option>
          <option value="partially_refunded">Partially Refunded</option>
          <option value="voided">Voided</option>
        </select>
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-50 border-2 border-red-500 px-4 py-3 font-mono text-sm text-red-700">
          {error instanceof Error ? error.message : 'Failed to load sales'}
        </div>
      )}

      {/* Background refresh indicator */}
      {isFetching && !isLoading && (
        <div className="fixed top-0 left-0 right-0 h-0.5 bg-accent-orange animate-pulse z-50" />
      )}

      {/* Table */}
      {isLoading ? (
        <TableSkeleton rows={20} columns={6} />
      ) : (
        <DataTable
          columns={columns as ColumnDef<SaleSummary, unknown>[]}
          data={sales}
          isLoading={false}
          emptyMessage="No sales found"
          emptyIcon={<Receipt className="w-10 h-10" />}
        />
      )}
    </div>
  )
}

import { useState } from 'react'
import { createColumnHelper } from '@tanstack/react-table'
import { Download } from 'lucide-react'
import toast from 'react-hot-toast'

import { DataTable } from '@/components/common/DataTable'
import { TableSkeleton } from '@/components/common/TableSkeleton'
import { SelectField } from '@/components/common/SelectField'
import { StatusBadge } from '@/components/common/StatusBadge'
import { useInventoryStore } from '@/stores/inventoryStore'
import { useStockMovements } from '@/hooks/queries/useInventory'
import { useWarehouses } from '@/hooks/queries/useWarehouses'
import { inventoryService } from '@/services/inventoryService'
import { formatDate, formatRelativeDate } from '@/lib/utils'
import type { StockMovement, StockMovementType } from '@/types'
import type { ColumnDef } from '@tanstack/react-table'

const col = createColumnHelper<StockMovement>()

/**
 * Map movement type → StatusBadge variant + display label.
 */
const MOVEMENT_TYPE_CONFIG: Record<StockMovementType, { label: string; variant: 'success' | 'info' | 'warning' | 'error' | 'neutral' }> = {
  purchase_in:   { label: 'Purchase In',  variant: 'success' },
  sale_out:      { label: 'Sale Out',     variant: 'info' },
  adjustment:    { label: 'Adjustment',   variant: 'warning' },
  transfer_in:   { label: 'Transfer In',  variant: 'success' },
  transfer_out:  { label: 'Transfer Out', variant: 'neutral' },
  return_in:     { label: 'Return In',    variant: 'success' },
  waste:         { label: 'Waste',        variant: 'error' },
}

const TYPE_OPTIONS = [
  { value: '', label: 'All Types' },
  ...Object.entries(MOVEMENT_TYPE_CONFIG).map(([value, { label }]) => ({ value, label })),
]

export default function StockMovements() {
  const {
    movementFilters,
    setMovementWarehouseFilter, setMovementTypeFilter, setMovementDateRange,
  } = useInventoryStore()

  const [dateFrom, setDateFrom] = useState(movementFilters.dateFrom ?? '')
  const [dateTo, setDateTo] = useState(movementFilters.dateTo ?? '')
  const [isExporting, setIsExporting] = useState(false)

  const queryFilters = {
    warehouseId: movementFilters.warehouseId,
    type: movementFilters.type,
    dateFrom: movementFilters.dateFrom,
    dateTo: movementFilters.dateTo,
    page: movementFilters.page,
    pageSize: movementFilters.pageSize,
  }

  const { data: movementsResult, isLoading, isFetching, error } = useStockMovements(queryFilters)
  const { data: warehousesData } = useWarehouses()

  const warehouses = warehousesData ?? []
  const movements = movementsResult?.data ?? []
  const movementTotal = movementsResult?.total ?? 0

  const handleDateApply = () => {
    setMovementDateRange(dateFrom || null, dateTo || null)
  }

  const handleExport = async () => {
    setIsExporting(true)
    try {
      const { data } = await inventoryService.getMovements({
        warehouseId: movementFilters.warehouseId ?? undefined,
        type: movementFilters.type ?? undefined,
        dateFrom: movementFilters.dateFrom ?? undefined,
        dateTo: movementFilters.dateTo ?? undefined,
        pageSize: 10000,
      })

      const rows = data.map((m) => {
        const variant = m.variant as { sku?: string; product?: { name?: string } } | undefined
        const batch = m.batch as { batch_number?: string } | undefined
        const wh = m.warehouse as { name?: string } | undefined
        const performer = m.performer as { full_name?: string } | undefined
        return {
          date: m.created_at,
          type: m.type,
          product: variant?.product?.name ?? '',
          variant_sku: variant?.sku ?? '',
          batch: batch?.batch_number ?? '',
          warehouse: wh?.name ?? '',
          quantity: m.quantity,
          reference_type: m.reference_type ?? '',
          notes: m.notes ?? '',
          performed_by: performer?.full_name ?? '',
        }
      })

      const { utils, writeFile } = await import('xlsx')
      const ws = utils.json_to_sheet(rows)
      const wb = utils.book_new()
      utils.book_append_sheet(wb, ws, 'Movements')
      writeFile(wb, `stock-movements-${new Date().toISOString().slice(0, 10)}.xlsx`)
      toast.success(`Exported ${rows.length} movements`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Export failed')
    } finally {
      setIsExporting(false)
    }
  }

  const warehouseOptions = [
    { value: '', label: 'All Warehouses' },
    ...warehouses.map((w) => ({ value: w.id, label: w.name })),
  ]

  const columns = [
    col.accessor('created_at', {
      header: 'Date',
      cell: ({ getValue }) => (
        <span title={formatDate(getValue(), 'dd/MM/yyyy HH:mm')}>
          {formatRelativeDate(getValue())}
        </span>
      ),
    }),
    col.accessor('type', {
      header: 'Type',
      cell: ({ getValue }) => {
        const cfg = MOVEMENT_TYPE_CONFIG[getValue()]
        return <StatusBadge label={cfg.label} variant={cfg.variant} />
      },
    }),
    col.display({
      id: 'product',
      header: 'Product',
      cell: ({ row }) => {
        const m = row.original
        const variant = m.variant as { sku?: string; product?: { name?: string } } | undefined
        return (
          <div>
            <p className="font-semibold text-xs">{variant?.product?.name ?? '—'}</p>
            <p className="text-[10px] text-structural-light">{variant?.sku}</p>
          </div>
        )
      },
    }),
    col.display({
      id: 'batch',
      header: 'Batch #',
      cell: ({ row }) => (row.original.batch as { batch_number?: string } | undefined)?.batch_number ?? '—',
    }),
    col.display({
      id: 'warehouse',
      header: 'Warehouse',
      cell: ({ row }) => (row.original.warehouse as { name?: string } | undefined)?.name ?? '—',
    }),
    col.accessor('quantity', {
      header: 'Qty',
      cell: ({ getValue }) => {
        const q = getValue()
        return (
          <span className={`font-bold ${q > 0 ? 'text-green-700' : 'text-red-600'}`}>
            {q > 0 ? '+' : ''}{q}
          </span>
        )
      },
    }),
    col.display({
      id: 'performed_by',
      header: 'By',
      cell: ({ row }) => (row.original.performer as { full_name?: string } | undefined)?.full_name ?? '—',
    }),
    col.accessor('notes', {
      header: 'Notes',
      cell: ({ getValue }) => {
        const notes = getValue()
        if (!notes) return '—'
        return <span className="max-w-xs truncate block" title={notes}>{notes}</span>
      },
    }),
  ]

  return (
    <div>
      {/* Background refresh indicator */}
      {isFetching && !isLoading && (
        <div className="fixed top-0 left-0 right-0 h-0.5 bg-accent-orange animate-pulse z-50" />
      )}

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-heading font-bold text-3xl uppercase tracking-tight">Stock Movements</h1>
          <p className="font-sans text-sm text-structural-light mt-1">
            {movementTotal.toLocaleString()} movement{movementTotal !== 1 ? 's' : ''} — read-only audit log
          </p>
        </div>
        <button
          onClick={handleExport}
          disabled={isExporting}
          className="flex items-center gap-2 px-4 py-2 bg-white border-2 border-structural font-mono text-xs font-bold uppercase hover:bg-surface transition-colors disabled:opacity-50"
        >
          <Download className="w-4 h-4" />
          {isExporting ? 'Exporting...' : 'Export'}
        </button>
      </div>

      {error && (
        <div className="mb-4 px-4 py-3 bg-red-50 border border-red-300 font-mono text-xs text-red-700">
          {error instanceof Error ? error.message : String(error)}
        </div>
      )}

      <div className="bg-white">
        {isLoading ? (
          <TableSkeleton rows={20} columns={6} />
        ) : (
        <DataTable
          columns={columns as ColumnDef<StockMovement, unknown>[]}
          data={movements}
          isLoading={false}
          emptyMessage="No movements found"
          defaultPageSize={50}
          toolbar={
            <>
              <SelectField
                label=""
                options={warehouseOptions}
                value={movementFilters.warehouseId ?? ''}
                onChange={(e) => setMovementWarehouseFilter(e.target.value || null)}
                className="w-44"
              />
              <SelectField
                label=""
                options={TYPE_OPTIONS}
                value={movementFilters.type ?? ''}
                onChange={(e) => setMovementTypeFilter((e.target.value as StockMovementType) || null)}
                className="w-44"
              />
              {/* Date range */}
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="px-2 py-2 border border-gray-300 font-mono text-xs focus:outline-none focus:ring-1 focus:ring-accent-orange"
                />
                <span className="font-mono text-xs text-structural-light">to</span>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="px-2 py-2 border border-gray-300 font-mono text-xs focus:outline-none focus:ring-1 focus:ring-accent-orange"
                />
                <button
                  onClick={handleDateApply}
                  className="px-3 py-2 bg-structural text-white font-mono text-xs font-bold uppercase hover:bg-gray-800 transition-colors"
                >
                  Apply
                </button>
              </div>
            </>
          }
        />
        )}
      </div>
    </div>
  )
}

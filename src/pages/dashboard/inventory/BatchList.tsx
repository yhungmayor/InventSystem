import { useState } from 'react'
import { createColumnHelper } from '@tanstack/react-table'
import { useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'

import { DataTable } from '@/components/common/DataTable'
import { TableSkeleton } from '@/components/common/TableSkeleton'
import { SearchInput } from '@/components/common/SearchInput'
import { SelectField } from '@/components/common/SelectField'
import { PermissionGate } from '@/components/common/PermissionGate'
import { ReceiveStockModal } from './modals/ReceiveStockModal'
import { useInventoryStore } from '@/stores/inventoryStore'
import { useInventoryBatches } from '@/hooks/queries/useInventory'
import { useWarehouses } from '@/hooks/queries/useWarehouses'
import { useDebounce } from '@/hooks/useDebounce'
import { queryKeys } from '@/lib/queryKeys'
import { useAuthStore } from '@/stores/authStore'
import { formatDate, formatCurrency, cn } from '@/lib/utils'
import type { InventoryBatch } from '@/types'
import type { ColumnDef } from '@tanstack/react-table'

const col = createColumnHelper<InventoryBatch>()

/**
 * Expiry urgency helper — returns CSS classes based on expiry_date proximity.
 */
function getExpiryClasses(expiryDate: string | null): string {
  if (!expiryDate) return ''
  const today = new Date()
  const expiry = new Date(expiryDate)
  const daysUntil = Math.ceil((expiry.getTime() - today.getTime()) / 86400000)
  if (daysUntil < 0) return 'bg-red-50 border-l-4 border-l-red-500'
  if (daysUntil <= 7) return 'bg-orange-50 border-l-4 border-l-orange-500'
  if (daysUntil <= 30) return 'bg-yellow-50 border-l-4 border-l-yellow-400'
  return ''
}

// suppress unused warning
void getExpiryClasses

export default function BatchList() {
  const {
    batchFilters,
    setBatchWarehouseFilter, setBatchSearch, setExpiryFilter, setBatchPage,
  } = useInventoryStore()

  const tenantId = useAuthStore((s) => s.profile?.tenant_id)
  const queryClient = useQueryClient()

  const [searchInput, setSearchInput] = useState(batchFilters.search)
  const debouncedSearch = useDebounce(searchInput, 300)
  const [showReceive, setShowReceive] = useState(false)

  // suppress unused warning — setBatchPage kept in store for future pagination wiring
  void setBatchPage

  const queryFilters = {
    warehouseId: batchFilters.warehouseId,
    supplierId: batchFilters.supplierId,
    search: debouncedSearch,
    expiryStatus: batchFilters.expiryStatus,
    page: batchFilters.page,
    pageSize: batchFilters.pageSize,
  }

  const { data: batchResult, isLoading, isFetching, error } = useInventoryBatches(queryFilters)
  const { data: warehousesData } = useWarehouses()

  const warehouses = warehousesData ?? []
  const batches = batchResult?.data ?? []
  const batchTotal = batchResult?.total ?? 0

  const handleSearchChange = (val: string) => {
    setSearchInput(val)
    setBatchSearch(val)
  }

  const invalidateInventory = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all(tenantId ?? '') })
  }

  const warehouseOptions = [
    { value: '', label: 'All Warehouses' },
    ...warehouses.map((w) => ({ value: w.id, label: w.name })),
  ]

  const expiryOptions = [
    { value: 'all', label: 'All Expiry' },
    { value: 'expiring_soon', label: 'Expiring ≤30 days' },
    { value: 'expired', label: 'Expired' },
    { value: 'no_expiry', label: 'No Expiry Date' },
  ]

  const columns = [
    col.accessor('batch_number', { header: 'Batch #' }),
    col.display({
      id: 'product',
      header: 'Product',
      cell: ({ row }) => {
        const b = row.original
        const variant = b.variant as { sku?: string; product?: { name?: string } } | undefined
        return (
          <div>
            <p className="font-semibold text-xs">{variant?.product?.name ?? '—'}</p>
            <p className="text-[10px] text-structural-light">{variant?.sku}</p>
          </div>
        )
      },
    }),
    col.display({
      id: 'warehouse',
      header: 'Warehouse',
      cell: ({ row }) => (row.original.warehouse as { name?: string } | undefined)?.name ?? '—',
    }),
    col.display({
      id: 'supplier',
      header: 'Supplier',
      cell: ({ row }) => (row.original.supplier as { name?: string } | undefined)?.name ?? '—',
    }),
    col.accessor('quantity_received', { header: 'Rcvd' }),
    col.accessor('quantity_remaining', {
      header: 'Remaining',
      cell: ({ getValue, row }) => {
        const remaining = getValue()
        const received = row.original.quantity_received
        const pct = received > 0 ? Math.round((remaining / received) * 100) : 0
        return (
          <div>
            <span className="font-bold">{remaining}</span>
            <span className="text-[10px] text-structural-light ml-1">({pct}%)</span>
          </div>
        )
      },
    }),
    col.accessor('cost_per_unit', {
      header: 'Cost/Unit',
      cell: ({ getValue }) => getValue() ? formatCurrency(getValue()!) : '—',
    }),
    col.accessor('manufactured_date', {
      header: 'Mfg Date',
      cell: ({ getValue }) => getValue() ? formatDate(getValue()!) : '—',
    }),
    col.accessor('expiry_date', {
      header: 'Expiry Date',
      cell: ({ getValue }) => {
        const date = getValue()
        if (!date) return '—'
        const days = Math.ceil((new Date(date).getTime() - Date.now()) / 86400000)
        return (
          <span className={cn(
            'font-bold',
            days < 0 ? 'text-red-600' : days <= 7 ? 'text-orange-600' : days <= 30 ? 'text-yellow-600' : ''
          )}>
            {formatDate(date)}
            {days < 0 && ' (Expired)'}
            {days >= 0 && days <= 30 && ` (${days}d)`}
          </span>
        )
      },
    }),
    col.accessor('received_at', {
      header: 'Received',
      cell: ({ getValue }) => formatDate(getValue()),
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
          <h1 className="font-heading font-bold text-3xl uppercase tracking-tight">Inventory Batches</h1>
          <p className="font-sans text-sm text-structural-light mt-1">
            {batchTotal} active batch{batchTotal !== 1 ? 'es' : ''}
          </p>
        </div>
        <PermissionGate permission="inventory.adjust">
          <button
            onClick={() => setShowReceive(true)}
            className="flex items-center gap-2 px-4 py-2 bg-structural text-white font-mono text-xs font-bold uppercase hover:bg-gray-800 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Receive Stock
          </button>
        </PermissionGate>
      </div>

      {/* Expiry legend */}
      <div className="flex items-center gap-4 mb-4 font-mono text-[10px] uppercase">
        <div className="flex items-center gap-1.5"><div className="w-3 h-3 bg-red-500" /> Expired</div>
        <div className="flex items-center gap-1.5"><div className="w-3 h-3 bg-orange-500" /> Expiring ≤7 days</div>
        <div className="flex items-center gap-1.5"><div className="w-3 h-3 bg-yellow-400" /> Expiring ≤30 days</div>
      </div>

      {error && (
        <div className="mb-4 px-4 py-3 bg-red-50 border border-red-300 font-mono text-xs text-red-700">
          {error instanceof Error ? error.message : String(error)}
        </div>
      )}

      <div className="bg-white">
        {isLoading ? (
          <TableSkeleton rows={20} columns={7} />
        ) : (
        <DataTable
          columns={columns as ColumnDef<InventoryBatch, unknown>[]}
          data={batches}
          isLoading={false}
          emptyMessage="No batches found"
          toolbar={
            <>
              <SearchInput
                value={searchInput}
                onChange={handleSearchChange}
                placeholder="Search batch # or product..."
                className="w-72"
              />
              <SelectField
                label=""
                options={warehouseOptions}
                value={batchFilters.warehouseId ?? ''}
                onChange={(e) => setBatchWarehouseFilter(e.target.value || null)}
                className="w-48"
              />
              <SelectField
                label=""
                options={expiryOptions}
                value={batchFilters.expiryStatus}
                onChange={(e) => setExpiryFilter(e.target.value as typeof batchFilters.expiryStatus)}
                className="w-44"
              />
            </>
          }
        />
        )}
      </div>

      <ReceiveStockModal
        isOpen={showReceive}
        onClose={() => setShowReceive(false)}
        warehouses={warehouses}
        onReceived={() => { setShowReceive(false); invalidateInventory() }}
      />
    </div>
  )
}

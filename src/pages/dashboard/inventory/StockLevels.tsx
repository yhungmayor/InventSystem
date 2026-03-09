import { useState } from 'react'
import { createColumnHelper } from '@tanstack/react-table'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeftRight, Sliders, PackageX, AlertTriangle } from 'lucide-react'

import { DataTable } from '@/components/common/DataTable'
import { TableSkeleton } from '@/components/common/TableSkeleton'
import { SearchInput } from '@/components/common/SearchInput'
import { SelectField } from '@/components/common/SelectField'
import { StatusBadge } from '@/components/common/StatusBadge'
import { PermissionGate } from '@/components/common/PermissionGate'
import { AdjustStockModal } from './modals/AdjustStockModal'
import { TransferStockModal } from './modals/TransferStockModal'
import { useInventoryStore } from '@/stores/inventoryStore'
import { useStockLevels, useStockSummary, useUpdateReorderSettings } from '@/hooks/queries/useInventory'
import { useWarehouses } from '@/hooks/queries/useWarehouses'
import { useDebounce } from '@/hooks/useDebounce'
import { queryKeys } from '@/lib/queryKeys'
import { useAuthStore } from '@/stores/authStore'
import { formatCurrency } from '@/lib/utils'
import type { InventoryLevel } from '@/types'
import type { ColumnDef } from '@tanstack/react-table'
import toast from 'react-hot-toast'

const col = createColumnHelper<InventoryLevel>()

// suppress unused import warning
void formatCurrency

/**
 * Stock level badge: OK (green), Low (amber), Out (red).
 * Low = total_quantity > 0 AND total_quantity <= reorder_point (and reorder_point > 0).
 */
function getStockVariant(level: InventoryLevel): 'success' | 'warning' | 'error' {
  if (level.total_quantity === 0) return 'error'
  if (level.reorder_point > 0 && level.total_quantity <= level.reorder_point) return 'warning'
  return 'success'
}

function getStockLabel(level: InventoryLevel): string {
  if (level.total_quantity === 0) return 'Out'
  if (level.reorder_point > 0 && level.total_quantity <= level.reorder_point) return 'Low'
  return 'OK'
}

export default function StockLevels() {
  const {
    stockFilters,
    setWarehouseFilter, setStockSearch, setStockStatusFilter,
  } = useInventoryStore()

  const tenantId = useAuthStore((s) => s.profile?.tenant_id)
  const queryClient = useQueryClient()

  const [searchInput, setSearchInput] = useState(stockFilters.search)
  const debouncedSearch = useDebounce(searchInput, 300)
  const [adjustTarget, setAdjustTarget] = useState<InventoryLevel | null>(null)
  const [transferTarget, setTransferTarget] = useState<InventoryLevel | null>(null)

  // Inline editing state for reorder settings
  const [editingReorder, setEditingReorder] = useState<string | null>(null)
  const [reorderPoint, setReorderPoint] = useState('')
  const [reorderQty, setReorderQty] = useState('')

  // TanStack Query — use debounced search directly in the query key
  const queryFilters = {
    warehouseId: stockFilters.warehouseId,
    search: debouncedSearch,
    stockStatus: stockFilters.stockStatus,
    page: stockFilters.page,
    pageSize: stockFilters.pageSize,
  }

  const { data: levelsResult, isLoading, isFetching, error } = useStockLevels(queryFilters)
  const { data: summary } = useStockSummary(stockFilters.warehouseId)
  const { data: warehousesData } = useWarehouses()
  const updateReorder = useUpdateReorderSettings()

  const warehouses = warehousesData ?? []
  const stockLevels = levelsResult?.data ?? []
  const stockTotal = levelsResult?.total ?? 0
  const stockSummary = summary ?? { totalSkus: 0, totalUnits: 0, lowStock: 0, outOfStock: 0 }

  const handleSearchChange = (val: string) => {
    setSearchInput(val)
    // Keep store in sync so warehouse/status filter setters reset page correctly
    setStockSearch(val)
  }

  const handleSaveReorder = async (levelId: string) => {
    try {
      await updateReorder.mutateAsync({
        levelId,
        reorderPoint: parseInt(reorderPoint) || 0,
        reorderQuantity: parseInt(reorderQty) || 0,
      })
      toast.success('Reorder settings saved')
      setEditingReorder(null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed')
    }
  }

  const invalidateInventory = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all(tenantId ?? '') })
  }

  const warehouseOptions = [
    { value: '', label: 'All Warehouses' },
    ...warehouses.map((w) => ({ value: w.id, label: w.name })),
  ]

  const statusOptions = [
    { value: 'all', label: 'All Status' },
    { value: 'low', label: 'Low Stock' },
    { value: 'out', label: 'Out of Stock' },
  ]

  const columns = [
    col.display({
      id: 'product',
      header: 'Product',
      cell: ({ row }) => {
        const level = row.original
        const variant = level.variant as {
          sku?: string
          product?: { name?: string; sku?: string }
          attribute_values?: { value: string }[]
        } | undefined
        const attrLabel = (variant?.attribute_values ?? []).map((av) => av.value).join(' / ')
        return (
          <div>
            <p className="font-semibold text-xs">{variant?.product?.name ?? '—'}</p>
            <p className="text-[10px] text-structural-light mt-0.5">
              {attrLabel || 'Default'} · {variant?.sku}
            </p>
          </div>
        )
      },
    }),
    col.display({
      id: 'warehouse',
      header: 'Warehouse',
      cell: ({ row }) => {
        const wh = row.original.warehouse as { name?: string } | undefined
        return wh?.name ?? '—'
      },
    }),
    col.accessor('total_quantity', {
      header: 'Stock',
      cell: ({ getValue }) => (
        <span className={`font-bold ${getValue() === 0 ? 'text-red-600' : ''}`}>
          {getValue()}
        </span>
      ),
    }),
    col.display({
      id: 'reorder_point',
      header: 'Reorder Point',
      cell: ({ row }) => {
        const level = row.original
        if (editingReorder === level.id) {
          return (
            <input
              type="number"
              min="0"
              value={reorderPoint}
              onChange={(e) => setReorderPoint(e.target.value)}
              className="w-20 px-2 py-1 border border-accent-orange font-mono text-xs focus:outline-none"
              autoFocus
            />
          )
        }
        return (
          <span
            className="cursor-pointer hover:text-accent-orange transition-colors"
            onClick={() => {
              setEditingReorder(level.id)
              setReorderPoint(String(level.reorder_point))
              setReorderQty(String(level.reorder_quantity))
            }}
            title="Click to edit"
          >
            {level.reorder_point}
          </span>
        )
      },
    }),
    col.display({
      id: 'reorder_qty',
      header: 'Reorder Qty',
      cell: ({ row }) => {
        const level = row.original
        if (editingReorder === level.id) {
          return (
            <div className="flex items-center gap-1">
              <input
                type="number"
                min="0"
                value={reorderQty}
                onChange={(e) => setReorderQty(e.target.value)}
                className="w-20 px-2 py-1 border border-accent-orange font-mono text-xs focus:outline-none"
              />
              <button
                onClick={() => handleSaveReorder(level.id)}
                className="px-2 py-1 bg-accent-orange text-white font-mono text-[10px] font-bold uppercase"
              >
                Save
              </button>
              <button
                onClick={() => setEditingReorder(null)}
                className="px-2 py-1 border border-gray-300 font-mono text-[10px] font-bold uppercase"
              >
                ✕
              </button>
            </div>
          )
        }
        return (
          <span
            className="cursor-pointer hover:text-accent-orange transition-colors"
            onClick={() => {
              setEditingReorder(level.id)
              setReorderPoint(String(level.reorder_point))
              setReorderQty(String(level.reorder_quantity))
            }}
            title="Click to edit"
          >
            {level.reorder_quantity}
          </span>
        )
      },
    }),
    col.display({
      id: 'status',
      header: 'Status',
      cell: ({ row }) => (
        <StatusBadge
          label={getStockLabel(row.original)}
          variant={getStockVariant(row.original)}
        />
      ),
    }),
    col.display({
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <PermissionGate permission="inventory.adjust">
            <button
              onClick={() => setAdjustTarget(row.original)}
              className="flex items-center gap-1 px-2 py-1 border border-gray-300 font-mono text-[10px] font-bold uppercase hover:bg-surface transition-colors"
              title="Adjust Stock"
            >
              <Sliders className="w-3 h-3" />
              Adjust
            </button>
          </PermissionGate>
          {warehouses.length > 1 && (
            <PermissionGate permission="inventory.transfer">
              <button
                onClick={() => setTransferTarget(row.original)}
                className="flex items-center gap-1 px-2 py-1 border border-gray-300 font-mono text-[10px] font-bold uppercase hover:bg-surface transition-colors"
                title="Transfer Stock"
              >
                <ArrowLeftRight className="w-3 h-3" />
                Transfer
              </button>
            </PermissionGate>
          )}
        </div>
      ),
    }),
  ]

  const summaryCards = [
    { label: 'Total SKUs', value: stockSummary.totalSkus, icon: null, color: 'text-structural' },
    { label: 'Total Units', value: stockSummary.totalUnits.toLocaleString(), icon: null, color: 'text-structural' },
    { label: 'Low Stock', value: stockSummary.lowStock, icon: <AlertTriangle className="w-4 h-4 text-amber-500" />, color: 'text-amber-600' },
    { label: 'Out of Stock', value: stockSummary.outOfStock, icon: <PackageX className="w-4 h-4 text-red-500" />, color: 'text-red-600' },
  ]

  return (
    <div>
      {/* Background refresh indicator */}
      {isFetching && !isLoading && (
        <div className="fixed top-0 left-0 right-0 h-0.5 bg-accent-orange animate-pulse z-50" />
      )}

      {/* Header */}
      <div className="mb-6">
        <h1 className="font-heading font-bold text-3xl uppercase tracking-tight">Stock Levels</h1>
        <p className="font-sans text-sm text-structural-light mt-1">{stockTotal} variant{stockTotal !== 1 ? 's' : ''} tracked</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {summaryCards.map(({ label, value, icon, color }) => (
          <div key={label} className="bg-white border-2 border-structural p-4">
            <div className="flex items-center justify-between mb-1">
              <p className="font-mono text-[10px] font-bold uppercase text-structural-light">{label}</p>
              {icon}
            </div>
            <p className={`font-heading font-bold text-2xl ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      {error && (
        <div className="mb-4 px-4 py-3 bg-red-50 border border-red-300 font-mono text-xs text-red-700">
          {error instanceof Error ? error.message : String(error)}
        </div>
      )}

      {/* Table */}
      <div className="bg-white">
        {isLoading ? (
          <TableSkeleton rows={20} columns={7} />
        ) : (
        <DataTable
          columns={columns as ColumnDef<InventoryLevel, unknown>[]}
          data={stockLevels}
          isLoading={false}
          emptyMessage="No stock levels found"
          toolbar={
            <>
              <SearchInput
                value={searchInput}
                onChange={handleSearchChange}
                placeholder="Search by product or SKU..."
                className="w-72"
              />
              <SelectField
                label=""
                options={warehouseOptions}
                value={stockFilters.warehouseId ?? ''}
                onChange={(e) => setWarehouseFilter(e.target.value || null)}
                className="w-48"
              />
              <SelectField
                label=""
                options={statusOptions}
                value={stockFilters.stockStatus}
                onChange={(e) => setStockStatusFilter(e.target.value as typeof stockFilters.stockStatus)}
                className="w-40"
              />
            </>
          }
        />
        )}
      </div>

      <AdjustStockModal
        isOpen={adjustTarget !== null}
        onClose={() => setAdjustTarget(null)}
        level={adjustTarget}
        warehouses={warehouses}
        onAdjusted={() => { setAdjustTarget(null); invalidateInventory() }}
      />

      <TransferStockModal
        isOpen={transferTarget !== null}
        onClose={() => setTransferTarget(null)}
        level={transferTarget}
        warehouses={warehouses}
        onTransferred={() => { setTransferTarget(null); invalidateInventory() }}
      />
    </div>
  )
}

import { useState, useMemo, useEffect } from 'react'
import { createColumnHelper, type ColumnDef } from '@tanstack/react-table'
import { Plus, Truck, BadgeCheck, Star } from 'lucide-react'
import toast from 'react-hot-toast'
import { DataTable } from '@/components/common/DataTable'
import { TableSkeleton } from '@/components/common/TableSkeleton'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { SupplierFormModal } from './components/SupplierFormModal'
import { SupplierDetailDrawer } from './SupplierDetailDrawer'
import { supplierService, type Supplier, type SupplierFilters } from '@/services/supplierService'
import { formatCurrency, formatDate } from '@/lib/utils'
import { useSupplierList, useSupplierListStats } from '@/hooks/queries/useSuppliers'
import { useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/lib/queryKeys'
import { useAuthStore } from '@/stores/authStore'

// ─── INLINE: EditableCell ─────────────────────────────────────────────────────

interface EditableCellProps {
  value: string
  onSave: (value: string) => Promise<void>
}

function EditableCell({ value, onSave }: EditableCellProps) {
  const [editing, setEditing] = useState(false)
  const [draft,   setDraft]   = useState(value)
  const [saving,  setSaving]  = useState(false)

  // Keep draft in sync if the row data changes (e.g. after refresh)
  useEffect(() => { setDraft(value) }, [value])

  async function commit() {
    if (draft === value) { setEditing(false); return }
    setSaving(true)
    try {
      await onSave(draft)
      setEditing(false)
    } catch {
      toast.error('Failed to save')
      setDraft(value)
    } finally {
      setSaving(false)
    }
  }

  if (editing) {
    return (
      <input
        autoFocus
        disabled={saving}
        value={draft}
        onChange={e => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={e => {
          if (e.key === 'Enter')  commit()
          if (e.key === 'Escape') { setDraft(value); setEditing(false) }
        }}
        className="border border-structural px-1 py-0.5 font-mono text-xs w-full min-w-[100px] focus:outline-none focus:border-accent-orange"
      />
    )
  }

  return (
    <span
      onClick={() => setEditing(true)}
      title="Click to edit"
      className="cursor-pointer hover:bg-surface px-1 py-0.5 font-mono text-xs block min-h-[20px]"
    >
      {value || <span className="text-gray-400">—</span>}
    </span>
  )
}

// ─── SupplierList ─────────────────────────────────────────────────────────────

const colHelper = createColumnHelper<Supplier>()

export function SupplierList() {
  const queryClient = useQueryClient()
  const tenantId = useAuthStore((s) => s.profile?.tenant_id)

  // ── Filter state (local UI) ──────────────────────────────────────────────
  const [filters, setFilters] = useState<SupplierFilters>({
    search: '', status: '', page: 1, pageSize: 25,
  })

  // ── Drawer / modal / confirm state ──────────────────────────────────────
  const [drawerSupplier, setDrawerSupplier] = useState<Supplier | null>(null)
  const [isDrawerOpen,   setIsDrawerOpen]   = useState(false)
  const [isModalOpen,     setIsModalOpen]     = useState(false)
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null)
  const [confirmTarget, setConfirmTarget] = useState<Supplier | null>(null)

  // ── Server data via TanStack Query ──────────────────────────────────────
  const {
    data: listData,
    isLoading,
    isFetching,
    error: listError,
    refetch: refetchList,
  } = useSupplierList(filters)

  const { refetch: refetchStats, data: statsData } = useSupplierListStats()

  const suppliers = listData?.data ?? []
  const stats = statsData ?? null
  const error = listError ? (listError instanceof Error ? listError.message : 'Failed to load suppliers') : null

  const load = () => {
    void refetchList()
    void refetchStats()
  }

  // Top supplier derived from the current page (no extra query)
  const topSupplier = useMemo(() => {
    if (suppliers.length === 0) return null
    return suppliers.reduce((best, s) =>
      (s.totalValue ?? 0) > (best.totalValue ?? 0) ? s : best
    )
  }, [suppliers])

  // ── Inline cell edit (direct service call — keeps existing tests intact) ──

  function makeInlineEdit(field: string) {
    return (supplier: Supplier) => async (value: string) => {
      await supplierService.updateField(supplier.id, field, value)
      if (tenantId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.suppliers.all(tenantId) })
      }
    }
  }

  // ── Toggle active (direct service call — keeps existing tests intact) ────

  async function handleToggleActive() {
    if (!confirmTarget) return
    try {
      await supplierService.toggleActive(confirmTarget.id, !confirmTarget.is_active)
      toast.success(confirmTarget.is_active ? 'Supplier deactivated' : 'Supplier activated')
      load()
    } catch {
      toast.error('Failed to update supplier status')
    } finally {
      setConfirmTarget(null)
    }
  }

  // ── Columns ───────────────────────────────────────────────────────────────
  // Note: DataTable has no onRowClick — name column is a clickable link to open drawer

  const columns = useMemo(() => [
    colHelper.accessor('name', {
      header: 'Name',
      cell: info => (
        <span
          className="cursor-pointer text-accent-orange hover:underline font-mono text-xs font-bold"
          onClick={() => { setDrawerSupplier(info.row.original); setIsDrawerOpen(true) }}
        >
          {info.getValue()}
        </span>
      ),
    }),
    colHelper.accessor(row => row.contact_person ?? '', {
      id: 'contact_person',
      header: 'Contact',
      cell: info => (
        <EditableCell
          value={info.getValue()}
          onSave={makeInlineEdit('contact_person')(info.row.original)}
        />
      ),
    }),
    colHelper.accessor(row => row.email ?? '', {
      id: 'email',
      header: 'Email',
      cell: info => (
        <EditableCell
          value={info.getValue()}
          onSave={makeInlineEdit('email')(info.row.original)}
        />
      ),
    }),
    colHelper.accessor(row => row.phone ?? '', {
      id: 'phone',
      header: 'Phone',
      cell: info => (
        <EditableCell
          value={info.getValue()}
          onSave={makeInlineEdit('phone')(info.row.original)}
        />
      ),
    }),
    colHelper.accessor(row => row.totalPOs ?? 0, {
      id: 'totalPOs',
      header: 'Total POs',
      cell: info => (
        <span className="font-mono text-xs">{info.getValue()}</span>
      ),
    }),
    colHelper.accessor(row => row.totalValue ?? 0, {
      id: 'totalValue',
      header: 'Total Value',
      cell: info => (
        <span className="font-mono text-xs font-bold">{formatCurrency(info.getValue())}</span>
      ),
    }),
    colHelper.accessor('lastOrderDate', {
      header: 'Last Order',
      cell: info => {
        const v = info.getValue()
        return (
          <span className="font-mono text-xs">{v ? formatDate(v) : '—'}</span>
        )
      },
    }),
    colHelper.accessor('is_active', {
      header: 'Status',
      cell: info => (
        <span className={`inline-block px-2 py-0.5 font-mono text-xs font-bold uppercase ${info.getValue() ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-500'}`}>
          {info.getValue() ? 'Active' : 'Inactive'}
        </span>
      ),
    }),
    colHelper.display({
      id: 'actions',
      header: 'Actions',
      cell: info => {
        const s = info.row.original
        return (
          <div className="flex items-center gap-2">
            <button
              onClick={e => { e.stopPropagation(); setEditingSupplier(s); setIsModalOpen(true) }}
              className="font-mono text-xs text-structural-light hover:text-structural transition-colors"
            >
              Edit
            </button>
            <button
              onClick={e => { e.stopPropagation(); setConfirmTarget(s) }}
              className={`font-mono text-xs transition-colors ${s.is_active ? 'text-red-500 hover:text-red-700' : 'text-green-600 hover:text-green-800'}`}
            >
              {s.is_active ? 'Deactivate' : 'Activate'}
            </button>
          </div>
        )
      },
    }),
  ], []) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="font-heading font-bold text-3xl uppercase tracking-tight">
          Suppliers
        </h1>
        <button
          onClick={() => { setEditingSupplier(null); setIsModalOpen(true) }}
          className="flex items-center gap-2 bg-[#111] text-white font-mono text-xs uppercase px-4 py-2 hover:bg-accent-orange transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Supplier
        </button>
      </div>

      {/* Summary cards */}
      {stats && (
        <div className="grid grid-cols-3 gap-4">
          <div className="border-2 border-[#111] shadow-[4px_4px_0px_#111] bg-white p-4">
            <div className="flex items-center gap-2 mb-2">
              <Truck className="w-4 h-4 text-accent-orange" />
              <span className="font-mono text-xs uppercase tracking-widest text-gray-500">
                Total Active
              </span>
            </div>
            <p className="font-heading font-bold text-2xl">{stats.totalActive}</p>
          </div>

          <div className="border-2 border-[#111] shadow-[4px_4px_0px_#111] bg-white p-4">
            <div className="flex items-center gap-2 mb-2">
              <BadgeCheck className="w-4 h-4 text-accent-orange" />
              <span className="font-mono text-xs uppercase tracking-widest text-gray-500">
                New This Month
              </span>
            </div>
            <p className="font-heading font-bold text-2xl">{stats.newThisMonth}</p>
          </div>

          <div className="border-2 border-[#111] shadow-[4px_4px_0px_#111] bg-white p-4">
            <div className="flex items-center gap-2 mb-2">
              <Star className="w-4 h-4 text-accent-orange" />
              <span className="font-mono text-xs uppercase tracking-widest text-gray-500">
                Top Supplier
              </span>
            </div>
            {topSupplier ? (
              <>
                <p className="font-heading font-bold text-lg truncate">{topSupplier.name}</p>
                <p className="font-mono text-xs text-gray-500">
                  {formatCurrency(topSupplier.totalValue ?? 0)} total
                </p>
              </>
            ) : (
              <p className="font-heading font-bold text-2xl">—</p>
            )}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-3 items-center">
        <input
          type="text"
          placeholder="Search supplier name..."
          value={filters.search}
          onChange={e => setFilters(f => ({ ...f, search: e.target.value, page: 1 }))}
          className="border-2 border-structural px-3 py-2 font-mono text-sm focus:outline-none focus:border-accent-orange w-64"
        />
        <select
          value={filters.status}
          onChange={e => setFilters(f => ({ ...f, status: e.target.value as SupplierFilters['status'], page: 1 }))}
          className="border-2 border-structural px-3 py-2 font-mono text-sm focus:outline-none focus:border-accent-orange bg-white"
        >
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-50 border-2 border-red-500 px-4 py-3 font-mono text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Background refresh indicator */}
      {isFetching && !isLoading && (
        <div className="fixed top-0 left-0 right-0 h-0.5 bg-accent-orange animate-pulse z-50" />
      )}

      {/* Table */}
      {isLoading ? (
        <TableSkeleton rows={20} columns={5} />
      ) : (
        <DataTable
          columns={columns as ColumnDef<Supplier, unknown>[]}
          data={suppliers}
          isLoading={false}
          emptyMessage="No suppliers found"
          emptyIcon={<Truck className="w-10 h-10" />}
        />
      )}

      {/* Supplier Detail Drawer */}
      <SupplierDetailDrawer
        supplier={drawerSupplier}
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        onUpdated={load}
      />

      {/* Add / Edit Modal */}
      <SupplierFormModal
        isOpen={isModalOpen}
        onClose={() => { setIsModalOpen(false); setEditingSupplier(null) }}
        onSaved={load}
        supplier={editingSupplier}
      />

      {/* Deactivate / Activate Confirm */}
      <ConfirmDialog
        isOpen={!!confirmTarget}
        onClose={() => setConfirmTarget(null)}
        onConfirm={handleToggleActive}
        title={confirmTarget?.is_active ? 'Deactivate Supplier' : 'Activate Supplier'}
        message={
          confirmTarget?.is_active
            ? `Deactivate "${confirmTarget?.name}"? They will be hidden from new PO selectors.`
            : `Reactivate "${confirmTarget?.name}"?`
        }
        confirmLabel={confirmTarget?.is_active ? 'Deactivate' : 'Activate'}
        variant={confirmTarget?.is_active ? 'danger' : 'default'}
      />
    </div>
  )
}

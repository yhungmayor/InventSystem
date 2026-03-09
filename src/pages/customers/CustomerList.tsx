import { useState, useEffect } from 'react'
import { createColumnHelper, type ColumnDef } from '@tanstack/react-table'
import { Users, Plus, UserCheck, TrendingUp } from 'lucide-react'
import toast from 'react-hot-toast'
import { DataTable } from '@/components/common/DataTable'
import { TableSkeleton } from '@/components/common/TableSkeleton'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { customerService, type CustomerSummary } from '@/services/customerService'
import { formatCurrency, formatDate } from '@/lib/utils'
import { CustomerFormModal } from './components/CustomerFormModal'
import { CustomerDetailDrawer } from './CustomerDetailDrawer'
import { useCustomerList, useCustomerListStats } from '@/hooks/queries/useCustomers'
import { useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/lib/queryKeys'
import { useAuthStore } from '@/stores/authStore'

// ─── INLINE EDITABLE CELL ────────────────────────────────────────────────────

interface EditableCellProps {
  initialValue: string
  type?: 'text' | 'email' | 'tel'
  onSave: (value: string) => Promise<void>
}

function EditableCell({ initialValue, type = 'text', onSave }: EditableCellProps) {
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(initialValue)
  const [saving, setSaving] = useState(false)

  // Sync if parent data changes (e.g., after a refetch)
  useEffect(() => { setValue(initialValue) }, [initialValue])

  const handleSave = async () => {
    const trimmed = value.trim()
    if (trimmed === initialValue) { setEditing(false); return }
    setSaving(true)
    try {
      await onSave(trimmed)
      toast.success('Saved')
    } catch (err: any) {
      toast.error(err?.message ?? 'Save failed')
      setValue(initialValue) // revert
    } finally {
      setSaving(false)
      setEditing(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleSave()
    if (e.key === 'Escape') { setValue(initialValue); setEditing(false) }
  }

  if (editing) {
    return (
      <input
        autoFocus
        type={type}
        value={value}
        onChange={e => setValue(e.target.value)}
        onBlur={handleSave}
        onKeyDown={handleKeyDown}
        disabled={saving}
        className="border border-[#111] font-mono text-xs px-1 py-0.5 w-full focus:outline-none focus:border-accent-orange"
      />
    )
  }

  return (
    <span
      onClick={() => setEditing(true)}
      className="font-mono text-xs cursor-pointer hover:text-accent-orange hover:underline"
      title="Click to edit"
    >
      {initialValue || <span className="text-gray-400">—</span>}
    </span>
  )
}

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────

const colHelper = createColumnHelper<CustomerSummary>()

export function CustomerList() {
  const queryClient = useQueryClient()
  const tenantId = useAuthStore((s) => s.profile?.tenant_id)

  // ── Filter state (local UI) ──────────────────────────────────────────────
  const [search, setSearch] = useState('')
  const [showInactive, setShowInactive] = useState(false)
  const [page, setPage] = useState(1)
  const pageSize = 25

  // ── Modal / drawer / confirm state ──────────────────────────────────────
  const [addModalOpen, setAddModalOpen] = useState(false)
  const [drawerCustomer, setDrawerCustomer] = useState<CustomerSummary | null>(null)
  const [deactivateTarget, setDeactivateTarget] = useState<CustomerSummary | null>(null)

  // ── Server data via TanStack Query ──────────────────────────────────────
  const filters = {
    search: search || undefined,
    isActive: showInactive ? undefined : (true as boolean | undefined),
    page,
    pageSize,
  }

  const {
    data: listData,
    isLoading: loading,
    isFetching,
    refetch: refetchList,
  } = useCustomerList(filters)

  const { data: statsData, refetch: refetchStats } = useCustomerListStats()

  const customers = listData?.data ?? []
  const total = listData?.total ?? 0
  const stats = statsData ?? { totalActive: 0, newThisMonth: 0 }

  const refetch = () => {
    void refetchList()
    void refetchStats()
  }

  // ── Inline field update (direct service call — keeps existing tests intact)
  const handleInlineUpdate = async (
    id: string,
    field: 'name' | 'email' | 'phone',
    value: string
  ) => {
    await customerService.updateField(id, field, value)
    if (tenantId) {
      queryClient.invalidateQueries({ queryKey: queryKeys.customers.all(tenantId) })
    }
  }

  // ── Toggle active (direct service call — keeps existing tests intact) ───
  const handleToggleActive = async (customer: CustomerSummary) => {
    try {
      await customerService.setActive(customer.id, !customer.is_active)
      toast.success(customer.is_active ? 'Customer deactivated' : 'Customer reactivated')
      refetch()
    } catch {
      toast.error('Failed to update status')
    } finally {
      setDeactivateTarget(null)
    }
  }

  const columns = [
    colHelper.accessor('name', {
      header: 'Name',
      cell: ({ row }) => (
        <EditableCell
          initialValue={row.original.name}
          type="text"
          onSave={v => handleInlineUpdate(row.original.id, 'name', v)}
        />
      ),
    }),
    colHelper.accessor('email', {
      header: 'Email',
      cell: ({ row }) => (
        <EditableCell
          initialValue={row.original.email ?? ''}
          type="email"
          onSave={v => handleInlineUpdate(row.original.id, 'email', v)}
        />
      ),
    }),
    colHelper.accessor('phone', {
      header: 'Phone',
      cell: ({ row }) => (
        <EditableCell
          initialValue={row.original.phone ?? ''}
          type="tel"
          onSave={v => handleInlineUpdate(row.original.id, 'phone', v)}
        />
      ),
    }),
    colHelper.accessor('totalOrders', {
      header: 'Orders',
      cell: info => (
        <span className="font-mono text-xs">{(info.getValue() as number) ?? 0}</span>
      ),
    }),
    colHelper.accessor('totalSpent', {
      header: 'Total Spent',
      cell: info => (
        <span className="font-mono text-xs font-bold">
          {formatCurrency((info.getValue() as number) ?? 0)}
        </span>
      ),
    }),
    colHelper.accessor('lastPurchaseDate', {
      header: 'Last Purchase',
      cell: info => {
        const val = info.getValue() as string | null
        return <span className="font-mono text-xs">{val ? formatDate(val) : '—'}</span>
      },
    }),
    colHelper.accessor('is_active', {
      header: 'Status',
      cell: info => (
        <span className={`inline-block px-2 py-0.5 font-mono text-xs font-bold uppercase ${
          info.getValue() ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-500'
        }`}>
          {info.getValue() ? 'Active' : 'Inactive'}
        </span>
      ),
    }),
    colHelper.display({
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => {
        const c = row.original
        return (
          <div className="flex gap-1">
            <button
              onClick={() => setDrawerCustomer(c)}
              className="font-mono text-xs uppercase border border-[#111] px-2 py-1 hover:bg-[#111] hover:text-white"
            >
              View
            </button>
            <button
              onClick={() => setDeactivateTarget(c)}
              className={`font-mono text-xs uppercase border px-2 py-1 ${
                c.is_active
                  ? 'border-red-400 text-red-500 hover:bg-red-500 hover:text-white'
                  : 'border-green-500 text-green-600 hover:bg-green-500 hover:text-white'
              }`}
            >
              {c.is_active ? 'Deactivate' : 'Reactivate'}
            </button>
          </div>
        )
      },
    }),
  ]

  // Derive top customer from merged data (highest totalSpent on this page)
  const topCustomer = customers.length > 0
    ? customers.reduce((best, c) => ((c.totalSpent ?? 0) > (best.totalSpent ?? 0) ? c : best))
    : null

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Users size={24} className="text-accent-orange" />
          <h1 className="font-mono text-2xl font-black uppercase tracking-widest">Customers</h1>
        </div>
        <button
          onClick={() => setAddModalOpen(true)}
          className="flex items-center gap-2 bg-[#111] text-white font-mono text-xs uppercase px-4 py-2 hover:bg-accent-orange"
        >
          <Plus size={14} />
          Add Customer
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-4">
        <div className="border-2 border-[#111] shadow-[4px_4px_0px_#111] bg-white p-4">
          <div className="flex items-center gap-2 mb-2">
            <UserCheck size={16} className="text-accent-orange" />
            <p className="font-mono text-xs uppercase tracking-widest text-gray-500">Total Active</p>
          </div>
          <p className="font-mono text-3xl font-black">{stats.totalActive}</p>
        </div>
        <div className="border-2 border-[#111] shadow-[4px_4px_0px_#111] bg-white p-4">
          <div className="flex items-center gap-2 mb-2">
            <Plus size={16} className="text-accent-orange" />
            <p className="font-mono text-xs uppercase tracking-widest text-gray-500">New This Month</p>
          </div>
          <p className="font-mono text-3xl font-black">{stats.newThisMonth}</p>
        </div>
        <div className="border-2 border-[#111] shadow-[4px_4px_0px_#111] bg-white p-4">
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp size={16} className="text-accent-orange" />
            <p className="font-mono text-xs uppercase tracking-widest text-gray-500">Top Customer</p>
          </div>
          {topCustomer ? (
            <>
              <p className="font-mono text-sm font-black truncate">{topCustomer.name}</p>
              <p className="font-mono text-xs text-gray-500">{formatCurrency(topCustomer.totalSpent ?? 0)} spent</p>
            </>
          ) : (
            <p className="font-mono text-sm text-gray-400">—</p>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-3 items-center">
        <input
          type="text"
          placeholder="Search by name..."
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1) }}
          className="border-2 border-[#111] font-mono text-xs px-3 py-2 w-64 focus:outline-none focus:border-accent-orange"
        />
        <label className="flex items-center gap-2 font-mono text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={showInactive}
            onChange={e => { setShowInactive(e.target.checked); setPage(1) }}
            className="border border-[#111]"
          />
          Show Inactive
        </label>
      </div>

      {/* Background refresh indicator */}
      {isFetching && !loading && (
        <div className="fixed top-0 left-0 right-0 h-0.5 bg-accent-orange animate-pulse z-50" />
      )}

      {/* Table */}
      <div className="border-2 border-[#111]">
        {loading ? (
          <TableSkeleton rows={20} columns={6} />
        ) : (
          <DataTable
            columns={columns as ColumnDef<CustomerSummary, unknown>[]}
            data={customers}
            isLoading={false}
            emptyMessage="No records found. Add your first entry."
          />
        )}
      </div>

      {/* Pagination */}
      {total > pageSize && (
        <div className="flex items-center gap-4">
          <button
            disabled={page === 1}
            onClick={() => setPage(p => p - 1)}
            className="border-2 border-[#111] font-mono text-xs uppercase px-3 py-1 disabled:opacity-40 hover:bg-[#111] hover:text-white"
          >
            Prev
          </button>
          <span className="font-mono text-xs">Page {page} of {Math.ceil(total / pageSize)}</span>
          <button
            disabled={page * pageSize >= total}
            onClick={() => setPage(p => p + 1)}
            className="border-2 border-[#111] font-mono text-xs uppercase px-3 py-1 disabled:opacity-40 hover:bg-[#111] hover:text-white"
          >
            Next
          </button>
        </div>
      )}

      {/* Add Customer Modal */}
      <CustomerFormModal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onSaved={() => { setAddModalOpen(false); refetch() }}
      />

      {/* Detail Drawer */}
      <CustomerDetailDrawer
        customer={drawerCustomer}
        onClose={() => setDrawerCustomer(null)}
        onUpdated={updated => {
          setDrawerCustomer(prev => prev ? { ...prev, ...updated } : null)
          if (tenantId) {
            queryClient.invalidateQueries({ queryKey: queryKeys.customers.all(tenantId) })
          }
        }}
      />

      {/* Deactivate/Reactivate Confirm */}
      <ConfirmDialog
        isOpen={Boolean(deactivateTarget)}
        onClose={() => setDeactivateTarget(null)}
        onConfirm={() => deactivateTarget && handleToggleActive(deactivateTarget)}
        title={deactivateTarget?.is_active ? 'Deactivate Customer' : 'Reactivate Customer'}
        message={`Are you sure you want to ${deactivateTarget?.is_active ? 'deactivate' : 'reactivate'} ${deactivateTarget?.name}?`}
        variant={deactivateTarget?.is_active ? 'danger' : 'default'}
        confirmLabel={deactivateTarget?.is_active ? 'Deactivate' : 'Reactivate'}
      />
    </div>
  )
}

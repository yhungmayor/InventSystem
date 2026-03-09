import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { createColumnHelper, type ColumnDef } from '@tanstack/react-table'
import { ClipboardList, Plus, RefreshCw, Send } from 'lucide-react'
import toast from 'react-hot-toast'
import { DataTable } from '@/components/common/DataTable'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { PermissionGate } from '@/components/common/PermissionGate'
import { documentService, type POSummary } from '@/services/documentService'
import { formatCurrency, formatDate } from '@/lib/utils'

const colHelper = createColumnHelper<POSummary>()

const STATUS_COLORS: Record<string, string> = {
  draft:               'bg-gray-100 text-gray-700',
  sent:                'bg-blue-100 text-blue-800',
  partially_received:  'bg-yellow-100 text-yellow-800',
  received:            'bg-green-100 text-green-800',
  cancelled:           'bg-red-100 text-red-800',
}

const STATUS_LABELS: Record<string, string> = {
  draft:               'Draft',
  sent:                'Sent',
  partially_received:  'Partial',
  received:            'Received',
  cancelled:           'Cancelled',
}

export function PurchaseOrders() {
  const [pos, setPOs] = useState<POSummary[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)
  const pageSize = 25

  const [stats, setStats] = useState({ openPOs: 0, awaitingDelivery: 0, totalValueThisMonth: 0 })

  // Confirm dialog state
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [confirmTarget, setConfirmTarget] = useState<{ id: string; action: 'delete' | 'cancel'; label: string } | null>(null)

  const fetchData = async () => {
    setLoading(true)
    try {
      const [listResult, statsResult] = await Promise.all([
        documentService.getPOList({ search, status: statusFilter, page, pageSize }),
        documentService.getPOSummaryStats(),
      ])
      setPOs(listResult.data)
      setTotal(listResult.total)
      setStats(statsResult)
    } catch (err) {
      toast.error('Failed to load purchase orders')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchData() }, [search, statusFilter, page])

  const handleAction = (id: string, action: 'delete' | 'cancel', label: string) => {
    setConfirmTarget({ id, action, label })
    setConfirmOpen(true)
  }

  const handleConfirm = async () => {
    if (!confirmTarget) return
    try {
      if (confirmTarget.action === 'delete') {
        await documentService.deletePO(confirmTarget.id)
        toast.success('Purchase order deleted')
      } else {
        await documentService.updatePOStatus(confirmTarget.id, 'cancelled')
        toast.success('Purchase order cancelled')
      }
      fetchData()
    } catch {
      toast.error('Action failed')
    } finally {
      setConfirmOpen(false)
      setConfirmTarget(null)
    }
  }

  const handleMarkSent = async (id: string) => {
    try {
      await documentService.updatePOStatus(id, 'sent')
      toast.success('Marked as sent')
      fetchData()
    } catch {
      toast.error('Failed to update status')
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const columns: ColumnDef<POSummary, any>[] = [
    colHelper.accessor('po_number', {
      header: 'PO Number',
      cell: info => (
        <span className="font-mono text-xs font-bold text-accent-orange">
          {info.getValue() as string}
        </span>
      ),
    }),
    colHelper.accessor(row => row.suppliers?.name ?? '—', {
      id: 'supplier',
      header: 'Supplier',
      cell: info => <span className="font-mono text-xs">{info.getValue() as string}</span>,
    }),
    colHelper.accessor(row => row.warehouses?.name ?? '—', {
      id: 'warehouse',
      header: 'Warehouse',
      cell: info => <span className="font-mono text-xs">{info.getValue() as string}</span>,
    }),
    colHelper.accessor(row => row.purchase_order_items?.length ?? 0, {
      id: 'items',
      header: 'Items',
      cell: info => <span className="font-mono text-xs">{info.getValue() as number}</span>,
    }),
    colHelper.accessor('total', {
      header: 'Total',
      cell: info => (
        <span className="font-mono text-xs font-bold">{formatCurrency(info.getValue() as number)}</span>
      ),
    }),
    colHelper.accessor('expected_date', {
      header: 'Expected',
      cell: info => {
        const val = info.getValue() as string | null
        return <span className="font-mono text-xs">{val ? formatDate(val) : '—'}</span>
      },
    }),
    colHelper.accessor('status', {
      header: 'Status',
      cell: info => {
        const status = info.getValue() as string
        return (
          <span className={`inline-block px-2 py-0.5 font-mono text-xs font-bold uppercase ${STATUS_COLORS[status] ?? 'bg-gray-100 text-gray-700'}`}>
            {STATUS_LABELS[status] ?? status}
          </span>
        )
      },
    }),
    colHelper.accessor(row => row.profiles?.full_name ?? '—', {
      id: 'created_by',
      header: 'Created By',
      cell: info => <span className="font-mono text-xs">{info.getValue() as string}</span>,
    }),
    colHelper.display({
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => {
        const po = row.original
        return (
          <div className="flex gap-2">
            {(po.status === 'draft' || po.status === 'sent' || po.status === 'partially_received') && (
              <Link
                to={`/dashboard/purchase-orders/${po.id}/receive`}
                className="font-mono text-xs uppercase border border-[#111] px-2 py-1 hover:bg-[#111] hover:text-white"
              >
                Receive
              </Link>
            )}
            {po.status === 'draft' && (
              <>
                <Link
                  to={`/dashboard/purchase-orders/${po.id}/edit`}
                  className="font-mono text-xs uppercase border border-[#111] px-2 py-1 hover:bg-[#111] hover:text-white"
                >
                  Edit
                </Link>
                <button
                  onClick={() => handleMarkSent(po.id)}
                  className="font-mono text-xs uppercase border border-blue-600 text-blue-600 px-2 py-1 hover:bg-blue-600 hover:text-white"
                >
                  Mark Sent
                </button>
                <button
                  onClick={() => handleAction(po.id, 'delete', po.po_number)}
                  className="font-mono text-xs uppercase border border-red-500 text-red-500 px-2 py-1 hover:bg-red-500 hover:text-white"
                >
                  Delete
                </button>
              </>
            )}
            {(po.status === 'sent' || po.status === 'partially_received') && (
              <button
                onClick={() => handleAction(po.id, 'cancel', po.po_number)}
                className="font-mono text-xs uppercase border border-red-500 text-red-500 px-2 py-1 hover:bg-red-500 hover:text-white"
              >
                Cancel
              </button>
            )}
          </div>
        )
      },
    }),
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ClipboardList size={24} className="text-accent-orange" />
          <h1 className="font-mono text-2xl font-black uppercase tracking-widest">Purchase Orders</h1>
        </div>
        <PermissionGate permission="documents.create_po">
          <Link
            to="/dashboard/purchase-orders/new"
            className="flex items-center gap-2 bg-[#111] text-white font-mono text-xs uppercase px-4 py-2 hover:bg-accent-orange"
          >
            <Plus size={14} />
            New Purchase Order
          </Link>
        </PermissionGate>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Open POs', value: stats.openPOs, icon: ClipboardList },
          { label: 'Awaiting Delivery', value: stats.awaitingDelivery, icon: Send },
          { label: 'Value This Month', value: formatCurrency(stats.totalValueThisMonth), icon: RefreshCw },
        ].map(card => (
          <div key={card.label} className="border-2 border-[#111] shadow-[4px_4px_0px_#111] bg-white p-4">
            <p className="font-mono text-xs uppercase tracking-widest text-gray-500">{card.label}</p>
            <p className="font-mono text-2xl font-black mt-1">{card.value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex gap-3 items-center">
        <input
          type="text"
          placeholder="Search PO number..."
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1) }}
          className="border-2 border-[#111] font-mono text-xs px-3 py-2 w-64 focus:outline-none focus:border-accent-orange"
        />
        <select
          value={statusFilter}
          onChange={e => { setStatusFilter(e.target.value); setPage(1) }}
          className="border-2 border-[#111] font-mono text-xs px-3 py-2 bg-white focus:outline-none"
        >
          <option value="">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="sent">Sent</option>
          <option value="partially_received">Partially Received</option>
          <option value="received">Received</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <button
          onClick={fetchData}
          className="border-2 border-[#111] font-mono text-xs uppercase px-3 py-2 hover:bg-[#111] hover:text-white"
        >
          Refresh
        </button>
      </div>

      {/* Table */}
      <div className="border-2 border-[#111]">
        <DataTable
          columns={columns}
          data={pos}
          isLoading={loading}
          emptyMessage="No purchase orders found. Create your first PO."
        />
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
          <span className="font-mono text-xs">
            Page {page} of {Math.ceil(total / pageSize)}
          </span>
          <button
            disabled={page * pageSize >= total}
            onClick={() => setPage(p => p + 1)}
            className="border-2 border-[#111] font-mono text-xs uppercase px-3 py-1 disabled:opacity-40 hover:bg-[#111] hover:text-white"
          >
            Next
          </button>
        </div>
      )}

      {/* Confirm Dialog */}
      <ConfirmDialog
        isOpen={confirmOpen}
        title={confirmTarget?.action === 'delete' ? 'Delete Purchase Order' : 'Cancel Purchase Order'}
        message={`Are you sure you want to ${confirmTarget?.action} ${confirmTarget?.label}? This cannot be undone.`}
        onConfirm={handleConfirm}
        onClose={() => { setConfirmOpen(false); setConfirmTarget(null) }}
      />
    </div>
  )
}

import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { createColumnHelper, type ColumnDef } from '@tanstack/react-table'
import { FileText, Plus } from 'lucide-react'
import toast from 'react-hot-toast'
import { DataTable } from '@/components/common/DataTable'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { Modal } from '@/components/common/Modal'
import { PermissionGate } from '@/components/common/PermissionGate'
import { documentService, type QuotationSummary } from '@/services/documentService'
import { warehouseService } from '@/services/warehouseService'
import { formatCurrency, formatDate } from '@/lib/utils'
import type { Warehouse } from '@/types'

const colHelper = createColumnHelper<QuotationSummary>()

const STATUS_COLORS: Record<string, string> = {
  draft:     'bg-gray-100 text-gray-700',
  sent:      'bg-blue-100 text-blue-800',
  accepted:  'bg-green-100 text-green-800',
  rejected:  'bg-red-100 text-red-800',
  expired:   'bg-orange-100 text-orange-800',
  converted: 'bg-purple-100 text-purple-800',
}

export function Quotations() {
  const navigate = useNavigate()
  const [quotes, setQuotes] = useState<QuotationSummary[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)
  const pageSize = 25

  const [confirmOpen, setConfirmOpen] = useState(false)
  const [confirmTarget, setConfirmTarget] = useState<{
    id: string; action: 'delete' | 'reject' | 'expire'; label: string
  } | null>(null)

  const [convertModalOpen, setConvertModalOpen] = useState(false)
  const [convertQuoteId, setConvertQuoteId] = useState<string | null>(null)
  const [convertQuoteNumber, setConvertQuoteNumber] = useState('')
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [selectedWarehouseId, setSelectedWarehouseId] = useState('')
  const [converting, setConverting] = useState(false)

  const fetchData = async () => {
    setLoading(true)
    try {
      const result = await documentService.getQuotationList({ search, status: statusFilter, page, pageSize })
      setQuotes(result.data)
      setTotal(result.total)
    } catch {
      toast.error('Failed to load quotations')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchData() }, [search, statusFilter, page])

  useEffect(() => {
    warehouseService.getAll().then(list => {
      setWarehouses(list)
      if (list.length > 0) setSelectedWarehouseId(list[0].id)
    }).catch(() => {})
  }, [])

  const handleMarkSent = async (id: string) => {
    try {
      await documentService.updateQuotationStatus(id, 'sent')
      toast.success('Marked as sent')
      fetchData()
    } catch { toast.error('Failed') }
  }

  const handleMarkAccepted = async (id: string) => {
    try {
      await documentService.updateQuotationStatus(id, 'accepted')
      toast.success('Marked as accepted')
      fetchData()
    } catch { toast.error('Failed') }
  }

  const handleConfirm = async () => {
    if (!confirmTarget) return
    try {
      if (confirmTarget.action === 'delete') {
        await documentService.deleteQuotation(confirmTarget.id)
        toast.success('Quotation deleted')
      } else if (confirmTarget.action === 'reject') {
        await documentService.updateQuotationStatus(confirmTarget.id, 'rejected')
        toast.success('Quotation rejected')
      } else {
        await documentService.updateQuotationStatus(confirmTarget.id, 'expired')
        toast.success('Quotation marked as expired')
      }
      fetchData()
    } catch { toast.error('Action failed') }
    finally {
      setConfirmOpen(false)
      setConfirmTarget(null)
    }
  }

  const openConvertModal = (quote: QuotationSummary) => {
    setConvertQuoteId(quote.id)
    setConvertQuoteNumber(quote.quote_number)
    setConvertModalOpen(true)
  }

  const handleConvert = async () => {
    if (!convertQuoteId || !selectedWarehouseId) return
    setConverting(true)
    try {
      const { saleId, invoiceNumber } = await documentService.convertQuotationToSale(
        convertQuoteId,
        selectedWarehouseId
      )
      toast.success(`Sale ${invoiceNumber} created`)
      setConvertModalOpen(false)
      navigate(`/dashboard/sales/${saleId}`)
    } catch (err: any) {
      toast.error(err?.message ?? 'Conversion failed')
    } finally {
      setConverting(false)
    }
  }

  const columns: ColumnDef<QuotationSummary, any>[] = [
    colHelper.accessor('quote_number', {
      header: 'Quote #',
      cell: info => (
        <span className="font-mono text-xs font-bold text-accent-orange">
          {info.getValue() as string}
        </span>
      ),
    }),
    colHelper.accessor(row => row.customers?.name ?? '—', {
      id: 'customer',
      header: 'Customer',
      cell: info => <span className="font-mono text-xs">{info.getValue() as string}</span>,
    }),
    colHelper.accessor(row => row.quotation_items?.length ?? 0, {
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
    colHelper.accessor('valid_until', {
      header: 'Valid Until',
      cell: info => {
        const val = info.getValue() as string | null
        return <span className="font-mono text-xs">{val ? formatDate(val) : '—'}</span>
      },
    }),
    colHelper.accessor('created_at', {
      header: 'Created',
      cell: info => <span className="font-mono text-xs">{formatDate(info.getValue() as string)}</span>,
    }),
    colHelper.accessor('status', {
      header: 'Status',
      cell: info => {
        const status = info.getValue() as string
        return (
          <span className={`inline-block px-2 py-0.5 font-mono text-xs font-bold uppercase ${STATUS_COLORS[status] ?? 'bg-gray-100 text-gray-700'}`}>
            {status}
          </span>
        )
      },
    }),
    colHelper.display({
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => {
        const q = row.original
        return (
          <div className="flex flex-wrap gap-1">
            {q.status === 'draft' && (
              <>
                <Link
                  to={`/dashboard/quotations/${q.id}/edit`}
                  className="font-mono text-xs uppercase border border-[#111] px-2 py-1 hover:bg-[#111] hover:text-white"
                >
                  Edit
                </Link>
                <button
                  onClick={() => handleMarkSent(q.id)}
                  className="font-mono text-xs uppercase border border-blue-600 text-blue-600 px-2 py-1 hover:bg-blue-600 hover:text-white"
                >
                  Send
                </button>
                <button
                  onClick={() => { setConfirmTarget({ id: q.id, action: 'delete', label: q.quote_number }); setConfirmOpen(true) }}
                  className="font-mono text-xs uppercase border border-red-500 text-red-500 px-2 py-1 hover:bg-red-500 hover:text-white"
                >
                  Delete
                </button>
              </>
            )}
            {q.status === 'sent' && (
              <>
                <button
                  onClick={() => handleMarkAccepted(q.id)}
                  className="font-mono text-xs uppercase border border-green-600 text-green-600 px-2 py-1 hover:bg-green-600 hover:text-white"
                >
                  Accept
                </button>
                <button
                  onClick={() => { setConfirmTarget({ id: q.id, action: 'reject', label: q.quote_number }); setConfirmOpen(true) }}
                  className="font-mono text-xs uppercase border border-red-500 text-red-500 px-2 py-1 hover:bg-red-500 hover:text-white"
                >
                  Reject
                </button>
                <button
                  onClick={() => { setConfirmTarget({ id: q.id, action: 'expire', label: q.quote_number }); setConfirmOpen(true) }}
                  className="font-mono text-xs uppercase border border-orange-500 text-orange-500 px-2 py-1 hover:bg-orange-500 hover:text-white"
                >
                  Expire
                </button>
              </>
            )}
            {q.status === 'accepted' && (
              <button
                onClick={() => openConvertModal(q)}
                className="font-mono text-xs uppercase border border-[#111] bg-accent-orange text-white px-2 py-1 hover:bg-[#111]"
              >
                Convert
              </button>
            )}
            {q.status === 'converted' && q.converted_sale_id && (
              <Link
                to={`/dashboard/sales/${q.converted_sale_id}`}
                className="font-mono text-xs uppercase border border-purple-600 text-purple-600 px-2 py-1 hover:bg-purple-600 hover:text-white"
              >
                View Sale
              </Link>
            )}
          </div>
        )
      },
    }),
  ]

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <FileText size={24} className="text-accent-orange" />
          <h1 className="font-mono text-2xl font-black uppercase tracking-widest">Quotations</h1>
        </div>
        <PermissionGate permission="documents.create_quotation">
          <Link
            to="/dashboard/quotations/new"
            className="flex items-center gap-2 bg-[#111] text-white font-mono text-xs uppercase px-4 py-2 hover:bg-accent-orange"
          >
            <Plus size={14} />
            New Quotation
          </Link>
        </PermissionGate>
      </div>

      <div className="flex gap-3 items-center">
        <input
          type="text"
          placeholder="Search quote number..."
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
          <option value="accepted">Accepted</option>
          <option value="rejected">Rejected</option>
          <option value="expired">Expired</option>
          <option value="converted">Converted</option>
        </select>
      </div>

      <div className="border-2 border-[#111]">
        <DataTable
          columns={columns as ColumnDef<QuotationSummary, any>[]}
          data={quotes}
          isLoading={loading}
          emptyMessage="No quotations found. Create your first quote."
        />
      </div>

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

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => { setConfirmOpen(false); setConfirmTarget(null) }}
        onConfirm={handleConfirm}
        title={
          confirmTarget?.action === 'delete' ? 'Delete Quotation' :
          confirmTarget?.action === 'reject' ? 'Reject Quotation' : 'Expire Quotation'
        }
        message={`Are you sure you want to ${confirmTarget?.action} ${confirmTarget?.label}?`}
        confirmLabel={confirmTarget?.action === 'delete' ? 'Delete' : 'Confirm'}
        variant={confirmTarget?.action === 'delete' ? 'danger' : 'default'}
      />

      <Modal
        isOpen={convertModalOpen}
        onClose={() => setConvertModalOpen(false)}
        title={`Convert ${convertQuoteNumber} to Sale`}
      >
        <div className="space-y-4">
          <p className="font-mono text-xs text-gray-600">
            Select the warehouse to assign stock from. FEFO batch allocation will be applied automatically.
          </p>
          <div>
            <label className="font-mono text-xs uppercase tracking-widest text-gray-500 block mb-1">
              Warehouse *
            </label>
            <select
              value={selectedWarehouseId}
              onChange={e => setSelectedWarehouseId(e.target.value)}
              className="w-full border-2 border-[#111] font-mono text-sm px-3 py-2 bg-white focus:outline-none focus:border-accent-orange"
            >
              {warehouses.map(w => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              onClick={() => setConvertModalOpen(false)}
              className="border-2 border-[#111] font-mono text-xs uppercase px-4 py-2 hover:bg-gray-100"
            >
              Cancel
            </button>
            <button
              onClick={handleConvert}
              disabled={converting || !selectedWarehouseId}
              className="bg-[#111] text-white font-mono text-xs uppercase px-4 py-2 hover:bg-accent-orange disabled:opacity-50"
            >
              {converting ? 'Converting...' : 'Convert to Sale'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

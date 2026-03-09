import { useEffect, useState } from 'react'
import { createColumnHelper, type ColumnDef } from '@tanstack/react-table'
import { FileMinus, Plus } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import toast from 'react-hot-toast'
import { DataTable } from '@/components/common/DataTable'
import { Modal } from '@/components/common/Modal'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { FormField } from '@/components/common/FormField'
import { PermissionGate } from '@/components/common/PermissionGate'
import { documentService, type CreditNoteSummary, type Customer } from '@/services/documentService'
import { issueCreditNoteSchema, applyCreditNoteSchema, type IssueCreditNoteFormData, type ApplyCreditNoteFormData } from '@/lib/validations'
import { formatCurrency, formatDate } from '@/lib/utils'

const colHelper = createColumnHelper<CreditNoteSummary>()

const CN_STATUS_COLORS: Record<string, string> = {
  issued:  'bg-blue-100 text-blue-800',
  applied: 'bg-green-100 text-green-800',
  voided:  'bg-red-100 text-red-800',
}

export function CreditNotes() {
  const [notes, setNotes] = useState<CreditNoteSummary[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)
  const pageSize = 25

  // Customers for Issue modal
  const [customers, setCustomers] = useState<Customer[]>([])

  // Issue Credit Note modal
  const [issueOpen, setIssueOpen] = useState(false)

  // Apply Credit Note modal
  const [applyOpen, setApplyOpen] = useState(false)
  const [applyTarget, setApplyTarget] = useState<CreditNoteSummary | null>(null)

  // Void confirm
  const [voidOpen, setVoidOpen] = useState(false)
  const [voidTarget, setVoidTarget] = useState<CreditNoteSummary | null>(null)

  const issueForm = useForm<IssueCreditNoteFormData>({
    resolver: zodResolver(issueCreditNoteSchema),
  })

  const applyForm = useForm<ApplyCreditNoteFormData>({
    resolver: zodResolver(applyCreditNoteSchema),
  })

  const fetchData = async () => {
    setLoading(true)
    try {
      const result = await documentService.getCreditNoteList({ search, status: statusFilter, page, pageSize })
      setNotes(result.data)
      setTotal(result.total)
    } catch {
      toast.error('Failed to load credit notes')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchData() }, [search, statusFilter, page])

  useEffect(() => {
    documentService.getCustomers().then(setCustomers).catch(() => {})
  }, [])

  const handleIssue = async (data: IssueCreditNoteFormData) => {
    try {
      const { cn_number } = await documentService.issueCreditNote(data)
      toast.success(`Credit note ${cn_number} issued`)
      issueForm.reset()
      setIssueOpen(false)
      fetchData()
    } catch {
      toast.error('Failed to issue credit note')
    }
  }

  const handleApply = async (data: ApplyCreditNoteFormData) => {
    if (!applyTarget) return
    try {
      await documentService.applyCreditNote(applyTarget.id, data.saleId)
      toast.success('Credit note applied to sale')
      applyForm.reset()
      setApplyOpen(false)
      setApplyTarget(null)
      fetchData()
    } catch (err: any) {
      toast.error(err?.message ?? 'Failed to apply credit note')
    }
  }

  const handleVoid = async () => {
    if (!voidTarget) return
    try {
      await documentService.voidCreditNote(voidTarget.id)
      toast.success('Credit note voided')
      fetchData()
    } catch {
      toast.error('Failed to void credit note')
    } finally {
      setVoidOpen(false)
      setVoidTarget(null)
    }
  }

  const columns: ColumnDef<CreditNoteSummary, any>[] = [
    colHelper.accessor('cn_number', {
      header: 'CN #',
      cell: info => (
        <span className="font-mono text-xs font-bold text-accent-orange">{info.getValue() as string}</span>
      ),
    }),
    colHelper.accessor(row => row.customers?.name ?? '—', {
      id: 'customer',
      header: 'Customer',
      cell: info => <span className="font-mono text-xs">{info.getValue() as string}</span>,
    }),
    colHelper.accessor('amount', {
      header: 'Amount',
      cell: info => <span className="font-mono text-xs font-bold">{formatCurrency(info.getValue() as number)}</span>,
    }),
    colHelper.accessor('reason', {
      header: 'Reason',
      cell: info => <span className="font-mono text-xs text-gray-600">{(info.getValue() as string | null) ?? '—'}</span>,
    }),
    colHelper.accessor('status', {
      header: 'Status',
      cell: info => {
        const s = info.getValue() as string
        return (
          <span className={`inline-block px-2 py-0.5 font-mono text-xs font-bold uppercase ${CN_STATUS_COLORS[s] ?? 'bg-gray-100 text-gray-700'}`}>
            {s}
          </span>
        )
      },
    }),
    colHelper.accessor('created_at', {
      header: 'Issued',
      cell: info => <span className="font-mono text-xs">{formatDate(info.getValue() as string)}</span>,
    }),
    colHelper.display({
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => {
        const cn = row.original
        return (
          <div className="flex gap-1 flex-wrap">
            {cn.status === 'issued' && (
              <>
                <button
                  onClick={() => { setApplyTarget(cn); setApplyOpen(true) }}
                  className="font-mono text-xs uppercase border border-green-600 text-green-600 px-2 py-1 hover:bg-green-600 hover:text-white"
                >
                  Apply
                </button>
                <button
                  onClick={() => { setVoidTarget(cn); setVoidOpen(true) }}
                  className="font-mono text-xs uppercase border border-red-500 text-red-500 px-2 py-1 hover:bg-red-500 hover:text-white"
                >
                  Void
                </button>
              </>
            )}
            {cn.status === 'applied' && cn.sales && (
              <span className="font-mono text-xs text-gray-500">
                Applied to {cn.sales.invoice_number}
              </span>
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
          <FileMinus size={24} className="text-accent-orange" />
          <h1 className="font-mono text-2xl font-black uppercase tracking-widest">Credit Notes</h1>
        </div>
        <PermissionGate permission="documents.create_credit_note">
          <button
            onClick={() => setIssueOpen(true)}
            className="flex items-center gap-2 bg-[#111] text-white font-mono text-xs uppercase px-4 py-2 hover:bg-accent-orange"
          >
            <Plus size={14} />
            Issue Credit Note
          </button>
        </PermissionGate>
      </div>

      <div className="flex gap-3 items-center">
        <input
          type="text"
          placeholder="Search CN number..."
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
          <option value="issued">Issued</option>
          <option value="applied">Applied</option>
          <option value="voided">Voided</option>
        </select>
      </div>

      <div className="border-2 border-[#111]">
        <DataTable
          columns={columns as ColumnDef<CreditNoteSummary, any>[]}
          data={notes}
          isLoading={loading}
          emptyMessage="No credit notes found."
          emptyIcon={<FileMinus className="w-10 h-10" />}
        />
      </div>

      {total > pageSize && (
        <div className="flex items-center gap-4">
          <button disabled={page === 1} onClick={() => setPage(p => p - 1)}
            className="border-2 border-[#111] font-mono text-xs uppercase px-3 py-1 disabled:opacity-40 hover:bg-[#111] hover:text-white">
            Prev
          </button>
          <span className="font-mono text-xs">Page {page} of {Math.ceil(total / pageSize)}</span>
          <button disabled={page * pageSize >= total} onClick={() => setPage(p => p + 1)}
            className="border-2 border-[#111] font-mono text-xs uppercase px-3 py-1 disabled:opacity-40 hover:bg-[#111] hover:text-white">
            Next
          </button>
        </div>
      )}

      {/* Issue Credit Note Modal */}
      <Modal isOpen={issueOpen} onClose={() => { setIssueOpen(false); issueForm.reset() }} title="Issue Credit Note">
        <form onSubmit={issueForm.handleSubmit(handleIssue)} className="space-y-4">
          {/* Customer select — manual label+select (FormField can't wrap select) */}
          <div>
            <label className="font-mono text-xs uppercase tracking-widest text-gray-500 block mb-1">
              Customer *
            </label>
            <select
              {...issueForm.register('customerId')}
              className="w-full border-2 border-[#111] font-mono text-sm px-3 py-2 bg-white focus:outline-none focus:border-accent-orange"
            >
              <option value="">Select customer...</option>
              {customers.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            {issueForm.formState.errors.customerId && (
              <p className="font-mono text-xs text-red-600 mt-1">{issueForm.formState.errors.customerId.message}</p>
            )}
          </div>
          <FormField
            label="Amount *"
            type="number"
            error={issueForm.formState.errors.amount?.message}
            placeholder="0.00"
            {...issueForm.register('amount', { valueAsNumber: true })}
          />
          {/* Reason — textarea, manual render */}
          <div>
            <label className="font-mono text-xs uppercase tracking-widest text-gray-500 block mb-1">
              Reason *
            </label>
            <textarea
              {...issueForm.register('reason')}
              rows={3}
              className="w-full border-2 border-[#111] font-mono text-sm px-3 py-2 focus:outline-none focus:border-accent-orange resize-none"
              placeholder="Explain why this credit note is being issued..."
            />
            {issueForm.formState.errors.reason && (
              <p className="font-mono text-xs text-red-600 mt-1">{issueForm.formState.errors.reason.message}</p>
            )}
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => { setIssueOpen(false); issueForm.reset() }}
              className="border-2 border-[#111] font-mono text-xs uppercase px-4 py-2 hover:bg-gray-100">
              Cancel
            </button>
            <button type="submit" disabled={issueForm.formState.isSubmitting}
              className="bg-[#111] text-white font-mono text-xs uppercase px-4 py-2 hover:bg-accent-orange disabled:opacity-50">
              {issueForm.formState.isSubmitting ? 'Issuing...' : 'Issue Credit Note'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Apply Credit Note Modal */}
      <Modal
        isOpen={applyOpen}
        onClose={() => { setApplyOpen(false); setApplyTarget(null); applyForm.reset() }}
        title={`Apply ${applyTarget?.cn_number ?? 'Credit Note'}`}
      >
        <form onSubmit={applyForm.handleSubmit(handleApply)} className="space-y-4">
          <p className="font-mono text-xs text-gray-600">
            Amount: <strong>{formatCurrency(applyTarget?.amount ?? 0)}</strong>
            {' '}for {applyTarget?.customers?.name}
          </p>
          <FormField
            label="Sale Invoice ID *"
            error={applyForm.formState.errors.saleId?.message}
            placeholder="Paste sale UUID here..."
            {...applyForm.register('saleId')}
          />
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => { setApplyOpen(false); setApplyTarget(null); applyForm.reset() }}
              className="border-2 border-[#111] font-mono text-xs uppercase px-4 py-2 hover:bg-gray-100">
              Cancel
            </button>
            <button type="submit" disabled={applyForm.formState.isSubmitting}
              className="bg-[#111] text-white font-mono text-xs uppercase px-4 py-2 hover:bg-accent-orange disabled:opacity-50">
              {applyForm.formState.isSubmitting ? 'Applying...' : 'Apply to Sale'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Void Confirm Dialog */}
      <ConfirmDialog
        isOpen={voidOpen}
        onClose={() => { setVoidOpen(false); setVoidTarget(null) }}
        onConfirm={handleVoid}
        title="Void Credit Note"
        message={`Void credit note ${voidTarget?.cn_number}? This cannot be undone.`}
        confirmLabel="Void"
        variant="danger"
      />
    </div>
  )
}

import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, RefreshCw, XCircle } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useSale, useVoidSale } from '../../hooks/queries/useSales'
import { queryKeys } from '@/lib/queryKeys'
import { formatCurrency, formatDate } from '../../lib/utils'
import { ReturnModal } from './modals/ReturnModal'
import { InvoiceDownloadButton } from '../../components/common/InvoicePDF'
import { useAuthStore } from '../../stores/authStore'
import { PermissionGate } from '@/components/common/PermissionGate'
import toast from 'react-hot-toast'

const statusColors: Record<string, string> = {
  completed: 'bg-green-100 text-green-800',
  refunded: 'bg-blue-100 text-blue-800',
  partially_refunded: 'bg-yellow-100 text-yellow-800',
  voided: 'bg-red-100 text-red-800',
}

export function SaleDetail() {
  const { id } = useParams<{ id: string }>()
  const tenant = useAuthStore((s) => s.tenant)
  const tenantId = useAuthStore((s) => s.profile?.tenant_id ?? '')
  const queryClient = useQueryClient()

  const { data: sale, isLoading, error } = useSale(id)
  const voidMutation = useVoidSale(id ?? '')

  const [showReturn, setShowReturn] = useState(false)

  function handleVoid() {
    if (!sale) return
    if (!window.confirm('Void this sale? Stock will be returned.')) return
    voidMutation.mutate('Voided by staff', {
      onSuccess: () => toast.success('Sale voided'),
      onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to void sale'),
    })
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-accent-orange border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (error || !sale) {
    return (
      <div className="bg-red-50 border-2 border-red-500 px-4 py-3 font-mono text-sm text-red-700">
        {error instanceof Error ? error.message : 'Sale not found'}
      </div>
    )
  }

  const cashierName = sale.profiles?.full_name ?? '—'
  const customerName = sale.customers?.name ?? '—'

  return (
    <div className="flex flex-col gap-6">
      {/* Back link */}
      <Link
        to="/dashboard/sales"
        className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-structural-light hover:text-structural transition-colors w-fit"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Sales
      </Link>

      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="font-heading font-bold text-3xl uppercase tracking-tight">
            {sale.invoice_number}
          </h1>
          <p className="font-mono text-xs text-structural-light mt-1">
            {formatDate(sale.created_at)}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className={`px-3 py-1 font-mono text-xs font-bold uppercase ${statusColors[sale.status] ?? 'bg-gray-100 text-gray-700'}`}>
            {sale.status}
          </span>
          {/* Download Invoice — always available */}
          {tenant && (
            <InvoiceDownloadButton sale={sale} tenant={tenant} />
          )}
          {sale.status === 'completed' && (
            <>
              <PermissionGate permission="pos.process_return">
                <button
                  onClick={() => setShowReturn(true)}
                  className="flex items-center gap-2 px-4 py-2 border-2 border-structural font-mono text-xs uppercase tracking-wider hover:bg-surface transition-colors"
                >
                  <RefreshCw className="w-4 h-4" />
                  Process Return
                </button>
              </PermissionGate>
              <PermissionGate permission="pos.void_sale">
                <button
                  onClick={handleVoid}
                  disabled={voidMutation.isPending}
                  className="flex items-center gap-2 px-4 py-2 border-2 border-red-500 text-red-600 font-mono text-xs uppercase tracking-wider hover:bg-red-50 transition-colors disabled:opacity-50"
                >
                  <XCircle className="w-4 h-4" />
                  Void Sale
                </button>
              </PermissionGate>
            </>
          )}
        </div>
      </div>

      {/* Meta info */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white border-2 border-structural p-4">
          <p className="font-mono text-xs uppercase tracking-wider text-structural-light mb-1">Cashier</p>
          <p className="font-mono text-sm font-bold">{cashierName}</p>
        </div>
        <div className="bg-white border-2 border-structural p-4">
          <p className="font-mono text-xs uppercase tracking-wider text-structural-light mb-1">Customer</p>
          <p className="font-mono text-sm font-bold">{customerName}</p>
        </div>
        <div className="bg-white border-2 border-structural p-4">
          <p className="font-mono text-xs uppercase tracking-wider text-structural-light mb-1">Notes</p>
          <p className="font-mono text-sm">{sale.notes ?? '—'}</p>
        </div>
      </div>

      {/* Items table */}
      <div className="bg-white border-2 border-structural">
        <div className="px-6 py-4 border-b-2 border-structural">
          <h2 className="font-heading font-bold text-lg uppercase tracking-tight">Items</h2>
        </div>
        <table className="w-full border-collapse">
          <thead className="bg-structural text-white">
            <tr>
              <th className="px-4 py-3 text-left font-mono text-xs uppercase tracking-wider">Product</th>
              <th className="px-4 py-3 text-left font-mono text-xs uppercase tracking-wider">SKU</th>
              <th className="px-4 py-3 text-right font-mono text-xs uppercase tracking-wider">Qty</th>
              <th className="px-4 py-3 text-right font-mono text-xs uppercase tracking-wider">Unit Price</th>
              <th className="px-4 py-3 text-right font-mono text-xs uppercase tracking-wider">Discount</th>
              <th className="px-4 py-3 text-right font-mono text-xs uppercase tracking-wider">Line Total</th>
            </tr>
          </thead>
          <tbody>
            {sale.sale_items.map((item, i) => (
              <tr key={item.id} className={i % 2 === 0 ? 'bg-white' : 'bg-surface/40'}>
                <td className="px-4 py-3 font-mono text-xs">
                  {item.product_variants?.products?.name ?? '—'}
                </td>
                <td className="px-4 py-3 font-mono text-xs text-structural-light">
                  {item.product_variants?.sku ?? '—'}
                </td>
                <td className="px-4 py-3 font-mono text-xs text-right">{item.quantity}</td>
                <td className="px-4 py-3 font-mono text-xs text-right">{formatCurrency(item.unit_price)}</td>
                <td className="px-4 py-3 font-mono text-xs text-right">
                  {item.discount ? formatCurrency(item.discount) : '—'}
                </td>
                <td className="px-4 py-3 font-mono text-xs font-bold text-right">
                  {formatCurrency(item.line_total)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Totals + Payments */}
      <div className="grid grid-cols-2 gap-4">
        {/* Payments */}
        <div className="bg-white border-2 border-structural p-4">
          <h2 className="font-heading font-bold text-base uppercase tracking-tight mb-4">Payments</h2>
          <div className="flex flex-col gap-2">
            {sale.sale_payments.map(payment => (
              <div key={payment.id} className="flex justify-between items-center">
                <span className="font-mono text-xs uppercase tracking-wider text-structural-light">
                  {payment.method.replace('_', ' ')}
                  {payment.reference ? ` (${payment.reference})` : ''}
                </span>
                <span className="font-mono text-sm font-bold">{formatCurrency(payment.amount)}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Totals */}
        <div className="bg-white border-2 border-structural p-4">
          <h2 className="font-heading font-bold text-base uppercase tracking-tight mb-4">Summary</h2>
          <div className="flex flex-col gap-2">
            <div className="flex justify-between">
              <span className="font-mono text-xs text-structural-light">Subtotal</span>
              <span className="font-mono text-sm">{formatCurrency(sale.subtotal)}</span>
            </div>
            {sale.discount_amount > 0 && (
              <div className="flex justify-between">
                <span className="font-mono text-xs text-structural-light">Discount</span>
                <span className="font-mono text-sm text-red-600">-{formatCurrency(sale.discount_amount)}</span>
              </div>
            )}
            {sale.tax_amount > 0 && (
              <div className="flex justify-between">
                <span className="font-mono text-xs text-structural-light">Tax</span>
                <span className="font-mono text-sm">{formatCurrency(sale.tax_amount)}</span>
              </div>
            )}
            <div className="flex justify-between border-t-2 border-structural pt-2 mt-1">
              <span className="font-heading font-bold text-sm uppercase">Total</span>
              <span className="font-heading font-bold text-xl">{formatCurrency(sale.total)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Return modal */}
      {showReturn && (
        <ReturnModal
          isOpen={showReturn}
          onClose={() => setShowReturn(false)}
          sale={sale}
          onSuccess={() => {
            setShowReturn(false)
            queryClient.invalidateQueries({ queryKey: queryKeys.sales.detail(tenantId, id ?? '') })
          }}
        />
      )}
    </div>
  )
}

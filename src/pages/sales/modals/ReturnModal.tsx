import { useState } from 'react'
import { Modal } from '../../../components/common/Modal'
import { salesService } from '../../../services/salesService'
import type { SaleWithDetails } from '../../../services/salesService'
import { formatCurrency } from '../../../lib/utils'
import toast from 'react-hot-toast'

interface ReturnItem {
  saleItemId: string
  variantId: string
  quantity: number
  maxQuantity: number
  refundAmount: number
  unitPrice: number
  productName: string
  selected: boolean
}

interface ReturnModalProps {
  isOpen: boolean
  onClose: () => void
  sale: SaleWithDetails
  onSuccess: () => void
}

export function ReturnModal({ isOpen, onClose, sale, onSuccess }: ReturnModalProps) {
  const [items, setItems] = useState<ReturnItem[]>(() =>
    sale.sale_items.map(si => ({
      saleItemId: si.id,
      variantId: si.variant_id,
      quantity: 1,
      maxQuantity: si.quantity,
      unitPrice: si.unit_price,
      refundAmount: si.unit_price,
      productName: si.product_variants?.products?.name ?? si.product_variants?.sku ?? si.id,
      selected: false,
    }))
  )
  const [reason, setReason] = useState('')
  const [refundMethod, setRefundMethod] = useState<'cash' | 'card' | 'store_credit'>('cash')
  const [isSubmitting, setIsSubmitting] = useState(false)

  function toggleItem(idx: number) {
    setItems(prev => prev.map((item, i) =>
      i === idx ? { ...item, selected: !item.selected } : item
    ))
  }

  function updateQty(idx: number, qty: number) {
    setItems(prev => prev.map((item, i) => {
      if (i !== idx) return item
      const capped = Math.max(1, Math.min(qty, item.maxQuantity))
      return { ...item, quantity: capped, refundAmount: parseFloat((item.unitPrice * capped).toFixed(2)) }
    }))
  }

  const selectedItems = items.filter(i => i.selected)
  const totalRefund = selectedItems.reduce((sum, i) => sum + i.refundAmount, 0)

  async function handleSubmit() {
    if (selectedItems.length === 0) {
      toast.error('Select at least one item to return')
      return
    }
    if (!reason.trim()) {
      toast.error('Return reason is required')
      return
    }
    setIsSubmitting(true)
    try {
      await salesService.processReturn({
        saleId: sale.id,
        items: selectedItems.map(i => ({
          saleItemId: i.saleItemId,
          variantId: i.variantId,
          quantity: i.quantity,
          refundAmount: i.refundAmount,
        })),
        reason,
        refundMethod,
        totalRefund,
      })
      toast.success('Return processed successfully')
      onSuccess()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to process return')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Process Return" size="lg">
      <div className="flex flex-col gap-6">
        {/* Items */}
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-structural-light mb-3">
            Select Items to Return
          </p>
          <div className="flex flex-col gap-2">
            {items.map((item, idx) => (
              <label
                key={item.saleItemId}
                className={`flex items-center gap-3 p-3 border-2 cursor-pointer transition-colors ${
                  item.selected ? 'border-accent-orange bg-amber-50' : 'border-gray-200 hover:border-structural'
                }`}
              >
                <input
                  type="checkbox"
                  checked={item.selected}
                  onChange={() => toggleItem(idx)}
                  className="accent-accent-orange w-4 h-4"
                />
                <div className="flex-1">
                  <p className="font-mono text-sm font-bold">{item.productName}</p>
                  <p className="font-mono text-xs text-structural-light">
                    Unit price: {formatCurrency(item.unitPrice)} — Sold qty: {item.maxQuantity}
                  </p>
                </div>
                {item.selected && (
                  <div className="flex items-center gap-2">
                    <label className="font-mono text-xs text-structural-light">Qty:</label>
                    <input
                      type="number"
                      min={1}
                      max={item.maxQuantity}
                      value={item.quantity}
                      onChange={e => updateQty(idx, parseInt(e.target.value) || 1)}
                      onClick={e => e.stopPropagation()}
                      className="w-16 border-2 border-structural px-2 py-1 font-mono text-xs focus:outline-none focus:border-accent-orange"
                    />
                    <span className="font-mono text-xs font-bold">{formatCurrency(item.refundAmount)}</span>
                  </div>
                )}
              </label>
            ))}
          </div>
        </div>

        {/* Reason */}
        <div>
          <label className="font-mono text-xs uppercase tracking-wider text-structural-light block mb-2">
            Return Reason *
          </label>
          <textarea
            value={reason}
            onChange={e => setReason(e.target.value)}
            rows={3}
            className="w-full border-2 border-structural px-3 py-2 font-mono text-sm focus:outline-none focus:border-accent-orange resize-none"
            placeholder="Describe the reason for return..."
          />
        </div>

        {/* Refund method */}
        <div>
          <label className="font-mono text-xs uppercase tracking-wider text-structural-light block mb-2">
            Refund Method
          </label>
          <select
            value={refundMethod}
            onChange={e => setRefundMethod(e.target.value as 'cash' | 'card' | 'store_credit')}
            className="border-2 border-structural px-3 py-2 font-mono text-sm focus:outline-none focus:border-accent-orange bg-white w-full"
          >
            <option value="cash">Cash</option>
            <option value="card">Card</option>
            <option value="store_credit">Store Credit</option>
          </select>
        </div>

        {/* Total + Actions */}
        <div className="flex items-center justify-between border-t-2 border-structural pt-4">
          <div>
            <p className="font-mono text-xs text-structural-light">Total Refund</p>
            <p className="font-heading font-bold text-2xl">{formatCurrency(totalRefund)}</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 font-mono text-xs uppercase tracking-wider border-2 border-structural hover:bg-surface transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={isSubmitting || selectedItems.length === 0}
              className="px-4 py-2 font-mono text-xs uppercase tracking-wider bg-structural text-white hover:bg-structural/80 transition-colors disabled:opacity-50"
            >
              {isSubmitting ? 'Processing...' : 'Process Return'}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  )
}

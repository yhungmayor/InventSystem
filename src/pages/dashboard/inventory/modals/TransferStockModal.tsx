import { useState } from 'react'
import { Modal } from '@/components/common/Modal'
import { SelectField } from '@/components/common/SelectField'
import { inventoryService } from '@/services/inventoryService'
import { transferStockSchema } from '@/lib/validations'
import toast from 'react-hot-toast'
import type { InventoryLevel, Warehouse } from '@/types'

interface TransferStockModalProps {
  isOpen: boolean
  onClose: () => void
  level: InventoryLevel | null
  warehouses: Warehouse[]
  onTransferred: () => void
}

export function TransferStockModal({
  isOpen, onClose, level, warehouses, onTransferred,
}: TransferStockModalProps) {
  const [sourceId, setSourceId] = useState('')
  const [destId, setDestId] = useState('')
  const [quantity, setQuantity] = useState('')
  const [notes, setNotes] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)

  const effectiveSourceId = sourceId || level?.warehouse_id || ''
  const activeWarehouses = warehouses.filter((w) => w.is_active)
  const warehouseOptions = activeWarehouses.map((w) => ({ value: w.id, label: w.name }))

  const variant = level?.variant as { sku?: string; product?: { name?: string } } | undefined
  const sourceQty = level?.total_quantity ?? 0

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const parsed = transferStockSchema.safeParse({
      source_warehouse_id: effectiveSourceId,
      dest_warehouse_id: destId,
      batch_id: null,
      quantity: parseInt(quantity),
      notes: notes.trim() || null,
    })

    if (!parsed.success) {
      const errs: Record<string, string> = {}
      for (const issue of parsed.error.issues) errs[issue.path.join('.')] = issue.message
      setErrors(errs)
      return
    }

    if (parsed.data.quantity > sourceQty) {
      setErrors({ quantity: `Cannot transfer more than available stock (${sourceQty})` })
      return
    }

    setIsSubmitting(true)
    setErrors({})
    try {
      await inventoryService.transferStock(level!.variant_id, parsed.data)
      toast.success(`Transferred ${parsed.data.quantity} units`)
      onTransferred()
      handleClose()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Transfer failed')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleClose = () => {
    setSourceId('')
    setDestId('')
    setQuantity('')
    setNotes('')
    setErrors({})
    onClose()
  }

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Transfer Stock" size="sm">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {/* Product info */}
        <div className="bg-surface border border-gray-200 px-4 py-3">
          <p className="font-mono text-xs font-bold uppercase">{variant?.product?.name ?? 'Product'}</p>
          <p className="font-mono text-[10px] text-structural-light">SKU: {variant?.sku}</p>
          <p className="font-mono text-sm font-bold mt-2">
            Available: <span className="text-accent-orange">{sourceQty}</span> units
          </p>
        </div>

        <SelectField
          label="From Warehouse *"
          options={[{ value: '', label: 'Select warehouse…' }, ...warehouseOptions]}
          value={effectiveSourceId}
          onChange={(e) => { setSourceId(e.target.value); setErrors((p) => ({ ...p, source_warehouse_id: '' })) }}
          error={errors['source_warehouse_id']}
        />

        <SelectField
          label="To Warehouse *"
          options={[{ value: '', label: 'Select warehouse…' }, ...warehouseOptions.filter((o) => o.value !== effectiveSourceId)]}
          value={destId}
          onChange={(e) => { setDestId(e.target.value); setErrors((p) => ({ ...p, dest_warehouse_id: '' })) }}
          error={errors['dest_warehouse_id']}
        />

        <div>
          <label className="block text-xs font-mono font-semibold text-gray-600 mb-1.5 uppercase">
            Quantity *
          </label>
          <input
            type="number"
            min="1"
            max={sourceQty}
            value={quantity}
            onChange={(e) => { setQuantity(e.target.value); setErrors((p) => ({ ...p, quantity: '' })) }}
            className="block w-full px-3 py-2.5 border border-gray-300 font-mono text-sm focus:outline-none focus:ring-1 focus:ring-accent-orange"
          />
          {errors['quantity'] && <p className="mt-1 font-mono text-xs text-red-600">{errors['quantity']}</p>}
        </div>

        <div>
          <label className="block text-xs font-mono font-semibold text-gray-600 mb-1.5 uppercase">Notes</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional transfer notes"
            rows={2}
            className="block w-full px-3 py-2 border border-gray-300 font-mono text-sm focus:outline-none focus:ring-1 focus:ring-accent-orange resize-none"
          />
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={handleClose}
            className="px-4 py-2 border border-gray-300 font-mono text-xs font-bold uppercase hover:bg-surface transition-colors">
            Cancel
          </button>
          <button type="submit" disabled={isSubmitting}
            className="px-4 py-2 bg-structural text-white font-mono text-xs font-bold uppercase disabled:opacity-50 hover:bg-gray-800 transition-colors">
            {isSubmitting ? 'Transferring...' : 'Transfer'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

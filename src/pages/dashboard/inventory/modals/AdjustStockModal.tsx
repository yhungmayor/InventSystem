import { useState } from 'react'
import { Modal } from '@/components/common/Modal'
import { SelectField } from '@/components/common/SelectField'
import { inventoryService } from '@/services/inventoryService'
import { adjustStockSchema } from '@/lib/validations'
import toast from 'react-hot-toast'
import type { InventoryLevel } from '@/types'
import type { Warehouse } from '@/types'

interface AdjustStockModalProps {
  isOpen: boolean
  onClose: () => void
  level: InventoryLevel | null
  warehouses: Warehouse[]
  onAdjusted: () => void
}

export function AdjustStockModal({
  isOpen, onClose, level, warehouses, onAdjusted,
}: AdjustStockModalProps) {
  const [type, setType] = useState<'Add' | 'Remove' | 'Set'>('Add')
  const [quantity, setQuantity] = useState('')
  const [reason, setReason] = useState('')
  const [warehouseId, setWarehouseId] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Pre-fill warehouse when modal opens
  const effectiveWarehouseId = warehouseId || level?.warehouse_id || ''

  const variant = level?.variant as {
    sku?: string
    product?: { name?: string }
    attribute_values?: { value: string; attribute?: { name: string } }[]
  } | undefined

  const productName = variant?.product?.name ?? 'Unknown Product'
  const variantLabel = (variant?.attribute_values ?? [])
    .map((av) => av.value).join(' / ') || 'Default'
  const currentQty = level?.total_quantity ?? 0

  const typeOptions = [
    { value: 'Add', label: 'Add — increase stock' },
    { value: 'Remove', label: 'Remove — decrease stock' },
    { value: 'Set', label: 'Set — set absolute quantity' },
  ]

  const warehouseOptions = warehouses
    .filter((w) => w.is_active)
    .map((w) => ({ value: w.id, label: w.name }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const parsed = adjustStockSchema.safeParse({
      type,
      quantity: parseInt(quantity),
      reason,
      warehouse_id: effectiveWarehouseId,
    })

    if (!parsed.success) {
      const errs: Record<string, string> = {}
      for (const issue of parsed.error.issues) errs[issue.path.join('.')] = issue.message
      setErrors(errs)
      return
    }

    setIsSubmitting(true)
    setErrors({})
    try {
      await inventoryService.adjustStock(level!.variant_id, parsed.data)
      toast.success('Stock adjusted')
      onAdjusted()
      handleClose()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Adjustment failed')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleClose = () => {
    setType('Add')
    setQuantity('')
    setReason('')
    setWarehouseId('')
    setErrors({})
    onClose()
  }

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Adjust Stock" size="sm">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {/* Product info */}
        <div className="bg-surface border border-gray-200 px-4 py-3">
          <p className="font-mono text-xs font-bold uppercase">{productName}</p>
          <p className="font-mono text-[10px] text-structural-light mt-0.5">
            {variantLabel} · SKU: {variant?.sku}
          </p>
          <p className="font-mono text-sm font-bold mt-2">
            Current stock: <span className="text-accent-orange">{currentQty}</span>
          </p>
        </div>

        <SelectField
          label="Adjustment Type"
          options={typeOptions}
          value={type}
          onChange={(e) => setType(e.target.value as typeof type)}
        />

        <div>
          <label className="block text-xs font-mono font-semibold text-gray-600 mb-1.5 uppercase">
            {type === 'Set' ? 'New Total Quantity' : 'Quantity'}
          </label>
          <input
            type="number"
            min="1"
            value={quantity}
            onChange={(e) => { setQuantity(e.target.value); setErrors((prev) => ({ ...prev, quantity: '' })) }}
            placeholder="e.g. 10"
            className="block w-full px-3 py-2.5 border border-gray-300 font-mono text-sm focus:outline-none focus:ring-1 focus:ring-accent-orange"
          />
          {errors['quantity'] && <p className="mt-1 font-mono text-xs text-red-600">{errors['quantity']}</p>}

          {/* Projected result */}
          {quantity && parseInt(quantity) > 0 && (
            <p className="mt-1.5 font-mono text-[10px] text-structural-light">
              Result:{' '}
              <span className="font-bold text-structural">
                {type === 'Add'
                  ? currentQty + parseInt(quantity)
                  : type === 'Remove'
                  ? Math.max(0, currentQty - parseInt(quantity))
                  : parseInt(quantity)}{' '}
                units
              </span>
            </p>
          )}
        </div>

        {warehouses.length > 1 && (
          <SelectField
            label="Warehouse"
            options={warehouseOptions}
            value={effectiveWarehouseId}
            onChange={(e) => setWarehouseId(e.target.value)}
            error={errors['warehouse_id']}
          />
        )}

        <div>
          <label className="block text-xs font-mono font-semibold text-gray-600 mb-1.5 uppercase">
            Reason *
          </label>
          <textarea
            value={reason}
            onChange={(e) => { setReason(e.target.value); setErrors((prev) => ({ ...prev, reason: '' })) }}
            placeholder="e.g. Stock count, Damaged goods, Supplier return"
            rows={2}
            className="block w-full px-3 py-2 border border-gray-300 font-mono text-sm focus:outline-none focus:ring-1 focus:ring-accent-orange resize-none"
          />
          {errors['reason'] && <p className="mt-1 font-mono text-xs text-red-600">{errors['reason']}</p>}
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={handleClose}
            className="px-4 py-2 border border-gray-300 font-mono text-xs font-bold uppercase hover:bg-surface transition-colors">
            Cancel
          </button>
          <button type="submit" disabled={isSubmitting}
            className="px-4 py-2 bg-structural text-white font-mono text-xs font-bold uppercase disabled:opacity-50 hover:bg-gray-800 transition-colors">
            {isSubmitting ? 'Saving...' : 'Apply Adjustment'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

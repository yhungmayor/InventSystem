import { useState, useEffect } from 'react'
import { Plus } from 'lucide-react'
import { Modal } from '@/components/common/Modal'
import { FormField } from '@/components/common/FormField'
import { SelectField } from '@/components/common/SelectField'
import { inventoryService } from '@/services/inventoryService'
import { productService } from '@/services/productService'
import { receiveBatchSchema } from '@/lib/validations'
import toast from 'react-hot-toast'
import type { Warehouse } from '@/types'

interface ReceiveStockModalProps {
  isOpen: boolean
  onClose: () => void
  warehouses: Warehouse[]
  onReceived: () => void
}

interface SupplierOption { value: string; label: string }

export function ReceiveStockModal({ isOpen, onClose, warehouses, onReceived }: ReceiveStockModalProps) {
  const [variantId, setVariantId] = useState('')
  const [warehouseId, setWarehouseId] = useState('')
  const [supplierId, setSupplierId] = useState('')
  const [batchNumber, setBatchNumber] = useState('')
  const [qty, setQty] = useState('')
  const [costPerUnit, setCostPerUnit] = useState('')
  const [mfgDate, setMfgDate] = useState('')
  const [expiryDate, setExpiryDate] = useState('')
  const [notes, setNotes] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Product/variant search
  const [productSearch, setProductSearch] = useState('')
  const [variantOptions, setVariantOptions] = useState<{ value: string; label: string }[]>([])
  const [isSearching, setIsSearching] = useState(false)

  // Supplier list (loaded once)
  const [supplierOptions, setSupplierOptions] = useState<SupplierOption[]>([])

  useEffect(() => {
    if (!isOpen) return
    // Load suppliers
    import('@/lib/supabase').then(({ supabase }) => {
      supabase.from('suppliers').select('id, name').eq('is_active', true).order('name')
        .then(({ data }) => {
          setSupplierOptions([
            { value: '', label: 'No Supplier' },
            ...(data ?? []).map((s: { id: string; name: string }) => ({ value: s.id, label: s.name })),
          ])
        })
    })
    // Default to first active warehouse
    const defaultWh = warehouses.find((w) => w.is_default && w.is_active) ?? warehouses.find((w) => w.is_active)
    if (defaultWh) setWarehouseId(defaultWh.id)
  }, [isOpen, warehouses])

  const searchProducts = async (search: string) => {
    if (!search.trim()) { setVariantOptions([]); return }
    setIsSearching(true)
    try {
      const { data } = await productService.getList({ search, pageSize: 20 })
      const options = data.flatMap((p) =>
        (p.variants ?? []).map((v) => ({
          value: v.id,
          label: `${p.name} — ${(v.attribute_values ?? []).map((av) => av.value).join('/')||'Default'} (${v.sku})`,
        }))
      )
      setVariantOptions(options)
    } finally {
      setIsSearching(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const parsed = receiveBatchSchema.safeParse({
      variant_id: variantId,
      warehouse_id: warehouseId,
      supplier_id: supplierId || null,
      batch_number: batchNumber.trim(),
      quantity_received: parseInt(qty),
      cost_per_unit: costPerUnit ? parseFloat(costPerUnit) : null,
      manufactured_date: mfgDate || null,
      expiry_date: expiryDate || null,
      notes: notes.trim() || null,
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
      await inventoryService.receiveBatch(parsed.data)
      toast.success(`Received ${parsed.data.quantity_received} units (Batch ${parsed.data.batch_number})`)
      onReceived()
      handleClose()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Receive failed')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleClose = () => {
    setVariantId(''); setWarehouseId(''); setSupplierId(''); setBatchNumber('')
    setQty(''); setCostPerUnit(''); setMfgDate(''); setExpiryDate(''); setNotes('')
    setProductSearch(''); setVariantOptions([]); setErrors({})
    onClose()
  }

  const warehouseOptions = [
    { value: '', label: 'Select warehouse…' },
    ...warehouses.filter((w) => w.is_active).map((w) => ({ value: w.id, label: w.name })),
  ]

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Receive Stock" size="lg">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {/* Product/variant search */}
        <div>
          <label className="block text-xs font-mono font-semibold text-gray-600 mb-1.5 uppercase">
            Product / Variant *
          </label>
          <input
            value={productSearch}
            onChange={(e) => { setProductSearch(e.target.value); void searchProducts(e.target.value) }}
            placeholder="Type product name or SKU to search..."
            className="block w-full px-3 py-2.5 border border-gray-300 font-mono text-sm focus:outline-none focus:ring-1 focus:ring-accent-orange"
          />
          {isSearching && <p className="font-mono text-[10px] text-structural-light mt-1">Searching...</p>}
          {variantOptions.length > 0 && (
            <div className="border border-gray-200 mt-1 max-h-40 overflow-y-auto">
              {variantOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => { setVariantId(opt.value); setProductSearch(opt.label); setVariantOptions([]) }}
                  className={`w-full text-left px-3 py-2 font-mono text-xs hover:bg-surface transition-colors border-b border-gray-100 last:border-0 ${variantId === opt.value ? 'bg-accent-orange/10 font-bold' : ''}`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
          {errors['variant_id'] && <p className="mt-1 font-mono text-xs text-red-600">{errors['variant_id']}</p>}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <SelectField
            label="Warehouse *"
            options={warehouseOptions}
            value={warehouseId}
            onChange={(e) => { setWarehouseId(e.target.value); setErrors((p) => ({ ...p, warehouse_id: '' })) }}
            error={errors['warehouse_id']}
          />
          <SelectField
            label="Supplier"
            options={supplierOptions}
            value={supplierId}
            onChange={(e) => setSupplierId(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <FormField
            label="Batch Number *"
            value={batchNumber}
            onChange={(e) => { setBatchNumber(e.target.value); setErrors((p) => ({ ...p, batch_number: '' })) }}
            placeholder="e.g. BATCH-2026-001"
            error={errors['batch_number']}
          />
          <div>
            <label className="block text-xs font-mono font-semibold text-gray-600 mb-1.5 uppercase">
              Quantity Received *
            </label>
            <input
              type="number"
              min="1"
              value={qty}
              onChange={(e) => { setQty(e.target.value); setErrors((p) => ({ ...p, quantity_received: '' })) }}
              className="block w-full px-3 py-2.5 border border-gray-300 font-mono text-sm focus:outline-none focus:ring-1 focus:ring-accent-orange"
            />
            {errors['quantity_received'] && <p className="mt-1 font-mono text-xs text-red-600">{errors['quantity_received']}</p>}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <FormField
            label="Cost per Unit"
            value={costPerUnit}
            onChange={(e) => setCostPerUnit(e.target.value)}
            placeholder="e.g. 4.99"
            type="number"
          />
          <FormField
            label="Manufactured Date"
            value={mfgDate}
            onChange={(e) => setMfgDate(e.target.value)}
            type="date"
          />
          <FormField
            label="Expiry Date"
            value={expiryDate}
            onChange={(e) => setExpiryDate(e.target.value)}
            type="date"
          />
        </div>

        <div>
          <label className="block text-xs font-mono font-semibold text-gray-600 mb-1.5 uppercase">Notes</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional notes"
            rows={2}
            className="block w-full px-3 py-2 border border-gray-300 font-mono text-sm focus:outline-none focus:ring-1 focus:ring-accent-orange resize-none"
          />
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={handleClose}
            className="px-4 py-2 border border-gray-300 font-mono text-xs font-bold uppercase hover:bg-surface transition-colors">
            Cancel
          </button>
          <button type="submit" disabled={isSubmitting || !variantId}
            className="flex items-center gap-2 px-4 py-2 bg-structural text-white font-mono text-xs font-bold uppercase disabled:opacity-50 hover:bg-gray-800 transition-colors">
            <Plus className="w-4 h-4" />
            {isSubmitting ? 'Saving...' : 'Receive Stock'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

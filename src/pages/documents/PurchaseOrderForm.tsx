import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useForm, useFieldArray } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Plus, Trash2, ClipboardList } from 'lucide-react'
import toast from 'react-hot-toast'
import { FormField } from '@/components/common/FormField'
import { documentService, type Supplier } from '@/services/documentService'
import { warehouseService } from '@/services/warehouseService'
import { productService } from '@/services/productService'
import { purchaseOrderSchema, type PurchaseOrderFormData } from '@/lib/validations'
import { formatCurrency } from '@/lib/utils'
import { SupplierQuickCreateModal } from './components/SupplierQuickCreateModal'
import type { Warehouse } from '@/types'

interface VariantOption {
  id: string
  sku: string
  cost_price: number | null
  products: { name: string }
}

export function PurchaseOrderForm() {
  const { id } = useParams<{ id?: string }>()
  const isEdit = Boolean(id)
  const navigate = useNavigate()

  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [variantSearch, setVariantSearch] = useState('')
  const [variantResults, setVariantResults] = useState<VariantOption[]>([])
  const [supplierModalOpen, setSupplierModalOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [loadingPO, setLoadingPO] = useState(isEdit)

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<PurchaseOrderFormData>({
    resolver: zodResolver(purchaseOrderSchema),
    defaultValues: { items: [], taxRate: 0 },
  })

  const { fields, append, remove } = useFieldArray({ control, name: 'items' })
  const watchedItems = watch('items')
  const taxRate = watch('taxRate') ?? 0

  // Computed totals
  const subtotal = watchedItems.reduce((sum, item) => sum + (item.lineTotal ?? 0), 0)
  const taxAmount = (subtotal * taxRate) / 100
  const total = subtotal + taxAmount

  // Load suppliers + warehouses on mount
  useEffect(() => {
    Promise.all([
      documentService.getSuppliers(),
      warehouseService.getAll(),
    ]).then(([supplierList, warehouseList]) => {
      setSuppliers(supplierList)
      setWarehouses(warehouseList)
    }).catch(() => toast.error('Failed to load form data'))
  }, [])

  // Load existing PO if editing
  useEffect(() => {
    if (!isEdit || !id) return
    documentService.getPO(id)
      .then(po => {
        reset({
          supplierId: po.supplier_id,
          warehouseId: po.warehouse_id,
          expectedDate: po.expected_date ?? '',
          notes: po.notes ?? '',
          taxRate: po.tax_amount > 0 && po.subtotal > 0
            ? Math.round((po.tax_amount / po.subtotal) * 100)
            : 0,
          items: po.purchase_order_items.map(item => ({
            variantId: item.variant_id,
            productName: item.product_variants.products.name,
            variantSku: item.product_variants.sku,
            quantityOrdered: item.quantity_ordered,
            unitCost: item.unit_cost,
            lineTotal: item.line_total,
          })),
        })
      })
      .catch(() => toast.error('Failed to load purchase order'))
      .finally(() => setLoadingPO(false))
  }, [id, isEdit, reset])

  // Variant search
  const handleVariantSearch = async (query: string) => {
    setVariantSearch(query)
    if (query.length < 2) { setVariantResults([]); return }
    try {
      const result = await productService.getList({ search: query, pageSize: 10 })
      const variants: VariantOption[] = (result.data ?? []).flatMap((p: any) =>
        (p.variants ?? []).map((v: any) => ({
          id: v.id,
          sku: v.sku,
          cost_price: v.cost_price,
          products: { name: p.name },
        }))
      )
      setVariantResults(variants)
    } catch {
      // Silently fail search
    }
  }

  const addVariant = (variant: VariantOption) => {
    append({
      variantId: variant.id,
      productName: variant.products.name,
      variantSku: variant.sku,
      quantityOrdered: 1,
      unitCost: variant.cost_price ?? 0,
      lineTotal: variant.cost_price ?? 0,
    })
    setVariantSearch('')
    setVariantResults([])
  }

  const updateLineTotal = (index: number) => {
    const item = watchedItems[index]
    if (!item) return
    const lt = (item.quantityOrdered ?? 0) * (item.unitCost ?? 0)
    setValue(`items.${index}.lineTotal`, lt)
  }

  const onSubmit = async (data: PurchaseOrderFormData) => {
    setIsSubmitting(true)
    const sub = data.items.reduce((sum, i) => sum + i.lineTotal, 0)
    const tax = (sub * (data.taxRate ?? 0)) / 100
    const payload = {
      supplierId: data.supplierId,
      warehouseId: data.warehouseId,
      expectedDate: data.expectedDate || null,
      notes: data.notes || null,
      items: data.items.map(i => ({
        variantId: i.variantId,
        quantityOrdered: i.quantityOrdered,
        unitCost: i.unitCost,
        lineTotal: i.lineTotal,
      })),
      subtotal: sub,
      taxAmount: tax,
      total: sub + tax,
    }

    try {
      if (isEdit && id) {
        await documentService.updatePO(id, payload)
        toast.success('Purchase order updated')
      } else {
        const po = await documentService.createPO(payload)
        toast.success(`Purchase order ${po.po_number} created`)
      }
      navigate('/dashboard/purchase-orders')
    } catch {
      toast.error('Failed to save purchase order')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (loadingPO) {
    return (
      <div className="flex items-center justify-center h-64">
        <span className="font-mono text-xs uppercase tracking-widest animate-pulse">Loading...</span>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-center gap-3">
        <ClipboardList size={24} className="text-accent-orange" />
        <h1 className="font-mono text-2xl font-black uppercase tracking-widest">
          {isEdit ? 'Edit Purchase Order' : 'New Purchase Order'}
        </h1>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Section 1: Header fields */}
        <div className="border-2 border-[#111] shadow-[4px_4px_0px_#111] bg-white p-6">
          <h2 className="font-mono text-xs uppercase tracking-widest text-gray-500 mb-4">Order Details</h2>
          <div className="grid grid-cols-2 gap-4">
            {/* Supplier */}
            <div>
              <label className="font-mono text-xs uppercase tracking-widest text-gray-500 block mb-1" htmlFor="supplierId">
                Supplier *
              </label>
              <div className="flex gap-2">
                <select
                  id="supplierId"
                  {...register('supplierId')}
                  className="flex-1 border-2 border-[#111] font-mono text-sm px-3 py-2 bg-white focus:outline-none focus:border-accent-orange"
                >
                  <option value="">Select supplier...</option>
                  {suppliers.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setSupplierModalOpen(true)}
                  className="border-2 border-[#111] font-mono text-xs uppercase px-3 py-2 hover:bg-[#111] hover:text-white whitespace-nowrap"
                >
                  + New
                </button>
              </div>
              {errors.supplierId && (
                <p className="font-mono text-xs text-red-600 mt-1">{errors.supplierId.message}</p>
              )}
            </div>

            {/* Warehouse */}
            <div>
              <label className="font-mono text-xs uppercase tracking-widest text-gray-500 block mb-1" htmlFor="warehouseId">
                Warehouse *
              </label>
              <select
                id="warehouseId"
                {...register('warehouseId')}
                className="w-full border-2 border-[#111] font-mono text-sm px-3 py-2 bg-white focus:outline-none focus:border-accent-orange"
              >
                <option value="">Select warehouse...</option>
                {warehouses.map(w => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
              {errors.warehouseId && (
                <p className="font-mono text-xs text-red-600 mt-1">{errors.warehouseId.message}</p>
              )}
            </div>

            {/* Expected Date */}
            <FormField
              label="Expected Delivery Date"
              error={errors.expectedDate?.message}
              type="date"
              {...register('expectedDate')}
            />

            {/* Tax Rate */}
            <FormField
              label="Tax Rate (%)"
              error={errors.taxRate?.message}
              type="number"
              step="0.01"
              min="0"
              max="100"
              {...register('taxRate', { valueAsNumber: true })}
            />

            {/* Notes — full width */}
            <div className="col-span-2">
              <label className="block text-xs font-mono font-semibold text-gray-600 mb-1.5 uppercase" htmlFor="notes">
                Notes
              </label>
              <textarea
                id="notes"
                {...register('notes')}
                rows={2}
                className="w-full border-2 border-[#111] font-mono text-sm px-3 py-2 focus:outline-none focus:border-accent-orange resize-none"
                placeholder="Internal notes about this order..."
              />
              {errors.notes && (
                <p className="mt-1 text-xs font-mono text-red-600">{errors.notes.message}</p>
              )}
            </div>
          </div>
        </div>

        {/* Section 2: Line Items */}
        <div className="border-2 border-[#111] shadow-[4px_4px_0px_#111] bg-white p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-mono text-xs uppercase tracking-widest text-gray-500">Line Items</h2>
          </div>

          {/* Variant search */}
          <div className="relative mb-4">
            <input
              type="text"
              value={variantSearch}
              onChange={e => handleVariantSearch(e.target.value)}
              placeholder="Search products to add..."
              className="w-full border-2 border-[#111] font-mono text-sm px-3 py-2 focus:outline-none focus:border-accent-orange"
            />
            {variantResults.length > 0 && (
              <div className="absolute top-full left-0 right-0 z-10 bg-white border-2 border-[#111] border-t-0 max-h-48 overflow-y-auto">
                {variantResults.map(v => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => addVariant(v)}
                    className="w-full text-left px-3 py-2 font-mono text-xs hover:bg-gray-100 border-b border-gray-100 last:border-0"
                  >
                    <span className="font-bold">{v.products.name}</span>
                    <span className="text-gray-500 ml-2">SKU: {v.sku}</span>
                    {v.cost_price !== null && (
                      <span className="text-gray-500 ml-2">Cost: {formatCurrency(v.cost_price)}</span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Items table */}
          {fields.length === 0 ? (
            <div className="text-center py-8 font-mono text-xs uppercase text-gray-400">
              No items added yet — search above to add products
            </div>
          ) : (
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b-2 border-[#111]">
                  {['Product', 'SKU', 'Qty', 'Unit Cost', 'Line Total', ''].map(h => (
                    <th key={h} className="font-mono text-xs uppercase tracking-widest text-left py-2 px-2">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {fields.map((field, index) => (
                  <tr key={field.id} className="border-b border-gray-200">
                    <td className="py-2 px-2 font-mono text-xs">{watchedItems[index]?.productName}</td>
                    <td className="py-2 px-2 font-mono text-xs text-gray-500">{watchedItems[index]?.variantSku}</td>
                    <td className="py-2 px-2">
                      <input
                        type="number"
                        min="1"
                        {...register(`items.${index}.quantityOrdered`, {
                          valueAsNumber: true,
                          onChange: () => updateLineTotal(index),
                        })}
                        className="w-20 border border-[#111] font-mono text-xs px-2 py-1 focus:outline-none"
                      />
                    </td>
                    <td className="py-2 px-2">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        {...register(`items.${index}.unitCost`, {
                          valueAsNumber: true,
                          onChange: () => updateLineTotal(index),
                        })}
                        className="w-28 border border-[#111] font-mono text-xs px-2 py-1 focus:outline-none"
                      />
                    </td>
                    <td className="py-2 px-2 font-mono text-xs font-bold">
                      {formatCurrency(watchedItems[index]?.lineTotal ?? 0)}
                    </td>
                    <td className="py-2 px-2">
                      <button
                        type="button"
                        onClick={() => remove(index)}
                        className="text-red-500 hover:text-red-700"
                        aria-label="Remove item"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {errors.items?.root && (
            <p className="font-mono text-xs text-red-600 mt-2">{errors.items.root.message}</p>
          )}

          <button
            type="button"
            aria-label="Add item"
            onClick={() => {
              const input = document.querySelector<HTMLInputElement>('input[placeholder="Search products to add..."]')
              input?.focus()
            }}
            className="mt-3 border-2 border-[#111] font-mono text-xs uppercase px-3 py-2 hover:bg-[#111] hover:text-white flex items-center gap-2"
          >
            <Plus size={12} />
            Add Item
          </button>
        </div>

        {/* Totals */}
        <div className="flex justify-end">
          <div className="border-2 border-[#111] shadow-[4px_4px_0px_#111] bg-white p-4 w-72 space-y-2">
            <div className="flex justify-between font-mono text-xs">
              <span className="uppercase tracking-widest text-gray-500">Subtotal</span>
              <span className="font-bold">{formatCurrency(subtotal)}</span>
            </div>
            <div className="flex justify-between font-mono text-xs">
              <span className="uppercase tracking-widest text-gray-500">Tax ({taxRate}%)</span>
              <span className="font-bold">{formatCurrency(taxAmount)}</span>
            </div>
            <div className="border-t-2 border-[#111] pt-2 flex justify-between font-mono text-sm">
              <span className="uppercase tracking-widest font-black">Total</span>
              <span className="font-black text-accent-orange">{formatCurrency(total)}</span>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-between items-center">
          <button
            type="button"
            onClick={() => navigate('/dashboard/purchase-orders')}
            className="border-2 border-[#111] font-mono text-xs uppercase px-4 py-2 hover:bg-gray-100"
          >
            Cancel
          </button>
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={isSubmitting}
              className="bg-[#111] text-white font-mono text-xs uppercase px-6 py-2 hover:bg-accent-orange disabled:opacity-50"
            >
              {isSubmitting ? 'Saving...' : (isEdit ? 'Update Draft' : 'Save Draft')}
            </button>
          </div>
        </div>
      </form>

      {/* Supplier Quick Create Modal */}
      <SupplierQuickCreateModal
        open={supplierModalOpen}
        onClose={() => setSupplierModalOpen(false)}
        onCreated={supplier => {
          setSuppliers(prev => [...prev, supplier].sort((a, b) => a.name.localeCompare(b.name)))
          setValue('supplierId', supplier.id)
        }}
      />
    </div>
  )
}

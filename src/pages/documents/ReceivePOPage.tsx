import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useForm, useFieldArray } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { PackageCheck, ArrowLeft } from 'lucide-react'
import toast from 'react-hot-toast'
import { documentService, type POWithDetails } from '@/services/documentService'
import { receivePOSchema, type ReceivePOFormData } from '@/lib/validations'
import { formatCurrency } from '@/lib/utils'

export function ReceivePOPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [po, setPO] = useState<POWithDetails | null>(null)
  const [loading, setLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const { register, control, handleSubmit, formState: { errors } } = useForm<ReceivePOFormData>({
    resolver: zodResolver(receivePOSchema),
    defaultValues: { items: [], notes: '' },
  })

  const { fields, replace } = useFieldArray({ control, name: 'items' })

  useEffect(() => {
    if (!id) return
    documentService.getPO(id)
      .then(poData => {
        setPO(poData)
        replace(
          poData.purchase_order_items.map(item => ({
            poItemId: item.id,
            variantId: item.variant_id,
            productName: item.product_variants.products.name,
            variantSku: item.product_variants.sku,
            quantityOrdered: item.quantity_ordered,
            quantityReceived: item.quantity_received,
            quantityToReceive: Math.max(0, item.quantity_ordered - item.quantity_received),
            unitCost: item.unit_cost,
            batchNumber: `${poData.po_number}-${item.product_variants.sku}`,
            manufacturedDate: '',
            expiryDate: '',
          }))
        )
      })
      .catch(() => toast.error('Failed to load purchase order'))
      .finally(() => setLoading(false))
  }, [id, replace])

  const onSubmit = async (data: ReceivePOFormData) => {
    if (!po || !id) return
    const itemsToReceive = data.items.filter(item => item.quantityToReceive > 0)
    if (itemsToReceive.length === 0) {
      toast.error('Enter quantity to receive for at least one item')
      return
    }

    setIsSubmitting(true)
    try {
      await documentService.receivePOItems(
        id,
        po.supplier_id,
        po.warehouse_id,
        itemsToReceive.map(item => ({
          poItemId: item.poItemId,
          variantId: item.variantId,
          warehouseId: po.warehouse_id,
          supplierId: po.supplier_id,
          poId: id,
          quantityToReceive: item.quantityToReceive,
          unitCost: item.unitCost,
          batchNumber: item.batchNumber,
          manufacturedDate: item.manufacturedDate || null,
          expiryDate: item.expiryDate || null,
          notes: data.notes || null,
        }))
      )
      toast.success('Goods received and inventory updated')
      navigate('/dashboard/purchase-orders')
    } catch {
      toast.error('Failed to record receipt')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <span className="font-mono text-xs uppercase tracking-widest animate-pulse">Loading...</span>
      </div>
    )
  }

  if (!po) return null

  const remainingPerItem = po.purchase_order_items.map(item =>
    Math.max(0, item.quantity_ordered - item.quantity_received)
  )

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate('/dashboard/purchase-orders')}
          className="border-2 border-[#111] p-2 hover:bg-[#111] hover:text-white"
          aria-label="Back"
        >
          <ArrowLeft size={16} />
        </button>
        <PackageCheck size={24} className="text-accent-orange" />
        <div>
          <h1 className="font-mono text-2xl font-black uppercase tracking-widest">Receive Goods</h1>
          <p className="font-mono text-xs text-gray-500">
            PO: <span className="font-bold text-accent-orange">{po.po_number}</span>
            {' · '}{po.suppliers.name}
            {' · '}{po.warehouses.name}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Items */}
        <div className="border-2 border-[#111] shadow-[4px_4px_0px_#111] bg-white">
          <div className="border-b-2 border-[#111] p-4">
            <h2 className="font-mono text-xs uppercase tracking-widest text-gray-500">Items to Receive</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b-2 border-[#111] bg-gray-50">
                  {['Product', 'SKU', 'Ordered', 'Already Received', 'Receive Now', 'Unit Cost', 'Batch #', 'Mfg Date', 'Expiry Date'].map(h => (
                    <th key={h} className="font-mono text-xs uppercase tracking-widest text-left py-3 px-3 whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {fields.map((field, index) => {
                  const remaining = remainingPerItem[index] ?? 0
                  return (
                    <tr key={field.id} className="border-b border-gray-200">
                      <td className="py-3 px-3 font-mono text-xs font-bold">
                        {field.productName}
                      </td>
                      <td className="py-3 px-3 font-mono text-xs text-gray-500">{field.variantSku}</td>
                      <td className="py-3 px-3 font-mono text-xs">{field.quantityOrdered}</td>
                      <td className="py-3 px-3 font-mono text-xs">{field.quantityReceived}</td>
                      <td className="py-3 px-3">
                        <input
                          type="number"
                          min="0"
                          max={remaining}
                          {...register(`items.${index}.quantityToReceive`, { valueAsNumber: true })}
                          className={`w-20 border-2 font-mono text-xs px-2 py-1 focus:outline-none ${
                            remaining === 0 ? 'border-gray-200 bg-gray-50 text-gray-400' : 'border-[#111] focus:border-accent-orange'
                          }`}
                          disabled={remaining === 0}
                        />
                        {errors.items?.[index]?.quantityToReceive && (
                          <p className="font-mono text-xs text-red-600 mt-1">
                            {errors.items[index]?.quantityToReceive?.message}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono text-xs">{formatCurrency(field.unitCost)}</td>
                      <td className="py-3 px-3">
                        <input
                          {...register(`items.${index}.batchNumber`)}
                          className="w-36 border-2 border-[#111] font-mono text-xs px-2 py-1 focus:outline-none focus:border-accent-orange"
                          disabled={remaining === 0}
                        />
                        {errors.items?.[index]?.batchNumber && (
                          <p className="font-mono text-xs text-red-600 mt-1">
                            {errors.items[index]?.batchNumber?.message}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <input
                          type="date"
                          {...register(`items.${index}.manufacturedDate`)}
                          className="border-2 border-[#111] font-mono text-xs px-2 py-1 focus:outline-none focus:border-accent-orange"
                          disabled={remaining === 0}
                        />
                      </td>
                      <td className="py-3 px-3">
                        <input
                          type="date"
                          {...register(`items.${index}.expiryDate`)}
                          className="border-2 border-[#111] font-mono text-xs px-2 py-1 focus:outline-none focus:border-accent-orange"
                          disabled={remaining === 0}
                        />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Notes */}
        <div className="border-2 border-[#111] shadow-[4px_4px_0px_#111] bg-white p-4">
          <label className="font-mono text-xs uppercase tracking-widest text-gray-500 block mb-2">
            Receiving Notes
          </label>
          <textarea
            {...register('notes')}
            rows={2}
            className="w-full border-2 border-[#111] font-mono text-sm px-3 py-2 focus:outline-none focus:border-accent-orange resize-none"
            placeholder="Any notes about this delivery (condition, partial shipment reason, etc.)"
          />
        </div>

        {/* Actions */}
        <div className="flex justify-between">
          <button
            type="button"
            onClick={() => navigate('/dashboard/purchase-orders')}
            className="border-2 border-[#111] font-mono text-xs uppercase px-4 py-2 hover:bg-gray-100"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="bg-[#111] text-white font-mono text-xs uppercase px-6 py-2 hover:bg-accent-orange disabled:opacity-50 flex items-center gap-2"
          >
            <PackageCheck size={14} />
            {isSubmitting ? 'Saving...' : 'Confirm Receipt'}
          </button>
        </div>
      </form>
    </div>
  )
}

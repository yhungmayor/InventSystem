import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useForm, useFieldArray } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Plus, Trash2, FileText } from 'lucide-react'
import toast from 'react-hot-toast'
import { FormField } from '@/components/common/FormField'
import { documentService, type Customer } from '@/services/documentService'
import { productService } from '@/services/productService'
import { quotationSchema, type QuotationFormData } from '@/lib/validations'
import { formatCurrency } from '@/lib/utils'
import { CustomerQuickCreateModal } from './components/CustomerQuickCreateModal'

interface VariantOption {
  id: string
  sku: string
  price: number
  products: { name: string }
}

export function QuotationForm() {
  const { id } = useParams<{ id?: string }>()
  const isEdit = Boolean(id)
  const navigate = useNavigate()

  const [customers, setCustomers] = useState<Customer[]>([])
  const [variantSearch, setVariantSearch] = useState('')
  const [variantResults, setVariantResults] = useState<VariantOption[]>([])
  const [customerModalOpen, setCustomerModalOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [loadingQuote, setLoadingQuote] = useState(isEdit)

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<QuotationFormData>({
    resolver: zodResolver(quotationSchema) as any,
    defaultValues: { items: [], taxRate: 0 },
  })

  const { fields, append, remove } = useFieldArray({ control, name: 'items' })
  const watchedItems = watch('items')
  const taxRate = watch('taxRate') ?? 0

  const grossSubtotal = watchedItems.reduce((sum, i) => sum + (i.unitPrice ?? 0) * (i.quantity ?? 0), 0)
  const discountAmount = watchedItems.reduce((sum, i) => sum + (i.discount ?? 0), 0)
  const taxable = grossSubtotal - discountAmount
  const taxAmount = (taxable * taxRate) / 100
  const total = taxable + taxAmount

  useEffect(() => {
    documentService.getCustomers().then(setCustomers).catch(() => {})
  }, [])

  useEffect(() => {
    if (!isEdit || !id) return
    documentService.getQuotation(id)
      .then(q => {
        reset({
          customerId: q.customer_id ?? '',
          validUntil: q.valid_until ?? '',
          notes: q.notes ?? '',
          taxRate: q.tax_amount > 0 && q.subtotal > 0
            ? Math.round((q.tax_amount / (q.subtotal - q.discount_amount)) * 100)
            : 0,
          items: q.quotation_items.map(item => ({
            variantId: item.variant_id,
            productName: item.product_variants.products.name,
            variantSku: item.product_variants.sku,
            quantity: item.quantity,
            unitPrice: Number(item.unit_price),
            discount: Number(item.discount),
            lineTotal: Number(item.line_total),
          })),
        })
      })
      .catch(() => toast.error('Failed to load quotation'))
      .finally(() => setLoadingQuote(false))
  }, [id, isEdit, reset])

  const handleVariantSearch = async (query: string) => {
    setVariantSearch(query)
    if (query.length < 2) { setVariantResults([]); return }
    try {
      const result = await productService.getList({ search: query, pageSize: 10 })
      const variants: VariantOption[] = (result.data ?? []).flatMap((p: any) =>
        (p.variants ?? []).map((v: any) => ({
          id: v.id, sku: v.sku, price: v.price, products: { name: p.name },
        }))
      )
      setVariantResults(variants)
    } catch { /* silent */ }
  }

  const addVariant = (variant: VariantOption) => {
    append({
      variantId: variant.id,
      productName: variant.products.name,
      variantSku: variant.sku,
      quantity: 1,
      unitPrice: variant.price,
      discount: 0,
      lineTotal: variant.price,
    })
    setVariantSearch('')
    setVariantResults([])
  }

  const updateLineTotal = (index: number) => {
    const item = watchedItems[index]
    if (!item) return
    setValue(`items.${index}.lineTotal`, Math.max(0, (item.unitPrice ?? 0) * (item.quantity ?? 0) - (item.discount ?? 0)))
  }

  const onSubmit = async (data: QuotationFormData) => {
    setIsSubmitting(true)
    const gross = data.items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0)
    const disc = data.items.reduce((sum, i) => sum + (i.discount ?? 0), 0)
    const taxableAmt = gross - disc
    const tax = (taxableAmt * (data.taxRate ?? 0)) / 100

    const payload = {
      customerId: data.customerId || null,
      validUntil: data.validUntil || null,
      notes: data.notes || null,
      items: data.items.map(i => ({
        variantId: i.variantId,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        discount: i.discount ?? 0,
        lineTotal: Math.max(0, i.unitPrice * i.quantity - (i.discount ?? 0)),
      })),
      subtotal: gross,
      discountAmount: disc,
      taxAmount: Number(tax.toFixed(2)),
      total: Number((taxableAmt + tax).toFixed(2)),
    }

    try {
      if (isEdit && id) {
        await documentService.updateQuotation(id, payload)
        toast.success('Quotation updated')
      } else {
        const q = await documentService.createQuotation(payload)
        toast.success(`Quotation ${q.quote_number} created`)
      }
      navigate('/dashboard/quotations')
    } catch {
      toast.error('Failed to save quotation')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (loadingQuote) {
    return (
      <div className="flex items-center justify-center h-64">
        <span className="font-mono text-xs uppercase tracking-widest animate-pulse">Loading...</span>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex items-center gap-3">
        <FileText size={24} className="text-accent-orange" />
        <h1 className="font-mono text-2xl font-black uppercase tracking-widest">
          {isEdit ? 'Edit Quotation' : 'New Quotation'}
        </h1>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div className="border-2 border-[#111] shadow-[4px_4px_0px_#111] bg-white p-6">
          <h2 className="font-mono text-xs uppercase tracking-widest text-gray-500 mb-4">Quote Details</h2>
          <div className="grid grid-cols-2 gap-4">
            {/* Customer — manual label+select (can't use FormField for select) */}
            <div>
              <label className="font-mono text-xs uppercase tracking-widest text-gray-500 block mb-1" htmlFor="customerId">
                Customer
              </label>
              <div className="flex gap-2">
                <select
                  id="customerId"
                  {...register('customerId')}
                  className="flex-1 border-2 border-[#111] font-mono text-sm px-3 py-2 bg-white focus:outline-none focus:border-accent-orange"
                >
                  <option value="">No customer (walk-in)</option>
                  {customers.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setCustomerModalOpen(true)}
                  className="border-2 border-[#111] font-mono text-xs uppercase px-3 py-2 hover:bg-[#111] hover:text-white whitespace-nowrap"
                >
                  + New
                </button>
              </div>
            </div>

            {/* Valid Until — FormField used correctly as input */}
            <FormField
              label="Valid Until"
              type="date"
              error={errors.validUntil?.message}
              aria-label="Valid until"
              {...register('validUntil')}
            />

            {/* Tax Rate — FormField used correctly as input */}
            <FormField
              label="Tax Rate (%)"
              type="number"
              error={errors.taxRate?.message}
              {...register('taxRate', { valueAsNumber: true })}
            />

            {/* Notes — textarea, must render manually */}
            <div className="col-span-2">
              <label className="font-mono text-xs uppercase tracking-widest text-gray-500 block mb-1">
                Notes
              </label>
              <textarea
                {...register('notes')}
                rows={2}
                className="w-full border-2 border-[#111] font-mono text-sm px-3 py-2 focus:outline-none focus:border-accent-orange resize-none"
                placeholder="Terms, delivery info, special conditions..."
              />
              {errors.notes && <p className="font-mono text-xs text-red-600 mt-1">{errors.notes.message}</p>}
            </div>
          </div>
        </div>

        {/* Line Items */}
        <div className="border-2 border-[#111] shadow-[4px_4px_0px_#111] bg-white p-6">
          <h2 className="font-mono text-xs uppercase tracking-widest text-gray-500 mb-4">Line Items</h2>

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
                    <span className="text-gray-500 ml-2">Price: {formatCurrency(v.price)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {fields.length === 0 ? (
            <div className="text-center py-8 font-mono text-xs uppercase text-gray-400">
              No items added yet — search above to add products
            </div>
          ) : (
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b-2 border-[#111]">
                  {['Product', 'SKU', 'Qty', 'Unit Price', 'Discount', 'Line Total', ''].map(h => (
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
                        type="number" min="1"
                        {...register(`items.${index}.quantity`, { valueAsNumber: true, onChange: () => updateLineTotal(index) })}
                        className="w-20 border border-[#111] font-mono text-xs px-2 py-1 focus:outline-none"
                      />
                    </td>
                    <td className="py-2 px-2">
                      <input
                        type="number" min="0" step="0.01"
                        {...register(`items.${index}.unitPrice`, { valueAsNumber: true, onChange: () => updateLineTotal(index) })}
                        className="w-28 border border-[#111] font-mono text-xs px-2 py-1 focus:outline-none"
                      />
                    </td>
                    <td className="py-2 px-2">
                      <input
                        type="number" min="0" step="0.01"
                        {...register(`items.${index}.discount`, { valueAsNumber: true, onChange: () => updateLineTotal(index) })}
                        className="w-24 border border-[#111] font-mono text-xs px-2 py-1 focus:outline-none"
                        placeholder="0.00"
                      />
                    </td>
                    <td className="py-2 px-2 font-mono text-xs font-bold">
                      {formatCurrency(watchedItems[index]?.lineTotal ?? 0)}
                    </td>
                    <td className="py-2 px-2">
                      <button type="button" onClick={() => remove(index)} className="text-red-500 hover:text-red-700" aria-label="Remove item">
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
            onClick={() => document.querySelector<HTMLInputElement>('input[placeholder="Search products to add..."]')?.focus()}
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
              <span className="uppercase tracking-widest text-gray-500">Gross Subtotal</span>
              <span className="font-bold">{formatCurrency(grossSubtotal)}</span>
            </div>
            <div className="flex justify-between font-mono text-xs">
              <span className="uppercase tracking-widest text-gray-500">Discount</span>
              <span className="font-bold text-red-600">-{formatCurrency(discountAmount)}</span>
            </div>
            <div className="flex justify-between font-mono text-xs">
              <span className="uppercase tracking-widest text-gray-500">Tax ({taxRate}%)</span>
              <span className="font-bold">{formatCurrency(taxAmount)}</span>
            </div>
            <div className="flex justify-between font-mono text-sm border-t-2 border-[#111] pt-2">
              <span className="uppercase tracking-widest font-bold">Total</span>
              <span className="font-black">{formatCurrency(total)}</span>
            </div>
          </div>
        </div>

        {/* Submit buttons */}
        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate('/dashboard/quotations')}
            className="border-2 border-[#111] font-mono text-xs uppercase px-6 py-2 hover:bg-gray-100"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="bg-[#111] text-white font-mono text-xs uppercase px-6 py-2 hover:bg-accent-orange disabled:opacity-50"
          >
            {isSubmitting ? 'Saving...' : isEdit ? 'Update Quotation' : 'Save Draft'}
          </button>
        </div>
      </form>

      <CustomerQuickCreateModal
        isOpen={customerModalOpen}
        onClose={() => setCustomerModalOpen(false)}
        onCreated={customer => {
          setCustomers(prev => [...prev, customer])
        }}
      />
    </div>
  )
}

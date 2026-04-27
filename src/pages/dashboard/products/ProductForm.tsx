import { useState, useEffect, useCallback } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, AlertTriangle } from 'lucide-react'
import toast from 'react-hot-toast'

import { FormField } from '@/components/common/FormField'
import { SelectField } from '@/components/common/SelectField'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { VariantManager } from './components/VariantManager'
import { CategoryCreateModal } from './components/CategoryCreateModal'
import { AICatalogPicker } from '@/components/products/AICatalogPicker'
import aiCatalog from '@/data/aiCatalog.json'
import { productService, variantAttributeService } from '@/services/productService'
import { categoryService, flattenCategoryTree, buildCategoryTree } from '@/services/categoryService'
import { productFormSchema } from '@/lib/validations'
import { useProduct, useCreateProduct, useUpdateProduct } from '@/hooks/queries/useProducts'
import type { ProductFormData, VariantRowFormData } from '@/lib/validations'
import type { Category, VariantAttribute } from '@/types'

const DEFAULT_VARIANT: VariantRowFormData = {
  sku: '',
  price: 0,
  cost_price: null,
  barcode: null,
  weight: null,
  is_active: true,
  attribute_values: [],
}

export default function ProductForm() {
  const navigate = useNavigate()
  const { id } = useParams<{ id?: string }>()
  const isEdit = Boolean(id)

  // Form state
  const [name, setName] = useState('')
  const [sku, setSku] = useState('')
  const [description, setDescription] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [aiCode, setAiCode] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [variants, setVariants] = useState<VariantRowFormData[]>([{ ...DEFAULT_VARIANT }])

  // UI state
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isDirty, setIsDirty] = useState(false)
  const [showCategoryModal, setShowCategoryModal] = useState(false)
  const [skuAvailable, setSkuAvailable] = useState<boolean | null>(null)
  const [checkingSkuTimeout, setCheckingSkuTimeout] = useState<ReturnType<typeof setTimeout> | null>(null)
  const [formPopulated, setFormPopulated] = useState(!isEdit)

  // Data
  const [categories, setCategories] = useState<Category[]>([])
  const [attributes, setAttributes] = useState<VariantAttribute[]>([])

  // Fetch existing product in edit mode via TanStack Query
  const { data: existingProduct, isLoading: isLoadingProduct } = useProduct(isEdit ? id : undefined)

  // Mutation hooks
  const createProduct = useCreateProduct()
  const updateProduct = useUpdateProduct()

  const isSubmitting = createProduct.isPending || updateProduct.isPending

  // Load categories and attributes
  useEffect(() => {
    Promise.all([
      categoryService.getAll(),
      variantAttributeService.getAll(),
    ]).then(([cats, attrs]) => {
      setCategories(cats)
      setAttributes(attrs as VariantAttribute[])
    }).catch(() => {/* non-critical */})
  }, [])

  // Populate form fields once the existing product is loaded (edit mode only)
  useEffect(() => {
    if (!isEdit || !existingProduct || formPopulated) return

    setName(existingProduct.name)
    setSku(existingProduct.sku)
    setDescription(existingProduct.description ?? '')
    setCategoryId(existingProduct.category_id ?? '')
    setAiCode(existingProduct.ai_product_code ?? '')
    setImageUrl(existingProduct.image_url ?? '')
    setIsActive(existingProduct.is_active)
    if (existingProduct.variants && existingProduct.variants.length > 0) {
      setVariants(
        existingProduct.variants.map((v) => ({
          sku: v.sku,
          price: v.price,
          cost_price: v.cost_price ?? null,
          barcode: v.barcode ?? null,
          weight: v.weight ?? null,
          is_active: v.is_active,
          attribute_values: (v.attribute_values ?? []).map((av) => ({
            attribute_id: av.attribute_id,
            value: av.value,
          })),
        }))
      )
    }
    setFormPopulated(true)
  }, [isEdit, existingProduct, formPopulated])

  // SKU availability check (debounced)
  const checkSku = useCallback((value: string) => {
    if (checkingSkuTimeout) clearTimeout(checkingSkuTimeout)
    if (!value.trim()) { setSkuAvailable(null); return }
    const timer = setTimeout(async () => {
      try {
        const available = await productService.checkSkuAvailable(value.trim(), id)
        setSkuAvailable(available)
      } catch {
        setSkuAvailable(null)
      }
    }, 400)
    setCheckingSkuTimeout(timer)
  }, [id, checkingSkuTimeout])

  const handleSkuChange = (value: string) => {
    setSku(value)
    setIsDirty(true)
    checkSku(value)
  }

  const handleNameChange = (value: string) => {
    setName(value)
    setIsDirty(true)
  }

  const handleSkuBlur = () => {
    if (!variants[0]?.sku && sku) {
      setVariants((prev) => {
        const updated = [...prev]
        if (updated[0]) updated[0] = { ...updated[0], sku: `${sku}-DEFAULT` }
        return updated
      })
    }
  }

  const validate = (): boolean => {
    const parsed = productFormSchema.safeParse({
      name,
      sku,
      description: description || null,
      category_id: categoryId || null,
      ai_product_code: aiCode || null,
      image_url: imageUrl || null,
      is_active: isActive,
      variants,
    })

    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {}
      for (const issue of parsed.error.issues) {
        const path = issue.path.join('.')
        fieldErrors[path] = issue.message
      }
      setErrors(fieldErrors)
      return false
    }

    if (skuAvailable === false) {
      setErrors((prev) => ({ ...prev, sku: 'This SKU is already taken' }))
      return false
    }

    setErrors({})
    return true
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    const formData: ProductFormData = {
      name,
      sku,
      description: description || null,
      category_id: categoryId || null,
      ai_product_code: aiCode || null,
      image_url: imageUrl || null,
      is_active: isActive,
      variants,
    }

    try {
      if (isEdit && id) {
        await updateProduct.mutateAsync({ id, data: formData })
        toast.success('Product updated')
        navigate(`/dashboard/products/${id}`)
      } else {
        const created = await createProduct.mutateAsync(formData)
        toast.success('Product created')
        navigate(`/dashboard/products/${created.id}`)
      }
      setIsDirty(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed')
    }
  }

  const handleCancel = () => {
    if (isDirty) {
      if (!window.confirm('You have unsaved changes. Leave anyway?')) return
    }
    navigate(isEdit && id ? `/dashboard/products/${id}` : '/dashboard/products')
  }

  const handleCategoryCreated = (cat: Category) => {
    setCategories((prev) => [...prev, cat])
    setCategoryId(cat.id)
  }

  // Build flat category list for select (with indentation via prefix)
  const flatCategories = flattenCategoryTree(buildCategoryTree(categories))
  const categoryOptions = [
    { value: '', label: 'No Category' },
    ...flatCategories.map((c) => ({
      value: c.id,
      label: `${'  '.repeat(c.depth)}${c.name}`,
    })),
  ]

  // Show spinner while loading existing product in edit mode
  if (isEdit && isLoadingProduct) {
    return (
      <div className="flex items-center justify-center py-24">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <button
          onClick={handleCancel}
          className="p-2 text-structural-light hover:text-structural hover:bg-surface transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="font-heading font-bold text-3xl uppercase tracking-tight">
            {isEdit ? 'Edit Product' : 'New Product'}
          </h1>
          {isDirty && (
            <div className="flex items-center gap-1.5 mt-1 text-amber-600 font-mono text-xs">
              <AlertTriangle className="w-3.5 h-3.5" />
              Unsaved changes
            </div>
          )}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-8">
        {/* Section 1 — Basic Info */}
        <div className="bg-white border-2 border-structural p-6">
          <h2 className="font-heading font-bold text-sm uppercase tracking-wider mb-6 pb-3 border-b border-gray-200">
            Basic Information
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="md:col-span-2">
              <FormField
                label="Product Name"
                id="product-name"
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g. Wireless Headphones"
                error={errors['name']}
                required
              />
            </div>

            <div>
              <FormField
                label="SKU"
                id="sku"
                value={sku}
                onChange={(e) => handleSkuChange(e.target.value)}
                onBlur={handleSkuBlur}
                placeholder="e.g. WH-001"
                error={errors['sku']}
                required
              />
              {sku && skuAvailable !== null && (
                <p className={`mt-1 font-mono text-[10px] font-bold uppercase ${skuAvailable ? 'text-green-600' : 'text-red-600'}`}>
                  {skuAvailable ? '✓ SKU available' : '✗ SKU already taken'}
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-mono font-semibold text-gray-600 uppercase">
                  Category
                </label>
                <button
                  type="button"
                  onClick={() => setShowCategoryModal(true)}
                  className="font-mono text-[10px] font-bold uppercase text-accent-orange hover:underline"
                >
                  + Create New
                </button>
              </div>
              <SelectField
                label=""
                options={categoryOptions}
                value={categoryId}
                onChange={(e) => { setCategoryId(e.target.value); setIsDirty(true) }}
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-mono font-semibold text-gray-600 mb-1.5 uppercase">
                Description
              </label>
              <textarea
                value={description}
                onChange={(e) => { setDescription(e.target.value); setIsDirty(true) }}
                placeholder="Optional product description..."
                rows={3}
                className="block w-full px-3 py-2.5 bg-white border border-gray-300 text-structural font-mono text-sm placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-accent-orange focus:border-accent-orange transition-colors resize-none"
              />
            </div>

            <div className="md:col-span-2">
              <div className="flex items-center gap-1.5 mb-1.5">
                <label className="text-xs font-mono font-semibold text-gray-600 uppercase">
                  AI Catalog Match (optional)
                </label>
                <span className="relative group inline-flex items-center">
                  <span className="w-3.5 h-3.5 rounded-full border border-gray-400 text-gray-400 text-[9px] font-bold flex items-center justify-center cursor-help leading-none select-none">
                    ?
                  </span>
                  <span className="absolute left-5 top-1/2 -translate-y-1/2 w-72 bg-[#111] text-white text-[10px] font-mono leading-relaxed px-3 py-2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 whitespace-normal shadow-lg">
                    Pick an entry from the AI model's training catalog (3,664 items) so this product appears in the <b>Recommendations</b> module. Sales Forecast and Risk Detection work for every product whether or not you pick a match — but Recommendations only returns real results for products mapped to a known catalog code. If your product doesn't match any catalog item, leave this blank; the AI code will be auto-generated from your SKU and Recommendations will simply skip this product.
                  </span>
                </span>
              </div>
              <AICatalogPicker
                value={aiCatalog.find(c => c.code === aiCode) ? aiCode : ''}
                onChange={(code) => { setAiCode(code); setIsDirty(true) }}
              />
              <div className="mt-2">
                <label className="block text-[10px] font-mono font-semibold text-gray-500 mb-1 uppercase tracking-wider">
                  Or enter manually
                </label>
                <FormField
                  label=""
                  value={aiCode}
                  onChange={(e) => { setAiCode(e.target.value); setIsDirty(true) }}
                  placeholder="Leave blank to auto-generate from SKU"
                  error={errors['ai_product_code']}
                />
                {aiCode && (
                  <p className={`mt-1 font-mono text-[10px] font-bold uppercase ${
                    aiCatalog.some(c => c.code === aiCode)
                      ? 'text-green-600'
                      : 'text-gray-500'
                  }`}>
                    {aiCatalog.some(c => c.code === aiCode)
                      ? '● In AI catalog — Recommendations enabled'
                      : '○ Not in catalog — Forecast/Risk only, Recommendations skipped'}
                  </p>
                )}
              </div>
            </div>

            <div>
              <FormField
                label="Image URL"
                value={imageUrl}
                onChange={(e) => { setImageUrl(e.target.value); setIsDirty(true) }}
                placeholder="https://..."
                error={errors['image_url']}
              />
            </div>

            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                id="is-active"
                checked={isActive}
                onChange={(e) => { setIsActive(e.target.checked); setIsDirty(true) }}
                className="accent-accent-orange w-4 h-4"
              />
              <label htmlFor="is-active" className="font-mono text-xs font-semibold uppercase text-structural">
                Active (visible in POS and listings)
              </label>
            </div>
          </div>
        </div>

        {/* Section 2 — Variants */}
        <div className="bg-white border-2 border-structural p-6">
          <h2 className="font-heading font-bold text-sm uppercase tracking-wider mb-2 pb-3 border-b border-gray-200">
            Variants & Pricing
          </h2>
          <p className="font-sans text-xs text-structural-light mb-5">
            Every product needs at least one variant. Use the attribute builder to auto-generate
            combinations (Size × Color). Each variant has its own SKU, price, and barcode.
          </p>
          <VariantManager
            attributes={attributes}
            variants={variants}
            onChange={(v) => { setVariants(v); setIsDirty(true) }}
            error={errors['variants']}
          />
        </div>

        {/* Submit */}
        <div className="flex items-center justify-end gap-4 pb-8">
          <button
            type="button"
            onClick={handleCancel}
            className="px-6 py-2.5 border-2 border-structural font-mono text-xs font-bold uppercase hover:bg-surface transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-6 py-2.5 bg-structural text-white font-mono text-xs font-bold uppercase hover:bg-gray-800 transition-colors disabled:opacity-50 shadow-[4px_4px_0px_#FF5500]"
          >
            {isSubmitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Product'}
          </button>
        </div>
      </form>

      {/* Category create modal */}
      <CategoryCreateModal
        isOpen={showCategoryModal}
        onClose={() => setShowCategoryModal(false)}
        categories={categories}
        onCreated={handleCategoryCreated}
      />
    </div>
  )
}

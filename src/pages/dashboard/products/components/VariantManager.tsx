import { useState } from 'react'
import { Plus, Trash2, X } from 'lucide-react'
import { FormField } from '@/components/common/FormField'
import type { VariantRowFormData } from '@/lib/validations'
import type { VariantAttribute } from '@/types'

interface VariantManagerProps {
  /** Current attribute dimensions (e.g. [{id: 'uuid', name: 'Size'}, {id: 'uuid', name: 'Color'}]) */
  attributes: VariantAttribute[]
  /** Current variant rows */
  variants: VariantRowFormData[]
  /** Called whenever variants change */
  onChange: (variants: VariantRowFormData[]) => void
  /** Error message for the variants field */
  error?: string
}

/**
 * VariantManager — lets the user define attribute dimensions and their values,
 * then auto-generates all variant combinations.
 *
 * Flow:
 *   1. User adds an attribute (e.g. "Size") — picked from existing or typed new
 *   2. User types values for that attribute (e.g. "S, M, L, XL")
 *   3. On "Generate Combinations" → cartesian product of all attribute values
 *      is computed and each combination becomes one row in the variant table
 *   4. Each row is editable (sku, price, cost, barcode, weight)
 *
 * For products with no attributes (single variant), the user works directly
 * with one pre-populated row (the "Default" variant).
 */
export function VariantManager({ attributes, variants, onChange, error }: VariantManagerProps) {
  // Local state for attribute builder (before generating)
  const [attrDimensions, setAttrDimensions] = useState<{ name: string; values: string }[]>([])
  const [showBuilder, setShowBuilder] = useState(false)

  // ---------------------------------------------------------------------------
  // Single-variant (simple product) mode
  // ---------------------------------------------------------------------------

  const isSingleVariant = variants.length <= 1 && attrDimensions.length === 0

  const updateVariantField = (
    index: number,
    field: keyof VariantRowFormData,
    value: string | number | boolean
  ) => {
    const updated = [...variants]
    updated[index] = { ...updated[index], [field]: value } as VariantRowFormData
    onChange(updated)
  }

  const deleteVariantRow = (index: number) => {
    onChange(variants.filter((_, i) => i !== index))
  }

  // ---------------------------------------------------------------------------
  // Multi-variant builder helpers
  // ---------------------------------------------------------------------------

  const addDimension = () => {
    setAttrDimensions([...attrDimensions, { name: '', values: '' }])
    setShowBuilder(true)
  }

  const updateDimension = (index: number, field: 'name' | 'values', value: string) => {
    const updated = [...attrDimensions]
    updated[index] = { ...updated[index], [field]: value }
    setAttrDimensions(updated)
  }

  const removeDimension = (index: number) => {
    setAttrDimensions(attrDimensions.filter((_, i) => i !== index))
  }

  const generateCombinations = () => {
    // Parse each dimension's values
    const parsed = attrDimensions
      .filter((d) => d.name.trim() && d.values.trim())
      .map((d) => ({
        name: d.name.trim(),
        values: d.values.split(',').map((v) => v.trim()).filter(Boolean),
        // Find existing attribute by name (case-insensitive)
        attribute: attributes.find(
          (a) => a.name.toLowerCase() === d.name.trim().toLowerCase()
        ),
      }))

    if (parsed.length === 0) return

    // Cartesian product
    type Combo = { name: string; attributeId: string | null; value: string }[]
    function cartesian(dims: typeof parsed): Combo[] {
      return dims.reduce<Combo[]>((acc, dim) => {
        if (acc.length === 0) {
          return dim.values.map((v) => [
            { name: dim.name, attributeId: dim.attribute?.id ?? null, value: v },
          ])
        }
        return acc.flatMap((combo) =>
          dim.values.map((v) => [
            ...combo,
            { name: dim.name, attributeId: dim.attribute?.id ?? null, value: v },
          ])
        )
      }, [])
    }

    const combos = cartesian(parsed)
    const basePrice = variants[0]?.price ?? 0

    const newVariants: VariantRowFormData[] = combos.map((combo) => {
      const label = combo.map((c) => c.value).join('-')
      return {
        sku: `${label.toUpperCase()}`,
        price: basePrice,
        cost_price: null,
        barcode: null,
        weight: null,
        is_active: true,
        attribute_values: combo
          .filter((c) => c.attributeId !== null)
          .map((c) => ({
            attribute_id: c.attributeId!,
            value: c.value,
          })),
      }
    })

    onChange(newVariants)
    setShowBuilder(false)
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <div className="flex flex-col gap-4">
      {/* Attribute dimension builder */}
      {showBuilder && (
        <div className="border-2 border-structural p-4 bg-surface">
          <h4 className="font-mono text-xs font-bold uppercase tracking-wider mb-3">
            Define Variant Attributes
          </h4>
          {attrDimensions.map((dim, i) => (
            <div key={i} className="flex items-start gap-3 mb-3">
              <div className="flex-1">
                <FormField
                  label="Attribute Name"
                  value={dim.name}
                  onChange={(e) => updateDimension(i, 'name', e.target.value)}
                  placeholder="e.g. Size"
                  list={`attr-suggestions-${i}`}
                />
                <datalist id={`attr-suggestions-${i}`}>
                  {attributes.map((a) => <option key={a.id} value={a.name} />)}
                </datalist>
              </div>
              <div className="flex-1">
                <FormField
                  label="Values (comma-separated)"
                  value={dim.values}
                  onChange={(e) => updateDimension(i, 'values', e.target.value)}
                  placeholder="e.g. S, M, L, XL"
                />
              </div>
              <button
                type="button"
                onClick={() => removeDimension(i)}
                className="mt-6 p-2 text-structural-light hover:text-red-600 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}

          <div className="flex items-center gap-3 mt-3">
            <button
              type="button"
              onClick={addDimension}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 font-mono text-xs font-bold uppercase hover:bg-white transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Attribute
            </button>
            <button
              type="button"
              onClick={generateCombinations}
              disabled={attrDimensions.every((d) => !d.name || !d.values)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-structural text-white font-mono text-xs font-bold uppercase hover:bg-gray-800 transition-colors disabled:opacity-50"
            >
              Generate Combinations
            </button>
          </div>
        </div>
      )}

      {/* Variants table */}
      <div className="border-2 border-structural overflow-x-auto">
        <table className="w-full border-collapse">
          <thead className="bg-structural text-white">
            <tr>
              <th className="px-3 py-2 text-left font-mono text-[10px] font-bold uppercase tracking-wider">
                Variant SKU *
              </th>
              <th className="px-3 py-2 text-left font-mono text-[10px] font-bold uppercase tracking-wider">
                Price *
              </th>
              <th className="px-3 py-2 text-left font-mono text-[10px] font-bold uppercase tracking-wider">
                Cost Price
              </th>
              <th className="px-3 py-2 text-left font-mono text-[10px] font-bold uppercase tracking-wider">
                Barcode
              </th>
              <th className="px-3 py-2 text-left font-mono text-[10px] font-bold uppercase tracking-wider">
                Weight (kg)
              </th>
              <th className="px-3 py-2 text-left font-mono text-[10px] font-bold uppercase tracking-wider">
                Active
              </th>
              {variants.length > 1 && <th className="w-8" />}
            </tr>
          </thead>
          <tbody>
            {variants.map((variant, i) => (
              <tr key={i} className="border-b border-gray-100">
                <td className="px-2 py-1.5">
                  <input
                    value={variant.sku}
                    onChange={(e) => updateVariantField(i, 'sku', e.target.value)}
                    className="w-full px-2 py-1 border border-gray-300 font-mono text-xs focus:outline-none focus:ring-1 focus:ring-accent-orange"
                    placeholder="SKU-001"
                  />
                </td>
                <td className="px-2 py-1.5">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={variant.price}
                    onChange={(e) => updateVariantField(i, 'price', parseFloat(e.target.value) || 0)}
                    className="w-24 px-2 py-1 border border-gray-300 font-mono text-xs focus:outline-none focus:ring-1 focus:ring-accent-orange"
                  />
                </td>
                <td className="px-2 py-1.5">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={variant.cost_price ?? ''}
                    onChange={(e) => updateVariantField(i, 'cost_price', e.target.value ? parseFloat(e.target.value) : null as unknown as number)}
                    className="w-24 px-2 py-1 border border-gray-300 font-mono text-xs focus:outline-none focus:ring-1 focus:ring-accent-orange"
                    placeholder="—"
                  />
                </td>
                <td className="px-2 py-1.5">
                  <input
                    value={variant.barcode ?? ''}
                    onChange={(e) => updateVariantField(i, 'barcode', e.target.value || null as unknown as string)}
                    className="w-32 px-2 py-1 border border-gray-300 font-mono text-xs focus:outline-none focus:ring-1 focus:ring-accent-orange"
                    placeholder="—"
                  />
                </td>
                <td className="px-2 py-1.5">
                  <input
                    type="number"
                    min="0"
                    step="0.001"
                    value={variant.weight ?? ''}
                    onChange={(e) => updateVariantField(i, 'weight', e.target.value ? parseFloat(e.target.value) : null as unknown as number)}
                    className="w-24 px-2 py-1 border border-gray-300 font-mono text-xs focus:outline-none focus:ring-1 focus:ring-accent-orange"
                    placeholder="—"
                  />
                </td>
                <td className="px-2 py-1.5 text-center">
                  <input
                    type="checkbox"
                    checked={variant.is_active}
                    onChange={(e) => updateVariantField(i, 'is_active', e.target.checked)}
                    className="accent-accent-orange"
                  />
                </td>
                {variants.length > 1 && (
                  <td className="px-2 py-1.5">
                    <button
                      type="button"
                      onClick={() => deleteVariantRow(i)}
                      className="p-1 text-structural-light hover:text-red-600 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Actions below table */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            onChange([
              ...variants,
              {
                sku: '',
                price: variants[0]?.price ?? 0,
                cost_price: null,
                barcode: null,
                weight: null,
                is_active: true,
                attribute_values: [],
              },
            ])
          }}
          className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 font-mono text-xs font-bold uppercase hover:bg-surface transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Row
        </button>
        {isSingleVariant && !showBuilder && (
          <button
            type="button"
            onClick={() => { setShowBuilder(true); addDimension() }}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 font-mono text-xs font-bold uppercase hover:bg-surface transition-colors text-structural-light"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Variants (Size, Color, etc.)
          </button>
        )}
      </div>

      {error && (
        <p className="font-mono text-xs text-red-600">{error}</p>
      )}
    </div>
  )
}

import { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { createColumnHelper, type ColumnDef } from '@tanstack/react-table'
import {
  ArrowLeft, Pencil, Trash2, Box,
  Eye, EyeOff,
} from 'lucide-react'
import toast from 'react-hot-toast'

import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { StatusBadge } from '@/components/common/StatusBadge'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { PermissionGate } from '@/components/common/PermissionGate'
import { DataTable } from '@/components/common/DataTable'
import {
  useProduct,
  useProductRecentSales,
  useToggleProductActive,
  useDeleteProduct,
} from '@/hooks/queries/useProducts'
import { formatCurrency, formatDate, formatRelativeDate } from '@/lib/utils'
import { cn } from '@/lib/utils'
import type { ProductVariant } from '@/types'

type Tab = 'overview' | 'variants' | 'inventory' | 'sales'

const variantCol = createColumnHelper<ProductVariant>()

export default function ProductDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [activeTab, setActiveTab] = useState<Tab>('overview')
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  // Server data via TanStack Query
  const { data: product, isLoading } = useProduct(id)

  // Sales tab — only enabled (fetched) when the Sales tab is active
  const salesEnabled = activeTab === 'sales'
  const { data: recentSales = [], isLoading: salesLoading } = useProductRecentSales(id, salesEnabled)

  // Mutations
  const toggleActive = useToggleProductActive()
  const deleteProduct = useDeleteProduct()

  const handleToggleActive = async () => {
    if (!product) return
    try {
      await toggleActive.mutateAsync({ id: product.id, isActive: !product.is_active })
      toast.success(product.is_active ? 'Product deactivated' : 'Product activated')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed')
    }
  }

  const handleDelete = async () => {
    if (!product) return
    try {
      await deleteProduct.mutateAsync(product.id)
      toast.success(`"${product.name}" deleted`)
      navigate('/dashboard/products')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed')
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  if (!product) {
    return (
      <div className="text-center py-24">
        <p className="font-mono text-sm text-structural-light">Product not found.</p>
        <Link to="/dashboard/products" className="font-mono text-xs text-accent-orange underline mt-4 block">
          Back to Products
        </Link>
      </div>
    )
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'variants', label: `Variants (${product.variants?.length ?? 0})` },
    { id: 'inventory', label: 'Inventory' },
    { id: 'sales', label: 'Sales History' },
  ]

  // Variant table columns
  const variantColumns = [
    variantCol.accessor('sku', { header: 'Variant SKU' }),
    variantCol.accessor('price', {
      header: 'Price',
      cell: ({ getValue }) => formatCurrency(getValue()),
    }),
    variantCol.accessor('cost_price', {
      header: 'Cost',
      cell: ({ getValue }) => getValue() ? formatCurrency(getValue()!) : '—',
    }),
    variantCol.accessor('barcode', {
      header: 'Barcode',
      cell: ({ getValue }) => getValue() ?? '—',
    }),
    variantCol.accessor('weight', {
      header: 'Weight',
      cell: ({ getValue }) => getValue() ? `${getValue()} kg` : '—',
    }),
    variantCol.display({
      id: 'attributes',
      header: 'Attributes',
      cell: ({ row }) => {
        const avs = row.original.attribute_values ?? []
        if (avs.length === 0) return <span className="text-structural-light">Default</span>
        return (
          <div className="flex flex-wrap gap-1">
            {avs.map((av) => (
              <span
                key={av.attribute_id}
                className="inline-block px-1.5 py-0.5 bg-surface border border-gray-300 font-mono text-[10px] uppercase"
              >
                {av.attribute?.name}: {av.value}
              </span>
            ))}
          </div>
        )
      },
    }),
    variantCol.accessor('is_active', {
      header: 'Status',
      cell: ({ getValue }) => (
        <StatusBadge label={getValue() ? 'Active' : 'Inactive'} variant={getValue() ? 'success' : 'neutral'} />
      ),
    }),
  ]

  return (
    <div>
      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/dashboard/products')}
            className="p-2 text-structural-light hover:text-structural hover:bg-surface transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="font-heading font-bold text-3xl uppercase tracking-tight">
                {product.name}
              </h1>
              <StatusBadge
                label={product.is_active ? 'Active' : 'Inactive'}
                variant={product.is_active ? 'success' : 'neutral'}
              />
            </div>
            <p className="font-mono text-xs text-structural-light mt-1 uppercase">
              SKU: {product.sku}
              {product.category && <> · {product.category.name}</>}
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <PermissionGate permission="products.update">
            <button
              onClick={handleToggleActive}
              disabled={toggleActive.isPending}
              className="flex items-center gap-1.5 px-3 py-2 border border-gray-300 font-mono text-xs font-bold uppercase hover:bg-surface transition-colors disabled:opacity-50"
            >
              {product.is_active ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              {product.is_active ? 'Deactivate' : 'Activate'}
            </button>
          </PermissionGate>
          <PermissionGate permission="products.update">
            <Link
              to={`/dashboard/products/${product.id}/edit`}
              className="flex items-center gap-1.5 px-3 py-2 bg-structural text-white font-mono text-xs font-bold uppercase hover:bg-gray-800 transition-colors"
            >
              <Pencil className="w-4 h-4" />
              Edit
            </Link>
          </PermissionGate>
          <PermissionGate permission="products.delete">
            <button
              onClick={() => setShowDeleteConfirm(true)}
              className="flex items-center gap-1.5 px-3 py-2 border border-red-300 text-red-600 font-mono text-xs font-bold uppercase hover:bg-red-50 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              Delete
            </button>
          </PermissionGate>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b-2 border-structural mb-6">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              'px-5 py-3 font-mono text-xs font-bold uppercase tracking-wider transition-colors',
              activeTab === tab.id
                ? 'bg-structural text-white'
                : 'text-structural-light hover:text-structural hover:bg-surface'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab: Overview */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Product image */}
          <div className="md:col-span-1">
            {product.image_url ? (
              <img
                src={product.image_url}
                alt={product.name}
                className="w-full aspect-square object-cover border-2 border-structural"
              />
            ) : (
              <div className="w-full aspect-square bg-surface border-2 border-structural flex items-center justify-center">
                <Box className="w-16 h-16 text-structural-light" />
              </div>
            )}
          </div>

          {/* Product info */}
          <div className="md:col-span-2 flex flex-col gap-5">
            <div className="bg-white border-2 border-structural p-5">
              <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-structural-light mb-4">
                Product Info
              </h3>
              <div className="grid grid-cols-2 gap-x-6 gap-y-3">
                {[
                  { label: 'Name', value: product.name },
                  { label: 'SKU', value: product.sku },
                  { label: 'Category', value: product.category?.name ?? '—' },
                  { label: 'AI Code', value: product.ai_product_code ?? '—' },
                  { label: 'Variants', value: product.variants?.length ?? 0 },
                  { label: 'Created', value: formatDate(product.created_at) },
                ].map(({ label, value }) => (
                  <div key={label}>
                    <p className="font-mono text-[10px] uppercase text-structural-light">{label}</p>
                    <p className="font-mono text-xs font-semibold text-structural mt-0.5">{String(value)}</p>
                  </div>
                ))}
              </div>
              {product.description && (
                <div className="mt-4 pt-4 border-t border-gray-100">
                  <p className="font-mono text-[10px] uppercase text-structural-light mb-1">Description</p>
                  <p className="font-sans text-sm text-structural">{product.description}</p>
                </div>
              )}
            </div>

            {/* AI quick actions placeholder — implemented in Phase 7 */}
            {product.ai_product_code && (
              <div className="bg-white border-2 border-structural p-5">
                <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-structural-light mb-3">
                  AI Quick Actions
                </h3>
                <p className="font-sans text-xs text-structural-light">
                  AI features (Risk Check, Recommendations) will be available in Phase 7.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab: Variants */}
      {activeTab === 'variants' && (
        <div className="bg-white">
          <DataTable
            columns={variantColumns as ColumnDef<ProductVariant, unknown>[]}
            data={product.variants ?? []}
            emptyMessage="No variants found"
          />
        </div>
      )}

      {/* Tab: Inventory */}
      {activeTab === 'inventory' && (
        <div className="bg-white border-2 border-structural p-8 text-center">
          <p className="font-mono text-sm text-structural-light">
            Per-variant stock levels across warehouses will be shown here.
            Implemented in Phase 3 (Inventory).
          </p>
          <Link
            to="/dashboard/inventory"
            className="font-mono text-xs text-accent-orange underline mt-3 inline-block"
          >
            Go to Stock Levels
          </Link>
        </div>
      )}

      {/* Tab: Sales History */}
      {activeTab === 'sales' && (
        <div className="bg-white border-2 border-structural">
          {salesLoading ? (
            <div className="flex items-center justify-center py-16">
              <LoadingSpinner />
            </div>
          ) : recentSales.length === 0 ? (
            <div className="py-16 text-center font-mono text-sm text-structural-light">
              No sales found for this product.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead className="bg-structural text-white">
                  <tr>
                    {['Invoice', 'Customer', 'Qty', 'Unit Price', 'Line Total', 'Date'].map((h) => (
                      <th key={h} className="px-4 py-3 text-left font-mono text-[10px] font-bold uppercase tracking-wider">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {(recentSales as any[]).map((item, i) => (
                    <tr key={i} className="border-b border-gray-100 hover:bg-surface/40 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs">
                        <Link
                          to={`/dashboard/sales/${item.sale?.id}`}
                          className="text-accent-orange hover:underline"
                        >
                          {item.sale?.invoice_number}
                        </Link>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">
                        {item.sale?.customer?.name ?? '—'}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{item.quantity}</td>
                      <td className="px-4 py-3 font-mono text-xs">{formatCurrency(item.unit_price)}</td>
                      <td className="px-4 py-3 font-mono text-xs">{formatCurrency(item.line_total)}</td>
                      <td className="px-4 py-3 font-mono text-xs">
                        {item.sale?.created_at ? formatRelativeDate(item.sale.created_at) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Delete confirm */}
      <ConfirmDialog
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={handleDelete}
        title="Delete Product"
        message={`Delete "${product.name}" and all its variants? This cannot be undone.`}
        confirmLabel="Delete"
        variant="danger"
      />
    </div>
  )
}

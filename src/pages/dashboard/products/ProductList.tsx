import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { createColumnHelper, type ColumnDef } from '@tanstack/react-table'
import { Plus, Box, Download, Upload, Trash2, Eye, EyeOff, Pencil } from 'lucide-react'
import toast from 'react-hot-toast'

import { DataTable } from '@/components/common/DataTable'
import { SearchInput } from '@/components/common/SearchInput'
import { SelectField } from '@/components/common/SelectField'
import { StatusBadge } from '@/components/common/StatusBadge'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { PermissionGate } from '@/components/common/PermissionGate'
import { TableSkeleton } from '@/components/common/TableSkeleton'
import { useProductStore } from '@/stores/productStore'
import { useProductList, useDeleteProduct, useBulkDeleteProducts, useBulkSetProductActive } from '@/hooks/queries/useProducts'
import { categoryService } from '@/services/categoryService'
import { productService, productsToCSVRows, CSV_PRODUCT_HEADERS } from '@/services/productService'
import { useDebounce } from '@/hooks/useDebounce'
import { usePermissions } from '@/hooks/usePermissions'
import { formatCurrency } from '@/lib/utils'
import type { Product, Category } from '@/types'
import { ProductImportModal } from './components/ProductImportModal'

const col = createColumnHelper<Product>()

export default function ProductList() {
  const navigate = useNavigate()
  const { hasPermission } = usePermissions()

  // UI filter state from store
  const {
    filters,
    setSearch, setCategoryFilter, setActiveFilter,
  } = useProductStore()

  // Server data via TanStack Query
  const { data, isLoading, isFetching, error, refetch } = useProductList(filters)
  const products = data?.data ?? []
  const total = data?.total ?? 0

  // Mutation hooks
  const deleteProduct = useDeleteProduct()
  const bulkDeleteProducts = useBulkDeleteProducts()
  const bulkSetProductActive = useBulkSetProductActive()

  const [categories, setCategories] = useState<Category[]>([])
  const [selectedProducts, setSelectedProducts] = useState<Product[]>([])
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null)
  const [searchInput, setSearchInput] = useState(filters.search)
  const [showImportModal, setShowImportModal] = useState(false)

  // Debounce search so we don't hit the store on every keystroke
  const debouncedSearch = useDebounce(searchInput, 300)

  // Sync debounced search → store (TanStack Query will refetch automatically)
  useEffect(() => {
    setSearch(debouncedSearch)
  }, [debouncedSearch, setSearch])

  // Load categories for filter dropdown
  useEffect(() => {
    categoryService.getAll()
      .then(setCategories)
      .catch(() => {/* non-critical */})
  }, [])

  const handleDelete = async (product: Product) => {
    try {
      await deleteProduct.mutateAsync(product.id)
      toast.success(`"${product.name}" deleted`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed')
    } finally {
      setDeleteTarget(null)
    }
  }

  const handleBulkDelete = async () => {
    try {
      await bulkDeleteProducts.mutateAsync(selectedProducts.map((p) => p.id))
      toast.success(`${selectedProducts.length} products deleted`)
      setSelectedProducts([])
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Bulk delete failed')
    }
  }

  const handleBulkToggleActive = async (isActive: boolean) => {
    try {
      await bulkSetProductActive.mutateAsync({ ids: selectedProducts.map((p) => p.id), isActive })
      toast.success(`${selectedProducts.length} products ${isActive ? 'activated' : 'deactivated'}`)
      setSelectedProducts([])
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed')
    }
  }

  const handleExportCSV = useCallback(async () => {
    try {
      // Fetch ALL products (no pagination) for export
      const { data: exportData } = await productService.getList({
        search: filters.search || undefined,
        categoryId: filters.categoryId ?? undefined,
        isActive: filters.isActive ?? undefined,
        pageSize: 10000,
      })

      const { utils, writeFile } = await import('xlsx')
      const rows = productsToCSVRows(exportData)
      const ws = utils.json_to_sheet(rows, { header: [...CSV_PRODUCT_HEADERS] })
      const wb = utils.book_new()
      utils.book_append_sheet(wb, ws, 'Products')
      writeFile(wb, `products-export-${new Date().toISOString().slice(0, 10)}.xlsx`)
      toast.success(`Exported ${rows.length} rows`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Export failed')
    }
  }, [filters])

  const categoryOptions = [
    { value: '', label: 'All Categories' },
    ...categories.map((c) => ({ value: c.id, label: c.name })),
  ]

  const activeOptions = [
    { value: '', label: 'All Status' },
    { value: 'true', label: 'Active' },
    { value: 'false', label: 'Inactive' },
  ]

  const columns = [
    // Checkbox column (enabled by enableRowSelection on DataTable)
    col.display({
      id: 'select',
      header: ({ table }) => (
        <input
          type="checkbox"
          checked={table.getIsAllPageRowsSelected()}
          onChange={table.getToggleAllPageRowsSelectedHandler()}
          className="accent-accent-orange"
        />
      ),
      cell: ({ row }) => (
        <input
          type="checkbox"
          checked={row.getIsSelected()}
          onChange={row.getToggleSelectedHandler()}
          onClick={(e) => e.stopPropagation()}
          className="accent-accent-orange"
        />
      ),
      size: 40,
    }),
    col.accessor('image_url', {
      header: 'Image',
      enableSorting: false,
      cell: ({ getValue, row }) => {
        const url = getValue()
        return url ? (
          <img
            src={url}
            alt={row.original.name}
            className="w-10 h-10 object-cover border border-gray-200"
          />
        ) : (
          <div className="w-10 h-10 bg-surface border border-gray-200 flex items-center justify-center">
            <Box className="w-4 h-4 text-structural-light" />
          </div>
        )
      },
    }),
    col.accessor('name', {
      header: 'Name',
      cell: ({ getValue, row }) => (
        <button
          onClick={() => navigate(`/dashboard/products/${row.original.id}`)}
          className="text-left font-semibold hover:text-accent-orange transition-colors"
        >
          {getValue()}
        </button>
      ),
    }),
    col.accessor('sku', { header: 'SKU' }),
    col.accessor('category', {
      header: 'Category',
      enableSorting: false,
      cell: ({ getValue }) => getValue()?.name ?? <span className="text-structural-light">—</span>,
    }),
    col.accessor('variants', {
      header: 'Variants',
      enableSorting: false,
      cell: ({ getValue }) => (getValue() ?? []).length,
    }),
    col.accessor('variants', {
      id: 'price',
      header: 'Price (from)',
      enableSorting: false,
      cell: ({ getValue }) => {
        const variants = getValue() ?? []
        if (variants.length === 0) return '—'
        const min = Math.min(...variants.map((v) => v.price))
        return formatCurrency(min)
      },
    }),
    col.accessor('is_active', {
      header: 'Status',
      cell: ({ getValue }) => (
        <StatusBadge
          label={getValue() ? 'Active' : 'Inactive'}
          variant={getValue() ? 'success' : 'neutral'}
        />
      ),
    }),
    col.display({
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate(`/dashboard/products/${row.original.id}`)}
            title="View"
            className="p-1 text-structural-light hover:text-structural transition-colors"
          >
            <Eye className="w-4 h-4" />
          </button>
          <PermissionGate permission="products.update">
            <button
              onClick={() => navigate(`/dashboard/products/${row.original.id}/edit`)}
              title="Edit"
              className="p-1 text-structural-light hover:text-accent-orange transition-colors"
            >
              <Pencil className="w-4 h-4" />
            </button>
          </PermissionGate>
          <PermissionGate permission="products.delete">
            <button
              onClick={() => setDeleteTarget(row.original)}
              title="Delete"
              className="p-1 text-structural-light hover:text-red-600 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </PermissionGate>
        </div>
      ),
    }),
  ]

  return (
    <div>
      {/* Page header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-heading font-bold text-3xl uppercase tracking-tight">Products</h1>
          <p className="font-sans text-sm text-structural-light mt-1">
            {total} product{total !== 1 ? 's' : ''} in catalogue
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-2 px-4 py-2 bg-white border-2 border-structural font-mono text-xs font-bold uppercase tracking-wider hover:bg-surface transition-colors"
          >
            <Download className="w-4 h-4" />
            Export
          </button>
          <PermissionGate permission="products.create">
            <button
              onClick={() => setShowImportModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-white border-2 border-structural font-mono text-xs font-bold uppercase tracking-wider hover:bg-surface transition-colors"
            >
              <Upload className="w-4 h-4" />
              Import
            </button>
          </PermissionGate>
          <PermissionGate permission="products.create">
            <button
              onClick={() => navigate('/dashboard/products/new')}
              className="flex items-center gap-2 px-4 py-2 bg-structural text-white font-mono text-xs font-bold uppercase tracking-wider hover:bg-gray-800 transition-colors industrial-button"
            >
              <Plus className="w-4 h-4" />
              Add Product
            </button>
          </PermissionGate>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="mb-4 px-4 py-3 bg-red-50 border border-red-300 font-mono text-xs text-red-700">
          {error instanceof Error ? error.message : 'Failed to load products'}
        </div>
      )}

      {/* Bulk actions bar */}
      {selectedProducts.length > 0 && (
        <div className="flex items-center gap-3 mb-4 px-4 py-3 bg-accent-orange/10 border-2 border-accent-orange">
          <span className="font-mono text-xs font-bold uppercase">
            {selectedProducts.length} selected
          </span>
          <div className="flex items-center gap-2 ml-auto">
            <button
              onClick={() => handleBulkToggleActive(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-300 font-mono text-xs font-bold uppercase hover:bg-surface transition-colors"
            >
              <Eye className="w-3.5 h-3.5" />
              Activate
            </button>
            <button
              onClick={() => handleBulkToggleActive(false)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-300 font-mono text-xs font-bold uppercase hover:bg-surface transition-colors"
            >
              <EyeOff className="w-3.5 h-3.5" />
              Deactivate
            </button>
            <PermissionGate permission="products.delete">
              <button
                onClick={handleBulkDelete}
                disabled={bulkDeleteProducts.isPending}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600 text-white font-mono text-xs font-bold uppercase hover:bg-red-700 transition-colors disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {bulkDeleteProducts.isPending ? 'Deleting...' : 'Delete'}
              </button>
            </PermissionGate>
          </div>
        </div>
      )}

      {/* Background refresh indicator */}
      {isFetching && !isLoading && (
        <div className="fixed top-0 left-0 right-0 h-0.5 bg-accent-orange animate-pulse z-50" />
      )}

      {/* Table */}
      <div className="bg-white">
        {isLoading ? (
          <div className="p-6">
            <TableSkeleton rows={filters.pageSize ?? 20} columns={6} />
          </div>
        ) : (
          <DataTable
            columns={columns as ColumnDef<Product, unknown>[]}
            data={products}
            isLoading={false}
            emptyMessage="No products found"
            emptyIcon={<Box className="w-12 h-12" />}
            emptyAction={
              hasPermission('products.create') ? (
                <button
                  onClick={() => navigate('/dashboard/products/new')}
                  className="flex items-center gap-2 px-4 py-2 bg-structural text-white font-mono text-xs font-bold uppercase"
                >
                  <Plus className="w-4 h-4" />
                  Add your first product
                </button>
              ) : null
            }
            enableRowSelection
            onSelectionChange={setSelectedProducts}
            toolbar={
              <>
                <SearchInput
                  value={searchInput}
                  onChange={setSearchInput}
                  placeholder="Search by name or SKU..."
                  className="w-72"
                />
                <SelectField
                  label=""
                  options={categoryOptions}
                  value={filters.categoryId ?? ''}
                  onChange={(e) => setCategoryFilter(e.target.value || null)}
                  className="w-48"
                />
                <SelectField
                  label=""
                  options={activeOptions}
                  value={filters.isActive === null ? '' : String(filters.isActive)}
                  onChange={(e) => setActiveFilter(e.target.value === '' ? null : e.target.value === 'true')}
                  className="w-40"
                />
              </>
            }
          />
        )}
      </div>

      {/* Import modal */}
      <ProductImportModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        onImported={() => {
          setShowImportModal(false)
          void refetch()
        }}
      />

      {/* Delete confirm */}
      <ConfirmDialog
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && handleDelete(deleteTarget)}
        title="Delete Product"
        message={`Delete "${deleteTarget?.name}"? This will also delete all its variants. This cannot be undone.`}
        confirmLabel="Delete"
        variant="danger"
      />
    </div>
  )
}

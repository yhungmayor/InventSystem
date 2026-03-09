import { useState } from 'react'
import { Plus, Pencil, Trash2, ChevronRight } from 'lucide-react'
import toast from 'react-hot-toast'

import { Modal } from '@/components/common/Modal'
import { FormField } from '@/components/common/FormField'
import { SelectField } from '@/components/common/SelectField'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import {
  categoryService,
  buildCategoryTree,
  type CategoryTreeNode,
} from '@/services/categoryService'
import { cn } from '@/lib/utils'
import type { Category } from '@/types'
import { useCategories } from '@/hooks/queries/useCategories'
import { useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/lib/queryKeys'
import { useAuthStore } from '@/stores/authStore'

export default function CategorySettings() {
  const queryClient = useQueryClient()
  const tenantId = useAuthStore((s) => s.profile?.tenant_id)

  // ── Server data via TanStack Query ──────────────────────────────────────
  const { data: categories = [], isLoading, refetch } = useCategories()

  // Edit state
  const [editTarget, setEditTarget] = useState<Category | null>(null)
  const [editName, setEditName] = useState('')
  const [editParentId, setEditParentId] = useState('')
  const [editError, setEditError] = useState('')
  const [isEditSubmitting, setIsEditSubmitting] = useState(false)

  // Create state
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [createName, setCreateName] = useState('')
  const [createParentId, setCreateParentId] = useState('')
  const [createError, setCreateError] = useState('')
  const [isCreateSubmitting, setIsCreateSubmitting] = useState(false)

  // Delete state
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null)
  const [deleteProductCount, setDeleteProductCount] = useState(0)

  const load = () => {
    void refetch()
    if (tenantId) {
      queryClient.invalidateQueries({ queryKey: queryKeys.categories(tenantId) })
    }
  }

  const tree = buildCategoryTree(categories)

  const parentOptions = (excludeId?: string) => [
    { value: '', label: 'None (top-level)' },
    ...categories
      .filter((c) => c.id !== excludeId)
      .map((c) => ({ value: c.id, label: c.name })),
  ]

  // ── Create ────────────────────────────────────────────────────────────────
  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!createName.trim()) { setCreateError('Name is required'); return }
    setIsCreateSubmitting(true)
    setCreateError('')
    try {
      await categoryService.create({ name: createName.trim(), parent_id: createParentId || null })
      toast.success('Category created')
      setShowCreateModal(false)
      setCreateName('')
      setCreateParentId('')
      load()
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Create failed')
    } finally {
      setIsCreateSubmitting(false)
    }
  }

  // ── Edit ──────────────────────────────────────────────────────────────────
  const openEdit = (cat: Category) => {
    setEditTarget(cat)
    setEditName(cat.name)
    setEditParentId(cat.parent_id ?? '')
    setEditError('')
  }

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editTarget || !editName.trim()) { setEditError('Name is required'); return }
    setIsEditSubmitting(true)
    setEditError('')
    try {
      await categoryService.update(editTarget.id, {
        name: editName.trim(),
        parent_id: editParentId || null,
      })
      toast.success('Category updated')
      setEditTarget(null)
      load()
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Update failed')
    } finally {
      setIsEditSubmitting(false)
    }
  }

  // ── Delete ────────────────────────────────────────────────────────────────
  const openDelete = async (cat: Category) => {
    setDeleteTarget(cat)
    try {
      const count = await categoryService.countProducts(cat.id)
      setDeleteProductCount(count)
    } catch {
      setDeleteProductCount(0)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      await categoryService.delete(deleteTarget.id)
      toast.success(`"${deleteTarget.name}" deleted`)
      setDeleteTarget(null)
      load()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed')
    }
  }

  // ── Render tree ───────────────────────────────────────────────────────────
  const renderNode = (node: CategoryTreeNode, depth = 0): React.ReactNode => (
    <div key={node.id}>
      <div
        className={cn(
          'flex items-center justify-between px-4 py-3 border-b border-gray-100 hover:bg-surface/40 transition-colors group',
          depth > 0 && 'bg-surface/20'
        )}
        style={{ paddingLeft: `${depth * 24 + 16}px` }}
      >
        <div className="flex items-center gap-2">
          {depth > 0 && <ChevronRight className="w-3.5 h-3.5 text-structural-light" />}
          <span className="font-mono text-xs font-semibold">{node.name}</span>
          {node.children.length > 0 && (
            <span className="font-mono text-[10px] text-structural-light">
              ({node.children.length})
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={() => openEdit(node)}
            className="p-1.5 text-structural-light hover:text-accent-orange transition-colors"
            title="Edit"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => openDelete(node)}
            className="p-1.5 text-structural-light hover:text-red-600 transition-colors"
            title="Delete"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      {node.children.map((child) => renderNode(child, depth + 1))}
    </div>
  )

  return (
    <div className="max-w-2xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-heading font-bold text-3xl uppercase tracking-tight">
            Category Management
          </h1>
          <p className="font-sans text-sm text-structural-light mt-1">
            {categories.length} categor{categories.length !== 1 ? 'ies' : 'y'}
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-structural text-white font-mono text-xs font-bold uppercase hover:bg-gray-800 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Category
        </button>
      </div>

      {/* Tree */}
      <div className="bg-white border-2 border-structural">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <LoadingSpinner />
          </div>
        ) : tree.length === 0 ? (
          <div className="py-16 text-center">
            <p className="font-mono text-sm text-structural-light">No categories yet.</p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="font-mono text-xs text-accent-orange underline mt-3 block mx-auto"
            >
              Create your first category
            </button>
          </div>
        ) : (
          tree.map((node) => renderNode(node))
        )}
      </div>

      {/* Create modal */}
      <Modal isOpen={showCreateModal} onClose={() => setShowCreateModal(false)} title="Add Category" size="sm">
        <form onSubmit={handleCreate} className="flex flex-col gap-4">
          <FormField
            label="Category Name"
            value={createName}
            onChange={(e) => { setCreateName(e.target.value); setCreateError('') }}
            placeholder="e.g. Electronics"
            error={createError}
            autoFocus
          />
          <SelectField
            label="Parent Category"
            options={parentOptions()}
            value={createParentId}
            onChange={(e) => setCreateParentId(e.target.value)}
          />
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setShowCreateModal(false)}
              className="px-4 py-2 border border-gray-300 font-mono text-xs font-bold uppercase hover:bg-surface transition-colors">
              Cancel
            </button>
            <button type="submit" disabled={isCreateSubmitting}
              className="px-4 py-2 bg-structural text-white font-mono text-xs font-bold uppercase disabled:opacity-50 hover:bg-gray-800 transition-colors">
              {isCreateSubmitting ? 'Creating...' : 'Create'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit modal */}
      <Modal isOpen={editTarget !== null} onClose={() => setEditTarget(null)} title="Edit Category" size="sm">
        <form onSubmit={handleEdit} className="flex flex-col gap-4">
          <FormField
            label="Category Name"
            value={editName}
            onChange={(e) => { setEditName(e.target.value); setEditError('') }}
            error={editError}
            autoFocus
          />
          <SelectField
            label="Parent Category"
            options={parentOptions(editTarget?.id)}
            value={editParentId}
            onChange={(e) => setEditParentId(e.target.value)}
          />
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setEditTarget(null)}
              className="px-4 py-2 border border-gray-300 font-mono text-xs font-bold uppercase hover:bg-surface transition-colors">
              Cancel
            </button>
            <button type="submit" disabled={isEditSubmitting}
              className="px-4 py-2 bg-structural text-white font-mono text-xs font-bold uppercase disabled:opacity-50 hover:bg-gray-800 transition-colors">
              {isEditSubmitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete confirm */}
      <ConfirmDialog
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Category"
        message={
          deleteProductCount > 0
            ? `"${deleteTarget?.name}" is assigned to ${deleteProductCount} product${deleteProductCount > 1 ? 's' : ''}. Those products will become uncategorized. Delete anyway?`
            : `Delete "${deleteTarget?.name}"? This cannot be undone.`
        }
        confirmLabel="Delete"
        variant="danger"
      />
    </div>
  )
}

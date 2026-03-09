import { useState } from 'react'
import { Modal } from '@/components/common/Modal'
import { FormField } from '@/components/common/FormField'
import { SelectField } from '@/components/common/SelectField'
import { categoryService } from '@/services/categoryService'
import type { Category } from '@/types'
import toast from 'react-hot-toast'

interface CategoryCreateModalProps {
  isOpen: boolean
  onClose: () => void
  categories: Category[]
  onCreated: (category: Category) => void
}

export function CategoryCreateModal({
  isOpen,
  onClose,
  categories,
  onCreated,
}: CategoryCreateModalProps) {
  const [name, setName] = useState('')
  const [parentId, setParentId] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  const parentOptions = [
    { value: '', label: 'None (top-level)' },
    ...categories.map((c) => ({ value: c.id, label: c.name })),
  ]

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      setError('Category name is required')
      return
    }
    setIsSubmitting(true)
    setError('')
    try {
      const created = await categoryService.create({
        name: name.trim(),
        parent_id: parentId || null,
      })
      toast.success(`Category "${created.name}" created`)
      onCreated(created)
      setName('')
      setParentId('')
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create category')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create Category" size="sm">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <FormField
          label="Category Name"
          value={name}
          onChange={(e) => { setName(e.target.value); setError('') }}
          placeholder="e.g. Electronics"
          error={error}
          autoFocus
        />
        <SelectField
          label="Parent Category"
          options={parentOptions}
          value={parentId}
          onChange={(e) => setParentId(e.target.value)}
        />
        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-gray-300 font-mono text-xs font-bold uppercase hover:bg-surface transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-4 py-2 bg-structural text-white font-mono text-xs font-bold uppercase hover:bg-gray-800 transition-colors disabled:opacity-50"
          >
            {isSubmitting ? 'Creating...' : 'Create'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

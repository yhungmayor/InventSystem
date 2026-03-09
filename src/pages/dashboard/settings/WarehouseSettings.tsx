import { useState } from 'react'
import { Plus, Pencil, Trash2, MapPin, CheckCircle, Star } from 'lucide-react'
import toast from 'react-hot-toast'

import { Modal } from '@/components/common/Modal'
import { FormField } from '@/components/common/FormField'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { StatusBadge } from '@/components/common/StatusBadge'
import { warehouseService } from '@/services/warehouseService'
import { cn } from '@/lib/utils'
import type { Warehouse } from '@/types'
import type { WarehouseFormData } from '@/lib/validations'
import { useWarehouses } from '@/hooks/queries/useWarehouses'
import { useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/lib/queryKeys'
import { useAuthStore } from '@/stores/authStore'

type FormMode = 'create' | 'edit'

interface WarehouseFormState {
  name: string
  address: string
  is_default: boolean
  is_active: boolean
}

const emptyForm: WarehouseFormState = {
  name: '',
  address: '',
  is_default: false,
  is_active: true,
}

export default function WarehouseSettings() {
  const queryClient = useQueryClient()
  const tenantId = useAuthStore((s) => s.profile?.tenant_id)

  // ── Server data via TanStack Query ──────────────────────────────────────
  const { data: warehouses = [], isLoading, refetch } = useWarehouses()

  // Modal state
  const [modalOpen, setModalOpen] = useState(false)
  const [modalMode, setModalMode] = useState<FormMode>('create')
  const [editTarget, setEditTarget] = useState<Warehouse | null>(null)
  const [form, setForm] = useState<WarehouseFormState>({ ...emptyForm })
  const [formError, setFormError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Delete state
  const [deleteTarget, setDeleteTarget] = useState<Warehouse | null>(null)
  const [hasStock, setHasStock] = useState(false)

  const load = () => {
    void refetch()
    if (tenantId) {
      queryClient.invalidateQueries({ queryKey: queryKeys.warehouses(tenantId) })
    }
  }

  // ── Open create modal ──────────────────────────────────────────────────────
  const openCreate = () => {
    setModalMode('create')
    setEditTarget(null)
    setForm({ ...emptyForm })
    setFormError('')
    setModalOpen(true)
  }

  // ── Open edit modal ────────────────────────────────────────────────────────
  const openEdit = (wh: Warehouse) => {
    setModalMode('edit')
    setEditTarget(wh)
    setForm({
      name: wh.name,
      address: wh.address ?? '',
      is_default: wh.is_default,
      is_active: wh.is_active,
    })
    setFormError('')
    setModalOpen(true)
  }

  // ── Submit create/edit ─────────────────────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name.trim()) { setFormError('Name is required'); return }

    const data: WarehouseFormData = {
      name: form.name.trim(),
      address: form.address.trim() || null,
      is_default: form.is_default,
      is_active: form.is_active,
    }

    setIsSubmitting(true)
    setFormError('')
    try {
      if (modalMode === 'create') {
        await warehouseService.create(data)
        toast.success('Warehouse created')
      } else if (editTarget) {
        await warehouseService.update(editTarget.id, data)
        toast.success('Warehouse updated')
      }
      setModalOpen(false)
      load()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Save failed')
    } finally {
      setIsSubmitting(false)
    }
  }

  // ── Open delete confirm ────────────────────────────────────────────────────
  const openDelete = async (wh: Warehouse) => {
    setDeleteTarget(wh)
    try {
      const stock = await warehouseService.hasStock(wh.id)
      setHasStock(stock)
    } catch {
      setHasStock(false)
    }
  }

  // ── Confirm delete or deactivate ───────────────────────────────────────────
  const handleDeleteOrDeactivate = async () => {
    if (!deleteTarget) return
    try {
      if (hasStock) {
        await warehouseService.setActive(deleteTarget.id, false)
        toast.success(`"${deleteTarget.name}" deactivated`)
      } else {
        await warehouseService.delete(deleteTarget.id)
        toast.success(`"${deleteTarget.name}" deleted`)
      }
      setDeleteTarget(null)
      load()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Operation failed')
    }
  }

  return (
    <div className="max-w-4xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-heading font-bold text-3xl uppercase tracking-tight">
            Warehouse Management
          </h1>
          <p className="font-sans text-sm text-structural-light mt-1">
            {warehouses.length} warehouse{warehouses.length !== 1 ? 's' : ''}
          </p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2 bg-structural text-white font-mono text-xs font-bold uppercase hover:bg-gray-800 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Warehouse
        </button>
      </div>

      {/* Card grid */}
      {isLoading ? (
        <div className="flex items-center justify-center py-24">
          <LoadingSpinner size="lg" />
        </div>
      ) : warehouses.length === 0 ? (
        <div className="py-24 text-center">
          <p className="font-mono text-sm text-structural-light">No warehouses yet.</p>
          <button
            onClick={openCreate}
            className="font-mono text-xs text-accent-orange underline mt-3 block mx-auto"
          >
            Create your first warehouse
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {warehouses.map((wh) => (
            <div
              key={wh.id}
              className={cn(
                'bg-white border-2 p-5 flex flex-col gap-3 relative',
                wh.is_default ? 'border-accent-orange' : 'border-structural',
                !wh.is_active && 'opacity-60'
              )}
            >
              {/* Default badge */}
              {wh.is_default && (
                <div className="absolute top-3 right-3 flex items-center gap-1 text-accent-orange font-mono text-[10px] font-bold uppercase">
                  <Star className="w-3 h-3 fill-accent-orange" />
                  Default
                </div>
              )}

              {/* Name + address */}
              <div>
                <h3 className="font-heading font-bold text-base uppercase tracking-tight pr-16">
                  {wh.name}
                </h3>
                {wh.address && (
                  <div className="flex items-start gap-1.5 mt-1.5">
                    <MapPin className="w-3.5 h-3.5 text-structural-light shrink-0 mt-0.5" />
                    <p className="font-sans text-xs text-structural-light">{wh.address}</p>
                  </div>
                )}
              </div>

              {/* Status + active badge */}
              <div className="flex items-center gap-2">
                <StatusBadge
                  label={wh.is_active ? 'Active' : 'Inactive'}
                  variant={wh.is_active ? 'success' : 'neutral'}
                />
                {wh.is_default && (
                  <div className="flex items-center gap-1 font-mono text-[10px] text-green-700">
                    <CheckCircle className="w-3 h-3" />
                    Default Warehouse
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 pt-2 border-t border-gray-100 mt-auto">
                <button
                  onClick={() => openEdit(wh)}
                  className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 font-mono text-[10px] font-bold uppercase hover:bg-surface transition-colors"
                >
                  <Pencil className="w-3 h-3" />
                  Edit
                </button>
                <button
                  onClick={() => openDelete(wh)}
                  className="flex items-center gap-1.5 px-3 py-1.5 border border-red-200 text-red-600 font-mono text-[10px] font-bold uppercase hover:bg-red-50 transition-colors"
                >
                  <Trash2 className="w-3 h-3" />
                  {wh.is_active ? 'Delete' : 'Remove'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={modalMode === 'create' ? 'Add Warehouse' : 'Edit Warehouse'}
        size="sm"
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <FormField
            label="Warehouse Name"
            value={form.name}
            onChange={(e) => { setForm((f) => ({ ...f, name: e.target.value })); setFormError('') }}
            placeholder="e.g. Main Warehouse"
            error={formError}
            autoFocus
            required
          />
          <div>
            <label className="block text-xs font-mono font-semibold text-gray-600 mb-1.5 uppercase">
              Address
            </label>
            <textarea
              value={form.address}
              onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
              placeholder="Optional — street, city, postcode"
              rows={2}
              className="block w-full px-3 py-2 border border-gray-300 font-mono text-sm focus:outline-none focus:ring-1 focus:ring-accent-orange resize-none"
            />
          </div>
          <div className="flex flex-col gap-2">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_default}
                onChange={(e) => setForm((f) => ({ ...f, is_default: e.target.checked }))}
                className="accent-accent-orange w-4 h-4"
              />
              <span className="font-mono text-xs font-semibold uppercase">
                Default warehouse (used in POS and new batches)
              </span>
            </label>
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
                className="accent-accent-orange w-4 h-4"
              />
              <span className="font-mono text-xs font-semibold uppercase">Active</span>
            </label>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 border border-gray-300 font-mono text-xs font-bold uppercase hover:bg-surface transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 bg-structural text-white font-mono text-xs font-bold uppercase disabled:opacity-50 hover:bg-gray-800 transition-colors"
            >
              {isSubmitting ? 'Saving...' : modalMode === 'create' ? 'Create' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete / deactivate confirm */}
      <ConfirmDialog
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteOrDeactivate}
        title={hasStock ? 'Deactivate Warehouse' : 'Delete Warehouse'}
        message={
          hasStock
            ? `"${deleteTarget?.name}" has existing stock and cannot be deleted. Deactivate it instead to hide it from new operations?`
            : `Delete "${deleteTarget?.name}"? This cannot be undone.`
        }
        confirmLabel={hasStock ? 'Deactivate' : 'Delete'}
        variant="danger"
      />
    </div>
  )
}

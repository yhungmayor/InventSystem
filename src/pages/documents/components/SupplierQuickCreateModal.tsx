import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import toast from 'react-hot-toast'
import { Modal } from '@/components/common/Modal'
import { documentService, type Supplier } from '@/services/documentService'
import { supplierQuickCreateSchema, type SupplierQuickCreateFormData } from '@/lib/validations'

interface Props {
  open: boolean
  onClose: () => void
  onCreated: (supplier: Supplier) => void
}

export function SupplierQuickCreateModal({ open, onClose, onCreated }: Props) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const { register, handleSubmit, reset, formState: { errors } } = useForm<SupplierQuickCreateFormData>({
    resolver: zodResolver(supplierQuickCreateSchema),
  })

  const onSubmit = async (data: SupplierQuickCreateFormData) => {
    setIsSubmitting(true)
    try {
      const supplier = await documentService.createSupplier({
        name: data.name,
        email: data.email || null,
        phone: data.phone || null,
      })
      toast.success(`Supplier "${supplier.name}" created`)
      onCreated(supplier)
      reset()
      onClose()
    } catch {
      toast.error('Failed to create supplier')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Modal isOpen={open} onClose={onClose} title="Add New Supplier">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label className="font-mono text-xs uppercase tracking-widest text-gray-500 block mb-1">
            Supplier Name *
          </label>
          <input
            {...register('name')}
            className="w-full border-2 border-[#111] font-mono text-sm px-3 py-2 focus:outline-none focus:border-accent-orange"
            placeholder="e.g. Acme Corp"
          />
          {errors.name && (
            <p className="font-mono text-xs text-red-600 mt-1">{errors.name.message}</p>
          )}
        </div>
        <div>
          <label className="font-mono text-xs uppercase tracking-widest text-gray-500 block mb-1">
            Email
          </label>
          <input
            {...register('email')}
            type="email"
            className="w-full border-2 border-[#111] font-mono text-sm px-3 py-2 focus:outline-none focus:border-accent-orange"
            placeholder="orders@acme.com"
          />
          {errors.email && (
            <p className="font-mono text-xs text-red-600 mt-1">{errors.email.message}</p>
          )}
        </div>
        <div>
          <label className="font-mono text-xs uppercase tracking-widest text-gray-500 block mb-1">
            Phone
          </label>
          <input
            {...register('phone')}
            className="w-full border-2 border-[#111] font-mono text-sm px-3 py-2 focus:outline-none focus:border-accent-orange"
            placeholder="+44 1234 567890"
          />
          {errors.phone && (
            <p className="font-mono text-xs text-red-600 mt-1">{errors.phone.message}</p>
          )}
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="border-2 border-[#111] font-mono text-xs uppercase px-4 py-2 hover:bg-gray-100"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="bg-[#111] text-white font-mono text-xs uppercase px-4 py-2 hover:bg-accent-orange disabled:opacity-50"
          >
            {isSubmitting ? 'Creating...' : 'Create Supplier'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

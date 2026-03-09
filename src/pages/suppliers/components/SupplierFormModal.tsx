import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import toast from 'react-hot-toast'
import { Modal } from '@/components/common/Modal'
import { FormField } from '@/components/common/FormField'
import { supplierService, type Supplier } from '@/services/supplierService'
import { supplierSchema, type SupplierFormData } from '@/lib/validations'

interface Props {
  isOpen: boolean
  onClose: () => void
  onSaved: () => void
  supplier?: Supplier | null
}

export function SupplierFormModal({ isOpen, onClose, onSaved, supplier }: Props) {
  const isEdit = !!supplier

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SupplierFormData>({
    resolver: zodResolver(supplierSchema),
    defaultValues: {
      name:           '',
      contact_person: '',
      email:          '',
      phone:          '',
      address:        '',
      notes:          '',
    },
  })

  // Pre-fill form when editing
  useEffect(() => {
    if (isOpen) {
      reset({
        name:           supplier?.name           ?? '',
        contact_person: supplier?.contact_person ?? '',
        email:          supplier?.email          ?? '',
        phone:          supplier?.phone          ?? '',
        address:        supplier?.address        ?? '',
        notes:          supplier?.notes          ?? '',
      })
    }
  }, [isOpen, supplier, reset])

  async function onSubmit(data: SupplierFormData) {
    try {
      if (isEdit && supplier) {
        await supplierService.update(supplier.id, data)
        toast.success('Supplier updated')
      } else {
        await supplierService.create(data)
        toast.success('Supplier created')
      }
      onSaved()
      onClose()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save supplier')
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? 'Edit Supplier' : 'Add Supplier'}
      size="md"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
        {/* Name */}
        <FormField
          label="Supplier Name *"
          error={errors.name?.message}
          placeholder="e.g. Acme Corp"
          {...register('name')}
        />

        {/* Contact Person */}
        <FormField
          label="Contact Person"
          error={errors.contact_person?.message}
          placeholder="e.g. John Smith"
          {...register('contact_person')}
        />

        <div className="grid grid-cols-2 gap-4">
          {/* Email */}
          <FormField
            label="Email"
            type="email"
            error={errors.email?.message}
            placeholder="orders@supplier.com"
            {...register('email')}
          />

          {/* Phone */}
          <FormField
            label="Phone"
            error={errors.phone?.message}
            placeholder="+44 20 1234 5678"
            {...register('phone')}
          />
        </div>

        {/* Address — textarea, must render manually */}
        <div>
          <label className="block text-xs font-mono font-semibold text-gray-600 mb-1.5 uppercase">
            Address
          </label>
          <textarea
            {...register('address')}
            rows={2}
            placeholder="123 Industrial Way, London"
            className="block w-full py-2.5 px-3 bg-white border border-gray-300 font-mono text-sm focus:outline-none focus:ring-1 focus:ring-accent-orange focus:border-accent-orange resize-none"
          />
          {errors.address && (
            <p className="mt-1 text-xs font-mono text-red-600">{errors.address.message}</p>
          )}
        </div>

        {/* Notes — textarea, must render manually */}
        <div>
          <label className="block text-xs font-mono font-semibold text-gray-600 mb-1.5 uppercase">
            Notes
          </label>
          <textarea
            {...register('notes')}
            rows={3}
            placeholder="Payment terms, lead times, special instructions..."
            className="block w-full py-2.5 px-3 bg-white border border-gray-300 font-mono text-sm focus:outline-none focus:ring-1 focus:ring-accent-orange focus:border-accent-orange resize-none"
          />
          {errors.notes && (
            <p className="mt-1 text-xs font-mono text-red-600">{errors.notes.message}</p>
          )}
        </div>

        {/* Footer buttons */}
        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="border-2 border-[#111] font-mono text-xs uppercase px-4 py-2 hover:bg-[#111] hover:text-white transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="bg-[#111] text-white font-mono text-xs uppercase px-4 py-2 hover:bg-accent-orange transition-colors disabled:opacity-50"
          >
            {isSubmitting
              ? 'Saving...'
              : isEdit ? 'Save Changes' : 'Create Supplier'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

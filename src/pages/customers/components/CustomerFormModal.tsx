import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import toast from 'react-hot-toast'
import { Modal } from '@/components/common/Modal'
import { FormField } from '@/components/common/FormField'
import { customerService, type Customer } from '@/services/customerService'
import { customerSchema, type CustomerFormData } from '@/lib/validations'

interface Props {
  isOpen: boolean
  onClose: () => void
  onSaved: (customer: Customer) => void
  customer?: Customer   // if provided → edit mode
}

export function CustomerFormModal({ isOpen, onClose, onSaved, customer }: Props) {
  const isEdit = Boolean(customer)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<CustomerFormData>({
    resolver: zodResolver(customerSchema),
  })

  // Pre-fill or clear the form when the modal opens/changes
  useEffect(() => {
    if (isOpen) {
      reset({
        name: customer?.name ?? '',
        email: customer?.email ?? '',
        phone: customer?.phone ?? '',
        address: customer?.address ?? '',
        notes: customer?.notes ?? '',
      })
    }
  }, [isOpen, customer, reset])

  const onSubmit = async (data: CustomerFormData) => {
    setIsSubmitting(true)
    try {
      let saved: Customer
      if (isEdit && customer) {
        await customerService.update(customer.id, data)
        saved = { ...customer, ...data, email: data.email || null, phone: data.phone || null, address: data.address || null, notes: data.notes || null }
      } else {
        saved = await customerService.create(data)
      }
      toast.success(isEdit ? 'Customer updated' : 'Customer created')
      onSaved(saved)
      onClose()
    } catch (err: any) {
      const msg: string = err?.message ?? 'Failed to save'
      if (msg.includes('email already exists')) {
        setError('email', { message: 'This email is already registered to another customer' })
      } else {
        toast.error(msg)
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? 'Edit Customer' : 'Add Customer'}
      size="md"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {/* Name */}
        <FormField
          label="Customer Name *"
          error={errors.name?.message}
          placeholder="e.g. Alice Smith"
          {...register('name')}
        />

        {/* Email */}
        <FormField
          label="Email"
          type="email"
          error={errors.email?.message}
          placeholder="alice@example.com"
          {...register('email')}
        />

        {/* Phone */}
        <FormField
          label="Phone"
          type="tel"
          error={errors.phone?.message}
          placeholder="+44 7700 900000"
          {...register('phone')}
        />

        {/* Address — textarea, cannot use FormField */}
        <div>
          <label className="block text-xs font-mono font-semibold text-gray-600 mb-1.5 uppercase">
            Address
          </label>
          <textarea
            {...register('address')}
            rows={2}
            placeholder="Street, City, Postcode"
            className="block w-full py-2.5 px-3 bg-white border border-gray-300 font-mono text-sm focus:outline-none focus:ring-1 focus:ring-accent-orange focus:border-accent-orange resize-none"
          />
          {errors.address && (
            <p className="mt-1 text-xs font-mono text-red-600">{errors.address.message}</p>
          )}
        </div>

        {/* Notes — textarea */}
        <div>
          <label className="block text-xs font-mono font-semibold text-gray-600 mb-1.5 uppercase">
            Notes
          </label>
          <textarea
            {...register('notes')}
            rows={2}
            placeholder="Internal notes about this customer..."
            className="block w-full py-2.5 px-3 bg-white border border-gray-300 font-mono text-sm focus:outline-none focus:ring-1 focus:ring-accent-orange focus:border-accent-orange resize-none"
          />
          {errors.notes && (
            <p className="mt-1 text-xs font-mono text-red-600">{errors.notes.message}</p>
          )}
        </div>

        {/* Actions */}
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
            {isSubmitting ? 'Saving...' : 'Save Customer'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

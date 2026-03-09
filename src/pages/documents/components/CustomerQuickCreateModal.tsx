import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import toast from 'react-hot-toast'
import { Modal } from '@/components/common/Modal'
import { FormField } from '@/components/common/FormField'
import { documentService, type Customer } from '@/services/documentService'
import { customerQuickCreateSchema, type CustomerQuickCreateFormData } from '@/lib/validations'

interface Props {
  isOpen: boolean
  onClose: () => void
  onCreated: (customer: Customer) => void
}

export function CustomerQuickCreateModal({ isOpen, onClose, onCreated }: Props) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const { register, handleSubmit, reset, formState: { errors } } = useForm<CustomerQuickCreateFormData>({
    resolver: zodResolver(customerQuickCreateSchema),
  })

  const onSubmit = async (data: CustomerQuickCreateFormData) => {
    setIsSubmitting(true)
    try {
      const customer = await documentService.createCustomer({
        name: data.name,
        email: data.email || null,
        phone: data.phone || null,
      })
      toast.success(`Customer "${customer.name}" created`)
      onCreated(customer)
      reset()
      onClose()
    } catch {
      toast.error('Failed to create customer')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Add New Customer">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          label="Customer Name *"
          error={errors.name?.message}
          placeholder="e.g. Bob Builder"
          {...register('name')}
        />
        <FormField
          label="Email"
          type="email"
          error={errors.email?.message}
          placeholder="bob@example.com"
          {...register('email')}
        />
        <FormField
          label="Phone"
          error={errors.phone?.message}
          placeholder="+44 7700 900000"
          {...register('phone')}
        />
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
            {isSubmitting ? 'Creating...' : 'Create Customer'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

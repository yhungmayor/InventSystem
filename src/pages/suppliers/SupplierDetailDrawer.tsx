import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { X } from 'lucide-react'
import toast from 'react-hot-toast'
import { FormField } from '@/components/common/FormField'
import { supplierService, type Supplier } from '@/services/supplierService'
import { supplierSchema, type SupplierFormData } from '@/lib/validations'
import { formatCurrency, formatDate } from '@/lib/utils'

type Tab = 'profile' | 'orders' | 'batches'

interface PurchaseOrder {
  id: string
  po_number: string
  created_at: string
  status: string
  total: number
  expected_date: string | null
}

interface BatchSupplied {
  id: string
  batch_number: string
  variant_sku: string
  product_name: string
  warehouse_name: string
  quantity_received: number
  quantity_remaining: number
  cost_per_unit: number | null
  received_at: string
  expiry_date: string | null
}

interface Props {
  supplier:  Supplier | null
  isOpen:    boolean
  onClose:   () => void
  onUpdated: () => void
}

const poStatusColors: Record<string, string> = {
  draft:               'bg-gray-100 text-gray-700',
  sent:                'bg-blue-100 text-blue-700',
  partially_received:  'bg-yellow-100 text-yellow-800',
  received:            'bg-green-100 text-green-800',
  cancelled:           'bg-red-100 text-red-700',
}

export function SupplierDetailDrawer({ supplier, isOpen, onClose, onUpdated }: Props) {
  const [activeTab,     setActiveTab]     = useState<Tab>('profile')
  const [orders,        setOrders]        = useState<PurchaseOrder[]>([])
  const [batches,       setBatches]       = useState<BatchSupplied[]>([])
  const [ordersLoaded,  setOrdersLoaded]  = useState(false)
  const [batchesLoaded, setBatchesLoaded] = useState(false)
  const [dataLoading,   setDataLoading]   = useState(false)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SupplierFormData>({
    resolver: zodResolver(supplierSchema),
  })

  // Reset form + tab state when drawer opens with a new supplier
  useEffect(() => {
    if (isOpen && supplier) {
      setActiveTab('profile')
      setOrdersLoaded(false)
      setBatchesLoaded(false)
      setOrders([])
      setBatches([])
      reset({
        name:           supplier.name           ?? '',
        contact_person: supplier.contact_person ?? '',
        email:          supplier.email          ?? '',
        phone:          supplier.phone          ?? '',
        address:        supplier.address        ?? '',
        notes:          supplier.notes          ?? '',
      })
    }
  }, [isOpen, supplier, reset])

  // Lazy-load tab data
  useEffect(() => {
    if (!supplier || !isOpen) return

    if (activeTab === 'orders' && !ordersLoaded) {
      setDataLoading(true)
      supplierService.getPurchaseOrders(supplier.id)
        .then(data => { setOrders(data); setOrdersLoaded(true) })
        .catch(() => toast.error('Failed to load purchase orders'))
        .finally(() => setDataLoading(false))
    }

    if (activeTab === 'batches' && !batchesLoaded) {
      setDataLoading(true)
      supplierService.getBatchesSupplied(supplier.id)
        .then(data => { setBatches(data); setBatchesLoaded(true) })
        .catch(() => toast.error('Failed to load batches'))
        .finally(() => setDataLoading(false))
    }
  }, [activeTab, supplier, isOpen, ordersLoaded, batchesLoaded])

  async function onProfileSubmit(data: SupplierFormData) {
    if (!supplier) return
    try {
      await supplierService.update(supplier.id, data)
      toast.success('Supplier profile updated')
      onUpdated()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save')
    }
  }

  if (!supplier) return null

  return (
    <>
      {/* Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/30 z-30"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Drawer panel — only render when open to hide from tests when closed */}
      {isOpen && (
        <div
          className="fixed right-0 top-0 h-full w-[500px] bg-white border-l-2 border-[#111] z-40 flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-label={`Supplier: ${supplier.name}`}
        >
          {/* Drawer Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b-2 border-[#111] flex-shrink-0">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-gray-500 mb-0.5">
                Supplier Profile
              </p>
              <h2 className="font-heading font-bold text-xl uppercase tracking-tight truncate max-w-[360px]">
                {supplier.name}
              </h2>
            </div>
            <button
              onClick={onClose}
              aria-label="Close"
              className="border-2 border-[#111] p-1.5 hover:bg-[#111] hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Tab bar */}
          <div className="flex border-b-2 border-[#111] flex-shrink-0">
            {(['profile', 'orders', 'batches'] as Tab[]).map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`flex-1 py-2.5 font-mono text-xs uppercase tracking-widest transition-colors ${
                  activeTab === tab
                    ? 'bg-[#111] text-white'
                    : 'hover:bg-surface text-structural-light'
                }`}
              >
                {tab === 'profile'  ? 'Profile'
                 : tab === 'orders' ? 'Purchase Orders'
                 :                    'Batches Supplied'}
              </button>
            ))}
          </div>

          {/* Tab content */}
          <div className="flex-1 overflow-y-auto px-6 py-5">

            {/* ── Profile Tab ──────────────────────────────────────────────── */}
            {activeTab === 'profile' && (
              <form onSubmit={handleSubmit(onProfileSubmit)} className="flex flex-col gap-4">
                <FormField
                  label="Supplier Name *"
                  error={errors.name?.message}
                  {...register('name')}
                />

                <FormField
                  label="Contact Person"
                  error={errors.contact_person?.message}
                  placeholder="e.g. John Smith"
                  {...register('contact_person')}
                />

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    label="Email"
                    type="email"
                    error={errors.email?.message}
                    {...register('email')}
                  />
                  <FormField
                    label="Phone"
                    error={errors.phone?.message}
                    {...register('phone')}
                  />
                </div>

                {/* Address — textarea */}
                <div>
                  <label className="block text-xs font-mono font-semibold text-gray-600 mb-1.5 uppercase">
                    Address
                  </label>
                  <textarea
                    {...register('address')}
                    rows={2}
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
                    rows={3}
                    className="block w-full py-2.5 px-3 bg-white border border-gray-300 font-mono text-sm focus:outline-none focus:ring-1 focus:ring-accent-orange focus:border-accent-orange resize-none"
                  />
                  {errors.notes && (
                    <p className="mt-1 text-xs font-mono text-red-600">{errors.notes.message}</p>
                  )}
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full bg-[#111] text-white font-mono text-xs uppercase py-2.5 hover:bg-accent-orange transition-colors disabled:opacity-50"
                  >
                    {isSubmitting ? 'Saving...' : 'Save Profile'}
                  </button>
                </div>
              </form>
            )}

            {/* ── Purchase Orders Tab ──────────────────────────────────────── */}
            {activeTab === 'orders' && (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between mb-2">
                  <p className="font-mono text-xs uppercase tracking-widest text-gray-500">
                    Purchase Orders
                  </p>
                  <span className="font-mono text-xs text-gray-500">
                    {orders.length} total
                  </span>
                </div>

                {dataLoading && (
                  <p className="font-mono text-xs text-gray-500">Loading...</p>
                )}

                {!dataLoading && orders.length === 0 && (
                  <p className="font-mono text-xs text-gray-400">No purchase orders found.</p>
                )}

                {orders.map(po => (
                  <div key={po.id} className="border-2 border-[#111] p-3 flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-accent-orange">
                        {po.po_number}
                      </span>
                      <span className={`inline-block px-2 py-0.5 font-mono text-xs font-bold uppercase ${poStatusColors[po.status] ?? 'bg-gray-100 text-gray-700'}`}>
                        {po.status.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-gray-500">
                      <span className="font-mono text-xs">{formatDate(po.created_at)}</span>
                      <span className="font-mono text-xs font-bold">{formatCurrency(po.total)}</span>
                    </div>
                    {po.expected_date && (
                      <span className="font-mono text-xs text-gray-400">
                        Expected: {formatDate(po.expected_date)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* ── Batches Supplied Tab ─────────────────────────────────────── */}
            {activeTab === 'batches' && (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between mb-2">
                  <p className="font-mono text-xs uppercase tracking-widest text-gray-500">
                    Batches Supplied
                  </p>
                  <span className="font-mono text-xs text-gray-500">
                    {batches.length} batches
                  </span>
                </div>

                {dataLoading && (
                  <p className="font-mono text-xs text-gray-500">Loading...</p>
                )}

                {!dataLoading && batches.length === 0 && (
                  <p className="font-mono text-xs text-gray-400">No batches supplied yet.</p>
                )}

                {batches.map(b => (
                  <div key={b.id} className="border-2 border-[#111] p-3 flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold">{b.batch_number}</span>
                      <span className="font-mono text-xs text-gray-500">{b.warehouse_name}</span>
                    </div>
                    <span className="font-mono text-xs text-structural-light">{b.product_name}</span>
                    <span className="font-mono text-xs text-gray-400">{b.variant_sku}</span>
                    <div className="flex items-center justify-between text-gray-500 mt-1">
                      <span className="font-mono text-xs">
                        {b.quantity_remaining} / {b.quantity_received} remaining
                      </span>
                      {b.cost_per_unit !== null && (
                        <span className="font-mono text-xs">{formatCurrency(b.cost_per_unit)} / unit</span>
                      )}
                    </div>
                    <div className="flex items-center justify-between text-gray-400 text-xs font-mono">
                      <span>Received {formatDate(b.received_at)}</span>
                      {b.expiry_date ? (
                        <span>Expires {formatDate(b.expiry_date)}</span>
                      ) : (
                        <span>No expiry</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}

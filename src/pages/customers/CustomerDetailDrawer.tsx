import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { X, User, ShoppingCart, Sparkles, FileMinus } from 'lucide-react'
import toast from 'react-hot-toast'
import { FormField } from '@/components/common/FormField'
import {
  customerService,
  type CustomerSummary,
  type CustomerSalesHistory,
  type CustomerCreditNote,
} from '@/services/customerService'
import { customerSchema, type CustomerFormData } from '@/lib/validations'
import { formatCurrency, formatDate } from '@/lib/utils'

type Tab = 'profile' | 'history' | 'ai' | 'creditnotes'

interface Props {
  customer: CustomerSummary | null
  onClose: () => void
  onUpdated: (customer: CustomerSummary) => void
}

const TABS: { id: Tab; label: string; icon: typeof User }[] = [
  { id: 'profile',     label: 'Profile',          icon: User },
  { id: 'history',     label: 'Purchase History',  icon: ShoppingCart },
  { id: 'ai',          label: 'AI',                icon: Sparkles },
  { id: 'creditnotes', label: 'Credit Notes',      icon: FileMinus },
]

const SALE_STATUS_COLORS: Record<string, string> = {
  completed:          'bg-green-100 text-green-800',
  refunded:           'bg-blue-100 text-blue-800',
  partially_refunded: 'bg-yellow-100 text-yellow-800',
  voided:             'bg-red-100 text-red-800',
}

const CN_STATUS_COLORS: Record<string, string> = {
  issued:  'bg-blue-100 text-blue-800',
  applied: 'bg-green-100 text-green-800',
  voided:  'bg-red-100 text-red-800',
}

export function CustomerDetailDrawer({ customer, onClose, onUpdated }: Props) {
  const isOpen = Boolean(customer)
  const [activeTab, setActiveTab] = useState<Tab>('profile')

  // Tab 2 — Purchase History
  const [history, setHistory] = useState<{ sales: CustomerSalesHistory[]; totalSpent: number; orderCount: number } | null>(null)
  const [historyLoading, setHistoryLoading] = useState(false)

  // Tab 4 — Credit Notes
  const [creditNotes, setCreditNotes] = useState<CustomerCreditNote[]>([])
  const [cnLoading, setCnLoading] = useState(false)

  // Profile form
  const [profileSaving, setProfileSaving] = useState(false)
  const { register, handleSubmit, reset, setError, formState: { errors, isDirty } } = useForm<CustomerFormData>({
    resolver: zodResolver(customerSchema),
  })

  // Reset state when the selected customer changes
  useEffect(() => {
    if (customer) {
      setActiveTab('profile')
      reset({
        name: customer.name,
        email: customer.email ?? '',
        phone: customer.phone ?? '',
        address: customer.address ?? '',
        notes: customer.notes ?? '',
      })
      setHistory(null)
      setCreditNotes([])
    }
  }, [customer?.id, reset])

  // Lazy-load tab data
  useEffect(() => {
    if (!customer) return

    if (activeTab === 'history' && !history && !historyLoading) {
      setHistoryLoading(true)
      customerService.getPurchaseHistory(customer.id)
        .then(setHistory)
        .catch(() => toast.error('Failed to load purchase history'))
        .finally(() => setHistoryLoading(false))
    }

    if (activeTab === 'creditnotes' && creditNotes.length === 0 && !cnLoading) {
      setCnLoading(true)
      customerService.getCustomerCreditNotes(customer.id)
        .then(setCreditNotes)
        .catch(() => toast.error('Failed to load credit notes'))
        .finally(() => setCnLoading(false))
    }
  }, [activeTab, customer?.id])

  const handleProfileSave = async (data: CustomerFormData) => {
    if (!customer) return
    setProfileSaving(true)
    try {
      await customerService.update(customer.id, data)
      const updated: CustomerSummary = {
        ...customer,
        name: data.name,
        email: data.email || null,
        phone: data.phone || null,
        address: data.address || null,
        notes: data.notes || null,
      }
      toast.success('Profile updated')
      onUpdated(updated)
    } catch (err: any) {
      const msg: string = err?.message ?? 'Failed to save'
      if (msg.includes('email already exists')) {
        setError('email', { message: 'This email is already registered to another customer' })
      } else {
        toast.error(msg)
      }
    } finally {
      setProfileSaving(false)
    }
  }

  return (
    <>
      {/* Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/20"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Drawer panel */}
      <div
        className={`fixed right-0 top-0 h-full w-[500px] bg-white border-l-2 border-[#111] z-40 flex flex-col transform transition-transform duration-300 ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
        aria-hidden={!isOpen}
      >
        {/* Drawer header */}
        <div className="flex items-center justify-between px-6 py-4 border-b-2 border-[#111] bg-white flex-shrink-0">
          <div>
            <h2 className="font-mono text-lg font-black uppercase tracking-widest">
              {customer?.name ?? '—'}
            </h2>
            <p className="font-mono text-xs text-gray-500">
              {customer?.email ?? 'No email'} · {customer?.is_active ? 'Active' : 'Inactive'}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="border-2 border-[#111] p-1.5 hover:bg-[#111] hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        {/* Stats strip */}
        {customer && (
          <div className="flex border-b-2 border-[#111] bg-gray-50 flex-shrink-0">
            {[
              { label: 'Orders', value: customer.totalOrders ?? '—' },
              { label: 'Total Spent', value: formatCurrency(customer.totalSpent ?? 0) },
              { label: 'Last Purchase', value: customer.lastPurchaseDate ? formatDate(customer.lastPurchaseDate) : '—' },
            ].map(s => (
              <div key={s.label} className="flex-1 px-4 py-3 border-r border-[#111] last:border-r-0">
                <p className="font-mono text-xs uppercase tracking-widest text-gray-500">{s.label}</p>
                <p className="font-mono text-sm font-bold">{s.value}</p>
              </div>
            ))}
          </div>
        )}

        {/* Tabs */}
        <div className="flex border-b-2 border-[#111] flex-shrink-0">
          {TABS.map(tab => (
            <button
              key={tab.id}
              role="tab"
              aria-label={tab.label}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-3 font-mono text-xs uppercase tracking-widest border-r border-[#111] last:border-r-0 transition-colors ${
                activeTab === tab.id
                  ? 'bg-[#111] text-white'
                  : 'hover:bg-gray-100 text-gray-600'
              }`}
            >
              <tab.icon size={12} />
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div className="flex-1 overflow-y-auto p-6">

          {/* ── Tab 1: Profile ── */}
          {activeTab === 'profile' && customer && (
            <form onSubmit={handleSubmit(handleProfileSave)} className="space-y-4">
              <FormField
                label="Customer Name *"
                error={errors.name?.message}
                {...register('name')}
              />
              <FormField
                label="Email"
                type="email"
                error={errors.email?.message}
                {...register('email')}
              />
              <FormField
                label="Phone"
                type="tel"
                error={errors.phone?.message}
                {...register('phone')}
              />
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
                  disabled={profileSaving || !isDirty}
                  className="bg-[#111] text-white font-mono text-xs uppercase px-6 py-2 hover:bg-accent-orange disabled:opacity-50"
                >
                  {profileSaving ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>
          )}

          {/* ── Tab 2: Purchase History ── */}
          {activeTab === 'history' && (
            <div className="space-y-4">
              {historyLoading ? (
                <p className="font-mono text-xs text-gray-400 animate-pulse">Loading...</p>
              ) : history ? (
                <>
                  {/* Summary */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="border-2 border-[#111] p-3">
                      <p className="font-mono text-xs uppercase tracking-widest text-gray-500">Orders</p>
                      <p className="font-mono text-xl font-black">{history.orderCount}</p>
                    </div>
                    <div className="border-2 border-[#111] p-3">
                      <p className="font-mono text-xs uppercase tracking-widest text-gray-500">Total Spent</p>
                      <p className="font-mono text-xl font-black">{formatCurrency(history.totalSpent)}</p>
                    </div>
                  </div>

                  {/* Sales list */}
                  {history.sales.length === 0 ? (
                    <p className="font-mono text-xs text-gray-400 text-center py-8">No purchases found</p>
                  ) : (
                    <div className="space-y-2">
                      {history.sales.map(sale => (
                        <div key={sale.id} className="border border-[#111] p-3 flex items-center justify-between">
                          <div>
                            <Link
                              to={`/dashboard/sales/${sale.id}`}
                              className="font-mono text-xs font-bold text-accent-orange hover:underline"
                            >
                              {sale.invoice_number}
                            </Link>
                            <p className="font-mono text-xs text-gray-500 mt-0.5">
                              {formatDate(sale.created_at)} · {sale.item_count} items
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-mono text-sm font-bold">{formatCurrency(sale.total)}</p>
                            <span className={`inline-block px-1.5 py-0.5 font-mono text-xs font-bold uppercase ${SALE_STATUS_COLORS[sale.status] ?? 'bg-gray-100 text-gray-700'}`}>
                              {sale.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              ) : null}
            </div>
          )}

          {/* ── Tab 3: AI Recommendations (Phase 7 placeholder) ── */}
          {activeTab === 'ai' && (
            <div className="flex flex-col items-center justify-center h-48 text-center">
              <Sparkles size={32} className="text-gray-300 mb-3" />
              <p className="font-mono text-xs uppercase tracking-widest text-gray-400">
                AI Recommendations
              </p>
              <p className="font-mono text-xs text-gray-400 mt-2 max-w-xs">
                Product recommendations for this customer will appear here once Phase 7 (AI Intelligence) is implemented.
              </p>
            </div>
          )}

          {/* ── Tab 4: Credit Notes ── */}
          {activeTab === 'creditnotes' && (
            <div className="space-y-3">
              <div className="flex justify-end">
                <Link
                  to="/dashboard/credit-notes"
                  className="font-mono text-xs uppercase border-2 border-[#111] px-3 py-1.5 hover:bg-[#111] hover:text-white"
                >
                  Issue Credit Note →
                </Link>
              </div>

              {cnLoading ? (
                <p className="font-mono text-xs text-gray-400 animate-pulse">Loading...</p>
              ) : creditNotes.length === 0 ? (
                <p className="font-mono text-xs text-gray-400 text-center py-8">No credit notes for this customer</p>
              ) : (
                creditNotes.map(cn => (
                  <div key={cn.id} className="border border-[#111] p-3 flex items-center justify-between">
                    <div>
                      <p className="font-mono text-xs font-bold text-accent-orange">{cn.cn_number}</p>
                      <p className="font-mono text-xs text-gray-500 mt-0.5 max-w-56 truncate">
                        {cn.reason ?? '—'}
                      </p>
                      <p className="font-mono text-xs text-gray-400">{formatDate(cn.created_at)}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-sm font-bold">{formatCurrency(cn.amount)}</p>
                      <span className={`inline-block px-1.5 py-0.5 font-mono text-xs font-bold uppercase ${CN_STATUS_COLORS[cn.status] ?? 'bg-gray-100'}`}>
                        {cn.status}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

        </div>
      </div>
    </>
  )
}

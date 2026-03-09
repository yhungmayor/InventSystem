import { useState, useEffect } from 'react'
import { Settings, Building2, Receipt, AlertTriangle, Save } from 'lucide-react'
import toast from 'react-hot-toast'

import { FormField } from '@/components/common/FormField'
import { SelectField } from '@/components/common/SelectField'
// ConfirmDialog intentionally removed — inline type-to-confirm used instead
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { useAuthStore } from '@/stores/authStore'
import { settingsService } from '@/services/settingsService'
import { cn } from '@/lib/utils'
import type { TenantSettings } from '@/types'

// ─── CONSTANTS ───────────────────────────────────────────────────────────────

const CURRENCIES = [
  { value: 'GBP', label: 'GBP — British Pound (£)' },
  { value: 'USD', label: 'USD — US Dollar ($)' },
  { value: 'EUR', label: 'EUR — Euro (€)' },
  { value: 'PKR', label: 'PKR — Pakistani Rupee (₨)' },
  { value: 'INR', label: 'INR — Indian Rupee (₹)' },
  { value: 'AED', label: 'AED — UAE Dirham (د.إ)' },
  { value: 'SAR', label: 'SAR — Saudi Riyal (﷼)' },
  { value: 'CAD', label: 'CAD — Canadian Dollar (C$)' },
  { value: 'AUD', label: 'AUD — Australian Dollar (A$)' },
]

const TIMEZONES = [
  { value: 'UTC', label: 'UTC' },
  { value: 'Europe/London', label: 'Europe/London (GMT/BST)' },
  { value: 'Europe/Paris', label: 'Europe/Paris (CET)' },
  { value: 'Europe/Berlin', label: 'Europe/Berlin (CET)' },
  { value: 'America/New_York', label: 'America/New York (EST)' },
  { value: 'America/Chicago', label: 'America/Chicago (CST)' },
  { value: 'America/Los_Angeles', label: 'America/Los Angeles (PST)' },
  { value: 'America/Toronto', label: 'America/Toronto (EST)' },
  { value: 'Asia/Karachi', label: 'Asia/Karachi (PKT)' },
  { value: 'Asia/Kolkata', label: 'Asia/Kolkata (IST)' },
  { value: 'Asia/Dubai', label: 'Asia/Dubai (GST)' },
  { value: 'Asia/Riyadh', label: 'Asia/Riyadh (AST)' },
  { value: 'Australia/Sydney', label: 'Australia/Sydney (AEST)' },
  { value: 'Pacific/Auckland', label: 'Pacific/Auckland (NZST)' },
]

type TabKey = 'business' | 'invoicing' | 'danger'

const TABS: { key: TabKey; label: string; icon: React.ReactNode }[] = [
  { key: 'business', label: 'Business Profile', icon: <Building2 className="w-4 h-4" /> },
  { key: 'invoicing', label: 'POS & Invoicing', icon: <Receipt className="w-4 h-4" /> },
  { key: 'danger', label: 'Danger Zone', icon: <AlertTriangle className="w-4 h-4" /> },
]

// ─── COMPONENT ───────────────────────────────────────────────────────────────

export default function GeneralSettings() {
  const tenant = useAuthStore((s) => s.tenant)
  const profile = useAuthStore((s) => s.profile)
  const refreshProfile = useAuthStore((s) => s.refreshProfile)

  const [activeTab, setActiveTab] = useState<TabKey>('business')

  // ── Business Profile form ─────────────────────────────────────────────────
  const [bizForm, setBizForm] = useState({
    name: '',
    currency: 'GBP',
    timezone: 'UTC',
    logo_url: '',
  })
  const [bizError, setBizError] = useState('')
  const [bizSubmitting, setBizSubmitting] = useState(false)

  // ── POS & Invoicing form ──────────────────────────────────────────────────
  const [invForm, setInvForm] = useState<TenantSettings>({
    tax_rate: 0,
    tax_label: '',
    invoice_prefix: '',
    po_prefix: '',
    quote_prefix: '',
    cn_prefix: '',
    receipt_footer: '',
    address: '',
    phone: '',
    email: '',
    tax_id: '',
  })
  const [invError, setInvError] = useState('')
  const [invSubmitting, setInvSubmitting] = useState(false)

  // ── Profile form ──────────────────────────────────────────────────────────
  const [profileForm, setProfileForm] = useState({
    full_name: '',
    phone: '',
  })
  const [profileSubmitting, setProfileSubmitting] = useState(false)

  // ── Danger zone ───────────────────────────────────────────────────────────
  const [deleteSalesOpen, setDeleteSalesOpen] = useState(false)
  const [deleteProductsOpen, setDeleteProductsOpen] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const [dangerSubmitting, setDangerSubmitting] = useState(false)

  // ── Load tenant data ──────────────────────────────────────────────────────
  useEffect(() => {
    if (tenant) {
      setBizForm({
        name: tenant.name,
        currency: tenant.currency,
        timezone: tenant.timezone,
        logo_url: tenant.logo_url ?? '',
      })
      setInvForm({
        tax_rate: tenant.settings?.tax_rate ?? 0,
        tax_label: tenant.settings?.tax_label ?? '',
        invoice_prefix: tenant.settings?.invoice_prefix ?? '',
        po_prefix: tenant.settings?.po_prefix ?? '',
        quote_prefix: tenant.settings?.quote_prefix ?? '',
        cn_prefix: tenant.settings?.cn_prefix ?? '',
        receipt_footer: tenant.settings?.receipt_footer ?? '',
        address: tenant.settings?.address ?? '',
        phone: tenant.settings?.phone ?? '',
        email: tenant.settings?.email ?? '',
        tax_id: tenant.settings?.tax_id ?? '',
      })
    }
    if (profile) {
      setProfileForm({
        full_name: profile.full_name,
        phone: profile.phone ?? '',
      })
    }
  }, [tenant, profile])

  // ── Save business profile ─────────────────────────────────────────────────
  const handleSaveBusiness = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!tenant) return
    if (!bizForm.name.trim()) { setBizError('Business name is required'); return }

    setBizSubmitting(true)
    setBizError('')
    try {
      await settingsService.updateTenant(tenant.id, {
        name: bizForm.name.trim(),
        currency: bizForm.currency,
        timezone: bizForm.timezone,
        logo_url: bizForm.logo_url.trim() || null,
      })
      // Also persist company contact fields (stored in settings JSONB)
      await settingsService.updateTenantSettings(tenant.id, {
        address: invForm.address?.trim() || '',
        phone: invForm.phone?.trim() || '',
        email: invForm.email?.trim() || '',
        tax_id: invForm.tax_id?.trim() || '',
      })
      await refreshProfile()
      toast.success('Business profile updated')
    } catch (err) {
      setBizError(err instanceof Error ? err.message : 'Save failed')
    } finally {
      setBizSubmitting(false)
    }
  }

  // ── Save my profile ───────────────────────────────────────────────────────
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile) return
    if (!profileForm.full_name.trim()) return

    setProfileSubmitting(true)
    try {
      await settingsService.updateProfile(profile.id, {
        full_name: profileForm.full_name.trim(),
        phone: profileForm.phone.trim() || null,
      })
      await refreshProfile()
      toast.success('Profile updated')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed')
    } finally {
      setProfileSubmitting(false)
    }
  }

  // ── Save POS & invoicing settings ─────────────────────────────────────────
  const handleSaveInvoicing = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!tenant) return

    setInvSubmitting(true)
    setInvError('')
    try {
      await settingsService.updateTenantSettings(tenant.id, invForm)
      await refreshProfile()
      toast.success('POS & invoicing settings updated')
    } catch (err) {
      setInvError(err instanceof Error ? err.message : 'Save failed')
    } finally {
      setInvSubmitting(false)
    }
  }

  // ── Danger zone actions ───────────────────────────────────────────────────
  const handleDeleteSales = async () => {
    setDangerSubmitting(true)
    try {
      await settingsService.deleteAllSalesData()
      toast.success('All sales data deleted')
      setDeleteSalesOpen(false)
      setConfirmText('')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed')
    } finally {
      setDangerSubmitting(false)
    }
  }

  const handleDeleteProducts = async () => {
    setDangerSubmitting(true)
    try {
      await settingsService.deleteAllProducts()
      toast.success('All products deleted')
      setDeleteProductsOpen(false)
      setConfirmText('')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed')
    } finally {
      setDangerSubmitting(false)
    }
  }

  if (!tenant) {
    return (
      <div className="flex items-center justify-center py-24">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  return (
    <div className="max-w-4xl">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <Settings className="w-7 h-7 text-structural" />
        <div>
          <h1 className="font-heading font-bold text-3xl uppercase tracking-tight">Settings</h1>
          <p className="font-sans text-sm text-structural-light mt-1">
            Manage your business profile, invoicing preferences, and account
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b-2 border-structural mb-6">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={cn(
              'flex items-center gap-2 px-4 py-3 font-mono text-xs font-bold uppercase tracking-wider transition-colors border-b-2 -mb-[2px]',
              activeTab === tab.key
                ? 'border-accent-orange text-structural'
                : 'border-transparent text-structural-light hover:text-structural'
            )}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── TAB: Business Profile ────────────────────────────────────────── */}
      {activeTab === 'business' && (
        <div className="space-y-8">
          {/* Business info */}
          <div className="bg-white border-2 border-structural p-6">
            <h2 className="font-heading font-bold text-lg uppercase tracking-tight mb-4">
              Business Information
            </h2>
            <form onSubmit={handleSaveBusiness} className="flex flex-col gap-4">
              <FormField
                label="Business Name"
                value={bizForm.name}
                onChange={(e) => { setBizForm(f => ({ ...f, name: e.target.value })); setBizError('') }}
                placeholder="e.g. My Shop"
                error={bizError}
                required
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <SelectField
                  label="Currency"
                  value={bizForm.currency}
                  onChange={(e) => setBizForm(f => ({ ...f, currency: e.target.value }))}
                  options={CURRENCIES}
                />
                <SelectField
                  label="Timezone"
                  value={bizForm.timezone}
                  onChange={(e) => setBizForm(f => ({ ...f, timezone: e.target.value }))}
                  options={TIMEZONES}
                />
              </div>
              <FormField
                label="Logo URL"
                value={bizForm.logo_url}
                onChange={(e) => setBizForm(f => ({ ...f, logo_url: e.target.value }))}
                placeholder="https://example.com/logo.png"
                type="url"
              />

              {/* Company Contact Details (stored in tenant settings, displayed on invoices) */}
              <div className="border-t border-gray-200 pt-4 mt-2">
                <h3 className="font-mono text-xs font-bold uppercase text-structural-light mb-3">
                  Company Contact Details
                  <span className="font-normal normal-case ml-2">(displayed on invoices)</span>
                </h3>
                <div className="flex flex-col gap-4">
                  <div>
                    <label className="block text-xs font-mono font-semibold text-gray-600 mb-1.5 uppercase">Address</label>
                    <textarea
                      value={invForm.address ?? ''}
                      onChange={(e) => setInvForm(f => ({ ...f, address: e.target.value }))}
                      placeholder="123 Business Street&#10;City, Postcode&#10;Country"
                      rows={3}
                      className="block w-full px-3 py-2 border border-gray-300 font-mono text-sm focus:outline-none focus:ring-1 focus:ring-accent-orange resize-none"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField
                      label="Business Phone"
                      value={invForm.phone ?? ''}
                      onChange={(e) => setInvForm(f => ({ ...f, phone: e.target.value }))}
                      placeholder="+44 20 1234 5678"
                      type="tel"
                    />
                    <FormField
                      label="Business Email"
                      value={invForm.email ?? ''}
                      onChange={(e) => setInvForm(f => ({ ...f, email: e.target.value }))}
                      placeholder="info@company.com"
                      type="email"
                    />
                  </div>
                  <FormField
                    label="VAT / Tax Registration Number"
                    value={invForm.tax_id ?? ''}
                    onChange={(e) => setInvForm(f => ({ ...f, tax_id: e.target.value }))}
                    placeholder="e.g. GB123456789"
                  />
                </div>
              </div>
              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={bizSubmitting}
                  className="flex items-center gap-2 px-4 py-2 bg-structural text-white font-mono text-xs font-bold uppercase disabled:opacity-50 hover:bg-gray-800 transition-colors"
                >
                  <Save className="w-4 h-4" />
                  {bizSubmitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>

          {/* My Profile */}
          <div className="bg-white border-2 border-structural p-6">
            <h2 className="font-heading font-bold text-lg uppercase tracking-tight mb-4">
              My Profile
            </h2>
            <form onSubmit={handleSaveProfile} className="flex flex-col gap-4">
              <FormField
                label="Full Name"
                value={profileForm.full_name}
                onChange={(e) => setProfileForm(f => ({ ...f, full_name: e.target.value }))}
                placeholder="Your full name"
                required
              />
              <FormField
                label="Phone"
                value={profileForm.phone}
                onChange={(e) => setProfileForm(f => ({ ...f, phone: e.target.value }))}
                placeholder="Optional"
                type="tel"
              />
              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={profileSubmitting}
                  className="flex items-center gap-2 px-4 py-2 bg-structural text-white font-mono text-xs font-bold uppercase disabled:opacity-50 hover:bg-gray-800 transition-colors"
                >
                  <Save className="w-4 h-4" />
                  {profileSubmitting ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── TAB: POS & Invoicing ─────────────────────────────────────────── */}
      {activeTab === 'invoicing' && (
        <div className="bg-white border-2 border-structural p-6">
          <h2 className="font-heading font-bold text-lg uppercase tracking-tight mb-4">
            POS & Invoicing Settings
          </h2>
          <form onSubmit={handleSaveInvoicing} className="flex flex-col gap-4">
            {/* Tax */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-mono font-semibold text-gray-600 mb-1.5 uppercase">
                  Tax Rate (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={0.01}
                  value={invForm.tax_rate ?? 0}
                  onChange={(e) => setInvForm(f => ({ ...f, tax_rate: parseFloat(e.target.value) || 0 }))}
                  className="block w-full py-2.5 px-3 bg-white border border-gray-300 text-structural font-mono text-sm focus:outline-none focus:ring-1 focus:ring-accent-orange focus:border-accent-orange transition-colors"
                />
              </div>
              <FormField
                label="Tax Label"
                value={invForm.tax_label ?? ''}
                onChange={(e) => setInvForm(f => ({ ...f, tax_label: e.target.value }))}
                placeholder="e.g. VAT, GST, Sales Tax"
              />
            </div>

            {/* Document prefixes */}
            <div className="border-t border-gray-200 pt-4 mt-2">
              <h3 className="font-mono text-xs font-bold uppercase text-structural-light mb-3">
                Document Number Prefixes
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <FormField
                  label="Invoice Prefix"
                  value={invForm.invoice_prefix ?? ''}
                  onChange={(e) => setInvForm(f => ({ ...f, invoice_prefix: e.target.value }))}
                  placeholder="INV-"
                />
                <FormField
                  label="PO Prefix"
                  value={invForm.po_prefix ?? ''}
                  onChange={(e) => setInvForm(f => ({ ...f, po_prefix: e.target.value }))}
                  placeholder="PO-"
                />
                <FormField
                  label="Quote Prefix"
                  value={invForm.quote_prefix ?? ''}
                  onChange={(e) => setInvForm(f => ({ ...f, quote_prefix: e.target.value }))}
                  placeholder="QT-"
                />
                <FormField
                  label="CN Prefix"
                  value={invForm.cn_prefix ?? ''}
                  onChange={(e) => setInvForm(f => ({ ...f, cn_prefix: e.target.value }))}
                  placeholder="CN-"
                />
              </div>
            </div>

            {/* Receipt footer */}
            <div className="border-t border-gray-200 pt-4 mt-2">
              <label className="block text-xs font-mono font-semibold text-gray-600 mb-1.5 uppercase">
                Receipt Footer Text
              </label>
              <textarea
                value={invForm.receipt_footer ?? ''}
                onChange={(e) => setInvForm(f => ({ ...f, receipt_footer: e.target.value }))}
                placeholder="Thank you for your purchase!"
                rows={3}
                className="block w-full px-3 py-2 border border-gray-300 font-mono text-sm focus:outline-none focus:ring-1 focus:ring-accent-orange resize-none"
              />
            </div>

            {invError && (
              <p className="text-xs font-mono text-red-600">{invError}</p>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={invSubmitting}
                className="flex items-center gap-2 px-4 py-2 bg-structural text-white font-mono text-xs font-bold uppercase disabled:opacity-50 hover:bg-gray-800 transition-colors"
              >
                <Save className="w-4 h-4" />
                {invSubmitting ? 'Saving...' : 'Save Settings'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── TAB: Danger Zone ─────────────────────────────────────────────── */}
      {activeTab === 'danger' && (
        <div className="space-y-6">
          <div className="bg-red-50 border-2 border-red-300 p-6">
            <h2 className="font-heading font-bold text-lg uppercase tracking-tight text-red-800 mb-2">
              Danger Zone
            </h2>
            <p className="font-sans text-sm text-red-700 mb-6">
              These actions are irreversible. All data will be permanently deleted.
            </p>

            <div className="space-y-4">
              {/* Delete Sales */}
              <div className="flex items-center justify-between p-4 bg-white border border-red-200">
                <div>
                  <h3 className="font-mono text-xs font-bold uppercase text-structural">
                    Delete All Sales Data
                  </h3>
                  <p className="font-sans text-xs text-structural-light mt-1">
                    Removes all sales, returns, payments, and related records
                  </p>
                </div>
                <button
                  onClick={() => { setDeleteSalesOpen(true); setConfirmText('') }}
                  className="px-4 py-2 border-2 border-red-300 text-red-600 font-mono text-xs font-bold uppercase hover:bg-red-50 transition-colors whitespace-nowrap"
                >
                  Delete Sales
                </button>
              </div>

              {/* Delete Products */}
              <div className="flex items-center justify-between p-4 bg-white border border-red-200">
                <div>
                  <h3 className="font-mono text-xs font-bold uppercase text-structural">
                    Delete All Products
                  </h3>
                  <p className="font-sans text-xs text-structural-light mt-1">
                    Removes all products, variants, categories, and related records
                  </p>
                </div>
                <button
                  onClick={() => { setDeleteProductsOpen(true); setConfirmText('') }}
                  className="px-4 py-2 border-2 border-red-300 text-red-600 font-mono text-xs font-bold uppercase hover:bg-red-50 transition-colors whitespace-nowrap"
                >
                  Delete Products
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Delete Sales Confirm ─────────────────────────────────────────── */}
      {deleteSalesOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-structural/50 backdrop-blur-sm" onClick={() => setDeleteSalesOpen(false)} />
          <div className="relative w-full max-w-md mx-4 bg-white border-2 border-structural shadow-[8px_8px_0px_#111111] p-6">
            <h2 className="font-heading font-bold text-lg uppercase tracking-tight text-red-600 mb-3">
              Delete All Sales Data
            </h2>
            <p className="font-sans text-sm text-structural mb-4">
              This will permanently delete all sales, returns, and payment records.
              Type <strong className="font-mono">DELETE SALES</strong> to confirm.
            </p>
            <input
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="Type DELETE SALES"
              className="block w-full py-2.5 px-3 bg-white border border-gray-300 text-structural font-mono text-sm focus:outline-none focus:ring-1 focus:ring-red-500 focus:border-red-500 mb-4"
            />
            <div className="flex justify-end gap-3">
              <button
                onClick={() => { setDeleteSalesOpen(false); setConfirmText('') }}
                className="px-4 py-2 border border-gray-300 font-mono text-xs font-bold uppercase hover:bg-surface transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteSales}
                disabled={confirmText !== 'DELETE SALES' || dangerSubmitting}
                className="px-4 py-2 bg-red-600 text-white font-mono text-xs font-bold uppercase disabled:opacity-50 hover:bg-red-700 transition-colors"
              >
                {dangerSubmitting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Delete Products Confirm ──────────────────────────────────────── */}
      {deleteProductsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-structural/50 backdrop-blur-sm" onClick={() => setDeleteProductsOpen(false)} />
          <div className="relative w-full max-w-md mx-4 bg-white border-2 border-structural shadow-[8px_8px_0px_#111111] p-6">
            <h2 className="font-heading font-bold text-lg uppercase tracking-tight text-red-600 mb-3">
              Delete All Products
            </h2>
            <p className="font-sans text-sm text-structural mb-4">
              This will permanently delete all products, variants, and categories.
              Type <strong className="font-mono">DELETE PRODUCTS</strong> to confirm.
            </p>
            <input
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="Type DELETE PRODUCTS"
              className="block w-full py-2.5 px-3 bg-white border border-gray-300 text-structural font-mono text-sm focus:outline-none focus:ring-1 focus:ring-red-500 focus:border-red-500 mb-4"
            />
            <div className="flex justify-end gap-3">
              <button
                onClick={() => { setDeleteProductsOpen(false); setConfirmText('') }}
                className="px-4 py-2 border border-gray-300 font-mono text-xs font-bold uppercase hover:bg-surface transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteProducts}
                disabled={confirmText !== 'DELETE PRODUCTS' || dangerSubmitting}
                className="px-4 py-2 bg-red-600 text-white font-mono text-xs font-bold uppercase disabled:opacity-50 hover:bg-red-700 transition-colors"
              >
                {dangerSubmitting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

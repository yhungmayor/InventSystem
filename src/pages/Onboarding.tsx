import { useState, useEffect } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Building2, Globe, Tag, Loader2 } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { onboardingSchema } from '@/lib/validations'
import type { OnboardingFormValues } from '@/lib/validations'
import { onboardingService } from '@/services/onboardingService'
import { userManagementService } from '@/services/userManagementService'
import { slugify } from '@/lib/utils'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { useUIStore } from '@/stores/uiStore'
import toast from 'react-hot-toast'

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

export default function Onboarding() {
  const navigate = useNavigate()
  const { isAuthenticated, isEmailVerified, profile, session, refreshProfile } = useAuth()
  const setActiveWarehouse = useUIStore((s) => s.setActiveWarehouse)

  const [formData, setFormData] = useState<OnboardingFormValues>({
    businessName: '',
    slug: '',
    currency: 'GBP',
  })
  const [errors, setErrors] = useState<Partial<Record<keyof OnboardingFormValues, string>>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false)
  const [slugAvailable, setSlugAvailable] = useState<boolean | null>(null)
  const [checkingSlug, setCheckingSlug] = useState(false)
  const [isAcceptingInvite, setIsAcceptingInvite] = useState(false)

  // If an invite token was saved at signup, auto-accept it now that email is verified
  useEffect(() => {
    const raw = localStorage.getItem('pending_invite')
    if (!raw || !session?.user?.id) return

    let parsed: { token: string; name: string }
    try { parsed = JSON.parse(raw) } catch { localStorage.removeItem('pending_invite'); return }

    setIsAcceptingInvite(true)
    userManagementService.acceptInvite(parsed.token, session.user.id, parsed.name)
      .then(() => {
        localStorage.removeItem('pending_invite')
        return refreshProfile()
      })
      .then(() => navigate('/dashboard', { replace: true }))
      .catch((err) => {
        console.error('Failed to accept invite:', err)
        localStorage.removeItem('pending_invite')
        setIsAcceptingInvite(false)
        toast.error('Could not join the team. The invite may have expired.')
      })
  }, [session?.user?.id])

  // Guard: must be authenticated and email verified
  if (!isAuthenticated) return <Navigate to="/auth" replace />
  if (!isEmailVerified) return <Navigate to="/verify-email" replace />
  // If already has tenant, go to dashboard
  if (profile?.tenant_id) return <Navigate to="/dashboard" replace />

  // While accepting an invite, show a spinner instead of the onboarding form
  if (isAcceptingInvite) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4">
        <LoadingSpinner size="lg" />
        <p className="font-mono text-sm text-structural-light uppercase tracking-widest">Joining team...</p>
      </div>
    )
  }

  // Auto-generate slug from business name
  const handleBusinessNameChange = (value: string) => {
    setFormData((prev) => ({
      ...prev,
      businessName: value,
      slug: slugManuallyEdited ? prev.slug : slugify(value),
    }))
    if (errors.businessName) setErrors((prev) => ({ ...prev, businessName: undefined }))
  }

  const handleSlugChange = (value: string) => {
    setSlugManuallyEdited(true)
    setFormData((prev) => ({ ...prev, slug: value.toLowerCase().replace(/[^a-z0-9-]/g, '') }))
    setSlugAvailable(null)
    if (errors.slug) setErrors((prev) => ({ ...prev, slug: undefined }))
  }

  const checkSlugAvailability = async () => {
    if (!formData.slug || formData.slug.length < 2) return
    setCheckingSlug(true)
    const available = await onboardingService.isSlugAvailable(formData.slug)
    setSlugAvailable(available)
    setCheckingSlug(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrors({})

    const result = onboardingSchema.safeParse(formData)
    if (!result.success) {
      const fieldErrors: Record<string, string> = {}
      for (const issue of result.error.issues) {
        const field = issue.path[0] as string
        if (!fieldErrors[field]) fieldErrors[field] = issue.message
      }
      setErrors(fieldErrors)
      return
    }

    if (!session?.user) {
      toast.error('Session expired. Please log in again.')
      return
    }

    setIsSubmitting(true)
    try {
      const { warehouseId } = await onboardingService.initializeTenant({
        businessName: result.data.businessName,
        slug: result.data.slug,
        currency: result.data.currency,
        userId: session.user.id,
        fullName: session.user.user_metadata?.full_name || 'User',
      })

      // Set active warehouse to the newly created default
      setActiveWarehouse(warehouseId)

      // Refresh profile so DashboardLayout sees tenant_id
      await refreshProfile()

      toast.success('Operations initialized successfully')
      navigate('/dashboard')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to initialize tenant')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface px-4">
      <div className="bg-white border-2 border-structural shadow-[8px_8px_0px_#111111] p-8 max-w-lg w-full">
        {/* Header */}
        <div className="mb-8">
          <div className="w-16 h-16 bg-structural text-white flex items-center justify-center font-bold text-2xl mb-4">
            I
          </div>
          <h1 className="font-heading font-bold text-2xl uppercase tracking-tight mb-2">
            Initialize Operations
          </h1>
          <p className="font-sans text-sm text-structural-light leading-relaxed">
            Set up your business profile to start managing inventory.
            This creates your workspace with default roles and a main warehouse.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Business Name */}
          <div>
            <label htmlFor="business-name" className="block text-xs font-mono font-semibold text-gray-600 mb-1.5 uppercase">
              Business Name
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Building2 className="h-4 w-4 text-gray-400" />
              </div>
              <input
                id="business-name"
                type="text"
                value={formData.businessName}
                onChange={(e) => handleBusinessNameChange(e.target.value)}
                className={`block w-full pl-10 pr-3 py-2.5 bg-white border text-structural font-mono text-sm placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-accent-orange focus:border-accent-orange transition-colors ${errors.businessName ? 'border-red-500' : 'border-gray-300'}`}
                placeholder="Acme Industries"
              />
            </div>
            {errors.businessName && <p className="mt-1 text-xs font-mono text-red-600">{errors.businessName}</p>}
          </div>

          {/* Slug */}
          <div>
            <label htmlFor="slug" className="block text-xs font-mono font-semibold text-gray-600 mb-1.5 uppercase">
              Workspace Slug
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Tag className="h-4 w-4 text-gray-400" />
              </div>
              <input
                id="slug"
                type="text"
                value={formData.slug}
                onChange={(e) => handleSlugChange(e.target.value)}
                onBlur={checkSlugAvailability}
                className={`block w-full pl-10 pr-10 py-2.5 bg-white border text-structural font-mono text-sm placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-accent-orange focus:border-accent-orange transition-colors ${errors.slug ? 'border-red-500' : 'border-gray-300'}`}
                placeholder="acme-industries"
              />
              {checkingSlug && (
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
                  <Loader2 className="h-4 w-4 text-gray-400 animate-spin" />
                </div>
              )}
              {!checkingSlug && slugAvailable === true && (
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
                  <span className="text-green-600 font-mono text-[10px] font-bold uppercase">Available</span>
                </div>
              )}
              {!checkingSlug && slugAvailable === false && (
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
                  <span className="text-red-600 font-mono text-[10px] font-bold uppercase">Taken</span>
                </div>
              )}
            </div>
            <p className="mt-1 text-[10px] font-mono text-gray-400">
              Unique identifier for your workspace. Only lowercase letters, numbers, and hyphens.
            </p>
            {errors.slug && <p className="mt-1 text-xs font-mono text-red-600">{errors.slug}</p>}
          </div>

          {/* Currency */}
          <div>
            <label htmlFor="currency" className="block text-xs font-mono font-semibold text-gray-600 mb-1.5 uppercase">
              Base Currency
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Globe className="h-4 w-4 text-gray-400" />
              </div>
              <select
                id="currency"
                value={formData.currency}
                onChange={(e) => {
                  setFormData((prev) => ({ ...prev, currency: e.target.value }))
                  if (errors.currency) setErrors((prev) => ({ ...prev, currency: undefined }))
                }}
                className={`block w-full pl-10 pr-3 py-2.5 bg-white border text-structural font-mono text-sm focus:outline-none focus:ring-1 focus:ring-accent-orange focus:border-accent-orange transition-colors ${errors.currency ? 'border-red-500' : 'border-gray-300'}`}
              >
                {CURRENCIES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>
            {errors.currency && <p className="mt-1 text-xs font-mono text-red-600">{errors.currency}</p>}
          </div>

          {/* What gets created */}
          <div className="bg-surface p-4 space-y-2">
            <p className="font-mono text-[10px] font-bold uppercase text-structural-light mb-3">This will create:</p>
            <div className="space-y-1.5 font-mono text-xs text-structural">
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 bg-accent-orange" />
                <span>Your business workspace</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 bg-accent-orange" />
                <span>"Owner" role with full permissions</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 bg-accent-orange" />
                <span>"Cashier" role for POS-only access</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 bg-accent-orange" />
                <span>"Main Store" default warehouse</span>
              </div>
            </div>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={isSubmitting || slugAvailable === false}
            className="w-full flex justify-center items-center gap-2 py-3 px-4 bg-accent-orange text-white font-heading font-bold text-sm uppercase tracking-wider border-2 border-structural shadow-[4px_4px_0px_#111111] hover:-translate-y-0.5 hover:shadow-[6px_6px_0px_#111111] transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none disabled:shadow-[4px_4px_0px_#111111]"
          >
            {isSubmitting && <LoadingSpinner size="sm" className="border-white border-t-transparent" />}
            {isSubmitting ? 'Initializing...' : 'Initialize Operations'}
          </button>
        </form>
      </div>
    </div>
  )
}

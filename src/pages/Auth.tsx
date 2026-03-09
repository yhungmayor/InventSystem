import { useState, useEffect } from 'react'
import { Navigate, useNavigate, Link, useSearchParams } from 'react-router-dom'
import { Lock, FileKey, User, ShieldCheck, Activity, Database, Eye, EyeOff } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { loginSchema, signupSchema, forgotPasswordSchema } from '@/lib/validations'
import type { LoginFormValues } from '@/lib/validations'
import { authService } from '@/services/authService'
import { userManagementService } from '@/services/userManagementService'
import { supabase } from '@/lib/supabase'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import toast from 'react-hot-toast'

type AuthTab = 'login' | 'signup'

export default function Auth() {
  const { isAuthenticated, error, clearError, signupEmail } = useAuth()
  const [activeTab, setActiveTab] = useState<AuthTab>('login')
  const [showForgotPassword, setShowForgotPassword] = useState(false)
  const [searchParams] = useSearchParams()
  const inviteToken = searchParams.get('invite') ?? undefined

  // RULE: Every auth page must redirect if already authenticated.
  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />
  }

  // After signup, redirect to verify-email
  if (signupEmail) {
    return <Navigate to="/verify-email" replace />
  }

  const handleTabChange = (tab: AuthTab) => {
    setActiveTab(tab)
    clearError()
    setShowForgotPassword(false)
  }

  return (
    <div className="min-h-screen pt-16 bg-surface flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto w-full flex flex-col md:flex-row shadow-lg bg-white border border-gray-200 overflow-hidden">

        {/* Info Panel */}
        <div className="w-full md:w-5/12 bg-gray-50 text-structural p-8 flex flex-col justify-between border-r border-gray-100">
          <div>
            <div className="inline-block border border-gray-300 p-1 mb-10 bg-white">
              <div className="font-heading font-bold text-2xl px-3 py-1 tracking-tight text-structural">
                Inventory.AI
              </div>
            </div>

            <h2 className="text-2xl font-heading font-bold mb-3 tracking-tight">System Access</h2>
            <p className="text-gray-500 font-sans text-sm mb-8 leading-relaxed">
              Secure authentication gateway. Access is restricted to authorized personnel only. All login attempts are logged.
            </p>

            <div className="space-y-4 font-mono text-xs font-semibold text-gray-500 mt-8">
              <div className="flex items-center gap-3 border-t border-gray-200 pt-4 cursor-default">
                <ShieldCheck className="w-4 h-4 text-accent-orange" />
                <span>Supabase Auth Ready</span>
              </div>
              <div className="flex items-center gap-3 border-t border-gray-200 pt-4 cursor-default">
                <Activity className="w-4 h-4 text-accent-yellow" />
                <span>Monitoring Active</span>
              </div>
              <div className="flex items-center gap-3 border-t border-gray-200 pt-4 cursor-default">
                <Database className="w-4 h-4 text-structural" />
                <span>Encrypted Ledger</span>
              </div>
            </div>
          </div>

          <div className="mt-12 font-mono text-[10px] text-gray-400 flex justify-between">
            <span>TERMINAL ID: T-849</span>
            <span>STATUS: SECURE</span>
          </div>
        </div>

        {/* Form Panel */}
        <div className="w-full md:w-7/12 bg-white p-8 md:p-12">
          {showForgotPassword ? (
            <ForgotPasswordForm onBack={() => setShowForgotPassword(false)} />
          ) : (
            <>
              {/* Tab Toggle */}
              <div className="flex space-x-6 mb-8 border-b border-gray-200 pb-2">
                <button
                  onClick={() => handleTabChange('login')}
                  className={`pb-2 font-heading font-semibold text-sm tracking-wide transition-colors relative ${activeTab === 'login' ? 'text-structural' : 'text-gray-400 hover:text-structural'}`}
                >
                  System Login
                  {activeTab === 'login' && <span className="absolute bottom-[-1px] left-0 w-full h-0.5 bg-accent-orange" />}
                </button>
                <button
                  onClick={() => handleTabChange('signup')}
                  className={`pb-2 font-heading font-semibold text-sm tracking-wide transition-colors relative ${activeTab === 'signup' ? 'text-structural' : 'text-gray-400 hover:text-structural'}`}
                >
                  Request Access
                  {activeTab === 'signup' && <span className="absolute bottom-[-1px] left-0 w-full h-0.5 bg-accent-orange" />}
                </button>
              </div>

              {/* Error Display */}
              {error && (
                <div className="mb-6 p-3 bg-red-50 border border-red-200 text-red-700 font-mono text-xs">
                  {error}
                </div>
              )}

              {activeTab === 'login' ? (
                <LoginForm
                  onForgotPassword={() => setShowForgotPassword(true)}
                />
              ) : (
                <SignupForm inviteToken={inviteToken} />
              )}
            </>
          )}

          <div className="text-center pt-6">
            <Link to="/" className="font-mono text-[10px] text-gray-400 hover:text-structural transition-colors">
              Return to Command Center
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Login Form ──────────────────────────────────────────────

function LoginForm({ onForgotPassword }: { onForgotPassword: () => void }) {
  const navigate = useNavigate()
  const { login, isSubmitting, error, clearError } = useAuth()
  const [formData, setFormData] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState<Partial<Record<keyof LoginFormValues, string>>>({})
  const [showPassword, setShowPassword] = useState(false)

  const handleChange = (field: keyof LoginFormValues, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }))
    if (error) clearError()
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrors({})

    const result = loginSchema.safeParse(formData)
    if (!result.success) {
      const fieldErrors: Record<string, string> = {}
      for (const issue of result.error.issues) {
        const field = issue.path[0] as string
        if (!fieldErrors[field]) fieldErrors[field] = issue.message
      }
      setErrors(fieldErrors)
      return
    }

    try {
      // login() uses isSubmitting (NEVER isLoading) and updates store directly
      // so navigate() works immediately (see auth guide §4.8)
      await login(result.data.email, result.data.password)
      // Navigate directly to /dashboard — NEVER to / (see auth guide §4.4)
      navigate('/dashboard')
    } catch {
      // Error is handled by the auth store
    }
  }

  return (
    <form className="space-y-5" onSubmit={handleSubmit}>
      <div>
        <label htmlFor="login-email" className="block text-xs font-mono font-semibold text-gray-600 mb-1.5 uppercase">
          Secure Email
        </label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <FileKey className="h-4 w-4 text-gray-400" />
          </div>
          <input
            id="login-email"
            type="email"
            value={formData.email}
            onChange={(e) => handleChange('email', e.target.value)}
            className={`block w-full pl-10 pr-3 py-2.5 bg-white border text-structural font-mono text-sm placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-accent-orange focus:border-accent-orange transition-colors ${errors.email ? 'border-red-500' : 'border-gray-300'}`}
            placeholder="name@organization.com"
            autoComplete="email"
          />
        </div>
        {errors.email && <p className="mt-1 text-xs font-mono text-red-600">{errors.email}</p>}
      </div>

      <div>
        <label htmlFor="login-password" className="block text-xs font-mono font-semibold text-gray-600 mb-1.5 uppercase">
          Passphrase
        </label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Lock className="h-4 w-4 text-gray-400" />
          </div>
          <input
            id="login-password"
            type={showPassword ? 'text' : 'password'}
            value={formData.password}
            onChange={(e) => handleChange('password', e.target.value)}
            className={`block w-full pl-10 pr-10 py-2.5 bg-white border text-structural font-mono text-sm placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-accent-orange focus:border-accent-orange transition-colors ${errors.password ? 'border-red-500' : 'border-gray-300'}`}
            placeholder="••••••••••••"
            autoComplete="current-password"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-structural"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {errors.password && <p className="mt-1 text-xs font-mono text-red-600">{errors.password}</p>}
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onForgotPassword}
          className="font-mono text-[10px] text-gray-400 hover:text-accent-orange transition-colors uppercase"
        >
          Forgot Passphrase?
        </button>
      </div>

      <div className="pt-2">
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full flex justify-center items-center gap-2 py-3 px-4 bg-structural text-white font-heading font-semibold text-sm hover:bg-gray-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSubmitting && <LoadingSpinner size="sm" className="border-white border-t-transparent" />}
          {isSubmitting ? 'Authenticating...' : 'Authenticate Sequence'}
        </button>
      </div>
    </form>
  )
}

// ─── Signup Form ──────────────────────────────────────────────

interface SignupFormProps {
  inviteToken?: string
}

function SignupForm({ inviteToken }: SignupFormProps) {
  const { signup, isSubmitting, error, clearError } = useAuth()
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
  })
  const [errors, setErrors] = useState<Partial<Record<keyof typeof formData, string>>>({})
  const [showPassword, setShowPassword] = useState(false)
  const [inviteInfo, setInviteInfo] = useState<{ email: string; tenantName?: string } | null>(null)

  useEffect(() => {
    if (!inviteToken) return
    userManagementService.getInviteByToken(inviteToken).then(info => {
      if (info) {
        setInviteInfo(info)
        setFormData(f => ({ ...f, email: info.email }))
      }
    })
  }, [inviteToken])

  const handleChange = (field: keyof typeof formData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }))
    if (error) clearError()
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrors({})

    const result = signupSchema.safeParse(formData)
    if (!result.success) {
      const fieldErrors: Record<string, string> = {}
      for (const issue of result.error.issues) {
        const field = issue.path[0] as string
        if (!fieldErrors[field]) fieldErrors[field] = issue.message
      }
      setErrors(fieldErrors)
      return
    }

    try {
      // signup() sets signupEmail in store, which triggers redirect to /verify-email
      // via the Navigate check at the top of the Auth component
      // Save invite token to localStorage BEFORE signup redirects to verify-email.
      // acceptInvite cannot run now (no session until email is confirmed).
      // Onboarding.tsx picks this up after verification and completes the accept.
      if (inviteToken) {
        localStorage.setItem('pending_invite', JSON.stringify({
          token: inviteToken,
          name: result.data.fullName.trim(),
        }))
      }
      await signup(result.data.email, result.data.password, result.data.fullName)
    } catch {
      // Error is handled by the auth store
    }
  }

  return (
    <>
      {inviteInfo && (
        <div className="mb-4 p-3 bg-amber-50 border border-amber-200 font-mono text-xs text-amber-800">
          You've been invited to join <strong>{inviteInfo.tenantName ?? 'a team'}</strong>.
          Sign up below to accept.
        </div>
      )}
    <form className="space-y-5" onSubmit={handleSubmit}>
      <div>
        <label htmlFor="signup-name" className="block text-xs font-mono font-semibold text-gray-600 mb-1.5 uppercase">
          Operator ID
        </label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <User className="h-4 w-4 text-gray-400" />
          </div>
          <input
            id="signup-name"
            type="text"
            value={formData.fullName}
            onChange={(e) => handleChange('fullName', e.target.value)}
            className={`block w-full pl-10 pr-3 py-2.5 bg-white border text-structural font-mono text-sm placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-accent-orange focus:border-accent-orange transition-colors ${errors.fullName ? 'border-red-500' : 'border-gray-300'}`}
            placeholder="ENTER FULL NAME"
            autoComplete="name"
          />
        </div>
        {errors.fullName && <p className="mt-1 text-xs font-mono text-red-600">{errors.fullName}</p>}
      </div>

      <div>
        <label htmlFor="signup-email" className="block text-xs font-mono font-semibold text-gray-600 mb-1.5 uppercase">
          Secure Email
        </label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <FileKey className="h-4 w-4 text-gray-400" />
          </div>
          <input
            id="signup-email"
            type="email"
            value={formData.email}
            onChange={(e) => handleChange('email', e.target.value)}
            className={`block w-full pl-10 pr-3 py-2.5 bg-white border text-structural font-mono text-sm placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-accent-orange focus:border-accent-orange transition-colors ${errors.email ? 'border-red-500' : 'border-gray-300'}`}
            placeholder="name@organization.com"
            autoComplete="email"
          />
        </div>
        {errors.email && <p className="mt-1 text-xs font-mono text-red-600">{errors.email}</p>}
      </div>

      <div>
        <label htmlFor="signup-password" className="block text-xs font-mono font-semibold text-gray-600 mb-1.5 uppercase">
          Passphrase
        </label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Lock className="h-4 w-4 text-gray-400" />
          </div>
          <input
            id="signup-password"
            type={showPassword ? 'text' : 'password'}
            value={formData.password}
            onChange={(e) => handleChange('password', e.target.value)}
            className={`block w-full pl-10 pr-10 py-2.5 bg-white border text-structural font-mono text-sm placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-accent-orange focus:border-accent-orange transition-colors ${errors.password ? 'border-red-500' : 'border-gray-300'}`}
            placeholder="Min 8 chars, 1 uppercase, 1 number"
            autoComplete="new-password"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-structural"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {errors.password && <p className="mt-1 text-xs font-mono text-red-600">{errors.password}</p>}
      </div>

      <div>
        <label htmlFor="signup-confirm" className="block text-xs font-mono font-semibold text-gray-600 mb-1.5 uppercase">
          Confirm Passphrase
        </label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Lock className="h-4 w-4 text-gray-400" />
          </div>
          <input
            id="signup-confirm"
            type={showPassword ? 'text' : 'password'}
            value={formData.confirmPassword}
            onChange={(e) => handleChange('confirmPassword', e.target.value)}
            className={`block w-full pl-10 pr-3 py-2.5 bg-white border text-structural font-mono text-sm placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-accent-orange focus:border-accent-orange transition-colors ${errors.confirmPassword ? 'border-red-500' : 'border-gray-300'}`}
            placeholder="Re-enter passphrase"
            autoComplete="new-password"
          />
        </div>
        {errors.confirmPassword && <p className="mt-1 text-xs font-mono text-red-600">{errors.confirmPassword}</p>}
      </div>

      <div className="pt-2">
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full flex justify-center items-center gap-2 py-3 px-4 bg-structural text-white font-heading font-semibold text-sm hover:bg-gray-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSubmitting && <LoadingSpinner size="sm" className="border-white border-t-transparent" />}
          {isSubmitting ? 'Processing...' : 'Submit Access Request'}
        </button>
      </div>
    </form>
    </>
  )
}

// ─── Forgot Password Form ──────────────────────────────────────

function ForgotPasswordForm({ onBack }: { onBack: () => void }) {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [sent, setSent] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    const result = forgotPasswordSchema.safeParse({ email })
    if (!result.success) {
      setError(result.error.issues[0].message)
      return
    }

    setIsSubmitting(true)
    try {
      await authService.resetPassword(result.data.email)
      setSent(true)
      toast.success('Password reset email sent')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send reset email')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (sent) {
    return (
      <div className="text-center py-8">
        <div className="w-16 h-16 bg-surface mx-auto mb-4 flex items-center justify-center">
          <FileKey className="w-8 h-8 text-accent-orange" />
        </div>
        <h3 className="font-heading font-bold text-lg uppercase mb-2">Reset Link Sent</h3>
        <p className="font-sans text-sm text-structural-light mb-6">
          Check your email for the password reset link. It may take a few minutes.
        </p>
        <button
          onClick={onBack}
          className="font-mono text-xs font-bold uppercase text-accent-orange hover:text-structural transition-colors"
        >
          Back to Login
        </button>
      </div>
    )
  }

  return (
    <div>
      <button
        onClick={onBack}
        className="font-mono text-xs font-bold uppercase text-gray-400 hover:text-structural transition-colors mb-6"
      >
        &larr; Back to Login
      </button>

      <h3 className="font-heading font-bold text-lg uppercase mb-2">Reset Passphrase</h3>
      <p className="font-sans text-sm text-structural-light mb-6">
        Enter your email and we'll send you a reset link.
      </p>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 font-mono text-xs">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label htmlFor="reset-email" className="block text-xs font-mono font-semibold text-gray-600 mb-1.5 uppercase">
            Secure Email
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <FileKey className="h-4 w-4 text-gray-400" />
            </div>
            <input
              id="reset-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="block w-full pl-10 pr-3 py-2.5 bg-white border border-gray-300 text-structural font-mono text-sm placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-accent-orange focus:border-accent-orange transition-colors"
              placeholder="name@organization.com"
              autoComplete="email"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full flex justify-center items-center gap-2 py-3 px-4 bg-structural text-white font-heading font-semibold text-sm hover:bg-gray-800 transition-colors disabled:opacity-50"
        >
          {isSubmitting && <LoadingSpinner size="sm" className="border-white border-t-transparent" />}
          {isSubmitting ? 'Sending...' : 'Send Reset Link'}
        </button>
      </form>
    </div>
  )
}

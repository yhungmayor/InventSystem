import { useState, useEffect } from 'react'
import { Navigate, Link } from 'react-router-dom'
import { Mail, RefreshCw, ArrowLeft } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { authService } from '@/services/authService'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import toast from 'react-hot-toast'

const RESEND_COOLDOWN_SECONDS = 60

export default function VerifyEmail() {
  const { signupEmail, isAuthenticated, isEmailVerified } = useAuth()
  const [isResending, setIsResending] = useState(false)
  const [cooldown, setCooldown] = useState(0)

  // Countdown timer for resend cooldown
  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setInterval(() => {
      setCooldown((prev) => prev - 1)
    }, 1000)
    return () => clearInterval(timer)
  }, [cooldown])

  // If already verified, proceed to onboarding
  if (isAuthenticated && isEmailVerified) {
    return <Navigate to="/onboarding" replace />
  }

  // If no signup email in store and not authenticated, redirect to auth
  if (!signupEmail && !isAuthenticated) {
    return <Navigate to="/auth" replace />
  }

  const displayEmail = signupEmail || 'your email'

  const handleResend = async () => {
    if (cooldown > 0 || isResending || !signupEmail) return

    setIsResending(true)
    try {
      await authService.resendVerification(signupEmail)
      setCooldown(RESEND_COOLDOWN_SECONDS)
      toast.success('Verification email resent')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to resend verification email')
    } finally {
      setIsResending(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface px-4">
      <div className="bg-white border-2 border-structural shadow-[8px_8px_0px_#111111] p-8 max-w-md w-full">
        {/* Icon */}
        <div className="w-20 h-20 bg-surface mx-auto mb-6 flex items-center justify-center border-2 border-structural">
          <Mail className="w-10 h-10 text-accent-orange" />
        </div>

        {/* Title */}
        <h1 className="font-heading font-bold text-2xl uppercase tracking-tight text-center mb-2">
          Verification Dispatched
        </h1>

        <p className="font-sans text-sm text-structural-light text-center mb-6 leading-relaxed">
          We've sent a verification link to{' '}
          <span className="font-mono text-xs font-bold text-structural">{displayEmail}</span>.
          Click the link in the email to activate your account.
        </p>

        {/* Status indicator */}
        <div className="bg-surface p-4 mb-6">
          <div className="flex items-center gap-3 font-mono text-xs">
            <div className="w-2 h-2 bg-accent-yellow rounded-full animate-pulse" />
            <span className="font-semibold uppercase text-structural-light">
              Awaiting verification...
            </span>
          </div>
        </div>

        {/* Resend button */}
        <button
          onClick={handleResend}
          disabled={cooldown > 0 || isResending}
          className="w-full flex justify-center items-center gap-2 py-3 px-4 bg-structural text-white font-heading font-semibold text-sm hover:bg-gray-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed mb-4"
        >
          {isResending ? (
            <LoadingSpinner size="sm" className="border-white border-t-transparent" />
          ) : (
            <RefreshCw className="w-4 h-4" />
          )}
          {isResending
            ? 'Sending...'
            : cooldown > 0
              ? `Resend available in ${cooldown}s`
              : 'Resend Verification Email'}
        </button>

        {/* Help text */}
        <p className="font-sans text-xs text-structural-light text-center mb-6">
          Don't see the email? Check your spam folder. The link expires in 24 hours.
        </p>

        {/* Back to login */}
        <Link
          to="/auth"
          className="flex items-center justify-center gap-2 font-mono text-xs font-bold uppercase text-structural-light hover:text-structural transition-colors"
        >
          <ArrowLeft className="w-3 h-3" />
          Back to Login
        </Link>
      </div>
    </div>
  )
}

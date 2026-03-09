import { useEffect, useRef, useCallback, type ReactNode } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/authStore'
import { resetAllStores } from '@/lib/resetStores'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { authService } from '@/services/authService'

const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000 // 30 minutes
const ACTIVITY_THROTTLE_MS = 30_000           // 30 seconds

interface AuthProviderProps {
  children: ReactNode
}

/**
 * AuthProvider responsibilities:
 *   1. Subscribe to onAuthStateChange (INITIAL_SESSION handles first load)
 *   2. Reset all stores on SIGNED_OUT
 *   3. Handle tab visibility for token refresh
 *   4. Implement inactivity timeout
 *   5. Gate app render on initial auth resolution
 *
 * RULES (violating any of these causes bugs — see auth guide):
 *   - The onAuthStateChange callback MUST be synchronous
 *   - Async work MUST be dispatched via setTimeout
 *   - No separate getSession() or initialize() call
 *   - BrowserRouter MUST be a child (inside the loading gate)
 */
export function AuthProvider({ children }: AuthProviderProps) {
  const isLoading = useAuthStore((s) => s.isLoading)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const handleAuthEvent = useAuthStore((s) => s.handleAuthEvent)

  // ── 1. Auth state subscription (single source of truth) ────────
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      // ---- SYNC ZONE — no awaits, no Supabase calls ----
      if (event === 'SIGNED_OUT') {
        // Preserve any error set before sign-out (e.g. deactivated account message)
        // so it survives the store reset and remains visible to the user.
        const errorBeforeReset = useAuthStore.getState().error
        resetAllStores()
        if (errorBeforeReset) {
          useAuthStore.setState({ error: errorBeforeReset })
        }
        return
      }
      // Dispatch async work outside the callback
      setTimeout(() => {
        handleAuthEvent(event, session)
      }, 0)
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [handleAuthEvent])

  // ── 2. Tab visibility → token refresh ──────────────────────────
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        supabase.auth.startAutoRefresh()
      } else {
        supabase.auth.stopAutoRefresh()
      }
    }

    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [])

  // ── 3. Inactivity timeout ──────────────────────────────────────
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastActivityRef = useRef<number>(0)

  const onTimeout = useCallback(async () => {
    const { session } = useAuthStore.getState()
    if (!session) return
    try {
      await authService.logout()
    } catch {
      resetAllStores()
      useAuthStore.setState({
        session: null,
        profile: null,
        isLoading: false,
        isSubmitting: false,
        isAuthenticated: false,
        isEmailVerified: false,
        userPermissions: [],
      })
    }
  }, [])

  const resetTimer = useCallback(() => {
    const now = Date.now()
    if (now - lastActivityRef.current < ACTIVITY_THROTTLE_MS) return
    lastActivityRef.current = now
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(onTimeout, INACTIVITY_TIMEOUT_MS)
  }, [onTimeout])

  useEffect(() => {
    if (!isAuthenticated) {
      if (timerRef.current) {
        clearTimeout(timerRef.current)
        timerRef.current = null
      }
      return
    }

    timerRef.current = setTimeout(onTimeout, INACTIVITY_TIMEOUT_MS)

    const events: (keyof WindowEventMap)[] = [
      'mousemove', 'keydown', 'touchstart', 'click', 'scroll',
    ]
    for (const evt of events) {
      window.addEventListener(evt, resetTimer, { passive: true })
    }

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
      for (const evt of events) {
        window.removeEventListener(evt, resetTimer)
      }
    }
  }, [isAuthenticated, resetTimer, onTimeout])

  // ── 4. Gate app render on initial auth resolution ──────────────
  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <div className="flex flex-col items-center gap-4">
          <LoadingSpinner size="lg" />
          <span className="font-mono text-xs font-bold uppercase tracking-widest text-structural-light">
            Initializing System
          </span>
        </div>
      </div>
    )
  }

  return <>{children}</>
}

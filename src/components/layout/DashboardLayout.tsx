import { Outlet, Navigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'
import { useRealtimeInventory } from '@/hooks/useRealtimeInventory'
import { useRealtimeDashboard } from '@/hooks/useRealtimeDashboard'

/**
 * Dashboard layout with auth gating.
 *
 * Gate order (from auth guide):
 * 1. isLoading → spinner (initial boot only)
 * 2. !isAuthenticated → /auth
 * 3. !isEmailVerified → /verify-email
 * 4. !profile?.tenant_id → /onboarding
 * 5. render layout
 */
export default function DashboardLayout() {
  const { isAuthenticated, isEmailVerified, profile, isLoading } = useAuth()

  useRealtimeInventory()
  useRealtimeDashboard()

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  if (!isAuthenticated) return <Navigate to="/auth" replace />
  if (!isEmailVerified) return <Navigate to="/verify-email" replace />
  if (!profile?.tenant_id) return <Navigate to="/onboarding" replace />

  return (
    <div className="flex min-h-screen bg-surface" style={{ fontFamily: "'Roboto', ui-sans-serif, system-ui, sans-serif" }}>
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar />
        <main className="flex-1 p-6 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

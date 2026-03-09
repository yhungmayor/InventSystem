import { useState } from 'react'
import { Menu, ChevronDown, LogOut, Settings, User } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { useUIStore } from '@/stores/uiStore'
import { usePermissions } from '@/hooks/usePermissions'

export function TopBar() {
  const { profile, logout, isSubmitting } = useAuth()
  const toggleSidebar = useUIStore((s) => s.toggleSidebar)
  const navigate = useNavigate()
  const { hasPermission } = usePermissions()
  const [userMenuOpen, setUserMenuOpen] = useState(false)

  const handleLogout = async () => {
    try {
      await logout()
      navigate('/auth')
    } catch {
      // Error handled by auth store
    }
  }

  return (
    <header className="h-16 bg-white border-b-2 border-structural flex items-center justify-between px-4 lg:px-6 sticky top-0 z-40">
      {/* Left: Sidebar toggle */}
      <div className="flex items-center gap-4">
        <button
          onClick={toggleSidebar}
          className="lg:hidden p-2 text-structural hover:bg-surface transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>
      </div>

      {/* Right: User menu */}
      <div className="flex items-center gap-4">
        {/* User dropdown */}
        <div className="relative">
          <button
            onClick={() => setUserMenuOpen(!userMenuOpen)}
            className="flex items-center gap-2 px-3 py-2 hover:bg-surface transition-colors"
          >
            <div className="w-8 h-8 bg-structural text-white flex items-center justify-center font-heading font-bold text-sm">
              {profile?.full_name?.charAt(0).toUpperCase() || 'U'}
            </div>
            <span className="hidden sm:block font-mono text-xs font-semibold uppercase">
              {profile?.full_name || 'User'}
            </span>
            <ChevronDown className="w-4 h-4 text-structural-light" />
          </button>

          {userMenuOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setUserMenuOpen(false)} />
              <div className="absolute right-0 top-full mt-1 w-56 bg-white border-2 border-structural shadow-[4px_4px_0px_#111111] z-20">
                <div className="px-4 py-3 border-b border-gray-200">
                  <p className="font-mono text-xs font-bold uppercase">{profile?.full_name}</p>
                  <p className="font-mono text-[10px] text-structural-light uppercase mt-1">
                    {profile?.role_id ? 'Team Member' : 'Owner'}
                  </p>
                </div>
                <div className="py-1">
                  {hasPermission('admin.manage_settings') && (
                    <Link
                      to="/dashboard/settings"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-3 px-4 py-2 font-mono text-xs font-semibold uppercase hover:bg-surface transition-colors"
                    >
                      <Settings className="w-4 h-4" />
                      Settings
                    </Link>
                  )}
                  {hasPermission('admin.manage_users') && (
                    <Link
                      to="/dashboard/settings/users"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-3 px-4 py-2 font-mono text-xs font-semibold uppercase hover:bg-surface transition-colors"
                    >
                      <User className="w-4 h-4" />
                      Users
                    </Link>
                  )}
                  <button
                    onClick={handleLogout}
                    disabled={isSubmitting}
                    className="flex items-center gap-3 px-4 py-2 w-full text-left font-mono text-xs font-semibold uppercase hover:bg-surface transition-colors text-red-600 disabled:opacity-50"
                  >
                    <LogOut className="w-4 h-4" />
                    {isSubmitting ? 'Logging out...' : 'Logout'}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  )
}

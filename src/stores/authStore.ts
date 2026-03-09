import { create } from 'zustand'
import type { AuthChangeEvent, Session } from '@supabase/supabase-js'
import type { Profile, Tenant } from '@/types'
import { authService } from '@/services/authService'
import { permissionService } from '@/services/permissionService'
import { supabase } from '@/lib/supabase'

interface AuthState {
  session: Session | null
  profile: Profile | null
  tenant: Tenant | null
  /** TRUE only during initial boot (INITIAL_SESSION). Gates entire app. */
  isLoading: boolean
  /** TRUE during login/signup/logout API calls. Gates form buttons only. */
  isSubmitting: boolean
  error: string | null
  signupEmail: string | null
  userPermissions: string[]

  // Derived flags
  isAuthenticated: boolean
  isEmailVerified: boolean

  // Actions
  handleAuthEvent: (event: AuthChangeEvent, session: Session | null) => Promise<void>
  login: (email: string, password: string) => Promise<void>
  signup: (email: string, password: string, fullName: string) => Promise<void>
  logout: () => Promise<void>
  refreshProfile: () => Promise<void>
  setPermissions: (permissions: string[]) => void
  clearError: () => void
  reset: () => void
}

function deriveFlags(session: Session | null) {
  return {
    isAuthenticated: !!session,
    isEmailVerified: !!session?.user.email_confirmed_at,
  }
}

const initialState = {
  session: null as Session | null,
  profile: null as Profile | null,
  tenant: null as Tenant | null,
  isLoading: true,
  isSubmitting: false,
  error: null as string | null,
  signupEmail: null as string | null,
  userPermissions: [] as string[],
  isAuthenticated: false,
  isEmailVerified: false,
}

export const useAuthStore = create<AuthState>()((set, get) => ({
  ...initialState,

  /**
   * Called by AuthProvider via setTimeout (never directly in onAuthStateChange callback).
   * This is the ONLY place that resolves isLoading from true to false.
   */
  handleAuthEvent: async (_event: AuthChangeEvent, newSession: Session | null) => {
    let newProfile: Profile | null = null
    let newTenant: Tenant | null = null
    let permissions: string[] = []
    if (newSession?.user) {
      try {
        newProfile = await authService.getProfile(newSession.user.id)
        // Deactivated users are force-signed out immediately
        if (newProfile && newProfile.is_active === false) {
          await supabase.auth.signOut()
          set({ ...initialState, isLoading: false, error: 'Your account has been deactivated. Contact your administrator.' })
          return
        }
        if (newProfile?.role_id) {
          permissions = await permissionService.getPermissionsByRoleId(newProfile.role_id)
        }
        if (newProfile?.tenant_id) {
          newTenant = await authService.getTenant(newProfile.tenant_id)
        }
      } catch {
        // Profile may not exist yet (first load after signup).
        // If the session was invalidated (e.g. deactivated user), abort to
        // avoid briefly setting isAuthenticated:true with a stale session.
        const { data } = await supabase.auth.getSession()
        if (!data.session) return
      }
    }
    set({
      session: newSession,
      profile: newProfile,
      tenant: newTenant,
      isLoading: false,
      userPermissions: permissions,
      ...deriveFlags(newSession),
    })
  },

  /**
   * Login: uses isSubmitting (NEVER isLoading).
   * Updates store directly from response so navigate() works immediately.
   */
  login: async (email, password) => {
    set({ isSubmitting: true, error: null })
    try {
      const data = await authService.login(email, password)
      const session = data.session
      let profile: Profile | null = null
      let tenant: Tenant | null = null
      let permissions: string[] = []
      if (session?.user) {
        try {
          profile = await authService.getProfile(session.user.id)
          if (profile && profile.is_active === false) {
            throw new Error('Your account has been deactivated. Contact your administrator.')
          }
          if (profile?.role_id) {
            permissions = await permissionService.getPermissionsByRoleId(profile.role_id)
          }
          if (profile?.tenant_id) {
            tenant = await authService.getTenant(profile.tenant_id)
          }
        } catch (innerError) {
          // Re-throw deactivation errors so the outer catch can display them.
          // Ignore profile-not-found (expected on first load after signup).
          if (innerError instanceof Error && innerError.message.includes('deactivated')) {
            throw innerError
          }
        }
      }
      set({
        session,
        profile,
        tenant,
        isSubmitting: false,
        isLoading: false,
        userPermissions: permissions,
        ...deriveFlags(session),
      })
    } catch (error) {
      set({
        isSubmitting: false,
        error: error instanceof Error ? error.message : 'Login failed',
      })
      throw error
    }
  },

  signup: async (email, password, fullName) => {
    set({ isSubmitting: true, error: null })
    try {
      await authService.signup(email, password, fullName)
      set({ isSubmitting: false, signupEmail: email })
    } catch (error) {
      set({
        isSubmitting: false,
        error: error instanceof Error ? error.message : 'Signup failed',
      })
      throw error
    }
  },

  logout: async () => {
    set({ isSubmitting: true, error: null })
    try {
      await authService.logout()
      set({
        session: null,
        profile: null,
        tenant: null,
        isSubmitting: false,
        isLoading: false,
        userPermissions: [],
        ...deriveFlags(null),
      })
    } catch (error) {
      set({
        isSubmitting: false,
        error: error instanceof Error ? error.message : 'Logout failed',
      })
      throw error
    }
  },

  refreshProfile: async () => {
    const { session } = get()
    if (!session?.user) return
    try {
      const profile = await authService.getProfile(session.user.id)
      let permissions: string[] = []
      let tenant: Tenant | null = null
      if (profile?.role_id) {
        permissions = await permissionService.getPermissionsByRoleId(profile.role_id)
      }
      if (profile?.tenant_id) {
        tenant = await authService.getTenant(profile.tenant_id)
      }
      set({ profile, tenant, userPermissions: permissions, ...deriveFlags(session) })
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to refresh profile',
      })
    }
  },

  setPermissions: (permissions) => set({ userPermissions: permissions }),
  reset: () => set({ ...initialState, isLoading: false, isSubmitting: false }),
  clearError: () => set({ error: null }),
}))

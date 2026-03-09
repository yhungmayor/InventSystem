import { useAuthStore } from '@/stores/authStore'

export const useAuth = () => {
  const store = useAuthStore()

  return {
    // State
    session: store.session,
    profile: store.profile,
    isLoading: store.isLoading,
    isSubmitting: store.isSubmitting,
    error: store.error,
    signupEmail: store.signupEmail,

    // Derived flags
    isAuthenticated: store.isAuthenticated,
    isEmailVerified: store.isEmailVerified,

    // Actions
    login: store.login,
    signup: store.signup,
    logout: store.logout,
    refreshProfile: store.refreshProfile,
    clearError: store.clearError,
    reset: store.reset,
    handleAuthEvent: store.handleAuthEvent,
  }
}

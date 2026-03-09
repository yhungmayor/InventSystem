import { useAuthStore } from '@/stores/authStore'
import { useUIStore } from '@/stores/uiStore'
import { useDashboardStore } from '@/stores/dashboardStore'
import { useProductStore } from '@/stores/productStore'
import { useInventoryStore } from '@/stores/inventoryStore'
import { useSalesStore } from '@/stores/salesStore'

/**
 * Reset every Zustand store to initial state.
 * Called on SIGNED_OUT so no stale data leaks between sessions.
 *
 * IMPORTANT: Always set isLoading: false in each reset to prevent
 * stores from being stuck in loading state after logout.
 *
 * As new stores are added in later phases, add their reset calls here.
 */
export function resetAllStores() {
  useAuthStore.getState().reset()
  useUIStore.getState().reset()
  useDashboardStore.getState().reset()
  useProductStore.getState().reset()
  useInventoryStore.getState().reset()
  useSalesStore.getState().reset()
}

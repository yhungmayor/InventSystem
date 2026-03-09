import { create } from 'zustand'

interface UIState {
  sidebarCollapsed: boolean
  activeWarehouseId: string | null

  toggleSidebar: () => void
  setSidebarCollapsed: (collapsed: boolean) => void
  setActiveWarehouse: (warehouseId: string) => void

  reset: () => void
}

const initialState = {
  sidebarCollapsed: false,
  activeWarehouseId: null as string | null,
}

export const useUIStore = create<UIState>()((set) => ({
  ...initialState,

  toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
  setActiveWarehouse: (warehouseId) => set({ activeWarehouseId: warehouseId }),

  reset: () => set({ ...initialState }),
}))

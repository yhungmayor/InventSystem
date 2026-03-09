import { create } from 'zustand'

// These interfaces are kept for backward compatibility with dashboardService legacy methods.
export interface KPIData {
  todaysRevenue: number
  todaysSalesCount: number
  totalProducts: number
  lowStockCount: number
  expiringSoonCount: number
  activeCustomers: number
  pendingPOs: number
  aiRiskAlerts: number
}

export interface RevenueDataPoint {
  date: string
  revenue: number
}

export interface TopProductData {
  name: string
  unitsSold: number
}

export interface RecentActivity {
  id: string
  action: string
  entityType: string
  entityId: string | null
  userName: string
  createdAt: string
}

// UI-only state — server data is managed by TanStack Query via useDashboardData hook.
interface DashboardState {
  revenuePeriod: '7d' | '30d'
  setRevenuePeriod: (period: '7d' | '30d') => void
}

export const useDashboardStore = create<DashboardState>()((set) => ({
  revenuePeriod: '7d',
  setRevenuePeriod: (period) => set({ revenuePeriod: period }),
}))

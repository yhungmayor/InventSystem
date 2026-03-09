import { create } from 'zustand'

export interface ProductFilters {
  search: string
  categoryId: string | null
  isActive: boolean | null
  sortBy: string
  sortDesc: boolean
  page: number
  pageSize: number
}

interface ProductState {
  filters: ProductFilters

  // Filter actions (each resets page to 0)
  setSearch: (search: string) => void
  setCategoryFilter: (categoryId: string | null) => void
  setActiveFilter: (isActive: boolean | null) => void
  setSort: (sortBy: string, sortDesc: boolean) => void
  setPage: (page: number) => void
  setPageSize: (pageSize: number) => void
  resetFilters: () => void

  reset: () => void
}

export const defaultFilters: ProductFilters = {
  search: '',
  categoryId: null,
  isActive: null,
  sortBy: 'created_at',
  sortDesc: true,
  page: 0,
  pageSize: 25,
}

const initialState = {
  filters: { ...defaultFilters },
}

export const useProductStore = create<ProductState>()((set) => ({
  ...initialState,

  setSearch: (search) => {
    set((state) => ({
      filters: { ...state.filters, search, page: 0 },
    }))
  },

  setCategoryFilter: (categoryId) => {
    set((state) => ({
      filters: { ...state.filters, categoryId, page: 0 },
    }))
  },

  setActiveFilter: (isActive) => {
    set((state) => ({
      filters: { ...state.filters, isActive, page: 0 },
    }))
  },

  setSort: (sortBy, sortDesc) => {
    set((state) => ({
      filters: { ...state.filters, sortBy, sortDesc, page: 0 },
    }))
  },

  setPage: (page) => {
    set((state) => ({
      filters: { ...state.filters, page },
    }))
  },

  setPageSize: (pageSize) => {
    set((state) => ({
      filters: { ...state.filters, pageSize, page: 0 },
    }))
  },

  resetFilters: () => {
    set({ filters: { ...defaultFilters } })
  },

  reset: () => set({ ...initialState, filters: { ...defaultFilters } }),
}))

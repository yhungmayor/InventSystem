export const queryKeys = {
  products: {
    all: (tenantId: string) => ['products', tenantId] as const,
    lists: (tenantId: string) => ['products', tenantId, 'list'] as const,
    list: (tenantId: string, filters: object) => ['products', tenantId, 'list', filters] as const,
    detail: (tenantId: string, id: string) => ['products', tenantId, 'detail', id] as const,
  },
  inventory: {
    all: (tenantId: string) => ['inventory', tenantId] as const,
    levels: (tenantId: string, filters: object) => ['inventory', tenantId, 'levels', filters] as const,
    batches: (tenantId: string, filters: object) => ['inventory', tenantId, 'batches', filters] as const,
    movements: (tenantId: string, filters: object) => ['inventory', tenantId, 'movements', filters] as const,
  },
  dashboard: {
    all: (tenantId: string) => ['dashboard', tenantId] as const,
    kpis: (tenantId: string, warehouseId: string | null, period: string) =>
      ['dashboard', tenantId, warehouseId, period] as const,
  },
  sales: {
    all: (tenantId: string) => ['sales', tenantId] as const,
    list: (tenantId: string, filters: object) => ['sales', tenantId, 'list', filters] as const,
    detail: (tenantId: string, id: string) => ['sales', tenantId, 'detail', id] as const,
  },
  customers: {
    all: (tenantId: string) => ['customers', tenantId] as const,
    list: (tenantId: string, filters: object) => ['customers', tenantId, 'list', filters] as const,
    detail: (tenantId: string, id: string) => ['customers', tenantId, 'detail', id] as const,
  },
  suppliers: {
    all: (tenantId: string) => ['suppliers', tenantId] as const,
    list: (tenantId: string, filters: object) => ['suppliers', tenantId, 'list', filters] as const,
  },
  warehouses: (tenantId: string) => ['warehouses', tenantId] as const,
  categories: (tenantId: string) => ['categories', tenantId] as const,
}

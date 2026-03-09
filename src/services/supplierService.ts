import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/authStore'
import { logAudit } from '@/lib/auditLog'
import type { SupplierFormData } from '@/lib/validations'

// ─── TYPES ────────────────────────────────────────────────────────────────────

export interface Supplier {
  id: string
  name: string
  contact_person: string | null
  email: string | null
  phone: string | null
  address: string | null
  notes: string | null
  is_active: boolean
  created_at: string
  // Computed from getBatchPOStats — merged in getList
  totalPOs?: number
  totalValue?: number
  lastOrderDate?: string | null
}

export interface SupplierFilters {
  search: string
  status: '' | 'active' | 'inactive'
  page: number
  pageSize: number
}

export interface SupplierStats {
  totalActive: number
  newThisMonth: number
}

export interface POStat {
  supplierId: string
  totalPOs: number
  totalValue: number
  lastOrderDate: string | null
}

// ─── HELPER ───────────────────────────────────────────────────────────────────

function getAuth() {
  const { session, profile } = useAuthStore.getState()
  if (!session?.user || !profile) throw new Error('Not authenticated')
  return { userId: session.user.id, tenantId: profile.tenant_id }
}

// ─── supplierService ──────────────────────────────────────────────────────────

export const supplierService = {

  // ── READ: Paginated supplier list, merged with PO stats ─────────────────────

  async getList(
    filters: SupplierFilters
  ): Promise<{ data: Supplier[]; total: number }> {
    const { tenantId } = getAuth()
    const { search, status, page, pageSize } = filters

    let query = supabase
      .from('suppliers')
      .select(
        'id, name, contact_person, email, phone, address, notes, is_active, created_at',
        { count: 'exact' }
      )
      .eq('tenant_id', tenantId)
      .order('name', { ascending: true })

    if (search) query = query.ilike('name', `%${search}%`)
    if (status === 'active')   query = query.eq('is_active', true)
    if (status === 'inactive') query = query.eq('is_active', false)

    const from = (page - 1) * pageSize
    const to   = from + pageSize - 1

    const { data, count, error } = await query.range(from, to)
    if (error) throw error

    const suppliers = (data ?? []) as Supplier[]

    // Batch-fetch PO stats — one query, aggregate in JS
    if (suppliers.length > 0) {
      const ids  = suppliers.map(s => s.id)
      const stats = await supplierService.getBatchPOStats(ids)
      const map   = new Map(stats.map(s => [s.supplierId, s]))
      suppliers.forEach(s => {
        const st        = map.get(s.id)
        s.totalPOs      = st?.totalPOs      ?? 0
        s.totalValue    = st?.totalValue    ?? 0
        s.lastOrderDate = st?.lastOrderDate ?? null
      })
    }

    return { data: suppliers, total: count ?? 0 }
  },

  // ── READ: Batch PO stats for a list of supplier IDs ─────────────────────────

  async getBatchPOStats(supplierIds: string[]): Promise<POStat[]> {
    const { tenantId } = getAuth()

    const { data, error } = await supabase
      .from('purchase_orders')
      .select('supplier_id, total, created_at')
      .eq('tenant_id', tenantId)
      .in('supplier_id', supplierIds)
      .neq('status', 'cancelled')

    if (error) throw error

    const map = new Map<string, POStat>()
    for (const row of data ?? []) {
      const existing = map.get(row.supplier_id) ?? {
        supplierId:    row.supplier_id,
        totalPOs:      0,
        totalValue:    0,
        lastOrderDate: null,
      }
      existing.totalPOs   += 1
      existing.totalValue += Number(row.total)
      if (!existing.lastOrderDate || row.created_at > existing.lastOrderDate) {
        existing.lastOrderDate = row.created_at
      }
      map.set(row.supplier_id, existing)
    }

    return Array.from(map.values())
  },

  // ── READ: Summary card stats (counts across ALL suppliers) ──────────────────

  async getListStats(): Promise<SupplierStats> {
    const { tenantId } = getAuth()

    const now = new Date()
    const startOfMonth =
      `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01T00:00:00.000Z`

    const { data, error } = await supabase
      .from('suppliers')
      .select('id, is_active, created_at')
      .eq('tenant_id', tenantId)

    if (error) throw error

    const rows = data ?? []
    return {
      totalActive:  rows.filter(r => r.is_active).length,
      newThisMonth: rows.filter(r => r.created_at >= startOfMonth).length,
    }
  },

  // ── READ: Single supplier by ID ─────────────────────────────────────────────

  async getById(id: string): Promise<Supplier> {
    const { data, error } = await supabase
      .from('suppliers')
      .select('id, name, contact_person, email, phone, address, notes, is_active, created_at')
      .eq('id', id)
      .single()

    if (error) throw error
    return data as Supplier
  },

  // ── READ: Purchase orders for a supplier (drawer Tab 2) ─────────────────────

  async getPurchaseOrders(supplierId: string): Promise<{
    id: string
    po_number: string
    created_at: string
    status: string
    total: number
    expected_date: string | null
  }[]> {
    const { tenantId } = getAuth()

    const { data, error } = await supabase
      .from('purchase_orders')
      .select('id, po_number, created_at, status, total, expected_date')
      .eq('tenant_id', tenantId)
      .eq('supplier_id', supplierId)
      .order('created_at', { ascending: false })

    if (error) throw error

    return (data ?? []).map(po => ({
      id:            po.id,
      po_number:     po.po_number,
      created_at:    po.created_at,
      status:        po.status,
      total:         Number(po.total),
      expected_date: po.expected_date,
    }))
  },

  // ── READ: Batches supplied (drawer Tab 3) ───────────────────────────────────

  async getBatchesSupplied(supplierId: string): Promise<{
    id: string
    batch_number: string
    variant_sku: string
    product_name: string
    warehouse_name: string
    quantity_received: number
    quantity_remaining: number
    cost_per_unit: number | null
    received_at: string
    expiry_date: string | null
  }[]> {
    const { tenantId } = getAuth()

    const { data, error } = await supabase
      .from('inventory_batches')
      .select(
        `id, batch_number, quantity_received, quantity_remaining,
         cost_per_unit, received_at, expiry_date,
         product_variants(sku, products(name)),
         warehouses(name)`
      )
      .eq('tenant_id', tenantId)
      .eq('supplier_id', supplierId)
      .order('received_at', { ascending: false })

    if (error) throw error

    return (data ?? []).map(b => ({
      id:                 b.id,
      batch_number:       b.batch_number,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      variant_sku:        (b.product_variants as any).sku,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      product_name:       (b.product_variants as any).products.name,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      warehouse_name:     (b.warehouses as any).name,
      quantity_received:  b.quantity_received,
      quantity_remaining: b.quantity_remaining,
      cost_per_unit:      b.cost_per_unit ? Number(b.cost_per_unit) : null,
      received_at:        b.received_at,
      expiry_date:        b.expiry_date,
    }))
  },

  // ── WRITE: Create supplier ──────────────────────────────────────────────────

  async create(formData: SupplierFormData): Promise<{ id: string }> {
    const { tenantId } = getAuth()

    const { data, error } = await supabase
      .from('suppliers')
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .insert({
        tenant_id:      tenantId,
        name:           formData.name,
        contact_person: formData.contact_person || null,
        email:          formData.email          || null,
        phone:          formData.phone          || null,
        address:        formData.address        || null,
        notes:          formData.notes          || null,
      } as any)
      .select('id')
      .single()

    if (error) throw error
    logAudit({ action: 'create', entityType: 'supplier', entityId: (data as any).id, newValues: { name: formData.name } })
    return { id: (data as any).id }
  },

  // ── WRITE: Update supplier ──────────────────────────────────────────────────

  async update(id: string, formData: SupplierFormData): Promise<void> {
    const { error } = await supabase
      .from('suppliers')
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .update({
        name:           formData.name,
        contact_person: formData.contact_person || null,
        email:          formData.email          || null,
        phone:          formData.phone          || null,
        address:        formData.address        || null,
        notes:          formData.notes          || null,
      } as any)
      .eq('id', id)

    if (error) throw error
    logAudit({ action: 'update', entityType: 'supplier', entityId: id, newValues: { name: formData.name } })
  },

  // ── WRITE: Update a single field (inline cell edit) ─────────────────────────

  async updateField(id: string, field: string, value: string): Promise<void> {
    const { error } = await supabase
      .from('suppliers')
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .update({ [field]: value || null } as any)
      .eq('id', id)

    if (error) throw error
    logAudit({ action: 'update_field', entityType: 'supplier', entityId: id, newValues: { [field]: value } })
  },

  // ── WRITE: Toggle active status ─────────────────────────────────────────────

  async toggleActive(id: string, isActive: boolean): Promise<void> {
    const { error } = await supabase
      .from('suppliers')
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .update({ is_active: isActive } as any)
      .eq('id', id)

    if (error) throw error
    logAudit({ action: 'update', entityType: 'supplier', entityId: id, newValues: { is_active: isActive } })
  },
}

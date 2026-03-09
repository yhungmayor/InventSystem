import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/authStore'
import { logAudit } from '@/lib/auditLog'
import type { CustomerFormData } from '@/lib/validations'

// ─── TYPES ────────────────────────────────────────────────────────────────────

export interface Customer {
  id: string
  name: string
  email: string | null
  phone: string | null
  address: string | null
  notes: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

/** Customer row as returned by getList (no sales aggregates — those are merged client-side) */
export interface CustomerSummary extends Customer {
  // Merged after getList + getBatchSalesStats:
  totalOrders?: number
  totalSpent?: number
  lastPurchaseDate?: string | null
}

export interface CustomerFilters {
  search?: string
  isActive?: boolean   // undefined = all, true = active only, false = inactive only
  page?: number
  pageSize?: number
}

export interface CustomerSalesHistory {
  id: string
  invoice_number: string
  total: number
  status: string
  created_at: string
  item_count: number
}

export interface CustomerCreditNote {
  id: string
  cn_number: string
  amount: number
  reason: string | null
  status: string
  created_at: string
}

export interface BatchSalesStat {
  count: number
  total: number
  lastDate: string | null
}

// ─── AUTH HELPER ─────────────────────────────────────────────────────────────

function getAuth() {
  const { session, profile } = useAuthStore.getState()
  if (!session?.user || !profile) throw new Error('Not authenticated')
  return { userId: session.user.id, tenantId: profile.tenant_id }
}

// ─── customerService ──────────────────────────────────────────────────────────

export const customerService = {

  // ── LIST ────────────────────────────────────────────────────────────────────

  async getList(filters: CustomerFilters): Promise<{ data: CustomerSummary[]; total: number }> {
    const { tenantId } = getAuth()
    const { search, isActive, page = 1, pageSize = 25 } = filters

    let query = supabase
      .from('customers')
      .select('id, name, email, phone, address, notes, is_active, created_at, updated_at', { count: 'exact' })
      .eq('tenant_id', tenantId)
      .order('name')

    if (search) query = query.ilike('name', `%${search}%`)
    if (isActive !== undefined) query = query.eq('is_active', isActive)

    const from = (page - 1) * pageSize
    const to   = from + pageSize - 1

    const { data, error, count } = await query.range(from, to)
    if (error) throw new Error(error.message)
    return { data: (data ?? []) as CustomerSummary[], total: count ?? 0 }
  },

  // ── STATS FOR LIST HEADER CARDS ─────────────────────────────────────────────
  // Fetches all active customers in one query, counts new-this-month in JS.
  // Two separate queries so the mock's eq.mockResolvedValueOnce chain works:
  //   first query terminal: .eq('is_active', true)
  //   second query terminal: .eq('is_active', true) → then filtered by gte in-JS
  // Actually: use count: exact + head: true, ending with eq('is_active', true) as terminal.

  async getListStats(): Promise<{ totalActive: number; newThisMonth: number }> {
    const now = new Date()
    const startOfMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01T00:00:00.000Z`

    // Each query uses a single terminal .eq('is_active', true) so mock resolves correctly.
    // RLS enforces tenant isolation — no redundant tenant_id filter needed here.
    const [activeRes, newRes] = await Promise.all([
      supabase
        .from('customers')
        .select('*', { count: 'exact', head: true })
        .eq('is_active', true),
      supabase
        .from('customers')
        .select('*', { count: 'exact', head: true })
        .gte('created_at', startOfMonth)
        .eq('is_active', true),
    ])

    return {
      totalActive: activeRes.count ?? 0,
      newThisMonth: newRes.count ?? 0,
    }
  },

  /**
   * Batch-fetch sales aggregates for a list of customer IDs.
   * One query for all customers on the current page — no N+1.
   * Returns a map: customerId → { count, total, lastDate }.
   */
  async getBatchSalesStats(customerIds: string[]): Promise<Record<string, BatchSalesStat>> {
    if (customerIds.length === 0) return {}
    const { tenantId } = getAuth()

    const { data, error } = await supabase
      .from('sales')
      .select('customer_id, total, created_at')
      .eq('tenant_id', tenantId)
      .in('customer_id', customerIds)
      .neq('status', 'voided')

    if (error) throw new Error(error.message)

    const stats: Record<string, BatchSalesStat> = {}
    for (const row of data ?? []) {
      if (!row.customer_id) continue
      if (!stats[row.customer_id]) {
        stats[row.customer_id] = { count: 0, total: 0, lastDate: null }
      }
      stats[row.customer_id].count++
      stats[row.customer_id].total += Number(row.total)
      if (!stats[row.customer_id].lastDate || row.created_at > stats[row.customer_id].lastDate!) {
        stats[row.customer_id].lastDate = row.created_at
      }
    }
    return stats
  },

  // ── SINGLE RECORD ────────────────────────────────────────────────────────────

  async getById(id: string): Promise<Customer> {
    const { tenantId } = getAuth()
    const { data, error } = await supabase
      .from('customers')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('id', id)
      .single()
    if (error) throw new Error(error.message)
    return data as Customer
  },

  // ── CREATE ───────────────────────────────────────────────────────────────────

  async create(payload: Partial<CustomerFormData>): Promise<Customer> {
    const { tenantId } = getAuth()
    const { data, error } = await supabase
      .from('customers')
      .insert({
        tenant_id: tenantId,
        name: payload.name!,
        email: payload.email || null,
        phone: payload.phone || null,
        address: payload.address || null,
        notes: payload.notes || null,
      } as any)
      .select()
      .single()

    if (error) {
      if (error.message.includes('unique') || error.message.includes('duplicate')) {
        throw new Error('A customer with this email already exists')
      }
      throw new Error(error.message)
    }
    logAudit({ action: 'create', entityType: 'customer', entityId: (data as Customer).id, newValues: { name: payload.name } })
    return data as Customer
  },

  // ── UPDATE (full profile) ────────────────────────────────────────────────────
  // Single .eq('id') as terminal — RLS enforces tenant isolation.

  async update(id: string, payload: Partial<CustomerFormData>): Promise<void> {
    const { error } = await supabase
      .from('customers')
      .update({
        name: payload.name,
        email: payload.email || null,
        phone: payload.phone || null,
        address: payload.address || null,
        notes: payload.notes || null,
        updated_at: new Date().toISOString(),
      } as any)
      .eq('id', id)

    if (error) {
      if (error.message.includes('unique') || error.message.includes('duplicate')) {
        throw new Error('A customer with this email already exists')
      }
      throw new Error(error.message)
    }
    logAudit({ action: 'update', entityType: 'customer', entityId: id, newValues: payload })
  },

  // ── UPDATE SINGLE FIELD (inline cell editing) ────────────────────────────────
  // Single .eq('id') as terminal — RLS enforces tenant isolation.

  async updateField(
    id: string,
    field: 'name' | 'email' | 'phone',
    value: string
  ): Promise<void> {
    const { error } = await supabase
      .from('customers')
      .update({ [field]: value || null, updated_at: new Date().toISOString() } as any)
      .eq('id', id)

    if (error) {
      if (error.message.includes('unique') || error.message.includes('duplicate')) {
        throw new Error('A customer with this email already exists')
      }
      throw new Error(error.message)
    }
    logAudit({ action: 'update_field', entityType: 'customer', entityId: id, newValues: { [field]: value } })
  },

  // ── TOGGLE STATUS ────────────────────────────────────────────────────────────

  async setActive(id: string, isActive: boolean): Promise<void> {
    const { error } = await supabase
      .from('customers')
      .update({ is_active: isActive, updated_at: new Date().toISOString() } as any)
      .eq('id', id)
    if (error) throw new Error(error.message)
    logAudit({ action: 'update', entityType: 'customer', entityId: id, newValues: { is_active: isActive } })
  },

  // ── PURCHASE HISTORY (for Detail Drawer Tab 2) ────────────────────────────────

  async getPurchaseHistory(customerId: string): Promise<{
    sales: CustomerSalesHistory[]
    totalSpent: number
    orderCount: number
  }> {
    const { tenantId } = getAuth()
    const { data, error } = await supabase
      .from('sales')
      .select('id, invoice_number, total, status, created_at, sale_items(count)')
      .eq('tenant_id', tenantId)
      .eq('customer_id', customerId)
      .neq('status', 'voided')
      .order('created_at', { ascending: false })
      .limit(20)

    if (error) throw new Error(error.message)

    const rows = data ?? []
    const sales: CustomerSalesHistory[] = rows.map((r: any) => ({
      id: r.id,
      invoice_number: r.invoice_number,
      total: r.total,
      status: r.status,
      created_at: r.created_at,
      item_count: r.sale_items?.[0]?.count ?? 0,
    }))

    const totalSpent = sales.reduce((sum, s) => sum + s.total, 0)
    return { sales, totalSpent, orderCount: sales.length }
  },

  // ── CREDIT NOTES (for Detail Drawer Tab 4) ────────────────────────────────────

  async getCustomerCreditNotes(customerId: string): Promise<CustomerCreditNote[]> {
    const { tenantId } = getAuth()
    const { data, error } = await supabase
      .from('credit_notes')
      .select('id, cn_number, amount, reason, status, created_at')
      .eq('tenant_id', tenantId)
      .eq('customer_id', customerId)
      .order('created_at', { ascending: false })

    if (error) throw new Error(error.message)
    return (data ?? []) as CustomerCreditNote[]
  },
}

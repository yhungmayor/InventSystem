import { supabase } from '../lib/supabase'
import { useAuthStore } from '../stores/authStore'
import { logAudit } from '../lib/auditLog'
import type { SalesFilters, CompleteSalePayload, ReturnPayload } from '../lib/validations'

// ─── TYPES ────────────────────────────────────────────────────────────────────

export interface BatchAllocation {
  batchId: string | null
  quantity: number
}

export interface SaleWithDetails {
  id: string
  invoice_number: string
  subtotal: number
  tax_amount: number
  discount_amount: number
  total: number
  status: string
  notes: string | null
  created_at: string
  warehouse_id: string
  customer_id: string | null
  profile_id: string
  customers: { id: string; name: string; email: string | null } | null
  sale_items: SaleItemDetail[]
  sale_payments: { id: string; method: string; amount: number; reference: string | null }[]
  profiles: { id: string; full_name: string }
}

export interface SaleItemDetail {
  id: string
  variant_id: string
  batch_id: string | null
  quantity: number
  unit_price: number
  cost_price: number | null
  discount: number
  line_total: number
  product_variants: {
    sku: string
    products: { name: string; image_url: string | null }
  }
}

export interface SaleSummary {
  id: string
  invoice_number: string
  total: number
  status: string
  created_at: string
  customer_id: string | null
  customers: { name: string } | null
  sale_payments: { method: string; amount: number }[]
  profiles: { full_name: string }
}

// ─── HELPER: Get current user/tenant IDs ─────────────────────────────────────

function getAuth() {
  const { session, profile } = useAuthStore.getState()
  if (!session?.user || !profile) throw new Error('Not authenticated')
  return { userId: session.user.id, tenantId: profile.tenant_id }
}

// ─── HELPER: FEFO Batch Assignment ───────────────────────────────────────────

/**
 * Assigns stock from batches using FEFO (First Expiry First Out).
 * Batches with no expiry date are consumed last.
 * Returns an array of { batchId, quantity } allocations summing to `quantity`.
 */
export async function assignBatches(
  variantId: string,
  warehouseId: string,
  quantity: number
): Promise<BatchAllocation[]> {
  const { data: batches, error } = await supabase
    .from('inventory_batches')
    .select('id, quantity_remaining, expiry_date')
    .eq('variant_id', variantId)
    .eq('warehouse_id', warehouseId)
    .gt('quantity_remaining', 0)
    .order('expiry_date', { ascending: true, nullsFirst: false })
    .order('received_at', { ascending: true })

  if (error) throw error

  const allocations: BatchAllocation[] = []
  let remaining = quantity

  for (const batch of batches ?? []) {
    if (remaining <= 0) break
    const take = Math.min(batch.quantity_remaining, remaining)
    allocations.push({ batchId: batch.id, quantity: take })
    remaining -= take
  }

  // If batches couldn't cover full quantity (or no batches at all)
  if (remaining > 0) {
    allocations.push({ batchId: null, quantity: remaining })
  }

  return allocations
}

// ─── HELPER: Generate Invoice Number ─────────────────────────────────────────

/**
 * Generates next invoice number in format: {prefix}-YYYYMM-NNNN
 * Counts existing sales this month to determine sequence number.
 */
async function generateInvoiceNumber(
  prefix: string = 'INV',
  now: Date = new Date()
): Promise<string> {
  const { tenantId } = getAuth()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const startOfMonth = `${year}-${month}-01T00:00:00.000Z`

  const { count } = await supabase
    .from('sales')
    .select('*', { count: 'exact', head: true })
    .eq('tenant_id', tenantId)
    .gte('created_at', startOfMonth)

  const seq = String((count ?? 0) + 1).padStart(4, '0')
  return `${prefix}-${year}${month}-${seq}`
}

// ─── salesService ─────────────────────────────────────────────────────────────

export const salesService = {
  // Export helpers so they can be tested directly
  generateInvoiceNumber,
  assignBatches,

  // ── READ: Paginated sales history ──────────────────────────────────────────

  async getHistory(filters: SalesFilters): Promise<{ data: SaleSummary[]; total: number }> {
    const { tenantId } = getAuth()
    const { search, dateFrom, dateTo, status, page, pageSize } = filters

    let query = supabase
      .from('sales')
      .select(
        `id, invoice_number, subtotal, tax_amount, discount_amount, total, status, created_at,
         customers(name),
         profiles(full_name),
         sale_payments(method, amount)`,
        { count: 'exact' }
      )
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: false })

    if (search) {
      query = query.ilike('invoice_number', `%${search}%`)
    }
    if (status) {
      query = query.eq('status', status)
    }
    if (dateFrom) {
      query = query.gte('created_at', `${dateFrom}T00:00:00.000Z`)
    }
    if (dateTo) {
      query = query.lte('created_at', `${dateTo}T23:59:59.999Z`)
    }

    const from = (page - 1) * pageSize
    const to = from + pageSize - 1

    const { data, count, error } = await query.range(from, to)
    if (error) throw error

    return { data: (data ?? []) as unknown as SaleSummary[], total: count ?? 0 }
  },

  // ── READ: Single sale with full details ────────────────────────────────────

  async getById(id: string): Promise<SaleWithDetails> {
    const { data, error } = await supabase
      .from('sales')
      .select(`
        id, invoice_number, subtotal, tax_amount, discount_amount, total, status, notes, created_at,
        warehouse_id, customer_id, profile_id,
        customers(id, name, email),
        profiles(id, full_name),
        sale_payments(id, method, amount, reference),
        sale_items(
          id, variant_id, batch_id, quantity, unit_price, cost_price, discount, line_total,
          product_variants(sku, products(name, image_url))
        )
      `)
      .eq('id', id)
      .single()

    if (error) throw error
    return data as SaleWithDetails
  },

  // ── READ: Summary stats for SalesHistory header cards ──────────────────────

  async getSummary(dateFrom: string, dateTo: string): Promise<{
    totalSales: number
    totalRevenue: number
    avgOrderValue: number
    totalRefunds: number
  }> {
    const { tenantId } = getAuth()

    let query = supabase
      .from('sales')
      .select('total, status')
      .eq('tenant_id', tenantId)
      .neq('status', 'voided')

    if (dateFrom) query = query.gte('created_at', `${dateFrom}T00:00:00.000Z`)
    if (dateTo) query = query.lte('created_at', `${dateTo}T23:59:59.999Z`)

    const { data, error } = await query
    if (error) throw error

    const rows = data ?? []
    const completedRows = rows.filter(r => r.status !== 'refunded')
    const refundRows = rows.filter(r => r.status === 'refunded' || r.status === 'partially_refunded')

    const totalRevenue = completedRows.reduce((sum, r) => sum + Number(r.total), 0)
    const totalRefunds = refundRows.reduce((sum, r) => sum + Number(r.total), 0)
    const avgOrderValue = completedRows.length > 0 ? totalRevenue / completedRows.length : 0

    return {
      totalSales: completedRows.length,
      totalRevenue,
      avgOrderValue,
      totalRefunds,
    }
  },

  // ── WRITE: Complete a sale ─────────────────────────────────────────────────

  async completeSale(payload: CompleteSalePayload): Promise<{ id: string; invoice_number: string }> {
    const { userId, tenantId } = getAuth()

    // 1. Invoice number
    const invoiceNumber = await generateInvoiceNumber()

    // 2. Batch assignment for each cart item
    const itemAllocations = await Promise.all(
      payload.items.map(async item => {
        const allocs = await assignBatches(item.variantId, payload.warehouseId, item.quantity)
        return { item, allocs }
      })
    )

    // 3. Insert sale row
    const { data: sale, error: saleError } = await supabase
      .from('sales')
      .insert({
        tenant_id: tenantId,
        warehouse_id: payload.warehouseId,
        customer_id: payload.customerId ?? null,
        profile_id: userId,
        invoice_number: invoiceNumber,
        subtotal: payload.subtotal,
        tax_amount: payload.taxAmount,
        discount_amount: payload.discountAmount,
        total: payload.total,
        notes: payload.notes ?? null,
        status: 'completed',
      })
      .select('id, invoice_number')
      .single()

    if (saleError) throw saleError

    // 4. Build sale_items rows (split across batch allocations)
    const saleItemRows: Record<string, unknown>[] = []
    for (const { item, allocs } of itemAllocations) {
      const totalQty = item.quantity
      for (const alloc of allocs) {
        const allocDiscount = totalQty > 0 ? (item.discount * alloc.quantity) / totalQty : 0
        const allocLineTotal = (item.price - allocDiscount / alloc.quantity) * alloc.quantity
        saleItemRows.push({
          sale_id: sale.id,
          variant_id: item.variantId,
          batch_id: alloc.batchId,
          quantity: alloc.quantity,
          unit_price: item.price,
          cost_price: item.costPrice ?? null,
          discount: Number(allocDiscount.toFixed(2)),
          line_total: Number(allocLineTotal.toFixed(2)),
        })
      }
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error: itemsError } = await supabase.from('sale_items').insert(saleItemRows as any)
    if (itemsError) throw itemsError

    // 5. Insert sale_payments
    const paymentRows = payload.payments.map(p => ({
      sale_id: sale.id,
      method: p.method,
      amount: p.amount,
      reference: p.reference || null,
    }))
    const { error: paymentsError } = await supabase.from('sale_payments').insert(paymentRows)
    if (paymentsError) throw paymentsError

    // 6. Insert stock_movements (sale_out, negative quantity)
    const movementRows: Record<string, unknown>[] = []
    for (const { item, allocs } of itemAllocations) {
      for (const alloc of allocs) {
        movementRows.push({
          tenant_id: tenantId,
          variant_id: item.variantId,
          batch_id: alloc.batchId,
          warehouse_id: payload.warehouseId,
          type: 'sale_out',
          quantity: -alloc.quantity,   // NEGATIVE — stock leaving
          reference_type: 'sale',
          reference_id: sale.id,
          notes: null,
          performed_by: userId,
        })
      }
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error: movError } = await supabase.from('stock_movements').insert(movementRows as any)
    if (movError) throw movError

    logAudit({ action: 'create', entityType: 'sale', entityId: sale.id, newValues: { invoice_number: sale.invoice_number, total: payload.total, items: payload.items.length } })
    return { id: sale.id, invoice_number: sale.invoice_number }
  },

  // ── WRITE: Void a sale ─────────────────────────────────────────────────────

  async voidSale(saleId: string, reason: string): Promise<void> {
    const { userId, tenantId } = getAuth()

    const { data: sale, error: fetchError } = await supabase
      .from('sales')
      .select('id, warehouse_id, status, sale_items(variant_id, batch_id, quantity)')
      .eq('id', saleId)
      .single()

    if (fetchError) throw fetchError
    if (sale.status === 'voided') throw new Error('Sale is already voided')

    const { error: updateError } = await supabase
      .from('sales')
      .update({ status: 'voided' })
      .eq('id', saleId)

    if (updateError) throw updateError

    const movements = sale.sale_items.map((item: { variant_id: string; batch_id: string | null; quantity: number }) => ({
      tenant_id: tenantId,
      variant_id: item.variant_id,
      batch_id: item.batch_id,
      warehouse_id: sale.warehouse_id,
      type: 'return_in',
      quantity: item.quantity,          // POSITIVE — stock returning
      reference_type: 'sale_void',
      reference_id: saleId,
      notes: reason,
      performed_by: userId,
    }))

    const { error: movError } = await supabase.from('stock_movements').insert(movements)
    if (movError) throw movError
    logAudit({ action: 'void', entityType: 'sale', entityId: saleId, newValues: { reason } })
  },

  // ── WRITE: Process a return ────────────────────────────────────────────────

  async processReturn(payload: ReturnPayload): Promise<{ id: string }> {
    const { userId, tenantId } = getAuth()

    const { data: sale, error: saleError } = await supabase
      .from('sales')
      .select('id, warehouse_id, customer_id, status, sale_items(id, variant_id, batch_id, quantity)')
      .eq('id', payload.saleId)
      .single()

    if (saleError) throw saleError

    const { data: returnRow, error: returnError } = await supabase
      .from('returns')
      .insert({
        tenant_id: tenantId,
        sale_id: payload.saleId,
        profile_id: userId,
        reason: payload.reason,
        total_refund: payload.totalRefund,
        refund_method: payload.refundMethod,
        status: 'completed',
      })
      .select('id')
      .single()

    if (returnError) throw returnError

    const returnItems = payload.items.map(i => ({
      return_id: returnRow.id,
      sale_item_id: i.saleItemId,
      variant_id: i.variantId,
      quantity: i.quantity,
      refund_amount: i.refundAmount,
    }))
    const { error: itemsError } = await supabase.from('return_items').insert(returnItems)
    if (itemsError) throw itemsError

    const movements = payload.items.map(returnItem => {
      const original = sale.sale_items.find(
        (si: { id: string }) => si.id === returnItem.saleItemId
      )
      return {
        tenant_id: tenantId,
        variant_id: returnItem.variantId,
        batch_id: original?.batch_id ?? null,
        warehouse_id: sale.warehouse_id,
        type: 'return_in',
        quantity: returnItem.quantity,    // POSITIVE
        reference_type: 'return',
        reference_id: returnRow.id,
        notes: payload.reason,
        performed_by: userId,
      }
    })

    const { error: movError } = await supabase.from('stock_movements').insert(movements)
    if (movError) throw movError

    const totalOriginalQty = sale.sale_items.reduce(
      (sum: number, si: { quantity: number }) => sum + si.quantity, 0
    )
    const totalReturnedQty = payload.items.reduce((sum, i) => sum + i.quantity, 0)
    const newStatus = totalReturnedQty >= totalOriginalQty ? 'refunded' : 'partially_refunded'

    await supabase.from('sales').update({ status: newStatus }).eq('id', payload.saleId)

    logAudit({ action: 'return', entityType: 'sale', entityId: payload.saleId, newValues: { return_id: returnRow.id, refund: payload.totalRefund, method: payload.refundMethod, items: payload.items.length } })

    // Create credit_note if refund method is store_credit
    if (payload.refundMethod === 'store_credit' && sale.customer_id) {
      const { count: cnCount } = await supabase
        .from('credit_notes')
        .select('*', { count: 'exact', head: true })
        .eq('tenant_id', tenantId)

      const cnSeq = String((cnCount ?? 0) + 1).padStart(4, '0')
      const now = new Date()
      const cnNumber = `CN-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}-${cnSeq}`

      await supabase.from('credit_notes').insert({
        tenant_id: tenantId,
        customer_id: sale.customer_id,
        return_id: returnRow.id,
        profile_id: userId,
        cn_number: cnNumber,
        amount: payload.totalRefund,
        reason: payload.reason,
        status: 'issued',
      })
    }

    return { id: returnRow.id }
  },
}

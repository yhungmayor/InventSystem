import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/authStore'
import { logAudit } from '@/lib/auditLog'
import { inventoryService } from '@/services/inventoryService'
import { salesService } from '@/services/salesService'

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
}

export interface POItem {
  id: string
  purchase_order_id: string
  variant_id: string
  quantity_ordered: number
  quantity_received: number
  unit_cost: number
  line_total: number
  product_variants: {
    id: string
    sku: string
    products: { id: string; name: string }
  }
}

export interface POSummary {
  id: string
  po_number: string
  status: string
  total: number
  expected_date: string | null
  created_at: string
  suppliers: { name: string }
  warehouses: { name: string }
  profiles: { full_name: string }
  purchase_order_items: { id: string }[]
}

export interface POWithDetails {
  id: string
  po_number: string
  status: string
  subtotal: number
  tax_amount: number
  total: number
  expected_date: string | null
  notes: string | null
  created_at: string
  updated_at: string
  supplier_id: string
  warehouse_id: string
  suppliers: { id: string; name: string }
  warehouses: { id: string; name: string }
  profiles: { id: string; full_name: string }
  purchase_order_items: POItem[]
}

export interface POFilters {
  search?: string
  status?: string
  supplierId?: string
  dateFrom?: string
  dateTo?: string
  page?: number
  pageSize?: number
}

export interface CreatePOPayload {
  supplierId: string
  warehouseId: string
  expectedDate: string | null
  notes: string | null
  items: { variantId: string; quantityOrdered: number; unitCost: number; lineTotal: number }[]
  subtotal: number
  taxAmount: number
  total: number
}

export interface ReceiveItemPayload {
  poItemId: string
  variantId: string
  warehouseId: string
  supplierId: string
  poId: string
  quantityToReceive: number
  unitCost: number
  batchNumber: string
  manufacturedDate: string | null
  expiryDate: string | null
  notes: string | null
}

// ─── QUOTATION TYPES ─────────────────────────────────────────────────────────

export interface Customer {
  id: string
  name: string
  email: string | null
  phone: string | null
  address: string | null
  is_active: boolean
  created_at: string
}

export interface QuotationItem {
  id: string
  quotation_id: string
  variant_id: string
  quantity: number
  unit_price: number
  discount: number
  line_total: number
  product_variants: {
    id: string
    sku: string
    price: number
    products: { id: string; name: string }
  }
}

export interface QuotationSummary {
  id: string
  quote_number: string
  status: string
  total: number
  valid_until: string | null
  created_at: string
  customers: { name: string } | null
  profiles: { full_name: string }
  quotation_items: { id: string }[]
  converted_sale_id: string | null
}

export interface QuotationWithDetails {
  id: string
  quote_number: string
  status: string
  subtotal: number
  tax_amount: number
  discount_amount: number
  total: number
  valid_until: string | null
  notes: string | null
  created_at: string
  updated_at: string
  customer_id: string | null
  customers: { id: string; name: string } | null
  profiles: { id: string; full_name: string }
  quotation_items: QuotationItem[]
  converted_sale_id: string | null
}

export interface QuotationFilters {
  search?: string
  status?: string
  customerId?: string
  dateFrom?: string
  dateTo?: string
  page?: number
  pageSize?: number
}

export interface CreateQuotationPayload {
  customerId: string | null
  validUntil: string | null
  notes: string | null
  items: { variantId: string; quantity: number; unitPrice: number; discount: number; lineTotal: number }[]
  subtotal: number
  discountAmount: number
  taxAmount: number
  total: number
}

// ─── CREDIT NOTE TYPES ───────────────────────────────────────────────────────

export interface CreditNoteSummary {
  id: string
  cn_number: string
  amount: number
  reason: string | null
  status: string
  created_at: string
  customers: { id: string; name: string }
  profiles: { full_name: string }
  return_id: string | null
  applied_to_sale_id: string | null
  sales?: { invoice_number: string } | null
}

export interface CreditNoteFilters {
  search?: string
  status?: string
  page?: number
  pageSize?: number
}

// ─── AUTH HELPER ─────────────────────────────────────────────────────────────

function getAuth() {
  const { session, profile } = useAuthStore.getState()
  if (!session?.user || !profile) throw new Error('Not authenticated')
  return { userId: session.user.id, tenantId: profile.tenant_id }
}

// ─── PO NUMBER GENERATION ─────────────────────────────────────────────────────

async function generatePONumber(now: Date = new Date()): Promise<string> {
  const { tenantId } = getAuth()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const startOfMonth = `${year}-${month}-01T00:00:00.000Z`

  const { count } = await supabase
    .from('purchase_orders')
    .select('*', { count: 'exact', head: true })
    .eq('tenant_id', tenantId)
    .neq('status', 'cancelled')
    .gte('created_at', startOfMonth)

  const seq = String((count ?? 0) + 1).padStart(4, '0')
  return `PO-${year}${month}-${seq}`
}

async function generateQuoteNumber(now: Date = new Date()): Promise<string> {
  const { tenantId } = getAuth()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const startOfMonth = `${year}-${month}-01T00:00:00.000Z`

  const { count } = await supabase
    .from('quotations')
    .select('*', { count: 'exact', head: true })
    .eq('tenant_id', tenantId)
    .neq('status', 'rejected')
    .gte('created_at', startOfMonth)

  const seq = String((count ?? 0) + 1).padStart(4, '0')
  return `QT-${year}${month}-${seq}`
}

// ─── documentService ──────────────────────────────────────────────────────────

export const documentService = {
  generatePONumber,

  // ── SUPPLIERS ────────────────────────────────────────────────────────────

  async getSuppliers(): Promise<Supplier[]> {
    const { tenantId } = getAuth()
    const { data, error } = await supabase
      .from('suppliers')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('is_active', true)
      .order('name')
    if (error) throw new Error(error.message)
    return data ?? []
  },

  async createSupplier(payload: {
    name: string
    email: string | null
    phone: string | null
  }): Promise<Supplier> {
    const { tenantId } = getAuth()
    const { data, error } = await supabase
      .from('suppliers')
      .insert({ tenant_id: tenantId, name: payload.name, email: payload.email, phone: payload.phone } as any)
      .select()
      .single()
    if (error) throw new Error(error.message)
    return data as Supplier
  },

  // ── PURCHASE ORDERS — READ ───────────────────────────────────────────────

  async getPOList(filters: POFilters = {}): Promise<{ data: POSummary[]; total: number }> {
    const { tenantId } = getAuth()
    const { search, status, supplierId, dateFrom, dateTo, page = 1, pageSize = 25 } = filters

    let query = supabase
      .from('purchase_orders')
      .select(
        `id, po_number, status, total, expected_date, created_at,
         suppliers(name), warehouses(name), profiles(full_name),
         purchase_order_items(id)`,
        { count: 'exact' }
      )
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: false })
      .range((page - 1) * pageSize, page * pageSize - 1)

    if (search) query = query.ilike('po_number', `%${search}%`)
    if (status) query = query.eq('status', status)
    if (supplierId) query = query.eq('supplier_id', supplierId)
    if (dateFrom) query = query.gte('created_at', dateFrom)
    if (dateTo) query = query.lte('created_at', dateTo)

    const { data, error, count } = await query
    if (error) throw new Error(error.message)
    return { data: (data ?? []) as unknown as POSummary[], total: count ?? 0 }
  },

  async getPO(id: string): Promise<POWithDetails> {
    const { tenantId } = getAuth()
    const { data, error } = await supabase
      .from('purchase_orders')
      .select(
        `*, suppliers(id, name), warehouses(id, name), profiles(id, full_name),
         purchase_order_items(
           id, variant_id, quantity_ordered, quantity_received, unit_cost, line_total,
           product_variants(id, sku, products(id, name))
         )`
      )
      .eq('id', id)
      .eq('tenant_id', tenantId)
      .single()
    if (error) throw new Error(error.message)
    return data as unknown as POWithDetails
  },

  async getPOSummaryStats(): Promise<{
    openPOs: number
    awaitingDelivery: number
    totalValueThisMonth: number
  }> {
    const { tenantId } = getAuth()
    const now = new Date()
    const startOfMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01T00:00:00.000Z`

    const [openRes, awaitingRes, valueRes] = await Promise.all([
      supabase
        .from('purchase_orders')
        .select('*', { count: 'exact', head: true })
        .eq('tenant_id', tenantId)
        .in('status', ['draft', 'sent']),
      supabase
        .from('purchase_orders')
        .select('*', { count: 'exact', head: true })
        .eq('tenant_id', tenantId)
        .eq('status', 'partially_received'),
      supabase
        .from('purchase_orders')
        .select('total')
        .eq('tenant_id', tenantId)
        .gte('created_at', startOfMonth)
        .neq('status', 'cancelled'),
    ])

    const totalValue = (valueRes.data ?? []).reduce((sum, po) => sum + (po.total ?? 0), 0)
    return {
      openPOs: openRes.count ?? 0,
      awaitingDelivery: awaitingRes.count ?? 0,
      totalValueThisMonth: totalValue,
    }
  },

  // ── PURCHASE ORDERS — WRITE ──────────────────────────────────────────────

  async createPO(payload: CreatePOPayload): Promise<{ id: string; po_number: string }> {
    const { tenantId, userId } = getAuth()
    const poNumber = await generatePONumber()

    const { data: po, error: poError } = await supabase
      .from('purchase_orders')
      .insert({
        tenant_id: tenantId,
        profile_id: userId,
        supplier_id: payload.supplierId,
        warehouse_id: payload.warehouseId,
        po_number: poNumber,
        status: 'draft',
        subtotal: payload.subtotal,
        tax_amount: payload.taxAmount,
        total: payload.total,
        expected_date: payload.expectedDate || null,
        notes: payload.notes || null,
      } as any)
      .select('id, po_number')
      .single()
    if (poError) throw new Error(poError.message)

    const items = payload.items.map(item => ({
      purchase_order_id: (po as any).id,
      variant_id: item.variantId,
      quantity_ordered: item.quantityOrdered,
      quantity_received: 0,
      unit_cost: item.unitCost,
      line_total: item.lineTotal,
    }))

    const { error: itemsError } = await supabase
      .from('purchase_order_items')
      .insert(items as any)
    if (itemsError) throw new Error(itemsError.message)

    logAudit({ action: 'create', entityType: 'purchase_order', entityId: (po as any).id, newValues: { po_number: (po as any).po_number, supplier_id: payload.supplierId, total: payload.total } })
    return po as { id: string; po_number: string }
  },

  async updatePO(id: string, payload: CreatePOPayload): Promise<void> {
    const { tenantId } = getAuth()

    const { error } = await supabase
      .from('purchase_orders')
      .update({
        supplier_id: payload.supplierId,
        warehouse_id: payload.warehouseId,
        expected_date: payload.expectedDate || null,
        notes: payload.notes || null,
        subtotal: payload.subtotal,
        tax_amount: payload.taxAmount,
        total: payload.total,
        updated_at: new Date().toISOString(),
      } as any)
      .eq('id', id)
      .eq('tenant_id', tenantId)
      .eq('status', 'draft')
    if (error) throw new Error(error.message)

    // Replace items: delete then insert
    const { error: delError } = await supabase
      .from('purchase_order_items')
      .delete()
      .eq('purchase_order_id', id)
    if (delError) throw new Error(delError.message)

    const items = payload.items.map(item => ({
      purchase_order_id: id,
      variant_id: item.variantId,
      quantity_ordered: item.quantityOrdered,
      quantity_received: 0,
      unit_cost: item.unitCost,
      line_total: item.lineTotal,
    }))
    const { error: itemsError } = await supabase
      .from('purchase_order_items')
      .insert(items as any)
    if (itemsError) throw new Error(itemsError.message)
    logAudit({ action: 'update', entityType: 'purchase_order', entityId: id, newValues: { supplier_id: payload.supplierId, total: payload.total } })
  },

  async updatePOStatus(
    id: string,
    status: 'draft' | 'sent' | 'partially_received' | 'received' | 'cancelled'
  ): Promise<void> {
    const { tenantId } = getAuth()
    const { error } = await supabase
      .from('purchase_orders')
      .update({ status, updated_at: new Date().toISOString() } as any)
      .eq('id', id)
      .eq('tenant_id', tenantId)
    if (error) throw new Error(error.message)
    logAudit({ action: 'status_change', entityType: 'purchase_order', entityId: id, newValues: { status } })
  },

  async deletePO(id: string): Promise<void> {
    const { tenantId } = getAuth()
    const { error } = await supabase
      .from('purchase_orders')
      .delete()
      .eq('id', id)
      .eq('tenant_id', tenantId)
      .eq('status', 'draft')
    if (error) throw new Error(error.message)
    logAudit({ action: 'delete', entityType: 'purchase_order', entityId: id })
  },

  /**
   * Receive goods for a PO. For each item:
   * 1. Calls inventoryService.receiveBatch → creates inventory_batch + stock_movement + updates inventory_levels (via trigger)
   * 2. Fetches current quantity_received for the PO item, then updates it
   * 3. After all items, recomputes PO status and updates it
   */
  async receivePOItems(
    poId: string,
    supplierId: string,
    warehouseId: string,
    items: ReceiveItemPayload[]
  ): Promise<void> {
    getAuth()  // validate auth

    for (const item of items) {
      if (item.quantityToReceive <= 0) continue

      // 1. Create batch + movement via inventoryService (handles levels via DB trigger)
      await inventoryService.receiveBatch({
        variant_id: item.variantId,
        warehouse_id: warehouseId,
        supplier_id: supplierId,
        batch_number: item.batchNumber,
        quantity_received: item.quantityToReceive,
        cost_per_unit: item.unitCost,
        manufactured_date: item.manufacturedDate || undefined,
        expiry_date: item.expiryDate || undefined,
        purchase_order_id: poId,
        notes: item.notes || undefined,
      })

      // 2. Fetch current quantity_received and update
      const { data: currentItem, error: fetchError } = await supabase
        .from('purchase_order_items')
        .select('quantity_received')
        .eq('id', item.poItemId)
        .single()
      if (fetchError) throw new Error(fetchError.message)

      const newQty = (currentItem?.quantity_received ?? 0) + item.quantityToReceive
      const { error: updateError } = await supabase
        .from('purchase_order_items')
        .update({ quantity_received: newQty } as any)
        .eq('id', item.poItemId)
      if (updateError) throw new Error(updateError.message)
    }

    // 3. Recompute and update PO status
    const { data: allItems, error: allError } = await supabase
      .from('purchase_order_items')
      .select('quantity_ordered, quantity_received')
      .eq('purchase_order_id', poId)
    if (allError) throw new Error(allError.message)

    const allReceived = allItems?.every(i => i.quantity_received >= i.quantity_ordered) ?? false
    const anyReceived = allItems?.some(i => i.quantity_received > 0) ?? false
    const newStatus = allReceived ? 'received' : anyReceived ? 'partially_received' : 'sent'

    const { error: statusError } = await supabase
      .from('purchase_orders')
      .update({ status: newStatus, updated_at: new Date().toISOString() } as any)
      .eq('id', poId)
    if (statusError) throw new Error(statusError.message)
    logAudit({ action: 'receive_items', entityType: 'purchase_order', entityId: poId, newValues: { status: newStatus, items_received: items.length } })
  },

  generateQuoteNumber,

  // ── CUSTOMERS (minimal — Phase 6 will expand into customerService) ─────────

  async getCustomers(search?: string): Promise<Customer[]> {
    const { tenantId } = getAuth()
    let query = supabase
      .from('customers')
      .select('id, name, email, phone, address, is_active, created_at')
      .eq('tenant_id', tenantId)
      .eq('is_active', true)
      .order('name')
      .limit(50)
    if (search) query = query.ilike('name', `%${search}%`)
    const { data, error } = await query
    if (error) throw new Error(error.message)
    return data ?? []
  },

  async createCustomer(payload: { name: string; email: string | null; phone: string | null }): Promise<Customer> {
    const { tenantId } = getAuth()
    const { data, error } = await supabase
      .from('customers')
      .insert({ tenant_id: tenantId, name: payload.name, email: payload.email, phone: payload.phone } as any)
      .select('id, name, email, phone, address, is_active, created_at')
      .single()
    if (error) throw new Error(error.message)
    return data as Customer
  },

  // ── QUOTATIONS — READ ─────────────────────────────────────────────────────

  async getQuotationList(filters: QuotationFilters = {}): Promise<{ data: QuotationSummary[]; total: number }> {
    const { tenantId } = getAuth()
    const { search, status, customerId, dateFrom, dateTo, page = 1, pageSize = 25 } = filters

    let query = supabase
      .from('quotations')
      .select(
        `id, quote_number, status, total, valid_until, created_at, converted_sale_id,
         customers(name), profiles(full_name), quotation_items(id)`,
        { count: 'exact' }
      )
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: false })
      .range((page - 1) * pageSize, page * pageSize - 1)

    if (search) query = query.ilike('quote_number', `%${search}%`)
    if (status) query = query.eq('status', status)
    if (customerId) query = query.eq('customer_id', customerId)
    if (dateFrom) query = query.gte('created_at', dateFrom)
    if (dateTo) query = query.lte('created_at', dateTo)

    const { data, error, count } = await query
    if (error) throw new Error(error.message)
    return { data: (data ?? []) as unknown as QuotationSummary[], total: count ?? 0 }
  },

  async getQuotation(id: string): Promise<QuotationWithDetails> {
    const { tenantId } = getAuth()
    const { data, error } = await supabase
      .from('quotations')
      .select(
        `*, customers(id, name), profiles(id, full_name),
         quotation_items(
           id, variant_id, quantity, unit_price, discount, line_total,
           product_variants(id, sku, price, products(id, name))
         )`
      )
      .eq('id', id)
      .eq('tenant_id', tenantId)
      .single()
    if (error) throw new Error(error.message)
    return data as unknown as QuotationWithDetails
  },

  // ── QUOTATIONS — WRITE ────────────────────────────────────────────────────

  async createQuotation(payload: CreateQuotationPayload): Promise<{ id: string; quote_number: string }> {
    const { tenantId, userId } = getAuth()
    const quoteNumber = await generateQuoteNumber()

    const { data: quote, error: quoteError } = await supabase
      .from('quotations')
      .insert({
        tenant_id: tenantId,
        profile_id: userId,
        customer_id: payload.customerId || null,
        quote_number: quoteNumber,
        status: 'draft',
        subtotal: payload.subtotal,
        discount_amount: payload.discountAmount,
        tax_amount: payload.taxAmount,
        total: payload.total,
        valid_until: payload.validUntil || null,
        notes: payload.notes || null,
      } as any)
      .select('id, quote_number')
      .single()
    if (quoteError) throw new Error(quoteError.message)

    const items = payload.items.map(item => ({
      quotation_id: (quote as any).id,
      variant_id: item.variantId,
      quantity: item.quantity,
      unit_price: item.unitPrice,
      discount: item.discount,
      line_total: item.lineTotal,
    }))
    const { error: itemsError } = await supabase.from('quotation_items').insert(items as any)
    if (itemsError) throw new Error(itemsError.message)

    logAudit({ action: 'create', entityType: 'quotation', entityId: (quote as any).id, newValues: { quote_number: (quote as any).quote_number, customer_id: payload.customerId, total: payload.total } })
    return quote as { id: string; quote_number: string }
  },

  async updateQuotation(id: string, payload: CreateQuotationPayload): Promise<void> {
    const { tenantId } = getAuth()

    const { error } = await supabase
      .from('quotations')
      .update({
        customer_id: payload.customerId || null,
        valid_until: payload.validUntil || null,
        notes: payload.notes || null,
        subtotal: payload.subtotal,
        discount_amount: payload.discountAmount,
        tax_amount: payload.taxAmount,
        total: payload.total,
        updated_at: new Date().toISOString(),
      } as any)
      .eq('id', id)
      .eq('tenant_id', tenantId)
      .eq('status', 'draft')
    if (error) throw new Error(error.message)

    const { error: delError } = await supabase
      .from('quotation_items')
      .delete()
      .eq('quotation_id', id)
    if (delError) throw new Error(delError.message)

    const items = payload.items.map(item => ({
      quotation_id: id,
      variant_id: item.variantId,
      quantity: item.quantity,
      unit_price: item.unitPrice,
      discount: item.discount,
      line_total: item.lineTotal,
    }))
    const { error: itemsError } = await supabase.from('quotation_items').insert(items as any)
    if (itemsError) throw new Error(itemsError.message)
    logAudit({ action: 'update', entityType: 'quotation', entityId: id, newValues: { customer_id: payload.customerId, total: payload.total } })
  },

  async updateQuotationStatus(
    id: string,
    status: 'sent' | 'accepted' | 'rejected' | 'expired' | 'cancelled'
  ): Promise<void> {
    const { tenantId } = getAuth()
    const { error } = await supabase
      .from('quotations')
      .update({ status, updated_at: new Date().toISOString() } as any)
      .eq('id', id)
      .eq('tenant_id', tenantId)
    if (error) throw new Error(error.message)
    logAudit({ action: 'status_change', entityType: 'quotation', entityId: id, newValues: { status } })
  },

  async deleteQuotation(id: string): Promise<void> {
    const { tenantId } = getAuth()
    const { error } = await supabase
      .from('quotations')
      .delete()
      .eq('id', id)
      .eq('tenant_id', tenantId)
      .eq('status', 'draft')
    if (error) throw new Error(error.message)
    logAudit({ action: 'delete', entityType: 'quotation', entityId: id })
  },

  async convertQuotationToSale(
    quotationId: string,
    warehouseId: string
  ): Promise<{ saleId: string; invoiceNumber: string }> {
    const { tenantId, userId } = getAuth()

    const quotation = await documentService.getQuotation(quotationId)
    if (quotation.status !== 'accepted') {
      throw new Error('Only accepted quotations can be converted to a sale')
    }

    const invoiceNumber = await salesService.generateInvoiceNumber()

    const { data: sale, error: saleError } = await supabase
      .from('sales')
      .insert({
        tenant_id: tenantId,
        profile_id: userId,
        warehouse_id: warehouseId,
        customer_id: quotation.customer_id,
        invoice_number: invoiceNumber,
        subtotal: quotation.subtotal,
        discount_amount: quotation.discount_amount,
        tax_amount: quotation.tax_amount,
        total: quotation.total,
        notes: `Converted from quotation ${quotation.quote_number}`,
        status: 'completed',
      } as any)
      .select('id, invoice_number')
      .single()
    if (saleError) throw new Error(saleError.message)
    const saleId = (sale as any).id

    const saleItemRows: Record<string, unknown>[] = []
    const movementRows: Record<string, unknown>[] = []

    for (const item of quotation.quotation_items) {
      const allocs = await salesService.assignBatches(item.variant_id, warehouseId, item.quantity)
      const totalQty = item.quantity
      for (const alloc of allocs) {
        const allocDiscount = totalQty > 0
          ? Number(((item.discount * alloc.quantity) / totalQty).toFixed(2))
          : 0
        const allocLineTotal = Number((item.unit_price * alloc.quantity - allocDiscount).toFixed(2))

        saleItemRows.push({
          sale_id: saleId,
          variant_id: item.variant_id,
          batch_id: alloc.batchId,
          quantity: alloc.quantity,
          unit_price: item.unit_price,
          cost_price: null,
          discount: allocDiscount,
          line_total: allocLineTotal,
        })

        movementRows.push({
          tenant_id: tenantId,
          variant_id: item.variant_id,
          batch_id: alloc.batchId,
          warehouse_id: warehouseId,
          type: 'sale_out',
          quantity: -alloc.quantity,
          reference_type: 'sale',
          reference_id: saleId,
          notes: `Sale converted from quotation ${quotation.quote_number}`,
          performed_by: userId,
        })
      }
    }

    const { error: itemsError } = await supabase.from('sale_items').insert(saleItemRows as any)
    if (itemsError) throw new Error(itemsError.message)

    const { error: movError } = await supabase.from('stock_movements').insert(movementRows as any)
    if (movError) throw new Error(movError.message)

    const { error: quoteError } = await supabase
      .from('quotations')
      .update({
        status: 'converted',
        converted_sale_id: saleId,
        updated_at: new Date().toISOString(),
      } as any)
      .eq('id', quotationId)
    if (quoteError) throw new Error(quoteError.message)

    logAudit({ action: 'convert_to_sale', entityType: 'quotation', entityId: quotationId, newValues: { sale_id: saleId, invoice_number: invoiceNumber } })
    return { saleId, invoiceNumber }
  },

  // ── CREDIT NOTES — READ ───────────────────────────────────────────────────

  async getCreditNoteList(filters: CreditNoteFilters = {}): Promise<{ data: CreditNoteSummary[]; total: number }> {
    const { tenantId } = getAuth()
    const { search, status, page = 1, pageSize = 25 } = filters

    let query = supabase
      .from('credit_notes')
      .select(
        `id, cn_number, amount, reason, status, created_at, return_id, applied_to_sale_id,
         customers(id, name), profiles(full_name),
         sales:applied_to_sale_id(invoice_number)`,
        { count: 'exact' }
      )
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: false })
      .range((page - 1) * pageSize, page * pageSize - 1)

    if (search) query = query.ilike('cn_number', `%${search}%`)
    if (status) query = query.eq('status', status)

    const { data, error, count } = await query
    if (error) throw new Error(error.message)
    return { data: (data ?? []) as unknown as CreditNoteSummary[], total: count ?? 0 }
  },

  // ── CREDIT NOTES — WRITE ──────────────────────────────────────────────────

  async issueCreditNote(payload: {
    customerId: string
    amount: number
    reason: string
  }): Promise<{ id: string; cn_number: string }> {
    const { tenantId, userId } = getAuth()

    const now = new Date()
    const year = now.getFullYear()
    const month = String(now.getMonth() + 1).padStart(2, '0')
    const startOfMonth = `${year}-${month}-01T00:00:00.000Z`
    const { count } = await supabase
      .from('credit_notes')
      .select('*', { count: 'exact', head: true })
      .eq('tenant_id', tenantId)
      .gte('created_at', startOfMonth)
    const seq = String((count ?? 0) + 1).padStart(4, '0')
    const cnNumber = `CN-${year}${month}-${seq}`

    const { data, error } = await supabase
      .from('credit_notes')
      .insert({
        tenant_id: tenantId,
        profile_id: userId,
        customer_id: payload.customerId,
        cn_number: cnNumber,
        amount: payload.amount,
        reason: payload.reason,
        status: 'issued',
      } as any)
      .select('id, cn_number')
      .single()
    if (error) throw new Error(error.message)
    logAudit({ action: 'create', entityType: 'credit_note', entityId: (data as any).id, newValues: { cn_number: (data as any).cn_number, customer_id: payload.customerId, amount: payload.amount } })
    return data as { id: string; cn_number: string }
  },

  async applyCreditNote(cnId: string, saleId: string): Promise<void> {
    const { tenantId } = getAuth()

    const { data: cn, error: cnError } = await supabase
      .from('credit_notes')
      .select('id, cn_number, amount, status')
      .eq('id', cnId)
      .eq('tenant_id', tenantId)
      .single()
    if (cnError) throw new Error(cnError.message)
    if (cn.status !== 'issued') throw new Error('Credit note is not in issued status')

    const { error: payError } = await supabase
      .from('sale_payments')
      .insert({
        sale_id: saleId,
        method: 'store_credit',
        amount: cn.amount,
        reference: cn.cn_number,
      } as any)
    if (payError) throw new Error(payError.message)

    const { error: updateError } = await supabase
      .from('credit_notes')
      .update({ status: 'applied', applied_to_sale_id: saleId } as any)
      .eq('id', cnId)
    if (updateError) throw new Error(updateError.message)
    logAudit({ action: 'apply', entityType: 'credit_note', entityId: cnId, newValues: { applied_to_sale_id: saleId, amount: cn.amount } })
  },

  async voidCreditNote(cnId: string): Promise<void> {
    const { tenantId } = getAuth()
    const { error } = await supabase
      .from('credit_notes')
      .update({ status: 'voided' } as any)
      .eq('id', cnId)
      .eq('tenant_id', tenantId)
      .eq('status', 'issued')
    if (error) throw new Error(error.message)
    logAudit({ action: 'void', entityType: 'credit_note', entityId: cnId })
  },
}

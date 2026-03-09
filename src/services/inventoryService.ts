import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/authStore'
import { logAudit } from '@/lib/auditLog'
import type { InventoryLevel, InventoryBatch, StockMovement, StockMovementType } from '@/types'
import type {
  AdjustStockFormData,
  TransferStockFormData,
  ReceiveBatchFormData,
} from '@/lib/validations'

// Join query for stock levels — brings in variant → product → category
const STOCK_LEVEL_SELECT = `
  *,
  variant:product_variants(
    id, sku, barcode, price, cost_price, is_active, product_id,
    product:products(id, name, sku, category_id, image_url,
      category:categories(id, name)
    ),
    attribute_values:variant_attribute_values(
      value,
      attribute:variant_attributes(name)
    )
  ),
  warehouse:warehouses(id, name)
` as const

// Join query for batches
const BATCH_SELECT = `
  *,
  variant:product_variants(
    id, sku, barcode,
    product:products(id, name, sku)
  ),
  warehouse:warehouses(id, name),
  supplier:suppliers(id, name)
` as const

// Join query for stock movements (read-only log)
const MOVEMENT_SELECT = `
  *,
  variant:product_variants(
    id, sku,
    product:products(id, name)
  ),
  batch:inventory_batches(id, batch_number),
  warehouse:warehouses(id, name),
  performer:profiles(id, full_name)
` as const

interface GetStockLevelsParams {
  tenantId?: string
  warehouseId?: string
  search?: string
  /** 'low' = total_quantity <= reorder_point, 'out' = total_quantity = 0 */
  stockStatus?: 'all' | 'low' | 'out'
  sortBy?: string
  sortDesc?: boolean
  page?: number
  pageSize?: number
}

interface GetStockLevelsResult {
  data: InventoryLevel[]
  total: number
}

interface GetBatchesParams {
  warehouseId?: string
  supplierId?: string
  search?: string
  expiryStatus?: 'all' | 'expiring_soon' | 'expired' | 'no_expiry'
  page?: number
  pageSize?: number
}

interface GetMovementsParams {
  warehouseId?: string
  variantId?: string
  type?: StockMovementType
  dateFrom?: string
  dateTo?: string
  performedBy?: string
  page?: number
  pageSize?: number
}

/**
 * Inventory service — reads stock levels/batches/movements and writes stock mutations.
 *
 * IMPORTANT WRITE RULE:
 * Every stock mutation (adjust, transfer, receive) creates a stock_movement row.
 * DB triggers then update inventory_levels.total_quantity automatically.
 * Never update inventory_levels directly from the frontend.
 *
 * The performed_by field on stock_movements is always the current auth user.
 * We get this from supabase.auth.getUser() before each write.
 */
export const inventoryService = {
  // ===========================================================================
  // READ: Stock Levels
  // ===========================================================================

  /**
   * Paginated stock levels with variant + product + warehouse joins.
   * Supports filtering by warehouse, text search on product/SKU, and stock status.
   */
  async getStockLevels(params: GetStockLevelsParams): Promise<GetStockLevelsResult> {
    const {
      tenantId,
      warehouseId,
      search,
      stockStatus = 'all',
      sortDesc = false,
      page = 0,
      pageSize = 25,
    } = params

    const hasActiveFilter = !!search || (stockStatus && stockStatus !== 'all')

    if (hasActiveFilter && tenantId) {
      // Use server-side RPC for correct pagination count when filtering
      const { data: rpcResult, error: rpcErr } = await (supabase.rpc as any)(
        'search_inventory_levels',
        {
          p_tenant_id: tenantId,
          p_warehouse_id: warehouseId ?? null,
          p_search: search ?? '',
          p_stock_status: stockStatus ?? 'all',
          p_page: page + 1,        // RPC uses 1-based pages
          p_page_size: pageSize,
        }
      )
      if (rpcErr) throw new Error(rpcErr.message)

      if (!rpcResult?.ids || rpcResult.ids.length === 0) {
        return { data: [], total: rpcResult?.total ?? 0 }
      }

      const { data, error } = await supabase
        .from('inventory_levels')
        .select(STOCK_LEVEL_SELECT)
        .in('id', rpcResult.ids)
        .order('last_updated', { ascending: !sortDesc })

      if (error) throw new Error(error.message)
      return { data: (data ?? []) as InventoryLevel[], total: rpcResult.total }
    }

    // No active search/status filter — use direct query with server-side count
    let query = supabase
      .from('inventory_levels')
      .select(STOCK_LEVEL_SELECT, { count: 'exact' })

    if (warehouseId) {
      query = query.eq('warehouse_id', warehouseId)
    }

    if (stockStatus === 'out') {
      query = query.eq('total_quantity', 0)
    } else if (stockStatus === 'low') {
      // total_quantity <= reorder_point AND total_quantity > 0
      query = query.gt('reorder_point', 0).gt('total_quantity', 0)
    }

    query = query
      .order('last_updated', { ascending: !sortDesc })
      .range(page * pageSize, (page + 1) * pageSize - 1)

    const { data, error, count } = await query

    if (error) throw new Error(error.message)

    return { data: (data ?? []) as InventoryLevel[], total: count ?? 0 }
  },

  /**
   * Summary KPI counts for the StockLevels page header cards.
   */
  async getStockSummary(warehouseId?: string): Promise<{
    totalSkus: number
    totalUnits: number
    lowStock: number
    outOfStock: number
  }> {
    let query = supabase.from('inventory_levels').select('total_quantity, reorder_point')
    if (warehouseId) query = query.eq('warehouse_id', warehouseId)

    const { data, error } = await query
    if (error) throw new Error(error.message)

    const rows = data ?? []
    return {
      totalSkus: rows.length,
      totalUnits: rows.reduce((sum, r) => sum + (r.total_quantity ?? 0), 0),
      lowStock: rows.filter((r) => r.total_quantity > 0 && r.reorder_point > 0 && r.total_quantity <= r.reorder_point).length,
      outOfStock: rows.filter((r) => r.total_quantity === 0).length,
    }
  },

  /**
   * Update reorder_point and reorder_quantity for a stock level row.
   * Called from inline edit on the StockLevels DataTable.
   */
  async updateReorderSettings(
    levelId: string,
    reorderPoint: number,
    reorderQuantity: number
  ): Promise<void> {
    const { error } = await supabase
      .from('inventory_levels')
      .update({
        reorder_point: reorderPoint,
        reorder_quantity: reorderQuantity,
        last_updated: new Date().toISOString(),
      })
      .eq('id', levelId)

    if (error) throw new Error(error.message)
    logAudit({ action: 'update', entityType: 'inventory_level', entityId: levelId, newValues: { reorder_point: reorderPoint, reorder_quantity: reorderQuantity } })
  },

  // ===========================================================================
  // READ: Batches
  // ===========================================================================

  /**
   * Paginated batch list with expiry filtering.
   * expiryStatus: 'expiring_soon' = expiry within 30 days, 'expired' = past today.
   */
  async getBatches(params: GetBatchesParams): Promise<{ data: InventoryBatch[]; total: number }> {
    const {
      warehouseId,
      supplierId,
      search,
      expiryStatus = 'all',
      page = 0,
      pageSize = 25,
    } = params

    const today = new Date().toISOString().slice(0, 10)
    const in30Days = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)

    let query = supabase
      .from('inventory_batches')
      .select(BATCH_SELECT, { count: 'exact' })
      .gt('quantity_remaining', 0) // Only show batches with remaining stock

    if (warehouseId) query = query.eq('warehouse_id', warehouseId)
    if (supplierId) query = query.eq('supplier_id', supplierId)

    if (expiryStatus === 'expired') {
      query = query.lt('expiry_date', today).not('expiry_date', 'is', null)
    } else if (expiryStatus === 'expiring_soon') {
      query = query
        .gte('expiry_date', today)
        .lte('expiry_date', in30Days)
    } else if (expiryStatus === 'no_expiry') {
      query = query.is('expiry_date', null)
    }

    query = query
      .order('received_at', { ascending: false })
      .range(page * pageSize, (page + 1) * pageSize - 1)

    const { data, error, count } = await query
    if (error) throw new Error(error.message)

    let filtered = (data ?? []) as InventoryBatch[]
    if (search) {
      const lower = search.toLowerCase()
      filtered = filtered.filter((b) => {
        const variant = b.variant as { sku?: string; product?: { name?: string } }
        return (
          b.batch_number?.toLowerCase().includes(lower) ||
          variant?.sku?.toLowerCase().includes(lower) ||
          (variant?.product as { name?: string })?.name?.toLowerCase().includes(lower)
        )
      })
    }

    return { data: filtered, total: count ?? 0 }
  },

  // ===========================================================================
  // READ: Stock Movements
  // ===========================================================================

  /**
   * Paginated movement log — read-only, used for audit/reporting.
   */
  async getMovements(params: GetMovementsParams): Promise<{ data: StockMovement[]; total: number }> {
    const {
      warehouseId,
      variantId,
      type,
      dateFrom,
      dateTo,
      performedBy,
      page = 0,
      pageSize = 50,
    } = params

    let query = supabase
      .from('stock_movements')
      .select(MOVEMENT_SELECT, { count: 'exact' })

    if (warehouseId) query = query.eq('warehouse_id', warehouseId)
    if (variantId) query = query.eq('variant_id', variantId)
    if (type) query = query.eq('type', type)
    if (dateFrom) query = query.gte('created_at', dateFrom)
    if (dateTo) query = query.lte('created_at', dateTo + 'T23:59:59Z')
    if (performedBy) query = query.eq('performed_by', performedBy)

    query = query
      .order('created_at', { ascending: false })
      .range(page * pageSize, (page + 1) * pageSize - 1)

    const { data, error, count } = await query
    if (error) throw new Error(error.message)
    return { data: (data ?? []) as StockMovement[], total: count ?? 0 }
  },

  // ===========================================================================
  // WRITE: Stock Mutations
  // ===========================================================================

  /**
   * Adjust stock for a variant in a warehouse.
   *
   * Types:
   *   Add    → inserts 'adjustment' movement with positive quantity
   *   Remove → inserts 'adjustment' movement with negative quantity
   *   Set    → calculates delta from current level, inserts 'adjustment' movement
   *
   * DB trigger on stock_movements insert updates inventory_levels.total_quantity.
   */
  async adjustStock(variantId: string, form: AdjustStockFormData): Promise<void> {
    const { data: userData } = await supabase.auth.getUser()
    const userId = userData?.user?.id
    if (!userId) throw new Error('Not authenticated')
    const tenantId = useAuthStore.getState().profile!.tenant_id

    let movementQuantity: number

    if (form.type === 'Set') {
      // Get current quantity to compute delta
      const { data: level, error: levelError } = await supabase
        .from('inventory_levels')
        .select('total_quantity')
        .eq('variant_id', variantId)
        .eq('warehouse_id', form.warehouse_id)
        .single()

      // If no level exists yet, treat current as 0
      const current = levelError ? 0 : (level?.total_quantity ?? 0)
      movementQuantity = form.quantity - current

      if (movementQuantity === 0) return // No change needed
    } else {
      movementQuantity = form.type === 'Add' ? form.quantity : -form.quantity
    }

    const { error } = await supabase
      .from('stock_movements')
      .insert({
        tenant_id: tenantId,
        variant_id: variantId,
        warehouse_id: form.warehouse_id,
        batch_id: form.batch_id ?? null,
        type: 'adjustment' as StockMovementType,
        quantity: movementQuantity,
        notes: form.reason,
        performed_by: userId,
      })

    if (error) throw new Error(error.message)
    logAudit({ action: 'adjust_stock', entityType: 'stock_movement', newValues: { variant_id: variantId, warehouse_id: form.warehouse_id, type: form.type, quantity: movementQuantity, reason: form.reason } })
  },

  /**
   * Transfer stock from one warehouse to another.
   *
   * Creates TWO movement rows:
   *   1. transfer_out (negative) on source warehouse
   *   2. transfer_in (positive) on destination warehouse
   *
   * DB triggers handle inventory_levels and batch quantity updates.
   */
  async transferStock(variantId: string, form: TransferStockFormData): Promise<void> {
    const { data: userData } = await supabase.auth.getUser()
    const userId = userData?.user?.id
    if (!userId) throw new Error('Not authenticated')
    const tenantId = useAuthStore.getState().profile!.tenant_id

    const baseMovement = {
      tenant_id: tenantId,
      variant_id: variantId,
      batch_id: form.batch_id ?? null,
      notes: form.notes ?? null,
      performed_by: userId,
    }

    // Insert transfer_out
    const { error: outError } = await supabase
      .from('stock_movements')
      .insert({
        ...baseMovement,
        warehouse_id: form.source_warehouse_id,
        type: 'transfer_out' as StockMovementType,
        quantity: -form.quantity,
      })

    if (outError) throw new Error(`Transfer out failed: ${outError.message}`)

    // Insert transfer_in
    const { error: inError } = await supabase
      .from('stock_movements')
      .insert({
        ...baseMovement,
        warehouse_id: form.dest_warehouse_id,
        type: 'transfer_in' as StockMovementType,
        quantity: form.quantity,
      })

    if (inError) throw new Error(`Transfer in failed: ${inError.message}`)
    logAudit({ action: 'transfer_stock', entityType: 'stock_movement', newValues: { variant_id: variantId, source: form.source_warehouse_id, destination: form.dest_warehouse_id, quantity: form.quantity } })
  },

  /**
   * Receive stock: create an inventory_batch + a purchase_in movement.
   *
   * Steps:
   *   1. Insert inventory_batches row (batch_number, qty, cost, dates, supplier)
   *   2. Insert stock_movements row (purchase_in, positive quantity, batch_id = new batch)
   *
   * DB trigger updates inventory_levels.total_quantity.
   */
  async receiveBatch(form: ReceiveBatchFormData): Promise<InventoryBatch> {
    const { data: userData } = await supabase.auth.getUser()
    const userId = userData?.user?.id
    if (!userId) throw new Error('Not authenticated')
    const tenantId = useAuthStore.getState().profile!.tenant_id

    // 1. Insert batch
    const { data: batch, error: batchError } = await supabase
      .from('inventory_batches')
      .insert({
        tenant_id: tenantId,
        variant_id: form.variant_id,
        warehouse_id: form.warehouse_id,
        supplier_id: form.supplier_id ?? null,
        batch_number: form.batch_number,
        quantity_received: form.quantity_received,
        quantity_remaining: form.quantity_received,
        cost_per_unit: form.cost_per_unit ?? null,
        manufactured_date: form.manufactured_date ?? null,
        expiry_date: form.expiry_date ?? null,
      })
      .select()
      .single()

    if (batchError) throw new Error(batchError.message)
    const newBatch = batch as InventoryBatch

    // 2. Insert purchase_in movement linked to the new batch
    const { error: movError } = await supabase
      .from('stock_movements')
      .insert({
        tenant_id: tenantId,
        variant_id: form.variant_id,
        warehouse_id: form.warehouse_id,
        batch_id: newBatch.id,
        type: 'purchase_in' as StockMovementType,
        quantity: form.quantity_received,
        reference_type: form.purchase_order_id ? 'purchase_order' : null,
        reference_id: form.purchase_order_id ?? null,
        notes: form.notes ?? null,
        performed_by: userId,
      })

    if (movError) throw new Error(movError.message)
    logAudit({ action: 'receive_batch', entityType: 'inventory_batch', entityId: newBatch.id, newValues: { batch_number: form.batch_number, variant_id: form.variant_id, warehouse_id: form.warehouse_id, quantity: form.quantity_received } })
    return newBatch
  },
}

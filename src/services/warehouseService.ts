import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/authStore'
import { logAudit } from '@/lib/auditLog'
import type { Warehouse } from '@/types'
import type { WarehouseFormData } from '@/lib/validations'

/**
 * Warehouse service — CRUD for warehouses.
 *
 * Business rules:
 * - Only one warehouse can be is_default at a time. When setting a new
 *   default, the service clears the old default first.
 * - Warehouses with stock cannot be deleted — only deactivated.
 *   Use hasStock() to check before attempting delete.
 * - The UI store (uiStore.activeWarehouseId) tracks the active warehouse
 *   for POS mode. The default warehouse is pre-selected on first login.
 */
export const warehouseService = {
  /**
   * Get all warehouses ordered by default first, then name.
   */
  async getAll(): Promise<Warehouse[]> {
    const { data, error } = await supabase
      .from('warehouses')
      .select('*')
      .order('is_default', { ascending: false })
      .order('name', { ascending: true })

    if (error) throw new Error(error.message)
    return (data ?? []) as Warehouse[]
  },

  /**
   * Create a new warehouse.
   * If is_default is true, clears the existing default first.
   */
  async create(values: WarehouseFormData): Promise<Warehouse> {
    if (values.is_default) {
      await warehouseService._clearDefault()
    }

    const tenantId = useAuthStore.getState().profile!.tenant_id

    const { data, error } = await supabase
      .from('warehouses')
      .insert({
        name: values.name,
        address: values.address ?? null,
        is_default: values.is_default,
        is_active: values.is_active,
        tenant_id: tenantId,
      })
      .select()
      .single()

    if (error) throw new Error(error.message)
    logAudit({ action: 'create', entityType: 'warehouse', entityId: (data as Warehouse).id, newValues: { name: values.name, is_default: values.is_default } })
    return data as Warehouse
  },

  /**
   * Update a warehouse.
   * If setting as default, clears existing default first.
   */
  async update(id: string, values: WarehouseFormData): Promise<Warehouse> {
    if (values.is_default) {
      await warehouseService._clearDefault(id)
    }

    const { data, error } = await supabase
      .from('warehouses')
      .update({
        name: values.name,
        address: values.address ?? null,
        is_default: values.is_default,
        is_active: values.is_active,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single()

    if (error) throw new Error(error.message)
    logAudit({ action: 'update', entityType: 'warehouse', entityId: id, newValues: { name: values.name, is_default: values.is_default } })
    return data as Warehouse
  },

  /**
   * Delete a warehouse.
   * MUST check hasStock() first — throws if stock exists.
   */
  async delete(id: string): Promise<void> {
    const stockExists = await warehouseService.hasStock(id)
    if (stockExists) {
      throw new Error(
        'This warehouse has existing stock and cannot be deleted. Deactivate it instead.'
      )
    }

    const { error } = await supabase
      .from('warehouses')
      .delete()
      .eq('id', id)

    if (error) throw new Error(error.message)
    logAudit({ action: 'delete', entityType: 'warehouse', entityId: id })
  },

  /**
   * Toggle is_active on a warehouse (safer than deleting when stock exists).
   */
  async setActive(id: string, isActive: boolean): Promise<void> {
    const { error } = await supabase
      .from('warehouses')
      .update({ is_active: isActive, updated_at: new Date().toISOString() })
      .eq('id', id)

    if (error) throw new Error(error.message)
    logAudit({ action: 'update', entityType: 'warehouse', entityId: id, newValues: { is_active: isActive } })
  },

  /**
   * Returns true if any inventory_level with total_quantity > 0 exists
   * for this warehouse. Used to block deletes.
   */
  async hasStock(warehouseId: string): Promise<boolean> {
    const { count, error } = await supabase
      .from('inventory_levels')
      .select('id', { count: 'exact', head: true })
      .eq('warehouse_id', warehouseId)
      .gt('total_quantity', 0)

    if (error) throw new Error(error.message)
    return (count ?? 0) > 0
  },

  /**
   * Get warehouses accessible to the current user.
   * If the RPC finds warehouse restrictions, returns only those warehouses.
   * Falls back to getAll() if the RPC fails or returns nothing.
   */
  async getAccessible(): Promise<Warehouse[]> {
    const userId = useAuthStore.getState().profile?.id
    if (!userId) return []

    const { data, error } = await (supabase.rpc as any)(
      'get_accessible_warehouses',
      { p_user_id: userId }
    ) as { data: Array<{ warehouse_id: string }> | null; error: any }

    if (error || !data) return warehouseService.getAll()

    const allowedIds = new Set(data.map((r: any) => r.warehouse_id))
    const all = await warehouseService.getAll()
    return all.filter(w => allowedIds.has(w.id))
  },

  // ---------------------------------------------------------------------------
  // Internal helpers
  // ---------------------------------------------------------------------------

  /**
   * Set is_default = false on all warehouses except excludeId.
   * Called before setting a new default to enforce the single-default rule.
   */
  async _clearDefault(excludeId?: string): Promise<void> {
    let query = supabase
      .from('warehouses')
      .update({ is_default: false })
      .eq('is_default', true)

    if (excludeId) {
      query = query.neq('id', excludeId)
    }

    const { error } = await query
    if (error) throw new Error(error.message)
  },
}

import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/authStore'
import { logAudit } from '@/lib/auditLog'
import type { TenantSettings } from '@/types'

/**
 * Settings service — Tenant profile updates & settings management.
 *
 * Business rules:
 * - Only users with admin.manage_settings can edit tenant data
 * - tenants.settings is a JSONB column storing POS/document config
 * - After any update, the caller should call authStore.refreshProfile()
 *   to sync the global state
 */
export const settingsService = {
  /**
   * Update core tenant fields (name, currency, timezone, logo_url).
   */
  async updateTenant(
    tenantId: string,
    fields: {
      name?: string
      currency?: string
      timezone?: string
      logo_url?: string | null
    }
  ): Promise<void> {
    const { error } = await supabase
      .from('tenants')
      .update({
        ...fields,
        updated_at: new Date().toISOString(),
      })
      .eq('id', tenantId)

    if (error) throw new Error(error.message)
    logAudit({ action: 'update', entityType: 'tenant', entityId: tenantId, newValues: fields })
  },

  /**
   * Update the tenants.settings JSONB column (tax, prefixes, receipt footer).
   * Merges with existing settings so partial updates are safe.
   */
  async updateTenantSettings(
    tenantId: string,
    settings: TenantSettings
  ): Promise<void> {
    // Read current settings first to merge
    const { data: tenant, error: readError } = await supabase
      .from('tenants')
      .select('settings')
      .eq('id', tenantId)
      .single()

    if (readError) throw new Error(readError.message)

    const merged = {
      ...(tenant?.settings as Record<string, unknown> ?? {}),
      ...settings,
    }

    const { error } = await supabase
      .from('tenants')
      .update({
        settings: merged,
        updated_at: new Date().toISOString(),
      })
      .eq('id', tenantId)

    if (error) throw new Error(error.message)
    logAudit({ action: 'update_settings', entityType: 'tenant', entityId: tenantId, newValues: settings })
  },

  /**
   * Update the current user's profile fields.
   */
  async updateProfile(
    profileId: string,
    fields: {
      full_name?: string
      phone?: string | null
      avatar_url?: string | null
    }
  ): Promise<void> {
    const { error } = await supabase
      .from('profiles')
      .update({
        ...fields,
        updated_at: new Date().toISOString(),
      })
      .eq('id', profileId)

    if (error) throw new Error(error.message)
  },

  /**
   * Delete all sales data for the current tenant.
   * Cascades through sale_items, sale_payments, returns, return_items.
   */
  async deleteAllSalesData(): Promise<void> {
    const tenantId = useAuthStore.getState().profile?.tenant_id
    if (!tenantId) throw new Error('No tenant found')

    // Delete returns first (references sales)
    const { error: returnErr } = await supabase
      .from('returns')
      .delete()
      .eq('tenant_id', tenantId)
    if (returnErr) throw new Error(`Failed to delete returns: ${returnErr.message}`)

    // Delete sales (cascades to sale_items, sale_payments)
    const { error: salesErr } = await supabase
      .from('sales')
      .delete()
      .eq('tenant_id', tenantId)
    if (salesErr) throw new Error(`Failed to delete sales: ${salesErr.message}`)
    logAudit({ action: 'delete_all', entityType: 'sales', newValues: { tenant_id: tenantId } })
  },

  /**
   * Delete all products for the current tenant.
   * Cascades through product_variants, variant_attribute_values.
   */
  async deleteAllProducts(): Promise<void> {
    const tenantId = useAuthStore.getState().profile?.tenant_id
    if (!tenantId) throw new Error('No tenant found')

    const { error } = await supabase
      .from('products')
      .delete()
      .eq('tenant_id', tenantId)
    if (error) throw new Error(`Failed to delete products: ${error.message}`)
    logAudit({ action: 'delete_all', entityType: 'products', newValues: { tenant_id: tenantId } })
  },
}

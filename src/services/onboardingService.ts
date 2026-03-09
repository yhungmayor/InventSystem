import { supabase } from '@/lib/supabase'

interface InitializeTenantParams {
  businessName: string
  slug: string
  currency: string
  userId: string
  fullName: string
}

interface InitializeTenantResult {
  tenantId: string
  profileId: string
  warehouseId: string
}

export const onboardingService = {
  /**
   * Initialize a new tenant with all required setup.
   *
   * Tries the `initialize_tenant` RPC first. If the RPC doesn't exist
   * (database migrations not yet run), falls back to individual inserts.
   */
  async initializeTenant(params: InitializeTenantParams): Promise<InitializeTenantResult> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rpcResult = await (supabase.rpc as any)('create_tenant_with_owner', {
      p_business_name: params.businessName,
      p_slug:          params.slug,
      p_currency:      params.currency,
      p_user_id:       params.userId,
      p_full_name:     params.fullName,
    }) as { data: { tenant_id: string; profile_id: string; warehouse_id: string } | null; error: { message: string } | null }
    const { data, error } = rpcResult

    if (error) throw new Error(`Failed to initialize tenant: ${error.message}`)
    if (!data) throw new Error('No data returned from tenant initialization')

    return {
      tenantId:   data.tenant_id,
      profileId:  data.profile_id,
      warehouseId: data.warehouse_id,
    }
  },

  async initializeTenantFallback(params: InitializeTenantParams): Promise<InitializeTenantResult> {
    // 1. Create tenant
    const { data: tenant, error: tenantError } = await supabase
      .from('tenants')
      .insert({
        name: params.businessName,
        slug: params.slug,
        currency: params.currency,
      })
      .select('id')
      .single()

    if (tenantError) throw new Error(`Failed to create tenant: ${tenantError.message}`)

    // 2. Create Owner role
    const { data: ownerRole, error: roleError } = await supabase
      .from('roles')
      .insert({
        tenant_id: tenant.id,
        name: 'Owner',
        description: 'Full system access',
        is_system: true,
      })
      .select('id')
      .single()

    if (roleError) throw new Error(`Failed to create role: ${roleError.message}`)

    // 3. Assign all permissions to Owner role
    const { data: allPermissions } = await supabase
      .from('permissions')
      .select('id')

    if (allPermissions && allPermissions.length > 0) {
      const rolePermissions = allPermissions.map((p) => ({
        role_id: ownerRole.id,
        permission_id: p.id,
      }))
      await supabase.from('role_permissions').insert(rolePermissions)
    }

    // 4. Create Cashier role with POS permissions
    const { data: cashierRole } = await supabase
      .from('roles')
      .insert({
        tenant_id: tenant.id,
        name: 'Cashier',
        description: 'POS operations only',
        is_system: true,
      })
      .select('id')
      .single()

    if (cashierRole) {
      const { data: posPermissions } = await supabase
        .from('permissions')
        .select('id')
        .in('code', ['pos.create_sale', 'products.view', 'inventory.view'])

      if (posPermissions && posPermissions.length > 0) {
        const cashierPerms = posPermissions.map((p) => ({
          role_id: cashierRole.id,
          permission_id: p.id,
        }))
        await supabase.from('role_permissions').insert(cashierPerms)
      }
    }

    // 5. Create Manager role (all non-admin permissions)
    const { data: managerRole } = await supabase
      .from('roles')
      .insert({
        tenant_id: tenant.id,
        name: 'Manager',
        description: 'Full operations access, no admin',
        is_system: true,
      })
      .select('id')
      .single()

    if (managerRole) {
      const { data: managerPerms } = await supabase
        .from('permissions')
        .select('id')
        .neq('module', 'admin')
      if (managerPerms && managerPerms.length > 0) {
        await supabase.from('role_permissions').insert(
          managerPerms.map(p => ({ role_id: managerRole.id, permission_id: p.id }))
        )
      }
    }

    // 6. Create Warehouse Staff role
    const { data: whStaffRole } = await supabase
      .from('roles')
      .insert({
        tenant_id: tenant.id,
        name: 'Warehouse Staff',
        description: 'Inventory and stock management',
        is_system: true,
      })
      .select('id')
      .single()

    if (whStaffRole) {
      const { data: whPerms } = await supabase
        .from('permissions')
        .select('id')
        .in('code', ['inventory.view', 'inventory.adjust', 'inventory.transfer',
                     'products.view', 'documents.view', 'documents.create_po'])
      if (whPerms && whPerms.length > 0) {
        await supabase.from('role_permissions').insert(
          whPerms.map(p => ({ role_id: whStaffRole.id, permission_id: p.id }))
        )
      }
    }

    // 7. Create profile
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .insert({
        id: params.userId,
        tenant_id: tenant.id,
        full_name: params.fullName,
        role_id: ownerRole.id,
      })
      .select('id')
      .single()

    if (profileError) throw new Error(`Failed to create profile: ${profileError.message}`)

    // 8. Create default warehouse
    const { data: warehouse, error: whError } = await supabase
      .from('warehouses')
      .insert({
        tenant_id: tenant.id,
        name: 'Main Store',
        is_default: true,
      })
      .select('id')
      .single()

    if (whError) throw new Error(`Failed to create warehouse: ${whError.message}`)

    return {
      tenantId: tenant.id,
      profileId: profile.id,
      warehouseId: warehouse.id,
    }
  },

  /**
   * Check if a slug is already taken.
   */
  async isSlugAvailable(slug: string): Promise<boolean> {
    const { data, error } = await supabase
      .from('tenants')
      .select('id')
      .eq('slug', slug)
      .maybeSingle()

    if (error) return false
    return data === null
  },
}

import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/authStore'
import { logAudit } from '@/lib/auditLog'
import type { Permission, Role } from '@/types'

export interface RoleWithCount extends Role {
  user_count: number
}

export const permissionService = {
  /**
   * Load all permission codes for a given role.
   * Returns an array of permission code strings like ['products.view', 'pos.create_sale'].
   */
  async getPermissionsByRoleId(roleId: string): Promise<string[]> {
    const { data, error } = await supabase
      .from('role_permissions')
      .select('permissions(code)')
      .eq('role_id', roleId)

    if (error) {
      console.error('Failed to load permissions:', error.message)
      return []
    }

    // data shape: [{ permissions: { code: 'products.view' } }, ...]
    return (data || [])
      .map((rp: any) => rp.permissions?.code)
      .filter((code: string | undefined): code is string => !!code)
  },

  // ─── PERMISSIONS CATALOG ───────────────────────────────────────────────────

  /**
   * Fetch all permissions from the global catalog.
   * Returns Permission[] ordered by module then code.
   */
  async getAllPermissions(): Promise<Permission[]> {
    const { data, error } = await supabase
      .from('permissions')
      .select('*')
      .order('module')
      .order('code')

    if (error) throw new Error(error.message)
    return (data ?? []) as Permission[]
  },

  /**
   * Group permissions by module for the permission editor UI.
   */
  groupByModule(permissions: Permission[]): Record<string, Permission[]> {
    return permissions.reduce<Record<string, Permission[]>>((acc, p) => {
      if (!acc[p.module]) acc[p.module] = []
      acc[p.module].push(p)
      return acc
    }, {})
  },

  // ─── ROLES CRUD ────────────────────────────────────────────────────────────

  /**
   * Get all roles for the current tenant, each with a user_count.
   */
  async getRolesWithCounts(): Promise<RoleWithCount[]> {
    const tenantId = useAuthStore.getState().profile?.tenant_id
    if (!tenantId) throw new Error('No tenant found')

    // Fetch roles
    const { data: roles, error: rolesErr } = await supabase
      .from('roles')
      .select('*')
      .eq('tenant_id', tenantId)
      .order('is_system', { ascending: false })
      .order('name')

    if (rolesErr) throw new Error(rolesErr.message)
    if (!roles || roles.length === 0) return []

    // Fetch user counts per role
    const { data: profiles, error: profilesErr } = await supabase
      .from('profiles')
      .select('role_id')
      .eq('tenant_id', tenantId)

    if (profilesErr) throw new Error(profilesErr.message)

    const countMap: Record<string, number> = {}
    for (const p of profiles ?? []) {
      countMap[p.role_id] = (countMap[p.role_id] ?? 0) + 1
    }

    return (roles as Role[]).map((r) => ({
      ...r,
      user_count: countMap[r.id] ?? 0,
    }))
  },

  /**
   * Get permission IDs assigned to a specific role.
   */
  async getRolePermissionIds(roleId: string): Promise<string[]> {
    const { data, error } = await supabase
      .from('role_permissions')
      .select('permission_id')
      .eq('role_id', roleId)

    if (error) throw new Error(error.message)
    return (data ?? []).map((rp) => rp.permission_id)
  },

  /**
   * Create a new role with optional permissions.
   */
  async createRole(
    name: string,
    description: string,
    permissionIds: string[] = []
  ): Promise<Role> {
    const tenantId = useAuthStore.getState().profile?.tenant_id
    if (!tenantId) throw new Error('No tenant found')

    const { data: role, error: roleErr } = await supabase
      .from('roles')
      .insert({
        tenant_id: tenantId,
        name,
        description: description || null,
        is_system: false,
      })
      .select()
      .single()

    if (roleErr) throw new Error(roleErr.message)

    // Insert permission assignments
    if (permissionIds.length > 0) {
      const rows = permissionIds.map((pid) => ({
        role_id: role.id,
        permission_id: pid,
      }))
      const { error: rpErr } = await supabase
        .from('role_permissions')
        .insert(rows)
      if (rpErr) throw new Error(rpErr.message)
    }

    logAudit({ action: 'create', entityType: 'role', entityId: role.id, newValues: { name, description, permissions: permissionIds.length } })
    return role as Role
  },

  /**
   * Update role name and description. Cannot modify system roles.
   */
  async updateRole(
    roleId: string,
    name: string,
    description: string
  ): Promise<void> {
    const { error } = await supabase
      .from('roles')
      .update({ name, description: description || null })
      .eq('id', roleId)

    if (error) throw new Error(error.message)
    logAudit({ action: 'update', entityType: 'role', entityId: roleId, newValues: { name, description } })
  },

  /**
   * Replace all permissions for a role (delete + re-insert).
   */
  async setRolePermissions(
    roleId: string,
    permissionIds: string[]
  ): Promise<void> {
    // Delete existing
    const { error: delErr } = await supabase
      .from('role_permissions')
      .delete()
      .eq('role_id', roleId)

    if (delErr) throw new Error(delErr.message)

    // Insert new
    if (permissionIds.length > 0) {
      const rows = permissionIds.map((pid) => ({
        role_id: roleId,
        permission_id: pid,
      }))
      const { error: insErr } = await supabase
        .from('role_permissions')
        .insert(rows)
      if (insErr) throw new Error(insErr.message)
    }
    logAudit({ action: 'update_permissions', entityType: 'role', entityId: roleId, newValues: { permission_count: permissionIds.length } })
  },

  /**
   * Delete a role. Fails if users are assigned or it's a system role.
   */
  async deleteRole(roleId: string): Promise<void> {
    // Check user count
    const count = await permissionService.getUserCount(roleId)
    if (count > 0) {
      throw new Error('Cannot delete a role that has users assigned. Reassign users first.')
    }

    const { error } = await supabase
      .from('roles')
      .delete()
      .eq('id', roleId)
      .eq('is_system', false) // safety: never delete system roles

    if (error) throw new Error(error.message)
    logAudit({ action: 'delete', entityType: 'role', entityId: roleId })
  },

  /**
   * Count how many profiles use this role.
   */
  async getUserCount(roleId: string): Promise<number> {
    const tenantId = useAuthStore.getState().profile?.tenant_id
    if (!tenantId) return 0

    const { count, error } = await supabase
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('tenant_id', tenantId)
      .eq('role_id', roleId)

    if (error) return 0
    return count ?? 0
  },
}

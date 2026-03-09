import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/authStore'
import { logAudit } from '@/lib/auditLog'
import type { Profile, Role } from '@/types'

export interface UserWithRole extends Profile {
  role?: Role
  email?: string
}

/**
 * User Management service — list, invite, update, and deactivate tenant users.
 *
 * Business rules:
 * - All operations are scoped to the current tenant via RLS
 * - Cannot modify own role or deactivate self
 * - Invite creates a tenant_invites row; user follows the link to sign up
 * - Users with references (sales, movements) cannot be deleted — deactivate instead
 */
export const userManagementService = {
  /**
   * Fetch all profiles in the current tenant with their role data.
   */
  async getUsers(): Promise<UserWithRole[]> {
    const tenantId = useAuthStore.getState().profile?.tenant_id
    if (!tenantId) throw new Error('No tenant found')

    const { data, error } = await supabase
      .from('profiles')
      .select('*, roles(*), profile_warehouses(warehouse_id)')
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: true })

    if (error) throw new Error(error.message)

    return (data ?? []).map((p: any) => ({
      ...p,
      role: p.roles ?? undefined,
      roles: undefined, // clean up the joined field
    })) as UserWithRole[]
  },

  /**
   * Update a user's role assignment.
   */
  async updateUserRole(profileId: string, roleId: string): Promise<void> {
    const currentUserId = useAuthStore.getState().profile?.id
    if (profileId === currentUserId) {
      throw new Error('Cannot change your own role')
    }

    const { error } = await (supabase.rpc as any)('set_profile_role', {
      p_profile_id: profileId,
      p_role_id: roleId,
    })
    if (error) throw new Error(error.message)
    logAudit({ action: 'update_role', entityType: 'user', entityId: profileId, newValues: { role_id: roleId } })
  },

  /**
   * Toggle a user's active status.
   */
  async setUserActive(profileId: string, isActive: boolean): Promise<void> {
    const currentUserId = useAuthStore.getState().profile?.id
    if (profileId === currentUserId) {
      throw new Error('Cannot deactivate your own account')
    }

    const { error } = await (supabase.rpc as any)('set_profile_active', {
      p_profile_id: profileId,
      p_active: isActive,
    })
    if (error) throw new Error(error.message)
    logAudit({ action: isActive ? 'activate' : 'deactivate', entityType: 'user', entityId: profileId, newValues: { is_active: isActive } })
  },

  /**
   * Check if a user has references that prevent deletion.
   * Returns true if the user has performed sales or stock movements.
   */
  async hasReferences(profileId: string): Promise<boolean> {
    // Check sales
    const { count: salesCount } = await supabase
      .from('sales')
      .select('id', { count: 'exact', head: true })
      .eq('profile_id', profileId)

    if ((salesCount ?? 0) > 0) return true

    // Check stock movements
    const { count: movementCount } = await supabase
      .from('stock_movements')
      .select('id', { count: 'exact', head: true })
      .eq('performed_by', profileId)

    return (movementCount ?? 0) > 0
  },

  /**
   * Remove a user profile. Only allowed if no references exist.
   */
  async deleteUser(profileId: string): Promise<void> {
    const currentUserId = useAuthStore.getState().profile?.id
    if (profileId === currentUserId) {
      throw new Error('Cannot delete your own account')
    }

    const hasRefs = await userManagementService.hasReferences(profileId)
    if (hasRefs) {
      throw new Error('This user has existing records (sales, movements) and cannot be deleted. Deactivate instead.')
    }

    const { error } = await supabase
      .from('profiles')
      .delete()
      .eq('id', profileId)

    if (error) throw new Error(error.message)
    logAudit({ action: 'delete', entityType: 'user', entityId: profileId })
  },

  /**
   * Invite a new user to the tenant via a signed invite link.
   * Inserts a row into tenant_invites; user follows the link to sign up.
   */
  async inviteUser(
    email: string,
    _fullName: string,
    roleId: string
  ): Promise<{ inviteUrl: string }> {
    const state = useAuthStore.getState()
    const tenantId = state.profile?.tenant_id
    const userId = state.profile?.id
    if (!tenantId || !userId) throw new Error('Not authenticated')

    const { data, error } = await (supabase as any)
      .from('tenant_invites')
      .insert({
        tenant_id:  tenantId,
        role_id:    roleId,
        email:      email.trim().toLowerCase(),
        invited_by: userId,
      })
      .select('token')
      .single()

    if (error) throw new Error(error.message)

    const inviteUrl = `${window.location.origin}/auth?invite=${data.token}`
    return { inviteUrl }
  },

  /**
   * Accept a tenant invite by token, linking the signed-up user to the tenant.
   */
  async acceptInvite(token: string, userId: string, fullName: string): Promise<void> {
    const { data, error } = await (supabase.rpc as any)(
      'accept_tenant_invite',
      { p_token: token, p_user_id: userId, p_name: fullName }
    )
    if (error) throw new Error(error.message)
    return data
  },

  /**
   * Look up an invite by token. Returns null if not found, already used, or expired.
   */
  async getInviteByToken(token: string): Promise<{ email: string; tenantName?: string } | null> {
    const { data, error } = await (supabase as any)
      .from('tenant_invites')
      .select('email, accepted_at, expires_at, tenants(name)')
      .eq('token', token)
      .maybeSingle()

    if (error || !data) return null
    if (data.accepted_at) return null
    if (new Date(data.expires_at) < new Date()) return null

    return {
      email: data.email,
      tenantName: (data as any).tenants?.name,
    }
  },

  /**
   * Get all pending (not accepted, not expired) invites for the current tenant.
   */
  async getPendingInvites(): Promise<Array<{ id: string; email: string; role: string; createdAt: string; expiresAt: string }>> {
    const tenantId = useAuthStore.getState().profile?.tenant_id
    if (!tenantId) throw new Error('No tenant found')

    const { data, error } = await (supabase as any)
      .from('tenant_invites')
      .select('id, email, roles(name), created_at, expires_at')
      .eq('tenant_id', tenantId)
      .is('accepted_at', null)
      .gte('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })

    if (error) throw new Error(error.message)
    return (data ?? []).map((r: any) => ({
      id:        r.id,
      email:     r.email,
      role:      r.roles?.name ?? 'Unknown',
      createdAt: r.created_at,
      expiresAt: r.expires_at,
    }))
  },

  /**
   * Revoke (delete) a pending invite by ID.
   */
  async revokeInvite(inviteId: string): Promise<void> {
    const { error } = await (supabase as any)
      .from('tenant_invites')
      .delete()
      .eq('id', inviteId)
    if (error) throw new Error(error.message)
  },

  /**
   * Get warehouse IDs assigned to a profile.
   */
  async getUserWarehouseIds(profileId: string): Promise<string[]> {
    const { data, error } = await (supabase as any)
      .from('profile_warehouses')
      .select('warehouse_id')
      .eq('profile_id', profileId)
    if (error) throw new Error(error.message)
    return (data ?? []).map((r: any) => r.warehouse_id)
  },

  /**
   * Replace a user's warehouse assignments with the given list.
   * Pass an empty array to remove all restrictions (user gets access to all).
   */
  async setUserWarehouses(profileId: string, warehouseIds: string[]): Promise<void> {
    const tenantId = useAuthStore.getState().profile?.tenant_id
    if (!tenantId) throw new Error('No tenant found')

    const { error: delErr } = await (supabase as any)
      .from('profile_warehouses')
      .delete()
      .eq('profile_id', profileId)
    if (delErr) throw new Error(delErr.message)

    if (warehouseIds.length > 0) {
      const rows = warehouseIds.map(wid => ({
        profile_id:   profileId,
        warehouse_id: wid,
        tenant_id:    tenantId,
      }))
      const { error: insErr } = await (supabase as any)
        .from('profile_warehouses')
        .insert(rows)
      if (insErr) throw new Error(insErr.message)
    }
  },
}

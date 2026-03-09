import { useEffect, useState, useCallback } from 'react'
import { createColumnHelper, type ColumnDef } from '@tanstack/react-table'
import { Users, Plus, UserCheck, UserX, Shield } from 'lucide-react'
import toast from 'react-hot-toast'

import { DataTable } from '@/components/common/DataTable'
import { Modal } from '@/components/common/Modal'
import { FormField } from '@/components/common/FormField'
import { SelectField } from '@/components/common/SelectField'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { StatusBadge } from '@/components/common/StatusBadge'
// LoadingSpinner not directly used — DataTable handles its own loading state
import { useAuthStore } from '@/stores/authStore'
import { userManagementService, type UserWithRole } from '@/services/userManagementService'
import { permissionService, type RoleWithCount } from '@/services/permissionService'
import { warehouseService } from '@/services/warehouseService'
import { formatDate } from '@/lib/utils'

// ─── COLUMN DEFINITIONS ─────────────────────────────────────────────────────

const colHelper = createColumnHelper<UserWithRole>()

// ─── PENDING INVITES SUB-COMPONENT ──────────────────────────────────────────

function PendingInvitesList() {
  const [invites, setInvites] = useState<Awaited<ReturnType<typeof userManagementService.getPendingInvites>>>([])

  useEffect(() => {
    userManagementService.getPendingInvites().then(setInvites).catch(() => {})
  }, [])

  if (invites.length === 0) return null

  const handleRevoke = async (id: string, email: string) => {
    try {
      await userManagementService.revokeInvite(id)
      setInvites(i => i.filter(x => x.id !== id))
      toast.success(`Invite for ${email} revoked`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to revoke invite')
    }
  }

  return (
    <div className="mt-8 border-2 border-dashed border-gray-200 p-4">
      <h3 className="font-mono text-xs uppercase tracking-widest text-gray-500 mb-3">
        Pending Invites ({invites.length})
      </h3>
      <div className="divide-y divide-gray-100">
        {invites.map(inv => (
          <div key={inv.id} className="flex items-center justify-between py-2">
            <div>
              <p className="font-mono text-xs font-bold">{inv.email}</p>
              <p className="font-mono text-[10px] text-gray-400">
                Role: {inv.role} · Expires: {new Date(inv.expiresAt).toLocaleDateString()}
              </p>
            </div>
            <button
              onClick={() => handleRevoke(inv.id, inv.email)}
              className="font-mono text-[10px] text-red-600 underline uppercase"
            >
              Revoke
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── COMPONENT ───────────────────────────────────────────────────────────────

export default function UserManagement() {
  const currentUserId = useAuthStore((s) => s.profile?.id)

  const [users, setUsers] = useState<UserWithRole[]>([])
  const [roles, setRoles] = useState<RoleWithCount[]>([])
  const [loading, setLoading] = useState(true)

  // Stats
  const totalUsers = users.length
  const activeUsers = users.filter((u) => u.is_active).length
  const rolesInUse = new Set(users.map((u) => u.role_id)).size

  // Invite modal
  const [inviteOpen, setInviteOpen] = useState(false)
  const [inviteForm, setInviteForm] = useState({ email: '', full_name: '', role_id: '' })
  const [inviteError, setInviteError] = useState('')
  const [inviteSubmitting, setInviteSubmitting] = useState(false)
  const [inviteUrl, setInviteUrl] = useState<string | null>(null)

  // Change role modal
  const [roleChangeTarget, setRoleChangeTarget] = useState<UserWithRole | null>(null)
  const [selectedRoleId, setSelectedRoleId] = useState('')
  const [roleChangeSubmitting, setRoleChangeSubmitting] = useState(false)

  // Deactivate/activate confirm
  const [toggleTarget, setToggleTarget] = useState<UserWithRole | null>(null)

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<UserWithRole | null>(null)
  const [hasRefs, setHasRefs] = useState(false)

  // Warehouse assignment
  const [warehouseTarget, setWarehouseTarget] = useState<any | null>(null)
  const [allWarehouses, setAllWarehouses] = useState<any[]>([])
  const [selectedWhs, setSelectedWhs] = useState<string[]>([])
  const [warehouseSaving, setWarehouseSaving] = useState(false)

  // ── Data loading ──────────────────────────────────────────────────────────

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const [usersData, rolesData] = await Promise.all([
        userManagementService.getUsers(),
        permissionService.getRolesWithCounts(),
      ])
      setUsers(usersData)
      setRoles(rolesData)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load users')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void fetchData() }, [fetchData])

  // ── Invite user ───────────────────────────────────────────────────────────

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!inviteForm.email.trim()) { setInviteError('Email is required'); return }
    if (!inviteForm.full_name.trim()) { setInviteError('Name is required'); return }
    if (!inviteForm.role_id) { setInviteError('Select a role'); return }

    setInviteSubmitting(true)
    setInviteError('')
    try {
      const { inviteUrl: url } = await userManagementService.inviteUser(
        inviteForm.email.trim(),
        inviteForm.full_name?.trim() ?? inviteForm.email,
        inviteForm.role_id,
      )
      setInviteOpen(false)
      setInviteUrl(url)
      setInviteForm({ email: '', full_name: '', role_id: '' })
      await fetchData()
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : 'Invite failed')
    } finally {
      setInviteSubmitting(false)
    }
  }

  // ── Change role ───────────────────────────────────────────────────────────

  const openChangeRole = (user: UserWithRole) => {
    setRoleChangeTarget(user)
    setSelectedRoleId(user.role_id)
  }

  const handleChangeRole = async () => {
    if (!roleChangeTarget || !selectedRoleId) return
    setRoleChangeSubmitting(true)
    try {
      await userManagementService.updateUserRole(roleChangeTarget.id, selectedRoleId)
      toast.success(`Role updated for ${roleChangeTarget.full_name}`)
      setRoleChangeTarget(null)
      await fetchData()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Role change failed')
    } finally {
      setRoleChangeSubmitting(false)
    }
  }

  // ── Toggle active ─────────────────────────────────────────────────────────

  const handleToggleActive = async () => {
    if (!toggleTarget) return
    try {
      await userManagementService.setUserActive(toggleTarget.id, !toggleTarget.is_active)
      toast.success(`${toggleTarget.full_name} ${toggleTarget.is_active ? 'deactivated' : 'activated'}`)
      setToggleTarget(null)
      await fetchData()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Operation failed')
    }
  }

  // ── Delete user ───────────────────────────────────────────────────────────

  const openDelete = async (user: UserWithRole) => {
    setDeleteTarget(user)
    try {
      const refs = await userManagementService.hasReferences(user.id)
      setHasRefs(refs)
    } catch {
      setHasRefs(true) // assume refs exist if check fails
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      if (hasRefs) {
        await userManagementService.setUserActive(deleteTarget.id, false)
        toast.success(`${deleteTarget.full_name} deactivated (has existing records)`)
      } else {
        await userManagementService.deleteUser(deleteTarget.id)
        toast.success(`${deleteTarget.full_name} removed`)
      }
      setDeleteTarget(null)
      await fetchData()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Operation failed')
    }
  }

  // ── Warehouse assignment ──────────────────────────────────────────────────

  const openWarehouseAssign = async (user: any) => {
    setWarehouseTarget(user)
    try {
      const [whs, assigned] = await Promise.all([
        warehouseService.getAll(),
        userManagementService.getUserWarehouseIds(user.id),
      ])
      setAllWarehouses(whs.filter((w: any) => w.is_active !== false))
      setSelectedWhs(assigned)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load warehouses')
      setWarehouseTarget(null)
    }
  }

  const handleSaveWarehouses = async () => {
    if (!warehouseTarget) return
    setWarehouseSaving(true)
    try {
      await userManagementService.setUserWarehouses(warehouseTarget.id, selectedWhs)
      toast.success(`Warehouse access updated for ${warehouseTarget.full_name}`)
      setWarehouseTarget(null)
      await fetchData()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save warehouse access')
    } finally {
      setWarehouseSaving(false)
    }
  }

  // ── Table columns ─────────────────────────────────────────────────────────

  const columns: ColumnDef<UserWithRole, unknown>[] = [
    colHelper.accessor('full_name', {
      header: 'Name',
      cell: (info) => (
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 bg-structural text-white flex items-center justify-center font-heading font-bold text-xs shrink-0">
            {(info.getValue() as string)?.charAt(0).toUpperCase() || '?'}
          </div>
          <span className="font-mono text-xs font-semibold">
            {info.getValue() as string}
            {info.row.original.id === currentUserId && (
              <span className="ml-1.5 text-accent-orange">(You)</span>
            )}
          </span>
        </div>
      ),
    }),
    colHelper.accessor('role', {
      header: 'Role',
      cell: (info) => {
        const role = info.getValue() as UserWithRole['role']
        return (
          <div className="flex items-center gap-1.5">
            <Shield className="w-3 h-3 text-structural-light" />
            <span className="font-mono text-xs">{role?.name ?? 'Unknown'}</span>
            {role?.is_system && (
              <StatusBadge label="System" variant="info" />
            )}
          </div>
        )
      },
    }),
    colHelper.accessor('is_active', {
      header: 'Status',
      cell: (info) => (
        <StatusBadge
          label={info.getValue() ? 'Active' : 'Inactive'}
          variant={info.getValue() ? 'success' : 'neutral'}
        />
      ),
    }),
    colHelper.accessor('created_at', {
      header: 'Joined',
      cell: (info) => (
        <span className="font-mono text-xs text-structural-light">
          {formatDate(info.getValue() as string)}
        </span>
      ),
    }),
    colHelper.display({
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => {
        const user = row.original
        const isSelf = user.id === currentUserId
        return (
          <div className="flex items-center gap-2">
            <button
              onClick={() => openChangeRole(user)}
              disabled={isSelf}
              className="px-2 py-1 border border-gray-300 font-mono text-[10px] font-bold uppercase hover:bg-surface transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              title={isSelf ? 'Cannot change own role' : 'Change role'}
            >
              Role
            </button>
            <button
              onClick={() => openWarehouseAssign(user)}
              className="px-2 py-1 border border-gray-300 font-mono text-[10px] font-bold uppercase hover:bg-surface"
              title="Assign warehouses"
            >
              Warehouses
            </button>
            <button
              onClick={() => setToggleTarget(user)}
              disabled={isSelf}
              className="px-2 py-1 border border-gray-300 font-mono text-[10px] font-bold uppercase hover:bg-surface transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              title={isSelf ? 'Cannot deactivate self' : user.is_active ? 'Deactivate' : 'Activate'}
            >
              {user.is_active ? 'Deactivate' : 'Activate'}
            </button>
            <button
              onClick={() => openDelete(user)}
              disabled={isSelf}
              className="px-2 py-1 border border-red-200 text-red-600 font-mono text-[10px] font-bold uppercase hover:bg-red-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              title={isSelf ? 'Cannot remove self' : 'Remove user'}
            >
              Remove
            </button>
          </div>
        )
      },
    }),
  ] as ColumnDef<UserWithRole, unknown>[]

  return (
    <div className="max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Users className="w-7 h-7 text-structural" />
          <div>
            <h1 className="font-heading font-bold text-3xl uppercase tracking-tight">
              User Management
            </h1>
            <p className="font-sans text-sm text-structural-light mt-1">
              {totalUsers} team member{totalUsers !== 1 ? 's' : ''}
            </p>
          </div>
        </div>
        <button
          onClick={() => { setInviteOpen(true); setInviteError(''); setInviteForm({ email: '', full_name: '', role_id: '' }) }}
          className="flex items-center gap-2 px-4 py-2 bg-structural text-white font-mono text-xs font-bold uppercase hover:bg-gray-800 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Invite User
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-white border-2 border-structural shadow-[4px_4px_0px_#111] p-4">
          <div className="flex items-center gap-2 mb-1">
            <Users className="w-4 h-4 text-structural-light" />
            <span className="font-mono text-[10px] font-bold uppercase text-structural-light">Total Users</span>
          </div>
          <span className="font-heading font-bold text-2xl">{totalUsers}</span>
        </div>
        <div className="bg-white border-2 border-structural shadow-[4px_4px_0px_#111] p-4">
          <div className="flex items-center gap-2 mb-1">
            <UserCheck className="w-4 h-4 text-green-600" />
            <span className="font-mono text-[10px] font-bold uppercase text-structural-light">Active Users</span>
          </div>
          <span className="font-heading font-bold text-2xl">{activeUsers}</span>
        </div>
        <div className="bg-white border-2 border-structural shadow-[4px_4px_0px_#111] p-4">
          <div className="flex items-center gap-2 mb-1">
            <Shield className="w-4 h-4 text-blue-600" />
            <span className="font-mono text-[10px] font-bold uppercase text-structural-light">Roles in Use</span>
          </div>
          <span className="font-heading font-bold text-2xl">{rolesInUse}</span>
        </div>
      </div>

      {/* Data table */}
      <DataTable
        columns={columns}
        data={users}
        isLoading={loading}
        emptyMessage="No team members yet"
        emptyIcon={<UserX className="w-10 h-10" />}
        emptyAction={
          <button
            onClick={() => setInviteOpen(true)}
            className="font-mono text-xs text-accent-orange underline"
          >
            Invite your first team member
          </button>
        }
      />

      {/* Pending invites */}
      <PendingInvitesList />

      {/* ── Invite User Modal ──────────────────────────────────────────── */}
      <Modal
        isOpen={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Invite User"
        size="sm"
      >
        <form onSubmit={handleInvite} className="flex flex-col gap-4">
          <FormField
            label="Email Address"
            type="email"
            value={inviteForm.email}
            onChange={(e) => { setInviteForm(f => ({ ...f, email: e.target.value })); setInviteError('') }}
            placeholder="user@example.com"
            required
            autoFocus
          />
          <FormField
            label="Full Name"
            value={inviteForm.full_name}
            onChange={(e) => { setInviteForm(f => ({ ...f, full_name: e.target.value })); setInviteError('') }}
            placeholder="John Doe"
            required
          />
          <SelectField
            label="Role"
            value={inviteForm.role_id}
            onChange={(e) => { setInviteForm(f => ({ ...f, role_id: e.target.value })); setInviteError('') }}
            options={roles.map(r => ({ value: r.id, label: `${r.name}${r.is_system ? ' (System)' : ''}` }))}
            placeholder="Select a role"
          />

          {inviteError && (
            <p className="text-xs font-mono text-red-600">{inviteError}</p>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setInviteOpen(false)}
              className="px-4 py-2 border border-gray-300 font-mono text-xs font-bold uppercase hover:bg-surface transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={inviteSubmitting}
              className="px-4 py-2 bg-structural text-white font-mono text-xs font-bold uppercase disabled:opacity-50 hover:bg-gray-800 transition-colors"
            >
              {inviteSubmitting ? 'Inviting...' : 'Send Invite'}
            </button>
          </div>
        </form>
      </Modal>

      {/* ── Invite Link Modal ──────────────────────────────────────────── */}
      {inviteUrl !== null && (
        <Modal
          isOpen={inviteUrl !== null}
          onClose={() => setInviteUrl(null)}
          title="Invite Created"
          size="sm"
        >
          <div className="space-y-4">
            <p className="font-sans text-sm text-structural">
              Share this link with the new team member. It expires in 7 days.
            </p>
            <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 p-2">
              <code className="font-mono text-xs text-structural flex-1 break-all">{inviteUrl}</code>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(inviteUrl ?? '')
                  toast.success('Invite link copied')
                }}
                className="px-2 py-1 bg-structural text-white font-mono text-[10px] uppercase shrink-0"
              >
                Copy
              </button>
            </div>
            <p className="font-mono text-[10px] text-gray-400">
              The user will sign up using this link and be automatically added to your team.
            </p>
          </div>
        </Modal>
      )}

      {/* ── Change Role Modal ──────────────────────────────────────────── */}
      <Modal
        isOpen={roleChangeTarget !== null}
        onClose={() => setRoleChangeTarget(null)}
        title="Change Role"
        size="sm"
      >
        {roleChangeTarget && (
          <div className="flex flex-col gap-4">
            <p className="font-sans text-sm text-structural">
              Change role for <strong className="font-mono">{roleChangeTarget.full_name}</strong>
            </p>
            <SelectField
              label="New Role"
              value={selectedRoleId}
              onChange={(e) => setSelectedRoleId(e.target.value)}
              options={roles.map(r => ({ value: r.id, label: `${r.name}${r.is_system ? ' (System)' : ''}` }))}
            />
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setRoleChangeTarget(null)}
                className="px-4 py-2 border border-gray-300 font-mono text-xs font-bold uppercase hover:bg-surface transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleChangeRole}
                disabled={roleChangeSubmitting || selectedRoleId === roleChangeTarget.role_id}
                className="px-4 py-2 bg-structural text-white font-mono text-xs font-bold uppercase disabled:opacity-50 hover:bg-gray-800 transition-colors"
              >
                {roleChangeSubmitting ? 'Saving...' : 'Update Role'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* ── Warehouse Access Modal ─────────────────────────────────────── */}
      <Modal
        isOpen={warehouseTarget !== null}
        onClose={() => setWarehouseTarget(null)}
        title="Warehouse Access"
        size="sm"
      >
        {warehouseTarget && (
          <div className="space-y-4">
            <p className="font-sans text-sm text-structural">
              Restrict <strong className="font-mono">{warehouseTarget.full_name}</strong> to specific warehouses.
              Leave all unchecked to allow access to all warehouses.
            </p>
            <div className="space-y-2">
              {allWarehouses.map((wh: any) => (
                <label key={wh.id} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedWhs.includes(wh.id)}
                    onChange={e => setSelectedWhs(prev =>
                      e.target.checked ? [...prev, wh.id] : prev.filter(id => id !== wh.id)
                    )}
                    className="w-4 h-4 accent-accent-orange"
                  />
                  <span className="font-mono text-xs">{wh.name}</span>
                  {wh.is_default && <span className="font-mono text-[9px] text-gray-400">(default)</span>}
                </label>
              ))}
            </div>
            {selectedWhs.length === 0 && (
              <p className="font-mono text-[10px] text-amber-600">No restrictions — user can access all warehouses.</p>
            )}
            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={() => setWarehouseTarget(null)}
                disabled={warehouseSaving}
                className="px-4 py-2 border border-gray-300 font-mono text-xs uppercase disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveWarehouses}
                disabled={warehouseSaving}
                className="px-4 py-2 bg-structural text-white font-mono text-xs uppercase disabled:opacity-50 hover:bg-gray-800 transition-colors"
              >
                {warehouseSaving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* ── Toggle Active Confirm ──────────────────────────────────────── */}
      <ConfirmDialog
        isOpen={toggleTarget !== null}
        onClose={() => setToggleTarget(null)}
        onConfirm={handleToggleActive}
        title={toggleTarget?.is_active ? 'Deactivate User' : 'Activate User'}
        message={
          toggleTarget?.is_active
            ? `Deactivate "${toggleTarget.full_name}"? They will no longer be able to log in or perform any operations.`
            : `Reactivate "${toggleTarget?.full_name}"? They will regain access to the system.`
        }
        confirmLabel={toggleTarget?.is_active ? 'Deactivate' : 'Activate'}
        variant={toggleTarget?.is_active ? 'danger' : 'default'}
      />

      {/* ── Delete User Confirm ────────────────────────────────────────── */}
      <ConfirmDialog
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title={hasRefs ? 'Deactivate User' : 'Remove User'}
        message={
          hasRefs
            ? `"${deleteTarget?.full_name}" has existing records (sales, stock movements) and cannot be removed. Deactivate instead?`
            : `Remove "${deleteTarget?.full_name}" from this team? This action cannot be undone.`
        }
        confirmLabel={hasRefs ? 'Deactivate' : 'Remove'}
        variant="danger"
      />
    </div>
  )
}

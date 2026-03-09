import { useEffect, useState, useCallback } from 'react'
import {
  Shield,
  Plus,
  Users,
  Lock,
  Trash2,
  Edit3,
  ChevronRight,
  Save,
} from 'lucide-react'
import toast from 'react-hot-toast'

import { Modal } from '@/components/common/Modal'
import { FormField } from '@/components/common/FormField'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { StatusBadge } from '@/components/common/StatusBadge'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { permissionService, type RoleWithCount } from '@/services/permissionService'
import type { Permission } from '@/types'

// ─── COMPONENT ───────────────────────────────────────────────────────────────

export default function RoleManagement() {
  const [roles, setRoles] = useState<RoleWithCount[]>([])
  const [permissions, setPermissions] = useState<Permission[]>([])
  const [loading, setLoading] = useState(true)

  // Selected role
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null)
  const [assignedPermIds, setAssignedPermIds] = useState<string[]>([])
  const [permsDirty, setPermsDirty] = useState(false)
  const [permsSaving, setPermsSaving] = useState(false)

  // Create / edit modal
  const [modalOpen, setModalOpen] = useState(false)
  const [editingRole, setEditingRole] = useState<RoleWithCount | null>(null)
  const [roleForm, setRoleForm] = useState({ name: '', description: '' })
  const [roleFormError, setRoleFormError] = useState('')
  const [roleFormSubmitting, setRoleFormSubmitting] = useState(false)

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<RoleWithCount | null>(null)

  const selectedRole = roles.find((r) => r.id === selectedRoleId) ?? null
  const grouped = permissionService.groupByModule(permissions)

  // ── Data loading ──────────────────────────────────────────────────────────

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const [rolesData, permsData] = await Promise.all([
        permissionService.getRolesWithCounts(),
        permissionService.getAllPermissions(),
      ])
      setRoles(rolesData)
      setPermissions(permsData)

      // If we had a selected role, keep it; otherwise pick first
      if (rolesData.length > 0) {
        const keepId = selectedRoleId && rolesData.some((r) => r.id === selectedRoleId)
          ? selectedRoleId
          : rolesData[0].id
        setSelectedRoleId(keepId)
        const ids = await permissionService.getRolePermissionIds(keepId)
        setAssignedPermIds(ids)
        setPermsDirty(false)
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load roles')
    } finally {
      setLoading(false)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { void fetchData() }, [fetchData])

  // ── Select role ───────────────────────────────────────────────────────────

  const handleSelectRole = async (roleId: string) => {
    if (permsDirty) {
      const discard = window.confirm('You have unsaved permission changes. Discard?')
      if (!discard) return
    }
    setSelectedRoleId(roleId)
    try {
      const ids = await permissionService.getRolePermissionIds(roleId)
      setAssignedPermIds(ids)
      setPermsDirty(false)
    } catch (err) {
      toast.error('Failed to load role permissions')
    }
  }

  // ── Toggle permission ─────────────────────────────────────────────────────

  const togglePermission = (permId: string) => {
    setAssignedPermIds((prev) =>
      prev.includes(permId)
        ? prev.filter((id) => id !== permId)
        : [...prev, permId]
    )
    setPermsDirty(true)
  }

  const toggleModule = (moduleName: string) => {
    const modulePermIds = grouped[moduleName].map((p) => p.id)
    const allChecked = modulePermIds.every((id) => assignedPermIds.includes(id))
    if (allChecked) {
      setAssignedPermIds((prev) => prev.filter((id) => !modulePermIds.includes(id)))
    } else {
      setAssignedPermIds((prev) => [...new Set([...prev, ...modulePermIds])])
    }
    setPermsDirty(true)
  }

  // ── Save permissions ──────────────────────────────────────────────────────

  const handleSavePermissions = async () => {
    if (!selectedRoleId) return
    setPermsSaving(true)
    try {
      await permissionService.setRolePermissions(selectedRoleId, assignedPermIds)
      toast.success('Permissions updated')
      setPermsDirty(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save permissions')
    } finally {
      setPermsSaving(false)
    }
  }

  // ── Create / Edit role ────────────────────────────────────────────────────

  const openCreate = () => {
    setEditingRole(null)
    setRoleForm({ name: '', description: '' })
    setRoleFormError('')
    setModalOpen(true)
  }

  const openEdit = (role: RoleWithCount) => {
    setEditingRole(role)
    setRoleForm({ name: role.name, description: role.description ?? '' })
    setRoleFormError('')
    setModalOpen(true)
  }

  const handleSubmitRole = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!roleForm.name.trim() || roleForm.name.trim().length < 2) {
      setRoleFormError('Role name must be at least 2 characters')
      return
    }

    setRoleFormSubmitting(true)
    setRoleFormError('')
    try {
      if (editingRole) {
        await permissionService.updateRole(editingRole.id, roleForm.name.trim(), roleForm.description.trim())
        toast.success(`Role "${roleForm.name.trim()}" updated`)
      } else {
        const newRole = await permissionService.createRole(roleForm.name.trim(), roleForm.description.trim())
        toast.success(`Role "${roleForm.name.trim()}" created`)
        setSelectedRoleId(newRole.id)
      }
      setModalOpen(false)
      await fetchData()
    } catch (err) {
      setRoleFormError(err instanceof Error ? err.message : 'Operation failed')
    } finally {
      setRoleFormSubmitting(false)
    }
  }

  // ── Delete role ───────────────────────────────────────────────────────────

  const handleDeleteRole = async () => {
    if (!deleteTarget) return
    try {
      await permissionService.deleteRole(deleteTarget.id)
      toast.success(`Role "${deleteTarget.name}" deleted`)
      setDeleteTarget(null)
      if (deleteTarget.id === selectedRoleId) setSelectedRoleId(null)
      await fetchData()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed')
    }
  }

  // ── Render ────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <LoadingSpinner />
      </div>
    )
  }

  return (
    <div className="max-w-6xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Shield className="w-7 h-7 text-structural" />
          <div>
            <h1 className="font-heading font-bold text-3xl uppercase tracking-tight">
              Roles &amp; Permissions
            </h1>
            <p className="font-sans text-sm text-structural-light mt-1">
              {roles.length} role{roles.length !== 1 ? 's' : ''} configured
            </p>
          </div>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2 bg-structural text-white font-mono text-xs font-bold uppercase hover:bg-gray-800 transition-colors"
        >
          <Plus className="w-4 h-4" />
          New Role
        </button>
      </div>

      {/* Two-panel layout */}
      <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-6">

        {/* Left panel — Role list */}
        <div className="flex flex-col gap-3">
          {roles.map((role) => {
            const isSelected = role.id === selectedRoleId
            return (
              <button
                key={role.id}
                onClick={() => handleSelectRole(role.id)}
                className={`w-full text-left p-3 border-2 transition-all ${
                  isSelected
                    ? 'border-structural shadow-[4px_4px_0px_#111] bg-white'
                    : 'border-gray-200 bg-white hover:border-gray-400'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Shield className={`w-4 h-4 ${isSelected ? 'text-accent-orange' : 'text-structural-light'}`} />
                    <span className="font-mono text-sm font-bold">{role.name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {role.is_system && (
                      <StatusBadge label="System" variant="info" />
                    )}
                    <ChevronRight className={`w-4 h-4 text-structural-light ${isSelected ? 'opacity-100' : 'opacity-0'}`} />
                  </div>
                </div>
                {role.description && (
                  <p className="font-sans text-xs text-structural-light mt-1 pl-6 line-clamp-1">
                    {role.description}
                  </p>
                )}
                <div className="flex items-center gap-1 mt-2 pl-6">
                  <Users className="w-3 h-3 text-structural-light" />
                  <span className="font-mono text-[10px] text-structural-light">
                    {role.user_count} user{role.user_count !== 1 ? 's' : ''}
                  </span>
                </div>
              </button>
            )
          })}

          {roles.length === 0 && (
            <p className="text-center font-sans text-sm text-structural-light py-8">
              No roles found. Create one to get started.
            </p>
          )}
        </div>

        {/* Right panel — Permissions matrix */}
        <div className="bg-white border-2 border-structural shadow-[4px_4px_0px_#111] p-5">
          {selectedRole ? (
            <>
              {/* Role header */}
              <div className="flex items-center justify-between mb-5 pb-3 border-b border-gray-200">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-heading font-bold text-xl uppercase">{selectedRole.name}</h2>
                    {selectedRole.is_system && (
                      <Lock className="w-4 h-4 text-blue-500" />
                    )}
                  </div>
                  {selectedRole.description && (
                    <p className="font-sans text-xs text-structural-light mt-1">
                      {selectedRole.description}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {!selectedRole.is_system && (
                    <>
                      <button
                        onClick={() => openEdit(selectedRole)}
                        className="p-2 border border-gray-300 hover:bg-surface transition-colors"
                        title="Edit role details"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setDeleteTarget(selectedRole)}
                        className="p-2 border border-red-200 text-red-600 hover:bg-red-50 transition-colors"
                        title="Delete role"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Permission modules */}
              <div className="space-y-5 max-h-[60vh] overflow-y-auto pr-1">
                {Object.entries(grouped).map(([moduleName, modulePerms]) => {
                  const allChecked = modulePerms.every((p) => assignedPermIds.includes(p.id))
                  const someChecked = modulePerms.some((p) => assignedPermIds.includes(p.id))

                  return (
                    <div key={moduleName}>
                      <div className="flex items-center gap-2 mb-2">
                        <label className="flex items-center gap-2 cursor-pointer group">
                          <input
                            type="checkbox"
                            checked={allChecked}
                            ref={(el) => {
                              if (el) el.indeterminate = someChecked && !allChecked
                            }}
                            onChange={() => !selectedRole.is_system && toggleModule(moduleName)}
                            disabled={selectedRole.is_system}
                            className="w-4 h-4 accent-accent-orange disabled:cursor-not-allowed"
                          />
                          <span className="font-mono text-xs font-bold uppercase tracking-wider text-structural group-hover:text-accent-orange transition-colors">
                            {moduleName}
                          </span>
                        </label>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 pl-6">
                        {modulePerms.map((perm) => {
                          const checked = assignedPermIds.includes(perm.id)
                          return (
                            <label
                              key={perm.id}
                              className="flex items-start gap-2 py-1 cursor-pointer group"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => !selectedRole.is_system && togglePermission(perm.id)}
                                disabled={selectedRole.is_system}
                                className="w-3.5 h-3.5 mt-0.5 accent-accent-orange disabled:cursor-not-allowed"
                              />
                              <div className="flex flex-col">
                                <span className="font-mono text-xs font-semibold text-structural">
                                  {perm.code}
                                </span>
                                <span className="font-sans text-[11px] text-structural-light leading-tight">
                                  {perm.description}
                                </span>
                              </div>
                            </label>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Save bar */}
              {!selectedRole.is_system && (
                <div className="flex items-center justify-between mt-5 pt-4 border-t border-gray-200">
                  <p className="font-mono text-[10px] text-structural-light">
                    {assignedPermIds.length} permission{assignedPermIds.length !== 1 ? 's' : ''} selected
                    {permsDirty && (
                      <span className="ml-2 text-amber-600 font-bold">• Unsaved changes</span>
                    )}
                  </p>
                  <button
                    onClick={handleSavePermissions}
                    disabled={!permsDirty || permsSaving}
                    className="flex items-center gap-2 px-4 py-2 bg-structural text-white font-mono text-xs font-bold uppercase disabled:opacity-40 hover:bg-gray-800 transition-colors"
                  >
                    {permsSaving ? (
                      <LoadingSpinner className="w-4 h-4" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    {permsSaving ? 'Saving...' : 'Save Permissions'}
                  </button>
                </div>
              )}

              {selectedRole.is_system && (
                <div className="mt-5 pt-4 border-t border-gray-200">
                  <p className="font-mono text-[10px] text-structural-light flex items-center gap-1.5">
                    <Lock className="w-3 h-3" />
                    System roles are read-only. Permissions cannot be modified.
                  </p>
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-structural-light">
              <Shield className="w-10 h-10 mb-3 opacity-30" />
              <p className="font-sans text-sm">Select a role to view its permissions</p>
            </div>
          )}
        </div>
      </div>

      {/* ── Create / Edit Role Modal ───────────────────────────────────── */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingRole ? 'Edit Role' : 'Create Role'}
        size="sm"
      >
        <form onSubmit={handleSubmitRole} className="flex flex-col gap-4">
          <FormField
            label="Role Name"
            value={roleForm.name}
            onChange={(e) => { setRoleForm((f) => ({ ...f, name: e.target.value })); setRoleFormError('') }}
            placeholder="e.g. Warehouse Manager"
            required
            autoFocus
          />
          <FormField
            label="Description (optional)"
            value={roleForm.description}
            onChange={(e) => { setRoleForm((f) => ({ ...f, description: e.target.value })); setRoleFormError('') }}
            placeholder="Short description of this role"
          />

          {roleFormError && (
            <p className="text-xs font-mono text-red-600">{roleFormError}</p>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 border border-gray-300 font-mono text-xs font-bold uppercase hover:bg-surface transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={roleFormSubmitting}
              className="px-4 py-2 bg-structural text-white font-mono text-xs font-bold uppercase disabled:opacity-50 hover:bg-gray-800 transition-colors"
            >
              {roleFormSubmitting
                ? 'Saving...'
                : editingRole
                  ? 'Update Role'
                  : 'Create Role'}
            </button>
          </div>
        </form>
      </Modal>

      {/* ── Delete Role Confirm ────────────────────────────────────────── */}
      <ConfirmDialog
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteRole}
        title="Delete Role"
        message={
          deleteTarget
            ? deleteTarget.user_count > 0
              ? `Cannot delete "${deleteTarget.name}" — ${deleteTarget.user_count} user(s) are still assigned to this role. Re-assign them first.`
              : `Delete the role "${deleteTarget.name}"? This cannot be undone.`
            : ''
        }
        confirmLabel={deleteTarget && deleteTarget.user_count > 0 ? 'OK' : 'Delete'}
        variant={deleteTarget && deleteTarget.user_count > 0 ? 'default' : 'danger'}
      />
    </div>
  )
}

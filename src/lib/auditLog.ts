import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/authStore'

/**
 * Payload accepted by logAudit.
 * profile_id and tenant_id are auto-resolved from the auth store.
 */
export interface AuditPayload {
  /** Human-readable verb, e.g. 'create', 'update', 'delete', 'void', 'login', 'logout' */
  action: string
  /** Table / domain the action affects, e.g. 'product', 'sale', 'category' */
  entityType: string
  /** Primary-key UUID of the affected row (null for bulk / auth events) */
  entityId?: string | null
  /** Snapshot of the row BEFORE the mutation (null for creates) */
  oldValues?: Record<string, unknown> | object | null
  /** Snapshot of the row AFTER the mutation (null for deletes) */
  newValues?: Record<string, unknown> | object | null
}

/**
 * Fire-and-forget audit logger.
 *
 * Silently swallows errors so it never breaks the primary operation.
 * In development, logs warnings to the console for debugging.
 *
 * Usage:
 *   logAudit({ action: 'create', entityType: 'product', entityId: id, newValues: { name } })
 */
export function logAudit(payload: AuditPayload): void {
  // Run async but don't await — caller continues immediately
  void _writeAuditRow(payload)
}

/**
 * Awaitable version — use only when you need the write to complete
 * before continuing (e.g. auth events where the session is about to end).
 */
export async function logAuditAsync(payload: AuditPayload): Promise<void> {
  await _writeAuditRow(payload)
}

// ─── Internal ─────────────────────────────────────────────────────────────────

async function _writeAuditRow(payload: AuditPayload): Promise<void> {
  try {
    const state = useAuthStore.getState()
    const tenantId = state.profile?.tenant_id
    const profileId = state.profile?.id

    // Can't log without identity — skip silently
    if (!tenantId || !profileId) return

    const { error } = await supabase.from('audit_log').insert({
      tenant_id: tenantId,
      profile_id: profileId,
      action: payload.action,
      entity_type: payload.entityType,
      entity_id: payload.entityId ?? null,
      old_values: payload.oldValues ?? null,
      new_values: payload.newValues ?? null,
    } as any)

    if (error && import.meta.env.DEV) {
      console.warn('[audit] Failed to write audit log:', error.message)
    }
  } catch (err) {
    if (import.meta.env.DEV) {
      console.warn('[audit] Unexpected error:', err)
    }
  }
}

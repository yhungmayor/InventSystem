import { useEffect, useState, useCallback } from 'react'
import {
  ScrollText, Search, Download, RefreshCw,
  ChevronDown, ChevronRight, Filter, X,
} from 'lucide-react'
import { type ColumnDef } from '@tanstack/react-table'
import { useAuth } from '@/hooks/useAuth'
import { PermissionGate } from '@/components/common/PermissionGate'
import { DataTable } from '@/components/common/DataTable'
import { StatusBadge } from '@/components/common/StatusBadge'
import { reportService } from '@/services/reportService'
import type { AuditLogEntry, AuditLogFilters } from '@/types'
import { formatDate, formatRelativeDate } from '@/lib/utils'
import toast from 'react-hot-toast'

// ─── Action → badge variant mapping ────────────────────────

function actionVariant(action: string): 'success' | 'warning' | 'error' | 'info' | 'neutral' {
  const a = action.toLowerCase()
  if (a.includes('create') || a.includes('insert')) return 'success'
  if (a.includes('update') || a.includes('edit')) return 'info'
  if (a.includes('delete') || a.includes('remove') || a.includes('void')) return 'error'
  if (a.includes('login') || a.includes('logout') || a.includes('auth')) return 'warning'
  return 'neutral'
}

// ─── JSON diff viewer ───────────────────────────────────────

function JsonDiff({ oldValues, newValues }: {
  oldValues: Record<string, unknown> | null
  newValues: Record<string, unknown> | null
}) {
  if (!oldValues && !newValues) {
    return (
      <p className="font-mono text-xs text-structural-light italic">No data changes recorded.</p>
    )
  }

  const allKeys = new Set([
    ...Object.keys(oldValues || {}),
    ...Object.keys(newValues || {}),
  ])

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-xs font-mono">
        <thead>
          <tr className="bg-surface">
            <th className="px-3 py-2 text-left font-bold uppercase tracking-wider text-structural-light border-b border-gray-200">Field</th>
            <th className="px-3 py-2 text-left font-bold uppercase tracking-wider text-structural-light border-b border-gray-200">Old Value</th>
            <th className="px-3 py-2 text-left font-bold uppercase tracking-wider text-structural-light border-b border-gray-200">New Value</th>
          </tr>
        </thead>
        <tbody>
          {[...allKeys].sort().map((key) => {
            const oldVal = oldValues?.[key]
            const newVal = newValues?.[key]
            const changed = JSON.stringify(oldVal) !== JSON.stringify(newVal)

            return (
              <tr key={key} className={`border-b border-gray-100 ${changed ? 'bg-amber-50/50' : ''}`}>
                <td className="px-3 py-1.5 font-semibold text-structural">{key}</td>
                <td className={`px-3 py-1.5 ${changed ? 'text-red-600 line-through' : 'text-structural-light'}`}>
                  {oldVal !== undefined ? formatJsonValue(oldVal) : '—'}
                </td>
                <td className={`px-3 py-1.5 ${changed ? 'text-green-700 font-semibold' : 'text-structural-light'}`}>
                  {newVal !== undefined ? formatJsonValue(newVal) : '—'}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function formatJsonValue(val: unknown): string {
  if (val === null || val === undefined) return 'null'
  if (typeof val === 'object') return JSON.stringify(val)
  return String(val)
}

// ─── Expandable row wrapper ─────────────────────────────────

function ExpandableRow({ entry }: { entry: AuditLogEntry }) {
  const [expanded, setExpanded] = useState(false)

  return (
    <div>
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-1 text-accent-orange hover:underline font-mono text-[10px] font-bold uppercase"
      >
        {expanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
        {expanded ? 'Hide' : 'Details'}
      </button>
      {expanded && (
        <div className="mt-2 border-2 border-structural p-3 bg-surface/50">
          <JsonDiff oldValues={entry.old_values} newValues={entry.new_values} />
        </div>
      )}
    </div>
  )
}

// ─── Table columns ──────────────────────────────────────────

const columns: ColumnDef<AuditLogEntry, unknown>[] = [
  {
    accessorKey: 'created_at',
    header: 'Timestamp',
    cell: ({ row }) => (
      <div>
        <p className="font-mono text-xs text-structural">
          {formatDate(row.original.created_at, 'dd MMM yyyy HH:mm')}
        </p>
        <p className="font-mono text-[10px] text-structural-light">
          {formatRelativeDate(row.original.created_at)}
        </p>
      </div>
    ),
  },
  {
    accessorKey: 'user',
    header: 'User',
    cell: ({ row }) => {
      const name = row.original.user?.full_name || 'System'
      return (
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 bg-structural text-white flex items-center justify-center font-heading font-bold text-xs shrink-0">
            {name.charAt(0).toUpperCase()}
          </div>
          <span className="font-mono text-xs font-semibold text-structural">{name}</span>
        </div>
      )
    },
  },
  {
    accessorKey: 'action',
    header: 'Action',
    cell: ({ row }) => (
      <StatusBadge label={row.original.action} variant={actionVariant(row.original.action)} />
    ),
  },
  {
    accessorKey: 'entity_type',
    header: 'Entity Type',
    cell: ({ row }) => (
      <span className="font-mono text-xs font-semibold text-structural uppercase">
        {row.original.entity_type}
      </span>
    ),
  },
  {
    accessorKey: 'entity_id',
    header: 'Entity ID',
    cell: ({ row }) => (
      <span className="font-mono text-[10px] text-structural-light">
        {row.original.entity_id || '—'}
      </span>
    ),
  },
  {
    accessorKey: 'ip_address',
    header: 'IP',
    cell: ({ row }) => (
      <span className="font-mono text-[10px] text-structural-light">
        {row.original.ip_address || '—'}
      </span>
    ),
  },
  {
    id: 'details',
    header: 'Details',
    cell: ({ row }) => <ExpandableRow entry={row.original} />,
    enableSorting: false,
  },
]

// ─── Main Component ─────────────────────────────────────────

function AuditLogInner() {
  const { profile } = useAuth()
  const tenantId = profile?.tenant_id

  // Filters
  const [filters, setFilters] = useState<AuditLogFilters>({})
  const [search, setSearch] = useState('')
  const [showFilters, setShowFilters] = useState(false)

  // Filter options
  const [actionOptions, setActionOptions] = useState<string[]>([])
  const [entityOptions, setEntityOptions] = useState<string[]>([])
  const [userOptions, setUserOptions] = useState<{ id: string; name: string }[]>([])

  // Data
  const [entries, setEntries] = useState<AuditLogEntry[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [isLoading, setIsLoading] = useState(true)
  const [isExporting, setIsExporting] = useState(false)

  // ── Load filter options on mount ──────────────────────────

  useEffect(() => {
    if (!tenantId) return
    Promise.all([
      reportService.fetchAuditActions(tenantId),
      reportService.fetchAuditEntityTypes(tenantId),
      reportService.fetchAuditUsers(tenantId),
    ]).then(([actions, entities, users]) => {
      setActionOptions(actions)
      setEntityOptions(entities)
      setUserOptions(users)
    })
  }, [tenantId])

  // ── Fetch entries ─────────────────────────────────────────

  const fetchEntries = useCallback(async () => {
    if (!tenantId) return
    setIsLoading(true)

    try {
      const result = await reportService.fetchAuditLog(
        tenantId,
        { ...filters, search: search || undefined },
        page,
        50,
      )
      setEntries(result.entries)
      setTotal(result.total)
    } catch {
      toast.error('Failed to load audit log')
    } finally {
      setIsLoading(false)
    }
  }, [tenantId, filters, search, page])

  useEffect(() => { fetchEntries() }, [fetchEntries])

  // ── Filter handlers ───────────────────────────────────────

  const updateFilter = (key: keyof AuditLogFilters, value: string) => {
    setPage(1)
    setFilters((prev) => ({ ...prev, [key]: value || undefined }))
  }

  const clearFilters = () => {
    setFilters({})
    setSearch('')
    setPage(1)
  }

  const hasActiveFilters = Object.values(filters).some(Boolean) || search

  // ── Export ────────────────────────────────────────────────

  const handleExport = async () => {
    if (!tenantId) return
    setIsExporting(true)
    try {
      await reportService.exportAuditLogToExcel(tenantId, { ...filters, search: search || undefined })
      toast.success('Audit log exported')
    } catch {
      toast.error('Export failed')
    } finally {
      setIsExporting(false)
    }
  }

  // ── Toolbar content ───────────────────────────────────────

  const toolbar = (
    <div className="flex flex-col gap-3 w-full">
      {/* Search + action bar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-structural-light" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            placeholder="Search actions, entity IDs…"
            className="w-full pl-9 pr-3 py-2 border-2 border-structural font-mono text-xs bg-white focus:outline-none focus:ring-1 focus:ring-accent-orange placeholder:text-structural-light/60"
          />
        </div>

        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`flex items-center gap-1.5 px-3 py-2 border-2 font-mono text-xs font-bold uppercase tracking-wider transition-colors ${
            showFilters || hasActiveFilters
              ? 'border-accent-orange bg-accent-orange/10 text-accent-orange'
              : 'border-structural text-structural hover:bg-surface'
          }`}
        >
          <Filter className="w-3.5 h-3.5" />
          Filters
          {hasActiveFilters && (
            <span className="ml-1 bg-accent-orange text-white px-1.5 py-0.5 text-[9px]">
              ON
            </span>
          )}
        </button>

        <button
          onClick={fetchEntries}
          disabled={isLoading}
          className="p-2 border-2 border-structural text-structural hover:bg-surface transition-colors disabled:opacity-50"
          title="Refresh"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
        </button>

        <button
          onClick={handleExport}
          disabled={isExporting}
          className="flex items-center gap-1.5 px-3 py-2 bg-structural text-white font-mono text-xs font-bold uppercase hover:bg-gray-800 transition-colors disabled:opacity-50"
        >
          <Download className="w-3.5 h-3.5" />
          {isExporting ? 'Exporting…' : 'Export'}
        </button>
      </div>

      {/* Filter panel */}
      {showFilters && (
        <div className="bg-surface border-2 border-structural p-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block font-mono text-[10px] font-bold uppercase tracking-wider text-structural-light mb-1">
                Date From
              </label>
              <input
                type="date"
                value={filters.dateFrom || ''}
                onChange={(e) => updateFilter('dateFrom', e.target.value)}
                className="w-full border-2 border-structural px-2 py-1.5 font-mono text-xs bg-white focus:outline-none focus:ring-1 focus:ring-accent-orange"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] font-bold uppercase tracking-wider text-structural-light mb-1">
                Date To
              </label>
              <input
                type="date"
                value={filters.dateTo || ''}
                onChange={(e) => updateFilter('dateTo', e.target.value)}
                className="w-full border-2 border-structural px-2 py-1.5 font-mono text-xs bg-white focus:outline-none focus:ring-1 focus:ring-accent-orange"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] font-bold uppercase tracking-wider text-structural-light mb-1">
                User
              </label>
              <select
                value={filters.userId || ''}
                onChange={(e) => updateFilter('userId', e.target.value)}
                className="w-full border-2 border-structural px-2 py-1.5 font-mono text-xs bg-white focus:outline-none focus:ring-1 focus:ring-accent-orange"
              >
                <option value="">All Users</option>
                {userOptions.map((u) => (
                  <option key={u.id} value={u.id}>{u.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-mono text-[10px] font-bold uppercase tracking-wider text-structural-light mb-1">
                Action
              </label>
              <select
                value={filters.action || ''}
                onChange={(e) => updateFilter('action', e.target.value)}
                className="w-full border-2 border-structural px-2 py-1.5 font-mono text-xs bg-white focus:outline-none focus:ring-1 focus:ring-accent-orange"
              >
                <option value="">All Actions</option>
                {actionOptions.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-mono text-[10px] font-bold uppercase tracking-wider text-structural-light mb-1">
                Entity Type
              </label>
              <select
                value={filters.entityType || ''}
                onChange={(e) => updateFilter('entityType', e.target.value)}
                className="w-full border-2 border-structural px-2 py-1.5 font-mono text-xs bg-white focus:outline-none focus:ring-1 focus:ring-accent-orange"
              >
                <option value="">All Types</option>
                {entityOptions.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>

          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="flex items-center gap-1.5 mt-3 px-3 py-1.5 font-mono text-xs font-bold uppercase text-red-600 hover:text-red-700 transition-colors"
            >
              <X className="w-3 h-3" /> Clear All Filters
            </button>
          )}
        </div>
      )}
    </div>
  )

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-heading font-bold text-2xl uppercase tracking-tight">
            Audit Log
          </h1>
          <p className="font-mono text-xs text-structural-light uppercase mt-1">
            {total.toLocaleString()} total entries
          </p>
        </div>
      </div>

      {/* Table */}
      <DataTable
        columns={columns}
        data={entries}
        isLoading={isLoading}
        emptyMessage="No audit log entries found"
        emptyIcon={<ScrollText className="w-10 h-10" />}
        toolbar={toolbar}
        defaultPageSize={50}
      />

      {/* Server-side pagination controls (DataTable handles client-side, we handle server pages) */}
      {total > 50 && (
        <div className="flex items-center justify-between mt-4 px-2">
          <span className="font-mono text-xs text-structural-light">
            Showing page {page} of {Math.ceil(total / 50)}
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="px-3 py-1.5 border-2 border-structural font-mono text-xs font-bold uppercase text-structural hover:bg-surface disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              Previous
            </button>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={page * 50 >= total}
              className="px-3 py-1.5 border-2 border-structural font-mono text-xs font-bold uppercase text-structural hover:bg-surface disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Permission-gated export ────────────────────────────────

export default function AuditLog() {
  return (
    <PermissionGate
      permission="admin.view_audit_log"
      fallback={
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="text-center">
            <ScrollText className="w-12 h-12 text-structural-light mx-auto mb-4" />
            <h2 className="font-heading font-bold text-xl uppercase tracking-tight mb-2">
              Access Denied
            </h2>
            <p className="font-mono text-xs text-structural-light uppercase">
              You do not have permission to view the audit log.
            </p>
          </div>
        </div>
      }
    >
      <AuditLogInner />
    </PermissionGate>
  )
}

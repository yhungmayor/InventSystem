import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
  type ColumnFiltersState,
  type VisibilityState,
  type RowSelectionState,
} from '@tanstack/react-table'
import { useState, type ReactNode } from 'react'
import {
  ChevronUp, ChevronDown, ChevronsUpDown,
  ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight,
  Columns3,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'

interface DataTableProps<TData> {
  /** Column definitions from createColumnHelper */
  columns: ColumnDef<TData, unknown>[]
  /** Row data */
  data: TData[]
  /** Show loading overlay */
  isLoading?: boolean
  /** Message shown when data is empty */
  emptyMessage?: string
  /** Icon shown with empty state */
  emptyIcon?: ReactNode
  /** CTA shown with empty state */
  emptyAction?: ReactNode
  /** Enable row checkboxes for bulk selection */
  enableRowSelection?: boolean
  /** Called when row selection changes. Receives array of selected rows. */
  onSelectionChange?: (rows: TData[]) => void
  /** Rows per page options */
  pageSizeOptions?: number[]
  /** Initial rows per page */
  defaultPageSize?: number
  /** Extra toolbar content (e.g., filters, buttons) rendered above the table */
  toolbar?: ReactNode
  /** Additional class on the wrapper div */
  className?: string
}

/**
 * DataTable — shared TanStack Table wrapper used by every list page.
 *
 * Provides: sorting, filtering, pagination, column visibility toggle,
 * row selection for bulk actions.
 */
export function DataTable<TData>({
  columns,
  data,
  isLoading = false,
  emptyMessage = 'No data found',
  emptyIcon,
  emptyAction,
  enableRowSelection = false,
  onSelectionChange,
  pageSizeOptions = [25, 50, 100],
  defaultPageSize = 25,
  toolbar,
  className,
}: DataTableProps<TData>) {
  const [sorting, setSorting] = useState<SortingState>([])
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([])
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({})
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  const [showColumnToggle, setShowColumnToggle] = useState(false)

  const table = useReactTable({
    data,
    columns,
    state: { sorting, columnFilters, columnVisibility, rowSelection },
    enableRowSelection,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: (updater) => {
      const next = typeof updater === 'function' ? updater(rowSelection) : updater
      setRowSelection(next)
      if (onSelectionChange) {
        const selectedRows = table
          .getRowModel()
          .rows.filter((row) => next[row.id])
          .map((row) => row.original)
        onSelectionChange(selectedRows)
      }
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: defaultPageSize } },
  })

  const selectedCount = Object.keys(rowSelection).length

  return (
    <div className={cn('flex flex-col gap-0', className)}>
      {/* Toolbar */}
      {(toolbar || true) && (
        <div className="flex items-center justify-between gap-3 py-3">
          <div className="flex items-center gap-3 flex-1">
            {toolbar}
          </div>

          {/* Column visibility toggle */}
          <div className="relative">
            <button
              onClick={() => setShowColumnToggle((v) => !v)}
              className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-300 font-mono text-xs font-bold uppercase tracking-wider text-structural hover:bg-surface transition-colors"
            >
              <Columns3 className="w-4 h-4" />
              Columns
            </button>
            {showColumnToggle && (
              <div className="absolute right-0 top-full mt-1 z-20 bg-white border-2 border-structural shadow-[4px_4px_0px_#111111] min-w-[160px] py-2">
                {table.getAllLeafColumns().map((column) => (
                  <label
                    key={column.id}
                    className="flex items-center gap-2 px-3 py-1.5 hover:bg-surface cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={column.getIsVisible()}
                      onChange={column.getToggleVisibilityHandler()}
                      className="accent-accent-orange"
                    />
                    <span className="font-mono text-xs text-structural capitalize">
                      {typeof column.columnDef.header === 'string'
                        ? column.columnDef.header
                        : column.id}
                    </span>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Selection count bar */}
      {enableRowSelection && selectedCount > 0 && (
        <div className="flex items-center gap-3 px-4 py-2 bg-accent-orange/10 border border-accent-orange font-mono text-xs font-bold text-structural">
          <span>{selectedCount} row{selectedCount > 1 ? 's' : ''} selected</span>
          <button
            onClick={() => setRowSelection({})}
            className="text-structural-light hover:text-structural underline"
          >
            Clear selection
          </button>
        </div>
      )}

      {/* Table */}
      <div className="relative border-2 border-structural overflow-x-auto">
        {isLoading && (
          <div className="absolute inset-0 bg-white/70 flex items-center justify-center z-10">
            <LoadingSpinner size="md" />
          </div>
        )}

        <table className="w-full border-collapse">
          <thead className="bg-structural text-white">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const canSort = header.column.getCanSort()
                  const sorted = header.column.getIsSorted()

                  return (
                    <th
                      key={header.id}
                      colSpan={header.colSpan}
                      onClick={canSort ? header.column.getToggleSortingHandler() : undefined}
                      className={cn(
                        'px-4 py-3 text-left font-mono text-xs font-bold uppercase tracking-wider border-b border-white/20 whitespace-nowrap',
                        canSort && 'cursor-pointer hover:bg-white/10 select-none'
                      )}
                    >
                      {header.isPlaceholder ? null : (
                        <div className="flex items-center gap-1.5">
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {canSort && (
                            <span className="text-white/60">
                              {sorted === 'asc' ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : sorted === 'desc' ? (
                                <ChevronDown className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronsUpDown className="w-3.5 h-3.5" />
                              )}
                            </span>
                          )}
                        </div>
                      )}
                    </th>
                  )
                })}
              </tr>
            ))}
          </thead>

          <tbody>
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-16 text-center"
                >
                  <div className="flex flex-col items-center gap-3">
                    {emptyIcon && (
                      <div className="text-structural-light">{emptyIcon}</div>
                    )}
                    <p className="font-mono text-sm font-bold uppercase tracking-wider text-structural-light">
                      {emptyMessage}
                    </p>
                    {emptyAction && <div className="mt-2">{emptyAction}</div>}
                  </div>
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row, i) => (
                <tr
                  key={row.id}
                  data-selected={row.getIsSelected()}
                  className={cn(
                    'border-b border-gray-100 transition-colors',
                    i % 2 === 0 ? 'bg-white' : 'bg-surface/40',
                    'hover:bg-amber-50/50',
                    row.getIsSelected() && 'bg-accent-orange/10 hover:bg-accent-orange/15'
                  )}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td
                      key={cell.id}
                      className="px-4 py-3 font-mono text-xs text-structural"
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {data.length > 0 && (
        <div className="flex items-center justify-between px-2 py-3 border-t border-gray-200">
          {/* Page size */}
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-structural-light">Rows per page:</span>
            <select
              value={table.getState().pagination.pageSize}
              onChange={(e) => table.setPageSize(Number(e.target.value))}
              className="border border-gray-300 font-mono text-xs py-1 px-2 bg-white focus:outline-none focus:ring-1 focus:ring-accent-orange"
            >
              {pageSizeOptions.map((size) => (
                <option key={size} value={size}>{size}</option>
              ))}
            </select>
          </div>

          {/* Page info + navigation */}
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-structural-light">
              {table.getState().pagination.pageIndex * table.getState().pagination.pageSize + 1}
              –
              {Math.min(
                (table.getState().pagination.pageIndex + 1) * table.getState().pagination.pageSize,
                table.getFilteredRowModel().rows.length
              )}{' '}
              of {table.getFilteredRowModel().rows.length}
            </span>

            <div className="flex items-center gap-1">
              <button
                onClick={() => table.setPageIndex(0)}
                disabled={!table.getCanPreviousPage()}
                className="p-1 text-structural disabled:text-gray-300 hover:text-accent-orange transition-colors disabled:cursor-not-allowed"
              >
                <ChevronsLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => table.previousPage()}
                disabled={!table.getCanPreviousPage()}
                className="p-1 text-structural disabled:text-gray-300 hover:text-accent-orange transition-colors disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => table.nextPage()}
                disabled={!table.getCanNextPage()}
                className="p-1 text-structural disabled:text-gray-300 hover:text-accent-orange transition-colors disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => table.setPageIndex(table.getPageCount() - 1)}
                disabled={!table.getCanNextPage()}
                className="p-1 text-structural disabled:text-gray-300 hover:text-accent-orange transition-colors disabled:cursor-not-allowed"
              >
                <ChevronsRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

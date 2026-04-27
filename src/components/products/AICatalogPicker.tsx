import { useEffect, useMemo, useRef, useState } from 'react'
import { Search, X, Check } from 'lucide-react'
import catalog from '@/data/aiCatalog.json'

type Entry = { code: string; description: string | null }

interface AICatalogPickerProps {
  value: string
  onChange: (code: string) => void
}

export function AICatalogPicker({ value, onChange }: AICatalogPickerProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  const filtered = useMemo<Entry[]>(() => {
    const q = query.trim().toLowerCase()
    if (!q) return (catalog as Entry[]).slice(0, 50)
    const results: Entry[] = []
    for (const item of catalog as Entry[]) {
      if (
        item.code.toLowerCase().includes(q) ||
        (item.description ?? '').toLowerCase().includes(q)
      ) {
        results.push(item)
        if (results.length >= 100) break
      }
    }
    return results
  }, [query])

  const selected = useMemo<Entry | undefined>(
    () => (catalog as Entry[]).find(e => e.code === value),
    [value]
  )

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-3 py-2 bg-white border-2 border-[#111] font-mono text-xs text-left hover:bg-gray-50"
      >
        <span className="truncate">
          {selected ? (
            <>
              <span className="font-bold">{selected.code}</span>
              <span className="text-gray-500"> — {selected.description}</span>
            </>
          ) : (
            <span className="text-gray-400 uppercase tracking-wider">Browse AI Catalog (3,664 items)…</span>
          )}
        </span>
        <Search className="w-3.5 h-3.5 text-gray-400 ml-2 flex-shrink-0" />
      </button>

      {open && (
        <div className="absolute z-30 mt-1 left-0 right-0 bg-white border-2 border-[#111] shadow-[4px_4px_0px_#111] flex flex-col max-h-80">
          <div className="p-2 border-b border-gray-200 flex items-center gap-2">
            <input
              autoFocus
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search by code or description (e.g. lantern, 85123A)…"
              className="flex-1 px-2 py-1.5 border border-gray-300 font-mono text-xs focus:outline-none focus:border-accent-orange"
            />
            {value && (
              <button
                type="button"
                onClick={() => { onChange(''); setQuery(''); setOpen(false) }}
                title="Clear selection"
                className="p-1 text-gray-500 hover:text-red-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="overflow-auto flex-1">
            {filtered.length === 0 ? (
              <div className="p-4 text-center font-mono text-xs text-gray-400">
                No catalog entries match "{query}".
              </div>
            ) : (
              <ul>
                {filtered.map(item => (
                  <li key={item.code}>
                    <button
                      type="button"
                      onClick={() => { onChange(item.code); setOpen(false); setQuery('') }}
                      className={`w-full text-left px-3 py-2 font-mono text-xs border-b border-gray-100 hover:bg-gray-50 flex items-center gap-2 ${
                        item.code === value ? 'bg-amber-50' : ''
                      }`}
                    >
                      {item.code === value && <Check className="w-3 h-3 text-accent-orange flex-shrink-0" />}
                      <span className="font-bold w-20 flex-shrink-0">{item.code}</span>
                      <span className="text-gray-600 truncate">{item.description}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {!query && (
            <div className="px-3 py-1.5 border-t border-gray-200 font-mono text-[10px] text-gray-400 bg-gray-50">
              Showing first 50. Type to search all 3,664 entries.
            </div>
          )}
        </div>
      )}
    </div>
  )
}
